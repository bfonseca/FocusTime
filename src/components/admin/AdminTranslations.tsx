'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Pencil, RotateCcw, Search, X } from 'lucide-react';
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

interface EditingCell {
  key: string;
  locale: Locale;
}

const PAGE_SIZE = 60;

function effectiveValue(item: TranslationItem, locale: Locale): string {
  return item.overrides[locale]?.value || item.base[locale] || '';
}

function missingIn(item: TranslationItem, locale: Locale): boolean {
  return !effectiveValue(item, locale);
}

export function AdminTranslations() {
  const [locales, setLocales] = useState<Locale[]>(['pt', 'en']);
  const [items, setItems] = useState<TranslationItem[]>([]);
  const [query, setQuery] = useState('');
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [missingFirst, setMissingFirst] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [editing, setEditing] = useState<EditingCell | null>(null);
  const [draft, setDraft] = useState('');
  const [savingCell, setSavingCell] = useState<string | null>(null);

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

  const missingByLocale = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const locale of locales) {
      counts[locale] = items.filter((item) => missingIn(item, locale)).length;
    }
    return counts;
  }, [items, locales]);

  const incompleteKeys = useMemo(
    () => items.filter((item) => locales.some((locale) => missingIn(item, locale))).length,
    [items, locales]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      const matchesQuery =
        !q ||
        item.key.toLowerCase().includes(q) ||
        locales.some((locale) => effectiveValue(item, locale).toLowerCase().includes(q));
      if (!matchesQuery) return false;
      if (onlyMissing && !locales.some((locale) => missingIn(item, locale))) return false;
      return true;
    });
    if (missingFirst) {
      return [...list].sort((a, b) => {
        const aMissing = locales.filter((locale) => missingIn(a, locale)).length;
        const bMissing = locales.filter((locale) => missingIn(b, locale)).length;
        if (aMissing !== bMissing) return bMissing - aMissing;
        return a.key.localeCompare(b.key);
      });
    }
    return [...list].sort((a, b) => a.key.localeCompare(b.key));
  }, [items, locales, query, onlyMissing, missingFirst]);

  const visible = filtered.slice(0, limit);

  const startEdit = (item: TranslationItem, locale: Locale) => {
    setNotice(null);
    setError(null);
    setEditing({ key: item.key, locale });
    setDraft(effectiveValue(item, locale));
  };

  const save = async (item: TranslationItem, locale: Locale) => {
    if (!draft.trim()) {
      setError('O texto não pode ficar vazio.');
      return;
    }
    const cellId = `${item.key}:${locale}`;
    setSavingCell(cellId);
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
      setEditing(null);
      setNotice(`Tradução guardada: ${locale.toUpperCase()} · ${item.key}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar.');
    } finally {
      setSavingCell(null);
    }
  };

  const reset = async (item: TranslationItem, locale: Locale) => {
    if (
      !window.confirm(
        `Repor o texto original de "${item.key}" (${locale.toUpperCase()})?`
      )
    ) {
      return;
    }
    const cellId = `${item.key}:${locale}`;
    setSavingCell(cellId);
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
      if (editing?.key === item.key && editing.locale === locale) setEditing(null);
      setNotice(`"${item.key}" (${locale.toUpperCase()}) voltou ao texto original.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível repor.');
    } finally {
      setSavingCell(null);
    }
  };

  const tableMinWidth = 220 + locales.length * 260;

  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-md">Traduções da interface</h2>
        <p className="font-body text-body-sm text-muted">
          {items.length} chaves nos dicionários base. Cada idioma tem a sua coluna; as
          alterações ficam na base de dados e aplicam-se sem deploy. As células{' '}
          <span className="text-amber-600 font-medium">sem tradução</span> aparecem
          destacadas e os termos em falta ficam no topo.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {locales.map((locale) => (
            <span
              key={locale}
              className={`rounded-full px-2.5 py-1 font-label text-[11px] ${
                missingByLocale[locale] > 0
                  ? 'bg-amber-500/15 text-amber-700'
                  : 'pill-track text-muted'
              }`}
            >
              {localeLabels[locale] ?? locale} ({locale})
              {missingByLocale[locale] > 0
                ? ` · ${missingByLocale[locale]} em falta`
                : ' · completo'}
            </span>
          ))}
        </div>
        <span className="font-label text-[11px] text-muted ml-auto">
          {incompleteKeys > 0
            ? `${incompleteKeys} chave${incompleteKeys === 1 ? '' : 's'} incompleta${
                incompleteKeys === 1 ? '' : 's'
              } · `
            : ''}
          {filtered.length} resultado{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex flex-1 min-w-[200px] items-center gap-2 rounded-full pill-track px-3 py-2">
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
        <button
          type="button"
          onClick={() => {
            setOnlyMissing((prev) => !prev);
            setLimit(PAGE_SIZE);
          }}
          className={`rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1.5 ${
            onlyMissing ? 'btn-accent' : 'pill-track text-muted'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          {onlyMissing
            ? 'A mostrar só incompletos'
            : `Só incompletos${incompleteKeys > 0 ? ` (${incompleteKeys})` : ''}`}
        </button>
        <button
          type="button"
          onClick={() => setMissingFirst((prev) => !prev)}
          className={`rounded-full px-3 py-1.5 font-label text-[11px] ${
            missingFirst ? 'btn-accent' : 'pill-track text-muted'
          }`}
          title="Alternar ordenação"
        >
          {missingFirst ? 'Em falta primeiro' : 'Ordem A–Z'}
        </button>
      </div>

      {error && <p className="font-body text-body-sm text-accent">{error}</p>}
      {notice && (
        <p className="font-body text-body-sm text-[color:var(--success,var(--accent))]">
          {notice}
        </p>
      )}

      {loading ? (
        <p className="font-body text-body-sm text-muted py-6">A carregar traduções…</p>
      ) : visible.length === 0 ? (
        <p className="font-body text-body-sm text-muted py-6">
          Nenhuma tradução corresponde aos filtros.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[color:var(--border-subtle)]">
          <table className="w-full border-collapse text-left" style={{ minWidth: tableMinWidth }}>
            <thead>
              <tr className="border-b border-[color:var(--border-subtle)]">
                <th className="p-2.5 font-label text-[11px] text-muted align-bottom sticky left-0 z-10 bg-[color:var(--surface-card,var(--background))]">
                  Chave
                </th>
                {locales.map((locale) => (
                  <th
                    key={locale}
                    className="p-2.5 font-label text-[11px] align-bottom min-w-[240px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>{localeLabels[locale] ?? locale}</span>
                      <span className="text-[10px] font-mono text-muted">{locale}</span>
                    </div>
                    <div
                      className={`font-body text-[11px] font-normal mt-0.5 ${
                        missingByLocale[locale] > 0 ? 'text-amber-600' : 'text-muted'
                      }`}
                    >
                      {missingByLocale[locale] > 0
                        ? `${missingByLocale[locale]} em falta`
                        : 'Completo'}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => {
                const rowMissing = locales.filter((locale) => missingIn(item, locale));
                return (
                  <tr
                    key={item.key}
                    className={`border-b border-[color:var(--border-subtle)] last:border-b-0 align-top ${
                      rowMissing.length > 0 ? 'bg-amber-500/[0.045]' : ''
                    }`}
                  >
                    <td className="p-2.5 align-top sticky left-0 z-10 bg-[color:var(--surface-card,var(--background))]">
                      <div className="flex flex-col gap-1 min-w-[150px]">
                        <code className="font-mono text-[11px] text-accent break-all">
                          {item.key}
                        </code>
                        {rowMissing.length > 0 && (
                          <span className="inline-flex w-fit items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 font-label text-[10px] text-amber-700">
                            <AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />
                            {rowMissing.length} em falta
                          </span>
                        )}
                      </div>
                    </td>
                    {locales.map((locale) => {
                      const baseText = item.base[locale] ?? '';
                      const override = item.overrides[locale]?.value ?? '';
                      const value = override || baseText;
                      const missing = !value;
                      const isEditing =
                        editing?.key === item.key && editing.locale === locale;
                      const cellId = `${item.key}:${locale}`;
                      const isSaving = savingCell === cellId;
                      return (
                        <td
                          key={locale}
                          className={`p-2 align-top ${missing ? 'bg-amber-500/10' : ''}`}
                        >
                          {isEditing ? (
                            <div className="flex flex-col gap-1.5">
                              <textarea
                                autoFocus
                                rows={Math.min(
                                  6,
                                  Math.max(2, Math.ceil((draft || ' ').length / 42))
                                )}
                                value={draft}
                                onChange={(event) => setDraft(event.target.value)}
                                placeholder="Escrever tradução…"
                                className="w-full p-2 rounded-md bg-transparent border border-border-subtle font-body text-body-sm"
                              />
                              <div className="flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void save(item, locale)}
                                  disabled={isSaving}
                                  className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1 disabled:opacity-60"
                                >
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  {isSaving ? 'A guardar…' : 'Guardar'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditing(null)}
                                  disabled={isSaving}
                                  className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-1">
                              <div className="flex items-start justify-between gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEdit(item, locale)}
                                  className="flex-1 text-left font-body text-body-sm break-words whitespace-pre-wrap hover:opacity-75"
                                  title="Editar tradução"
                                >
                                  {missing ? (
                                    <span className="italic text-amber-700">
                                      Sem tradução
                                    </span>
                                  ) : (
                                    value
                                  )}
                                </button>
                                <div className="flex items-center gap-1 shrink-0">
                                  {override && (
                                    <span className="rounded-full pill-track px-1.5 py-0.5 font-label text-[9px] text-accent">
                                      Alterada
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => startEdit(item, locale)}
                                    aria-label={`Editar ${item.key} (${locale})`}
                                    title="Editar"
                                    className="pill-track rounded-full p-1"
                                  >
                                    <Pencil className="w-3 h-3" aria-hidden="true" />
                                  </button>
                                  {override && (
                                    <button
                                      type="button"
                                      onClick={() => void reset(item, locale)}
                                      disabled={isSaving}
                                      aria-label={`Repor original ${item.key} (${locale})`}
                                      title="Repor original"
                                      className="pill-track rounded-full p-1 disabled:opacity-50"
                                    >
                                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              {override && baseText && override !== baseText && (
                                <p className="font-body text-[11px] text-muted break-words">
                                  Original: {baseText}
                                </p>
                              )}
                              {missing && (
                                <span className="font-body text-[10px] text-amber-700">
                                  Clique para adicionar este texto.
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
