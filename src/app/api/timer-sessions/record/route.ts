import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { canActOnResource } from '@/lib/resource-access';
import { getAccountLimitAccess, isTaskLocked, paywallResponse } from '@/lib/account-access';
import { loadTaskForAccess, taskResource } from '@/lib/time-access';
import { z } from 'zod';

const recordSchema = z.object({
  taskId: z.string().min(1, 'Tarefa obrigatória'),
  type: z.enum(['STOPWATCH', 'POMODORO']).default('STOPWATCH'),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  durationSeconds: z.number().int().nonnegative(),
  pomodoroCycle: z.number().int().nonnegative().default(0),
  sessionId: z.string().min(1).optional(),
  planBlockId: z.string().min(1).optional().nullable(),
  note: z.string().trim().max(2000).optional().nullable(),
});

// POST /api/timer-sessions/record
// Grava um registo de tempo concluído e acumula-o na tarefa.
// É o único motor de persistência de tempo: o frontend mede localmente e
// envia o troço final. Assim nunca há sessões "RUNNING" órfãs na base de dados.
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const body = await request.json();
    const data = recordSchema.parse(body);

    const task = await loadTaskForAccess(data.taskId);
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
          error: 'Esta tarefa está concluída. Reabre-a para adicionar tempo.',
          code: 'TASK_COMPLETED',
        },
        { status: 409 }
      );
    }

    const duration = Math.max(0, data.durationSeconds);
    const startedAt = new Date(data.startedAt);
    const completedAt = data.completedAt ? new Date(data.completedAt) : new Date();

    let existingSession: { planBlockId: string | null } | null = null;
    if (data.sessionId) {
      const existing = await prisma.timerSession.findUnique({ where: { id: data.sessionId } });
      if (
        !existing ||
        existing.userId !== session.userId ||
        existing.taskId !== task.id ||
        (existing.status !== 'RUNNING' && existing.status !== 'PAUSED')
      ) {
        return NextResponse.json({ error: 'Sessão em curso não encontrada' }, { status: 404 });
      }
      existingSession = { planBlockId: existing.planBlockId };
    }
    let bodyBlockId: string | null = null;
    if (data.planBlockId && !data.sessionId) {
      const block = await prisma.planBlock.findUnique({ where: { id: data.planBlockId } });
      if (!block || block.userId !== session.userId) {
        return NextResponse.json({ error: 'Bloco de agenda não encontrado' }, { status: 404 });
      }
      bodyBlockId = block.id;
    }
    const planBlockId = existingSession?.planBlockId ?? bodyBlockId ?? null;

    const result = await prisma.$transaction(async (tx) => {
      const sessionData = {
        type: data.type,
        status: 'COMPLETED' as const,
        durationSeconds: duration,
        pomodoroCycle: data.pomodoroCycle,
        startedAt,
        completedAt,
        pausedAt: null,
        lastHeartbeatAt: null,
        taskId: task.id,
        planBlockId,
        note: data.note ? data.note.trim() || null : null,
        projectId: task.projectId,
        userId: session.userId,
        teamId: task.teamId ?? task.project?.teamId ?? null,
      };
      const timerSession = data.sessionId
        ? await tx.timerSession.update({ where: { id: data.sessionId }, data: sessionData })
        : await tx.timerSession.create({ data: sessionData });

      const updatedTask = await tx.task.update({
        where: { id: task.id },
        data: { accumulatedSeconds: { increment: duration } },
      });

      return { timerSession, task: updatedTask };
    });

    return NextResponse.json(
      {
        timerSession: {
          id: result.timerSession.id,
          type: result.timerSession.type,
          durationSeconds: result.timerSession.durationSeconds,
          startedAt: result.timerSession.startedAt,
          completedAt: result.timerSession.completedAt,
          taskId: result.timerSession.taskId,
          planBlockId: result.timerSession.planBlockId,
          note: result.timerSession.note ?? '',
        },
        task: {
          id: result.task.id,
          accumulatedSeconds: result.task.accumulatedSeconds,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Record timer session error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
