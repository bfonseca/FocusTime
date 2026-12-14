import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { getTeamAccess, planHasTeams } from '@/lib/team-access';
import { canAssignPermissions, normalizePermissions, type Permission } from '@/lib/permissions';
import { z } from 'zod';

const updateMemberSchema = z
  .object({
    role: z.enum(['ADMIN', 'MEMBER']).optional(),
    permissions: z.array(z.string()).optional(),
  })
  .refine((data) => data.role !== undefined || data.permissions !== undefined, {
    message: 'Nada para atualizar',
  });

async function resolveMember(teamId: string, memberId: string) {
  // Aceita tanto TeamMember.id como User.id para compatibilidade.
  return prisma.teamMember.findFirst({
    where: {
      teamId,
      OR: [{ id: memberId }, { userId: memberId }],
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarUrl: true } },
    },
  });
}

async function updateMember(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; memberId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const { teamId, memberId } = await params;
    const body = await request.json();
    const data = updateMemberSchema.parse(body);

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

    const member = await resolveMember(teamId, memberId);
    if (!member) {
      return NextResponse.json({ error: 'Membro não encontrado' }, { status: 404 });
    }

    if (member.role === 'OWNER') {
      return NextResponse.json(
        { error: 'O administrador da equipa não pode ser alterado' },
        { status: 400 }
      );
    }

    const actor = access.membership;
    const isOwnerActor = actor.role === 'OWNER';
    const isSelf = member.userId === session.userId;

    let nextRole: 'ADMIN' | 'MEMBER' | undefined;
    if (data.role !== undefined) {
      if (isSelf) {
        return NextResponse.json(
          { error: 'Não pode alterar o seu próprio papel' },
          { status: 400 }
        );
      }
      const canChangeRoles = isOwnerActor || (actor.role === 'ADMIN' && access.permissions.has('team.roles'));
      if (!canChangeRoles) {
        return NextResponse.json({ error: 'Sem permissão para alterar papéis' }, { status: 403 });
      }
      nextRole = data.role;
    }

    let nextPermissions: Permission[] | undefined;
    if (data.permissions !== undefined) {
      if (isSelf) {
        return NextResponse.json(
          { error: 'Não pode alterar as suas próprias permissões' },
          { status: 403 }
        );
      }
      if (isOwnerActor) {
        nextPermissions = normalizePermissions(data.permissions);
      } else {
        const assignment = canAssignPermissions(actor.role, actor.permissions, data.permissions);
        if (!assignment.ok) {
          return NextResponse.json({ error: assignment.reason }, { status: 403 });
        }
        nextPermissions = assignment.permissions;
      }
    }

    const updatedMember = await prisma.teamMember.update({
      where: { id: member.id },
      data: {
        ...(nextRole !== undefined ? { role: nextRole } : {}),
        ...(nextPermissions !== undefined
          ? { permissions: nextPermissions as unknown as Prisma.InputJsonValue }
          : {}),
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
    });

    const action =
      nextRole !== undefined && nextPermissions !== undefined
        ? 'team.member.update'
        : nextRole !== undefined
          ? 'team.member.role.update'
          : 'team.member.permissions.update';

    await logAudit({
      actorId: session.userId,
      teamId,
      action,
      entityType: 'TeamMember',
      entityId: member.id,
      metadata: {
        userId: member.userId,
        ...(nextRole !== undefined ? { previousRole: member.role, role: nextRole } : {}),
        ...(nextPermissions !== undefined
          ? {
              previousPermissions: normalizePermissions(member.permissions),
              permissions: nextPermissions,
            }
          : {}),
      },
    });

    return NextResponse.json({ member: updatedMember });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update member error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ teamId: string; memberId: string }> }
) {
  return updateMember(request, context);
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ teamId: string; memberId: string }> }
) {
  return updateMember(request, context);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string; memberId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const { teamId, memberId } = await params;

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

    const member = await resolveMember(teamId, memberId);
    if (!member) {
      return NextResponse.json({ error: 'Membro não encontrado' }, { status: 404 });
    }

    // Nunca é possível remover o administrador (dono) da equipa.
    if (member.role === 'OWNER') {
      return NextResponse.json(
        { error: 'Não é possível remover o administrador da equipa' },
        { status: 400 }
      );
    }

    const actor = access.membership;
    const isOwnerActor = actor.role === 'OWNER';
    const isSelf = member.userId === session.userId;

    if (!isSelf) {
      const canManage = isOwnerActor || access.permissions.has('team.manage');
      if (!canManage) {
        return NextResponse.json({ error: 'Sem permissão para remover membros' }, { status: 403 });
      }
      // Um gestor não pode remover outro gestor.
      if (!isOwnerActor && member.role === 'ADMIN') {
        return NextResponse.json(
          { error: 'Apenas o administrador pode remover um gestor' },
          { status: 403 }
        );
      }
    }

    await prisma.teamMember.delete({ where: { id: member.id } });

    await logAudit({
      actorId: session.userId,
      teamId,
      action: isSelf ? 'team.member.leave' : 'team.member.remove',
      entityType: 'TeamMember',
      entityId: member.id,
      metadata: {
        userId: member.userId,
        email: member.user.email,
        role: member.role,
        self: isSelf,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Remove member error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
