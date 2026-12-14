import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  q: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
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
    const { q, page, pageSize } = parsed.data;

    const where: Record<string, unknown> = {};

    if (q?.trim()) {
      const search = q.trim();
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { owner: { email: { contains: search, mode: 'insensitive' } } },
        { owner: { name: { contains: search, mode: 'insensitive' } } },
        { members: { some: { user: { email: { contains: search, mode: 'insensitive' } } } } },
        { members: { some: { user: { name: { contains: search, mode: 'insensitive' } } } } },
      ];
    }

    const [teams, total] = await Promise.all([
      prisma.team.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          owner: {
            select: {
              id: true,
              email: true,
              name: true,
              tier: true,
            },
          },
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  email: true,
                  name: true,
                },
              },
            },
            orderBy: { joinedAt: 'asc' },
          },
          _count: {
            select: {
              projects: true,
              clients: true,
              tasks: true,
              timerSessions: true,
            },
          },
        },
      }),
      prisma.team.count({ where }),
    ]);

    const formattedTeams = teams.map((team) => ({
      id: team.id,
      name: team.name,
      owner: team.owner,
      hourlyRate: team.hourlyRate,
      createdAt: team.createdAt,
      members: team.members.map((m) => ({
        id: m.id,
        userId: m.userId,
        email: m.user.email,
        name: m.user.name,
        role: m.role,
        joinedAt: m.joinedAt,
      })),
      _count: team._count,
    }));

    return NextResponse.json({ teams: formattedTeams, total, page, pageSize });
  } catch (error) {
    console.error('Admin teams list error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar as equipas' }, { status: 500 });
  }
}