'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AdminField } from '@/components/admin/ui/AdminField';
import { AdminFormSection } from '@/components/admin/ui/AdminFormSection';
import { AdminPageHeader } from '@/components/admin/ui/AdminPageHeader';
import { AdminToolbar } from '@/components/admin/ui/AdminToolbar';
import { ConfirmDialog } from '@/components/admin/ui/ConfirmDialog';
import { EmptyState } from '@/components/admin/ui/EmptyState';
import { Notice } from '@/components/admin/ui/Notice';
import { SaveBar } from '@/components/admin/ui/SaveBar';
import { StatusBadge } from '@/components/admin/ui/StatusBadge';
import { AdminTranslations } from '@/components/admin/AdminTranslations';
import { ContentField } from '@/components/admin/content/ContentField';
import {
  FIELD_GROUPS,
  SPAN_CLASS,
  THREE_COLUMN_TYPES,
  emptyData,
  findContentType,
  getFieldSpan,
  type ContentItem,
  type FieldSpec,
} from '@/components/admin/content/contentTypes';
import { ADMIN_CONTENT_TYPE_IDS, type AdminContentType } from '@/components/admin/adminNav';
import { Select } from '@/components/ui/Select';
import { locales } from '@/i18n/config';
import { RichEditor } from '@/components/admin/editor/RichEditor';

function normalizeContentType(value?: string): AdminContentType {
  return (ADMIN_CONTENT_TYPE_IDS as string[]).includes(value ?? '')
    ? (value as AdminContentType)
    : 'block';
}

export function AdminDashboard({
  initialType,
}: {
  initialType?: string;
}) {
  const [typeId, setTypeId] = useState<AdminContentType>(() => normalizeContentType(initialType));
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const spec = useMemo(() => findContentType(typeId), [typeId]);

  const [editing, setEditing] = useState<ContentItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ContentItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [form, setForm] = useState<{
    key: string;
    locale: string;
    active: boolean;
    sortOrder: number;
    data: Record<string, unknown>;
  }>({
    key: '',
    locale: 'pt',
    active: true,
    sortOrder: 0,
    data: {},
  });

  const closeEditor = useCallback(() => {
    setEditing(null);
    setCreating(false);
    setStatus(null);
    setError(null);
  }, []);

  const resetListState = useCallback(() => {
    setEditing(null);
    setCreating(false);
    setStatus(null);
    setError(null);
    setSelectedIds(new Set());
    setStatusFilter('all');
    setDeleteTarget(null);
  }, []);

  useEffect(() => {
    const next = normalizeContentType(initialType);
    if (next === typeId) return;
    setTypeId(next);
    resetListState();
  }, [initialType, typeId, resetListState]);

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
    setSaving(true);
    const payload = {
      type: spec.id,
      key: form.key.trim(),
      locale: spec.localeAware ? form.locale : null,
      data: form.data,
      active: form.active,
      sortOrder: Number(form.sortOrder) || 0,
    };

    try {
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
    } catch {
      setError('Não foi possível guardar.');
    } finally {
      setSaving(false);
    }
  }, [editing, form, load, spec]);

  const confirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/admin/content/${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) {
        setError('Não foi possível apagar.');
        return;
      }
      if (editing?.id === deleteTarget.id) closeEditor();
      await load();
    } catch {
      setError('Não foi possível apagar.');
    } finally {
      setDeleteBusy(false);
      setDeleteTarget(null);
    }
  }, [closeEditor, deleteTarget, editing, load]);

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
  const filteredVisible = visible.filter((item) => {
    if (statusFilter === 'active') return item.active;
    if (statusFilter === 'inactive') return !item.active;
    return true;
  });

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const bulkSetActive = async (active: boolean) => {
    const ids = Array.from(selectedIds).filter((id) => visible.some((item) => item.id === id));
    if (ids.length === 0) {
      setError('Seleciona pelo menos um item.');
      return;
    }
    setBulkBusy(true);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch('/api/admin/content/bulk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, active }),
      });
      if (!res.ok) {
        setError('Não foi possível atualizar os itens selecionados.');
        return;
      }
      setStatus(
        active
          ? `${ids.length} item(ns) ativado(s).`
          : `${ids.length} item(ns) desativado(s).`
      );
      setSelectedIds(new Set());
      await load();
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setBulkBusy(false);
    }
  };

  const scheduleValue =
    typeof form.data.publishAt === 'string' && form.data.publishAt
      ? (() => {
          const d = new Date(form.data.publishAt as string);
          if (Number.isNaN(d.getTime())) return '';
          const pad = (n: number) => String(n).padStart(2, '0');
          return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        })()
      : '';

  const isThreeColumn = THREE_COLUMN_TYPES.has(spec.id);
  const editorField = spec.fields.find((field) => field.type === 'richtext');
  const metaFields = spec.fields.filter((field) => field.name !== editorField?.name);
  const groups = FIELD_GROUPS[spec.id] ?? [];
  const groupedNames = new Set(groups.flatMap((group) => group.names));
  const leftoverFields = metaFields.filter((field) => !groupedNames.has(field.name));
  const editorOpen = Boolean(editing || creating);

  const updateField = (field: FieldSpec, value: unknown) => {
    setForm((prev) => ({
      ...prev,
      data: { ...prev.data, [field.name]: value },
    }));
  };

  const updatePublishAt = (value: string) => {
    setForm((prev) => {
      const data = { ...prev.data };
      if (value) {
        const date = new Date(value);
        data.publishAt = Number.isNaN(date.getTime()) ? value : date.toISOString();
      } else {
        delete data.publishAt;
      }
      return { ...prev, data };
    });
  };

  const header = (
    <AdminPageHeader
      breadcrumb={[
        { label: 'Backoffice', href: '/admin?type=page' },
        { label: spec.label },
      ]}
      title={spec.label}
      description={spec.description}
      actions={
        <button type="button" onClick={() => void seedDefaults()} className="admin-btn admin-btn--sm">
          Criar predefinições
        </button>
      }
    />
  );

  if (typeId === 'translation') {
    return (
      <div className="admin-page">
        {header}
        <AdminTranslations />
      </div>
    );
  }

  return (
    <div className="admin-page">
      {header}

      {(error || status) && (
        <div className="mb-3">
          {error ? (
            <Notice tone="error" onDismiss={() => setError(null)}>
              {error}
            </Notice>
          ) : (
            <Notice tone="success" onDismiss={() => setStatus(null)}>
              {status}
            </Notice>
          )}
        </div>
      )}

      <AdminToolbar
        meta={
          <span className="font-body text-body-sm text-muted">
            {visible.length} registo(s)
          </span>
        }
        filters={
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'active', 'inactive'] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatusFilter(value)}
                className={`admin-btn admin-btn--sm ${statusFilter === value ? 'admin-btn--primary' : ''}`}
              >
                {value === 'all' ? 'Todos' : value === 'active' ? 'Ativos' : 'Rascunhos'}
              </button>
            ))}
          </div>
        }
        actions={
          <button type="button" onClick={startNew} className="admin-btn admin-btn--primary admin-btn--sm">
            <Plus className="w-4 h-4" aria-hidden="true" />
            Novo
          </button>
        }
        bulkActions={
          selectedIds.size > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-body text-body-sm text-muted">
                {selectedIds.size} selecionado(s)
              </span>
              <button
                type="button"
                onClick={() => void bulkSetActive(true)}
                disabled={bulkBusy}
                className="admin-btn admin-btn--sm"
              >
                Ativar selecionados
              </button>
              <button
                type="button"
                onClick={() => void bulkSetActive(false)}
                disabled={bulkBusy}
                className="admin-btn admin-btn--sm"
              >
                Desativar selecionados
              </button>
            </div>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] gap-4 items-start">
        <section className="surface-card rounded-lg p-3 self-start min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="font-headline text-headline-sm">{spec.label}</h2>
          </div>

          {loading ? (
            <p className="font-body text-body-sm text-muted py-4">A carregar…</p>
          ) : filteredVisible.length === 0 ? (
            <p className="font-body text-body-sm text-muted py-4">
              Sem registos neste separador.
            </p>
          ) : (
            <ul className="admin-card-list">
              {filteredVisible.map((item) => {
                const scheduleRaw = (item.data as Record<string, unknown> | null)?.publishAt;
                const scheduled =
                  !item.active && typeof scheduleRaw === 'string' && scheduleRaw
                    ? new Date(scheduleRaw)
                    : null;
                const isScheduled = Boolean(scheduled && !Number.isNaN(scheduled.getTime()));
                const activeItem = editing?.id === item.id;
                return (
                  <li key={item.id} className="flex items-center gap-2 py-1">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(item.id)}
                      onChange={() => toggleSelected(item.id)}
                      aria-label={`Selecionar ${item.key}`}
                      className="w-4 h-4 accent-[color:var(--accent)] shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className={`flex-1 min-w-0 text-left rounded-md px-3 py-2 font-label text-[11px] flex items-center justify-between gap-2 border ${
                        activeItem
                          ? 'border-[color:var(--accent)] bg-[color:var(--bg-card-subtle)]'
                          : 'border-transparent hover:bg-[color:var(--bg-card-subtle)]'
                      }`}
                    >
                      <span className="truncate">
                        {item.key}
                        {item.locale ? ` · ${item.locale}` : ''}
                      </span>
                      <StatusBadge tone={isScheduled ? 'info' : item.active ? 'ok' : 'neutral'} dot>
                        {isScheduled && scheduled
                          ? `agendado ${scheduled.toLocaleDateString('pt-PT')}`
                          : item.active
                            ? 'ativo'
                            : 'inativo'}
                      </StatusBadge>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Apagar ${item.key}`}
                      className="admin-btn admin-btn--icon admin-btn--sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {!editorOpen ? (
          <EmptyState
            title={
              visible.length === 0
                ? 'Sem registos neste separador'
                : 'Escolhe um registo à esquerda'
            }
            description="Seleciona um item para editar, ou cria um novo com “Novo”."
            action={
              <button type="button" onClick={startNew} className="admin-btn admin-btn--primary admin-btn--sm">
                <Plus className="w-4 h-4" aria-hidden="true" />
                Novo
              </button>
            }
          />
        ) : (
          <form
            id="admin-content-form"
            className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start min-w-0"
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <div className="min-w-0 flex flex-col">
              <AdminFormSection
                title="Conteúdo"
                description={
                  isThreeColumn
                    ? 'Texto principal do registo.'
                    : 'Campos do registo.'
                }
                defaultOpen
                collapsibleOnMobile
              >
                {isThreeColumn ? (
                  <>
                    {editorField ? (
                      <RichEditor
                        value={String(form.data[editorField.name] ?? '')}
                        onChange={(html) => updateField(editorField, html)}
                      />
                    ) : (
                      <p className="font-body text-body-sm text-muted">
                        Este tipo não tem editor de texto.
                      </p>
                    )}
                  </>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                    {metaFields.map((field) => (
                      <ContentField
                        key={field.name}
                        field={field}
                        value={form.data[field.name]}
                        onChange={(value) => updateField(field, value)}
                        spanClass={SPAN_CLASS[getFieldSpan(field, spec.id)]}
                      />
                    ))}
                  </div>
                )}
              </AdminFormSection>
            </div>

            <aside className="min-w-0 flex flex-col">
              <AdminFormSection title="Publicação" defaultOpen collapsibleOnMobile>
                <AdminField label={spec.keyLabel} htmlFor="content-key">
                  <input
                    id="content-key"
                    value={form.key}
                    onChange={(event) => setForm((prev) => ({ ...prev, key: event.target.value }))}
                    placeholder={spec.keyPlaceholder}
                    className="admin-input"
                  />
                </AdminField>
                {spec.localeAware && (
                  <AdminField label="Idioma" htmlFor="content-locale">
                    <Select
                      id="content-locale"
                      value={form.locale}
                      onChange={(next) => setForm((prev) => ({ ...prev, locale: next }))}
                      options={locales.map((locale) => ({ value: locale, label: locale }))}
                    />
                  </AdminField>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-2 min-h-[44px]">
                    <input
                      id="content-active"
                      type="checkbox"
                      checked={form.active}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, active: event.target.checked }))
                      }
                      className="w-4 h-4 accent-[color:var(--accent)]"
                    />
                    <label htmlFor="content-active" className="font-label text-[11px] text-muted">
                      Ativo
                    </label>
                  </div>
                  <AdminField label="Ordem" htmlFor="content-sort-order">
                    <input
                      id="content-sort-order"
                      type="number"
                      value={form.sortOrder}
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, sortOrder: Number(event.target.value) }))
                      }
                      className="admin-input"
                    />
                  </AdminField>
                </div>
                {THREE_COLUMN_TYPES.has(spec.id) && (
                  <AdminField
                    label="Agendar publicação (opcional)"
                    htmlFor="content-publish-at"
                  >
                    <input
                      id="content-publish-at"
                      type="datetime-local"
                      value={scheduleValue}
                      onChange={(event) => updatePublishAt(event.target.value)}
                      className="admin-input"
                    />
                  </AdminField>
                )}
                {editing && spec.id === 'page' && (
                  <a
                    href={`/${editing.key}`}
                    target="_blank"
                    rel="noreferrer"
                    className="admin-btn admin-btn--sm self-start"
                  >
                    Ver página
                  </a>
                )}
                {editing && spec.id === 'blog' && (
                  <a
                    href={`/blog/${editing.key}`}
                    target="_blank"
                    rel="noreferrer"
                    className="admin-btn admin-btn--sm self-start"
                  >
                    Ver artigo
                  </a>
                )}
              </AdminFormSection>

              {groups.map((group) => {
                const groupFields = metaFields.filter((field) => group.names.includes(field.name));
                if (groupFields.length === 0) return null;
                return (
                  <AdminFormSection
                    key={group.title}
                    title={group.title}
                    defaultOpen={false}
                    collapsibleOnMobile
                  >
                    {groupFields.map((field) => (
                      <ContentField
                        key={field.name}
                        field={field}
                        value={form.data[field.name]}
                        onChange={(value) => updateField(field, value)}
                        richTextarea={isThreeColumn}
                      />
                    ))}
                  </AdminFormSection>
                );
              })}

              {isThreeColumn && leftoverFields.length > 0 && (
                <AdminFormSection title="Outros" defaultOpen={false} collapsibleOnMobile>
                  {leftoverFields.map((field) => (
                    <ContentField
                      key={field.name}
                      field={field}
                      value={form.data[field.name]}
                      onChange={(value) => updateField(field, value)}
                      richTextarea={isThreeColumn}
                    />
                  ))}
                </AdminFormSection>
              )}

              {editing && (
                <AdminFormSection title="Zona de perigo" defaultOpen={false} collapsibleOnMobile>
                  <p className="font-body text-body-sm text-muted">
                    Apagar este registo remove-o definitivamente do conteúdo.
                  </p>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(editing)}
                    className="admin-btn admin-btn--danger admin-btn--sm self-start"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Apagar registo
                  </button>
                </AdminFormSection>
              )}
            </aside>

            <div className="lg:col-span-2">
              <SaveBar
                formId="admin-content-form"
                saving={saving}
                onCancel={closeEditor}
                saveLabel={editing ? 'Guardar alterações' : 'Criar'}
                status={editorOpen ? (editing ? `A editar “${editing.key}”` : 'Novo registo') : undefined}
              />
            </div>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Apagar registo"
        description={
          deleteTarget
            ? `Apagar “${deleteTarget.key}”? Esta ação não pode ser anulada.`
            : ''
        }
        confirmLabel="Apagar"
        loading={deleteBusy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleteBusy) setDeleteTarget(null);
        }}
      />
    </div>
  );
}
