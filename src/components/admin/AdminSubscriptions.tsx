'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AdminNav } from '@/components/admin/AdminNav';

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

export function AdminSubscriptions({ adminEmail }: { adminEmail: string }) {
  const [items, setItems] = useState<AdminSubscription[]>([]);
  const [stripeConfigured, setStripeConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const act = async (userId: string, action: 'cancel' | 'reactivate') => {
    if (
      action === 'cancel' &&
      !window.confirm(
        'Cancelar esta subscrição no fim do período atual? O cliente mantém o acesso até lá.'
      )
    ) {
      return;
    }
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
    }
  };

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Subscrições</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · clientes com faturação Stripe
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60"
          >
            {loading ? 'A atualizar…' : 'Atualizar'}
          </button>
          <Link href="/admin" className="pill-track rounded-full px-3 py-2 font-label text-[11px]">
            Administração
          </Link>
          <Link href="/" className="btn-accent rounded-full px-3 py-2 font-label text-[11px]">
            Voltar à app
          </Link>
        </div>
      </header>

      <AdminNav current="/admin/subscriptions" />

      {!stripeConfigured && (
        <p className="surface-card rounded-lg p-3 mb-4 font-body text-body-sm text-accent">
          A Stripe não está configurada — só é possível ver o estado guardado na base de dados.
        </p>
      )}
      {status && (
        <p className="surface-card rounded-lg p-3 mb-4 font-body text-body-sm text-accent">{status}</p>
      )}
      {error && (
        <p className="surface-card rounded-lg p-3 mb-4 font-body text-body-sm text-accent">{error}</p>
      )}

      {loading && items.length === 0 ? (
        <p className="font-body text-body-sm text-muted py-4">A carregar…</p>
      ) : items.length === 0 ? (
        <section className="surface-card rounded-lg p-4">
          <p className="font-body text-body-sm text-muted">
            Ainda não existem subscrições de clientes.
          </p>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const liveStatus = item.live?.status ?? item.subscriptionStatus;
            const canceled =
              item.subscriptionStatus === 'CANCELED' ||
              liveStatus === 'canceled' ||
              liveStatus === 'incomplete_expired';
            const pendingCancel = Boolean(item.live?.cancelAtPeriodEnd);
            const busy = busyId === item.id;
            const canCancel = Boolean(item.stripeSubscriptionId) && !canceled && !pendingCancel;
            const canReactivate = Boolean(item.stripeSubscriptionId) && !canceled && pendingCancel;
            const periodEnd = item.live?.currentPeriodEnd ?? item.subscriptionPeriodEnd;

            return (
              <li key={item.id} className="surface-card rounded-lg p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-title text-title-md truncate">{item.name || item.email}</p>
                    <p className="font-body text-body-sm text-muted truncate">{item.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="pill-track rounded-full px-2.5 py-1 font-label text-[10px]">
                      {TIER_LABELS[item.tier] ?? item.tier}
                    </span>
                    <span className="pill-track rounded-full px-2.5 py-1 font-label text-[10px]">
                      {canceled
                        ? 'Cancelada'
                        : pendingCancel
                          ? 'Cancela no fim do período'
                          : STATUS_LABELS[item.subscriptionStatus ?? ''] ?? item.subscriptionStatus ?? '—'}
                    </span>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-2 border-t border-[color:var(--border-subtle)] pt-3">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Período termina</dt>
                    <dd className="font-body text-body-sm">{formatDate(periodEnd)}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Stripe</dt>
                    <dd className="font-body text-body-sm truncate" title={item.live?.status ?? '—'}>
                      {liveStatus ?? '—'}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Valor</dt>
                    <dd className="font-body text-body-sm">
                      {item.live?.amount !== null && item.live?.amount !== undefined
                        ? `${formatAmount(item.live.amount, item.live.currency)}${
                            item.live.interval === 'year'
                              ? ' / ano'
                              : item.live.interval === 'month'
                                ? ' / mês'
                                : ''
                          }`
                        : '—'}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Subscrição</dt>
                    <dd className="font-body text-body-sm truncate" title={item.stripeSubscriptionId ?? ''}>
                      {item.stripeSubscriptionId ?? '—'}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-2">
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => void act(item.id, 'cancel')}
                      disabled={busy}
                      className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] disabled:opacity-60"
                    >
                      {busy ? 'A processar…' : 'Cancelar no fim do período'}
                    </button>
                  )}
                  {canReactivate && (
                    <button
                      type="button"
                      onClick={() => void act(item.id, 'reactivate')}
                      disabled={busy}
                      className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] disabled:opacity-60"
                    >
                      {busy ? 'A processar…' : 'Reativar subscrição'}
                    </button>
                  )}
                  {!item.stripeSubscriptionId && (
                    <span className="font-label text-[10px] text-muted">Sem subscrição Stripe associada</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
