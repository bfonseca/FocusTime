import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isProjectLocked,
  isTaskLocked,
  paywallResponse,
} from '@/lib/account-access';
import { z } from 'zod';

const taskSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  description: z.string().optional(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  projectId: z.string().min(1, 'Projeto obrigatório'),
  dueAt: z.string().datetime().optional().nullable(),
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
    const project = await prisma.project.findUnique({ where: { id: projectId } });

    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isProjectLocked(access, project)) return paywallResponse('projects');
    if (!(await canActOnResource(session.userId, project, 'tasks.view'))) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }

    const tasks = await prisma.task.findMany({
      where: { projectId },
      orderBy: { position: 'asc' },
      include: {
        _count: { select: { timerSessions: true } },
      },
    });
    const enrichedTasks = tasks.map((task) => ({
      ...task,
      locked: isTaskLocked(access, task),
    }));

    return NextResponse.json({ tasks: enrichedTasks });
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
    const project = await prisma.project.findUnique({ where: { id: projectId } });

    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isProjectLocked(access, project)) return paywallResponse('projects');
    if (!(await canActOnResource(session.userId, project, 'tasks.create'))) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }

    // Get max position
    const maxPosition = await prisma.task.aggregate({
      where: { projectId },
      _max: { position: true },
    });

    const task = await prisma.task.create({
      data: {
        ...data,
        dueAt: data.dueAt ? new Date(data.dueAt) : null,
        estimatedSeconds: data.estimatedSeconds || null,
        position: data.position ?? (maxPosition._max.position ?? 0) + 1,
        userId: session.userId,
        teamId: project.teamId ?? null,
        projectId,
      },
    });

    const after = await getAccountLimitAccess(session.userId);
    return NextResponse.json(
      { task: { ...task, locked: isTaskLocked(after, task) } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create task error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}