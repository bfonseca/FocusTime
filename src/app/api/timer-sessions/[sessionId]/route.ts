import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { canActOnResource } from '@/lib/resource-access';
import { getAccountLimitAccess, isTaskLocked, paywallResponse } from '@/lib/account-access';
import { loadTaskForAccess, taskResource } from '@/lib/time-access';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const heartbeatSchema = z.object({
  status: z.enum(['RUNNING', 'PAUSED']).optional(),
  elapsedSeconds: z.number().int().nonnegative().optional(),
  note: z.string().trim().max(2000).optional().nullable(),
});

const editSchema = z.object({
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  note: z.string().trim().max(2000).optional().nullable(),
});

function parseRange(startedAt: string, completedAt: string) {
  const start = new Date(startedAt);
  const end = new Date(completedAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return { error: 'Datas inválidas' } as const;
  }
  if (end.getTime() <= start.getTime()) {
    return { error: 'A hora de fim tem de ser posterior à hora de início' } as const;
  }
  const durationSeconds = Math.max(1, Math.round((end.getTime() - start.getTime()) / 1000));
  if (durationSeconds > 60 * 60 * 24 * 31) {
    return { error: 'O registo não pode ter mais de 31 dias' } as const;
  }
  return { start, end, durationSeconds } as const;
}

async function loadSessionWithTask(sessionId: string) {
  return prisma.timerSession.findUnique({
    where: { id: sessionId },
    include: { task: { include: { project: { select: { teamId: true, clientId: true } } } } },
  });
}

// PATCH /api/timer-sessions/[sessionId] — heartbeat / pausa de sessão em curso.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const session = await requireAuth();
    const { sessionId } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = heartbeatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }

    const existing = await loadSessionWithTask(sessionId);
    if (!existing || existing.userId !== session.userId) {
      return NextResponse.json({ error: 'Sessão não encontrada' }, { status: 404 });
    }
    if (existing.status !== 'RUNNING' && existing.status !== 'PAUSED') {
      return NextResponse.json({ error: 'Sessão já terminada' }, { status: 409 });
    }
    if (existing.task) {
      const access = await getAccountLimitAccess(session.userId);
      if (isTaskLocked(access, existing.task)) return paywallResponse('tasks');
    }

    const status = parsed.data.status ?? existing.status;
    const now = new Date();
    const updated = await prisma.timerSession.update({
      where: { id: sessionId },
      data: {
        status,
        lastHeartbeatAt: now,
        pausedAt:
          status === 'PAUSED' ? existing.pausedAt ?? now : null,
        ...(parsed.data.elapsedSeconds !== undefined
          ? { durationSeconds: parsed.data.elapsedSeconds }
          : {}),
        ...(parsed.data.note !== undefined
          ? { note: parsed.data.note ? parsed.data.note.trim() || null : null }
          : {}),
      },
      select: { id: true, status: true, lastHeartbeatAt: true, durationSeconds: true },
    });

    return NextResponse.json({ session: updated });
  } catch (error) {
    console.error('Heartbeat timer session error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

// PUT /api/timer-sessions/[sessionId] — editar um registo concluído.
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const session = await requireAuth();
    const { sessionId } = await params;
    const body = await request.json().catch(() => null);
    const parsed = editSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }
    const range = parseRange(parsed.data.startedAt, parsed.data.completedAt);
    if ('error' in range) {
      return NextResponse.json({ error: range.error }, { status: 400 });
    }

    const existing = await loadSessionWithTask(sessionId);
    if (!existing) {
      return NextResponse.json({ error: 'Registo não encontrado' }, { status: 404 });
    }
    if (existing.status !== 'COMPLETED') {
      return NextResponse.json({ error: 'Só é possível editar registos concluídos' }, { status: 409 });
    }
    if (existing.invoiced) {
      return NextResponse.json(
        { error: 'Registos faturados não podem ser editados' },
        { status: 409 }
      );
    }
    if (!existing.task) {
      return NextResponse.json({ error: 'Tarefa do registo não encontrada' }, { status: 404 });
    }
    const task = await loadTaskForAccess(existing.taskId as string);
    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');
    if (!(await canActOnResource(session.userId, taskResource(task), 'time.record'))) {
      return NextResponse.json({ error: 'Sem permissão para editar este registo' }, { status: 403 });
    }

    const delta = range.durationSeconds - existing.durationSeconds;
    const result = await prisma.$transaction(async (tx) => {
      const updatedSession = await tx.timerSession.update({
        where: { id: sessionId },
        data: {
          startedAt: range.start,
          completedAt: range.end,
          durationSeconds: range.durationSeconds,
          ...(parsed.data.note !== undefined
            ? { note: parsed.data.note ? parsed.data.note.trim() || null : null }
            : {}),
        },
      });
      let updatedTask = await tx.task.findUnique({
        where: { id: task.id },
        select: { accumulatedSeconds: true },
      });
      if (delta !== 0) {
        updatedTask = await tx.task.update({
          where: { id: task.id },
          data: { accumulatedSeconds: Math.max(0, (updatedTask?.accumulatedSeconds ?? 0) + delta) },
          select: { accumulatedSeconds: true },
        });
      }
      return { updatedSession, accumulatedSeconds: updatedTask?.accumulatedSeconds ?? 0 };
    });

    await logAudit({
      actorId: session.userId,
      teamId: task.teamId ?? task.project?.teamId ?? null,
      action: 'time.edit',
      entityType: 'TimerSession',
      entityId: sessionId,
      metadata: {
        taskId: task.id,
        fromSeconds: existing.durationSeconds,
        toSeconds: range.durationSeconds,
      },
    });

    return NextResponse.json({
      session: {
        id: result.updatedSession.id,
        type: result.updatedSession.type,
        startedAt: result.updatedSession.startedAt,
        completedAt: result.updatedSession.completedAt,
        durationSeconds: result.updatedSession.durationSeconds,
        invoiced: result.updatedSession.invoiced,
        note: result.updatedSession.note ?? '',
      },
      task: { id: task.id, accumulatedSeconds: result.accumulatedSeconds },
    });
  } catch (error) {
    console.error('Update timer session error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

// DELETE /api/timer-sessions/[sessionId] — eliminar/descartar sessão (não faturada).
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const session = await requireAuth();
    const { sessionId } = await params;

    const existing = await loadSessionWithTask(sessionId);
    if (!existing) {
      return NextResponse.json({ error: 'Registo não encontrado' }, { status: 404 });
    }
    if (existing.invoiced) {
      return NextResponse.json(
        { error: 'Registos faturados não podem ser eliminados' },
        { status: 409 }
      );
    }
    if (!existing.taskId) {
      return NextResponse.json({ error: 'Tarefa do registo não encontrada' }, { status: 404 });
    }
    const task = await loadTaskForAccess(existing.taskId);
    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');
    if (!(await canActOnResource(session.userId, taskResource(task), 'time.record'))) {
      return NextResponse.json({ error: 'Sem permissão para eliminar este registo' }, { status: 403 });
    }

    const wasCompleted = existing.status === 'COMPLETED';
    const result = await prisma.$transaction(async (tx) => {
      await tx.timerSession.delete({ where: { id: sessionId } });
      if (!wasCompleted) {
        const current = await tx.task.findUnique({
          where: { id: task.id },
          select: { accumulatedSeconds: true },
        });
        return current?.accumulatedSeconds ?? 0;
      }
      const current = await tx.task.findUnique({
        where: { id: task.id },
        select: { accumulatedSeconds: true },
      });
      const updated = await tx.task.update({
        where: { id: task.id },
        data: {
          accumulatedSeconds: Math.max(
            0,
            (current?.accumulatedSeconds ?? 0) - existing.durationSeconds
          ),
        },
        select: { accumulatedSeconds: true },
      });
      return updated.accumulatedSeconds;
    });

    await logAudit({
      actorId: session.userId,
      teamId: task.teamId ?? task.project?.teamId ?? null,
      action: wasCompleted ? 'time.delete' : 'time.discard',
      entityType: 'TimerSession',
      entityId: sessionId,
      metadata: { taskId: task.id, durationSeconds: existing.durationSeconds },
    });

    return NextResponse.json({
      success: true,
      task: { id: task.id, accumulatedSeconds: result },
    });
  } catch (error) {
    console.error('Delete timer session error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
