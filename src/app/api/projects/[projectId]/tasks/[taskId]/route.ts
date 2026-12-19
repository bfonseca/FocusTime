import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { taskHasInvoicedSessions, taskHasTimeSessions } from '@/lib/billing';
import { canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isProjectLocked,
  isTaskLocked,
  paywallResponse,
} from '@/lib/account-access';
import { logAudit } from '@/lib/audit';
import { countActiveTaskSessions } from '@/lib/time-access';
import { z } from 'zod';

const updateTaskSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  accumulatedSeconds: z.number().int().min(0).optional(),
  completed: z.boolean().optional(),
  dueAt: z.string().datetime().optional().nullable(),
  position: z.number().int().optional(),
  projectId: z.string().optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  hidden: z.boolean().optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; taskId: string }> }
) {
  try {
    const session = await requireAuth();
    const { taskId } = await params;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        project: true,
        timerSessions: {
          orderBy: { startedAt: 'desc' },
          take: 20,
        },
      },
    });

    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');
    if (!(await canActOnResource(session.userId, task, 'tasks.view'))) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }

    return NextResponse.json({ task });
  } catch (error) {
    console.error('Get task error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; taskId: string }> }
) {
  try {
    const session = await requireAuth();
    const { taskId } = await params;
    const body = await request.json();
    const data = updateTaskSchema.parse(body);

    // Verify ownership
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });

    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');

    const needsEdit = Object.keys(data).some((key) => key !== 'hidden' && data[key as keyof typeof data] !== undefined);
    if (needsEdit && !(await canActOnResource(session.userId, task, 'tasks.edit'))) {
      return NextResponse.json({ error: 'Sem permissão para editar esta tarefa' }, { status: 403 });
    }
    if (data.hidden !== undefined && !(await canActOnResource(session.userId, task, 'billing.hide'))) {
      return NextResponse.json({ error: 'Sem permissão para esconder esta tarefa' }, { status: 403 });
    }

    if (await taskHasInvoicedSessions(taskId)) {
      const changes = Object.entries(data).filter(
        ([key, value]) => key !== 'hidden' && key !== 'completed' && value !== undefined
      );
      if (changes.length > 0) {
        return NextResponse.json(
          { error: 'Tarefa com registos faturados não pode ser editada; só pode ser escondida' },
          { status: 409 }
        );
      }
    }

    // Impedir concluir enquanto existirem contagens em curso (próprias ou de equipa).
    if (data.completed === true && !task.completed) {
      const activeCount = await countActiveTaskSessions(taskId);
      if (activeCount > 0) {
        return NextResponse.json(
          {
            error:
              'Existem contagens em curso nesta tarefa. Para a concluir, para primeiro as contagens.',
            code: 'ACTIVE_TIMERS',
            activeCount,
          },
          { status: 409 }
        );
      }
    }

    // If moving to different project, verify access
    let destinationTeamId: string | null | undefined = undefined;
    if (data.projectId && data.projectId !== task.projectId) {
      const project = await prisma.project.findUnique({ where: { id: data.projectId } });
      if (!project) {
        return NextResponse.json({ error: 'Projeto destino não encontrado' }, { status: 404 });
      }
      if (isProjectLocked(access, project)) return paywallResponse('projects');
      if (!(await canActOnResource(session.userId, project, 'tasks.edit'))) {
        return NextResponse.json({ error: 'Projeto destino não encontrado' }, { status: 404 });
      }
      destinationTeamId = project.teamId ?? null;
    }

    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: {
        ...data,
        dueAt: data.dueAt === undefined ? undefined : data.dueAt ? new Date(data.dueAt) : null,
        ...(destinationTeamId !== undefined ? { teamId: destinationTeamId } : {}),
        estimatedSeconds: data.estimatedSeconds === undefined ? undefined : data.estimatedSeconds,
      },
    });

    if (data.hidden !== undefined) {
      await logAudit({
        actorId: session.userId,
        action: data.hidden ? 'task.hide' : 'task.unhide',
        entityType: 'Task',
        entityId: taskId,
      });
    }

    return NextResponse.json({ task: updatedTask });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update task error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string; taskId: string }> }
) {
  try {
    const session = await requireAuth();
    const { taskId } = await params;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { project: true },
    });

    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');
    if (!(await canActOnResource(session.userId, task, 'tasks.delete'))) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }

    if (await taskHasInvoicedSessions(taskId)) {
      return NextResponse.json(
        { error: 'Tarefa tem registos faturados: só pode ser escondida, não eliminada' },
        { status: 409 }
      );
    }
    if (await taskHasTimeSessions(taskId)) {
      return NextResponse.json(
        {
          error:
            'Tarefa tem registos de tempo: esconde-a (hidden) em vez de eliminares para não perder histórico.',
          code: 'TASK_HAS_TIME_SESSIONS',
        },
        { status: 409 }
      );
    }

    await prisma.task.delete({ where: { id: taskId } });
    await logAudit({
      actorId: session.userId,
      action: 'task.delete',
      entityType: 'Task',
      entityId: taskId,
      metadata: { name: task.name },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete task error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}