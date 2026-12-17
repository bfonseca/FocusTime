'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AdminPageHeader,
  AdminToolbar,
  AdminTable,
  StatusBadge,
  ConfirmDialog,
  EmptyState,
  Notice,
  AdminField,
  AdminFormSection,
} from '@/components/admin/ui';
import { type AdminBreadcrumbItem } from '@/components/admin/ui/AdminPageHeader';
import { useAdmin } from '@/components/admin/ui/AdminShell';
import { Select } from '@/components/ui/Select';

interface SubscriptionLive {
  id: string;
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: string | null;
  interval: string | null;
  amount: number | null;
  currency: string | null;
  priceId: string | null;
}

interface AdminSubscription {
  id: string;
  email: string;
  name: string | null;
  tier: string;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionStatus: string | null;
  subscriptionPeriodEnd: string | null;
  updatedAt: string;
  live: SubscriptionLive | null;
}

const TIER_LABELS: Record<string, string> = {
  FREE: 'Grátis',
  PERSONAL: 'Pessoal',
  PERSONAL_PLUS: 'Pessoal+',
  TEAM: 'Equipas',
  TEAM_PLUS: 'Equipas+',
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: 'Ativa',
  CANCELED: 'Cancelada',
  PAST_DUE: 'Em atraso',
  TRIALING: 'Experimental',
  INCOMPLETE: 'Incompleta',
};

const STATUS_TONES: Record<string, 'ok' | 'warn' | 'danger' | 'info' | 'neutral'> = {
  ACTIVE: 'ok',
  TRIALING: 'info',
  PAST_DUE: 'warn',
  CANCELED: 'neutral',
  INCOMPLETE: 'warn',
  'incomplete_expired': 'danger',
  canceled: 'neutral',
};

function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function formatAmount(amount: number, currency: string | null): string {
  try {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: (currency ?? 'eur').toUpperCase(),
    }).format(amount / 100);
  } catch {
    return `${(amount / 100).toFixed(2)} €`;
  }
}

export function AdminSubscriptions() {
  const { adminEmail } = useAdmin();
  const [items, setItems] = useState<AdminSubscription[]>([]);
  const [stripeConfigured, setStripeConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{ userId: string; action: 'cancel' | 'reactivate' } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/subscriptions', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar as subscrições.');
        return;
      }
      setError(null);
      setItems((body?.subscriptions ?? []) as AdminSubscription[]);
      setStripeConfigured(Boolean(body?.stripeConfigured));
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAction = async (userId: string, action: 'cancel' | 'reactivate') => {
    setConfirmDialog({ userId, action });
  };

  const executeAction = async () => {
    if (!confirmDialog) return;
    const { userId, action } = confirmDialog;
    setBusyId(userId);
    setError(null);
    setStatus(null);
    try {
      const res = await fetch(`/api/admin/subscriptions/${userId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível atualizar a subscrição.');
        return;
      }
      setStatus(
        action === 'cancel'
          ? 'Subscrição marcada para cancelar no fim do período.'
          : 'Subscrição reativada.'
      );
      await load();
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setBusyId(null);
      setConfirmDialog(null);
    }
  };

  const breadcrumb: AdminBreadcrumbItem[] = [
    { label: 'Administração', href: '/admin' },
    { label: 'Subscrições' },
  ];

  const handleRefresh = () => {
    void load();
  };

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={breadcrumb}
        title="Subscrições"
        description={`${adminEmail} · clientes com faturação Stripe`}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={loading}
              className="admin-btn admin-btn--sm"
            >
              {loading ? 'A atualizar…' : 'Atualizar'}
            </button>
            <Link href="/admin" className="admin-btn admin-btn--sm">
              Administração
            </Link>
            <Link href="/" className="admin-btn admin-btn--sm admin-btn--primary">
              Voltar à app
            </Link>
          </div>
        }
      />

      <AdminToolbar
        filters={
          <div className="flex items-center gap-2">
            <label className="font-label text-[11px] text-muted">Estado:</label>
            <Select
              size="sm"
              className="w-auto"
              value={status ?? 'all'}
              onChange={(next) => setStatus(next === 'all' ? null : next)}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'ACTIVE', label: 'Ativa' },
                { value: 'TRIALING', label: 'Experimental' },
                { value: 'PAST_DUE', label: 'Em atraso' },
                { value: 'CANCELED', label: 'Cancelada' },
                { value: 'INCOMPLETE', label: 'Incompleta' },
              ]}
            />
          </div>
        }
      />

      {!stripeConfigured && (
        <Notice tone="info">
          A Stripe não está configurada — só é possível ver o estado guardado na base de dados.
        </Notice>
      )}
      {status && <Notice tone="success" onDismiss={() => setStatus(null)}>{status}</Notice>}
      {error && <Notice tone="error" onDismiss={() => setError(null)}>{error}</Notice>}

      {loading && items.length === 0 ? (
        <div className="surface-card rounded-lg p-8 text-center font-body text-body-sm text-muted">
          A carregar…
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          title="Sem subscrições"
          description="Ainda não existem subscrições de clientes."
        />
      ) : (
        <AdminTable<AdminSubscription>
          rows={items}
          columns={[
            {
              key: 'customer',
              header: 'Cliente',
              cardLabel: 'Cliente',
              className: 'min-w-[200px]',
              render: (row) => (
                <div className="min-w-0">
                  <p className="font-title text-title-sm truncate">{row.name || row.email}</p>
                  <p className="font-body text-body-xs text-muted truncate">{row.email}</p>
                </div>
              ),
            },
            {
              key: 'tier',
              header: 'Plano',
              cardLabel: 'Plano',
              render: (row) => (
                <StatusBadge tone="neutral">{TIER_LABELS[row.tier] ?? row.tier}</StatusBadge>
              ),
            },
            {
              key: 'status',
              header: 'Estado',
              cardLabel: 'Estado',
              render: (row) => {
                const liveStatus = row.live?.status ?? row.subscriptionStatus;
                const canceled =
                  row.subscriptionStatus === 'CANCELED' ||
                  liveStatus === 'canceled' ||
                  liveStatus === 'incomplete_expired';
                const pendingCancel = Boolean(row.live?.cancelAtPeriodEnd);
                const displayStatus = canceled
                  ? 'Cancelada'
                  : pendingCancel
                  ? 'Cancela no fim do período'
                  : STATUS_LABELS[row.subscriptionStatus ?? ''] ?? row.subscriptionStatus ?? '—';
                const tone = canceled
                  ? 'neutral'
                  : pendingCancel
                  ? 'warn'
                  : STATUS_TONES[row.subscriptionStatus ?? ''] ?? 'neutral';
                return (
                  <StatusBadge tone={tone}>{displayStatus}</StatusBadge>
                );
              },
            },
            {
              key: 'periodEnd',
              header: 'Período termina',
              cardLabel: 'Período termina',
              render: (row) => {
                const periodEnd = row.live?.currentPeriodEnd ?? row.subscriptionPeriodEnd;
                return <span className="whitespace-nowrap">{formatDate(periodEnd)}</span>;
              },
            },
            {
              key: 'stripeStatus',
              header: 'Stripe',
              cardLabel: 'Stripe',
              hideBelow: 'md',
              render: (row) => {
                const liveStatus = row.live?.status ?? row.subscriptionStatus;
                return <span className="truncate max-w-xs" title={liveStatus ?? '—'}>{liveStatus ?? '—'}</span>;
              },
            },
            {
              key: 'amount',
              header: 'Valor',
              cardLabel: 'Valor',
              className: 'text-right',
              render: (row) => {
                if (row.live?.amount !== null && row.live?.amount !== undefined) {
                  const interval = row.live.interval === 'year' ? ' / ano' : row.live.interval === 'month' ? ' / mês' : '';
                  return (
                    <span className="font-metric text-metric-sm tabular-nums">
                      {formatAmount(row.live.amount, row.live.currency)}{interval}
                    </span>
                  );
                }
                return <span className="text-muted">—</span>;
              },
            },
            {
              key: 'subscriptionId',
              header: 'Subscrição',
              cardLabel: 'Subscrição',
              hideBelow: 'lg',
              className: 'text-right',
              render: (row) => (
                <span className="font-mono text-xs truncate max-w-xs" title={row.stripeSubscriptionId ?? ''}>
                  {row.stripeSubscriptionId ?? '—'}
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Ações',
              cardLabel: 'Ações',
              className: 'text-right',
              render: (row) => {
                const liveStatus = row.live?.status ?? row.subscriptionStatus;
                const canceled =
                  row.subscriptionStatus === 'CANCELED' ||
                  liveStatus === 'canceled' ||
                  liveStatus === 'incomplete_expired';
                const pendingCancel = Boolean(row.live?.cancelAtPeriodEnd);
                const busy = busyId === row.id;
                const canCancel = Boolean(row.stripeSubscriptionId) && !canceled && !pendingCancel;
                const canReactivate = Boolean(row.stripeSubscriptionId) && !canceled && pendingCancel;

                return (
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleAction(row.id, 'cancel')}
                        disabled={busy}
                        className="admin-btn admin-btn--sm"
                      >
                        {busy ? 'A processar…' : 'Cancelar no fim do período'}
                      </button>
                    )}
                    {canReactivate && (
                      <button
                        type="button"
                        onClick={() => handleAction(row.id, 'reactivate')}
                        disabled={busy}
                        className="admin-btn admin-btn--sm admin-btn--primary"
                      >
                        {busy ? 'A processar…' : 'Reativar subscrição'}
                      </button>
                    )}
                    {!row.stripeSubscriptionId && (
                      <span className="font-label text-[10px] text-muted">Sem subscrição Stripe</span>
                    )}
                  </div>
                );
              },
            },
          ]}
          rowKey={(row) => row.id}
          loading={loading}
          empty={
            <EmptyState
              title="Sem subscrições"
              description="Ainda não existem subscrições de clientes."
            />
          }
          cardBreakpoint="md"
        />
      )}

      {confirmDialog && (
        <ConfirmDialog
          open={true}
          title={confirmDialog.action === 'cancel' ? 'Cancelar subscrição' : 'Reativar subscrição'}
          description={
            confirmDialog.action === 'cancel'
              ? 'Cancelar esta subscrição no fim do período atual? O cliente mantém o acesso até lá.'
              : 'Tem a certeza de que pretende reativar esta subscrição?'
          }
          confirmLabel={confirmDialog.action === 'cancel' ? 'Cancelar no fim do período' : 'Reativar'}
          cancelLabel="Cancelar"
          tone={confirmDialog.action === 'cancel' ? 'danger' : 'primary'}
          loading={busyId === confirmDialog.userId}
          onConfirm={executeAction}
          onCancel={() => setConfirmDialog(null)}
        />
      )}
    </div>
  );
}