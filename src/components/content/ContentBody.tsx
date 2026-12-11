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
  /** top-bottom = topo e fundo; all = topo, meio (ou marcas) e fundo */
  adsMode?: 'none' | 'inline' | 'top-bottom' | 'all';
  className?: string;
}

type Block =
  | { kind: 'h2'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'image'; src: string; alt: string }
  | { kind: 'ad' };

const IMAGE_RE = /^!\[(.*?)\]\((.*?)\)$/;

/** Negrito simples com **texto** dentro dos parágrafos e listas. */
function inlineNodes(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`${keyPrefix}-${index}`}>{part}</span>;
  });
}
const AD_RE = /^\{\{\s*ad\s*\}\}$/;

/** Mini-markup do editor: ## / ###, listas com "- ", imagens ![alt](url), {{ad}}. */
export function parseContent(body: string): Block[] {
  const blocks: Block[] = [];
  const chunks = body.replace(/\r\n/g, '\n').split(/\n{2,}/);

  for (const chunk of chunks) {
    const lines = chunk.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    // agrupar listas consecutivas
    let listBuffer: string[] = [];
    const flushList = () => {
      if (listBuffer.length > 0) {
        blocks.push({ kind: 'ul', items: listBuffer });
        listBuffer = [];
      }
    };

    for (const line of lines) {
      if (AD_RE.test(line)) {
        flushList();
        blocks.push({ kind: 'ad' });
        continue;
      }

      const image = line.match(IMAGE_RE);
      if (image) {
        flushList();
        blocks.push({ kind: 'image', alt: image[1] || '', src: image[2] });
        continue;
      }

      if (line.startsWith('### ')) {
        flushList();
        blocks.push({ kind: 'h3', text: line.slice(4) });
        continue;
      }
      if (line.startsWith('## ')) {
        flushList();
        blocks.push({ kind: 'h2', text: line.slice(3) });
        continue;
      }
      if (line.startsWith('- ')) {
        listBuffer.push(line.slice(2));
        continue;
      }

      flushList();
      blocks.push({ kind: 'p', text: line });
    }
    flushList();
  }

  return blocks;
}

export function ContentBody({ body, showAds, adSlot, adsMode = 'none', className }: ContentBodyProps) {
  const blocks = parseContent(body ?? '');
  const hasMarkers = blocks.some((block) => block.kind === 'ad');
  const showInline = showAds && (adsMode === 'inline' || adsMode === 'all');

  const middleIndex =
    adsMode === 'all' && !hasMarkers && blocks.length > 3
      ? Math.floor(blocks.length / 2)
      : -1;

  const nodes: ReactNode[] = [];

  const ad = (key: string, variant: 'horizontal' | 'sidebar' = 'horizontal') => (
    <div key={key} className="my-2">
      <AdSenseBanner variant={variant} clientId={adSlot?.clientId} slotId={adSlot?.slotId} />
    </div>
  );

  if (showAds && (adsMode === 'top-bottom' || adsMode === 'all')) {
    nodes.push(ad('ad-top'));
  }

  blocks.forEach((block, index) => {
    if (middleIndex === index) nodes.push(ad(`ad-mid-${index}`));

    switch (block.kind) {
      case 'h2':
        nodes.push(
          <h2 key={`h2-${index}`} className="font-title text-headline-md mt-2">
            {inlineNodes(block.text, `h2-${index}`)}
          </h2>
        );
        break;
      case 'h3':
        nodes.push(
          <h3 key={`h3-${index}`} className="font-title text-title-lg mt-1">
            {inlineNodes(block.text, `h3-${index}`)}
          </h3>
        );
        break;
      case 'p':
        nodes.push(
          <p key={`p-${index}`} className="font-body text-body-md leading-relaxed">
            {inlineNodes(block.text, `p-${index}`)}
          </p>
        );
        break;
      case 'ul':
        nodes.push(
          <ul key={`ul-${index}`} className="flex flex-col gap-1.5 pl-1">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className="font-body text-body-md flex gap-2">
                <span aria-hidden="true" className="text-accent">
                  ·
                </span>
                <span>{inlineNodes(item, `li-${index}-${itemIndex}`)}</span>
              </li>
            ))}
          </ul>
        );
        break;
      case 'image':
        nodes.push(
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`img-${index}`}
            src={block.src}
            alt={block.alt}
            className="w-full rounded-lg border border-border-subtle"
            loading="lazy"
          />
        );
        break;
      case 'ad':
        if (showInline) nodes.push(ad(`ad-${index}`));
        break;
    }
  });

  if (showAds && (adsMode === 'top-bottom' || adsMode === 'all')) {
    nodes.push(ad('ad-bottom'));
  }

  return <div className={`flex flex-col gap-3 ${className ?? ''}`}>{nodes}</div>;
}
