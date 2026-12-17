import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { accessibleTeamIds, checkTeamCreate } from '@/lib/resource-access';
import { getAccountLimitAccess } from '@/lib/account-access';
import { z } from 'zod';

const clientSchema = z.object({
  name: z.string().trim().min(1, 'Nome obrigatório').max(200),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  taxId: z.string().trim().max(100).optional().nullable(),
  billingAddress: z.string().trim().max(2000).optional().nullable(),
  email: z.string().trim().max(200).optional().nullable(),
  phone: z.string().trim().max(80).optional().nullable(),
  socialNetworks: z.string().trim().max(1000).optional().nullable(),
  teamId: z.string().min(1).optional().nullable(),
});

function emptyToNull(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();

    const teamIds = await accessibleTeamIds(session.userId, 'clients.view');
    const clients = await prisma.client.findMany({
      where: {
        OR: [
          { userId: session.userId },
          ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
        ],
      },
      include: {
        _count: { select: { projects: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const access = await getAccountLimitAccess(session.userId);
    const enriched = clients.map((client) => ({
      ...client,
      locked: access.blockedClients.has(client.id),
    }));

    return NextResponse.json({ clients: enriched });
  } catch (error) {
    console.error('Get clients error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json();
    const data = clientSchema.parse(body);

    const teamCheck = await checkTeamCreate(session.userId, data.teamId, 'clients.create');
    if (!teamCheck.ok) {
      return NextResponse.json(
        { error: teamCheck.error ?? 'Sem permissão' },
        { status: teamCheck.status ?? 403 }
      );
    }

    const client = await prisma.client.create({
      data: {
        ...data,
        name: data.name.trim(),
        taxId: emptyToNull(data.taxId),
        billingAddress: emptyToNull(data.billingAddress),
        email: emptyToNull(data.email),
        phone: emptyToNull(data.phone),
        socialNetworks: emptyToNull(data.socialNetworks),
        teamId: data.teamId ?? null,
        userId: session.userId,
      },
    });
    const after = await getAccountLimitAccess(session.userId);

    return NextResponse.json(
      { client: { ...client, locked: after.blockedClients.has(client.id) } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}