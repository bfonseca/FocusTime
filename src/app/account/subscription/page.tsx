'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { openAuthDialog } from '@/components/ui/AuthMenu';
import { useSessionUser } from '@/lib/use-session';

interface SubscriptionState {
  tier: string;
  status: string | null;
  periodEnd: string | null;
  hasCustomer: boolean;
  hasSubscription: boolean;
  cancelAtPeriodEnd: boolean;
  liveStatus: string | null;
  currentPeriodEnd: string | null;
  interval: string | null;
  amount: number | null;
  currency: string | null;
}

interface SubscriptionResponse {
  stripeConfigured: boolean;
  subscription: SubscriptionState;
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
  PAST_DUE: 'Pagamento em atraso',
  TRIALING: 'Em período experimental',
  INCOMPLETE: 'Pagamento incompleto',
};

function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: 'long',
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

export default function AccountSubscriptionPage() {
  const sessionUser = useSessionUser();
  const [data, setData] = useState<SubscriptionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [portalLoading, setPortalLoading] = useState(false);
  const [checkoutResult, setCheckoutResult] = useState<'success' | 'cancelled' | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/account/subscription', {
        cache: 'no-store',
        credentials: 'include',
      });
      if (res.status === 401) {
        setData(null);
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar a subscrição.');
        return;
      }
      setData(body as SubscriptionResponse);
    } catch {
      setError('Sem ligação ao servidor. Tenta novamente.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get('checkout');
    if (result === 'success' || result === 'cancelled') setCheckoutResult(result);
  }, []);

  useEffect(() => {
    if (sessionUser === undefined) return;
    if (sessionUser === null) {
      setData(null);
      setLoading(false);
      return;
    }
    void load();
  }, [sessionUser, load]);

  const openPortal = async () => {
    setPortalLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        credentials: 'include',
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok && body?.url) {
        window.location.href = body.url;
        return;
      }
      setError(body?.error ?? 'Não foi possível abrir o portal de gestão.');
    } catch {
      setError('Sem ligação ao servidor. Tenta novamente.');
    } finally {
      setPortalLoading(false);
    }
  };

  const subscription = data?.subscription;
  const tier = subscription?.tier ?? 'FREE';
  const tierLabel = TIER_LABELS[tier] ?? tier;
  const statusLabel = subscription?.status
    ? STATUS_LABELS[subscription.status] ?? subscription.status
    : 'Sem subscrição';
  const paid = tier !== 'FREE';
  const periodDate = formatDate(subscription?.currentPeriodEnd ?? subscription?.periodEnd);
  const periodLabel = subscription?.cancelAtPeriodEnd
    ? 'Termina em'
    : paid
      ? 'Próxima renovação'
      : 'Período termina em';

  return (
    <PageShell>
      <section className="flex flex-col gap-1 pt-1 max-w-2xl">
        <Link href="/account" className="font-label text-[11px] text-muted hover:opacity-80 self-start">
          ← Conta
        </Link>
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Subscrição</h1>
        <p className="font-body text-body-lg text-muted">
          Estado do teu plano, renovação e gestão da faturação.
        </p>
      </section>

      {checkoutResult === 'success' && (
        <p className="surface-card rounded-lg p-3 font-body text-body-sm text-accent max-w-2xl">
          Pagamento concluído. A ativação do plano pode demorar alguns segundos — usa “Atualizar” se
          ainda não aparecer.
        </p>
      )}
      {checkoutResult === 'cancelled' && (
        <p className="surface-card rounded-lg p-3 font-body text-body-sm text-muted max-w-2xl">
          Checkout cancelado. Não foi efetuada nenhuma cobrança.
        </p>
      )}

      {sessionUser === undefined || (sessionUser && loading) ? (
        <section className="surface-card rounded-lg p-4 max-w-2xl">
          <p className="font-body text-body-sm text-muted">A carregar…</p>
        </section>
      ) : !sessionUser ? (
        <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-md">
          <div>
            <h2 className="font-title text-title-md">Entra na tua conta</h2>
            <p className="font-body text-body-sm text-muted">
              Com sessão iniciada vês o teu plano e podes gerir a subscrição.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAuthDialog('login')}
            className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start"
          >
            Entrar
          </button>
        </section>
      ) : error && !data ? (
        <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-md">
          <p className="font-body text-body-sm text-accent">{error}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="pill-track rounded-full px-4 py-2 font-label text-[12px] self-start"
          >
            Tentar novamente
          </button>
        </section>
      ) : data && subscription ? (
        <section className="surface-card rounded-lg p-5 flex flex-col gap-4 max-w-2xl">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="font-label text-[10px] uppercase tracking-wider text-muted">Plano atual</p>
              <h2 className="font-display text-display-lg-mobile leading-none">{tierLabel}</h2>
            </div>
            <span className="pill-track rounded-full px-3 py-1 font-label text-[11px]">
              {statusLabel}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 border-t border-[color:var(--border-subtle)] pt-4">
            <div className="flex flex-col gap-0.5">
              <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Estado</dt>
              <dd className="font-body text-body-sm">
                {statusLabel}
                {subscription.cancelAtPeriodEnd && paid && (
                  <span className="text-accent"> · cancela no fim do período</span>
                )}
              </dd>
            </div>

            {periodDate && (
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-[10px] uppercase tracking-wider text-muted">{periodLabel}</dt>
                <dd className="font-body text-body-sm">{periodDate}</dd>
              </div>
            )}

            {subscription.amount !== null && (
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Valor</dt>
                <dd className="font-body text-body-sm">
                  {formatAmount(subscription.amount, subscription.currency)}
                  {subscription.interval === 'year'
                    ? ' / ano'
                    : subscription.interval === 'month'
                      ? ' / mês'
                      : ''}
                </dd>
              </div>
            )}

            <div className="flex flex-col gap-0.5">
              <dt className="font-label text-[10px] uppercase tracking-wider text-muted">Faturação</dt>
              <dd className="font-body text-body-sm">
                {subscription.hasCustomer ? 'Gerida pela Stripe' : 'Sem dados de faturação'}
              </dd>
            </div>
          </dl>

          {error && <p className="font-body text-body-sm text-accent">{error}</p>}

          <div className="flex flex-wrap items-center gap-2 border-t border-[color:var(--border-subtle)] pt-4">
            {subscription.hasCustomer && data.stripeConfigured && (
              <button
                type="button"
                onClick={() => void openPortal()}
                disabled={portalLoading}
                className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60"
              >
                {portalLoading ? 'A abrir portal…' : 'Gerir subscrição'}
              </button>
            )}
            <Link
              href="/pricing"
              className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
            >
              {paid ? 'Ver planos' : 'Escolher um plano'}
            </Link>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="rounded-full px-3 py-2 font-label text-[12px] text-muted hover:opacity-80 disabled:opacity-60"
            >
              {loading ? 'A atualizar…' : 'Atualizar'}
            </button>
          </div>

          {subscription.hasCustomer && data.stripeConfigured && (
            <p className="font-body text-body-sm text-muted">
              No portal da Stripe podes mudar de plano, cancelar a subscrição ou consultar as
              faturas.
            </p>
          )}
          {!data.stripeConfigured && (
            <p className="font-body text-body-sm text-muted">
              Os pagamentos ainda não estão configurados nesta instalação.
            </p>
          )}
        </section>
      ) : (
        <section className="surface-card rounded-lg p-4 max-w-2xl">
          <p className="font-body text-body-sm text-muted">Sem dados de subscrição.</p>
        </section>
      )}
    </PageShell>
  );
}
