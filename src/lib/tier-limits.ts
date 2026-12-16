import { getPricingPlans } from '@/lib/site-content';
import {
  normalizeTier,
  tierLimits as fallbackTierLimits,
  type OverLimitInfo,
  type TierId,
  type TierLimits,
  type UsageCounts,
} from '@/lib/tiers';

const CACHE_TTL_MS = 10_000;

let cachedMap: Map<TierId, TierLimits> | null = null;
let cachedUntil = 0;
let inflight: Promise<Map<TierId, TierLimits>> | null = null;

async function loadTierLimitsMap(): Promise<Map<TierId, TierLimits>> {
  const plans = await getPricingPlans();
  const map = new Map<TierId, TierLimits>();
  for (const plan of plans) {
    if (!plan.tier || !plan.limits) continue;
    const tier = normalizeTier(plan.tier);
    map.set(tier, {
      ...fallbackTierLimits(tier),
      ...plan.limits,
    });
  }
  return map;
}

/**
 * Limites efetivos por tier lidos do Admin → Preços (ContentItem type=pricing).
 * Cache curto (10 s) por processo; o fallback TIER_LIMITS só é usado se a BD
 * falhar ou o plano não existir na BD.
 */
export async function getResolvedTierLimitsMap(): Promise<Map<TierId, TierLimits>> {
  const now = Date.now();
  if (cachedMap && now < cachedUntil) return cachedMap;
  if (!inflight) {
    inflight = loadTierLimitsMap()
      .then((map) => {
        cachedMap = map;
        cachedUntil = Date.now() + CACHE_TTL_MS;
        return map;
      })
      .finally(() => {
        inflight = null;
      });
  }
  try {
    return await inflight;
  } catch {
    return cachedMap ?? new Map();
  }
}

export async function resolveTierLimits(tier?: string | null): Promise<TierLimits> {
  const id = normalizeTier(tier);
  try {
    const map = await getResolvedTierLimitsMap();
    const limits = map.get(id);
    if (limits) return limits;
  } catch {
    // cai no fallback
  }
  return fallbackTierLimits(id);
}

/** Igual a checkOverLimit(), mas usando os limites configurados na BD. */
export async function checkOverLimitResolved(
  tier: string | null | undefined,
  counts: UsageCounts
): Promise<OverLimitInfo | null> {
  const id = normalizeTier(tier);
  const limits = await resolveTierLimits(tier);
  const exceeded: Array<'tasks' | 'projects' | 'clients'> = [];
  if (limits.tasks !== -1 && counts.tasks > limits.tasks) exceeded.push('tasks');
  if (limits.projects !== -1 && counts.projects > limits.projects) exceeded.push('projects');
  if (limits.clients !== -1 && counts.clients > limits.clients) exceeded.push('clients');
  if (exceeded.length === 0) return null;
  return {
    tier: id,
    counts,
    limits: {
      tasks: limits.tasks,
      projects: limits.projects,
      clients: limits.clients,
    },
    exceeded,
  };
}

/** Invalida o cache (ex.: depois de alterar Preços na administração). */
export function invalidateResolvedTierLimits() {
  cachedMap = null;
  cachedUntil = 0;
}
