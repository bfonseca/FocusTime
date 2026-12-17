import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getAccountLimitAccess, isTaskLocked } from '@/lib/account-access';

export const dynamic = 'force-dynamic';

/**
 * GET /api/timer-sessions/active — contagens em curso/pausadas do utilizador.
 * Serve para retomar a contagem noutro dispositivo ou se o armazenamento local
 * tiver sido limpo. Só considera sessões recentes (evita ressuscitar órfãs antigas).
 */
export async function GET(_request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const now = Date.now();
    const runningSince = new Date(now - 24 * 60 * 60 * 1000);
    const pausedSince = new Date(now - 7 * 24 * 60 * 60 * 1000);

    const rows = await prisma.timerSession.findMany({
      where: {
        userId: session.userId,
        status: { in: ['RUNNING', 'PAUSED'] },
        taskId: { not: null },
        OR: [
          { status: 'RUNNING', lastHeartbeatAt: { gte: runningSince } },
          { status: 'PAUSED', lastHeartbeatAt: { gte: pausedSince } },
        ],
      },
      orderBy: { startedAt: 'desc' },
      take: 5,
      include: {
        task: {
          select: {
            id: true,
            name: true,
            completed: true,
            projectId: true,
            project: { select: { name: true, clientId: true } },
          },
        },
      },
    });

    const access = await getAccountLimitAccess(session.userId);
    const sessions = rows
      .filter(
        (row) =>
          row.task &&
          !row.task.completed &&
          !isTaskLocked(access, {
            id: row.task.id,
            projectId: row.task.projectId,
            project: row.task.project,
          })
      )
      .map((row) => {
        const baseElapsed = Math.max(0, Math.floor(row.durationSeconds ?? 0));
        let elapsedSeconds = baseElapsed;
        if (row.status === 'RUNNING') {
          const heartbeat = (row.lastHeartbeatAt ?? row.startedAt).getTime();
          elapsedSeconds =
            baseElapsed + Math.max(0, Math.floor((now - heartbeat) / 1000));
        } else if (baseElapsed === 0 && row.pausedAt) {
          elapsedSeconds = Math.max(
            0,
            Math.floor((row.pausedAt.getTime() - row.startedAt.getTime()) / 1000)
          );
        }
        return {
          id: row.id,
          taskId: row.taskId as string,
          taskName: row.task?.name ?? 'Tarefa',
          projectId: row.task?.projectId ?? row.projectId,
          projectName: row.task?.project?.name ?? '',
          type: row.type,
          status: row.status,
          isRunning: row.status === 'RUNNING',
          startedAt: row.startedAt,
          elapsedSeconds,
          note: row.note ?? '',
          serverSessionId: row.id,
        };
      });

    return NextResponse.json({ sessions });
  } catch (error) {
    console.error('List active timer sessions error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
