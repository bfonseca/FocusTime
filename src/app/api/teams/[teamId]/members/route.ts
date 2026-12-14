import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { getTeamAccess, planHasTeams } from '@/lib/team-access';
import { canAssignPermissions, normalizePermissions } from '@/lib/permissions';
import { z } from 'zod';

const inviteSchema = z.object({
  email: z.string().trim().email('Email inválido'),
  role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER'),
  permissions: z.array(z.string()).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const { teamId } = await params;

    const access = await getTeamAccess(teamId, session.userId);
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        owner: { select: { id: true, name: true, email: true, avatarUrl: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
        projects: { include: { _count: { select: { tasks: true } } } },
      },
    });

    if (!team) {
      return NextResponse.json({ error: 'Equipa não encontrada' }, { status: 404 });
    }

    return NextResponse.json({
      team: { ...team, planTier: access.planTier, memberLimit: access.memberLimit },
    });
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
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const { teamId } = await params;
    const body = await request.json();
    const data = inviteSchema.parse(body);

    const access = await getTeamAccess(teamId, session.userId);
    if (!access.ok) {
      return NextResponse.json({ error: access.error }, { status: access.status });
    }

    if (!planHasTeams(access.memberLimit)) {
      return NextResponse.json(
        { error: 'O plano do administrador não inclui equipas.' },
        { status: 403 }
      );
    }

    const actor = access.membership;
    const isOwner = actor.role === 'OWNER';
    const canManage = isOwner || access.permissions.has('team.manage');
    if (!canManage) {
      return NextResponse.json({ error: 'Sem permissão para convidar' }, { status: 403 });
    }

    // Só o administrador pode criar outro gestor.
    if (!isOwner && data.role === 'ADMIN') {
      return NextResponse.json(
        { error: 'Apenas o administrador pode convidar um gestor' },
        { status: 403 }
      );
    }

    const assignment = canAssignPermissions(actor.role, actor.permissions, data.permissions ?? []);
    if (!assignment.ok) {
      return NextResponse.json({ error: assignment.reason }, { status: 403 });
    }
    const permissions = assignment.permissions;

    // Limite de lugares do plano (o administrador conta como 1).
    const currentCount = await prisma.teamMember.count({ where: { teamId } });
    if (access.memberLimit !== -1 && currentCount >= access.memberLimit) {
      return NextResponse.json(
        {
          error: `Limite de membros do plano atingido (${currentCount}/${access.memberLimit}).`,
        },
        { status: 400 }
      );
    }

    const email = data.email.toLowerCase();
    let invitedUser = await prisma.user.findUnique({ where: { email } });
    if (!invitedUser) {
      invitedUser = await prisma.user.create({
        data: {
          email,
          tier: 'FREE',
        },
      });
    }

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
        permissions: permissions as unknown as Prisma.InputJsonValue,
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    await logAudit({
      actorId: session.userId,
      teamId,
      action: 'team.member.invite',
      entityType: 'TeamMember',
      entityId: member.id,
      metadata: {
        userId: invitedUser.id,
        email,
        role: member.role,
        permissions,
      },
    });

    return NextResponse.json(
      {
        member,
        count: currentCount + 1,
        memberLimit: access.memberLimit,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Invite member error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
