import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { getTeamAccess } from '@/lib/team-access';
import { effectivePermissions, hasPermission } from '@/lib/permissions';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import {
  DEFAULT_TIMEZONE,
  DEFAULT_WORK_WEEK,
  maskBlock,
  normalizeScheduleNotifications,
  normalizeWorkWeek,
  shouldMaskBlock,
  totalCapacitySeconds,
  type SchedulePrivacy,
} from '@/lib/schedule-core';

export const dynamic = 'force-dynamic';

const MAX_RANGE_MS = 62 * 24 * 60 * 60 * 1000;

function parseRange(url: URL): { from: Date; to: Date } | { error: string } {
  const fromRaw = url.searchParams.get('from');
  const toRaw = url.searchParams.get('to');
  if (!fromRaw || !toRaw) return { error: 'from e to são obrigatórios' };
  const from = new Date(fromRaw);
  const to = new Date(toRaw);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return { error: 'Datas inválidas' };
  }
  if (to.getTime() <= from.getTime()) return { error: 'to tem de ser posterior a from' };
  if (to.getTime() - from.getTime() > MAX_RANGE_MS) {
    return { error: 'O intervalo máximo é de 62 dias' };
  }
  return { from, to };
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();
    const url = request.nextUrl;
    const teamId = url.searchParams.get('teamId') ?? '';
    if (!teamId) return NextResponse.json({ error: 'teamId obrigatório' }, { status: 400 });
    const range = parseRange(url);
    if ('error' in range) return NextResponse.json({ error: range.error }, { status: 400 });

    const access = await getTeamAccess(teamId, session.userId);
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });

    const permissions = effectivePermissions(access.membership.role, access.membership.permissions);
    const canManage = permissions.has('schedule.manage') || access.membership.role === 'OWNER';
    const canView = canManage || permissions.has('schedule.view');
    if (!canView) {
      return NextResponse.json(
        { error: 'Sem permissão para ver a agenda desta equipa' },
        { status: 403 }
      );
    }

    const team = await prisma.team.findUnique({
      where: { id: teamId },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });
    if (!team) return NextResponse.json({ error: 'Equipa não encontrada' }, { status: 404 });

    const memberIds = team.members.map((m) => m.userId);
    const settingsRows = await prisma.scheduleSettings.findMany({
      where: { userId: { in: memberIds } },
    });
    const settingsByUser = new Map(settingsRows.map((row) => [row.userId, row]));

    const rawBlocks = await prisma.planBlock.findMany({
      where: {
        userId: { in: memberIds },
        startAt: { lt: range.to },
        endAt: { gt: range.from },
      },
      include: {
        task: { select: { id: true, name: true, completed: true } },
        project: { select: { id: true, name: true, client: { select: { name: true } } } },
        timerSessions: {
          where: { status: 'COMPLETED' },
          select: { durationSeconds: true },
        },
      },
      orderBy: { startAt: 'asc' },
      take: 2000,
    });

    const teamPrivacy = (team.schedulePrivacy ?? 'BUSY') as SchedulePrivacy;
    const blocksByMember = new Map<string, Array<Record<string, unknown>>>();
    const statsByMember = new Map<string, { plannedSeconds: number; actualSeconds: number }>();

    for (const member of team.members) {
      blocksByMember.set(member.userId, []);
      statsByMember.set(member.userId, { plannedSeconds: 0, actualSeconds: 0 });
    }

    for (const block of rawBlocks) {
      if (!block.userId) continue;
      const actualSeconds = block.timerSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
      const plannedSeconds = Math.max(
        0,
        Math.round((block.endAt.getTime() - block.startAt.getTime()) / 1000)
      );
      const raw = {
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
      const managerOwnTeamBlock =
        canManage && block.teamId === team.id && block.createdById === session.userId;
      const shouldMask =
        shouldMaskBlock(block, session.userId, teamPrivacy) && !managerOwnTeamBlock;
      const visible = shouldMask ? maskBlock(raw) : raw;
      blocksByMember.get(block.userId)?.push(visible);
      const stats = statsByMember.get(block.userId);
      if (stats) {
        stats.plannedSeconds += plannedSeconds;
        stats.actualSeconds += actualSeconds;
      }
    }

    const rawTasks = await prisma.task.findMany({
      where: {
        hidden: false,
        completed: false,
        OR: [{ teamId }, { userId: { in: memberIds } }],
      },
      include: { project: { select: { id: true, name: true, client: { select: { name: true } } } } },
      orderBy: [{ dueAt: 'asc' }, { position: 'asc' }],
      take: 200,
    });

    const plannedByTask = new Map<string, number>();
    for (const block of rawBlocks) {
      if (!block.taskId) continue;
      const secs = Math.max(
        0,
        Math.round((block.endAt.getTime() - block.startAt.getTime()) / 1000)
      );
      plannedByTask.set(block.taskId, (plannedByTask.get(block.taskId) ?? 0) + secs);
    }

    const teamTasks = rawTasks.map((task) => ({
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
      userId: task.userId,
      plannedSecondsInRange: plannedByTask.get(task.id) ?? 0,
    }));

    const members = team.members.map((member) => {
      const row = settingsByUser.get(member.userId);
      const timezone = row?.timezone ?? DEFAULT_TIMEZONE;
      const workWeek = normalizeWorkWeek(row?.workWeek ?? DEFAULT_WORK_WEEK);
      const capacitySeconds = totalCapacitySeconds(range.from, range.to, timezone, workWeek);
      const stats = statsByMember.get(member.userId) ?? { plannedSeconds: 0, actualSeconds: 0 };
      return {
        id: member.userId,
        name: member.user.name ?? member.user.email,
        email: member.user.email,
        avatarUrl: member.user.avatarUrl,
        role: member.role,
        permissions: effectivePermissions(member.role, member.permissions),
        settings: {
          timezone,
          workWeek,
          bufferMinutes: row?.bufferMinutes ?? 5,
          defaultBlockMinutes: row?.defaultBlockMinutes ?? 60,
        },
        capacitySeconds,
        plannedSeconds: stats.plannedSeconds,
        actualSeconds: stats.actualSeconds,
        overCapacity: stats.plannedSeconds > capacitySeconds,
        blocks: blocksByMember.get(member.userId) ?? [],
        tasks: teamTasks.filter((task) => task.userId === member.userId),
      };
    });

    return NextResponse.json({
      team: {
        id: team.id,
        name: team.name,
        schedulePrivacy: teamPrivacy,
        scheduleNotifications: normalizeScheduleNotifications(team.scheduleNotifications),
        canManage,
        canView,
      },
      range: { from: range.from.toISOString(), to: range.to.toISOString() },
      members,
      tasks: teamTasks,
      notifications: normalizeScheduleNotifications(team.scheduleNotifications),
    });
  } catch (error) {
    console.error('Get team schedule error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

const putSchema = z.object({
  teamId: z.string().min(1),
  schedulePrivacy: z.enum(['BUSY', 'DETAILS']).optional(),
  scheduleNotifications: z
    .object({
      inApp: z.boolean().optional(),
      email: z.boolean().optional(),
      reminderMinutes: z.number().int().optional(),
    })
    .optional(),
});

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json().catch(() => null);
    const parsed = putSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }
    const { teamId, schedulePrivacy, scheduleNotifications } = parsed.data;
    const access = await getTeamAccess(teamId, session.userId);
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
    const canManage =
      access.membership.role === 'OWNER' ||
      hasPermission(access.membership.role, access.membership.permissions, 'schedule.manage');
    if (!canManage) {
      return NextResponse.json(
        { error: 'Sem permissão para alterar as definições de agenda da equipa' },
        { status: 403 }
      );
    }

    const data: {
      schedulePrivacy?: 'BUSY' | 'DETAILS';
      scheduleNotifications?: Prisma.InputJsonValue;
    } = {};
    if (schedulePrivacy) data.schedulePrivacy = schedulePrivacy;
    if (scheduleNotifications) {
      data.scheduleNotifications = normalizeScheduleNotifications({
        ...normalizeScheduleNotifications(access.team.scheduleNotifications),
        ...scheduleNotifications,
      }) as unknown as Prisma.InputJsonValue;
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'Nada para atualizar' }, { status: 400 });
    }

    const updated = await prisma.team.update({
      where: { id: teamId },
      data,
    });

    await logAudit({
      actorId: session.userId,
      teamId,
      action: 'team.schedule.settings',
      entityType: 'Team',
      entityId: teamId,
      metadata: data as Record<string, unknown>,
    });

    return NextResponse.json({
      team: {
        id: updated.id,
        name: updated.name,
        schedulePrivacy: updated.schedulePrivacy,
        scheduleNotifications: normalizeScheduleNotifications(updated.scheduleNotifications),
        canManage,
      },
    });
  } catch (error) {
    console.error('Update team schedule settings error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
