import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { resolveTierLimits } from '@/lib/tier-limits';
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

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { tier: true },
    });
    if (!user) {
      return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
    }

    const limits = await resolveTierLimits(user.tier);

    const clientName = data.clientName?.trim() || null;
    const projectName = data.projectName?.trim() || 'Pessoal';

    const result = await prisma.$transaction(async (tx) => {
      // Cliente: reutiliza se existir
      let clientId: string | null = null;
      if (clientName) {
        const existing = await tx.client.findFirst({ where: { userId, name: clientName } });
        if (existing) {
          clientId = existing.id;
        } else {
          if (limits.clients !== -1) {
            const count = await tx.client.count({ where: { userId } });
            if (count >= limits.clients) {
              throw new Error(`LIMIT_CLIENTS:${limits.clients}`);
            }
          }
          const created = await tx.client.create({
            data: { name: clientName, color: '#6366f1', userId },
          });
          clientId = created.id;
        }
      }

      // Projeto: reutiliza se existir com o mesmo nome e cliente
      let project = await tx.project.findFirst({
        where: { userId, name: projectName, clientId: clientId ?? null },
      });
      if (!project) {
        if (limits.projects !== -1) {
          const count = await tx.project.count({ where: { userId, clientId: clientId ?? null } });
          if (count >= limits.projects) {
            throw new Error(`LIMIT_PROJECTS:${limits.projects}`);
          }
        }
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

      // Tarefas: o limite é por projeto (não total da conta).
      if (limits.tasks !== -1) {
        const taskCount = await tx.task.count({ where: { projectId: project.id } });
        if (taskCount >= limits.tasks) {
          throw new Error(`LIMIT_TASKS:${limits.tasks}`);
        }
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
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    const message = error instanceof Error ? error.message : '';
    if (message.startsWith('LIMIT_CLIENTS:')) {
      return NextResponse.json(
        { error: `Limite de ${message.split(':')[1]} clientes atingido no plano atual` },
        { status: 403 }
      );
    }
    if (message.startsWith('LIMIT_PROJECTS:')) {
      return NextResponse.json(
        { error: `Limite de ${message.split(':')[1]} projetos por cliente atingido no plano atual` },
        { status: 403 }
      );
    }
    if (message.startsWith('LIMIT_TASKS:')) {
      return NextResponse.json(
        { error: `Limite de ${message.split(':')[1]} tarefas por projeto atingido no plano atual` },
        { status: 403 }
      );
    }
    console.error('Workspace task create error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
