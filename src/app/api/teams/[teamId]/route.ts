import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { getTeamAccess, planHasTeams } from '@/lib/team-access';
import { effectivePermissions, normalizePermissions } from '@/lib/permissions';
import { z } from 'zod';

const updateTeamSchema = z
  .object({
    name: z.string().trim().min(1, 'Nome obrigatório').max(200).optional(),
    // Valor/hora em cêntimos (null limpa o valor).
    hourlyRate: z.number().int().min(0).nullable().optional(),
  })
  .refine((data) => data.name !== undefined || data.hourlyRate !== undefined, {
    message: 'Nada para atualizar',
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
        _count: { select: { members: true, projects: true } },
      },
    });

    if (!team) {
      return NextResponse.json({ error: 'Equipa não encontrada' }, { status: 404 });
    }

    return NextResponse.json({
      team: { ...team, planTier: access.planTier, memberLimit: access.memberLimit },
      membership: {
        id: access.membership.id,
        role: access.membership.role,
        permissions: normalizePermissions(access.membership.permissions),
        effectivePermissions: Array.from(effectivePermissions(access.membership.role, access.membership.permissions)),
      },
    });
  } catch (error) {
    console.error('Get team error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PATCH(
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

    if (!planHasTeams(access.memberLimit)) {
      return NextResponse.json(
        { error: 'O plano do administrador não inclui equipas.' },
        { status: 403 }
      );
    }

    const canUpdate = access.membership.role === 'OWNER' || access.permissions.has('team.manage');
    if (!canUpdate) {
      return NextResponse.json({ error: 'Sem permissão para editar a equipa' }, { status: 403 });
    }

    const body = await request.json();
    const data = updateTeamSchema.parse(body);

    const updated = await prisma.team.update({
      where: { id: teamId },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.hourlyRate !== undefined ? { hourlyRate: data.hourlyRate } : {}),
      },
      include: {
        owner: { select: { id: true, name: true, email: true, avatarUrl: true } },
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
        _count: { select: { members: true, projects: true } },
      },
    });

    await logAudit({
      actorId: session.userId,
      teamId,
      action: 'team.update',
      entityType: 'Team',
      entityId: teamId,
      metadata: {
        previous: { name: access.team.name, hourlyRate: access.team.hourlyRate },
        changes: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.hourlyRate !== undefined ? { hourlyRate: data.hourlyRate } : {}),
        },
      },
    });

    return NextResponse.json({
      team: { ...updated, planTier: access.planTier, memberLimit: access.memberLimit },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update team error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
