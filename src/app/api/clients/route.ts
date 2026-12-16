import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { getEffectiveTier, accessibleTeamIds, checkTeamCreate } from '@/lib/resource-access';
import { resolveTierLimits } from '@/lib/tier-limits';
import { z } from 'zod';

const clientSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  teamId: z.string().min(1).optional().nullable(),
});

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

    return NextResponse.json({ clients });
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

    // Check tier limits
    const tier = await getEffectiveTier(session.userId);
    const limit = (await resolveTierLimits(tier)).clients;
    if (limit !== -1) {
      const clientCount = await prisma.client.count({
        where: { userId: session.userId },
      });
      if (clientCount >= limit) {
        return NextResponse.json(
          { error: `Limite de ${limit} cliente atingido no plano gratuito` },
          { status: 403 }
        );
      }
    }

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
        teamId: data.teamId ?? null,
        userId: session.userId,
      },
    });

    return NextResponse.json({ client }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}