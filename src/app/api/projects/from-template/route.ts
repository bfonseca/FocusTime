import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth, requireTier } from '@/lib/auth';
import { z } from 'zod';

const createFromTemplateSchema = z.object({
  templateId: z.string().min(1),
  projectName: z.string().min(1).max(200).optional(),
  clientId: z.string().optional().nullable(),
});

export async function POST(request: NextRequest) {
  try {
    // Require paid tier for templates
    await requireTier(['PERSONAL', 'TEAM']);
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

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

    // Check tier limits for project creation
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { tier: true },
    });

    const TIER_LIMITS = {
      FREE: 1,
      PERSONAL: -1,
      TEAM: -1,
    };

    const limit = TIER_LIMITS[user?.tier as keyof typeof TIER_LIMITS] || 1;
    if (limit !== -1) {
      const projectCount = await prisma.project.count({
        where: { userId: session.userId },
      });
      if (projectCount >= limit) {
        return NextResponse.json(
          { error: `Limite de ${limit} projeto atingido no plano gratuito` },
          { status: 403 }
        );
      }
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