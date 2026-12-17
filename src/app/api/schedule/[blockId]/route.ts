import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isProjectLocked,
  isTaskLocked,
  paywallResponse,
  type AccountLimitAccess,
} from '@/lib/account-access';
import { effectivePermissions, hasPermission } from '@/lib/permissions';
import { z } from 'zod';
import {
  maskBlock,
  normalizeRecurrenceRule,
  shouldMaskBlock,
  type SchedulePrivacy,
} from '@/lib/schedule-core';

export const dynamic = 'force-dynamic';

const MAX_BLOCK_MS = 24 * 60 * 60 * 1000;

async function resolveAccess(blockId: string, userId: string) {
  const block = await prisma.planBlock.findUnique({
    where: { id: blockId },
    include: {
      task: { select: { name: true, completed: true, projectId: true } },
      project: { select: { name: true, clientId: true, client: { select: { name: true } } } },
      timerSessions: { where: { status: 'COMPLETED' }, select: { durationSeconds: true } },
      team: { select: { schedulePrivacy: true } },
    },
  });
  if (!block) return { error: 'Bloco não encontrado', status: 404 as const };
  const isOwner = block.userId === userId;
  let canManage = isOwner;
  let canView = isOwner;
  if (!isOwner) {
    if (!block.teamId) return { error: 'Sem permissão' , status: 403 as const };
    const membership = await prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId: block.teamId, userId } },
    });
    if (!membership) return { error: 'Sem permissão', status: 403 as const };
    const perms = effectivePermissions(membership.role, membership.permissions);
    canManage =
      membership.role === 'OWNER' ||
      hasPermission(membership.role, membership.permissions, 'schedule.manage');
    canView = canManage || perms.has('schedule.view');
    if (!canView) return { error: 'Sem permissão', status: 403 as const };
  }
  return { block, isOwner, canManage, canView };
}

async function isBlockLimitLocked(
  block: {
    taskId: string | null;
    projectId: string | null;
    task?: { projectId?: string } | null;
    project?: { clientId?: string | null } | null;
  },
  userId: string
): Promise<{ access: AccountLimitAccess; locked: boolean }> {
  const access = await getAccountLimitAccess(userId);
  let locked = false;
  if (block.taskId) {
    locked =
      access.blockedTasks.has(block.taskId) ||
      access.blockedProjects.has(block.task?.projectId ?? block.projectId ?? '') ||
      Boolean(block.project?.clientId && access.blockedClients.has(block.project.clientId));
  } else if (block.projectId) {
    locked =
      access.blockedProjects.has(block.projectId) ||
      Boolean(block.project?.clientId && access.blockedClients.has(block.project.clientId));
  }
  return { access, locked };
}

function serialize(block: {
  id: string;
  title: string;
  notes: string | null;
  type: string;
  startAt: Date;
  endAt: Date;
  allDay: boolean;
  taskId: string | null;
  projectId: string | null;
  userId: string | null;
  createdById: string | null;
  teamId: string | null;
  visibility: string;
  recurrenceRule: string | null;
  recurrenceUntil: Date | null;
  seriesId: string | null;
  task?: { name: string; completed: boolean } | null;
  project?: { name: string; client?: { name: string } | null } | null;
  timerSessions?: Array<{ durationSeconds: number }>;
}) {
  const actualSeconds = (block.timerSessions ?? []).reduce((sum, s) => sum + s.durationSeconds, 0);
  const plannedSeconds = Math.max(
    0,
    Math.round((block.endAt.getTime() - block.startAt.getTime()) / 1000)
  );
  return {
    id: block.id,
    title: block.title,
    notes: block.notes,
    type: block.type,
    startAt: block.startAt.toISOString(),
    endAt: block.endAt.toISOString(),
    allDay: block.allDay,
    taskId: block.taskId,
    projectId: block.projectId,
    taskName: block.task?.name ?? null,
    taskCompleted: block.task?.completed ?? false,
    projectName: block.project?.name ?? null,
    clientName: block.project?.client?.name ?? null,
    userId: block.userId,
    createdById: block.createdById,
    teamId: block.teamId,
    visibility: block.visibility,
    recurrenceRule: block.recurrenceRule,
    recurrenceUntil: block.recurrenceUntil ? block.recurrenceUntil.toISOString() : null,
    seriesId: block.seriesId,
    actualSeconds,
    plannedSeconds,
    masked: false,
  };
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ blockId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    const { blockId } = await params;
    const access = await resolveAccess(blockId, session.userId);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });
    const limitCheck = await isBlockLimitLocked(access.block, session.userId);
    if (limitCheck.locked) return paywallResponse(access.block.taskId ? 'tasks' : 'projects');
    const raw = serialize(access.block);
    if (access.isOwner) return NextResponse.json({ block: raw });
    const managerOwnBlock =
      access.canManage && access.block.teamId && access.block.createdById === session.userId;
    const privacy = (access.block.team?.schedulePrivacy ?? 'BUSY') as SchedulePrivacy;
    const masked =
      shouldMaskBlock(access.block, session.userId, privacy) && !managerOwnBlock
        ? { ...maskBlock(raw), masked: true }
        : raw;
    return NextResponse.json({ block: masked });
  } catch (error) {
    console.error('Get schedule block error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

const updateSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().max(4000).optional().nullable(),
  type: z
    .enum(['TASK', 'MEETING', 'FOCUS', 'BREAK', 'PERSONAL', 'ROUTINE', 'UNAVAILABLE'])
    .optional(),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  allDay: z.boolean().optional(),
  taskId: z.string().min(1).optional().nullable(),
  projectId: z.string().min(1).optional().nullable(),
  teamId: z.string().min(1).optional().nullable(),
  userId: z.string().min(1).optional().nullable(),
  visibility: z.enum(['BUSY', 'DETAILS']).optional(),
  recurrenceRule: z.string().max(100).optional().nullable(),
  recurrenceUntil: z.string().datetime().optional().nullable(),
  scope: z.enum(['single', 'series']).default('single'),
});

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ blockId: string }> }
) {
  return updateHandler(request, params);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ blockId: string }> }
) {
  return updateHandler(request, params);
}

async function updateHandler(
  request: NextRequest,
  paramsPromise: Promise<{ blockId: string }>
) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    const { blockId } = await paramsPromise;
    const access = await resolveAccess(blockId, session.userId);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });
    const limitCheck = await isBlockLimitLocked(access.block, session.userId);
    if (limitCheck.locked) return paywallResponse(access.block.taskId ? 'tasks' : 'projects');
    if (!access.canManage) {
      return NextResponse.json({ error: 'Sem permissão para alterar este bloco' }, { status: 403 });
    }
    const body = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 400 });
    }
    const data = parsed.data;
    const existing = access.block;
    const newStart = data.startAt ? new Date(data.startAt) : existing.startAt;
    const newEnd = data.endAt ? new Date(data.endAt) : existing.endAt;
    if (Number.isNaN(newStart.getTime()) || Number.isNaN(newEnd.getTime())) {
      return NextResponse.json({ error: 'Datas inválidas' }, { status: 400 });
    }
    if (newEnd.getTime() <= newStart.getTime()) {
      return NextResponse.json({ error: 'A hora de fim tem de ser posterior ao início' }, { status: 400 });
    }
    if (newEnd.getTime() - newStart.getTime() > MAX_BLOCK_MS) {
      return NextResponse.json({ error: 'O bloco não pode ter mais de 24 horas' }, { status: 400 });
    }

    const targetTeamId = data.teamId === undefined ? existing.teamId : data.teamId;
    const targetUserId = data.userId === undefined ? existing.userId : data.userId;

    if (data.userId && data.userId !== session.userId) {
      if (!targetTeamId) {
        return NextResponse.json(
          { error: 'É obrigatório indicar a equipa para atribuir a outro membro' },
          { status: 400 }
        );
      }
      const [actorMembership, targetMembership] = await Promise.all([
        prisma.teamMember.findUnique({
          where: { teamId_userId: { teamId: targetTeamId, userId: session.userId } },
        }),
        prisma.teamMember.findUnique({
          where: { teamId_userId: { teamId: targetTeamId, userId: data.userId } },
        }),
      ]);
      if (!actorMembership) {
        return NextResponse.json({ error: 'Não é membro desta equipa' }, { status: 403 });
      }
      const canManageTeam =
        actorMembership.role === 'OWNER' ||
        hasPermission(actorMembership.role, actorMembership.permissions, 'schedule.manage');
      if (!canManageTeam) {
        return NextResponse.json(
          { error: 'Sem permissão para reatribuir blocos a outros membros' },
          { status: 403 }
        );
      }
      if (!targetMembership) {
        return NextResponse.json({ error: 'O membro indicado não pertence à equipa' }, { status: 400 });
      }
    }

    let projectId = data.projectId === undefined ? existing.projectId : data.projectId;
    if (data.taskId) {
      const task = await prisma.task.findUnique({ where: { id: data.taskId }, include: { project: true } });
      if (!task || task.hidden) {
        return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
      }
      if (isTaskLocked(limitCheck.access, task)) return paywallResponse('tasks');
      if (!(await canActOnResource(session.userId, task, 'tasks.view'))) {
        return NextResponse.json({ error: 'Sem acesso a esta tarefa' }, { status: 403 });
      }
      if (data.projectId === undefined) projectId = task.projectId;
    }
    if (data.projectId && !data.taskId) {
      const project = await prisma.project.findUnique({ where: { id: data.projectId } });
      if (project && isProjectLocked(limitCheck.access, project)) {
        return paywallResponse('projects');
      }
    }

    let normalizedRule: string | null | undefined = undefined;
    if (data.recurrenceRule !== undefined) {
      normalizedRule = data.recurrenceRule ? normalizeRecurrenceRule(data.recurrenceRule) : null;
      if (data.recurrenceRule && !normalizedRule) {
        return NextResponse.json({ error: 'Regra de recorrência inválida' }, { status: 400 });
      }
    }
    const recurrenceUntil =
      data.recurrenceUntil === undefined
        ? undefined
        : data.recurrenceUntil
          ? new Date(data.recurrenceUntil)
          : null;
    if (recurrenceUntil && Number.isNaN(recurrenceUntil.getTime())) {
      return NextResponse.json({ error: 'Data-limite da recorrência inválida' }, { status: 400 });
    }

    const commonFields: Record<string, unknown> = {
      ...(data.title !== undefined ? { title: data.title.trim() } : {}),
      ...(data.notes !== undefined ? { notes: data.notes?.trim() || null } : {}),
      ...(data.type !== undefined ? { type: data.type } : {}),
      ...(data.allDay !== undefined ? { allDay: data.allDay } : {}),
      ...(data.taskId !== undefined ? { taskId: data.taskId } : {}),
      ...(data.projectId !== undefined || data.taskId !== undefined ? { projectId } : {}),
      ...(data.teamId !== undefined ? { teamId: data.teamId } : {}),
      ...(data.userId !== undefined ? { userId: data.userId } : {}),
      ...(data.visibility !== undefined ? { visibility: data.visibility } : {}),
      ...(normalizedRule !== undefined
        ? { recurrenceRule: normalizedRule, ...(normalizedRule ? {} : { seriesId: null, recurrenceUntil: null }) }
        : {}),
      ...(recurrenceUntil !== undefined ? { recurrenceUntil } : {}),
    };

    if (data.scope === 'series' && existing.seriesId) {
      const series = await prisma.planBlock.findMany({
        where: { seriesId: existing.seriesId, startAt: { gte: existing.startAt } },
        orderBy: { startAt: 'asc' },
      });
      const delta = newStart.getTime() - existing.startAt.getTime();
      const duration = newEnd.getTime() - newStart.getTime();
      const targets = series.length > 0 ? series : [existing];
      const updated = await prisma.$transaction(
        targets.map((block) => {
          const nextStart = data.startAt || data.endAt ? new Date(block.startAt.getTime() + delta) : block.startAt;
          const nextEnd =
            data.startAt || data.endAt
              ? new Date(nextStart.getTime() + duration)
              : new Date(block.startAt.getTime() + (newEnd.getTime() - newStart.getTime()));
          return prisma.planBlock.update({
            where: { id: block.id },
            data: {
              ...commonFields,
              startAt: nextStart,
              endAt: nextEnd,
            },
          });
        })
      );
      await logAudit({
        actorId: session.userId,
        teamId: existing.teamId ?? undefined,
        action: 'schedule.block.update',
        entityType: 'PlanBlock',
        entityId: existing.id,
        metadata: { scope: 'series', count: updated.length },
      });
      return NextResponse.json({ blocks: updated.map(serialize) });
    }

    const updated = await prisma.planBlock.update({
      where: { id: existing.id },
      data: {
        ...commonFields,
        startAt: newStart,
        endAt: newEnd,
      },
      include: {
        task: { select: { name: true, completed: true } },
        project: { select: { name: true, client: { select: { name: true } } } },
        timerSessions: { where: { status: 'COMPLETED' }, select: { durationSeconds: true } },
      },
    });

    await logAudit({
      actorId: session.userId,
      teamId: updated.teamId ?? undefined,
      action: 'schedule.block.update',
      entityType: 'PlanBlock',
      entityId: updated.id,
      metadata: { scope: 'single' },
    });

    return NextResponse.json({ block: serialize(updated) });
  } catch (error) {
    console.error('Update schedule block error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ blockId: string }> }
) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    const { blockId } = await params;
    const access = await resolveAccess(blockId, session.userId);
    if ('error' in access) return NextResponse.json({ error: access.error }, { status: access.status });
    const limitCheck = await isBlockLimitLocked(access.block, session.userId);
    if (limitCheck.locked) return paywallResponse(access.block.taskId ? 'tasks' : 'projects');
    if (!access.canManage) {
      return NextResponse.json({ error: 'Sem permissão para eliminar este bloco' }, { status: 403 });
    }
    const scope = request.nextUrl.searchParams.get('scope') === 'series' ? 'series' : 'single';
    let deleted = 0;
    if (scope === 'series' && access.block.seriesId) {
      const result = await prisma.planBlock.deleteMany({
        where: {
          seriesId: access.block.seriesId,
          startAt: { gte: access.block.startAt },
          ...(access.isOwner ? { userId: session.userId } : {}),
        },
      });
      deleted = result.count;
    } else {
      await prisma.planBlock.delete({ where: { id: access.block.id } });
      deleted = 1;
    }
    await logAudit({
      actorId: session.userId,
      teamId: access.block.teamId ?? undefined,
      action: 'schedule.block.delete',
      entityType: 'PlanBlock',
      entityId: access.block.id,
      metadata: { scope, deleted },
    });
    return NextResponse.json({ success: true, deleted });
  } catch (error) {
    console.error('Delete schedule block error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
