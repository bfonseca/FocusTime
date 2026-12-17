'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AdminPageHeader,
  AdminToolbar,
  AdminTable,
  StatusBadge,
  ConfirmDialog,
  EmptyState,
  Notice,
  useAdmin,
} from '@/components/admin/ui';

interface ArchiveItem {
  id: string;
  originalUserId: string;
  email: string;
  deletedAt: string;
  purgeAfter: string;
  restoredAt: string | null;
  sizeBytes: number;
}

export function AdminArchive() {
  const { adminEmail } = useAdmin();
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [total, setTotal] = useState(0);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [includeRestored, setIncludeRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ item: ArchiveItem; action: 'restore' | 'purge' } | null>(
    null
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (includeRestored) params.set('restored', '1');
      const res = await fetch(`/api/admin/archive?${params.toString()}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar o arquivo.');
        return;
      }
      setConfigured(Boolean(body.configured));
      setItems(body.archives ?? []);
      setTotal(Number(body.total ?? 0));
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, [q, includeRestored]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (item: ArchiveItem, action: 'restore' | 'purge') => {
    setBusy(item.id);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(`/api/admin/archive/${item.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível concluir a ação.');
        return;
      }
      setStatus(action === 'purge' ? 'Conta eliminada definitivamente.' : 'Conta restaurada.');
      await load();
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setBusy(null);
      setConfirm(null);
    }
  };

  const fmt = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short' }).format(
          new Date(value)
        )
      : '—';

  const confirmLabel =
    confirm?.action === 'purge' ? 'eliminar definitivamente' : 'restaurar';

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={[
          { label: 'Sistema', href: '/admin/overview' },
          { label: 'Arquivo', href: '/admin/archive' },
        ]}
        title="Arquivo de contas"
        description={`Sessão de ${adminEmail} · contas eliminadas guardadas 12 meses (apenas metadados visíveis aqui)`}
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="admin-btn"
          >
            {loading ? 'A atualizar…' : 'Atualizar'}
          </button>
        }
      />

      {!configured && (
        <Notice tone="info" className="mb-3">
          O arquivo de contas não está configurado neste ambiente.
        </Notice>
      )}
      {error && (
        <Notice tone="error" className="mb-3" onDismiss={() => setError(null)}>
          {error}
        </Notice>
      )}
      {status && (
        <Notice tone="success" className="mb-3" onDismiss={() => setStatus(null)}>
          {status}
        </Notice>
      )}

      <AdminToolbar
        search={
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Procurar por email…"
            aria-label="Procurar por email"
            className="admin-input"
          />
        }
        filters={
          <label className="flex items-center gap-2 min-h-[44px] font-label text-[11px] text-muted">
            <input
              type="checkbox"
              checked={includeRestored}
              onChange={(event) => setIncludeRestored(event.target.checked)}
              className="w-4 h-4 accent-[color:var(--accent)]"
            />
            Mostrar restauradas
          </label>
        }
        meta={
          <span className="font-body text-body-sm text-muted">{total} registo(s)</span>
        }
      />

      <AdminTable
        rows={items}
        columns={[
          {
            key: 'email',
            header: 'Email',
            cardLabel: 'Email',
            render: (item) => (
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-[11px] break-all">{item.email}</span>
                {item.restoredAt && (
                  <StatusBadge tone="info">restaurada {fmt(item.restoredAt)}</StatusBadge>
                )}
              </div>
            ),
          },
          {
            key: 'deletedAt',
            header: 'Eliminada',
            cardLabel: 'Eliminada',
            render: (item) => (
              <span className="font-body text-body-sm text-muted">{fmt(item.deletedAt)}</span>
            ),
          },
          {
            key: 'purgeAfter',
            header: 'Expira',
            cardLabel: 'Expira',
            render: (item) => (
              <span className="font-body text-body-sm text-muted">{fmt(item.purgeAfter)}</span>
            ),
          },
          {
            key: 'size',
            header: 'Tamanho',
            cardLabel: 'Tamanho',
            render: (item) => (
              <span className="font-body text-body-sm text-muted">
                {(item.sizeBytes / 1024).toFixed(1)} KB
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Ações',
            cardLabel: 'Ações',
            render: (item) =>
              item.restoredAt ? (
                <span className="font-body text-body-sm text-muted">—</span>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy === item.id}
                    onClick={() => setConfirm({ item, action: 'restore' })}
                    className="admin-btn admin-btn--primary admin-btn--sm"
                  >
                    Restaurar
                  </button>
                  <button
                    type="button"
                    disabled={busy === item.id}
                    onClick={() => setConfirm({ item, action: 'purge' })}
                    className="admin-btn admin-btn--danger admin-btn--sm"
                  >
                    Eliminar agora
                  </button>
                </div>
              ),
          },
        ]}
        rowKey={(item) => item.id}
        loading={loading}
        loadingLabel="A carregar arquivo…"
        empty={
          <EmptyState
            title="Sem contas arquivadas"
            description="Não existem contas eliminadas guardadas com os filtros atuais."
          />
        }
        cardBreakpoint="md"
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.action === 'purge' ? 'Eliminar definitivamente' : 'Restaurar conta'}
        description={
          confirm
            ? `Tens a certeza que queres ${confirmLabel} a conta ${confirm.item.email}?`
            : ''
        }
        confirmLabel={confirm?.action === 'purge' ? 'Eliminar' : 'Restaurar'}
        tone={confirm?.action === 'purge' ? 'danger' : 'primary'}
        loading={Boolean(confirm && busy === confirm.item.id)}
        onConfirm={() => {
          if (confirm) void act(confirm.item, confirm.action);
        }}
        onCancel={() => {
          if (!busy) setConfirm(null);
        }}
      />
    </div>
  );
}
