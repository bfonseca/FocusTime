'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Lock, X } from 'lucide-react';
import { ModalPortal } from '@/components/ui/ModalPortal';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';
import type { OverLimitInfo } from '@/lib/tiers';

const THROTTLE_MS = 2 * 60 * 60 * 1000;
const STORAGE_KEY = 'ft_overlimit_modal_v1';

function readLastShownAt(): number | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { lastShownAt?: unknown };
    if (typeof parsed?.lastShownAt === 'number' && Number.isFinite(parsed.lastShownAt) && parsed.lastShownAt >= 0) {
      return parsed.lastShownAt;
    }
  } catch {
    // localStorage indisponível ou JSON antigo
  }
  return null;
}

function writeLastShownAt(timestamp: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ lastShownAt: timestamp }));
  } catch {
    // best effort
  }
}

/**
 * Modal informativo de conta acima do limite do plano.
 * Aparece no máximo uma vez a cada 2 horas (por dispositivo) e pode ser fechado.
 */
export function OverLimitDialog({ overLimit }: { overLimit: OverLimitInfo | null }) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(false);
  const attemptedRef = useRef(false);
  const hasOverLimit = Boolean(overLimit);

  useEffect(() => {
    if (!hasOverLimit) {
      attemptedRef.current = false;
      return;
    }
    if (attemptedRef.current) return;
    attemptedRef.current = true;

    const now = Date.now();
    const lastShownAt = readLastShownAt();
    if (lastShownAt !== null) {
      const elapsed = now - lastShownAt;
      if (elapsed >= 0 && elapsed < THROTTLE_MS) return;
    }
    writeLastShownAt(now);
    setOpen(true);
  }, [hasOverLimit]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  if (!overLimit || !open) return null;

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
          aria-labelledby="overlimit-title"
          className="surface-card w-full max-w-sm rounded-lg p-5 flex flex-col gap-3 animate-fade-in max-h-[calc(100dvh-1rem)] overflow-y-auto"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-full pill-track inline-flex items-center justify-center text-accent shrink-0">
                <Lock className="w-4 h-4" aria-hidden="true" />
              </span>
              <h2 id="overlimit-title" className="font-headline text-headline-md">
                {t('limit.title')}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('paywall.close')}
              className="w-8 h-8 rounded-full pill-track inline-flex items-center justify-center text-muted shrink-0 hover:opacity-80"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <p className="font-body text-body-md text-muted">
            {t('limit.body', { tier: overLimit.tier })}
          </p>

          <ul className="font-label text-[11px] text-muted flex flex-wrap gap-x-3 gap-y-1">
            {overLimit.exceeded.map((key) => (
              <li key={key}>
                {t(`limit.${key}`)}: {overLimit.counts[key]} / {overLimit.limits[key]}
              </li>
            ))}
          </ul>

          <p className="font-label text-[11px] text-muted">{t('limit.deleteHint')}</p>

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
              {t('limit.plans')}
            </Link>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
