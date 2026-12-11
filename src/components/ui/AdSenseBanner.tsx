'use client';

import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

interface AdSenseBannerProps {
  clientId?: string;
  slotId?: string;
}

export function AdSenseBanner({
  clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID,
  slotId = process.env.NEXT_PUBLIC_ADSENSE_SLOT_BANNER,
}: AdSenseBannerProps) {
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

  return (
    <div
      className="pt-4 border-t border-border-subtle mt-6"
      aria-label="Espaço publicitário"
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
              Ad
            </span>
            <span className="font-body text-body-sm text-muted truncate">
              Google AdSense — Banner horizontal
            </span>
          </div>
          <span className="font-label text-[10px] text-muted whitespace-nowrap hidden sm:inline">
            Espaço publicitário
          </span>
        </div>
      )}
    </div>
  );
}
