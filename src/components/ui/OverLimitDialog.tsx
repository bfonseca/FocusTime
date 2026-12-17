'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Lock, X } from 'lucide-react';
import { ModalPortal } from '@/components/ui/ModalPortal';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';
import type { OverLimitInfo } from '@/lib/tiers';

const MAX_PER_DAY = 8;
const STORAGE_KEY = 'ft_overlimit_modal_v1';

function localDayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function readShownCount(today: string): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    if (parsed?.date === today && typeof parsed.count === 'number' && parsed.count >= 0) {
      return parsed.count;
    }
  } catch {
    // localStorage indisponível ou JSON antigo
  }
  return 0;
}

function writeShownCount(today: string, count: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ date: today, count }));
  } catch {
    // best effort
  }
}

/**
 * Modal informativo de conta acima do limite do plano.
 * Aparece no máximo 8 vezes por dia local (contador por dispositivo) e pode ser fechado.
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

    const today = localDayKey();
    const shown = readShownCount(today);
    if (shown >= MAX_PER_DAY) return;
    writeShownCount(today, shown + 1);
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
