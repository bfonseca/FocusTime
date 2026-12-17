'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AdminPageHeader,
  AdminToolbar,
  AdminTable,
  EmptyState,
  Notice,
  useAdmin,
} from '@/components/admin/ui';

interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: unknown;
  createdAt: string;
  actor: { email: string; name: string | null } | null;
}

export default function AdminAudit() {
  const { adminEmail } = useAdmin();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [entityType, setEntityType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pageSize = 50;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (action.trim()) params.set('action', action.trim());
      if (actor.trim()) params.set('actor', actor.trim());
      if (entityType.trim()) params.set('entityType', entityType.trim());
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await fetch(`/api/admin/audit?${params.toString()}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar a auditoria.');
        return;
      }
      setLogs(body.logs ?? []);
      setTotal(body.total ?? 0);
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, [action, actor, entityType, from, to, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const csvParams = new URLSearchParams({ format: 'csv' });
  if (action.trim()) csvParams.set('action', action.trim());
  if (actor.trim()) csvParams.set('actor', actor.trim());
  if (entityType.trim()) csvParams.set('entityType', entityType.trim());
  if (from) csvParams.set('from', from);
  if (to) csvParams.set('to', to);

  const pages = Math.max(1, Math.ceil(total / pageSize));

  const handleSearchChange = (field: string, value: string) => {
    switch (field) {
      case 'action':
        setAction(value);
        break;
      case 'actor':
        setActor(value);
        break;
      case 'entityType':
        setEntityType(value);
        break;
      case 'from':
        setFrom(value);
        break;
      case 'to':
        setTo(value);
        break;
    }
    setPage(1);
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={[{ label: 'Sistema', href: '/admin/overview' }, { label: 'Auditoria', href: '/admin/audit' }]}
        title="Auditoria"
        description={`Sessão de ${adminEmail} · registos de ações`}
        actions={
          <>
            <a href={`/api/admin/audit?${csvParams.toString()}`} className="admin-btn">
              Exportar CSV
            </a>
            <button type="button" onClick={() => void load()} disabled={loading} className="admin-btn">
              {loading ? 'A atualizar…' : 'Atualizar'}
            </button>
          </>
        }
      />

      <AdminToolbar
        filters={
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              value={action}
              onChange={(e) => handleSearchChange('action', e.target.value)}
              placeholder="Ação"
              className="admin-input"
            />
            <input
              value={actor}
              onChange={(e) => handleSearchChange('actor', e.target.value)}
              placeholder="Ator (email/nome)"
              className="admin-input"
            />
            <input
              value={entityType}
              onChange={(e) => handleSearchChange('entityType', e.target.value)}
              placeholder="Entidade"
              className="admin-input"
            />
            <input
              type="date"
              value={from}
              onChange={(e) => handleSearchChange('from', e.target.value)}
              className="admin-input"
            />
            <input
              type="date"
              value={to}
              onChange={(e) => handleSearchChange('to', e.target.value)}
              className="admin-input"
            />
          </div>
        }
        meta={
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="admin-btn admin-btn--sm"
            >
              Anterior
            </button>
            <span className="font-label text-[10px] text-muted">
              {page} / {pages} · {total} registo(s)
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="admin-btn admin-btn--sm"
            >
              Próxima
            </button>
          </div>
        }
      />

      {error && <Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice>}

      <AdminTable
        rows={logs}
        columns={[
          {
            key: 'createdAt',
            header: 'Data',
            render: (row) => (
              <span className="font-body text-body-sm text-muted whitespace-nowrap">
                {new Date(row.createdAt).toLocaleString('pt-PT')}
              </span>
            ),
            cardLabel: 'Data',
          },
          {
            key: 'actor',
            header: 'Ator',
            render: (row) => <span className="font-body text-body-sm">{row.actor?.email ?? '—'}</span>,
            cardLabel: 'Ator',
          },
          {
            key: 'action',
            header: 'Ação',
            render: (row) => <span className="font-label text-[11px]">{row.action}</span>,
            cardLabel: 'Ação',
          },
          {
            key: 'entityType',
            header: 'Entidade',
            render: (row) => (
              <span className="font-body text-body-sm text-muted">
                {row.entityType}
                <br />
                <span className="font-label text-[10px]">{row.entityId.slice(0, 18)}</span>
              </span>
            ),
            cardLabel: 'Entidade',
          },
          {
            key: 'metadata',
            header: 'Detalhes',
            render: (row) => (
              <code className="font-label text-[10px] text-muted break-all admin-code">
                {row.metadata ? JSON.stringify(row.metadata).slice(0, 240) : '—'}
              </code>
            ),
            cardLabel: 'Detalhes',
          },
        ]}
        rowKey={(row) => row.id}
        loading={loading}
        empty={
          <EmptyState
            title="Sem registos"
            description="Não foram encontrados registos de auditoria com os filtros atuais."
          />
        }
        pagination={
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="admin-btn admin-btn--sm"
            >
              Anterior
            </button>
            <span className="font-label text-[10px] text-muted">
              {page} / {pages} · {total} registo(s)
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="admin-btn admin-btn--sm"
            >
              Próxima
            </button>
          </div>
        }
        cardBreakpoint="md"
      />
    </div>
  );
}