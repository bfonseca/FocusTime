import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { resolveHourlyRate, valueCentsForSeconds } from '@/lib/hourly-rate';
import { type TierLimits } from '@/lib/tiers';
import { resolveTierLimits } from '@/lib/tier-limits';
import { accessibleTeamIds, getEffectiveTier } from '@/lib/resource-access';
import { getAccountLimitAccess } from '@/lib/account-access';
import { z } from 'zod';
import type {
  ReportApiResponse,
  ReportDepth,
  ReportFilterOptions,
  ReportGroupBy,
  ReportLimits,
  ReportNode,
  ReportPayload,
  ReportQuery,
  ReportRecord,
  ReportSummary,
  ReportTotals,
  ReportType,
} from '@/lib/reports-shared';

export class ReportError extends Error {
  status: number;
  code?: string;
  feature?: string;

  constructor(message: string, status = 500, code?: string, feature?: string) {
    super(message);
    this.name = 'ReportError';
    this.status = status;
    this.code = code;
    this.feature = feature;
  }
}

function paywall(feature: 'reports' | 'customReports' | 'exportData', message: string): ReportError {
  return new ReportError(message, 403, 'PAYWALL', feature);
}

/* ------------------------------------------------------------------ */
/*                         Validação de query                          */
/* ------------------------------------------------------------------ */

const emptyToUndefined = (value: unknown) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
  }
  return value;
};

const optionalText = z.preprocess(emptyToUndefined, z.string().min(1).max(120).optional());
const optionalDate = z.preprocess(
  emptyToUndefined,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (formato AAAA-MM-DD)')
    .optional()
);

const baseQuerySchema = z.object({
  type: z.preprocess(
    emptyToUndefined,
    z.enum(['summary', 'task', 'project', 'client', 'custom']).optional()
  ),
  from: optionalDate,
  to: optionalDate,
  clientId: optionalText,
  projectId: optionalText,
  taskId: optionalText,
  groupBy: z.preprocess(emptyToUndefined, z.enum(['task', 'project', 'client']).optional()),
  depth: z.preprocess(emptyToUndefined, z.enum(['totals', 'groups', 'records']).optional()),
});

const exportQuerySchema = baseQuerySchema.extend({
  format: z.preprocess(emptyToUndefined, z.enum(['csv', 'pdf']).optional()),
});

function validateRange(from: string | undefined, to: string | undefined): string | null {
  if (from && to && from > to) {
    return 'Período inválido: a data inicial é posterior à data final.';
  }
  return null;
}

export function parseReportQuery(
  input: Record<string, unknown>
): { ok: true; query: ReportQuery } | { ok: false; error: string } {
  const parsed = baseQuerySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Parâmetros inválidos' };
  }
  const data = parsed.data;
  const rangeError = validateRange(data.from, data.to);
  if (rangeError) return { ok: false, error: rangeError };

  return {
    ok: true,
    query: {
      type: (data.type ?? 'summary') as ReportType,
      from: data.from,
      to: data.to,
      clientId: data.clientId,
      projectId: data.projectId,
      taskId: data.taskId,
      groupBy: data.groupBy as ReportGroupBy | undefined,
      depth: data.depth as ReportDepth | undefined,
    },
  };
}

export function parseExportQuery(
  input: Record<string, unknown>
): { ok: true; query: ReportQuery; format: 'csv' | 'pdf' } | { ok: false; error: string } {
  const parsed = exportQuerySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Parâmetros inválidos' };
  }
  const data = parsed.data;
  const rangeError = validateRange(data.from, data.to);
  if (rangeError) return { ok: false, error: rangeError };

  return {
    ok: true,
    format: data.format ?? 'csv',
    query: {
      type: (data.type ?? 'summary') as ReportType,
      from: data.from,
      to: data.to,
      clientId: data.clientId,
      projectId: data.projectId,
      taskId: data.taskId,
      groupBy: data.groupBy as ReportGroupBy | undefined,
      depth: data.depth as ReportDepth | undefined,
    },
  };
}

/* ------------------------------------------------------------------ */
/*                        Limites efetivos do plano                    */
/* ------------------------------------------------------------------ */

export async function resolveReportLimits(tier?: string | null): Promise<TierLimits> {
  return resolveTierLimits(tier);
}

/* ------------------------------------------------------------------ */
/*                     Carregamento de sessões                         */
/* ------------------------------------------------------------------ */

const sessionSelect = {
  id: true,
  startedAt: true,
  completedAt: true,
  durationSeconds: true,
  taskId: true,
  projectId: true,
  invoiced: true,
  invoiceNumber: true,
  task: {
    select: {
      id: true,
      name: true,
      hourlyRate: true,
      hidden: true,
      project: {
        select: {
          id: true,
          name: true,
          hourlyRate: true,
          hidden: true,
          clientId: true,
          client: { select: { id: true, name: true, hourlyRate: true, hidden: true } },
          team: { select: { hourlyRate: true } },
        },
      },
    },
  },
  project: {
    select: {
      id: true,
      name: true,
      hourlyRate: true,
      hidden: true,
      clientId: true,
      client: { select: { id: true, name: true, hourlyRate: true, hidden: true } },
      team: { select: { hourlyRate: true } },
    },
  },
  team: { select: { hourlyRate: true } },
  user: { select: { hourlyRate: true } },
} satisfies Prisma.TimerSessionSelect;

type SessionRow = Prisma.TimerSessionGetPayload<{ select: typeof sessionSelect }>;

interface EffectiveSession {
  id: string;
  startedAt: Date;
  completedAt: Date | null;
  durationSeconds: number;
  taskId: string | null;
  taskName: string;
  projectId: string | null;
  projectName: string;
  clientId: string | null;
  clientName: string;
  rateCents: number | null;
  valueCents: number | null;
  invoiced: boolean;
  invoiceNumber: string | null;
}

interface EffectiveFilters {
  from?: string;
  to?: string;
  clientId?: string;
  projectId?: string;
  taskId?: string;
}

function dateStart(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function dateEnd(value: string): Date {
  return new Date(`${value}T23:59:59.999Z`);
}

async function loadSessions(userId: string, filters: EffectiveFilters): Promise<EffectiveSession[]> {
  const startedAtFilter: { gte?: Date; lte?: Date } = {};
  if (filters.from) startedAtFilter.gte = dateStart(filters.from);
  if (filters.to) startedAtFilter.lte = dateEnd(filters.to);

  const [teamIds, access] = await Promise.all([
    accessibleTeamIds(userId, 'reports.view'),
    getAccountLimitAccess(userId),
  ]);
  const rows: SessionRow[] = await prisma.timerSession.findMany({
    where: {
      status: 'COMPLETED',
      hidden: false,
      durationSeconds: { gt: 0 },
      OR: [
        { userId },
        ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
      ],
      ...(filters.from || filters.to ? { startedAt: startedAtFilter } : {}),
    },
    select: sessionSelect,
    orderBy: { startedAt: 'desc' },
  });

  const sessions: EffectiveSession[] = [];

  for (const row of rows) {
    const task = row.task;
    const taskProject = task?.project ?? null;
    const project = row.project ?? taskProject;
    const client = project?.client ?? taskProject?.client ?? null;

    // Recursos bloqueados por excesso de plano não entram em relatórios.
    if (task && access.blockedTasks.has(task.id)) continue;
    if (project && access.blockedProjects.has(project.id)) continue;
    if (client && access.blockedClients.has(client.id)) continue;

    // Ignorar sessões/tarefas/projetos/clientes escondidos.
    if (task?.hidden) continue;
    if (taskProject?.hidden) continue;
    if (row.project?.hidden) continue;
    if (project?.client?.hidden) continue;
    if (taskProject?.client?.hidden) continue;

    const taskId = task?.id ?? null;
    const projectId = project?.id ?? null;
    const clientId = client?.id ?? null;

    if (filters.clientId && clientId !== filters.clientId) continue;
    if (filters.projectId && projectId !== filters.projectId) continue;
    if (filters.taskId && taskId !== filters.taskId) continue;

    const teamRate =
      row.team?.hourlyRate ??
      row.project?.team?.hourlyRate ??
      row.task?.project?.team?.hourlyRate ??
      null;

    const rateCents = resolveHourlyRate({
      user: row.user?.hourlyRate ?? null,
      team: teamRate,
      task: task?.hourlyRate ?? null,
      project: project?.hourlyRate ?? null,
      client: client?.hourlyRate ?? null,
    });

    const valueCents =
      rateCents === null ? null : valueCentsForSeconds(row.durationSeconds, rateCents);

    sessions.push({
      id: row.id,
      startedAt: row.startedAt,
      completedAt: row.completedAt,
      durationSeconds: row.durationSeconds,
      taskId,
      taskName: task?.name ?? 'Sem tarefa',
      projectId,
      projectName: project?.name ?? 'Sem projeto',
      clientId,
      clientName: client?.name ?? 'Sem cliente',
      rateCents,
      valueCents,
      invoiced: row.invoiced,
      invoiceNumber: row.invoiceNumber,
    });
  }

  return sessions;
}

/* ------------------------------------------------------------------ */
/*                       Agregação / construção                        */
/* ------------------------------------------------------------------ */

interface MutableTotals {
  seconds: number;
  valueCents: number;
  rated: boolean;
  hasUnrated: boolean;
}

function newTotals(): MutableTotals {
  return { seconds: 0, valueCents: 0, rated: false, hasUnrated: false };
}

function addTotals(totals: MutableTotals, session: EffectiveSession): void {
  totals.seconds += session.durationSeconds;
  if (session.rateCents !== null && session.valueCents !== null) {
    totals.valueCents += session.valueCents;
    totals.rated = true;
  } else {
    totals.hasUnrated = true;
  }
}

function finalizeTotals(totals: MutableTotals): ReportTotals {
  return {
    totalSeconds: totals.seconds,
    valueCents: totals.rated ? totals.valueCents : null,
    hasUnrated: totals.hasUnrated,
  };
}

function summarize(sessions: EffectiveSession[]): ReportSummary {
  const all = newTotals();
  const taskKeys = new Set<string>();
  const projectKeys = new Set<string>();
  const clientKeys = new Set<string>();

  for (const session of sessions) {
    addTotals(all, session);
    taskKeys.add(session.taskId ?? '__none__');
    projectKeys.add(session.projectId ?? '__none__');
    clientKeys.add(session.clientId ?? '__none__');
  }

  const totals = finalizeTotals(all);
  return {
    totalSeconds: totals.totalSeconds,
    valueCents: totals.valueCents,
    hasUnrated: totals.hasUnrated,
    cards: {
      tasks: { ...totals, count: taskKeys.size },
      projects: { ...totals, count: projectKeys.size },
      clients: { ...totals, count: clientKeys.size },
    },
  };
}

interface TaskAcc {
  key: string;
  id: string | null;
  name: string;
  totals: MutableTotals;
  records: ReportRecord[];
}

interface ProjectAcc {
  key: string;
  id: string | null;
  name: string;
  totals: MutableTotals;
  tasks: Map<string, TaskAcc>;
}

interface ClientAcc {
  key: string;
  id: string | null;
  name: string;
  totals: MutableTotals;
  projects: Map<string, ProjectAcc>;
}

function buildCanonical(sessions: EffectiveSession[]): Map<string, ClientAcc> {
  const clients = new Map<string, ClientAcc>();

  for (const session of sessions) {
    const clientKey = session.clientId ?? '__none__';
    let client = clients.get(clientKey);
    if (!client) {
      client = {
        key: `client:${clientKey}`,
        id: session.clientId,
        name: session.clientName,
        totals: newTotals(),
        projects: new Map(),
      };
      clients.set(clientKey, client);
    }
    addTotals(client.totals, session);

    const projectKey = session.projectId ?? '__none__';
    let project = client.projects.get(projectKey);
    if (!project) {
      project = {
        key: `${client.key}:project:${projectKey}`,
        id: session.projectId,
        name: session.projectName,
        totals: newTotals(),
        tasks: new Map(),
      };
      client.projects.set(projectKey, project);
    }
    addTotals(project.totals, session);

    const taskKey = session.taskId ?? '__none__';
    let task = project.tasks.get(taskKey);
    if (!task) {
      task = {
        key: `${project.key}:task:${taskKey}`,
        id: session.taskId,
        name: session.taskName,
        totals: newTotals(),
        records: [],
      };
      project.tasks.set(taskKey, task);
    }
    addTotals(task.totals, session);
    task.records.push({
      id: session.id,
      startedAt: session.startedAt.toISOString(),
      completedAt: session.completedAt ? session.completedAt.toISOString() : null,
      durationSeconds: session.durationSeconds,
      taskName: session.taskName,
      projectName: session.projectName,
      clientName: session.clientName,
      rateCents: session.rateCents,
      valueCents: session.valueCents,
    });
  }

  return clients;
}

function byTotalThenName(a: ReportNode, b: ReportNode): number {
  if (b.totalSeconds !== a.totalSeconds) return b.totalSeconds - a.totalSeconds;
  return a.name.localeCompare(b.name, 'pt');
}

function taskNode(
  task: TaskAcc,
  clientName: string | null,
  projectName: string | null,
  includeRecords: boolean
): ReportNode {
  const totals = finalizeTotals(task.totals);
  const node: ReportNode = {
    key: task.key,
    kind: 'task',
    id: task.id,
    name: task.name,
    clientName,
    projectName,
    taskName: task.name,
    totalSeconds: totals.totalSeconds,
    valueCents: totals.valueCents,
    hasUnrated: totals.hasUnrated,
  };
  if (includeRecords) node.records = task.records;
  return node;
}

function projectNode(
  project: ProjectAcc,
  clientName: string | null,
  includeChildren: boolean,
  includeRecords: boolean
): ReportNode {
  const totals = finalizeTotals(project.totals);
  const node: ReportNode = {
    key: project.key,
    kind: 'project',
    id: project.id,
    name: project.name,
    clientName,
    projectName: project.name,
    taskName: null,
    totalSeconds: totals.totalSeconds,
    valueCents: totals.valueCents,
    hasUnrated: totals.hasUnrated,
  };
  if (includeChildren) {
    node.children = Array.from(project.tasks.values())
      .map((task) => taskNode(task, clientName, project.name, includeRecords))
      .sort(byTotalThenName);
  }
  return node;
}

function clientNode(
  client: ClientAcc,
  includeChildren: boolean,
  includeRecords: boolean
): ReportNode {
  const totals = finalizeTotals(client.totals);
  const node: ReportNode = {
    key: client.key,
    kind: 'client',
    id: client.id,
    name: client.name,
    clientName: client.name,
    projectName: null,
    taskName: null,
    totalSeconds: totals.totalSeconds,
    valueCents: totals.valueCents,
    hasUnrated: totals.hasUnrated,
  };
  if (includeChildren) {
    node.children = Array.from(client.projects.values())
      .map((project) => projectNode(project, client.name, true, includeRecords))
      .sort(byTotalThenName);
  }
  return node;
}

function buildGroups(
  sessions: EffectiveSession[],
  groupBy: ReportGroupBy,
  depth: ReportDepth
): ReportNode[] {
  const clients = buildCanonical(sessions);

  if (groupBy === 'task') {
    const nodes: ReportNode[] = [];
    for (const client of clients.values()) {
      for (const project of client.projects.values()) {
        for (const task of project.tasks.values()) {
          nodes.push(taskNode(task, client.name, project.name, depth === 'records'));
        }
      }
    }
    return nodes.sort(byTotalThenName);
  }

  if (groupBy === 'project') {
    const nodes: ReportNode[] = [];
    for (const client of clients.values()) {
      for (const project of client.projects.values()) {
        nodes.push(
          projectNode(project, client.name, depth !== 'totals', depth === 'records')
        );
      }
    }
    return nodes.sort(byTotalThenName);
  }

  // groupBy === 'client'
  const includeChildren = depth !== 'totals';
  const includeRecords = depth === 'records';
  return Array.from(clients.values())
    .map((client) => clientNode(client, includeChildren, includeRecords))
    .sort(byTotalThenName);
}

function resolveGrouping(
  type: ReportType,
  query: ReportQuery
): { groupBy: ReportGroupBy | null; depth: ReportDepth | null } {
  switch (type) {
    case 'summary':
      return { groupBy: null, depth: null };
    case 'task':
      return { groupBy: 'task', depth: 'records' };
    case 'project':
      return { groupBy: 'project', depth: 'records' };
    case 'client':
      return { groupBy: 'client', depth: 'groups' };
    case 'custom':
      return {
        groupBy: query.groupBy ?? 'project',
        depth: query.depth ?? 'records',
      };
  }
}

/* ------------------------------------------------------------------ */
/*                      Opções de filtro / labels                      */
/* ------------------------------------------------------------------ */

async function loadFilterOptions(userId: string): Promise<ReportFilterOptions> {
  const [teamIds, access] = await Promise.all([
    accessibleTeamIds(userId, 'reports.view'),
    getAccountLimitAccess(userId),
  ]);
  const scope = [
    { userId },
    ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
  ];

  const [clients, projects, tasks] = await Promise.all([
    prisma.client.findMany({
      where: { OR: scope },
      select: { id: true, name: true, hidden: true },
      orderBy: { name: 'asc' },
    }),
    prisma.project.findMany({
      where: { OR: scope },
      select: {
        id: true,
        name: true,
        clientId: true,
        hidden: true,
        client: { select: { hidden: true } },
      },
      orderBy: { name: 'asc' },
    }),
    prisma.task.findMany({
      where: {
        OR: [
          { userId },
          { project: { userId } },
          ...(teamIds.length > 0 ? [{ project: { teamId: { in: teamIds } } }] : []),
        ],
      },
      select: {
        id: true,
        name: true,
        projectId: true,
        hidden: true,
        project: {
          select: {
            id: true,
            hidden: true,
            clientId: true,
            client: { select: { id: true, hidden: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    }),
  ]);

  return {
    clients: clients
      .filter((client) => !client.hidden && !access.blockedClients.has(client.id))
      .map((client) => ({ id: client.id, name: client.name })),
    projects: projects
      .filter(
        (project) =>
          !project.hidden &&
          !project.client?.hidden &&
          !access.blockedProjects.has(project.id) &&
          !(project.clientId && access.blockedClients.has(project.clientId))
      )
      .map((project) => ({ id: project.id, name: project.name, clientId: project.clientId })),
    tasks: tasks
      .filter(
        (task) =>
          !task.hidden &&
          !task.project.hidden &&
          !task.project.client?.hidden &&
          !access.blockedTasks.has(task.id) &&
          !access.blockedProjects.has(task.projectId) &&
          !(task.project.client?.id && access.blockedClients.has(task.project.client.id))
      )
      .map((task) => ({ id: task.id, name: task.name, projectId: task.projectId })),
  };
}

async function resolveFilterLabels(
  userId: string,
  filters: { clientId?: string; projectId?: string; taskId?: string }
): Promise<{ clientName: string | null; projectName: string | null; taskName: string | null }> {
  const [teamIds, access] = await Promise.all([
    accessibleTeamIds(userId, 'reports.view'),
    getAccountLimitAccess(userId),
  ]);
  const scope = [{ userId }, ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : [])];

  const [client, project, task] = await Promise.all([
    filters.clientId
      ? prisma.client.findFirst({
          where: { id: filters.clientId, OR: scope },
          select: { name: true },
        })
      : Promise.resolve(null),
    filters.projectId
      ? prisma.project.findFirst({
          where: { id: filters.projectId, OR: scope },
          select: { name: true },
        })
      : Promise.resolve(null),
    filters.taskId
      ? prisma.task.findFirst({
          where: {
            id: filters.taskId,
            OR: [
              { userId },
              { project: { userId } },
              ...(teamIds.length > 0 ? [{ project: { teamId: { in: teamIds } } }] : []),
            ],
          },
          select: { name: true },
        })
      : Promise.resolve(null),
  ]);

  return {
    clientName:
      client && !access.blockedClients.has(filters.clientId ?? '') ? client.name : null,
    projectName:
      project && !access.blockedProjects.has(filters.projectId ?? '') ? project.name : null,
    taskName: task && !access.blockedTasks.has(filters.taskId ?? '') ? task.name : null,
  };
}

/* ------------------------------------------------------------------ */
/*                          Entrada principal                          */
/* ------------------------------------------------------------------ */

export async function getReportForUser(
  userId: string,
  query: ReportQuery,
  options: { requireExport?: boolean } = {}
): Promise<ReportApiResponse> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new ReportError('Utilizador não encontrado', 404, 'NOT_FOUND');
  }

  const tier = await getEffectiveTier(userId);
  const limits = await resolveReportLimits(tier);
  const reportLimits: ReportLimits = {
    reports: limits.reports,
    customReports: limits.customReports,
    exportData: limits.exportData,
  };

  if (options.requireExport && !limits.exportData) {
    throw paywall(
      'exportData',
      'A exportação de relatórios não está incluída no teu plano atual.'
    );
  }

  const type = query.type;

  if (type === 'summary') {
    // Único relatório disponível a contas gratuitas.
  } else if (type === 'custom') {
    if (!limits.customReports) {
      throw paywall(
        'customReports',
        'Os relatórios personalizáveis não estão incluídos no teu plano atual.'
      );
    }
  } else if (!limits.reports) {
    throw paywall(
      'reports',
      'Os relatórios detalhados não estão incluídos no teu plano atual.'
    );
  }

  const canCustomize = limits.customReports;
  const filters: EffectiveFilters = canCustomize
    ? {
        from: query.from,
        to: query.to,
        clientId: query.clientId,
        projectId: query.projectId,
        taskId: query.taskId,
      }
    : {};

  const grouping = resolveGrouping(type, query);
  // Query params de agrupamento só são aceites em relatórios personalizados.
  const groupBy = grouping.groupBy;
  const depth = grouping.depth;

  const [sessions, filterOptions, labels] = await Promise.all([
    loadSessions(userId, filters),
    canCustomize ? loadFilterOptions(userId) : Promise.resolve(undefined),
    filters.clientId || filters.projectId || filters.taskId
      ? resolveFilterLabels(userId, filters)
      : Promise.resolve({ clientName: null, projectName: null, taskName: null }),
  ]);

  const summary = summarize(sessions);
  const groups =
    type === 'summary' || !groupBy || !depth ? [] : buildGroups(sessions, groupBy, depth);

  const report: ReportPayload = {
    type,
    groupBy,
    depth,
    range: {
      from: filters.from ?? null,
      to: filters.to ?? null,
    },
    filters: {
      clientId: filters.clientId ?? null,
      projectId: filters.projectId ?? null,
      taskId: filters.taskId ?? null,
      clientName: labels.clientName,
      projectName: labels.projectName,
      taskName: labels.taskName,
    },
    generatedAt: new Date().toISOString(),
    summary,
    groups,
  };

  return {
    report,
    tier,
    limits: reportLimits,
    ...(filterOptions ? { filterOptions } : {}),
  };
}
