import Stripe from 'stripe';
import { SubscriptionStatus, type UserTier } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { normalizeTier } from '@/lib/tiers';

/**
 * Integração Stripe (modo teste/produção através das envs).
 *
 * Os Price IDs vivem no Admin → Preços (`ContentItem` type `pricing`, campos
 * `data.stripePriceMonthly` / `data.stripePriceYearly`). Se um plano pago não
 * tiver IDs na BD, usa-se o fallback abaixo (os IDs criados em teste).
 */

export const PAID_TIERS = ['PERSONAL', 'PERSONAL_PLUS', 'TEAM', 'TEAM_PLUS'] as const;
export type PaidTier = (typeof PAID_TIERS)[number];
export type BillingInterval = 'month' | 'year';

export const FALLBACK_STRIPE_PRICES: Record<PaidTier, Record<BillingInterval, string>> = {
  PERSONAL: {
    month: 'price_1UmbGcFLJdVHwDKXT0zZl06c',
    year: 'price_1UmbGdFLJdVHwDKXj4FO9YNk',
  },
  PERSONAL_PLUS: {
    month: 'price_1UmbGdFLJdVHwDKXQQnxxFZe',
    year: 'price_1UmbGeFLJdVHwDKXdsufmI6L',
  },
  TEAM: {
    month: 'price_1UmbGeFLJdVHwDKXYCeaHfai',
    year: 'price_1UmbGfFLJdVHwDKXPfCd6A9o',
  },
  TEAM_PLUS: {
    month: 'price_1UmbGfFLJdVHwDKXfJ7NOzpn',
    year: 'price_1UmbGgFLJdVHwDKXST2822x3',
  },
};

export interface PriceMapping {
  priceId: string;
  tier: PaidTier;
  interval: BillingInterval;
}

export interface StripeSubscriptionSummary {
  id: string;
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  interval: string | null;
  amount: number | null;
  currency: string | null;
  priceId: string | null;
}

export function isPaidTierId(value: unknown): value is PaidTier {
  return typeof value === 'string' && (PAID_TIERS as readonly string[]).includes(value);
}

export function isTeamTier(tier: string): boolean {
  return tier === 'TEAM' || tier === 'TEAM_PLUS';
}

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

const globalForStripe = globalThis as unknown as { focustimeStripe?: Stripe };

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) throw new Error('STRIPE_SECRET_KEY não configurada');
  if (!globalForStripe.focustimeStripe) {
    globalForStripe.focustimeStripe = new Stripe(key, {
      maxNetworkRetries: 2,
    });
  }
  return globalForStripe.focustimeStripe;
}

/** Base pública da app (para redirects de checkout/portal). */
export function appBaseUrl(fallbackOrigin?: string): string {
  const configured = process.env.APP_URL?.trim();
  const url = configured || fallbackOrigin || 'https://focustime.ileve.com.pt';
  return url.replace(/\/+$/, '');
}

function readString(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

function readPriceIds(data: Record<string, unknown>): { month: string | null; year: string | null } {
  const nested =
    data.stripe && typeof data.stripe === 'object'
      ? (data.stripe as Record<string, unknown>)
      : {};
  return {
    month: readString(
      data.stripePriceMonthly,
      data.stripe_price_monthly,
      nested.priceMonthly,
      nested.monthly
    ),
    year: readString(
      data.stripePriceYearly,
      data.stripe_price_yearly,
      nested.priceYearly,
      nested.yearly
    ),
  };
}

/**
 * Mapa Price ID → tier/periodicidade. Lê `ContentItem` pricing ativos e
 * completa com o fallback apenas para os planos que não tenham IDs na BD.
 */
export async function getPriceMappings(): Promise<PriceMapping[]> {
  const fromDb = new Map<PaidTier, { month?: string; year?: string }>();

  try {
    const items = await prisma.contentItem.findMany({
      where: { type: 'pricing', active: true },
      orderBy: { sortOrder: 'asc' },
      select: { data: true },
    });
    for (const item of items) {
      const data = (item.data ?? {}) as Record<string, unknown>;
      const tier = normalizeTier(typeof data.tier === 'string' ? data.tier : null);
      if (!isPaidTierId(tier)) continue;
      const ids = readPriceIds(data);
      const current = fromDb.get(tier) ?? {};
      if (!current.month && ids.month) current.month = ids.month;
      if (!current.year && ids.year) current.year = ids.year;
      fromDb.set(tier, current);
    }
  } catch (error) {
    console.error('Stripe: erro ao ler Price IDs do conteúdo:', error);
  }

  const mappings: PriceMapping[] = [];
  const seen = new Set<string>();
  for (const tier of PAID_TIERS) {
    const found = fromDb.get(tier);
    const chosen =
      found && (found.month || found.year) ? found : FALLBACK_STRIPE_PRICES[tier];
    if (chosen.month && !seen.has(chosen.month)) {
      seen.add(chosen.month);
      mappings.push({ priceId: chosen.month, tier, interval: 'month' });
    }
    if (chosen.year && !seen.has(chosen.year)) {
      seen.add(chosen.year);
      mappings.push({ priceId: chosen.year, tier, interval: 'year' });
    }
  }
  return mappings;
}

export async function resolvePriceId(
  tier: PaidTier,
  interval: BillingInterval
): Promise<string | null> {
  const mappings = await getPriceMappings();
  return mappings.find((mapping) => mapping.tier === tier && mapping.interval === interval)?.priceId ?? null;
}

export async function findPriceMapping(priceId: string): Promise<PriceMapping | null> {
  const mappings = await getPriceMappings();
  return mappings.find((mapping) => mapping.priceId === priceId) ?? null;
}

export function subscriptionPriceId(subscription: Stripe.Subscription): string | null {
  const item = subscription.items?.data?.[0] as
    | {
        price?: string | { id?: string } | null;
        plan?: string | { id?: string } | null;
      }
    | undefined;
  if (!item) return null;
  if (typeof item.price === 'string') return item.price;
  if (item.price && typeof item.price === 'object' && item.price.id) return item.price.id;
  if (typeof item.plan === 'string') return item.plan;
  if (item.plan && typeof item.plan === 'object' && item.plan.id) return item.plan.id;
  return null;
}

export function subscriptionPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const timestamps: number[] = [];
  for (const item of subscription.items?.data ?? []) {
    const value = (item as unknown as { current_period_end?: number }).current_period_end;
    if (typeof value === 'number' && value > 0) timestamps.push(value);
  }
  // Compatibilidade com versões da API que ainda expõem o campo no topo.
  const legacy = (subscription as unknown as { current_period_end?: number }).current_period_end;
  if (typeof legacy === 'number' && legacy > 0) timestamps.push(legacy);
  if (timestamps.length === 0) return null;
  return new Date(Math.max(...timestamps) * 1000);
}

export function subscriptionSummary(subscription: Stripe.Subscription): StripeSubscriptionSummary {
  const item = subscription.items?.data?.[0] as
    | {
        price?: {
          id?: string;
          unit_amount?: number | null;
          currency?: string | null;
          recurring?: { interval?: string | null } | null;
        } | null;
        plan?: { id?: string; amount?: number | null; currency?: string | null; interval?: string | null } | null;
      }
    | undefined;
  const price = item?.price && typeof item.price === 'object' ? item.price : null;
  const plan = item?.plan && typeof item.plan === 'object' ? item.plan : null;
  const periodEnd = subscriptionPeriodEnd(subscription);
  return {
    id: subscription.id,
    status: subscription.status,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
    currentPeriodEnd: periodEnd ? periodEnd.toISOString() : null,
    interval: price?.recurring?.interval ?? plan?.interval ?? null,
    amount: price?.unit_amount ?? plan?.amount ?? null,
    currency: price?.currency ?? plan?.currency ?? null,
    priceId: subscriptionPriceId(subscription),
  };
}

export function mapSubscriptionStatus(status: string): SubscriptionStatus {
  switch (status) {
    case 'active':
      return SubscriptionStatus.ACTIVE;
    case 'trialing':
      return SubscriptionStatus.TRIALING;
    case 'past_due':
      return SubscriptionStatus.PAST_DUE;
    case 'incomplete':
      return SubscriptionStatus.INCOMPLETE;
    case 'paused':
      return SubscriptionStatus.PAST_DUE;
    default:
      return SubscriptionStatus.CANCELED;
  }
}

/** Estados em que o utilizador mantém o plano pago. */
export function isEntitledStatus(status: string): boolean {
  return status === 'active' || status === 'trialing' || status === 'past_due';
}

export function stripeCustomerIdOf(
  value: string | Stripe.Customer | Stripe.DeletedCustomer | null | undefined
): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

/** Garante que o utilizador tem um Customer Stripe (cria se necessário). */
export async function ensureStripeCustomer(user: {
  id: string;
  email: string;
  name: string | null;
  stripeCustomerId: string | null;
}): Promise<string> {
  const stripe = getStripe();

  if (user.stripeCustomerId) {
    try {
      const existing = await stripe.customers.retrieve(user.stripeCustomerId);
      if (!('deleted' in existing) || !existing.deleted) return existing.id;
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== 'resource_missing') throw error;
    }
  }

  const customer = await stripe.customers.create({
    email: user.email,
    name: user.name ?? undefined,
    metadata: { userId: user.id },
  });
  await prisma.user.update({
    where: { id: user.id },
    data: { stripeCustomerId: customer.id },
  });
  return customer.id;
}

async function findUserForSubscription(
  subscription: Stripe.Subscription,
  hints: { userId?: string | null; customerId?: string | null }
): Promise<{ id: string; tier: UserTier } | null> {
  const metadataUserId =
    typeof subscription.metadata?.userId === 'string' ? subscription.metadata.userId : null;
  const customerId = hints.customerId ?? stripeCustomerIdOf(subscription.customer);
  const select = { id: true, tier: true } as const;

  for (const userId of [hints.userId, metadataUserId].filter(Boolean) as string[]) {
    const user = await prisma.user.findUnique({ where: { id: userId }, select });
    if (user) return user;
  }
  if (customerId) {
    const user = await prisma.user.findUnique({ where: { stripeCustomerId: customerId }, select });
    if (user) return user;
  }
  return prisma.user.findUnique({ where: { stripeSubscriptionId: subscription.id }, select });
}

/**
 * Sincroniza o utilizador (tier, estado, período) a partir de uma subscrição
 * Stripe. Devolve os IDs para registar no `SubscriptionEvent`.
 */
export async function syncUserFromSubscription(
  subscription: Stripe.Subscription,
  options: { userId?: string | null; customerId?: string | null; canceled?: boolean } = {}
): Promise<{ userId: string | null; teamId: string | null }> {
  const user = await findUserForSubscription(subscription, {
    userId: options.userId,
    customerId: options.customerId,
  });
  if (!user) {
    console.warn('Stripe: subscrição sem utilizador associado', subscription.id);
    return { userId: null, teamId: null };
  }

  const priceId = subscriptionPriceId(subscription);
  const mapping = priceId ? await findPriceMapping(priceId) : null;
  const forceCanceled = Boolean(options.canceled);
  const status = forceCanceled
    ? SubscriptionStatus.CANCELED
    : mapSubscriptionStatus(subscription.status);
  const entitled = !forceCanceled && isEntitledStatus(subscription.status);

  let tier: UserTier = user.tier;
  if (!entitled) {
    tier = 'FREE';
  } else if (mapping) {
    tier = mapping.tier;
  } else {
    console.warn('Stripe: Price ID sem plano mapeado', priceId);
  }

  const customerId = options.customerId ?? stripeCustomerIdOf(subscription.customer);
  const periodEnd = subscriptionPeriodEnd(subscription);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      tier,
      subscriptionStatus: status,
      subscriptionPeriodEnd: periodEnd,
      stripeSubscriptionId: subscription.id,
      ...(customerId ? { stripeCustomerId: customerId } : {}),
    },
  });

  // Equipas: liga a subscrição à equipa do proprietário (se existir).
  let teamId: string | null = null;
  try {
    if (isTeamTier(tier)) {
      const team = await prisma.team.findFirst({
        where: { ownerId: user.id },
        orderBy: { createdAt: 'asc' },
        select: { id: true, stripeSubscriptionId: true },
      });
      if (team) {
        teamId = team.id;
        if (team.stripeSubscriptionId !== subscription.id) {
          await prisma.team.update({
            where: { id: team.id },
            data: { stripeSubscriptionId: subscription.id },
          });
        }
      }
    } else {
      const team = await prisma.team.findFirst({
        where: { stripeSubscriptionId: subscription.id },
        select: { id: true },
      });
      if (team) {
        teamId = team.id;
        await prisma.team.update({
          where: { id: team.id },
          data: { stripeSubscriptionId: null },
        });
      }
    }
  } catch (error) {
    console.error('Stripe: erro ao atualizar equipa:', error);
  }

  return { userId: user.id, teamId };
}
