import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  getAccountLimitAccess,
  isClientLocked,
  isProjectLocked,
  isTaskLocked,
  isTemplateLocked,
  PAYWALL_ERROR,
  PAYWALL_CODE,
} from '@/lib/account-access';

export class ActionError extends Error {
  status: number;
  code: string;
  extra?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.name = 'ActionError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function actionErrorResponse(error: unknown): NextResponse {
  if (error instanceof ActionError) {
    return NextResponse.json(
      { error: error.message, code: error.code, ...(error.extra ?? {}) },
      { status: error.status }
    );
  }
  console.error('API action error:', error);
  return NextResponse.json({ error: 'Erro interno', code: 'INTERNAL_ERROR' }, { status: 500 });
}

export interface TaskCreateInput {
  projectId?: string | null;
  projectName?: string | null;
  name?: string | null;
  description?: string | null;
  estimatedSeconds?: number | null;
}

/**
 * Cria uma tarefa num projeto existente do utilizador/equipa.
 * Usa as mesmas regras de acesso e bloqueio que a API pública v1.
 */
export async function createTaskCore(userId: string, input: TaskCreateInput) {
  const name = input.name?.trim();
  if (!name) {
    throw new ActionError(400, 'TASK_NAME_REQUIRED', 'Indica o nome da tarefa.');
  }
  const projectId = input.projectId?.trim() || null;
  const projectName = input.projectName?.trim() || null;
  if (!projectId && !projectName) {
    throw new ActionError(400, 'PROJECT_REQUIRED', 'Indica o projeto da tarefa.');
  }

  const access = await getAccountLimitAccess(userId);
  const project = await prisma.project.findFirst({
    where: {
      hidden: false,
      ...(projectId ? { id: projectId } : { name: { equals: projectName!, mode: 'insensitive' } }),
      OR: [{ userId }, { team: { members: { some: { userId } } } }],
    },
    include: { client: { select: { id: true, name: true } } },
    orderBy: { createdAt: 'desc' },
  });
  if (!project) {
    throw new ActionError(404, 'PROJECT_NOT_FOUND', 'Projeto não encontrado.');
  }
  if (isProjectLocked(access, project)) {
    throw new ActionError(402, PAYWALL_CODE, PAYWALL_ERROR, { paywall: true, resource: 'projects' });
  }
  if (project.clientId && isClientLocked(access, { id: project.clientId })) {
    throw new ActionError(402, PAYWALL_CODE, PAYWALL_ERROR, { paywall: true, resource: 'clients' });
  }

  const max = await prisma.task.aggregate({
    where: { projectId: project.id },
    _max: { position: true },
  });
  const task = await prisma.task.create({
    data: {
      name,
      description: input.description?.trim() || null,
      estimatedSeconds:
        typeof input.estimatedSeconds === 'number' && input.estimatedSeconds > 0
          ? Math.round(input.estimatedSeconds)
          : null,
      position: (max._max.position ?? 0) + 1,
      projectId: project.id,
      userId,
      teamId: project.teamId ?? null,
    },
    include: { project: { include: { client: { select: { id: true, name: true } } } } },
  });

  const after = await getAccountLimitAccess(userId);
  return {
    ...task,
    project: task.project
      ? { ...task.project, client: task.project.client }
      : task.project,
    locked: isTaskLocked(after, task),
  };
}

export interface ProjectFromTemplateInput {
  templateId?: string | null;
  templateName?: string | null;
  clientId?: string | null;
  clientName?: string | null;
  projectName?: string | null;
}

/**
 * Cria um projeto (e respetivas tarefas) a partir de um modelo.
 * Usado pela API pública v1, pelo assistente e por fluxos internos.
 */
export async function createProjectFromTemplateCore(userId: string, input: ProjectFromTemplateInput) {
  const access = await getAccountLimitAccess(userId);
  if (isTemplateLocked(access)) {
    throw new ActionError(
      402,
      PAYWALL_CODE,
      'O teu plano não inclui modelos de projetos. Faz upgrade para usar modelos.',
      { paywall: true, resource: 'templates' }
    );
  }

  const templateId = input.templateId?.trim() || null;
  const templateName = input.templateName?.trim() || null;
  if (!templateId && !templateName) {
    throw new ActionError(400, 'TEMPLATE_REQUIRED', 'Indica o modelo (templateId ou templateName).');
  }

  const accessFilter = {
    OR: [
      { userId },
      { team: { members: { some: { userId } } } },
    ],
  };

  const template = templateId
    ? await prisma.template.findFirst({ where: { id: templateId, ...accessFilter } })
    : await prisma.template.findFirst({
        where: {
          ...accessFilter,
          name: { equals: templateName!, mode: 'insensitive' },
        },
        orderBy: { createdAt: 'desc' },
      });

  if (!template) {
    throw new ActionError(404, 'TEMPLATE_NOT_FOUND', 'Modelo não encontrado.');
  }

  let clientId: string | null = input.clientId?.trim() || null;
  const clientName = input.clientName?.trim() || null;
  if (clientId || clientName) {
    const client = clientId
      ? await prisma.client.findFirst({ where: { id: clientId, ...accessFilter } })
      : await prisma.client.findFirst({
          where: {
            ...accessFilter,
            name: { equals: clientName!, mode: 'insensitive' },
          },
          orderBy: { createdAt: 'desc' },
        });
    if (!client) {
      throw new ActionError(404, 'CLIENT_NOT_FOUND', 'Cliente não encontrado.');
    }
    if (isClientLocked(access, client)) {
      throw new ActionError(
        402,
        PAYWALL_CODE,
        PAYWALL_ERROR,
        { paywall: true, resource: 'clients' }
      );
    }
    clientId = client.id;
  }

  const templateData = (template.data ?? {}) as {
    project?: {
      name?: string;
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
    tasks?: Array<{
      name: string;
      description?: string;
      estimatedSeconds?: number;
      position: number;
    }>;
  };

  const projectName = input.projectName?.trim() || templateData.project?.name || template.name;

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        name: projectName,
        description: templateData.project?.description ?? null,
        color: templateData.project?.color || '#6366f1',
        pomodoroConfig: templateData.project?.pomodoroConfig || {
          work: 25,
          shortBreak: 5,
          longBreak: 15,
          longBreakInterval: 4,
        },
        estimatedSeconds: templateData.project?.estimatedSeconds ?? null,
        clientId,
        userId,
      },
      include: { client: true },
    });

    const tasks = Array.isArray(templateData.tasks) ? templateData.tasks : [];
    for (const [index, taskData] of tasks.entries()) {
      await tx.task.create({
        data: {
          name: taskData.name,
          description: taskData.description ?? null,
          estimatedSeconds: taskData.estimatedSeconds ?? null,
          position: taskData.position ?? index,
          projectId: created.id,
          userId,
        },
      });
    }

    return created;
  });

  const after = await getAccountLimitAccess(userId);
  return {
    ...project,
    tasksCreated: Array.isArray(templateData.tasks) ? templateData.tasks.length : 0,
    locked: isProjectLocked(after, project),
  };
}
