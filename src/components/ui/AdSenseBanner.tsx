'use client';

import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/components/providers/i18n-provider';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSenseBannerProps {
  clientId?: string;
  slotId?: string;
  /** horizontal = faixa no cartão do timer; sidebar = retângulo no plano lateral */
  variant?: 'horizontal' | 'sidebar';
  className?: string;
}

export function AdSenseBanner({
  clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID,
  slotId,
  variant = 'horizontal',
  className = '',
}: AdSenseBannerProps) {
  const resolvedSlot =
    slotId ??
    (variant === 'sidebar'
      ? process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR ?? process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER
      : process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER);
  slotId = resolvedSlot;

  const { t } = useI18n();
  const [mounted, setMounted] = useState(false);
  const pushedRef = useRef(false);
  const isConfigured = Boolean(clientId && slotId);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !isConfigured || pushedRef.current) return;

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-adsense-script="true"]'
    );

    if (!existingScript && clientId) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
      script.crossOrigin = 'anonymous';
      script.dataset.adsenseScript = 'true';
      document.head.appendChild(script);
    }

    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
      pushedRef.current = true;
    } catch {
      // Ignore AdSense initialization errors in blocked/preview environments
    }
  }, [clientId, isConfigured, mounted]);

  if (variant === 'sidebar') {
    return (
      <div
        className={`rounded-md pill-track p-2.5 ${className}`}
        aria-label={t('ads.placeholder')}
      >
        {mounted && isConfigured ? (
          <div className="w-full min-h-[250px] flex items-center justify-center overflow-hidden rounded-sm">
            <ins
              className="adsbygoogle block w-full"
              data-ad-client={clientId}
              data-ad-slot={slotId}
              data-ad-format="rectangle"
              data-full-width-responsive="true"
            />
          </div>
        ) : (
          <div className="w-full min-h-[120px] md:min-h-[250px] rounded-sm border border-dashed border-[color:var(--border-subtle)] flex flex-col items-center justify-center gap-1.5 text-center px-3 py-6">
            <span className="font-label text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border border-[color:var(--border-subtle)] text-muted">
              {t('ads.label')}
            </span>
            <span className="font-body text-body-sm text-muted">
              {t('ads.placeholder')}
            </span>
            <span className="font-label text-[10px] text-muted opacity-70">
              {t('ads.paid')}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`pt-4 border-t border-border-subtle mt-6 ${className}`}
      aria-label={t('ads.placeholder')}
    >
      {mounted && isConfigured ? (
        <div className="w-full min-h-[60px] flex items-center justify-center overflow-hidden rounded-md">
          <ins
            className="adsbygoogle block w-full"
            data-ad-client={clientId}
            data-ad-slot={slotId}
            data-ad-format="horizontal"
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <div className="w-full min-h-[60px] rounded-md pill-track px-4 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-label text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border border-border-subtle text-muted shrink-0">
              {t('ads.label')}
            </span>
            <span className="font-body text-body-sm text-muted truncate">
              {t('ads.banner')}
            </span>
          </div>
          <span className="font-label text-[10px] text-muted whitespace-nowrap hidden sm:inline">
            {t('ads.placeholder')}
          </span>
        </div>
      )}
    </div>
  );
}
