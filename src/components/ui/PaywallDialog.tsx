'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { ModalPortal } from '@/components/ui/ModalPortal';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';
import { PAYWALL_EVENT, notifyPaywall, type PaywallDetail } from '@/lib/paywall';

/**
 * Modal global de paywall: aparece sempre que uma ação toca num cliente,
 * projeto ou tarefa bloqueado por excesso do plano (resposta 402 do servidor
 * ou chamada explícita `notifyPaywall()` na UI).
 */
export function PaywallDialog() {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<PaywallDetail>({});

  useEffect(() => {
    const onPaywall = (event: Event) => {
      const custom = event as CustomEvent<PaywallDetail>;
      setDetail(custom.detail ?? {});
      setOpen(true);
    };
    window.addEventListener(PAYWALL_EVENT, onPaywall);
    return () => window.removeEventListener(PAYWALL_EVENT, onPaywall);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const original = window.fetch;
    if ((original as unknown as { __ftPaywallWrapped?: boolean }).__ftPaywallWrapped) {
      return;
    }
    const wrapped: typeof window.fetch = async (...args) => {
      const res = await original(...args);
      if (res.status === 402) {
        try {
          const data = await res.clone().json();
          if (data?.paywall || data?.code === 'OVER_LIMIT_PAYWALL') {
            notifyPaywall({
              message: data.resource === 'templates' ? undefined : data.error,
              resource: data.resource,
            });
          }
        } catch {
          // resposta sem JSON: o chamador trata do erro
        }
      }
      return res;
    };
    (wrapped as unknown as { __ftPaywallWrapped?: boolean }).__ftPaywallWrapped = true;
    window.fetch = wrapped;
    return () => {
      if (window.fetch === wrapped) window.fetch = original;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!open) return null;

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="paywall-title"
          className="surface-card w-full max-w-sm rounded-lg p-5 flex flex-col gap-3 animate-fade-in"
        >
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full pill-track inline-flex items-center justify-center text-accent shrink-0">
              <Lock className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 id="paywall-title" className="font-headline text-headline-md">
              {t('paywall.title')}
            </h2>
          </div>
          <p className="font-body text-body-md text-muted">
            {detail.message ||
              (detail.resource === 'templates' ? t('paywall.templatesBody') : t('paywall.body'))}
          </p>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="font-label text-label-sm text-muted px-3 py-1.5 rounded-full hover:opacity-80"
            >
              {t('paywall.close')}
            </button>
            <Link
              href={localizeHref('/pricing', locale)}
              onClick={() => setOpen(false)}
              className="btn-accent rounded-full px-4 py-2 font-label text-label-sm"
            >
              {t('paywall.cta')}
            </Link>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
