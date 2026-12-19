import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { projectHasInvoicedSessions, projectHasTimeSessions } from '@/lib/billing';
import { canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isClientLocked,
  isProjectLocked,
  paywallResponse,
} from '@/lib/account-access';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';

const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  hidden: z.boolean().optional(),
  clientId: z.string().optional().nullable(),
  pomodoroConfig: z.object({
    work: z.number().int().positive(),
    shortBreak: z.number().int().positive(),
    longBreak: z.number().int().positive(),
    longBreakInterval: z.number().int().positive(),
  }).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await requireAuth();
    const { projectId } = await params;

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        client: true,
        tasks: {
          orderBy: { position: 'asc' },
          include: { _count: { select: { timerSessions: true } } },
        },
      },
    });

    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isProjectLocked(access, project)) return paywallResponse('projects');
    if (!(await canActOnResource(session.userId, project, 'projects.view'))) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }

    return NextResponse.json({ project });
  } catch (error) {
    console.error('Get project error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await requireAuth();
    const { projectId } = await params;
    const body = await request.json();
    const data = updateProjectSchema.parse(body);

    const project = await prisma.project.findUnique({ where: { id: projectId } });

    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isProjectLocked(access, project)) return paywallResponse('projects');

    const needsEdit = Object.keys(data).some((key) => key !== 'hidden' && data[key as keyof typeof data] !== undefined);
    if (needsEdit && !(await canActOnResource(session.userId, project, 'projects.edit'))) {
      return NextResponse.json({ error: 'Sem permissão para editar este projeto' }, { status: 403 });
    }
    if (data.hidden !== undefined && !(await canActOnResource(session.userId, project, 'billing.hide'))) {
      return NextResponse.json({ error: 'Sem permissão para esconder este projeto' }, { status: 403 });
    }

    if (await projectHasInvoicedSessions(projectId)) {
      const changes = Object.entries(data).filter(
        ([key, value]) => key !== 'hidden' && value !== undefined
      );
      if (changes.length > 0) {
        return NextResponse.json(
          { error: 'Projeto com registos faturados não pode ser editado; só pode ser escondido' },
          { status: 409 }
        );
      }
    }

    // Verify client access if provided
    if (data.clientId) {
      const client = await prisma.client.findUnique({ where: { id: data.clientId } });
      if (!client) {
        return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
      }
      if (isClientLocked(access, client)) return paywallResponse('clients');
      if (!(await canActOnResource(session.userId, client, 'clients.view'))) {
        return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
      }
      if (project.teamId && client.teamId && project.teamId !== client.teamId) {
        return NextResponse.json(
          { error: 'O cliente pertence a outra equipa' },
          { status: 400 }
        );
      }
    }

    const updatedProject = await prisma.project.update({
      where: { id: projectId },
      data: {
        ...data,
        pomodoroConfig: data.pomodoroConfig || project.pomodoroConfig as any,
      },
      include: { client: true },
    });

    if (data.hidden !== undefined) {
      await logAudit({
        actorId: session.userId,
        action: data.hidden ? 'project.hide' : 'project.unhide',
        entityType: 'Project',
        entityId: projectId,
      });
    }

    return NextResponse.json({ project: updatedProject });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update project error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ projectId: string }> }
) {
  try {
    const session = await requireAuth();
    const { projectId } = await params;

    const project = await prisma.project.findUnique({ where: { id: projectId } });

    if (!project) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isProjectLocked(access, project)) return paywallResponse('projects');
    if (!(await canActOnResource(session.userId, project, 'projects.delete'))) {
      return NextResponse.json({ error: 'Projeto não encontrado' }, { status: 404 });
    }

    if (await projectHasInvoicedSessions(projectId)) {
      return NextResponse.json(
        { error: 'Projeto tem registos faturados: só pode ser escondido, não eliminado' },
        { status: 409 }
      );
    }
    if (await projectHasTimeSessions(projectId)) {
      return NextResponse.json(
        {
          error:
            'Projeto tem registos de tempo: esconde-o (hidden) em vez de eliminares para não perder histórico.',
          code: 'PROJECT_HAS_TIME_SESSIONS',
        },
        { status: 409 }
      );
    }

    await prisma.project.delete({ where: { id: projectId } });
    await logAudit({
      actorId: session.userId,
      action: 'project.delete',
      entityType: 'Project',
      entityId: projectId,
      metadata: { name: project.name },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete project error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}