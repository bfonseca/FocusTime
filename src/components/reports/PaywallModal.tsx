'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { Lock, X } from 'lucide-react';
import type { ReportsLabels } from './labels';

interface PaywallModalProps {
  labels: ReportsLabels;
  message: string;
  onClose: () => void;
}

export function PaywallModal({ labels, message, onClose }: PaywallModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reports-paywall-title"
        className="menu-surface rounded-2xl p-5 max-w-md w-full flex flex-col gap-3"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <h2 id="reports-paywall-title" className="font-title text-title-md">
              {labels.paywallTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={labels.paywallClose}
            className="pill-track rounded-full p-1.5 shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <p className="font-body text-body-sm text-muted">{message}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Link
            href="/pricing"
            onClick={onClose}
            className="btn-accent rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center"
          >
            {labels.paywallSeePlans}
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
          >
            {labels.paywallClose}
          </button>
        </div>
      </div>
    </div>
  );
}
