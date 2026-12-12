import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

interface AnonTaskPayload {
  id: string;
  name: string;
  projectName: string;
  clientName?: string;
  estimatedSeconds?: number;
  accumulatedSeconds: number;
  position: number;
  completed?: boolean;
}

interface AnonTimerPayload {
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

interface AnonData {
  tasks: AnonTaskPayload[];
  timerSessions: AnonTimerPayload[];
  currentTimerId?: string;
}

const TIER_LIMITS: Record<string, { tasks: number; projects: number; clients: number }> = {
  FREE: { tasks: 3, projects: 1, clients: 1 },
  PERSONAL: { tasks: -1, projects: -1, clients: -1 },
  TEAM: { tasks: -1, projects: -1, clients: -1 },
};

// POST /api/anonymous/migrate
// Importa dados locais (tarefas + registos) para a conta autenticada.
// O corpo pode trazer `data` (preferido) ou apenas `fingerprint`
// (compatibilidade com o fluxo antigo).
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const userId = session.userId;

    const body = await request.json().catch(() => ({}));
    let anonData: AnonData | null = body?.data ?? null;

    let anonSessionId: string | null = null;

    if (!anonData) {
      const fingerprint: string | undefined = body?.fingerprint;
      if (!fingerprint) {
        return NextResponse.json({ error: 'Dados ou fingerprint obrigatórios' }, { status: 400 });
      }
      const anonSession = await prisma.anonymousSession.findUnique({
        where: { deviceFingerprint: fingerprint },
      });
      if (!anonSession) {
        return NextResponse.json({ migrated: { tasks: 0, sessions: 0 } });
      }
      anonData = anonSession.data as unknown as AnonData;
      anonSessionId = anonSession.id;
    }

    if (!anonData || (!anonData.tasks?.length && !anonData.timerSessions?.length)) {
      return NextResponse.json({ migrated: { tasks: 0, sessions: 0 } });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { tier: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
    }

    const limits = TIER_LIMITS[user.tier] ?? TIER_LIMITS.FREE;

    let existingTasks = await prisma.task.count({ where: { userId } });
    let existingProjects = await prisma.project.count({ where: { userId } });
    let existingClients = await prisma.client.count({ where: { userId } });

    const result = await prisma.$transaction(async (tx) => {
      const projectMap = new Map<string, string>();
      const clientMap = new Map<string, string>();
      const taskMap = new Map<string, string>();
      let migratedTasks = 0;
      let migratedSessions = 0;

      const tasks = anonData!.tasks ?? [];
      const sessions = anonData!.timerSessions ?? [];

      // 1. Clientes
      for (const anonTask of tasks) {
        const clientName = anonTask.clientName?.trim();
        if (!clientName || clientMap.has(clientName)) continue;
        const existing = await tx.client.findFirst({ where: { userId, name: clientName } });
        if (existing) {
          clientMap.set(clientName, existing.id);
          continue;
        }
        if (limits.clients !== -1 && existingClients >= limits.clients) continue;
        const client = await tx.client.create({
          data: { name: clientName, color: '#6366f1', userId },
        });
        clientMap.set(clientName, client.id);
        existingClients++;
      }

      // 2. Projetos
      for (const anonTask of tasks) {
        const projectName = anonTask.projectName?.trim() || 'Pessoal';
        if (projectMap.has(projectName)) continue;

        const existing = await tx.project.findFirst({ where: { userId, name: projectName } });
        if (existing) {
          projectMap.set(projectName, existing.id);
          continue;
        }
        if (limits.projects !== -1 && existingProjects >= limits.projects) continue;

        const clientId = anonTask.clientName ? clientMap.get(anonTask.clientName.trim()) : undefined;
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
        existingProjects++;
      }

      // 3. Tarefas
      for (const anonTask of tasks) {
        if (limits.tasks !== -1 && existingTasks >= limits.tasks) break;
        const projectId = projectMap.get(anonTask.projectName?.trim() || 'Pessoal');
        if (!projectId) continue;

        const task = await tx.task.create({
          data: {
            name: anonTask.name,
            estimatedSeconds: anonTask.estimatedSeconds ?? null,
            accumulatedSeconds: anonTask.accumulatedSeconds ?? 0,
            completed: Boolean(anonTask.completed),
            position: anonTask.position ?? 0,
            projectId,
            userId,
          },
        });
        taskMap.set(anonTask.id, task.id);
        migratedTasks++;
        existingTasks++;
      }

      // 4. Registos de tempo
      for (const anonSession of sessions) {
        if (anonSession.status === 'discarded') continue;
        const taskId = anonSession.taskId ? taskMap.get(anonSession.taskId) : null;
        if (!taskId) continue;

        const projectId = await tx.task.findUnique({
          where: { id: taskId },
          select: { projectId: true },
        });
        if (!projectId) continue;

        const duration = Math.max(0, anonSession.durationSeconds ?? 0);

        await tx.timerSession.create({
          data: {
            type: anonSession.type === 'pomodoro' ? 'POMODORO' : 'STOPWATCH',
            status: anonSession.status === 'running' || anonSession.status === 'paused'
              ? 'COMPLETED'
              : 'COMPLETED',
            durationSeconds: duration,
            pomodoroCycle: anonSession.pomodoroCycle ?? 0,
            startedAt: new Date(anonSession.startedAt),
            pausedAt: anonSession.pausedAt ? new Date(anonSession.pausedAt) : null,
            completedAt: anonSession.completedAt ? new Date(anonSession.completedAt) : new Date(),
            taskId,
            projectId: projectId.projectId,
            userId,
          },
        });
        migratedSessions++;
      }

      if (anonSessionId) {
        await tx.anonymousSession.delete({ where: { id: anonSessionId } });
      }

      return { migratedTasks, migratedSessions };
    });

    return NextResponse.json({
      migrated: { tasks: result.migratedTasks, sessions: result.migratedSessions },
    });
  } catch (error) {
    console.error('Anonymous migration error:', error);
    return NextResponse.json({ error: 'Migração falhou' }, { status: 500 });
  }
}
