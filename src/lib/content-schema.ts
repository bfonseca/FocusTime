// Tipos e predefinições do conteúdo do site (sem Prisma — seguro no cliente).

export type ContentType =
  | 'block'
  | 'ad'
  | 'pricing'
  | 'campaign'
  | 'translation'
  | 'blog'
  | 'faq'
  | 'support';

export interface BlockConfig {
  id: string;
  label: string;
  enabled: boolean;
  description?: string;
}

export interface AdConfig {
  id: 'banner' | 'sidebar';
  clientId?: string;
  slotId?: string;
  enabled: boolean;
}

/** Slot de anúncio configurável na BD (ContentItem type 'ad'). */
export interface AdSlotConfig {
  key: string;
  label: string;
  clientId?: string;
  slotId?: string;
  format?: string;
  /** Onde o slot é usado: conteúdo principal, coluna lateral ou lista (feed). */
  placement?: 'main' | 'sidebar' | 'feed';
  /** Proporção reservada para o anúncio (evita layout shift). */
  ratio?: '21:9' | '16:9' | '1:1';
}

export interface CampaignConfig {
  title: string;
  message: string;
  ctaLabel?: string;
  ctaHref?: string;
  startsAt?: string;
  endsAt?: string;
  enabled: boolean;
}

export interface PricingPlan {
  id: string;
  name: string;
  price: number;
  priceYear?: number;
  currency: string;
  interval: 'month' | 'year';
  features: string[];
  highlight?: boolean;
  tier?: string;
  /** Limites do plano (opcional; se faltar usa fallback de `tiers.ts`). */
  limits?: {
    tasks?: number;
    projects?: number;
    clients?: number;
    teamMembers?: number;
    reports?: boolean;
    templates?: boolean;
    exportData?: boolean;
    invoicing?: boolean;
    ads?: boolean;
  };
}

export interface SiteConfig {
  blocks: Record<string, boolean>;
  blockLabels: Record<string, string>;
  ads: { banner: AdConfig; sidebar: AdConfig };
  campaign: CampaignConfig | null;
}

export const DEFAULT_BLOCKS: BlockConfig[] = [
  { id: 'header', label: 'Cabeçalho', enabled: true, description: 'Barra de navegação no topo' },
  { id: 'hero', label: 'Bloco de abertura', enabled: true, description: 'Frase "Uma coisa de cada vez."' },
  { id: 'timer', label: 'Mostradores', enabled: true, description: 'Cartão do cronómetro/pomodoro' },
  { id: 'plan', label: 'Plano do dia', enabled: true, description: 'Painel lateral de tarefas' },
  { id: 'ads', label: 'Publicidade', enabled: true, description: 'Zonas de anúncios (contas gratuitas)' },
  { id: 'installPrompt', label: 'Convite a instalar', enabled: true, description: 'Banner de instalação da PWA' },
  { id: 'dock', label: 'Dock mobile', enabled: true, description: 'Navegação inferior em telemóvel' },
];

export const DEFAULT_ADS: AdConfig[] = [
  {
    id: 'banner',
    enabled: true,
    clientId: process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID,
    slotId: process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER,
  },
  {
    id: 'sidebar',
    enabled: true,
    clientId: process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID,
    slotId:
      process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR ??
      process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER,
  },
];

export function isCampaignLive(campaign: CampaignConfig) {
  if (!campaign.enabled) return false;
  const now = Date.now();
  if (campaign.startsAt && new Date(campaign.startsAt).getTime() > now) return false;
  if (campaign.endsAt) {
    const end = new Date(campaign.endsAt);
    end.setHours(23, 59, 59, 999);
    if (end.getTime() < now) return false;
  }
  return true;
}

/* ---------- Páginas editáveis (mini CMS) ---------- */

export type PageStyle = 'standard' | 'wide' | 'centered' | 'hero';
export type PageMenu = 'main' | 'none' | 'legal';
export type PageAds = 'none' | 'top-bottom' | 'all';

export interface PageConfig {
  id: string;
  slug: string;
  locale: string | null;
  title: string;
  /** Nome curto para o menu (fallback: title). */
  navTitle: string;
  lead: string;
  body: string;
  /** Imagem de topo/capa (campo `heroImage` ou `coverImage` da BD). */
  heroImage: string;
  /** Galeria de imagens adicionais (campo `gallery`). */
  gallery: string[];
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  style: PageStyle;
  menu: PageMenu;
  ads: PageAds;
  active: boolean;
  sortOrder: number;
  updatedAt?: string | null;
}

export const PAGE_STYLES: { value: PageStyle; label: string }[] = [
  { value: 'standard', label: 'Normal' },
  { value: 'wide', label: 'Largo' },
  { value: 'centered', label: 'Centrado' },
  { value: 'hero', label: 'Herói (imagem grande)' },
];

export const PAGE_MENUS: { value: PageMenu; label: string }[] = [
  { value: 'main', label: 'Menu principal' },
  { value: 'legal', label: 'Menu Legal (dropdown)' },
  { value: 'none', label: 'Sem link (só URL)' },
];

export const PAGE_ADS: { value: PageAds; label: string }[] = [
  { value: 'none', label: 'Sem anúncios' },
  { value: 'top-bottom', label: 'Topo e fundo' },
  { value: 'all', label: 'Topo, meio e fundo' },
];

export function normalizePage(item: {
  id: string;
  key: string;
  locale: string | null;
  data: unknown;
  active: boolean;
  sortOrder: number;
  updatedAt?: Date | string | null;
}): PageConfig {
  const data = (item.data ?? {}) as Record<string, unknown>;
  const style = PAGE_STYLES.some((s) => s.value === data.style) ? (data.style as PageStyle) : 'standard';
  const menu = PAGE_MENUS.some((m) => m.value === data.menu) ? (data.menu as PageMenu) : 'none';
  const ads = PAGE_ADS.some((a) => a.value === data.ads) ? (data.ads as PageAds) : 'none';
  const heroImage =
    (typeof data.heroImage === 'string' && data.heroImage) ||
    (typeof data.coverImage === 'string' && data.coverImage) ||
    '';
  const galleryRaw = Array.isArray(data.gallery) ? data.gallery : [];
  const gallery = galleryRaw
    .map((entry) =>
      typeof entry === 'string'
        ? entry
        : entry && typeof entry === 'object' && 'src' in entry
          ? String((entry as { src?: unknown }).src ?? '')
          : ''
    )
    .filter(Boolean);
  const keywordsRaw = Array.isArray(data.keywords)
    ? data.keywords
    : typeof data.keywords === 'string'
      ? data.keywords.split(',')
      : [];
  const keywords = keywordsRaw.map((k) => String(k).trim()).filter(Boolean);
  const updatedAt = item.updatedAt ? new Date(item.updatedAt).toISOString() : undefined;

  return {
    id: item.id,
    slug: item.key,
    locale: item.locale,
    title: String(data.title ?? item.key),
    navTitle: String(data.navTitle ?? data.title ?? item.key),
    lead: String(data.lead ?? ''),
    body: String(data.body ?? ''),
    heroImage,
    gallery,
    metaTitle: typeof data.metaTitle === 'string' ? data.metaTitle : '',
    metaDescription: typeof data.metaDescription === 'string' ? data.metaDescription : '',
    keywords,
    style,
    menu,
    ads,
    active: item.active,
    sortOrder: item.sortOrder,
    updatedAt,
  };
}
