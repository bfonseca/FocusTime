'use client';

import type { CSSProperties, ReactNode } from 'react';
import { AdSenseBanner } from '@/components/ui/AdSenseBanner';

export interface AdSlotConfig {
  clientId?: string;
  slotId?: string;
}

export interface ImageAttrs {
  align?: 'left' | 'center' | 'right' | 'full';
  width?: number;
  wrap?: boolean;
}

interface ContentBodyProps {
  body: string;
  showAds: boolean;
  adSlot?: AdSlotConfig;
  /** top-bottom = topo e fundo; all = topo, meio (ou marcas) e fundo */
  adsMode?: 'none' | 'inline' | 'top-bottom' | 'all';
  className?: string;
}

export type Block =
  | { kind: 'h2'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'image'; src: string; alt: string; attrs: ImageAttrs }
  | { kind: 'ad' }
  | { kind: 'grid'; columns: number; images: { src: string; alt: string }[] }
  | { kind: 'split'; left: Block[]; right: Block[] };

const IMAGE_RE = /^!\[(.*?)\]\((.*?)\)(?:\{(.*?)\})?$/;
const AD_RE = /^\{\{\s*ad\s*\}\}$/;
const GRID_OPEN_RE = /^:::\s*grid\s*(\d)?\s*$/;
const SPLIT_OPEN_RE = /^:::\s*split\s*$/;

/** Negrito simples com **texto** dentro dos parágrafos e listas. */
function inlineNodes(text: string, keyPrefix: string): ReactNode[] {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return <strong key={`${keyPrefix}-${index}`}>{part.slice(2, -2)}</strong>;
      }
      return <span key={`${keyPrefix}-${index}`}>{part}</span>;
    });
}

function parseAttrs(raw?: string): ImageAttrs {
  const attrs: ImageAttrs = {};
  if (!raw) return attrs;
  raw.split(/[\s,]+/).forEach((pair) => {
    const [key, value] = pair.split('=');
    if (key === 'align' && ['left', 'center', 'right', 'full'].includes(value)) {
      attrs.align = value as ImageAttrs['align'];
    }
    if (key === 'width') {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) attrs.width = Math.min(100, Math.round(n));
    }
    if (key === 'wrap') attrs.wrap = value !== '0' && value !== 'false';
  });
  return attrs;
}

/** Mini-markup do editor: ## / ###, listas, imagens com {align,width,wrap}, {{ad}}, :::grid e :::split. */
export function parseContent(body: string): Block[] {
  const blocks: Block[] = [];
  const chunks = (body ?? '').replace(/\r\n/g, '\n').split(/\n{2,}/);

  const parseLines = (lines: string[]): Block[] => {
    const out: Block[] = [];
    let listBuffer: string[] = [];
    const flushList = () => {
      if (listBuffer.length > 0) {
        out.push({ kind: 'ul', items: listBuffer });
        listBuffer = [];
      }
    };

    for (const line of lines) {
      if (AD_RE.test(line)) {
        flushList();
        out.push({ kind: 'ad' });
        continue;
      }
      const image = line.match(IMAGE_RE);
      if (image) {
        flushList();
        out.push({ kind: 'image', alt: image[1] || '', src: image[2], attrs: parseAttrs(image[3]) });
        continue;
      }
      if (line.startsWith('### ')) {
        flushList();
        out.push({ kind: 'h3', text: line.slice(4) });
        continue;
      }
      if (line.startsWith('## ')) {
        flushList();
        out.push({ kind: 'h2', text: line.slice(3) });
        continue;
      }
      if (line.startsWith('- ')) {
        listBuffer.push(line.slice(2));
        continue;
      }
      flushList();
      out.push({ kind: 'p', text: line });
    }
    flushList();
    return out;
  };

  for (const chunk of chunks) {
    const lines = chunk.split('\n').map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    if (GRID_OPEN_RE.test(lines[0])) {
      const columns = Number(lines[0].match(GRID_OPEN_RE)?.[1] ?? 3);
      const images = lines
        .slice(1)
        .map((line) => line.match(IMAGE_RE))
        .filter((match): match is RegExpMatchArray => Boolean(match))
        .map((match) => ({ alt: match[1] || '', src: match[2] }));
      if (images.length > 0) {
        blocks.push({ kind: 'grid', columns: Math.min(4, Math.max(2, columns)), images });
      }
      continue;
    }

    if (SPLIT_OPEN_RE.test(lines[0])) {
      const inner = lines.filter((line) => line !== ':::');
      const separator = inner.indexOf('---');
      const left = separator >= 0 ? inner.slice(1, separator) : inner.slice(1);
      const right = separator >= 0 ? inner.slice(separator + 1) : [];
      blocks.push({ kind: 'split', left: parseLines(left), right: parseLines(right) });
      continue;
    }

    blocks.push(...parseLines(lines));
  }

  return blocks;
}

function ImageBlock({ block }: { block: Extract<Block, { kind: 'image' }> }) {
  const { align = 'center', width, wrap } = block.attrs;
  const float = wrap && (align === 'left' || align === 'right') ? align : undefined;

  const style: CSSProperties = {};
  if (width) style.width = `${width}%`;
  if (float) {
    style.float = float;
    style.margin = float === 'left' ? '0 1rem 0.5rem 0' : '0 0 0.5rem 1rem';
  }

  const placement =
    float || !align || align === 'full'
      ? ''
      : align === 'center'
        ? 'mx-auto block'
        : align === 'right'
          ? 'ml-auto block'
          : 'mr-auto block';

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={block.src}
      alt={block.alt}
      loading="lazy"
      style={style}
      className={`rounded-lg border border-border-subtle ${width ? '' : 'w-full'} ${placement}`}
    />
  );
}

function renderBlock(
  block: Block,
  index: number,
  showAds: boolean,
  adSlot?: AdSlotConfig
): ReactNode {
  switch (block.kind) {
    case 'h2':
      return (
        <h2 key={`h2-${index}`} className="font-title text-headline-md mt-2">
          {inlineNodes(block.text, `h2-${index}`)}
        </h2>
      );
    case 'h3':
      return (
        <h3 key={`h3-${index}`} className="font-title text-title-lg mt-1">
          {inlineNodes(block.text, `h3-${index}`)}
        </h3>
      );
    case 'p':
      return (
        <p key={`p-${index}`} className="font-body text-body-md leading-relaxed">
          {inlineNodes(block.text, `p-${index}`)}
        </p>
      );
    case 'ul':
      return (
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
    case 'image':
      return <ImageBlock key={`img-${index}`} block={block} />;
    case 'ad':
      return (
        <div key={`ad-${index}`} className="my-2">
          <AdSenseBanner clientId={adSlot?.clientId} slotId={adSlot?.slotId} />
        </div>
      );
    case 'grid':
      return (
        <div
          key={`grid-${index}`}
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(${block.columns}, minmax(0, 1fr))` }}
        >
          {block.images.map((image, imageIndex) => (
            <figure
              key={imageIndex}
              className="surface-card rounded-lg overflow-hidden m-0 flex flex-col"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.src}
                alt={image.alt}
                loading="lazy"
                className="w-full h-40 object-cover"
              />
              {image.alt && (
                <figcaption className="font-body text-body-sm text-muted px-3 py-2">
                  {image.alt}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      );
    case 'split':
      return (
        <div key={`split-${index}`} className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          <div className="surface-card rounded-lg p-4 flex flex-col gap-2">
            {block.left.map((child, childIndex) => renderBlock(child, childIndex, showAds, adSlot))}
          </div>
          <div className="surface-card rounded-lg p-4 flex flex-col gap-2">
            {block.right.map((child, childIndex) =>
              renderBlock(child, childIndex + 100, showAds, adSlot)
            )}
          </div>
        </div>
      );
  }
}

export function ContentBody({ body, showAds, adSlot, adsMode = 'none', className }: ContentBodyProps) {
  const blocks = parseContent(body ?? '');
  const hasMarkers = blocks.some((block) => block.kind === 'ad');
  const showInline = showAds && (adsMode === 'inline' || adsMode === 'all');

  const middleIndex =
    adsMode === 'all' && !hasMarkers && blocks.length > 3 ? Math.floor(blocks.length / 2) : -1;

  const nodes: ReactNode[] = [];

  const ad = (key: string) => (
    <div key={key} className="my-2">
      <AdSenseBanner clientId={adSlot?.clientId} slotId={adSlot?.slotId} />
    </div>
  );

  if (showAds && (adsMode === 'top-bottom' || adsMode === 'all')) nodes.push(ad('ad-top'));

  blocks.forEach((block, index) => {
    if (middleIndex === index) nodes.push(ad(`ad-mid-${index}`));
    if (block.kind === 'ad') {
      if (showInline) nodes.push(renderBlock(block, index, showAds, adSlot));
      return;
    }
    nodes.push(renderBlock(block, index, showAds, adSlot));
  });

  if (showAds && (adsMode === 'top-bottom' || adsMode === 'all')) nodes.push(ad('ad-bottom'));

  return <div className={`content-body ${className ?? ''}`}>{nodes}</div>;
}
