import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { clientHasInvoicedSessions } from '@/lib/billing';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';

const updateClientSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  hidden: z.boolean().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const session = await requireAuth();
    const { clientId } = await params;

    const client = await prisma.client.findFirst({
      where: {
        id: clientId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
      include: {
        projects: {
          include: { _count: { select: { tasks: true } } },
        },
      },
    });

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    return NextResponse.json({ client });
  } catch (error) {
    console.error('Get client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const session = await requireAuth();
    const { clientId } = await params;
    const body = await request.json();
    const data = updateClientSchema.parse(body);

    const client = await prisma.client.findFirst({
      where: {
        id: clientId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    const updatedClient = await prisma.client.update({
      where: { id: clientId },
      data,
    });

    if (data.hidden !== undefined) {
      await logAudit({
        actorId: session.userId,
        action: data.hidden ? 'client.hide' : 'client.unhide',
        entityType: 'Client',
        entityId: clientId,
      });
    }

    return NextResponse.json({ client: updatedClient });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ clientId: string }> }
) {
  try {
    const session = await requireAuth();
    const { clientId } = await params;

    const client = await prisma.client.findFirst({
      where: {
        id: clientId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!client) {
      return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
    }

    if (await clientHasInvoicedSessions(clientId)) {
      return NextResponse.json(
        { error: 'Cliente tem registos faturados: só pode ser escondido, não eliminado' },
        { status: 409 }
      );
    }

    await prisma.client.delete({ where: { id: clientId } });
    await logAudit({
      actorId: session.userId,
      action: 'client.delete',
      entityType: 'Client',
      entityId: clientId,
      metadata: { name: client.name },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}