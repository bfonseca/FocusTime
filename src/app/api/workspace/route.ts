import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { checkOverLimit } from '@/lib/tiers';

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

    const tasks = await prisma.task.findMany({
      where: {
        OR: [
          { userId },
          { project: { userId } },
          { project: { team: { members: { some: { userId } } } } },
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

    const [taskCount, projectCount, clientCount, user] = await Promise.all([
      prisma.task.count({ where: { userId } }),
      prisma.project.count({ where: { userId } }),
      prisma.client.count({ where: { userId } }),
      prisma.user.findUnique({ where: { id: userId }, select: { tier: true } }),
    ]);

    return NextResponse.json({
      tasks: normalizedTasks,
      projects: Array.from(projectMap.values()),
      recentSessions,
      counts: { tasks: taskCount, projects: projectCount, clients: clientCount },
      tier: user?.tier ?? 'FREE',
      overLimit: checkOverLimit(user?.tier, {
        tasks: taskCount,
        projects: projectCount,
        clients: clientCount,
      }),
    });
  } catch (error) {
    console.error('Workspace GET error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
