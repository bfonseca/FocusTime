import { prisma } from '@/lib/prisma';
import {
  DEFAULT_TIMEZONE,
  DEFAULT_WORK_WEEK,
  formatDurationLabel,
  freeSlotsForRange,
  normalizeWorkWeek,
  sumIntervalsSeconds,
  totalCapacitySeconds,
  type Interval,
} from '@/lib/schedule-core';

export interface AdvisorProposal {
  id: string;
  taskId: string | null;
  taskName: string;
  projectName: string | null;
  memberId: string;
  memberName: string;
  startAt: string;
  endAt: string;
  durationSeconds: number;
  reason: string;
}

export interface AdvisorResult {
  range: { from: string; to: string };
  generatedAt: string;
  proposals: AdvisorProposal[];
  warnings: string[];
}

interface MemberState {
  memberId: string;
  name: string;
  email: string;
  freeSlots: Interval[];
  totalFreeSeconds: number;
}

const SLOT_STEP_MS = 15 * 60 * 1000;
const MAX_CHUNK_SECONDS = 120 * 60;
const MIN_CHUNK_SECONDS = 15 * 60;

function ceilToQuarter(dateMs: number): number {
  return Math.ceil(dateMs / SLOT_STEP_MS) * SLOT_STEP_MS;
}

function removeInterval(slots: Interval[], start: number, end: number): Interval[] {
  const next: Interval[] = [];
  for (const slot of slots) {
    if (end <= slot.start || start >= slot.end) {
      next.push(slot);
      continue;
    }
    if (start > slot.start) next.push({ start: slot.start, end: start });
    if (end < slot.end) next.push({ start: end, end: slot.end });
  }
  return next;
}

/**
 * Gera sugestões de planeamento para uma equipa sem gravar nada.
 * As permissões (schedule.manage/OWNER) são verificadas na rota API.
 */
export async function generateAdvisorSuggestions(input: {
  teamId: string;
  from: Date;
  to: Date;
  memberIds?: string[];
  userId?: string;
}): Promise<AdvisorResult> {
  const { teamId, from, to, memberIds } = input;
  const warnings: string[] = [];
  const proposals: AdvisorProposal[] = [];
  const range = { from: from.toISOString(), to: to.toISOString() };
  const generatedAt = new Date().toISOString();
  if (!(to instanceof Date) || !(from instanceof Date) || Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
    return { range, generatedAt, proposals, warnings: ['Datas inválidas.'] };
  }
  if (to.getTime() <= from.getTime()) {
    return { range, generatedAt, proposals, warnings: ['A data de fim tem de ser posterior à data de início.'] };
  }
  if (to.getTime() - from.getTime() > 31 * 24 * 60 * 60 * 1000) {
    return { range, generatedAt, proposals, warnings: ['O intervalo máximo para sugestões é de 31 dias.'] };
  }

  const members = await prisma.teamMember.findMany({
    where: { teamId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { joinedAt: 'asc' },
  });
  const allowedIds = new Set(members.map((m) => m.userId));
  const selectedIds =
    memberIds && memberIds.length > 0
      ? memberIds.filter((id) => allowedIds.has(id))
      : members.map((m) => m.userId);
  if (selectedIds.length === 0) {
    return { range, generatedAt, proposals, warnings: ['Nenhum membro selecionado para o planeamento.'] };
  }

  const now = Date.now();
  const effectiveFrom = from.getTime() < now ? new Date(now) : from;
  const states: MemberState[] = [];

  for (const memberId of selectedIds) {
    const membership = members.find((m) => m.userId === memberId);
    if (!membership) continue;
    const memberName = membership.user.name ?? membership.user.email;
    const [settings, blocks] = await Promise.all([
      prisma.scheduleSettings.findUnique({ where: { userId: memberId } }),
      prisma.planBlock.findMany({
        where: { userId: memberId, startAt: { lt: to }, endAt: { gt: from } },
        select: { startAt: true, endAt: true },
      }),
    ]);
    const timezone = settings?.timezone ?? DEFAULT_TIMEZONE;
    const workWeek = normalizeWorkWeek(settings?.workWeek ?? DEFAULT_WORK_WEEK);
    const bufferMinutes = settings?.bufferMinutes ?? 5;
    const capacitySeconds = totalCapacitySeconds(from, to, timezone, workWeek);
    const plannedSeconds = blocks.reduce(
      (sum, block) =>
        sum +
        Math.max(
          0,
          Math.round(
            (Math.min(block.endAt.getTime(), to.getTime()) -
              Math.max(block.startAt.getTime(), from.getTime())) /
              1000
          )
        ),
      0
    );
    if (plannedSeconds > capacitySeconds) {
      warnings.push(
        `Sobrecarga: ${memberName} tem ${formatDurationLabel(plannedSeconds)} planeadas para ${formatDurationLabel(
          capacitySeconds
        )} de capacidade.`
      );
    }
    const slots = freeSlotsForRange(
      effectiveFrom,
      to,
      timezone,
      workWeek,
      blocks,
      bufferMinutes
    ).filter((slot) => slot.end > now && slot.end - slot.start >= MIN_CHUNK_SECONDS * 1000);
    states.push({
      memberId,
      name: memberName,
      email: membership.user.email,
      freeSlots: slots,
      totalFreeSeconds: sumIntervalsSeconds(slots),
    });
  }

  if (states.length === 0) {
    return { range, generatedAt, proposals, warnings };
  }

  const personalMemberIds = states.map((s) => s.memberId);
  const tasks = await prisma.task.findMany({
    where: {
      hidden: false,
      completed: false,
      OR: [
        { teamId },
        ...(personalMemberIds.length > 0
          ? [{ teamId: null, userId: { in: personalMemberIds } }]
          : []),
      ],
    },
    include: { project: { select: { name: true } } },
    take: 200,
  });
  tasks.sort((a, b) => {
    const aDue = a.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const bDue = b.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
    if (aDue !== bDue) return aDue - bDue;
    return (b.estimatedSeconds ?? 0) - (a.estimatedSeconds ?? 0);
  });

  if (tasks.length === 0) {
    warnings.push('Não há tarefas por planear neste período.');
    return { range, generatedAt, proposals, warnings };
  }

  const taskIds = tasks.map((t) => t.id);
  const existingTaskBlocks = await prisma.planBlock.findMany({
    where: {
      taskId: { in: taskIds },
      startAt: { lt: to },
      endAt: { gt: from },
    },
    select: { taskId: true, startAt: true, endAt: true },
  });
  const plannedByTask = new Map<string, number>();
  for (const block of existingTaskBlocks) {
    if (!block.taskId) continue;
    const secs = Math.max(
      0,
      Math.round(
        (Math.min(block.endAt.getTime(), to.getTime()) -
          Math.max(block.startAt.getTime(), from.getTime())) /
          1000
      )
    );
    plannedByTask.set(block.taskId, (plannedByTask.get(block.taskId) ?? 0) + secs);
  }

  let counter = 0;

  for (const task of tasks) {
    if (counter >= 60) break;
    const plannedTaskSeconds = plannedByTask.get(task.id) ?? 0;
    let remainingSeconds: number;
    if (task.estimatedSeconds && task.estimatedSeconds > 0) {
      if (plannedTaskSeconds >= task.estimatedSeconds) continue;
      remainingSeconds = Math.max(30 * 60, task.estimatedSeconds - plannedTaskSeconds);
    } else {
      remainingSeconds = 3600;
    }
    const dueMs = task.dueAt?.getTime() ?? null;
    if (dueMs !== null && dueMs < now) {
      warnings.push(`Prazo em risco: ${task.name} tem o prazo já ultrapassado.`);
    }
    const dueInRange = dueMs !== null && dueMs >= effectiveFrom.getTime() && dueMs <= to.getTime();
    let taskProposed = 0;

    while (remainingSeconds > 0 && counter < 60) {
      // Escolher membro com mais tempo livre que tenha um encaixe válido.
      const ordered = [...states].sort((a, b) => b.totalFreeSeconds - a.totalFreeSeconds);
      let chosen: { state: MemberState; start: number; end: number; chunkSeconds: number } | null = null;
      const desired = Math.min(remainingSeconds, MAX_CHUNK_SECONDS);
      for (const state of ordered) {
        if (state.totalFreeSeconds < MIN_CHUNK_SECONDS) continue;
        let bestCandidate: { start: number; end: number; gapSeconds: number } | null = null;
        for (const slot of state.freeSlots) {
          if (dueInRange && dueMs !== null && slot.start >= dueMs) continue;
          const start = ceilToQuarter(Math.max(slot.start, now));
          const latestEnd = dueInRange && dueMs !== null ? Math.min(slot.end, dueMs) : slot.end;
          const gapSeconds = Math.floor((latestEnd - start) / 1000 / 900) * 900;
          if (gapSeconds < MIN_CHUNK_SECONDS) continue;
          if (!bestCandidate || start < bestCandidate.start) {
            bestCandidate = { start, end: latestEnd, gapSeconds };
          }
        }
        if (bestCandidate) {
          const chunkSeconds = Math.min(desired, bestCandidate.gapSeconds);
          chosen = {
            state,
            start: bestCandidate.start,
            end: bestCandidate.start + chunkSeconds * 1000,
            chunkSeconds,
          };
          break;
        }
      }

      if (!chosen) {
        warnings.push(`Sem espaço livre para ${task.name} (${formatDurationLabel(remainingSeconds)} por planear).`);
        break;
      }

      const reasonParts: string[] = [];
      if (dueInRange) reasonParts.push('prazo mais próximo');
      reasonParts.push(`maior disponibilidade (${formatDurationLabel(chosen.state.totalFreeSeconds)})`);
      proposals.push({
        id: `prop-${++counter}`,
        taskId: task.id,
        taskName: task.name,
        projectName: task.project?.name ?? null,
        memberId: chosen.state.memberId,
        memberName: chosen.state.name,
        startAt: new Date(chosen.start).toISOString(),
        endAt: new Date(chosen.end).toISOString(),
        durationSeconds: chosen.chunkSeconds,
        reason: reasonParts.join(' · '),
      });
      taskProposed += 1;

      chosen.state.freeSlots = removeInterval(chosen.state.freeSlots, chosen.start, chosen.end);
      chosen.state.totalFreeSeconds = sumIntervalsSeconds(chosen.state.freeSlots);
      remainingSeconds -= chosen.chunkSeconds;
      plannedByTask.set(task.id, (plannedByTask.get(task.id) ?? 0) + chosen.chunkSeconds);
      if (chosen.chunkSeconds === 0) break;
    }

    if (dueInRange && taskProposed === 0 && task.estimatedSeconds) {
      warnings.push(`Prazo em risco: ${task.name} pode não ter blocos suficientes antes do prazo.`);
    }
  }

  return { range, generatedAt, proposals, warnings };
}
