'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, RotateCcw, Search, X } from 'lucide-react';
import { localeLabels, type Locale } from '@/i18n/config';

interface TranslationItem {
  key: string;
  base: Record<string, string>;
  overrides: Record<string, { value: string; updatedAt: string }>;
}

interface TranslationsResponse {
  locales: Locale[];
  items: TranslationItem[];
}

const PAGE_SIZE = 80;

export function AdminTranslations() {
  const [locales, setLocales] = useState<Locale[]>(['pt', 'en']);
  const [items, setItems] = useState<TranslationItem[]>([]);
  const [locale, setLocale] = useState<Locale>('pt');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [savingKey, setSavingKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/translations', { cache: 'no-store' });
      const data = (await res.json().catch(() => null)) as
        | (TranslationsResponse & { error?: string })
        | null;
      if (!res.ok || !data) {
        throw new Error(data?.error ?? 'Não foi possível carregar as traduções.');
      }
      setLocales(data.locales?.length ? data.locales : ['pt', 'en']);
      setItems(data.items ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar as traduções.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const override = item.overrides[locale]?.value ?? '';
      return (
        item.key.toLowerCase().includes(q) ||
        (item.base[locale] ?? '').toLowerCase().includes(q) ||
        override.toLowerCase().includes(q)
      );
    });
  }, [items, query, locale]);

  const visible = filtered.slice(0, limit);
  const overriddenCount = useMemo(
    () => items.filter((item) => Boolean(item.overrides[locale]?.value)).length,
    [items, locale]
  );

  const startEdit = (item: TranslationItem) => {
    setNotice(null);
    setError(null);
    setEditingKey(item.key);
    setDraft(item.overrides[locale]?.value ?? item.base[locale] ?? '');
  };

  const save = async (item: TranslationItem) => {
    if (!draft.trim()) {
      setError('O texto não pode ficar vazio.');
      return;
    }
    setSavingKey(item.key);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/translations', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locale, key: item.key, value: draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Não foi possível guardar.');
      const updatedAt = data?.item?.updatedAt ?? new Date().toISOString();
      setItems((prev) =>
        prev.map((entry) =>
          entry.key === item.key
            ? {
                ...entry,
                overrides: {
                  ...entry.overrides,
                  [locale]: { value: draft, updatedAt },
                },
              }
            : entry
        )
      );
      setEditingKey(null);
      setNotice(`Tradução "${item.key}" guardada (${locale}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar.');
    } finally {
      setSavingKey(null);
    }
  };

  const reset = async (item: TranslationItem) => {
    if (!window.confirm(`Repor o texto original de "${item.key}" (${locale})?`)) return;
    setSavingKey(item.key);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/translations?locale=${encodeURIComponent(locale)}&key=${encodeURIComponent(item.key)}`,
        { method: 'DELETE' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Não foi possível repor.');
      setItems((prev) =>
        prev.map((entry) => {
          if (entry.key !== item.key) return entry;
          const next = { ...entry.overrides };
          delete next[locale];
          return { ...entry, overrides: next };
        })
      );
      if (editingKey === item.key) setEditingKey(null);
      setNotice(`"${item.key}" voltou ao texto original.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível repor.');
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-md">Traduções da interface</h2>
        <p className="font-body text-body-sm text-muted">
          Todos os textos dos dicionários base ({items.length} chaves) podem ser editados por
          idioma. As alterações ficam na base de dados e aplicam-se sem novo deploy. “Repor
          original” remove a sobreposição.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {locales.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => {
              setLocale(option);
              setEditingKey(null);
              setNotice(null);
              setError(null);
            }}
            className={`rounded-full px-3 py-1.5 font-label text-[11px] ${
              locale === option ? 'btn-accent' : 'pill-track text-muted'
            }`}
          >
            {localeLabels[option]} ({option})
          </button>
        ))}
        <span className="font-label text-[11px] text-muted ml-auto">
          {overriddenCount} alterada{overriddenCount === 1 ? '' : 's'} · {filtered.length}{' '}
          resultado{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      <label className="flex items-center gap-2 rounded-full pill-track px-3 py-2">
        <Search className="w-4 h-4 text-muted shrink-0" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(PAGE_SIZE);
          }}
          placeholder="Pesquisar por chave ou texto…"
          className="w-full bg-transparent outline-none font-body text-body-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Limpar pesquisa"
            className="text-muted hover:opacity-80"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </label>

      {error && <p className="font-body text-body-sm text-accent">{error}</p>}
      {notice && <p className="font-body text-body-sm text-[color:var(--success,var(--accent))]">{notice}</p>}

      {loading ? (
        <p className="font-body text-body-sm text-muted py-6">A carregar traduções…</p>
      ) : visible.length === 0 ? (
        <p className="font-body text-body-sm text-muted py-6">
          Nenhuma tradução corresponde à pesquisa.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-[color:var(--border-subtle)]">
          {visible.map((item) => {
            const baseText = item.base[locale] ?? '';
            const override = item.overrides[locale]?.value ?? '';
            const isEditing = editingKey === item.key;
            const isSaving = savingKey === item.key;
            return (
              <li key={item.key} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] text-accent break-all">{item.key}</p>
                    <p className="font-body text-body-sm text-muted break-words">
                      {override || baseText || '—'}
                    </p>
                    {override && baseText && override !== baseText && (
                      <p className="font-body text-[12px] text-muted/80 break-words">
                        Original: {baseText}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {override && (
                      <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-accent">
                        Alterada
                      </span>
                    )}
                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
                      >
                        Editar
                      </button>
                    )}
                    {override && (
                      <button
                        type="button"
                        onClick={() => void reset(item)}
                        disabled={isSaving}
                        className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        Repor original
                      </button>
                    )}
                  </div>
                </div>

                {isEditing && (
                  <div className="flex flex-col gap-2">
                    <textarea
                      rows={Math.min(6, Math.max(2, Math.ceil(draft.length / 90)))}
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      className="w-full p-2 rounded-md bg-transparent border border-border-subtle font-body text-body-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void save(item)}
                        disabled={isSaving}
                        className="btn-accent rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {isSaving ? 'A guardar…' : 'Guardar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingKey(null)}
                        disabled={isSaving}
                        className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {filtered.length > visible.length && (
        <button
          type="button"
          onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
          className="pill-track rounded-full px-4 py-2 font-label text-[11px] self-start"
        >
          Mostrar mais ({filtered.length - visible.length})
        </button>
      )}
    </section>
  );
}
