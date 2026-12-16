import { prisma } from '@/lib/prisma';
import { tierLimits } from '@/lib/tiers';
import { pageKeyCandidates, stripContentLocaleSuffix } from '@/lib/content-slugs';
import {
  DEFAULT_ADS,
  DEFAULT_BLOCKS,
  isCampaignLive,
  normalizePage,
  type AdConfig,
  type CampaignConfig,
  type ContentType,
  type PageConfig,
  type PricingPlan,
  type SiteConfig,
} from '@/lib/content-schema';

export type {
  ContentType,
  AdConfig,
  CampaignConfig,
  PageConfig,
  PricingPlan,
  SiteConfig,
};
export { DEFAULT_ADS, DEFAULT_BLOCKS };

/** Slots de anúncio configurados (ContentItem type 'ad'), para o editor e o render. */
export async function getAdSlots(): Promise<import('@/lib/content-schema').AdSlotConfig[]> {
  const defaults = (): import('@/lib/content-schema').AdSlotConfig[] =>
    DEFAULT_ADS.map((ad) => ({
      key: ad.id,
      label: ad.id === 'banner' ? 'Banner' : 'Sidebar',
      clientId: ad.clientId,
      slotId: ad.slotId,
      format: 'auto',
      placement: (ad.id === 'banner' ? 'main' : 'sidebar') as 'main' | 'sidebar',
      ratio: (ad.id === 'banner' ? '21:9' : '16:9') as '21:9' | '16:9',
    })).filter((slot) => Boolean(slot.slotId));

  try {
    const items = await prisma.contentItem.findMany({
      where: { type: 'ad' },
      orderBy: { sortOrder: 'asc' },
    });
    // Se o administrador criou itens de publicidade mas desativou todos, não
    // ressuscitar os defaults das variáveis de ambiente.
    if (items.length === 0) return defaults();
    return items
      .filter((item) => item.active)
      .map((item) => {
        const data = (item.data ?? {}) as Record<string, unknown>;
        return {
          key: item.key,
          label: String(data.label ?? item.key),
          clientId: (data.clientId as string) || undefined,
          slotId: (data.slotId as string) || undefined,
          format: (data.format as string) || 'auto',
          placement: (['main', 'sidebar', 'feed'].includes(String(data.placement))
            ? data.placement
            : 'main') as 'main' | 'sidebar' | 'feed',
          ratio: (['21:9', '16:9', '1:1'].includes(String(data.ratio))
            ? data.ratio
            : '21:9') as '21:9' | '16:9' | '1:1',
        };
      })
      .filter((slot) => Boolean(slot.slotId));
  } catch {
    return defaults();
  }
}

/** Configuração pública do site: blocos visíveis, anúncios e campanha ativa. */
export async function getSiteConfig(): Promise<SiteConfig> {
  let items: { type: string; key: string; data: unknown; active: boolean; sortOrder: number }[] = [];
  try {
    items = await prisma.contentItem.findMany({
      where: { type: { in: ['block', 'ad', 'campaign'] } },
      orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }],
    });
  } catch {
    items = [];
  }

  const blocks: Record<string, boolean> = {};
  const blockLabels: Record<string, string> = {};
  DEFAULT_BLOCKS.forEach((block) => {
    blocks[block.id] = block.enabled;
    blockLabels[block.id] = block.label;
  });
  const ads: Record<string, AdConfig> = {};
  DEFAULT_ADS.forEach((ad) => {
    ads[ad.id] = ad;
  });

  let campaign: CampaignConfig | null = null;

  for (const item of items) {
    const data = (item.data ?? {}) as Record<string, unknown>;
    if (item.type === 'block') {
      blocks[item.key] = item.active && data.enabled !== false;
      if (typeof data.label === 'string') blockLabels[item.key] = data.label;
    } else if (item.type === 'ad') {
      ads[item.key] = {
        id: item.key as AdConfig['id'],
        enabled: item.active && data.enabled !== false,
        clientId: (data.clientId as string) || ads[item.key]?.clientId,
        slotId: (data.slotId as string) || ads[item.key]?.slotId,
      };
    } else if (item.type === 'campaign' && item.active) {
      const candidate: CampaignConfig = {
        title: String(data.title ?? ''),
        message: String(data.message ?? ''),
        ctaLabel: data.ctaLabel ? String(data.ctaLabel) : undefined,
        ctaHref: data.ctaHref ? String(data.ctaHref) : undefined,
        startsAt: data.startsAt ? String(data.startsAt) : undefined,
        endsAt: data.endsAt ? String(data.endsAt) : undefined,
        enabled: true,
      };
      if (!campaign && candidate.message && isCampaignLive(candidate)) {
        campaign = candidate;
      }
    }
  }

  return {
    blocks,
    blockLabels,
    ads: {
      banner: ads.banner ?? DEFAULT_ADS[0],
      sidebar: ads.sidebar ?? DEFAULT_ADS[1],
    },
    campaign,
  };
}

/** Traduções sobrepostas pela administração, por idioma. */
export async function getTranslationOverrides(locale: string): Promise<Record<string, string>> {
  const overrides: Record<string, string> = {};
  try {
    const rows = await prisma.translation.findMany({
      where: { locale, active: true },
      select: { key: true, value: true },
    });
    for (const row of rows) {
      if (row.value) overrides[row.key] = row.value;
    }
  } catch {
    // tabela pode não existir antes da migração; continuar para o fallback
  }
  try {
    // Compatibilidade com overrides antigos guardados em ContentItem.
    const items = await prisma.contentItem.findMany({
      where: { type: 'translation', active: true, locale },
    });
    for (const item of items) {
      const data = (item.data ?? {}) as Record<string, unknown>;
      const value = typeof data.value === 'string' ? data.value : '';
      if (value && !overrides[item.key]) overrides[item.key] = value;
    }
  } catch {
    // ignorar
  }
  return overrides;
}

const PRICING_LIMIT_KEYS = [
  'tasks',
  'projects',
  'clients',
  'teamMembers',
  'reports',
  'customReports',
  'templates',
  'exportData',
  'invoicing',
  'ads',
] as const;

/**
 * Os campos do Admin (Preços) são planos (`limits.tasks`, …), mas os planos
 * antigos também têm um objeto `limits`. O valor do Admin prevalece; o objeto
 * serve de fallback. Sem isto, a página de preços e a API liam valores antigos.
 */
function resolvePricingLimits(
  data: Record<string, unknown>,
  tier?: string
): PricingPlan['limits'] {
  const fallback = tierLimits(tier) as unknown as Record<string, number | boolean>;
  const nested = (data.limits ?? {}) as Record<string, unknown>;
  const result: Record<string, number | boolean> = {};

  for (const key of PRICING_LIMIT_KEYS) {
    const expected = fallback[key];
    let value: unknown = nested[key] ?? expected;
    const flat = data[`limits.${key}`];
    if (flat !== undefined && flat !== null && flat !== '') {
      value = flat;
    }
    result[key] = typeof expected === 'number' ? Number(value) : Boolean(value);
  }

  return result as PricingPlan['limits'];
}

export async function getPricingPlans(): Promise<PricingPlan[]> {
  try {
    const items = await prisma.contentItem.findMany({
      where: { type: 'pricing', active: true },
      orderBy: { sortOrder: 'asc' },
    });
    return items.map((item) => {
      const data = (item.data ?? {}) as Record<string, unknown>;
      const tier = data.tier ? String(data.tier) : undefined;
      return {
        id: item.key,
        name: String(data.name ?? item.key),
        price: Number(data.price ?? 0),
        priceYear: data.priceYear === undefined ? undefined : Number(data.priceYear),
        currency: String(data.currency ?? 'EUR'),
        interval: data.interval === 'year' ? 'year' : 'month',
        features: Array.isArray(data.features) ? (data.features as string[]) : [],
        highlight: Boolean(data.highlight),
        tier: data.tier ? String(data.tier) : undefined,
        limits: resolvePricingLimits(data, tier),
      };
    });
  } catch {
    return [];
  }
}

/** Páginas editáveis publicadas, na língua pedida (com fallback para a outra). */
export async function getPages(locale: string): Promise<PageConfig[]> {
  try {
    const items = await prisma.contentItem.findMany({
      where: { type: 'page', active: true },
      orderBy: [{ sortOrder: 'asc' }, { key: 'asc' }],
    });
    const bySlug = new Map<string, (typeof items)[number]>();
    // Preferir a variante do idioma pedido; chaves importadas com sufixo -pt/-en
    // são normalizadas para o slug base (o prefixo de idioma fica no URL).
    const rank = (item: (typeof items)[number], base: string) => {
      let score = 0;
      if (item.key === `${base}-${locale}`) score += 4;
      if ((item.locale ?? '') === locale) score += 2;
      if (item.key === base) score += 1;
      return score;
    };
    for (const item of items) {
      const base = stripContentLocaleSuffix(item.key);
      const current = bySlug.get(base);
      if (!current || rank(item, base) > rank(current, base)) bySlug.set(base, item);
    }
    return Array.from(bySlug.entries())
      .map(([base, item]) => normalizePage({ ...item, key: base }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
  } catch {
    return [];
  }
}

export async function getPage(slug: string, locale: string): Promise<PageConfig | null> {
  try {
    const items = await prisma.contentItem.findMany({
      where: { type: 'page', key: { in: pageKeyCandidates(slug) }, active: true },
    });
    if (items.length === 0) return null;
    const rank = (item: (typeof items)[number]) => {
      let score = 0;
      if (item.key === `${slug}-${locale}`) score += 4;
      if ((item.locale ?? '') === locale) score += 2;
      if (item.key === slug) score += 1;
      return score;
    };
    const chosen = [...items].sort((a, b) => rank(b) - rank(a))[0];
    return normalizePage({ ...chosen, key: slug });
  } catch {
    return null;
  }
}

/** Entradas de menu (páginas com menu=main), ordenadas. */
export async function getNavPages(locale: string): Promise<{ slug: string; title: string; order: number }[]> {
  const pages = await getPages(locale);
  return pages
    .filter((page) => page.menu === 'main')
    .map((page) => ({ slug: page.slug, title: page.navTitle || page.title, order: page.sortOrder }));
}

/** Páginas legais (menu=legal) para o dropdown e o "Mais" mobile. */
export async function getLegalPages(locale: string): Promise<{ slug: string; title: string }[]> {
  const pages = await getPages(locale);
  return pages
    .filter((page) => page.menu === 'legal')
    .map((page) => ({ slug: page.slug, title: page.navTitle || page.title }));
}
