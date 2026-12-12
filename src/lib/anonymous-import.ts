import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export interface AnonTaskPayload {
  id: string;
  name: string;
  projectName: string;
  clientName?: string | null;
  estimatedSeconds?: number | null;
  accumulatedSeconds: number;
  position: number;
  completed?: boolean;
}

export interface AnonTimerPayload {
  id: string;
  type: 'stopwatch' | 'pomodoro';
  status: 'running' | 'paused' | 'completed' | 'discarded';
  taskId?: string;
  projectId?: string;
  startedAt: string;
  pausedAt?: string;
  completedAt?: string;
  durationSeconds: number;
  pomodoroCycle: number;
}

export interface AnonData {
  tasks?: AnonTaskPayload[];
  timerSessions?: AnonTimerPayload[];
  currentTimerId?: string;
}

export type ImportMode = 'merge' | 'new';

export interface ImportResult {
  tasks: number;
  sessions: number;
  projectsCreated: number;
  clientsCreated: number;
  tasksMerged: number;
}

/**
 * Importa dados locais para a conta.
 * - `merge`: reutiliza projeto/cliente por nome e, se já existir tarefa com o
 *   mesmo nome no mesmo projeto, soma o tempo acumulado e associa os registos.
 * - `new`: cria sempre tarefas novas (projetos/clientes continuam a ser
 *   reutilizados por nome para não fragmentar a organização).
 * Não aplica limites de plano — a conta pode ficar acima do limite e é
 * bloqueada até regularizar (ver `checkOverLimit`).
 */
export async function importAnonymousData(
  userId: string,
  data: AnonData,
  mode: ImportMode
): Promise<ImportResult> {
  const tasks = data.tasks ?? [];
  const sessions = data.timerSessions ?? [];

  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const projectMap = new Map<string, string>();
    const clientMap = new Map<string, string>();
    const taskMap = new Map<string, string>();

    let migratedTasks = 0;
    let migratedSessions = 0;
    let projectsCreated = 0;
    let clientsCreated = 0;
    let tasksMerged = 0;

    // 1. Clientes por nome
    for (const anonTask of tasks) {
      const clientName = anonTask.clientName?.trim();
      if (!clientName || clientMap.has(clientName)) continue;

      const existing = await tx.client.findFirst({ where: { userId, name: clientName } });
      if (existing) {
        clientMap.set(clientName, existing.id);
        continue;
      }
      const created = await tx.client.create({
        data: { name: clientName, color: '#6366f1', userId },
      });
      clientMap.set(clientName, created.id);
      clientsCreated++;
    }

    // 2. Projetos por nome
    for (const anonTask of tasks) {
      const projectName = anonTask.projectName?.trim() || 'Pessoal';
      if (projectMap.has(projectName)) continue;

      const existing = await tx.project.findFirst({ where: { userId, name: projectName } });
      if (existing) {
        projectMap.set(projectName, existing.id);
        continue;
      }
      const clientId = anonTask.clientName
        ? clientMap.get(anonTask.clientName.trim())
        : undefined;
      const project = await tx.project.create({
        data: {
          name: projectName,
          color: '#6366f1',
          userId,
          clientId,
          pomodoroConfig: { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
        },
      });
      projectMap.set(projectName, project.id);
      projectsCreated++;
    }

    // 3. Tarefas
    for (const anonTask of tasks) {
      const projectId = projectMap.get(anonTask.projectName?.trim() || 'Pessoal');
      if (!projectId) continue;

      const accumulated = Math.max(0, Math.round(anonTask.accumulatedSeconds ?? 0));

      if (mode === 'merge') {
        const existing = await tx.task.findFirst({
          where: { projectId, name: anonTask.name, userId },
        });
        if (existing) {
          const updated = await tx.task.update({
            where: { id: existing.id },
            data: { accumulatedSeconds: { increment: accumulated } },
          });
          taskMap.set(anonTask.id, updated.id);
          tasksMerged++;
          continue;
        }
      }

      const task = await tx.task.create({
        data: {
          name: anonTask.name,
          estimatedSeconds: anonTask.estimatedSeconds ?? null,
          accumulatedSeconds: accumulated,
          completed: Boolean(anonTask.completed),
          position: anonTask.position ?? 0,
          projectId,
          userId,
        },
      });
      taskMap.set(anonTask.id, task.id);
      migratedTasks++;
    }

    // 4. Registos de tempo (os descartados não entram)
    for (const anonSession of sessions) {
      if (anonSession.status === 'discarded') continue;
      const taskId = anonSession.taskId ? taskMap.get(anonSession.taskId) : undefined;
      if (!taskId) continue;

      const duration = Math.max(0, Math.round(anonSession.durationSeconds ?? 0));
      if (duration === 0) continue;

      const task = await tx.task.findUnique({
        where: { id: taskId },
        select: { projectId: true },
      });
      if (!task) continue;

      await tx.timerSession.create({
        data: {
          type: anonSession.type === 'pomodoro' ? 'POMODORO' : 'STOPWATCH',
          status: 'COMPLETED',
          durationSeconds: duration,
          pomodoroCycle: anonSession.pomodoroCycle ?? 0,
          startedAt: new Date(anonSession.startedAt),
          pausedAt: anonSession.pausedAt ? new Date(anonSession.pausedAt) : null,
          completedAt: anonSession.completedAt ? new Date(anonSession.completedAt) : new Date(),
          taskId,
          projectId: task.projectId,
          userId,
        },
      });
      migratedSessions++;
    }

    return {
      tasks: migratedTasks,
      sessions: migratedSessions,
      projectsCreated,
      clientsCreated,
      tasksMerged,
    };
  });
}
