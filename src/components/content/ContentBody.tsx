'use client';

import type { ReactNode } from 'react';
import { AdSenseBanner } from '@/components/ui/AdSenseBanner';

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

  const ad = (key: string) => (
    <div key={key} className="my-2">
      <AdSenseBanner clientId={adSlot?.clientId} slotId={adSlot?.slotId} />
    </div>
  );

  const wrapperClass = `content-body ${className ?? ''}`;

  // Conteúdo rico (HTML produzido pelo editor WYSIWYG)
  if (looksLikeHtml(body)) {
    return (
      <div className={wrapperClass}>
        {showBanners && ad('ad-top')}
        <div className="content-rich" dangerouslySetInnerHTML={{ __html: scrub(body) }} />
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
