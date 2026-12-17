import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAuth } from '@/lib/auth';
import { canActOnResource } from '@/lib/resource-access';
import { getAccountLimitAccess, isTaskLocked, paywallResponse } from '@/lib/account-access';
import { loadTaskForAccess, taskResource, heartbeatFreshSince } from '@/lib/time-access';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const startSchema = z.object({
  taskId: z.string().min(1),
  type: z.enum(['STOPWATCH', 'POMODORO']).default('STOPWATCH'),
  planBlockId: z.string().min(1).optional().nullable(),
});

// POST /api/timer-sessions/start
// Cria uma sessão RUNNING no servidor (presença em equipa) para uma tarefa.
export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json().catch(() => null);
    const parsed = startSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }
    const { taskId, type, planBlockId } = parsed.data;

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
          error: 'Esta tarefa está concluída. Reabre-a para adicionar tempo.',
          code: 'TASK_COMPLETED',
        },
        { status: 409 }
      );
    }

    let linkedBlockId: string | null = null;
    if (planBlockId) {
      const block = await prisma.planBlock.findUnique({ where: { id: planBlockId } });
      if (!block || block.userId !== session.userId) {
        return NextResponse.json({ error: 'Bloco de agenda não encontrado' }, { status: 404 });
      }
      if (block.taskId && block.taskId !== task.id) {
        return NextResponse.json(
          { error: 'O bloco de agenda pertence a outra tarefa' },
          { status: 400 }
        );
      }
      linkedBlockId = block.id;
    }

    // Limpar sessões abandonadas do próprio utilizador (sem heartbeat recente).
    await prisma.timerSession.updateMany({
      where: {
        userId: session.userId,
        status: { in: ['RUNNING', 'PAUSED'] },
        OR: [{ lastHeartbeatAt: null }, { lastHeartbeatAt: { lt: heartbeatFreshSince() } }],
      },
      data: { status: 'DISCARDED', completedAt: new Date(), lastHeartbeatAt: null },
    });

    const now = new Date();
    const timerSession = await prisma.timerSession.create({
      data: {
        type,
        status: 'RUNNING',
        durationSeconds: 0,
        startedAt: now,
        lastHeartbeatAt: now,
        taskId: task.id,
        planBlockId: linkedBlockId,
        projectId: task.projectId,
        userId: session.userId,
        teamId: task.teamId ?? task.project?.teamId ?? null,
      },
      select: { id: true, taskId: true, type: true, startedAt: true, status: true, planBlockId: true },
    });

    return NextResponse.json({ session: timerSession }, { status: 201 });
  } catch (error) {
    console.error('Start timer session error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
