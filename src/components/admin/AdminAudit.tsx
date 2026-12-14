'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';

interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata: unknown;
  createdAt: string;
  actor: { email: string; name: string | null } | null;
}

export default function AdminAudit({ adminEmail }: { adminEmail: string }) {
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

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Auditoria</h1>
          <p className="font-body text-body-sm text-muted">Sessão de {adminEmail} · registos de ações</p>
        </div>
        <div className="flex items-center gap-2">
          <a href={`/api/admin/audit?${csvParams.toString()}`} className="pill-track rounded-full px-3 py-2 font-label text-[11px]">
            Exportar CSV
          </a>
          <button type="button" onClick={() => void load()} disabled={loading} className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60">
            {loading ? 'A atualizar…' : 'Atualizar'}
          </button>
        </div>
      </header>
      <AdminNav current="/admin/audit" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 mb-4">
        <input value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} placeholder="Ação" className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
        <input value={actor} onChange={(e) => { setActor(e.target.value); setPage(1); }} placeholder="Ator (email/nome)" className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
        <input value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} placeholder="Entidade" className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
        <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
        <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
      </div>

      <div className="flex items-center gap-2 mb-3">
        <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="pill-track rounded-full px-3 py-1.5 font-label text-[10px] disabled:opacity-40">
          Anterior
        </button>
        <span className="font-label text-[10px] text-muted">
          {page} / {pages} · {total} registo(s)
        </span>
        <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="pill-track rounded-full px-3 py-1.5 font-label text-[10px] disabled:opacity-40">
          Próxima
        </button>
      </div>

      {error && <p className="font-body text-body-sm text-[color:var(--accent)] mb-3">{error}</p>}
      {loading ? (
        <p className="font-body text-body-sm text-muted">A carregar…</p>
      ) : logs.length === 0 ? (
        <p className="font-body text-body-sm text-muted">Sem registos.</p>
      ) : (
        <div className="surface-card rounded-lg overflow-x-auto">
          <table className="w-full text-left font-body text-body-sm">
            <thead className="font-label text-[10px] text-muted">
              <tr>
                <th className="p-3">Data</th>
                <th className="p-3">Ator</th>
                <th className="p-3">Ação</th>
                <th className="p-3">Entidade</th>
                <th className="p-3">Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-t border-[color:var(--border-subtle)] align-top">
                  <td className="p-3 text-muted whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString('pt-PT')}
                  </td>
                  <td className="p-3">{log.actor?.email ?? '—'}</td>
                  <td className="p-3 font-label text-[11px]">{log.action}</td>
                  <td className="p-3 text-muted">
                    {log.entityType}
                    <br />
                    <span className="font-label text-[10px]">{log.entityId.slice(0, 18)}</span>
                  </td>
                  <td className="p-3">
                    <code className="font-label text-[10px] text-muted break-all">
                      {log.metadata ? JSON.stringify(log.metadata).slice(0, 240) : '—'}
                    </code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
