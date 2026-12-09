import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const userId = session.userId;

    // Get the user's device fingerprint from the request
    const body = await request.json().catch(() => ({}));
    const fingerprint = body.fingerprint;

    if (!fingerprint) {
      return NextResponse.json({ error: 'Fingerprint required' }, { status: 400 });
    }

    // Find anonymous session for this fingerprint
    const anonSession = await prisma.anonymousSession.findUnique({
      where: { deviceFingerprint: fingerprint },
    });

    if (!anonSession || !anonSession.data) {
      return NextResponse.json({ migrated: { tasks: 0, sessions: 0 } });
    }

    const anonData = anonSession.data as {
      tasks: Array<{
        id: string;
        name: string;
        projectName: string;
        clientName?: string;
        estimatedSeconds?: number;
        accumulatedSeconds: number;
        position: number;
      }>;
      timerSessions: Array<{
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
        pomodoroConfig?: {
          work: number;
          shortBreak: number;
          longBreak: number;
          longBreakInterval: number;
        };
      }>;
      currentTimerId?: string;
    };

    // Check tier limits
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { tier: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const TIER_LIMITS = {
      FREE: { tasks: 3, projects: 1, clients: 1 },
      PERSONAL: { tasks: -1, projects: -1, clients: -1 },
      TEAM: { tasks: -1, projects: -1, clients: -1 },
    };

    const limits = TIER_LIMITS[user.tier as keyof typeof TIER_LIMITS] || TIER_LIMITS.FREE;

    // Count existing user data
    let existingTasks = 0;
    let existingProjects = 0;
    let existingClients = 0;
    
    const counts = await Promise.all([
      prisma.task.count({ where: { userId } }),
      prisma.project.count({ where: { userId } }),
      prisma.client.count({ where: { userId } }),
    ]);
    existingTasks = counts[0];
    existingProjects = counts[1];
    existingClients = counts[2];

    // Migrate in transaction
    const result = await prisma.$transaction(async (tx) => {
      const projectMap = new Map<string, string>(); // anon project name -> real project id
      const clientMap = new Map<string, string>(); // anon client name -> real client id
      const taskMap = new Map<string, string>(); // anon task id -> real task id
      let migratedTasks = 0;
      let migratedSessions = 0;

      // 1. Migrate clients first
      for (const anonTask of anonData.tasks) {
        if (anonTask.clientName && !clientMap.has(anonTask.clientName)) {
          if (existingClients < limits.clients || limits.clients === -1) {
            const client = await tx.client.create({
              data: {
                name: anonTask.clientName,
                color: '#6366f1',
                userId,
              },
            });
            clientMap.set(anonTask.clientName, client.id);
            existingClients++;
          }
        }
      }

      // 2. Migrate projects
      for (const anonTask of anonData.tasks) {
        const projectKey = anonTask.projectName;
        if (!projectMap.has(projectKey)) {
          if (existingProjects < limits.projects || limits.projects === -1) {
            let clientId: string | undefined;
            if (anonTask.clientName) {
              clientId = clientMap.get(anonTask.clientName);
            }

            const project = await tx.project.create({
              data: {
                name: anonTask.projectName,
                color: '#6366f1',
                userId,
                clientId,
                pomodoroConfig: { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
              },
            });
            projectMap.set(projectKey, project.id);
            existingProjects++;
          }
        }
      }

      // 3. Migrate tasks
      for (const anonTask of anonData.tasks) {
        if (existingTasks >= limits.tasks && limits.tasks !== -1) break;

        const projectId = projectMap.get(anonTask.projectName);
        if (!projectId) continue; // Project couldn't be created due to limits

        const task = await tx.task.create({
          data: {
            name: anonTask.name,
            description: '',
            estimatedSeconds: anonTask.estimatedSeconds,
            accumulatedSeconds: anonTask.accumulatedSeconds,
            position: anonTask.position,
            projectId,
            userId,
          },
        });
        taskMap.set(anonTask.id, task.id);
        migratedTasks++;
        existingTasks++;
      }

      // 4. Migrate timer sessions
      // Build a map of anon projectId -> projectName from tasks
      const anonProjectIdToName = new Map<string, string>();
      for (const anonTask of anonData.tasks) {
        // We don't have projectId on tasks, but we can use the task's projectName
        // For timer sessions, they reference projectId which might be the same as task's project
        // Since we don't have a direct mapping, we'll try to find the project by looking at tasks
      }

      for (const anonSession of anonData.timerSessions) {
        if (anonSession.status === 'discarded') continue;

        const taskId = anonSession.taskId ? taskMap.get(anonSession.taskId) : null;
        
        // Find project from task if taskId exists
        let finalProjectId: string | null = null;
        if (taskId) {
          const task = await tx.task.findUnique({ where: { id: taskId }, select: { projectId: true } });
          finalProjectId = task?.projectId || null;
        } else if (anonSession.projectId) {
          // Try to find a project that was created from this anon projectId
          // Since we don't have a direct mapping, we'll look for a project with matching name
          // This is a fallback - ideally the timer session would reference a task
        }

        if (!finalProjectId) continue;

        await tx.timerSession.create({
          data: {
            type: anonSession.type.toUpperCase() as 'STOPWATCH' | 'POMODORO',
            status: anonSession.status.toUpperCase() as 'RUNNING' | 'PAUSED' | 'COMPLETED' | 'DISCARDED',
            durationSeconds: anonSession.durationSeconds,
            pomodoroCycle: anonSession.pomodoroCycle,
            startedAt: new Date(anonSession.startedAt),
            pausedAt: anonSession.pausedAt ? new Date(anonSession.pausedAt) : null,
            completedAt: anonSession.completedAt ? new Date(anonSession.completedAt) : null,
            taskId: taskId || undefined,
            projectId: finalProjectId || undefined,
            userId,
          },
        });
        migratedSessions++;
      }

      // 5. Delete anonymous session after successful migration
      await tx.anonymousSession.delete({ where: { id: anonSession.id } });

      return { migratedTasks, migratedSessions };
    });

    return NextResponse.json({ migrated: result });
  } catch (error) {
    console.error('Anonymous migration error:', error);
    return NextResponse.json({ error: 'Migration failed' }, { status: 500 });
  }
}