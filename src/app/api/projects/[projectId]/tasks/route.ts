import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { z } from 'zod';

const taskSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  description: z.string().optional(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  projectId: z.string().min(1, 'Projeto obrigatório'),
  position: z.number().int().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await requireAuth();
    const { projectId } = await params;

    // Verify project access
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }

    const tasks = await prisma.task.findMany({
      where: { projectId },
      orderBy: { position: 'asc' },
      include: {
        _count: { select: { timerSessions: true } },
      },
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Get tasks error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await requireAuth();
    const { projectId } = await params;
    const body = await request.json();
    const data = taskSchema.parse(body);

    // Verify project access
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }

    // Check tier limits for task creation
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { tier: true },
    });

    const TIER_LIMITS = {
      FREE: 3,
      PERSONAL: -1,
      TEAM: -1,
    };

    const limit = TIER_LIMITS[user?.tier as keyof typeof TIER_LIMITS] || 3;
    if (limit !== -1) {
      const taskCount = await prisma.task.count({
        where: { userId: session.userId },
      });
      if (taskCount >= limit) {
        return NextResponse.json(
          { error: `Limite de ${limit} tarefas atingido no plano gratuito` },
          { status: 403 }
        );
      }
    }

    // Get max position
    const maxPosition = await prisma.task.aggregate({
      where: { projectId },
      _max: { position: true },
    });

    const task = await prisma.task.create({
      data: {
        ...data,
        estimatedSeconds: data.estimatedSeconds || null,
        position: data.position ?? (maxPosition._max.position ?? 0) + 1,
        userId: session.userId,
        projectId,
      },
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create task error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}