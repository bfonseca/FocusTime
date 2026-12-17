import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { canActOnResource } from '@/lib/resource-access';
import { getAccountLimitAccess, isTaskLocked, paywallResponse } from '@/lib/account-access';
import { loadTaskForAccess, taskResource } from '@/lib/time-access';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const manualSchema = z.object({
  taskId: z.string().min(1),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  type: z.enum(['STOPWATCH', 'POMODORO']).default('STOPWATCH'),
  note: z.string().trim().max(2000).optional().nullable(),
});

// GET /api/timer-sessions?taskId=... — lista registos concluídos de uma tarefa.
export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();
    const taskId = request.nextUrl.searchParams.get('taskId');
    if (!taskId) {
      return NextResponse.json({ error: 'taskId obrigatório' }, { status: 400 });
    }
    const task = await loadTaskForAccess(taskId);
    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');
    if (!(await canActOnResource(session.userId, taskResource(task), 'tasks.view'))) {
      return NextResponse.json({ error: 'Sem permissão para ver estes registos' }, { status: 403 });
    }

    const sessions = await prisma.timerSession.findMany({
      where: { taskId, status: 'COMPLETED' },
      orderBy: { startedAt: 'desc' },
      take: 200,
      select: {
        id: true,
        type: true,
        startedAt: true,
        completedAt: true,
        durationSeconds: true,
        invoiced: true,
        invoiceNumber: true,
        invoiceDate: true,
        note: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error('List timer sessions error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

// POST /api/timer-sessions — criar registo manual (mesma tabela das contagens normais).
export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json().catch(() => null);
    const parsed = manualSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }
    const { taskId, type } = parsed.data;
    const start = new Date(parsed.data.startedAt);
    const end = new Date(parsed.data.completedAt);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return NextResponse.json({ error: 'Datas inválidas' }, { status: 400 });
    }
    if (end.getTime() <= start.getTime()) {
      return NextResponse.json(
        { error: 'A hora de fim tem de ser posterior à hora de início' },
        { status: 400 }
      );
    }
    const durationSeconds = Math.max(1, Math.round((end.getTime() - start.getTime()) / 1000));
    if (durationSeconds > 60 * 60 * 24 * 31) {
      return NextResponse.json({ error: 'O registo não pode ter mais de 31 dias' }, { status: 400 });
    }

    const task = await loadTaskForAccess(taskId);
    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');
    if (!(await canActOnResource(session.userId, taskResource(task), 'time.record'))) {
      return NextResponse.json(
        { error: 'Sem permissão para registar tempo nesta tarefa' },
        { status: 403 }
      );
    }
    if (task.completed) {
      return NextResponse.json(
        {
          error: 'Esta tarefa está concluída. Reabre-a para adicionar registos.',
          code: 'TASK_COMPLETED',
        },
        { status: 409 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.timerSession.create({
        data: {
          type,
          status: 'COMPLETED',
          durationSeconds,
          pomodoroCycle: 0,
          startedAt: start,
          completedAt: end,
          note: parsed.data.note ? parsed.data.note.trim() || null : null,
          taskId: task.id,
          projectId: task.projectId,
          userId: session.userId,
          teamId: task.teamId ?? task.project?.teamId ?? null,
        },
        select: {
          id: true,
          type: true,
          status: true,
          startedAt: true,
          completedAt: true,
          durationSeconds: true,
          invoiced: true,
          note: true,
        },
      });
      const updatedTask = await tx.task.update({
        where: { id: task.id },
        data: { accumulatedSeconds: { increment: durationSeconds } },
        select: { id: true, accumulatedSeconds: true },
      });
      return { created, updatedTask };
    });

    await logAudit({
      actorId: session.userId,
      teamId: task.teamId ?? task.project?.teamId ?? null,
      action: 'time.manual.create',
      entityType: 'TimerSession',
      entityId: result.created.id,
      metadata: { taskId: task.id, durationSeconds },
    });

    return NextResponse.json(
      {
        session: result.created,
        task: result.updatedTask,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Create manual timer session error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
