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

export interface TasksCreateInput {
  projectId?: string | null;
  projectName?: string | null;
  names?: string[];
}

function normalizeTaskNames(input: string[] | undefined): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const names: string[] = [];
  for (const raw of input) {
    const name = String(raw ?? '').trim().slice(0, 200);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
    if (names.length >= 50) break;
  }
  return names;
}

function accessibleProjectFilter(userId: string) {
  return { OR: [{ userId }, { team: { members: { some: { userId } } } }] };
}

function accessibleClientFilter(userId: string) {
  return { OR: [{ userId }, { team: { members: { some: { userId } } } }] };
}

/** Cria uma ou várias tarefas num projeto existente (uma transação). */
export async function createTasksCore(userId: string, input: TasksCreateInput) {
  const names = normalizeTaskNames(input.names);
  if (names.length === 0) {
    throw new ActionError(400, 'TASK_NAME_REQUIRED', 'Indica pelo menos um nome de tarefa.');
  }
  const projectId = input.projectId?.trim() || null;
  const projectName = input.projectName?.trim() || null;
  if (!projectId && !projectName) {
    throw new ActionError(400, 'PROJECT_REQUIRED', 'Indica o projeto das tarefas.');
  }

  const access = await getAccountLimitAccess(userId);
  const project = await prisma.project.findFirst({
    where: {
      hidden: false,
      ...(projectId ? { id: projectId } : { name: { equals: projectName!, mode: 'insensitive' } }),
      ...accessibleProjectFilter(userId),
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
  const startPosition = (max._max.position ?? 0) + 1;
  const created = await prisma.$transaction(
    names.map((name, index) =>
      prisma.task.create({
        data: {
          name,
          position: startPosition + index,
          projectId: project.id,
          userId,
          teamId: project.teamId ?? null,
        },
      })
    )
  );
  const after = await getAccountLimitAccess(userId);
  return {
    project: { id: project.id, name: project.name, clientName: project.client?.name ?? null },
    tasks: created.map((task) => ({
      id: task.id,
      name: task.name,
      position: task.position,
      locked: isTaskLocked(after, task),
    })),
    tasksCreated: created.length,
  };
}

export interface WorkspaceProjectPlan {
  name?: string | null;
  templateId?: string | null;
  templateName?: string | null;
  tasks?: string[];
}

export interface WorkspacePlanInput {
  clientId?: string | null;
  clientName?: string | null;
  createClient?: boolean;
  projects?: WorkspaceProjectPlan[];
}

/**
 * Cria (se necessário) um cliente e um ou vários projetos, com tarefas
 * personalizadas e/ou a partir de modelos, numa única transação.
 */
export async function createWorkspacePlanCore(userId: string, input: WorkspacePlanInput) {
  const access = await getAccountLimitAccess(userId);
  const projectsInput = Array.isArray(input.projects) ? input.projects : [];
  if (projectsInput.length > 10) {
    throw new ActionError(400, 'TOO_MANY_PROJECTS', 'Podes criar no máximo 10 projetos de cada vez.');
  }

  const clientId = input.clientId?.trim() || null;
  const clientNameRaw = input.clientName?.trim() || null;
  const createClient = Boolean(input.createClient);
  if (!clientId && !clientNameRaw) {
    throw new ActionError(400, 'CLIENT_REQUIRED', 'Indica o cliente.');
  }
  if (projectsInput.length === 0 && !(createClient && clientNameRaw)) {
    throw new ActionError(400, 'PROJECT_REQUIRED', 'Indica pelo menos um projeto.');
  }

  // Resolve o cliente existente e valida bloqueios de plano.
  let existingClient: { id: string; name: string } | null = null;
  if (clientId || clientNameRaw) {
    existingClient = await prisma.client.findFirst({
      where: {
        hidden: false,
        ...(clientId
          ? { id: clientId }
          : { name: { equals: clientNameRaw!, mode: 'insensitive' } }),
        ...accessibleClientFilter(userId),
      },
      select: { id: true, name: true },
      orderBy: { createdAt: 'desc' },
    });
  }
  if (!existingClient && !createClient) {
    throw new ActionError(404, 'CLIENT_NOT_FOUND', 'Cliente não encontrado.');
  }
  if (!existingClient && createClient && !clientNameRaw) {
    throw new ActionError(400, 'CLIENT_NAME_REQUIRED', 'Indica o nome do novo cliente.');
  }
  if (clientNameRaw && clientNameRaw.length > 120) {
    throw new ActionError(400, 'CLIENT_NAME_TOO_LONG', 'O nome do cliente é demasiado longo.');
  }
  if (existingClient && isClientLocked(access, { id: existingClient.id })) {
    throw new ActionError(402, PAYWALL_CODE, PAYWALL_ERROR, { paywall: true, resource: 'clients' });
  }

  // Resolve os modelos e valida o plano antes de criar qualquer coisa.
  interface PreparedProject {
    name: string;
    templateData?: {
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
        position?: number;
      }>;
    };
    tasks: string[];
  }

  const prepared: PreparedProject[] = [];
  const seenProjectNames = new Set<string>();
  for (const [index, rawProject] of projectsInput.entries()) {
    const templateId = rawProject.templateId?.trim() || null;
    const templateName = rawProject.templateName?.trim() || null;
    let templateData: PreparedProject['templateData'];
    let fallbackName = '';
    if (templateId || templateName) {
      if (isTemplateLocked(access)) {
        throw new ActionError(
          402,
          PAYWALL_CODE,
          'O teu plano não inclui modelos de projetos. Faz upgrade para usar modelos.',
          { paywall: true, resource: 'templates' }
        );
      }
      const template = await prisma.template.findFirst({
        where: {
          ...(templateId
            ? { id: templateId }
            : { name: { equals: templateName!, mode: 'insensitive' } }),
          OR: [{ userId }, { team: { members: { some: { userId } } } }],
        },
        orderBy: { createdAt: 'desc' },
      });
      if (!template) {
        throw new ActionError(
          404,
          'TEMPLATE_NOT_FOUND',
          `Modelo “${templateName ?? templateId}” não encontrado.`
        );
      }
      templateData = (template.data ?? {}) as PreparedProject['templateData'];
      fallbackName = template.name;
    }

    const name = (rawProject.name?.trim() || fallbackName || '').slice(0, 200);
    if (!name) {
      throw new ActionError(400, 'PROJECT_NAME_REQUIRED', `Falta o nome do projeto ${index + 1}.`);
    }
    const key = name.toLowerCase();
    if (seenProjectNames.has(key)) {
      throw new ActionError(409, 'PROJECT_DUPLICATED', `O projeto “${name}” está repetido.`);
    }
    seenProjectNames.add(key);

    const templateTasks = Array.isArray(templateData?.tasks)
      ? templateData!.tasks
          .map((task) => ({
            name: String(task?.name ?? '').trim().slice(0, 200),
            description: task?.description ?? null,
            estimatedSeconds:
              typeof task?.estimatedSeconds === 'number' && task.estimatedSeconds > 0
                ? Math.round(task.estimatedSeconds)
                : null,
          }))
          .filter((task) => Boolean(task.name))
      : [];
    const customTasks = normalizeTaskNames(rawProject.tasks).map((taskName) => ({
      name: taskName,
      description: null as string | null,
      estimatedSeconds: null as number | null,
    }));
    const allTasks = [...templateTasks, ...customTasks];

    prepared.push({ name, templateData, tasks: allTasks.map((task) => task.name) });
    // Guarda as tarefas detalhadas no próprio objeto preparado.
    (prepared[prepared.length - 1] as PreparedProject & { taskRows?: typeof allTasks }).taskRows =
      allTasks;
  }

  const result = await prisma.$transaction(async (tx) => {
    let client = existingClient;
    let clientCreated = false;
    if (!client && clientNameRaw) {
      const createdClient = await tx.client.create({
        data: { name: clientNameRaw, color: '#6366f1', userId },
        select: { id: true, name: true },
      });
      client = createdClient;
      clientCreated = true;
    }
    if (!client) {
      throw new ActionError(400, 'CLIENT_REQUIRED', 'Indica o cliente.');
    }

    const createdProjects: Array<{
      id: string;
      name: string;
      tasksCreated: number;
      tasks: string[];
    }> = [];

    for (const item of prepared) {
      const duplicate = await tx.project.findFirst({
        where: {
          hidden: false,
          name: { equals: item.name, mode: 'insensitive' },
          clientId: client.id,
          ...accessibleProjectFilter(userId),
        },
        select: { id: true },
      });
      if (duplicate) {
        throw new ActionError(
          409,
          'PROJECT_EXISTS',
          `Já existe um projeto “${item.name}” para este cliente.`
        );
      }
      const project = await tx.project.create({
        data: {
          name: item.name,
          description: item.templateData?.project?.description ?? null,
          color: item.templateData?.project?.color || '#6366f1',
          pomodoroConfig: item.templateData?.project?.pomodoroConfig || {
            work: 25,
            shortBreak: 5,
            longBreak: 15,
            longBreakInterval: 4,
          },
          estimatedSeconds: item.templateData?.project?.estimatedSeconds ?? null,
          clientId: client.id,
          userId,
        },
        select: { id: true, name: true },
      });
      const taskRows =
        (item as PreparedProject & {
          taskRows?: Array<{
            name: string;
            description: string | null;
            estimatedSeconds: number | null;
          }>;
        }).taskRows ?? [];
      for (const [taskIndex, task] of taskRows.entries()) {
        await tx.task.create({
          data: {
            name: task.name,
            description: task.description,
            estimatedSeconds: task.estimatedSeconds,
            position: taskIndex,
            projectId: project.id,
            userId,
          },
        });
      }
      createdProjects.push({
        id: project.id,
        name: project.name,
        tasksCreated: taskRows.length,
        tasks: taskRows.map((task) => task.name),
      });
    }

    return { client, clientCreated, createdProjects };
  });

  const after = await getAccountLimitAccess(userId);
  return {
    client: {
      id: result.client.id,
      name: result.client.name,
      created: result.clientCreated,
    },
    projects: result.createdProjects.map((project) => ({
      ...project,
      locked: isProjectLocked(after, { id: project.id }),
    })),
    totalProjects: result.createdProjects.length,
    totalTasks: result.createdProjects.reduce((sum, project) => sum + project.tasksCreated, 0),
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
