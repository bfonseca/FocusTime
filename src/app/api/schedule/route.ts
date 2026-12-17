import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { accessibleTeamIds, canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isProjectLocked,
  isTaskLocked,
  paywallResponse,
} from '@/lib/account-access';
import { hasPermission } from '@/lib/permissions';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import {
  DEFAULT_TIMEZONE,
  DEFAULT_WORK_WEEK,
  materializeOccurrences,
  normalizeRecurrenceRule,
  normalizeScheduleNotifications,
  normalizeWorkWeek,
  totalCapacitySeconds,
} from '@/lib/schedule-core';

export const dynamic = 'force-dynamic';

const MAX_RANGE_MS = 62 * 24 * 60 * 60 * 1000;
const MAX_BLOCK_MS = 24 * 60 * 60 * 1000;

function parseRange(url: URL) {
  const fromRaw = url.searchParams.get('from');
  const toRaw = url.searchParams.get('to');
  if (!fromRaw || !toRaw) return { error: 'from e to são obrigatórios' as const };
  const from = new Date(fromRaw);
  const to = new Date(toRaw);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return { error: 'Datas inválidas' as const };
  }
  if (to.getTime() <= from.getTime()) return { error: 'to tem de ser posterior a from' as const };
  if (to.getTime() - from.getTime() > MAX_RANGE_MS) {
    return { error: 'O intervalo máximo é de 62 dias' as const };
  }
  return { from, to };
}

async function readUserSettings(userId: string) {
  const [row, user] = await Promise.all([
    prisma.scheduleSettings.findUnique({ where: { userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { notifications: true } }),
  ]);
  const raw = (user?.notifications ?? {}) as Record<string, unknown>;
  return {
    timezone: row?.timezone ?? DEFAULT_TIMEZONE,
    workWeek: normalizeWorkWeek(row?.workWeek ?? DEFAULT_WORK_WEEK),
    bufferMinutes: row?.bufferMinutes ?? 5,
    defaultBlockMinutes: row?.defaultBlockMinutes ?? 60,
    notifications: normalizeScheduleNotifications({
      inApp: raw.scheduleInApp,
      email: raw.scheduleEmail,
      reminderMinutes: raw.scheduleReminderMinutes,
    }),
  };
}

function serializeBlock(block: {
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
  locked?: boolean;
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
    locked: Boolean(block.locked),
  };
}

// GET /api/schedule?from=...&to=...
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const range = parseRange(request.nextUrl);
    if ('error' in range) return NextResponse.json({ error: range.error }, { status: 400 });

    const settings = await readUserSettings(session.userId);

    const rawBlocks = await prisma.planBlock.findMany({
      where: {
        userId: session.userId,
        startAt: { lt: range.to },
        endAt: { gt: range.from },
      },
      include: {
        task: { select: { name: true, completed: true, projectId: true } },
        project: { select: { name: true, clientId: true, client: { select: { name: true } } } },
        timerSessions: { where: { status: 'COMPLETED' }, select: { durationSeconds: true } },
      },
      orderBy: { startAt: 'asc' },
      take: 2000,
    });

    const access = await getAccountLimitAccess(session.userId);
    const blocks = rawBlocks.map((block) => {
      let locked = false;
      if (block.taskId) {
        locked =
          access.blockedTasks.has(block.taskId) ||
          access.blockedProjects.has(block.task?.projectId ?? '') ||
          Boolean(
            block.project?.clientId && access.blockedClients.has(block.project.clientId)
          );
      } else if (block.projectId) {
        locked =
          access.blockedProjects.has(block.projectId) ||
          Boolean(
            block.project?.clientId && access.blockedClients.has(block.project.clientId)
          );
      }
      return serializeBlock({ ...block, locked });
    });

    const teamIds = await accessibleTeamIds(session.userId, 'tasks.view');
    const rawTasks = await prisma.task.findMany({
      where: {
        hidden: false,
        completed: false,
        OR: [
          { userId: session.userId },
          ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
        ],
      },
      include: { project: { select: { id: true, name: true, clientId: true, client: { select: { name: true } } } } },
      orderBy: [{ dueAt: 'asc' }, { position: 'asc' }],
      take: 200,
    });

    const plannedByTask = new Map<string, number>();
    for (const block of blocks) {
      if (!block.taskId) continue;
      plannedByTask.set(block.taskId, (plannedByTask.get(block.taskId) ?? 0) + block.plannedSeconds);
    }

    const tasks = rawTasks.map((task) => ({
      id: task.id,
      name: task.name,
      projectId: task.projectId,
      projectName: task.project?.name ?? null,
      clientName: task.project?.client?.name ?? null,
      estimatedSeconds: task.estimatedSeconds,
      accumulatedSeconds: task.accumulatedSeconds,
      dueAt: task.dueAt ? task.dueAt.toISOString() : null,
      completed: task.completed,
      teamId: task.teamId,
      plannedSecondsInRange: plannedByTask.get(task.id) ?? 0,
      locked: isTaskLocked(access, task),
    }));

    const plannedSeconds = blocks.reduce((sum, b) => sum + b.plannedSeconds, 0);
    const actualSeconds = blocks.reduce((sum, b) => sum + b.actualSeconds, 0);
    const availableSeconds = totalCapacitySeconds(
      range.from,
      range.to,
      settings.timezone,
      settings.workWeek
    );

    return NextResponse.json({
      range: { from: range.from.toISOString(), to: range.to.toISOString() },
      blocks,
      tasks,
      settings,
      stats: {
        plannedSeconds,
        actualSeconds,
        availableSeconds,
        overCapacity: plannedSeconds > availableSeconds,
      },
    });
  } catch (error) {
    console.error('Get schedule error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

const createSchema = z.object({
  title: z.string().trim().min(1, 'Título obrigatório').max(200),
  notes: z.string().max(4000).optional().nullable(),
  type: z
    .enum(['TASK', 'MEETING', 'FOCUS', 'BREAK', 'PERSONAL', 'ROUTINE', 'UNAVAILABLE'])
    .default('TASK'),
  startAt: z.string().datetime(),
  endAt: z.string().datetime(),
  allDay: z.boolean().default(false),
  taskId: z.string().min(1).optional().nullable(),
  projectId: z.string().min(1).optional().nullable(),
  teamId: z.string().min(1).optional().nullable(),
  userId: z.string().min(1).optional().nullable(),
  visibility: z.enum(['BUSY', 'DETAILS']).default('BUSY'),
  recurrenceRule: z.string().max(100).optional().nullable(),
  recurrenceUntil: z.string().datetime().optional().nullable(),
});

// POST /api/schedule
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0]?.message ?? 'Dados inválidos' }, { status: 400 });
    }
    const data = parsed.data;
    const startAt = new Date(data.startAt);
    const endAt = new Date(data.endAt);
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      return NextResponse.json({ error: 'Datas inválidas' }, { status: 400 });
    }
    if (endAt.getTime() <= startAt.getTime()) {
      return NextResponse.json({ error: 'A hora de fim tem de ser posterior ao início' }, { status: 400 });
    }
    if (endAt.getTime() - startAt.getTime() > MAX_BLOCK_MS) {
      return NextResponse.json({ error: 'O bloco não pode ter mais de 24 horas' }, { status: 400 });
    }

    let normalizedRule: string | null = null;
    if (data.recurrenceRule && data.recurrenceRule.trim()) {
      normalizedRule = normalizeRecurrenceRule(data.recurrenceRule);
      if (!normalizedRule) {
        return NextResponse.json({ error: 'Regra de recorrência inválida' }, { status: 400 });
      }
    }
    let recurrenceUntil: Date | null = null;
    if (data.recurrenceUntil) {
      recurrenceUntil = new Date(data.recurrenceUntil);
      if (Number.isNaN(recurrenceUntil.getTime())) {
        return NextResponse.json({ error: 'Data-limite da recorrência inválida' }, { status: 400 });
      }
    }

    let targetUserId = data.userId || session.userId;
    let teamId = data.teamId ?? null;

    if (targetUserId !== session.userId) {
      if (!teamId) {
        return NextResponse.json(
          { error: 'É obrigatório indicar a equipa para atribuir a outro membro' },
          { status: 400 }
        );
      }
      const [actorMembership, targetMembership] = await Promise.all([
        prisma.teamMember.findUnique({
          where: { teamId_userId: { teamId, userId: session.userId } },
        }),
        prisma.teamMember.findUnique({
          where: { teamId_userId: { teamId, userId: targetUserId } },
        }),
      ]);
      if (!actorMembership) {
        return NextResponse.json({ error: 'Não é membro desta equipa' }, { status: 403 });
      }
      const canManage =
        actorMembership.role === 'OWNER' ||
        hasPermission(actorMembership.role, actorMembership.permissions, 'schedule.manage');
      if (!canManage) {
        return NextResponse.json(
          { error: 'Sem permissão para agendar blocos para outros membros' },
          { status: 403 }
        );
      }
      if (!targetMembership) {
        return NextResponse.json({ error: 'O membro indicado não pertence à equipa' }, { status: 400 });
      }
    } else if (teamId) {
      const membership = await prisma.teamMember.findUnique({
        where: { teamId_userId: { teamId, userId: session.userId } },
      });
      if (!membership) {
        return NextResponse.json({ error: 'Não é membro desta equipa' }, { status: 403 });
      }
    }

    const access = await getAccountLimitAccess(session.userId);
    let projectId: string | null = data.projectId ?? null;
    if (data.taskId) {
      const task = await prisma.task.findUnique({
        where: { id: data.taskId },
        include: { project: true },
      });
      if (!task || task.hidden) {
        return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
      }
      if (isTaskLocked(access, task)) return paywallResponse('tasks');
      if (!(await canActOnResource(session.userId, task, 'tasks.view'))) {
        return NextResponse.json({ error: 'Sem acesso a esta tarefa' }, { status: 403 });
      }
      if (!projectId) projectId = task.projectId;
      if (!teamId) teamId = task.teamId ?? task.project?.teamId ?? null;
    }
    if (data.projectId && !data.taskId) {
      const project = await prisma.project.findUnique({ where: { id: data.projectId } });
      if (project && isProjectLocked(access, project)) return paywallResponse('projects');
    }

    const targetSettingsRow = await prisma.scheduleSettings.findUnique({
      where: { userId: targetUserId },
      select: { timezone: true },
    });
    const timezone = targetSettingsRow?.timezone ?? DEFAULT_TIMEZONE;
    const occurrences = materializeOccurrences(
      startAt,
      endAt,
      normalizedRule,
      recurrenceUntil,
      timezone
    );
    const seriesId = normalizedRule ? randomUUID() : null;

    const created = await prisma.$transaction(
      occurrences.map((occ) =>
        prisma.planBlock.create({
          data: {
            title: data.title.trim(),
            notes: data.notes?.trim() || null,
            type: data.type,
            startAt: occ.startAt,
            endAt: occ.endAt,
            allDay: data.allDay ?? false,
            taskId: data.taskId ?? null,
            projectId,
            userId: targetUserId,
            createdById: session.userId,
            teamId,
            visibility: data.visibility ?? 'BUSY',
            recurrenceRule: normalizedRule,
            recurrenceUntil: normalizedRule ? recurrenceUntil : null,
            seriesId,
          },
        })
      )
    );

    await logAudit({
      actorId: session.userId,
      teamId: teamId ?? undefined,
      action: 'schedule.block.create',
      entityType: 'PlanBlock',
      entityId: created[0]?.id ?? 'unknown',
      metadata: {
        count: created.length,
        seriesId,
        taskId: data.taskId ?? null,
        userId: targetUserId,
      },
    });

    return NextResponse.json(
      {
        blocks: created.map((block) => ({
          id: block.id,
          title: block.title,
          type: block.type,
          startAt: block.startAt.toISOString(),
          endAt: block.endAt.toISOString(),
          userId: block.userId,
          teamId: block.teamId,
          seriesId: block.seriesId,
          recurrenceRule: block.recurrenceRule,
        })),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create schedule block error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
