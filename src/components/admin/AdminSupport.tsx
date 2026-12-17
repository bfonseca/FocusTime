'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminPageHeader, AdminToolbar, AdminTable, StatusBadge, ConfirmDialog, EmptyState, Notice, AdminField, AdminFormSection } from '@/components/admin/ui';
import { type AdminBreadcrumbItem } from '@/components/admin/ui/AdminPageHeader';
import { useAdmin } from '@/components/admin/ui/AdminShell';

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

const STATUS_TONES: Record<string, 'ok' | 'warn' | 'danger' | 'info' | 'neutral'> = {
  new: 'info',
  open: 'warn',
  closed: 'ok',
};

export default function AdminSupport() {
  const { adminEmail } = useAdmin();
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

  const breadcrumb: AdminBreadcrumbItem[] = [
    { label: 'Administração', href: '/admin' },
    { label: 'Suporte' },
  ];

  const handleRefresh = () => {
    void load();
  };

  const statusFilters = (['all', 'new', 'open', 'closed'] as const).map((key) => ({
    value: key,
    label: key === 'all' ? 'Todos' : STATUS_LABELS[key],
    count: counts[key],
  }));

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={breadcrumb}
        title="Suporte"
        description={`Sessão de ${adminEmail} · tickets de suporte`}
        actions={
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="admin-btn admin-btn--sm"
          >
            {loading ? 'A atualizar…' : 'Atualizar'}
          </button>
        }
      />

      <AdminToolbar
        search={
          <AdminField
            label="Pesquisar"
            htmlFor="support-search"
            hint="email, assunto ou mensagem…"
          >
            <input
              id="support-search"
              type="search"
              value={q}
              onChange={(event) => {
                setQ(event.target.value);
                setPage(1);
              }}
              placeholder="email, assunto ou mensagem…"
              className="admin-input w-full sm:w-64"
            />
          </AdminField>
        }
        filters={
          <div className="flex flex-wrap items-center gap-2">
            {statusFilters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => {
                  setStatus(filter.value);
                  setPage(1);
                }}
                className={`admin-btn admin-btn--sm ${status === filter.value ? 'admin-btn--primary' : ''}`}
              >
                {filter.label} <span className="ml-1 font-metric text-metric-xs">{filter.count}</span>
              </button>
            ))}
          </div>
        }
        meta={
          <div className="flex items-center gap-2 font-label text-[10px] text-muted">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="admin-btn admin-btn--sm admin-btn--icon"
              aria-label="Página anterior"
            >
              ‹
            </button>
            <span>{page} / {pages}</span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="admin-btn admin-btn--sm admin-btn--icon"
              aria-label="Próxima página"
            >
              ›
            </button>
          </div>
        }
      />

      {error && <Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice>}
      {notice && <Notice tone="success" onDismiss={() => setNotice(null)}>{notice}</Notice>}

      {loading ? (
        <div className="surface-card rounded-lg p-8 text-center font-body text-body-sm text-muted">
          A carregar…
        </div>
      ) : tickets.length === 0 ? (
        <EmptyState
          title="Sem tickets"
          description={q || status !== 'all' ? 'Nenhum ticket corresponde aos filtros atuais.' : 'Ainda não existem tickets de suporte.'}
        />
      ) : (
        <AdminTable<Ticket>
          rows={tickets}
          columns={[
            {
              key: 'createdAt',
              header: 'Data',
              cardLabel: 'Data',
              render: (row) => (
                <span className="text-muted whitespace-nowrap">
                  {new Date(row.createdAt).toLocaleString('pt-PT')}
                </span>
              ),
            },
            {
              key: 'email',
              header: 'Email',
              cardLabel: 'Email',
              render: (row) => <span>{row.data.email}</span>,
            },
            {
              key: 'subject',
              header: 'Assunto',
              cardLabel: 'Assunto',
              render: (row) => <span>{row.data.subject}</span>,
            },
            {
              key: 'status',
              header: 'Estado',
              cardLabel: 'Estado',
              render: (row) => (
                <StatusBadge tone={STATUS_TONES[row.data.status] ?? 'neutral'}>
                  {STATUS_LABELS[row.data.status] ?? row.data.status}
                </StatusBadge>
              ),
            },
            {
              key: 'actions',
              header: 'Ações',
              cardLabel: 'Ações',
              className: 'text-right',
              render: (row) => (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {(['new', 'open', 'closed'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={busy}
                      onClick={() => void setTicketStatus(row, st)}
                      className={`admin-btn admin-btn--sm ${row.data.status === st ? 'admin-btn--primary' : ''}`}
                    >
                      {STATUS_LABELS[st]}
                    </button>
                  ))}
                </div>
              ),
            },
          ]}
          rowKey={(row) => row.id}
          onRowClick={(ticket) => {
            setSelected(ticket);
            setReply('');
            setNotice(null);
            setError(null);
          }}
          loading={loading}
          empty={
            <EmptyState
              title="Sem tickets"
              description={q || status !== 'all' ? 'Nenhum ticket corresponde aos filtros atuais.' : 'Ainda não existem tickets de suporte.'}
            />
          }
          cardBreakpoint="md"
        />
      )}

      {selected && (
        <ConfirmDialog
          open={true}
          title={selected.data.subject}
          description={
            <div className="space-y-3">
              <p className="font-body text-body-sm text-muted">
                {selected.data.email} · {new Date(selected.createdAt).toLocaleString('pt-PT')}
              </p>
              <p className="font-body text-body-sm whitespace-pre-wrap">{selected.data.message}</p>
              <AdminFormSection title="Resposta" collapsibleOnMobile={false}>
                <AdminField label="Resposta" htmlFor="reply-textarea">
                  <textarea
                    id="reply-textarea"
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    rows={4}
                    className="admin-textarea"
                    placeholder="Escreva a sua resposta…"
                  />
                </AdminField>
                {error && <Notice tone="error">{error}</Notice>}
              </AdminFormSection>
            </div>
          }
          confirmLabel="Responder e fechar"
          cancelLabel="Fechar"
          tone="primary"
          loading={busy || reply.trim().length < 2}
          onConfirm={sendReply}
          onCancel={() => {
            setSelected(null);
            setReply('');
            setError(null);
            setNotice(null);
          }}
        />
      )}
    </div>
  );
}