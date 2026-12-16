import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { resolveTierLimits } from '@/lib/tier-limits';
import { z } from 'zod';

const createFromTemplateSchema = z.object({
  templateId: z.string().min(1),
  projectName: z.string().min(1).max(200).optional(),
  clientId: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    // Modelos exigem um plano que os inclua (Pessoal+, Equipas, Equipas+).
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { tier: true },
    });
    const limits = await resolveTierLimits(user?.tier);
    if (!limits.templates) {
      return NextResponse.json(
        { error: 'O plano atual não inclui modelos de projetos' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const data = createFromTemplateSchema.parse(body);

    const template = await prisma.template.findFirst({
      where: {
        id: data.templateId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!template) {
      return NextResponse.json({ error: 'Template não encontrado' }, { status: 404 });
    }

    const templateData = template.data as {
      project: {
        name: string;
        description?: string;
        color?: string;
        estimatedSeconds?: number | null;
        pomodoroConfig?: {
          work: number;
          shortBreak: number;
          longBreak: number;
          longBreakInterval: number;
        };
      };
      tasks: Array<{
        name: string;
        description?: string;
        estimatedSeconds?: number;
        position: number;
      }>;
    };

    // Check tier limits for project creation (por cliente)
    const limit = limits.projects;
    if (limit !== -1) {
      const projectCount = await prisma.project.count({
        where: { userId: session.userId, clientId: data.clientId ?? null },
      });
      if (projectCount >= limit) {
        return NextResponse.json(
          { error: `Limite de ${limit} projetos por cliente atingido no plano atual` },
          { status: 403 }
        );
      }
    }

    if (limits.tasks !== -1 && templateData.tasks.length > limits.tasks) {
      return NextResponse.json(
        { error: `O modelo tem mais de ${limits.tasks} tarefas por projeto` },
        { status: 403 }
      );
    }

    // Verify client if provided
    if (data.clientId) {
      const client = await prisma.client.findFirst({
        where: {
          id: data.clientId,
          OR: [
            { userId: session.userId },
            { team: { members: { some: { userId: session.userId } } } },
          ],
        },
      });
      if (!client) {
        return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
      }
    }

    // Create project and tasks in transaction
    const result = await prisma.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          name: data.projectName || templateData.project.name,
          description: templateData.project.description,
          color: templateData.project.color || '#6366f1',
          pomodoroConfig: templateData.project.pomodoroConfig || { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
          estimatedSeconds: templateData.project.estimatedSeconds ?? null,
          clientId: data.clientId,
          userId: session.userId,
        },
      });

      // Create tasks
      for (const taskData of templateData.tasks) {
        await tx.task.create({
          data: {
            name: taskData.name,
            description: taskData.description,
            estimatedSeconds: taskData.estimatedSeconds,
            position: taskData.position,
            projectId: project.id,
            userId: session.userId,
          },
        });
      }

      return project;
    });

    return NextResponse.json({ project: result }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create from template error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}