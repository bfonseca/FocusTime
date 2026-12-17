import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getAccountLimitAccess, isProjectLocked, paywallResponse } from '@/lib/account-access';
import { z } from 'zod';

const createTaskSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  projectName: z.string().min(1).max(120).optional(),
  clientName: z.string().max(120).optional().nullable(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  dueAt: z.string().datetime().optional().nullable(),
});

// POST /api/workspace/tasks
// Cria uma tarefa a partir dos nomes usados na UI (nome, projeto, cliente),
// criando o projeto e o cliente se ainda não existirem.
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const userId = session.userId;
    const body = await request.json();
    const data = createTaskSchema.parse(body);

    const access = await getAccountLimitAccess(userId);

    const clientName = data.clientName?.trim() || null;
    const projectName = data.projectName?.trim() || 'Pessoal';

    // Se o nome coincidir com um cliente/projeto já bloqueado, não o reutiliza:
    // tentar usar um item bloqueado mostra o paywall (criar novo é permitido).
    let existingClientId: string | null = null;
    if (clientName) {
      const existing = await prisma.client.findFirst({ where: { userId, name: clientName } });
      if (existing) {
        if (!isProjectLocked(access, { id: '__none__', clientId: existing.id })) {
          existingClientId = existing.id;
        } else {
          return paywallResponse('clients');
        }
      }
    }
    const existingProject = await prisma.project.findFirst({
      where: { userId, name: projectName, clientId: existingClientId },
    });
    if (existingProject && isProjectLocked(access, existingProject)) {
      return paywallResponse('projects');
    }

    const result = await prisma.$transaction(async (tx) => {
      // Cliente: reutiliza se existir (já validado acima)
      let clientId: string | null = existingClientId;
      if (clientName && !clientId) {
        const created = await tx.client.create({
          data: { name: clientName, color: '#6366f1', userId },
        });
        clientId = created.id;
      }

      // Projeto: reutiliza se existir com o mesmo nome e cliente
      let project = existingProject;
      if (!project) {
        project = await tx.project.create({
          data: {
            name: projectName,
            color: '#6366f1',
            userId,
            clientId,
            pomodoroConfig: { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
          },
        });
      }

      const maxPosition = await tx.task.aggregate({
        where: { projectId: project.id },
        _max: { position: true },
      });

      const task = await tx.task.create({
        data: {
          name: data.name.trim(),
          dueAt: data.dueAt ? new Date(data.dueAt) : null,
          estimatedSeconds: data.estimatedSeconds ?? null,
          position: (maxPosition._max.position ?? 0) + 1,
          projectId: project.id,
          userId,
          teamId: project.teamId ?? null,
        },
        include: { project: { include: { client: true } } },
      });

      return task;
    });

    const after = await getAccountLimitAccess(userId);
    const clientId = result.project?.clientId ?? null;
    const taskLocked =
      after.blockedTasks.has(result.id) ||
      after.blockedProjects.has(result.projectId) ||
      (clientId ? after.blockedClients.has(clientId) : false);

    return NextResponse.json(
      {
        task: {
          id: result.id,
          name: result.name,
          projectId: result.projectId,
          projectName: result.project?.name ?? projectName,
          clientName: result.project?.client?.name ?? clientName,
          accumulatedSeconds: result.accumulatedSeconds,
          estimatedSeconds: result.estimatedSeconds ?? null,
          dueAt: result.dueAt ? result.dueAt.toISOString() : null,
          completed: result.completed,
          position: result.position,
          locked: taskLocked,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Workspace task create error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
