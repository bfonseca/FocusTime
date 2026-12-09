import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth, requireTier } from '@/lib/auth';
import { z } from 'zod';

const teamSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  maxMembers: z.number().int().positive().optional().default(10),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();

    const teams = await prisma.team.findMany({
      where: {
        members: { some: { userId: session.userId } },
      },
      include: {
        owner: { select: { id: true, name: true, email: true, avatarUrl: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
        },
        _count: { select: { members: true, projects: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ teams });
  } catch (error) {
    console.error('Get teams error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Require TEAM tier for team creation
    await requireTier(['TEAM']);
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await request.json();
    const data = teamSchema.parse(body);

    const team = await prisma.team.create({
      data: {
        ...data,
        ownerId: session.userId,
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

    return NextResponse.json({ team }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create team error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}