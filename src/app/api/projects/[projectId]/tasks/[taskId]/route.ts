import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { taskHasInvoicedSessions } from '@/lib/billing';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';

const updateTaskSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  accumulatedSeconds: z.number().int().min(0).optional(),
  completed: z.boolean().optional(),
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

    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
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
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }

    if (await taskHasInvoicedSessions(taskId)) {
      const changes = Object.entries(data).filter(
        ([key, value]) => key !== 'hidden' && value !== undefined
      );
      if (changes.length > 0) {
        return NextResponse.json(
          { error: 'Tarefa com registos faturados não pode ser editada; só pode ser escondida' },
          { status: 409 }
        );
      }
    }

    // If moving to different project, verify access
    if (data.projectId && data.projectId !== task.projectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: data.projectId,
          OR: [
            { userId: session.userId },
            { team: { members: { some: { userId: session.userId } } } },
          ],
        },
      });
      if (!project) {
        return NextResponse.json({ error: 'Projeto destino não encontrado' }, { status: 404 });
      }
    }

    const updatedTask = await prisma.task.update({
      where: { id: taskId },
      data: {
        ...data,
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

    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }

    if (await taskHasInvoicedSessions(taskId)) {
      return NextResponse.json(
        { error: 'Tarefa tem registos faturados: só pode ser escondida, não eliminada' },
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