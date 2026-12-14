'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { openAuthDialog } from '@/components/ui/AuthMenu';
import { useSessionUser } from '@/lib/use-session';

type BillingInterval = 'month' | 'year';

interface PendingCheckout {
  tier: string;
  interval: BillingInterval;
  at: number;
}

const PENDING_KEY = 'ft_pending_checkout';
const PENDING_TTL = 15 * 60 * 1000;

interface SubscribeButtonProps {
  tier: string;
  interval: BillingInterval;
  label?: string;
  className?: string;
  wrapperClassName?: string;
}

/**
 * Botão de subscrição: inicia o Checkout Stripe se houver sessão; caso
 * contrário abre o diálogo de login e retoma o checkout depois de entrar.
 */
export function SubscribeButton({
  tier,
  interval,
  label = 'Escolher',
  className,
  wrapperClassName,
}: SubscribeButtonProps) {
  const sessionUser = useSessionUser();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attemptedPending = useRef(false);

  const startCheckout = useCallback(async (tierValue: string, intervalValue: BillingInterval) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ tier: tierValue, interval: intervalValue }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.url) {
        window.location.href = data.url;
        return;
      }
      if (res.status === 409 && data?.code === 'USE_PORTAL') {
        const portal = await fetch('/api/stripe/portal', {
          method: 'POST',
          credentials: 'include',
        });
        const portalData = await portal.json().catch(() => ({}));
        if (portal.ok && portalData?.url) {
          window.location.href = portalData.url;
          return;
        }
        setError(portalData?.error ?? data?.error ?? 'Não foi possível abrir o portal de gestão.');
        return;
      }
      if (res.status === 401) {
        openAuthDialog('login');
        setError('Entra na tua conta para continuares.');
        return;
      }
      setError(data?.error ?? 'Não foi possível iniciar o pagamento.');
    } catch {
      setError('Sem ligação ao servidor. Tenta novamente.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (attemptedPending.current) return;
    if (!sessionUser) return;

    let pending: PendingCheckout | null = null;
    try {
      const raw = sessionStorage.getItem(PENDING_KEY);
      if (!raw) return;
      pending = JSON.parse(raw) as PendingCheckout;
    } catch {
      try {
        sessionStorage.removeItem(PENDING_KEY);
      } catch {
        // ignore
      }
      return;
    }
    if (!pending || pending.tier !== tier || pending.interval !== interval) return;

    attemptedPending.current = true;
    try {
      sessionStorage.removeItem(PENDING_KEY);
    } catch {
      // ignore
    }
    if (typeof pending.at === 'number' && Date.now() - pending.at > PENDING_TTL) return;
    void startCheckout(tier, interval);
  }, [sessionUser, tier, interval, startCheckout]);

  const handleClick = () => {
    if (loading) return;
    setError(null);
    if (sessionUser === undefined) return;
    if (!sessionUser) {
      try {
        sessionStorage.setItem(
          PENDING_KEY,
          JSON.stringify({ tier, interval, at: Date.now() } satisfies PendingCheckout)
        );
      } catch {
        // sessionStorage indisponível: o utilizador terá de clicar outra vez
      }
      openAuthDialog('login');
      return;
    }
    void startCheckout(tier, interval);
  };

  return (
    <div className={wrapperClassName ?? 'flex flex-col gap-1'}>
      <button
        type="button"
        onClick={handleClick}
        disabled={loading}
        className={`${className ?? 'btn-accent rounded-full px-4 py-2 text-center font-label text-[12px]'} w-full disabled:opacity-60`}
      >
        {loading ? 'A redirecionar…' : label}
      </button>
      {error && (
        <p className="font-label text-[10px] text-accent text-center" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
