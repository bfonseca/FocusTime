import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  q: z.string().optional(),
  tier: z.enum(['FREE', 'PERSONAL', 'PERSONAL_PLUS', 'TEAM', 'TEAM_PLUS']).optional(),
  status: z.enum(['all', 'active', 'suspended', 'verified', 'unverified', 'subscribed']).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(20),
});

export async function GET(request: Request) {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Parâmetros inválidos', details: parsed.error.flatten() }, { status: 400 });
    }
    const { q, tier, status, page, pageSize } = parsed.data;

    const where: Record<string, unknown> = {};

    if (q?.trim()) {
      const search = q.trim();
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (tier) {
      where.tier = tier;
    }

    if (status && status !== 'all') {
      switch (status) {
        case 'active':
          where.suspendedAt = null;
          break;
        case 'suspended':
          where.suspendedAt = { not: null };
          break;
        case 'verified':
          where.emailVerified = true;
          break;
        case 'unverified':
          where.emailVerified = false;
          break;
        case 'subscribed':
          where.subscriptionStatus = { in: ['ACTIVE', 'TRIALING'] };
          break;
      }
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          email: true,
          name: true,
          tier: true,
          hourlyRate: true,
          emailVerified: true,
          suspendedAt: true,
          subscriptionStatus: true,
          subscriptionPeriodEnd: true,
          createdAt: true,
          _count: {
            select: {
              clients: true,
              projects: true,
              tasks: true,
              timerSessions: true,
              teamMemberships: true,
              ownedTeams: true,
            },
          },
        },
      }),
      prisma.user.count({ where }),
    ]);

    return NextResponse.json({ users, total, page, pageSize });
  } catch (error) {
    console.error('Admin users list error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar os utilizadores' }, { status: 500 });
  }
}