import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getEffectiveTier } from '@/lib/resource-access';
import { getUsageCounts } from '@/lib/usage';
import { resolveTierLimits } from '@/lib/tier-limits';
import type { OverLimitInfo, TierId, TierLimits, UsageCounts } from '@/lib/tiers';

export type LimitedResource = 'clients' | 'projects' | 'tasks' | 'templates';

export const PAYWALL_CODE = 'OVER_LIMIT_PAYWALL';
export const PAYWALL_ERROR =
  'Limite do plano atingido: este item está bloqueado. Faz upgrade para aceder, alterar ou contar tempo.';

/** Resposta 402 usada quando se tenta aceder/alterar um item bloqueado por excesso de plano. */
export function paywallResponse(resource?: LimitedResource) {
  const error =
    resource === 'templates'
      ? 'O teu plano não inclui modelos de projetos. Faz upgrade para aceder, alterar ou usar modelos.'
      : PAYWALL_ERROR;
  return NextResponse.json(
    {
      error,
      code: PAYWALL_CODE,
      paywall: true,
      ...(resource ? { resource } : {}),
    },
    { status: 402 }
  );
}

export interface AccountLimitAccess {
  userId: string;
  tier: TierId;
  limits: TierLimits;
  counts: UsageCounts;
  overLimit: OverLimitInfo | null;
  blockedClients: Set<string>;
  blockedProjects: Set<string>;
  blockedTasks: Set<string>;
  /** O plano efetivo inclui modelos de projetos (limite sim/não). */
  templatesUnlocked: boolean;
}

/**
 * Lê os limites efetivos da conta e calcula os itens bloqueados.
 *
 * Regra: os limites são totais por conta; quando o total excede o limite, ficam
 * bloqueados os IDs mais altos (os itens mais recentes), mantendo acessíveis os
 * IDs mais baixos até perfazer o limite. Os limites vêm do Admin → Preços (BD),
 * com fallback de emergência em `tiers.ts`.
 */
export async function getAccountLimitAccess(userId: string): Promise<AccountLimitAccess> {
  const tier = await getEffectiveTier(userId);
  const [limits, counts] = await Promise.all([
    resolveTierLimits(tier),
    getUsageCounts(userId),
  ]);

  const blockedFor = async (
    kind: LimitedResource,
    limit: number,
    count: number
  ): Promise<Set<string>> => {
    if (limit === -1 || count <= limit) return new Set();
    const skip = Math.max(0, limit);
    const select = { id: true } as const;
    const rows =
      kind === 'clients'
        ? await prisma.client.findMany({
            where: { userId },
            orderBy: { id: 'asc' },
            skip,
            select,
          })
        : kind === 'projects'
          ? await prisma.project.findMany({
              where: { userId },
              orderBy: { id: 'asc' },
              skip,
              select,
            })
          : await prisma.task.findMany({
              where: { userId },
              orderBy: { id: 'asc' },
              skip,
              select,
            });
    return new Set(rows.map((row) => row.id));
  };

  const [blockedClients, blockedProjects, blockedTasks] = await Promise.all([
    blockedFor('clients', limits.clients, counts.clients),
    blockedFor('projects', limits.projects, counts.projects),
    blockedFor('tasks', limits.tasks, counts.tasks),
  ]);

  const exceeded: Array<'tasks' | 'projects' | 'clients'> = [];
  if (limits.tasks !== -1 && counts.tasks > limits.tasks) exceeded.push('tasks');
  if (limits.projects !== -1 && counts.projects > limits.projects) exceeded.push('projects');
  if (limits.clients !== -1 && counts.clients > limits.clients) exceeded.push('clients');

  const overLimit: OverLimitInfo | null =
    exceeded.length > 0
      ? {
          tier,
          counts,
          limits: {
            tasks: limits.tasks,
            projects: limits.projects,
            clients: limits.clients,
          },
          exceeded,
        }
      : null;

  return {
    userId,
    tier,
    limits,
    counts,
    overLimit,
    blockedClients,
    blockedProjects,
    blockedTasks,
    templatesUnlocked: Boolean(limits.templates),
  };
}

export function isClientLocked(
  access: AccountLimitAccess,
  client: { id: string }
): boolean {
  return access.blockedClients.has(client.id);
}

export function isProjectLocked(
  access: AccountLimitAccess,
  project: { id: string; clientId?: string | null }
): boolean {
  if (access.blockedProjects.has(project.id)) return true;
  if (project.clientId && access.blockedClients.has(project.clientId)) return true;
  return false;
}

export function isTaskLocked(
  access: AccountLimitAccess,
  task: { id: string; projectId: string; project?: { clientId?: string | null } | null }
): boolean {
  if (access.blockedTasks.has(task.id)) return true;
  if (access.blockedProjects.has(task.projectId)) return true;
  const clientId = task.project?.clientId ?? null;
  if (clientId && access.blockedClients.has(clientId)) return true;
  return false;
}

export function isTemplateLocked(access: AccountLimitAccess): boolean {
  return !access.templatesUnlocked;
}
