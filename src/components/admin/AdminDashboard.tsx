'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { dictionaries } from '@/i18n/dictionaries';
import { PAGE_ADS, PAGE_MENUS, PAGE_STYLES } from '@/lib/content-schema';
import { RichTextEditor } from '@/components/admin/RichTextEditor';
import { locales } from '@/i18n/config';

type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'lines'
  | 'image'
  | 'gallery'
  | 'richtext';

interface FieldSpec {
  name: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  placeholder?: string;
  help?: string;
  /** ocupa meia largura no formulário */
  half?: boolean;
  /** para number: valor mínimo (ex.: -1 para ilimitado) */
  min?: number;
  /** step para number */
  step?: number;
  /** largura da coluna: 1-6 (padrão: 1 = 1/6, 2 = 2/6, etc.) */
  colSpan?: number;
}

interface TypeSpec {
  id: string;
  label: string;
  description: string;
  keyLabel: string;
  keyPlaceholder: string;
  localeAware?: boolean;
  fields: FieldSpec[];
}

const TYPES: TypeSpec[] = [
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
      { name: 'clientId', label: 'AdSense client (ca-pub-…)', type: 'text' },
      { name: 'slotId', label: 'Slot', type: 'text' },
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

      /* --- Vantagens (marketing) --- */
      { name: 'features', label: 'Vantagens (uma por linha)', type: 'lines', colSpan: 6 },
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
    id: 'newsletter',
    label: 'Newsletters',
    description: 'Mensagens enviadas por email a quem aceitou receber.',
    keyLabel: 'Identificador',
    keyPlaceholder: 'novidades-de-dezembro',
    fields: [
      { name: 'subject', label: 'Assunto', type: 'text' },
      {
        name: 'body',
        label: 'Texto',
        type: 'textarea',
        help: 'Uma linha em branco separa parágrafos. O email leva sempre o link para cancelar.',
      },
    ],
  },
  {
    id: 'page',
    label: 'Páginas',
    description: 'Páginas editáveis, com menu, estilos, imagens e anúncios.',
    keyLabel: 'Endereço (slug)',
    keyPlaceholder: 'sobre, contactos, guia',
    localeAware: true,
    fields: [
      { name: 'title', label: 'Título', type: 'text', half: true },
      { name: 'lead', label: 'Entrada (subtítulo)', type: 'text', half: true },
      {
        name: 'body',
        label: 'Conteúdo',
        type: 'richtext',
        help: 'Título, subtítulo, listas, imagens e blocos de publicidade diretamente no texto.',
      },
      { name: 'coverImage', label: 'Imagem de topo', type: 'image', half: true },
      { name: 'gallery', label: 'Galeria de imagens', type: 'gallery' },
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
    id: 'translation',
    label: 'Traduções',
    description: 'Sobrepõe textos da interface por idioma.',
    keyLabel: 'Chave',
    keyPlaceholder: 'hero.title',
    localeAware: true,
    fields: [{ name: 'value', label: 'Texto', type: 'textarea' }],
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
      {
        name: 'body',
        label: 'Conteúdo',
        type: 'richtext',
        help: 'Título, subtítulo, listas, imagens e blocos de publicidade diretamente no texto.',
      },
      { name: 'coverImage', label: 'Imagem de topo', type: 'image', half: true },
      { name: 'gallery', label: 'Galeria de imagens', type: 'gallery' },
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
    id: 'support',
    label: 'Suporte',
    description: 'Pedidos de apoio recebidos.',
    keyLabel: 'Referência',
    keyPlaceholder: 'ticket-0001',
    fields: [
      { name: 'email', label: 'Email', type: 'text' },
      { name: 'subject', label: 'Assunto', type: 'text' },
      { name: 'message', label: 'Mensagem', type: 'textarea' },
      {
        name: 'status',
        label: 'Estado',
        type: 'select',
        options: [
          { value: 'new', label: 'Novo' },
          { value: 'open', label: 'Em curso' },
          { value: 'closed', label: 'Fechado' },
        ],
      },
    ],
  },
];

interface ContentItem {
  id: string;
  type: string;
  key: string;
  locale: string | null;
  data: Record<string, unknown>;
  active: boolean;
  sortOrder: number;
}

const translationKeys = Object.keys(dictionaries.pt);

const emptyData = (spec: TypeSpec): Record<string, unknown> => {
  const data: Record<string, unknown> = {};
  spec.fields.forEach((field) => {
    data[field.name] = field.type === 'boolean' ? false : field.type === 'lines' ? [] : '';
  });
  return data;
};

/** Classes de grid por tipo de conteúdo. */
function getGridClass(typeId: string): string {
  if (typeId === 'pricing') return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5';
  // blog, page: campos simples em 4 colunas; richtext/gallery/imagem em largura total
  if (typeId === 'blog' || typeId === 'page') return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5';
  // fallback (blocos, ads, campanhas, etc.)
  return 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5';
}

/** Col-span por tipo de conteúdo e campo. */
function getColSpan(typeId: string, field: FieldSpec): number {
  if (field.colSpan !== undefined) return field.colSpan;

  // pricing: usa half (3) ou full (6) como antes
  if (typeId === 'pricing') return field.half ? 3 : 6;

  // blog / page
  if (typeId === 'blog' || typeId === 'page') {
    // campos "grandes" ocupam tudo
    if (['richtext', 'gallery', 'image'].includes(field.type)) return 4;
    // textarea (excerpt) também largo
    if (field.type === 'textarea') return 4;
    // selects e números: 2 colunas (metade em lg:4)
    if (['select', 'number'].includes(field.type)) return 2;
    // texto curto (title, slug, lead): 2 colunas
    if (field.type === 'text') return 2;
    // boolean: 1 coluna
    if (field.type === 'boolean') return 1;
    return 2;
  }

  // fallback
  return field.half ? 3 : 6;
}

export function AdminDashboard({ adminEmail }: { adminEmail: string }) {
  const [typeId, setTypeId] = useState('block');
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const spec = useMemo(() => TYPES.find((type) => type.id === typeId) ?? TYPES[0], [typeId]);

  const formGridClassName = useMemo(() => {
    const base = `grid grid-cols-1 sm:grid-cols-2 gap-2.5 spec-${spec.id} DEBUG-GRID`;
    if (spec.id === 'blog' || spec.id === 'page') return base + ' lg:grid-cols-4';
    if (spec.id === 'pricing') return base + ' lg:grid-cols-6';
    return base + ' lg:grid-cols-6';
  }, [spec.id]);

  const getSpan = (field: FieldSpec): number => {
    if (field.colSpan !== undefined) return field.colSpan;
    if (spec.id === 'pricing') return field.half ? 3 : 6;
    if (spec.id === 'blog' || spec.id === 'page') {
      if (['richtext', 'gallery', 'image'].includes(field.type)) return 4;
      if (field.type === 'textarea') return 4;
      if (['select', 'number'].includes(field.type)) return 2;
      if (field.type === 'text') return 2;
      if (field.type === 'boolean') return 1;
      return 2;
    }
    return field.half ? 3 : 6;
  };

  const [editing, setEditing] = useState<ContentItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<{ key: string; locale: string; active: boolean; sortOrder: number; data: Record<string, unknown> }>({
    key: '',
    locale: 'pt',
    active: true,
    sortOrder: 0,
    data: {},
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/content', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setItems(data.items ?? []);
    } catch {
      setError('Não foi possível carregar o conteúdo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startNew = useCallback(() => {
    setEditing(null);
    setCreating(true);
    setForm({ key: '', locale: 'pt', active: true, sortOrder: 0, data: emptyData(spec) });
    setStatus(null);
    setError(null);
  }, [spec]);

  const startEdit = useCallback(
    (item: ContentItem) => {
      setEditing(item);
      setCreating(false);
      setForm({
        key: item.key,
        locale: item.locale ?? 'pt',
        active: item.active,
        sortOrder: item.sortOrder,
        data: { ...emptyData(spec), ...(item.data ?? {}) },
      });
      setStatus(null);
      setError(null);
    },
    [spec]
  );

  const save = useCallback(async () => {
    setError(null);
    setStatus(null);
    if (!form.key.trim()) {
      setError('O identificador é obrigatório.');
      return;
    }
    const payload = {
      type: spec.id,
      key: form.key.trim(),
      locale: spec.localeAware ? form.locale : null,
      data: form.data,
      active: form.active,
      sortOrder: Number(form.sortOrder) || 0,
    };

    const res = editing
      ? await fetch(`/api/admin/content/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      : await fetch('/api/admin/content', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

    if (!res.ok) {
      setError('Não foi possível guardar.');
      return;
    }
    setStatus('Guardado.');
    await load();
  }, [editing, form, load, spec]);

  const remove = useCallback(
    async (item: ContentItem) => {
      if (!window.confirm(`Apagar “${item.key}”?`)) return;
      const res = await fetch(`/api/admin/content/${item.id}`, { method: 'DELETE' });
      if (!res.ok) {
        setError('Não foi possível apagar.');
        return;
      }
      if (editing?.id === item.id) startNew();
      await load();
    },
    [editing, load, startNew]
  );

  const seedDefaults = useCallback(async () => {
    const defaults = [
      { type: 'block', key: 'header', data: { label: 'Cabeçalho', enabled: true } },
      { type: 'block', key: 'hero', data: { label: 'Bloco de abertura', enabled: true } },
      { type: 'block', key: 'timer', data: { label: 'Mostradores', enabled: true } },
      { type: 'block', key: 'plan', data: { label: 'Plano do dia', enabled: true } },
      { type: 'block', key: 'ads', data: { label: 'Publicidade', enabled: true } },
      { type: 'block', key: 'installPrompt', data: { label: 'Convite a instalar', enabled: true } },
      { type: 'block', key: 'dock', data: { label: 'Dock mobile', enabled: true } },
      { type: 'ad', key: 'banner', data: { clientId: '', slotId: '', enabled: true } },
      { type: 'ad', key: 'sidebar', data: { clientId: '', slotId: '', enabled: true } },
    ];
    for (const item of defaults) {
      await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...item, active: true }),
      });
    }
    setStatus('Predefinições criadas.');
    await load();
  }, [load]);

  const visible = items.filter((item) => item.type === spec.id);

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Administração</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · conteúdo guardado na base de dados
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={seedDefaults} className="pill-track rounded-full px-3 py-2 font-label text-[11px]">
            Criar predefinições
          </button>
          <a href="/" className="btn-accent rounded-full px-3 py-2 font-label text-[11px]">
            Voltar à app
          </a>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5 mb-5">
        {TYPES.map((type) => (
          <button
            key={type.id}
            type="button"
            onClick={() => {
              setTypeId(type.id);
              setEditing(null);
              setCreating(false);
              setStatus(null);
              setError(null);
            }}
            className={`rounded-full px-3 py-1.5 font-label text-[11px] ${
              type.id === typeId ? 'btn-accent' : 'pill-track text-muted'
            }`}
          >
            {type.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-4 items-start">
        <section className="surface-card rounded-lg p-3 self-start">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="font-headline text-headline-md">{spec.label}</h2>
              <p className="font-body text-body-sm text-muted">{spec.description}</p>
            </div>
            <button type="button" onClick={startNew} className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]">
              + Novo
            </button>
          </div>

          {loading ? (
            <p className="font-body text-body-sm text-muted py-4">A carregar…</p>
          ) : visible.length === 0 ? (
            <p className="font-body text-body-sm text-muted py-4">Sem registos neste separador.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {visible.map((item) => (
                <li key={item.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className={`flex-1 text-left rounded-md px-3 py-2 font-label text-[11px] flex items-center justify-between gap-2 ${
                      editing?.id === item.id ? 'btn-accent' : 'pill-track'
                    }`}
                  >
                    <span className="truncate">
                      {item.key}
                      {item.locale ? ` · ${item.locale}` : ''}
                    </span>
                    <span className="opacity-70">{item.active ? 'ativo' : 'inativo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item)}
                    aria-label={`Apagar ${item.key}`}
                    className="px-2 py-1 text-muted hover:opacity-80 font-label text-[11px]"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="surface-card rounded-lg p-4">
          {!editing && !creating ? (
            <div className="flex flex-col gap-2 py-10 items-center text-center">
              <p className="font-headline text-headline-md">
                {visible.length === 0 ? 'Sem registos neste separador' : 'Escolhe um registo à esquerda'}
              </p>
              <p className="font-body text-body-sm text-muted max-w-xs">
                Seleciona um item para editar, ou cria um novo com “+ Novo”.
              </p>
              <button
                type="button"
                onClick={startNew}
                className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
              >
                + Novo
              </button>
            </div>
          ) : (
          <>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-headline text-headline-md">
              {editing ? `Editar ${editing.key}` : 'Novo registo'}
            </h2>
            {editing && spec.id === 'page' && (
              <a
                href={`/${editing.key}`}
                target="_blank"
                rel="noreferrer"
                className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
              >
                Ver página
              </a>
            )}
            {editing && spec.id === 'blog' && (
              <a
                href={`/blog/${editing.key}`}
                target="_blank"
                rel="noreferrer"
                className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
              >
                Ver artigo
              </a>
            )}
          </div>

          <form
            className="flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-muted">{spec.keyLabel}</span>
              <input
                value={form.key}
                onChange={(e) => setForm((prev) => ({ ...prev, key: e.target.value }))}
                placeholder={spec.keyPlaceholder}
                className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                list={spec.id === 'translation' ? 'translation-keys' : undefined}
              />
            </label>
            {spec.id === 'translation' && (
              <datalist id="translation-keys">
                {translationKeys.map((key) => (
                  <option key={key} value={key} />
                ))}
              </datalist>
            )}

            {spec.localeAware && (
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11px] text-muted">Idioma</span>
                <select
                  value={form.locale}
                  onChange={(e) => setForm((prev) => ({ ...prev, locale: e.target.value }))}
                  className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                >
                  {locales.map((locale) => (
                    <option key={locale} value={locale}>
                      {locale}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className={formGridClassName}>
            {spec.fields.map((field) => {
              const value = form.data[field.name];
              const Wrapper = field.type === 'text' || field.type === 'number' || field.type === 'select' || field.type === 'textarea' ? 'label' : 'div';
              const span = getSpan(field);
              return (
                <Wrapper
                  key={field.name}
                  className={`flex flex-col gap-1 lg:col-span-${span}`}
                >
                  <span className="font-label text-[11px] text-muted">{field.label}</span>
                  {field.type === 'textarea' && (
                    <textarea
                      rows={3}
                      value={String(value ?? '')}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: e.target.value },
                        }))
                      }
                      className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                    />
                  )}
                  {field.type === 'lines' && (
                    <textarea
                      rows={4}
                      value={Array.isArray(value) ? (value as string[]).join('\n') : String(value ?? '')}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          data: {
                            ...prev.data,
                            [field.name]: e.target.value.split('\n').map((line) => line.trim()).filter(Boolean),
                          },
                        }))
                      }
                      className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                    />
                  )}
                  {field.type === 'number' && (
                    <input
                      type="number"
                      step={field.step ?? 0.01}
                      min={field.min ?? 0}
                      value={Number(value ?? 0)}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: Number(e.target.value) },
                        }))
                      }
                      className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                    />
                  )}
                  {field.type === 'boolean' && (
                    <input
                      type="checkbox"
                      checked={Boolean(value)}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: e.target.checked },
                        }))
                      }
                      className="w-4 h-4"
                    />
                  )}
                  {field.type === 'select' && (
                    <select
                      value={String(value ?? '')}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: e.target.value },
                        }))
                      }
                      className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                    >
                      <option value="">—</option>
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  )}
                  {field.type === 'richtext' && (
                    <RichTextEditor
                      value={String(value ?? '')}
                      onChange={(markup) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: markup },
                        }))
                      }
                    />
                  )}
                  {field.type === 'gallery' && (
                    <GalleryField
                      value={Array.isArray(value) ? (value as string[]) : []}
                      onChange={(urls) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: urls },
                        }))
                      }
                    />
                  )}
                  {field.type === 'image' && (
                    <ImageField
                      value={String(value ?? '')}
                      onChange={(url) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: url },
                        }))
                      }
                    />
                  )}
                  {field.type === 'text' && (
                    <input
                      value={String(value ?? '')}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          data: { ...prev.data, [field.name]: e.target.value },
                        }))
                      }
                      className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                    />
                  )}
                  {field.help && <span className="font-label text-[10px] text-muted">{field.help}</span>}
                </Wrapper>
              );
            })}
            </div>

            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 font-label text-[11px] text-muted">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm((prev) => ({ ...prev, active: e.target.checked }))}
                  className="w-4 h-4"
                />
                Ativo
              </label>
              <label className="flex items-center gap-2 font-label text-[11px] text-muted">
                Ordem
                <input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm((prev) => ({ ...prev, sortOrder: Number(e.target.value) }))}
                  className="w-16 p-1 rounded-md bg-transparent border border-border-subtle"
                />
              </label>
            </div>

            {editing && spec.id === 'support' && (
              <SupportReply id={editing.id} onDone={() => void load()} />
            )}
            {editing && spec.id === 'newsletter' && (
              <NewsletterSend
                id={editing.id}
                sentAt={String((editing.data as Record<string, unknown>)?.lastSentAt ?? '')}
              />
            )}

            {error && <p className="font-body text-body-sm text-accent">{error}</p>}
            {status && <p className="font-body text-body-sm text-muted">{status}</p>}

            <button type="submit" className="btn-accent rounded-full px-4 py-2 font-label text-[11px]">
              {editing ? 'Guardar alterações' : 'Criar'}
            </button>
          </form>
          </>
          )}
        </section>
      </div>
    </div>
  );
}

function ImageField({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch('/api/admin/upload', { method: 'POST', body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) throw new Error(data.error ?? 'falhou');
      onChange(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="/uploads/imagem.png ou https://…"
          className="w-full p-2 rounded-md bg-transparent border border-border-subtle font-label text-[11px]"
        />
        <label className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] cursor-pointer whitespace-nowrap">
          {uploading ? 'A enviar…' : 'Carregar'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = '';
            }}
          />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-muted font-label text-[11px]"
            aria-label="Remover imagem"
          >
            ×
          </button>
        )}
      </div>
      {error && <span className="font-label text-[10px] text-accent">{error}</span>}
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={value} alt="" className="h-24 w-auto rounded-md border border-border-subtle" />
      )}
    </div>
  );
}

function GalleryField({ value, onChange }: { value: string[]; onChange: (urls: string[]) => void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadMany = async (files: FileList) => {
    setUploading(true);
    setError(null);
    const added: string[] = [];
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append('file', file);
        const res = await fetch('/api/admin/upload', { method: 'POST', body });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.url) throw new Error(data.error ?? 'Falhou o envio');
        added.push(data.url);
      }
      onChange([...value, ...added]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falhou o envio');
      if (added.length > 0) onChange([...value, ...added]);
    } finally {
      setUploading(false);
    }
  };

  const remove = (url: string) => onChange(value.filter((item) => item !== url));

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {value.map((url) => (
          <div key={url} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt=""
              className="h-20 w-28 object-cover rounded-md border border-border-subtle"
            />
            <button
              type="button"
              onClick={() => remove(url)}
              aria-label="Remover imagem"
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-black/70 text-white text-[11px] leading-none"
            >
              ×
            </button>
          </div>
        ))}

        <label className="h-20 w-28 rounded-md border border-dashed border-border-subtle flex flex-col items-center justify-center font-label text-[10px] text-muted cursor-pointer">
          {uploading ? 'a enviar…' : '+ imagens'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
            multiple
            className="hidden"
            onChange={(event) => {
              if (event.target.files?.length) void uploadMany(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
      </div>
      <input
        placeholder="ou cola um URL e prime Enter"
        className="w-full p-2 rounded-md bg-transparent border border-border-subtle font-label text-[11px]"
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          const input = event.currentTarget;
          const url = input.value.trim();
          if (!url) return;
          onChange([...value, url]);
          input.value = '';
        }}
      />
      {error && <span className="font-label text-[10px] text-accent">{error}</span>}
    </div>
  );
}

function SupportReply({ id, onDone }: { id: string; onDone: () => void }) {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const send = async () => {
    if (!reply.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/support/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, reply }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'falhou');
      setMsg(data.emailed ? 'Resposta guardada e enviada por email.' : 'Resposta guardada (email não enviado).');
      setReply('');
      onDone();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 border-t border-[color:var(--border-subtle)] pt-2">
      <span className="font-label text-[11px] text-muted">Responder ao autor</span>
      <textarea
        rows={3}
        value={reply}
        onChange={(event) => setReply(event.target.value)}
        placeholder="Escreve a resposta que segue no email…"
        className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
      />
      <button
        type="button"
        onClick={send}
        disabled={busy || !reply.trim()}
        className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] self-start disabled:opacity-60"
      >
        {busy ? 'A enviar…' : 'Enviar resposta'}
      </button>
      {msg && <span className="font-label text-[10px] text-muted">{msg}</span>}
    </div>
  );
}

function NewsletterSend({ id, sentAt }: { id: string; sentAt: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const send = async () => {
    if (!window.confirm('Enviar esta newsletter agora a todos os subscritores?')) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/newsletter/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'falhou');
      setMsg(
        `Enviados: ${data.sent}${data.skipped ? ` · sem SMTP: ${data.skipped}` : ''}${
          data.failed?.length ? ` · falhas: ${data.failed.length}` : ''
        }`
      );
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-1.5 border-t border-[color:var(--border-subtle)] pt-2">
      <span className="font-label text-[11px] text-muted">
        {sentAt ? `Último envio: ${new Date(sentAt).toLocaleString('pt-PT')}` : 'Ainda não enviada'}
      </span>
      <button
        type="button"
        onClick={send}
        disabled={busy}
        className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] self-start disabled:opacity-60"
      >
        {busy ? 'A enviar…' : 'Enviar aos subscritores'}
      </button>
      {msg && <span className="font-label text-[10px] text-muted">{msg}</span>}
    </div>
  );
}
