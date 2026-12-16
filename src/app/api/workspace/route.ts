import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { checkOverLimitResolved } from '@/lib/tier-limits';
import { getUsageCounts } from '@/lib/usage';
import { accessibleTeamIds, getEffectiveTier } from '@/lib/resource-access';

// GET /api/workspace
// Devolve as tarefas e projetos do utilizador autenticado, já normalizados
// para o formato que o frontend usa (o mesmo das tarefas anónimas).
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const userId = session.userId;
    const viewerTeams = await accessibleTeamIds(userId, ['tasks.view', 'time.record']);

    const tasks = await prisma.task.findMany({
      where: {
        OR: [
          { userId },
          { project: { userId } },
          ...(viewerTeams.length > 0
            ? [{ project: { teamId: { in: viewerTeams } } }]
            : []),
        ],
      },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      include: { project: { include: { client: true } } },
    });

    const normalizedTasks = tasks.map((task, index) => ({
      id: task.id,
      name: task.name,
      projectId: task.projectId,
      projectName: task.project?.name ?? 'Pessoal',
      clientName: task.project?.client?.name ?? null,
      accumulatedSeconds: task.accumulatedSeconds,
      estimatedSeconds: task.estimatedSeconds ?? null,
      completed: task.completed,
      position: task.position ?? index,
    }));

    const projectMap = new Map<string, { id: string; name: string; clientName: string | null }>();
    for (const task of normalizedTasks) {
      if (!projectMap.has(task.projectId)) {
        projectMap.set(task.projectId, {
          id: task.projectId,
          name: task.projectName,
          clientName: task.clientName,
        });
      }
    }

    const recentSessions = await prisma.timerSession.findMany({
      where: {
        userId,
        status: 'COMPLETED',
      },
      orderBy: { completedAt: 'desc' },
      take: 20,
      select: {
        id: true,
        type: true,
        durationSeconds: true,
        startedAt: true,
        completedAt: true,
        taskId: true,
        task: { select: { name: true } },
      },
    });

    const [counts, tier] = await Promise.all([
      getUsageCounts(userId),
      getEffectiveTier(userId),
    ]);

    return NextResponse.json({
      tasks: normalizedTasks,
      projects: Array.from(projectMap.values()),
      recentSessions,
      counts,
      tier,
      overLimit: await checkOverLimitResolved(tier, counts),
    });
  } catch (error) {
    console.error('Workspace GET error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
