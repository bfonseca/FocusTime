'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AdUnit } from '@/components/ads/AdUnit';

export interface AdSlotConfig {
  clientId?: string;
  slotId?: string;
}

interface ContentBodyProps {
  body: string;
  showAds: boolean;
  adSlot?: AdSlotConfig;
  /** top-bottom = topo e fundo; all = topo, meio e fundo */
  adsMode?: 'none' | 'top-bottom' | 'all';
  className?: string;
}

function looksLikeHtml(value: string): boolean {
  return /^\s*</.test(value ?? '');
}

/** Remove scripts/estilos e handlers inline por precaução (o HTML vem do editor). */
function scrub(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son\w+\s*=\s*'[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

function toParagraphs(body: string): string[] {
  return (body ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

export function ContentBody({ body, showAds, adSlot, adsMode = 'none', className }: ContentBodyProps) {
  const showBanners = showAds && (adsMode === 'top-bottom' || adsMode === 'all');
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [adSlots, setAdSlots] = useState<
    Record<string, { clientId?: string; slotId?: string; format?: string }>
  >({});

  useEffect(() => {
    let alive = true;
    fetch('/api/ad-slots')
      .then((response) => response.json())
      .then((data) => {
        if (!alive) return;
        const map: Record<string, { clientId?: string; slotId?: string; format?: string }> = {};
        for (const slot of data?.slots ?? []) map[slot.key] = slot;
        setAdSlots(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const root = contentRef.current;
    if (!root || Object.keys(adSlots).length === 0) return;

    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-ad-block]'));
    if (!nodes.length) return;

    const firstClient = Object.values(adSlots).find((slot) => slot.clientId)?.clientId;
    if (firstClient && !document.querySelector('script[data-adsense-script="true"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(firstClient)}`;
      script.crossOrigin = 'anonymous';
      script.setAttribute('data-adsense-script', 'true');
      document.head.appendChild(script);
    }

    nodes.forEach((node) => {
      const key = node.getAttribute('data-slot') || '';
      const slot = adSlots[key];
      node.innerHTML = '';

      if (!slot?.clientId || !slot?.slotId) {
        const span = document.createElement('span');
        span.className = 'ad-empty';
        span.textContent = 'Publicidade';
        node.appendChild(span);
        return;
      }

      const ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', slot.clientId);
      ins.setAttribute('data-ad-slot', slot.slotId);
      ins.setAttribute('data-ad-format', slot.format || 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      node.appendChild(ins);

      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {
        /* AdSense bloqueado */
      }
    });
  }, [adSlots, body]);

  const ad = (key: string) => (
    <AdUnit
      key={key}
      ratio="21:9"
      className="my-2"
      slot={
        adSlot?.clientId && adSlot?.slotId
          ? {
              key: 'page',
              label: 'Banner',
              clientId: adSlot.clientId,
              slotId: adSlot.slotId,
              format: 'auto',
              placement: 'main',
              ratio: '21:9',
            }
          : null
      }
    />
  );

  const wrapperClass = `content-body ${className ?? ''}`;

  // Conteúdo rico (HTML produzido pelo editor WYSIWYG)
  if (looksLikeHtml(body)) {
    return (
      <div className={wrapperClass}>
        {showBanners && ad('ad-top')}
        <div className="content-rich" ref={contentRef} dangerouslySetInnerHTML={{ __html: scrub(body) }} />
        {showBanners && ad('ad-bottom')}
      </div>
    );
  }

  // Fallback: texto simples (conteúdo legado) → parágrafos
  const paragraphs = toParagraphs(body);
  const middleIndex =
    showAds && adsMode === 'all' && paragraphs.length > 3 ? Math.floor(paragraphs.length / 2) : -1;

  const nodes: ReactNode[] = [];
  if (showBanners) nodes.push(ad('ad-top'));

  paragraphs.forEach((text, index) => {
    if (index === middleIndex) nodes.push(ad(`ad-mid-${index}`));
    nodes.push(
      <p key={`p-${index}`} className="font-body text-body-md leading-relaxed whitespace-pre-line">
        {text}
      </p>
    );
  });

  if (showBanners) nodes.push(ad('ad-bottom'));

  return <div className={wrapperClass}>{nodes}</div>;
}
