import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { normalizeTier, type TierId, type TierLimits } from '@/lib/tiers';
import { resolveTierLimits } from '@/lib/tier-limits';
import { z } from 'zod';

const teamSchema = z.object({
  name: z.string().trim().min(1, 'Nome obrigatório').max(200),
});

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const [user, teams] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.userId }, select: { id: true, tier: true } }),
      prisma.team.findMany({
        where: {
          members: { some: { userId: session.userId } },
        },
        include: {
          owner: { select: { id: true, name: true, email: true, avatarUrl: true, tier: true } },
          members: {
            include: {
              user: { select: { id: true, name: true, email: true, avatarUrl: true } },
            },
            orderBy: { joinedAt: 'asc' },
          },
          _count: { select: { members: true, projects: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const userLimits = await resolveTierLimits(user?.tier);
    const ownerLimits = new Map<TierId, TierLimits>();
    const ownerTiers = Array.from(new Set(teams.map((team) => normalizeTier(team.owner.tier))));
    await Promise.all(
      ownerTiers.map(async (tierId) => {
        ownerLimits.set(tierId, await resolveTierLimits(tierId));
      })
    );

    const enriched = teams.map((team) => {
      const limits =
        ownerLimits.get(normalizeTier(team.owner.tier)) ?? userLimits;
      const { owner, ...rest } = team;
      return {
        ...rest,
        owner: {
          id: owner.id,
          name: owner.name,
          email: owner.email,
          avatarUrl: owner.avatarUrl,
        },
        planTier: normalizeTier(team.owner.tier),
        memberLimit: limits.teamMembers,
      };
    });

    return NextResponse.json({
      teams: enriched,
      user: { id: session.userId, tier: normalizeTier(user?.tier) },
      canCreateTeam: userLimits.teamMembers !== 0,
      planLimit: userLimits.teamMembers,
    });
  } catch (error) {
    console.error('Get teams error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, tier: true },
    });
    const limits = await resolveTierLimits(user?.tier);

    if (limits.teamMembers === 0) {
      return NextResponse.json(
        { error: 'O teu plano não inclui equipas. Faz upgrade para Equipas ou Equipas+.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const data = teamSchema.parse(body);

    const team = await prisma.team.create({
      data: {
        name: data.name,
        ownerId: session.userId,
        // Apenas informativo; a aplicação usa sempre o limite do plano.
        maxMembers: limits.teamMembers > 0 ? limits.teamMembers : 10,
        members: {
          create: {
            userId: session.userId,
            role: 'OWNER',
          },
        },
      },
      include: {
        owner: { select: { id: true, name: true, email: true, avatarUrl: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
        },
      },
    });

    await logAudit({
      actorId: session.userId,
      teamId: team.id,
      action: 'team.create',
      entityType: 'Team',
      entityId: team.id,
      metadata: { name: team.name, planTier: normalizeTier(user?.tier), memberLimit: limits.teamMembers },
    });

    const { owner, ...rest } = team;
    return NextResponse.json(
      {
        team: { ...rest, owner, planTier: normalizeTier(user?.tier), memberLimit: limits.teamMembers },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create team error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
