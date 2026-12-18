import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireApiAuth, apiJsonError } from '@/lib/api-auth';
import { accessibleTeamIds, canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isClientLocked,
  isProjectLocked,
  isTaskLocked,
  paywallResponse,
} from '@/lib/account-access';

const taskSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().trim().min(1, 'Nome obrigatório').max(200),
  description: z.string().max(4000).optional().nullable(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  dueAt: z.string().datetime().optional().nullable(),
});

export async function GET(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'read');
  if (!auth) return response;

  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId') || undefined;
    const teamIds = await accessibleTeamIds(auth.userId, 'tasks.view');
    const [access, tasks] = await Promise.all([
      getAccountLimitAccess(auth.userId),
      prisma.task.findMany({
        where: {
          ...(projectId ? { projectId } : {}),
          OR: [
            { userId: auth.userId },
            ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
          ],
        },
        include: {
          project: { select: { id: true, name: true, clientId: true, client: { select: { id: true, name: true } } } },
        },
        orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
        take: 500,
      }),
    ]);

    return NextResponse.json({
      tasks: tasks.map((task) => ({
        ...task,
        locked: isTaskLocked(access, task),
      })),
    });
  } catch (error) {
    console.error('API v1 list tasks error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}

export async function POST(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'write');
  if (!auth) return response;

  try {
    const body = await request.json().catch(() => null);
    const data = taskSchema.parse(body);
    const project = await prisma.project.findUnique({
      where: { id: data.projectId },
      include: { client: { select: { id: true, name: true } } },
    });
    if (!project) return apiJsonError('Projeto não encontrado', 404, 'PROJECT_NOT_FOUND');
    if (!(await canActOnResource(auth.userId, project, 'tasks.create'))) {
      return apiJsonError('Projeto não encontrado', 404, 'PROJECT_NOT_FOUND');
    }

    const access = await getAccountLimitAccess(auth.userId);
    if (isProjectLocked(access, project)) return paywallResponse('projects');
    if (project.clientId && isClientLocked(access, { id: project.clientId })) {
      return paywallResponse('clients');
    }

    const max = await prisma.task.aggregate({
      where: { projectId: project.id },
      _max: { position: true },
    });

    const task = await prisma.task.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        estimatedSeconds: data.estimatedSeconds ?? null,
        dueAt: data.dueAt ? new Date(data.dueAt) : null,
        position: (max._max.position ?? 0) + 1,
        projectId: project.id,
        userId: auth.userId,
        teamId: project.teamId ?? null,
      },
      include: { project: { include: { client: { select: { id: true, name: true } } } } },
    });

    const after = await getAccountLimitAccess(auth.userId);
    return NextResponse.json({ task: { ...task, locked: isTaskLocked(after, task) } }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiJsonError(error.errors[0].message, 400, 'VALIDATION_ERROR');
    }
    console.error('API v1 create task error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}
