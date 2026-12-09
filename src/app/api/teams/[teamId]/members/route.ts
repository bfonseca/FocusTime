import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth, requireTier } from '@/lib/auth';
import { z } from 'zod';

const inviteSchema = z.object({
  email: z.string().email('Email inválido'),
  role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER'),
});

const updateMemberSchema = z.object({
  role: z.enum(['OWNER', 'ADMIN', 'MEMBER']),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await requireAuth();
    const { teamId } = await params;

    const team = await prisma.team.findFirst({
      where: {
        id: teamId,
        members: { some: { userId: session.userId } },
      },
      include: {
        owner: { select: { id: true, name: true, email: true, avatarUrl: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
        },
        projects: { include: { _count: { select: { tasks: true } } } },
      },
    });

    if (!team) {
      return NextResponse.json({ error: 'Equipa não encontrada' }, { status: 404 });
    }

    return NextResponse.json({ team });
  } catch (error) {
    console.error('Get team error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await requireAuth();
    const { teamId } = await params;
    const body = await request.json();
    const data = inviteSchema.parse(body);

    // Verify user is owner or admin
    const membership = await prisma.teamMember.findFirst({
      where: { teamId, userId: session.userId, role: { in: ['OWNER', 'ADMIN'] } },
    });

    if (!membership) {
      return NextResponse.json({ error: 'Sem permissão para convidar' }, { status: 403 });
    }

    // Check team member limit
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: { _count: { select: { members: true } } },
    });

    if (!team) {
      return NextResponse.json({ error: 'Equipa não encontrada' }, { status: 404 });
    }

    if (team._count.members >= team.maxMembers) {
      return NextResponse.json({ error: 'Limite de membros atingido' }, { status: 400 });
    }

    // Find or create user
    let invitedUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (!invitedUser) {
      invitedUser = await prisma.user.create({
        data: {
          email: data.email,
          tier: 'FREE',
        },
      });
    }

    // Check if already a member
    const existing = await prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId, userId: invitedUser.id } },
    });
    if (existing) {
      return NextResponse.json({ error: 'Utilizador já é membro' }, { status: 400 });
    }

    const member = await prisma.teamMember.create({
      data: {
        teamId,
        userId: invitedUser.id,
        role: data.role,
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Invite member error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}