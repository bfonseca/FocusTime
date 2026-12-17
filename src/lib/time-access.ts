import { prisma } from '@/lib/prisma';

/** Uma sessão sem batimento há mais de 90s é considerada abandonada. */
export const ACTIVE_HEARTBEAT_WINDOW_MS = 90_000;

export type TaskResource = {
  id: string;
  name: string;
  completed: boolean;
  userId: string | null;
  teamId: string | null;
  projectId: string;
  project?: { teamId: string | null; clientId?: string | null } | null;
};

/** Recursos de tarefa para canActOnResource (equipa da tarefa ou do projeto). */
export function taskResource(task: TaskResource) {
  return {
    userId: task.userId,
    teamId: task.teamId ?? task.project?.teamId ?? null,
  };
}

export async function loadTaskForAccess(taskId: string): Promise<TaskResource | null> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      name: true,
      completed: true,
      userId: true,
      teamId: true,
      projectId: true,
      project: { select: { teamId: true, clientId: true } },
    },
  });
  return task;
}

export function heartbeatFreshSince() {
  return new Date(Date.now() - ACTIVE_HEARTBEAT_WINDOW_MS);
}

export async function countActiveTaskSessions(taskId: string) {
  return prisma.timerSession.count({
    where: {
      taskId,
      status: { in: ['RUNNING', 'PAUSED'] },
      lastHeartbeatAt: { gte: heartbeatFreshSince() },
    },
  });
}

export async function hasActiveTaskSessions(taskId: string) {
  return (await countActiveTaskSessions(taskId)) > 0;
}
