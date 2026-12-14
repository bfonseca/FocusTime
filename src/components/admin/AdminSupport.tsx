'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';

interface Ticket {
  id: string;
  key: string;
  createdAt: string;
  active: boolean;
  data: { email: string; subject: string; message: string; status: string };
}

const STATUS_LABELS: Record<string, string> = {
  new: 'Novo',
  open: 'Em curso',
  closed: 'Fechado',
};

export default function AdminSupport({ adminEmail }: { adminEmail: string }) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [counts, setCounts] = useState({ all: 0, new: 0, open: 0, closed: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ status, q, page: String(page), pageSize: String(pageSize) });
      const res = await fetch(`/api/admin/support?${params.toString()}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar os tickets.');
        return;
      }
      setTickets(body.tickets ?? []);
      setCounts(body.counts ?? { all: 0, new: 0, open: 0, closed: 0 });
      setTotal(body.total ?? 0);
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, [status, q, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const setTicketStatus = async (ticket: Ticket, nextStatus: 'new' | 'open' | 'closed') => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/support/${ticket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível atualizar o estado.');
        return;
      }
      setTickets((prev) => prev.map((item) => (item.id === ticket.id ? body : item)));
      if (selected?.id === ticket.id) setSelected(body);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async () => {
    if (!selected || reply.trim().length < 2) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/support/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selected.id, reply: reply.trim() }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível enviar a resposta.');
        return;
      }
      setNotice(body?.emailed ? 'Resposta guardada e enviada por email.' : 'Resposta guardada (email não enviado).');
      setReply('');
      setSelected(null);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const pages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Suporte</h1>
          <p className="font-body text-body-sm text-muted">Sessão de {adminEmail} · tickets de suporte</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60">
          {loading ? 'A atualizar…' : 'Atualizar'}
        </button>
      </header>
      <AdminNav current="/admin/support" />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        {(['all', 'new', 'open', 'closed'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setStatus(key);
              setPage(1);
            }}
            className={`surface-card rounded-lg p-3 text-left ${status === key ? 'border border-[color:var(--accent)]' : ''}`}
          >
            <p className="font-label text-[10px] uppercase text-muted">{key === 'all' ? 'Total' : STATUS_LABELS[key]}</p>
            <p className="font-headline text-headline-md">{counts[key]}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-2 mb-4">
        <label className="flex flex-col gap-1">
          <span className="font-label text-[10px] text-muted">Pesquisar</span>
          <input
            value={q}
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
            placeholder="email, assunto ou mensagem…"
            className="pill-track rounded-md px-3 py-2 font-body text-body-sm"
          />
        </label>
        <div className="flex items-center gap-2 pb-1">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="pill-track rounded-full px-3 py-1.5 font-label text-[10px] disabled:opacity-40">
            Anterior
          </button>
          <span className="font-label text-[10px] text-muted">
            {page} / {pages}
          </span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((p) => p + 1)} className="pill-track rounded-full px-3 py-1.5 font-label text-[10px] disabled:opacity-40">
            Próxima
          </button>
        </div>
      </div>

      {error && <p className="font-body text-body-sm text-[color:var(--accent)] mb-3">{error}</p>}
      {notice && <p className="font-body text-body-sm text-accent mb-3">{notice}</p>}

      {loading ? (
        <p className="font-body text-body-sm text-muted">A carregar…</p>
      ) : tickets.length === 0 ? (
        <p className="font-body text-body-sm text-muted">Sem tickets.</p>
      ) : (
        <div className="surface-card rounded-lg overflow-x-auto">
          <table className="w-full text-left font-body text-body-sm">
            <thead className="font-label text-[10px] text-muted">
              <tr>
                <th className="p-3">Data</th>
                <th className="p-3">Email</th>
                <th className="p-3">Assunto</th>
                <th className="p-3">Estado</th>
                <th className="p-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => (
                <tr
                  key={ticket.id}
                  className="border-t border-[color:var(--border-subtle)] cursor-pointer hover:bg-[color:var(--bg-card-subtle)]"
                  onClick={() => {
                    setSelected(ticket);
                    setReply('');
                    setNotice(null);
                    setError(null);
                  }}
                >
                  <td className="p-3 text-muted">{new Date(ticket.createdAt).toLocaleString('pt-PT')}</td>
                  <td className="p-3">{ticket.data.email}</td>
                  <td className="p-3">{ticket.data.subject}</td>
                  <td className="p-3">{STATUS_LABELS[ticket.data.status] ?? ticket.data.status}</td>
                  <td className="p-3" onClick={(event) => event.stopPropagation()}>
                    <div className="flex flex-wrap gap-1.5">
                      {(['new', 'open', 'closed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          disabled={busy}
                          onClick={() => void setTicketStatus(ticket, st)}
                          className="pill-track rounded-full px-2.5 py-1 font-label text-[10px] disabled:opacity-50"
                        >
                          {STATUS_LABELS[st]}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          <button type="button" aria-label="Fechar" onClick={() => setSelected(null)} className="absolute inset-0 bg-black/50" />
          <div className="surface-card rounded-lg p-4 w-full max-w-lg relative z-10 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md">{selected.data.subject}</h2>
                <p className="font-body text-body-sm text-muted">
                  {selected.data.email} · {new Date(selected.createdAt).toLocaleString('pt-PT')}
                </p>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="pill-track rounded-full px-3 py-1.5 font-label text-[10px]">
                Fechar
              </button>
            </div>
            <p className="font-body text-body-sm whitespace-pre-wrap">{selected.data.message}</p>
            <div className="flex gap-2">
              {(['new', 'open', 'closed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={busy}
                  onClick={() => void setTicketStatus(selected, st)}
                  className={`rounded-full px-3 py-1.5 font-label text-[10px] ${selected.data.status === st ? 'btn-accent' : 'pill-track'}`}
                >
                  {STATUS_LABELS[st]}
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-muted">Resposta</span>
              <textarea
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                rows={4}
                className="pill-track rounded-md px-3 py-2 font-body text-body-sm"
              />
            </label>
            {error && <p className="font-body text-body-sm text-[color:var(--accent)]">{error}</p>}
            <button
              type="button"
              disabled={busy || reply.trim().length < 2}
              onClick={() => void sendReply()}
              className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-50"
            >
              {busy ? 'A enviar…' : 'Responder e fechar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
