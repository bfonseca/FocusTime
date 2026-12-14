import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const schema = z.object({
  status: z.enum(['new', 'open', 'closed']),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { user: admin, response } = await requireAdmin();
  if (response) return response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Estado inválido' }, { status: 400 });
  }

  try {
    const { id } = await params;
    const ticket = await prisma.contentItem.findUnique({ where: { id } });
    if (!ticket || ticket.type !== 'support') {
      return NextResponse.json({ error: 'Ticket não encontrado' }, { status: 404 });
    }

    const current = (ticket.data ?? {}) as Record<string, unknown>;
    const oldStatus = String(current.status ?? 'new');
    const nextData = { ...current, status: parsed.data.status };

    const updated = await prisma.contentItem.update({
      where: { id },
      data: { data: nextData as Prisma.InputJsonValue },
    });

    await logAudit({
      actorId: admin.id,
      action: 'admin.support.status',
      entityType: 'ContentItem',
      entityId: id,
      metadata: { oldStatus, newStatus: parsed.data.status },
    });

    return NextResponse.json({
      id: updated.id,
      key: updated.key,
      createdAt: updated.createdAt.toISOString(),
      active: updated.active,
      data: {
        email: String(current.email ?? ''),
        subject: String(current.subject ?? ''),
        message: String(current.message ?? ''),
        status: parsed.data.status,
      },
    });
  } catch (error) {
    console.error('Admin support status error:', error);
    return NextResponse.json({ error: 'Não foi possível atualizar o ticket' }, { status: 500 });
  }
}
