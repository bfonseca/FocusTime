import { PAGE_ADS, PAGE_MENUS, PAGE_STYLES } from '@/lib/content-schema';

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'lines'
  | 'richtext';

export interface FieldSpec {
  name: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  placeholder?: string;
  help?: string;
  half?: boolean;
  min?: number;
  step?: number;
  rows?: number;
  colSpan?: number;
}

export interface TypeSpec {
  id: string;
  label: string;
  description: string;
  keyLabel: string;
  keyPlaceholder: string;
  localeAware?: boolean;
  fields: FieldSpec[];
}

export interface ContentItem {
  id: string;
  type: string;
  key: string;
  locale: string | null;
  data: Record<string, unknown>;
  active: boolean;
  sortOrder: number;
}

export const CONTENT_TYPES: TypeSpec[] = [
  {
    id: 'page',
    label: 'Páginas',
    description: 'Páginas editáveis, com menu, estilos, imagens e anúncios.',
    keyLabel: 'Endereço (slug)',
    keyPlaceholder: 'sobre, contactos, guia',
    localeAware: true,
    fields: [
      { name: 'title', label: 'Título', type: 'text', half: true },
      { name: 'navTitle', label: 'Nome no menu (curto)', type: 'text', half: true, help: 'Se vazio, usa o título.' },
      { name: 'lead', label: 'Entrada (subtítulo)', type: 'text', half: true },
      { name: 'heroImage', label: 'Imagem de topo / capa (URL)', type: 'text', half: true, placeholder: '/uploads/…', help: 'Também usada para partilha (OG).' },
      { name: 'gallery', label: 'Galeria (um URL por linha)', type: 'lines', half: true },
      { name: 'metaTitle', label: 'Título SEO (opcional)', type: 'text', half: true },
      { name: 'metaDescription', label: 'Descrição SEO (opcional)', type: 'textarea', half: true },
      { name: 'keywords', label: 'Palavras-chave (vírgulas)', type: 'text', half: true },
      {
        name: 'aliases',
        label: 'Perguntas/frases alternativas (uma por linha)',
        type: 'lines',
        help: 'Variações em português/inglês usadas apenas pela pesquisa do assistente (não alteram o texto mostrado).',
      },
      {
        name: 'body',
        label: 'Conteúdo',
        type: 'richtext',
        help: 'Editor com formatação, imagens (arrasta para redimensionar/mover) e IA.',
      },
      {
        name: 'style',
        label: 'Estilo da página',
        type: 'select',
        half: true,
        options: PAGE_STYLES.map((option) => ({ value: option.value, label: option.label })),
      },
      {
        name: 'menu',
        label: 'Onde aparece o link',
        type: 'select',
        half: true,
        options: PAGE_MENUS.map((option) => ({ value: option.value, label: option.label })),
      },
      {
        name: 'ads',
        label: 'Comportamento da publicidade',
        type: 'select',
        half: true,
        options: PAGE_ADS.map((option) => ({ value: option.value, label: option.label })),
      },
    ],
  },
  {
    id: 'blog',
    label: 'Blog',
    description: 'Artigos publicados no site.',
    keyLabel: 'Slug',
    keyPlaceholder: 'como-focar-melhor',
    localeAware: true,
    fields: [
      { name: 'title', label: 'Título', type: 'text', half: true },
      { name: 'excerpt', label: 'Resumo', type: 'text', half: true },
      { name: 'heroImage', label: 'Imagem de topo / capa (URL)', type: 'text', half: true, placeholder: '/uploads/…', help: 'Também usada para partilha (OG).' },
      { name: 'gallery', label: 'Galeria (um URL por linha)', type: 'lines', half: true },
      { name: 'metaTitle', label: 'Título SEO (opcional)', type: 'text', half: true },
      { name: 'metaDescription', label: 'Descrição SEO (opcional)', type: 'textarea', half: true },
      { name: 'keywords', label: 'Palavras-chave (vírgulas)', type: 'text', half: true },
      {
        name: 'aliases',
        label: 'Perguntas/frases alternativas (uma por linha)',
        type: 'lines',
        help: 'Variações em português/inglês usadas apenas pela pesquisa do assistente (não alteram o texto mostrado).',
      },
      {
        name: 'body',
        label: 'Conteúdo',
        type: 'richtext',
        help: 'Editor com formatação, imagens (arrasta para redimensionar/mover) e IA.',
      },
      {
        name: 'ads',
        label: 'Comportamento da publicidade',
        type: 'select',
        half: true,
        options: PAGE_ADS.map((option) => ({ value: option.value, label: option.label })),
      },
    ],
  },
  {
    id: 'faq',
    label: 'FAQ',
    description: 'Perguntas frequentes mostradas na página de suporte.',
    keyLabel: 'Identificador',
    keyPlaceholder: 'faq-pt',
    localeAware: true,
    fields: [
      { name: 'title', label: 'Título', type: 'text' },
      {
        name: 'aliases',
        label: 'Perguntas/frases alternativas (uma por linha)',
        type: 'lines',
        help: 'Formato: Pergunta exata da FAQ | variação 1 | variação 2. Cada linha associa variações (PT ou EN) a uma pergunta existente; não altera o texto mostrado.',
      },
      {
        name: 'body',
        label: 'Perguntas e respostas',
        type: 'richtext',
        help: 'Usa H2 para os grupos. Para perguntas expansíveis usa H4 na pergunta, seguido de H5 como marcador invisível do início da resposta; o texto a seguir é a resposta. Na FAQ, H3 também continua a funcionar como pergunta (compatibilidade).',
      },
    ],
  },
  {
    id: 'block',
    label: 'Blocos da UI',
    description: 'Liga e desliga blocos da página principal.',
    keyLabel: 'Bloco',
    keyPlaceholder: 'hero, plan, ads, timer…',
    fields: [
      { name: 'label', label: 'Nome visível', type: 'text' },
      { name: 'description', label: 'Descrição', type: 'text' },
    ],
  },
  {
    id: 'ad',
    label: 'Publicidade',
    description: 'Zonas de anúncios e respetivos slots.',
    keyLabel: 'Zona',
    keyPlaceholder: 'banner ou sidebar',
    fields: [
      { name: 'label', label: 'Nome no editor', type: 'text' },
      { name: 'clientId', label: 'AdSense client (ca-pub-…)', type: 'text' },
      { name: 'slotId', label: 'Slot', type: 'text' },
      {
        name: 'format',
        label: 'Formato',
        type: 'select',
        options: [
          { value: 'auto', label: 'Automático' },
          { value: 'horizontal', label: 'Horizontal' },
          { value: 'rectangle', label: 'Retângulo' },
          { value: 'vertical', label: 'Vertical' },
        ],
      },
      {
        name: 'placement',
        label: 'Posição',
        type: 'select',
        options: [
          { value: 'main', label: 'Conteúdo principal' },
          { value: 'sidebar', label: 'Coluna lateral' },
          { value: 'feed', label: 'Lista (a cada 3)' },
        ],
      },
      {
        name: 'ratio',
        label: 'Proporção',
        type: 'select',
        options: [
          { value: '21:9', label: '21:9 (grande)' },
          { value: '16:9', label: '16:9 (lateral)' },
          { value: '1:1', label: '1:1 (quadrado)' },
        ],
      },
    ],
  },
  {
    id: 'campaign',
    label: 'Campanhas',
    description: 'Faixa promocional no topo da app.',
    keyLabel: 'Identificador',
    keyPlaceholder: 'black-friday',
    fields: [
      { name: 'title', label: 'Título', type: 'text' },
      { name: 'message', label: 'Mensagem', type: 'textarea' },
      { name: 'ctaLabel', label: 'Texto do botão', type: 'text' },
      { name: 'ctaHref', label: 'Link do botão', type: 'text' },
      { name: 'startsAt', label: 'Começa em', type: 'text', placeholder: '2026-12-01' },
      { name: 'endsAt', label: 'Termina em', type: 'text', placeholder: '2026-12-31' },
    ],
  },
  {
    id: 'pricing',
    label: 'Preços',
    description: 'Planos mostrados na página de preços.',
    keyLabel: 'Identificador',
    keyPlaceholder: 'pessoal, equipas',
    fields: [
      /* --- Identificação --- */
      { name: 'name', label: 'Nome do plano', type: 'text', colSpan: 3 },
      { name: 'tier', label: 'Tier associado', type: 'select', colSpan: 3, options: [
        { value: 'FREE', label: 'Free' },
        { value: 'PERSONAL', label: 'Pessoal' },
        { value: 'PERSONAL_PLUS', label: 'Pessoal+' },
        { value: 'TEAM', label: 'Equipas' },
        { value: 'TEAM_PLUS', label: 'Equipas+' },
      ] },
      { name: 'highlight', label: 'Destacar', type: 'boolean', colSpan: 2 },
      { name: 'currency', label: 'Moeda', type: 'text', placeholder: 'EUR', colSpan: 2 },
      { name: 'interval', label: 'Periodicidade', type: 'select', colSpan: 2, options: [
        { value: 'month', label: 'Mensal' },
        { value: 'year', label: 'Anual' },
      ] },

      /* --- Preços --- */
      { name: 'price', label: 'Preço mensal (€)', type: 'number', step: 0.01, colSpan: 3 },
      { name: 'priceYear', label: 'Preço anual (€, total)', type: 'number', step: 0.01, colSpan: 3, help: 'Cobrado uma vez por ano. Deixa vazio para não haver opção anual.' },

      /* --- Limites de uso --- */
      { name: 'limits.tasks', label: 'Tarefas', type: 'number', min: -1, colSpan: 2, help: '-1 = ilimitado' },
      { name: 'limits.projects', label: 'Projetos', type: 'number', min: -1, colSpan: 2, help: '-1 = ilimitado' },
      { name: 'limits.clients', label: 'Clientes', type: 'number', min: -1, colSpan: 2, help: '-1 = ilimitado' },
      { name: 'limits.teamMembers', label: 'Membros equipa', type: 'number', min: -1, colSpan: 2, help: '0 = sem equipa, -1 = ilimitado' },

      /* --- Funcionalidades --- */
      { name: 'limits.reports', label: 'Relatórios', type: 'boolean', colSpan: 2 },
      { name: 'limits.customReports', label: 'Relatórios personalizáveis', type: 'boolean', colSpan: 2 },
      { name: 'limits.templates', label: 'Templates', type: 'boolean', colSpan: 2 },
      { name: 'limits.exportData', label: 'Exportação CSV/PDF', type: 'boolean', colSpan: 2 },
      { name: 'limits.invoicing', label: 'Faturação por cliente', type: 'boolean', colSpan: 2 },
      { name: 'limits.ads', label: 'Mostrar anúncios', type: 'boolean', colSpan: 2 },

      /* --- Stripe --- */
      { name: 'stripeProductId', label: 'Stripe Product ID', type: 'text', colSpan: 2 },
      { name: 'stripePriceMonthly', label: 'Stripe Price mensal', type: 'text', colSpan: 2 },
      { name: 'stripePriceYearly', label: 'Stripe Price anual', type: 'text', colSpan: 2 },
    ],
  },
  {
    id: 'translation',
    label: 'Traduções',
    description: 'Sobrepõe textos da interface por idioma.',
    keyLabel: 'Chave',
    keyPlaceholder: 'hero.title',
    localeAware: true,
    fields: [{ name: 'value', label: 'Texto', type: 'textarea' }],
  },
];

export const THREE_COLUMN_TYPES = new Set(['faq', 'blog', 'page']);

export const FIELD_GROUPS: Record<string, { title: string; names: string[] }[]> = {
  page: [
    { title: 'Identificação', names: ['title', 'navTitle', 'lead'] },
    { title: 'Aparência', names: ['style', 'menu', 'ads'] },
    { title: 'Imagem', names: ['heroImage', 'gallery'] },
    { title: 'SEO', names: ['metaTitle', 'metaDescription', 'keywords'] },
  ],
  blog: [
    { title: 'Identificação', names: ['title', 'excerpt'] },
    { title: 'Publicidade', names: ['ads'] },
    { title: 'Imagem', names: ['heroImage', 'gallery'] },
    { title: 'SEO', names: ['metaTitle', 'metaDescription', 'keywords'] },
  ],
  faq: [{ title: 'Identificação', names: ['title'] }],
};

export const emptyData = (spec: TypeSpec): Record<string, unknown> => {
  const data: Record<string, unknown> = {};
  spec.fields.forEach((field) => {
    data[field.name] = field.type === 'boolean' ? false : field.type === 'lines' ? [] : '';
  });
  return data;
};

/** Mapa estático para o Tailwind v4 gerar as classes de coluna. */
export const SPAN_CLASS: Record<number, string> = {
  1: 'lg:col-span-1',
  2: 'lg:col-span-2',
  3: 'lg:col-span-3',
  4: 'lg:col-span-4',
  5: 'lg:col-span-5',
  6: 'lg:col-span-6',
};

export function getFieldSpan(field: FieldSpec, specId: string): number {
  if (field.colSpan !== undefined) return Math.min(6, Math.max(1, field.colSpan));
  if (specId === 'pricing') return field.half ? 3 : 6;
  if (specId === 'blog' || specId === 'page') {
    if (field.type === 'richtext' || field.type === 'textarea') return 4;
    if (field.type === 'boolean') return 1;
    return 2;
  }
  return field.half ? 3 : 6;
}

export function findContentType(id: string): TypeSpec {
  return CONTENT_TYPES.find((type) => type.id === id) ?? CONTENT_TYPES[0];
}
