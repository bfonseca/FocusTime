/**
 * Limites por plano — fonte única de verdade para o **lado do servidor**
 * (rotas API, middleware, jobs). Para o lado do cliente usa `fetchTierLimits()`
 * que lê do Admin → Preços com cache e fallback para estes valores.
 *
 * Se alterares aqui, faz rebuild + deploy. Se alterares no Admin (Preços),
 * entra em vigor automáticamente (até 30s de cache no cliente).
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
  customReports: boolean;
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
    customReports: false,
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
    customReports: false,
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
    customReports: true,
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
    customReports: true,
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
    customReports: true,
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

/** Limites síncronos (fallback / server-side). */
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

/* ------------------------------------------------------------------ */
/*                         Cliente (browser)                            */
/* ------------------------------------------------------------------ */

let _tierLimitsCache: Map<string, { limits: TierLimits; expires: number }> = new Map();
const CACHE_TTL = 30_000; // 30s

/** Limites assíncronos: lê de `/api/tiers/limits?tier=X` com cache curto.
 *  Usa o fallback síncrono se a rede falhar. */
export async function fetchTierLimits(tier?: string | null): Promise<TierLimits> {
  const id = normalizeTier(tier);
  const now = Date.now();

  // Cache hit
  const cached = _tierLimitsCache.get(id);
  if (cached && cached.expires > now) return cached.limits;

  try {
    const res = await fetch(`/api/tiers/limits?tier=${id}`, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      const limits = data?.limits ?? TIER_LIMITS[id];
      _tierLimitsCache.set(id, { limits, expires: now + CACHE_TTL });
      return limits;
    }
  } catch {
    // silencioso: usa fallback
  }

  // Fallback
  const fallback = TIER_LIMITS[id];
  _tierLimitsCache.set(id, { limits: fallback, expires: now + CACHE_TTL });
  return fallback;
}

/** Invalida o cache (útil após importação ou mudança de plano). */
export function invalidateTierLimitsCache(tier?: string | null) {
  const id = normalizeTier(tier);
  _tierLimitsCache.delete(id);
}
