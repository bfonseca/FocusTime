'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AdminField,
  AdminPageHeader,
  AdminTable,
  AdminToolbar,
  ConfirmDialog,
  EmptyState,
  Notice,
  StatusBadge,
  useAdmin,
} from '@/components/admin/ui';

interface Subscriber {
  id: string;
  email: string;
  name: string;
  notifications: {
    newsletter: boolean;
    productUpdates: boolean;
    campaigns: boolean;
    supportReplies: boolean;
  };
}

interface Campaign {
  id: string;
  key: string;
  active: boolean;
  subject: string;
  body: string;
  lastSentAt: string;
  createdAt: string;
}

interface CampaignItem {
  id: string;
  key: string;
  active: boolean;
  createdAt: string;
  data: Record<string, unknown> | null;
}

export default function AdminNewsletter() {
  const { adminEmail } = useAdmin();
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [counts, setCounts] = useState({
    total: 0,
    newsletter: 0,
    productUpdates: 0,
    campaigns: 0,
    supportReplies: 0,
  });
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editing, setEditing] = useState<Campaign | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ key: '', subject: '', body: '', active: true });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);
  const [sendTarget, setSendTarget] = useState<Campaign | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const closeEditor = () => {
    setEditing(null);
    setCreating(false);
    setError(null);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [newsletterRes, contentRes] = await Promise.all([
        fetch('/api/admin/newsletter', { cache: 'no-store' }),
        fetch('/api/admin/content?type=newsletter', { cache: 'no-store' }),
      ]);
      const body = await newsletterRes.json().catch(() => ({}));
      if (!newsletterRes.ok) {
        setError(body?.error ?? 'Não foi possível carregar a newsletter.');
        return;
      }
      setSubscribers(body.subscribers ?? []);
      setCounts(
        body.counts ?? { total: 0, newsletter: 0, productUpdates: 0, campaigns: 0, supportReplies: 0 }
      );
      if (contentRes.ok) {
        const contentBody = await contentRes.json().catch(() => ({}));
        const items = (contentBody.items ?? []) as CampaignItem[];
        setCampaigns(
          items
            .filter((item) => item.data)
            .map((item) => {
              const data = (item.data ?? {}) as Record<string, unknown>;
              return {
                id: item.id,
                key: item.key,
                active: item.active,
                subject: String(data.subject ?? ''),
                body: String(data.body ?? ''),
                lastSentAt: String(data.lastSentAt ?? ''),
                createdAt: item.createdAt,
              };
            })
        );
      } else {
        setCampaigns(
          (body.campaigns ?? []).map((campaign: {
            id: string;
            key: string;
            active: boolean;
            subject: string;
            createdAt: string;
          }) => ({
            ...campaign,
            body: '',
            lastSentAt: '',
          }))
        );
      }
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return subscribers;
    return subscribers.filter(
      (s) => s.email.toLowerCase().includes(term) || s.name.toLowerCase().includes(term)
    );
  }, [q, subscribers]);

  const startNew = () => {
    setEditing(null);
    setCreating(true);
    setForm({ key: '', subject: '', body: '', active: true });
    setNotice(null);
    setError(null);
  };

  const startEdit = (campaign: Campaign) => {
    setEditing(campaign);
    setCreating(false);
    setForm({
      key: campaign.key,
      subject: campaign.subject,
      body: campaign.body,
      active: campaign.active,
    });
    setNotice(null);
    setError(null);
  };

  const save = async () => {
    if (!form.key.trim()) {
      setError('O identificador é obrigatório.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        type: 'newsletter',
        key: form.key.trim(),
        locale: null,
        data: { subject: form.subject, body: form.body },
        active: form.active,
        sortOrder: 0,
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
        setError('Não foi possível guardar a campanha.');
        return;
      }
      setNotice('Campanha guardada.');
      setEditing(null);
      setCreating(false);
      await load();
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/content/${deleteTarget.id}`, { method: 'DELETE' });
      if (!res.ok) {
        setError('Não foi possível apagar a campanha.');
        return;
      }
      if (editing?.id === deleteTarget.id) closeEditor();
      setNotice('Campanha apagada.');
      await load();
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setBusyId(null);
      setDeleteTarget(null);
    }
  };

  const confirmSend = async () => {
    if (!sendTarget) return;
    setBusyId(sendTarget.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/newsletter/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: sendTarget.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'falhou');
      setNotice(
        `Enviados: ${data.sent}${data.skipped ? ` · sem SMTP: ${data.skipped}` : ''}${
          data.failed?.length ? ` · falhas: ${data.failed.length}` : ''
        }`
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falhou o envio');
    } finally {
      setBusyId(null);
      setSendTarget(null);
    }
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={[
          { label: 'Comunicação', href: '/admin/newsletter' },
          { label: 'Newsletter', href: '/admin/newsletter' },
        ]}
        title="Newsletter"
        description={`Sessão de ${adminEmail} · subscritores e campanhas`}
        actions={
          <>
            <a href="/api/admin/newsletter?format=csv" className="admin-btn">
              Exportar CSV
            </a>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="admin-btn"
            >
              {loading ? 'A atualizar…' : 'Atualizar'}
            </button>
          </>
        }
      />

      {error && (
        <Notice tone="error" className="mb-3" onDismiss={() => setError(null)}>
          {error}
        </Notice>
      )}
      {notice && (
        <Notice tone="success" className="mb-3" onDismiss={() => setNotice(null)}>
          {notice}
        </Notice>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
        {[
          ['total', 'Verificados'],
          ['newsletter', 'Newsletter'],
          ['productUpdates', 'Novidades'],
          ['campaigns', 'Campanhas'],
          ['supportReplies', 'Respostas suporte'],
        ].map(([key, label]) => (
          <div key={key} className="surface-card rounded-lg p-3 min-w-0">
            <p className="font-label text-[10px] uppercase text-muted">{label}</p>
            <p className="font-headline text-headline-md tabular-nums">
              {counts[key as keyof typeof counts]}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-4 items-start">
        <section className="min-w-0 flex flex-col gap-3">
          <AdminToolbar
            search={
              <input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="Pesquisar subscritor (email ou nome)…"
                aria-label="Pesquisar subscritor"
                className="admin-input"
              />
            }
            meta={
              <span className="font-body text-body-sm text-muted">
                {filtered.length} de {subscribers.length}
              </span>
            }
          />
          <AdminTable
            rows={filtered}
            columns={[
              {
                key: 'email',
                header: 'Email',
                cardLabel: 'Email',
                render: (s) => <span className="font-body text-body-sm break-all">{s.email}</span>,
              },
              {
                key: 'name',
                header: 'Nome',
                cardLabel: 'Nome',
                render: (s) => (
                  <span className="font-body text-body-sm text-muted">{s.name || '—'}</span>
                ),
              },
              {
                key: 'newsletter',
                header: 'News',
                cardLabel: 'Newsletter',
                render: (s) => (
                  <StatusBadge tone={s.notifications.newsletter ? 'ok' : 'neutral'} dot>
                    {s.notifications.newsletter ? 'Sim' : 'Não'}
                  </StatusBadge>
                ),
              },
              {
                key: 'productUpdates',
                header: 'Novid.',
                cardLabel: 'Novidades',
                render: (s) => (
                  <StatusBadge tone={s.notifications.productUpdates ? 'ok' : 'neutral'} dot>
                    {s.notifications.productUpdates ? 'Sim' : 'Não'}
                  </StatusBadge>
                ),
              },
              {
                key: 'campaigns',
                header: 'Camp.',
                cardLabel: 'Campanhas',
                render: (s) => (
                  <StatusBadge tone={s.notifications.campaigns ? 'ok' : 'neutral'} dot>
                    {s.notifications.campaigns ? 'Sim' : 'Não'}
                  </StatusBadge>
                ),
              },
              {
                key: 'supportReplies',
                header: 'Suporte',
                cardLabel: 'Respostas suporte',
                render: (s) => (
                  <StatusBadge tone={s.notifications.supportReplies ? 'ok' : 'neutral'} dot>
                    {s.notifications.supportReplies ? 'Sim' : 'Não'}
                  </StatusBadge>
                ),
              },
            ]}
            rowKey={(s) => s.id}
            loading={loading}
            loadingLabel="A carregar subscritores…"
            empty={
              <EmptyState
                title="Sem subscritores"
                description="Não existem subscritores com os filtros atuais."
              />
            }
            cardBreakpoint="md"
          />
        </section>

        <aside className="min-w-0 flex flex-col gap-3">
          <section className="surface-card rounded-lg p-3 flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md">Campanhas</h2>
                <p className="font-body text-body-sm text-muted">
                  Cria, edita e envia newsletters aos subscritores.
                </p>
              </div>
              <button
                type="button"
                onClick={startNew}
                className="admin-btn admin-btn--primary admin-btn--sm"
              >
                Nova campanha
              </button>
            </div>

            {campaigns.length === 0 ? (
              <p className="font-body text-body-sm text-muted">Sem campanhas.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {campaigns.map((campaign) => (
                  <li
                    key={campaign.id}
                    className="rounded-md p-2.5 border border-[color:var(--border-subtle)] flex flex-col gap-1.5 min-w-0"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-label text-[11px] break-words">
                        {campaign.subject || campaign.key}
                      </span>
                      <StatusBadge tone={campaign.active ? 'ok' : 'neutral'} dot>
                        {campaign.active ? 'Ativa' : 'Inativa'}
                      </StatusBadge>
                    </div>
                    <span className="font-label text-[10px] text-muted">
                      {new Date(campaign.createdAt).toLocaleDateString('pt-PT')}
                      {campaign.lastSentAt
                        ? ` · último envio ${new Date(campaign.lastSentAt).toLocaleString('pt-PT')}`
                        : ' · ainda não enviada'}
                    </span>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => startEdit(campaign)}
                        className="admin-btn admin-btn--sm"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setSendTarget(campaign)}
                        disabled={busyId === campaign.id}
                        className="admin-btn admin-btn--primary admin-btn--sm"
                      >
                        Enviar
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(campaign)}
                        disabled={busyId === campaign.id}
                        className="admin-btn admin-btn--danger admin-btn--sm"
                      >
                        Apagar
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {(editing || creating) && (
            <section className="surface-card rounded-lg p-3 flex flex-col gap-3">
              <h2 className="font-headline text-headline-md">
                {editing ? `Editar ${editing.key}` : 'Nova campanha'}
              </h2>
              <AdminField label="Identificador" htmlFor="newsletter-key">
                <input
                  id="newsletter-key"
                  value={form.key}
                  onChange={(event) => setForm((prev) => ({ ...prev, key: event.target.value }))}
                  placeholder="novidades-de-dezembro"
                  className="admin-input"
                />
              </AdminField>
              <AdminField label="Assunto" htmlFor="newsletter-subject">
                <input
                  id="newsletter-subject"
                  value={form.subject}
                  onChange={(event) => setForm((prev) => ({ ...prev, subject: event.target.value }))}
                  className="admin-input"
                />
              </AdminField>
              <AdminField
                label="Texto"
                htmlFor="newsletter-body"
                hint="Uma linha em branco separa parágrafos. O email leva sempre o link para cancelar."
              >
                <textarea
                  id="newsletter-body"
                  rows={5}
                  value={form.body}
                  onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
                  className="admin-textarea"
                />
              </AdminField>
              <div className="flex items-center gap-2 min-h-[44px]">
                <input
                  id="newsletter-active"
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, active: event.target.checked }))
                  }
                  className="w-4 h-4 accent-[color:var(--accent)]"
                />
                <label htmlFor="newsletter-active" className="font-label text-[11px] text-muted">
                  Ativa
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={closeEditor}
                  disabled={saving}
                  className="admin-btn admin-btn--sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={saving}
                  className="admin-btn admin-btn--primary admin-btn--sm"
                >
                  {saving ? 'A guardar…' : 'Guardar'}
                </button>
              </div>
            </section>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Apagar campanha"
        description={
          deleteTarget
            ? `Apagar a campanha “${deleteTarget.key}”? Esta ação não pode ser anulada.`
            : ''
        }
        confirmLabel="Apagar"
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!busyId) setDeleteTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(sendTarget)}
        title="Enviar newsletter"
        description={
          sendTarget
            ? `Enviar “${sendTarget.subject || sendTarget.key}” agora a todos os subscritores da newsletter?`
            : ''
        }
        confirmLabel="Enviar"
        tone="primary"
        loading={Boolean(sendTarget && busyId === sendTarget.id)}
        onConfirm={() => void confirmSend()}
        onCancel={() => {
          if (!busyId) setSendTarget(null);
        }}
      />
    </div>
  );
}
