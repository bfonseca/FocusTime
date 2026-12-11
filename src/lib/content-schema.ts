// Tipos e predefinições do conteúdo do site (sem Prisma — seguro no cliente).

export type ContentType =
  | 'block'
  | 'ad'
  | 'pricing'
  | 'campaign'
  | 'translation'
  | 'blog'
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
  currency: string;
  interval: 'month' | 'year';
  features: string[];
  highlight?: boolean;
  tier?: string;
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
