/**
 * Fonte única de verdade dos planos.
 * Os valores de `User.tier` são os nomes do enum Prisma (`UserTier`).
 */
export type TierId = 'FREE' | 'PERSONAL' | 'PERSONAL_PLUS' | 'TEAM' | 'TEAM_PLUS';

export interface TierLimits {
  /** -1 = ilimitado */
  tasks: number;
  projects: number;
  clients: number;
  /** 0 = sem equipa */
  teamMembers: number;
  reports: boolean;
  templates: boolean;
  /** exportação CSV/PDF dos relatórios */
  exportData: boolean;
  /** faturação por cliente (valor/hora) */
  invoicing: boolean;
  /** publicidade nas páginas públicas */
  ads: boolean;
}

export const TIER_LIMITS: Record<TierId, TierLimits> = {
  FREE: {
    tasks: 3,
    projects: 1,
    clients: 1,
    teamMembers: 0,
    reports: false,
    templates: false,
    exportData: false,
    invoicing: false,
    ads: true,
  },
  PERSONAL: {
    tasks: -1,
    projects: -1,
    clients: -1,
    teamMembers: 0,
    reports: true,
    templates: true,
    exportData: false,
    invoicing: false,
    ads: false,
  },
  PERSONAL_PLUS: {
    tasks: -1,
    projects: -1,
    clients: -1,
    teamMembers: 0,
    reports: true,
    templates: true,
    exportData: true,
    invoicing: true,
    ads: false,
  },
  TEAM: {
    tasks: -1,
    projects: -1,
    clients: -1,
    teamMembers: 5,
    reports: true,
    templates: true,
    exportData: false,
    invoicing: false,
    ads: false,
  },
  TEAM_PLUS: {
    tasks: -1,
    projects: -1,
    clients: -1,
    teamMembers: -1,
    reports: true,
    templates: true,
    exportData: true,
    invoicing: true,
    ads: false,
  },
};

export const TIER_ORDER: TierId[] = ['FREE', 'PERSONAL', 'PERSONAL_PLUS', 'TEAM', 'TEAM_PLUS'];

/** Normaliza qualquer valor vindo da BD/sessão para um TierId válido. */
export function normalizeTier(tier?: string | null): TierId {
  const value = (tier ?? '').toUpperCase().replace(/[-\s]/g, '_');
  if (value === 'PERSONALPLUS') return 'PERSONAL_PLUS';
  if (value === 'TEAMPLUS') return 'TEAM_PLUS';
  return (TIER_ORDER as string[]).includes(value) ? (value as TierId) : 'FREE';
}

export function tierLimits(tier?: string | null): TierLimits {
  return TIER_LIMITS[normalizeTier(tier)];
}

export function isPaidTier(tier?: string | null): boolean {
  return normalizeTier(tier) !== 'FREE';
}

/** Tiers que incluem equipas. */
export function hasTeam(tier?: string | null): boolean {
  return tierLimits(tier).teamMembers !== 0;
}

export interface UsageCounts {
  tasks: number;
  projects: number;
  clients: number;
}

export interface OverLimitInfo {
  tier: TierId;
  counts: UsageCounts;
  limits: Pick<TierLimits, 'tasks' | 'projects' | 'clients'>;
  exceeded: Array<'tasks' | 'projects' | 'clients'>;
}

/** Devolve null se a conta estiver dentro dos limites do plano. */
export function checkOverLimit(tier: string | null | undefined, counts: UsageCounts): OverLimitInfo | null {
  const id = normalizeTier(tier);
  const limits = TIER_LIMITS[id];
  const exceeded: Array<'tasks' | 'projects' | 'clients'> = [];
  if (limits.tasks !== -1 && counts.tasks > limits.tasks) exceeded.push('tasks');
  if (limits.projects !== -1 && counts.projects > limits.projects) exceeded.push('projects');
  if (limits.clients !== -1 && counts.clients > limits.clients) exceeded.push('clients');
  if (exceeded.length === 0) return null;
  return {
    tier: id,
    counts,
    limits: { tasks: limits.tasks, projects: limits.projects, clients: limits.clients },
    exceeded,
  };
}
