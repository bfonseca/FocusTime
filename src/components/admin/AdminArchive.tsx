'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';

interface ArchiveItem {
  id: string;
  originalUserId: string;
  email: string;
  deletedAt: string;
  purgeAfter: string;
  restoredAt: string | null;
  sizeBytes: number;
}

export function AdminArchive({ adminEmail }: { adminEmail: string }) {
  const [items, setItems] = useState<ArchiveItem[]>([]);
  const [total, setTotal] = useState(0);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [includeRestored, setIncludeRestored] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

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
    const label = action === 'purge' ? 'eliminar definitivamente' : 'restaurar';
    if (!window.confirm(`Tens a certeza que queres ${label} a conta ${item.email}?`)) return;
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
    }
  };

  const fmt = (value: string | null) =>
    value ? new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—';

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Arquivo de contas</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · contas eliminadas guardadas 12 meses (apenas metadados visíveis aqui)
          </p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60">
          {loading ? 'A atualizar…' : 'Atualizar'}
        </button>
      </header>
      <AdminNav current="/admin/archive" />

      {!configured && (
        <p className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">
          O arquivo de contas não está configurado neste ambiente.
        </p>
      )}

      <div className="flex flex-wrap items-end gap-2 mb-4">
        <label className="flex flex-col gap-1">
          <span className="font-label text-[10px] text-muted">Email</span>
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="procurar…"
            className="pill-track rounded-md px-3 py-2 font-body text-body-sm"
          />
        </label>
        <label className="flex items-center gap-2 font-label text-[11px] text-muted pb-2">
          <input type="checkbox" checked={includeRestored} onChange={(event) => setIncludeRestored(event.target.checked)} />
          Mostrar restauradas
        </label>
        <span className="font-label text-[10px] text-muted pb-2">{total} registo(s)</span>
      </div>

      {error && <p className="font-body text-body-sm text-[color:var(--accent)] mb-3">{error}</p>}
      {status && <p className="font-body text-body-sm text-accent mb-3">{status}</p>}

      {loading ? (
        <p className="font-body text-body-sm text-muted">A carregar…</p>
      ) : items.length === 0 ? (
        <p className="font-body text-body-sm text-muted">Sem contas arquivadas.</p>
      ) : (
        <div className="surface-card rounded-lg overflow-x-auto">
          <table className="w-full text-left font-body text-body-sm">
            <thead className="font-label text-[10px] text-muted">
              <tr>
                <th className="p-3">Email</th>
                <th className="p-3">Eliminada</th>
                <th className="p-3">Expira</th>
                <th className="p-3">Tamanho</th>
                <th className="p-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-[color:var(--border-subtle)]">
                  <td className="p-3 font-label text-[11px]">
                    {item.email}
                    {item.restoredAt && (
                      <span className="ml-2 text-muted">restaurada {fmt(item.restoredAt)}</span>
                    )}
                  </td>
                  <td className="p-3 text-muted">{fmt(item.deletedAt)}</td>
                  <td className="p-3 text-muted">{fmt(item.purgeAfter)}</td>
                  <td className="p-3 text-muted">{(item.sizeBytes / 1024).toFixed(1)} KB</td>
                  <td className="p-3">
                    {!item.restoredAt && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy === item.id}
                          onClick={() => void act(item, 'restore')}
                          className="btn-accent rounded-full px-3 py-1.5 font-label text-[10px] disabled:opacity-60"
                        >
                          Restaurar
                        </button>
                        <button
                          type="button"
                          disabled={busy === item.id}
                          onClick={() => void act(item, 'purge')}
                          className="pill-track rounded-full px-3 py-1.5 font-label text-[10px] disabled:opacity-60"
                        >
                          Eliminar agora
                        </button>
                      </div>
                    )}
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
