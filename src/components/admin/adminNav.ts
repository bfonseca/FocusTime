import {
  Archive,
  BookOpen,
  CreditCard,
  Euro,
  FileText,
  Flag,
  Gauge,
  HelpCircle,
  Languages,
  LayoutGrid,
  LifeBuoy,
  List,
  Mail,
  Megaphone,
  Receipt,
  Settings,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';

export type AdminGroupId = 'content' | 'people' | 'communication' | 'system';

export interface AdminNavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Para itens em /admin?type=… (o identificador de conteúdo). */
  contentType?: AdminContentType;
}

export interface AdminNavGroup {
  id: AdminGroupId;
  label: string;
  /** Rótulo curto para o dock mobile. */
  shortLabel: string;
  icon: LucideIcon;
  items: AdminNavItem[];
}

/** Tipos de conteúdo com ligação direta no menu lateral. */
export type AdminContentType =
  | 'page'
  | 'blog'
  | 'faq'
  | 'block'
  | 'ad'
  | 'campaign'
  | 'pricing'
  | 'translation';

export const ADMIN_CONTENT_TYPE_IDS: AdminContentType[] = [
  'page',
  'blog',
  'faq',
  'block',
  'ad',
  'campaign',
  'pricing',
  'translation',
];

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: 'content',
    label: 'Conteúdo',
    shortLabel: 'Conteúdo',
    icon: FileText,
    items: [
      { id: 'page', label: 'Páginas', href: '/admin?type=page', icon: FileText, contentType: 'page' },
      { id: 'blog', label: 'Blog', href: '/admin?type=blog', icon: BookOpen, contentType: 'blog' },
      { id: 'faq', label: 'FAQ', href: '/admin?type=faq', icon: HelpCircle, contentType: 'faq' },
      { id: 'block', label: 'Blocos da UI', href: '/admin?type=block', icon: LayoutGrid, contentType: 'block' },
      { id: 'ad', label: 'Publicidade', href: '/admin?type=ad', icon: Megaphone, contentType: 'ad' },
      { id: 'campaign', label: 'Campanhas', href: '/admin?type=campaign', icon: Flag, contentType: 'campaign' },
      { id: 'pricing', label: 'Preços', href: '/admin?type=pricing', icon: Euro, contentType: 'pricing' },
      { id: 'translation', label: 'Traduções', href: '/admin?type=translation', icon: Languages, contentType: 'translation' },
    ],
  },
  {
    id: 'people',
    label: 'Pessoas e receita',
    shortLabel: 'Pessoas',
    icon: Users,
    items: [
      { id: 'users', label: 'Utilizadores', href: '/admin/users', icon: Users },
      { id: 'subscriptions', label: 'Subscrições', href: '/admin/subscriptions', icon: CreditCard },
      { id: 'payments', label: 'Pagamentos', href: '/admin/payments', icon: Receipt },
      { id: 'teams', label: 'Equipas', href: '/admin/teams', icon: UsersRound },
    ],
  },
  {
    id: 'communication',
    label: 'Comunicação',
    shortLabel: 'Comunicação',
    icon: Mail,
    items: [
      { id: 'support', label: 'Suporte', href: '/admin/support', icon: LifeBuoy },
      { id: 'newsletter', label: 'Newsletter', href: '/admin/newsletter', icon: Mail },
    ],
  },
  {
    id: 'system',
    label: 'Sistema',
    shortLabel: 'Sistema',
    icon: Settings,
    items: [
      { id: 'overview', label: 'Visão geral', href: '/admin/overview', icon: Gauge },
      { id: 'audit', label: 'Auditoria', href: '/admin/audit', icon: List },
      { id: 'archive', label: 'Arquivo', href: '/admin/archive', icon: Archive },
      { id: 'settings', label: 'Definições', href: '/admin/settings', icon: Settings },
    ],
  },
];

export function inferredContentType(searchParams: URLSearchParams): AdminContentType {
  const raw = searchParams.get('type');
  return (ADMIN_CONTENT_TYPE_IDS as string[]).includes(raw ?? '')
    ? (raw as AdminContentType)
    : 'block';
}

export function isAdminNavItemActive(
  item: AdminNavItem,
  pathname: string,
  searchParams: URLSearchParams
): boolean {
  if (item.contentType) {
    return pathname === '/admin' && inferredContentType(searchParams) === item.contentType;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function findAdminNavGroup(item: AdminNavItem): AdminNavGroup | undefined {
  return ADMIN_NAV_GROUPS.find((group) => group.items.some((candidate) => candidate.id === item.id));
}
