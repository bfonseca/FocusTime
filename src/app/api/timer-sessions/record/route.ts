import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { z } from 'zod';

const recordSchema = z.object({
  taskId: z.string().min(1, 'Tarefa obrigatória'),
  type: z.enum(['STOPWATCH', 'POMODORO']).default('STOPWATCH'),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  durationSeconds: z.number().int().nonnegative(),
  pomodoroCycle: z.number().int().nonnegative().default(0),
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

    const task = await prisma.task.findFirst({
      where: {
        id: data.taskId,
        OR: [
          { userId: session.userId },
          { project: { userId: session.userId } },
          { project: { team: { members: { some: { userId: session.userId } } } } },
        ],
      },
      include: { project: true },
    });

    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }

    const duration = Math.max(0, data.durationSeconds);

    const result = await prisma.$transaction(async (tx) => {
      const timerSession = await tx.timerSession.create({
        data: {
          type: data.type,
          status: 'COMPLETED',
          durationSeconds: duration,
          pomodoroCycle: data.pomodoroCycle,
          startedAt: new Date(data.startedAt),
          completedAt: data.completedAt ? new Date(data.completedAt) : new Date(),
          taskId: task.id,
          projectId: task.projectId,
          userId: session.userId,
          teamId: task.project?.teamId ?? null,
        },
      });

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
