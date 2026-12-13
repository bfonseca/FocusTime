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

/**
 * Conteúdo em texto simples: divide o corpo por linhas em branco e desenha
 * cada bloco como um parágrafo. Não interpreta markup (##, listas, imagens,
 * {{ad}}, :::grid, etc.) — esse texto antigo aparece tal como está escrito.
 */
function toParagraphs(body: string): string[] {
  return (body ?? '')
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
}

export function ContentBody({ body, showAds, adSlot, adsMode = 'none', className }: ContentBodyProps) {
  const paragraphs = toParagraphs(body);
  const showBanners = showAds && (adsMode === 'top-bottom' || adsMode === 'all');

  const ad = (key: string) => (
    <div key={key} className="my-2">
      <AdSenseBanner clientId={adSlot?.clientId} slotId={adSlot?.slotId} />
    </div>
  );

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

  return <div className={`content-body ${className ?? ''}`}>{nodes}</div>;
}
