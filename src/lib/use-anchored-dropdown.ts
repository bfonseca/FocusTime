'use client';

import { useCallback, useEffect, useState, type RefObject } from 'react';

export interface AnchoredDropdownStyle {
  position: 'fixed';
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  zIndex: number;
}

/**
 * Posiciona um dropdown em `position: fixed` (para usar em portal) relativo ao
 * campo âncora. Tem em conta o VisualViewport (teclado mobile), abre para cima
 * quando não há espaço em baixo e mantém-se dentro do ecrã em mobile/tablet.
 */
export function useAnchoredDropdown({
  open,
  anchorRef,
  menuRef,
  gap = 6,
  minWidth = 220,
  maxHeight = 224,
  zIndex = 200,
  align = 'start',
}: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  menuRef: RefObject<HTMLElement | null>;
  gap?: number;
  minWidth?: number;
  maxHeight?: number;
  zIndex?: number;
  align?: 'start' | 'end' | 'center';
}): AnchoredDropdownStyle | null {
  const [style, setStyle] = useState<AnchoredDropdownStyle | null>(null);

  const update = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const box = anchor.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return;

    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    const viewportLeft = vv?.offsetLeft ?? 0;
    const viewportTop = vv?.offsetTop ?? 0;
    const viewportWidth = vv?.width ?? window.innerWidth;
    const viewportHeight = vv?.height ?? window.innerHeight;
    const viewportRight = viewportLeft + viewportWidth;
    const viewportBottom = viewportTop + viewportHeight;

    const width = Math.min(
      Math.max(box.width, minWidth),
      Math.max(160, viewportWidth - 16)
    );

    let left =
      align === 'end'
        ? box.right - width
        : align === 'center'
          ? box.left + box.width / 2 - width / 2
          : box.left;
    left = Math.max(viewportLeft + 8, Math.min(left, viewportRight - width - 8));

    const spaceBelow = viewportBottom - box.bottom - gap - 8;
    const spaceAbove = box.top - viewportTop - gap - 8;
    const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;

    const available = Math.max(80, openUp ? spaceAbove : spaceBelow);
    const limit = Math.min(maxHeight, available);
    const measured = menuRef.current?.scrollHeight ?? 0;
    const height = Math.min(measured > 0 ? measured : limit, limit);

    let top = openUp ? box.top - height - gap : box.bottom + gap;
    // Mantém o menu dentro da área visível (inclui teclado mobile).
    top = Math.max(viewportTop + 8, Math.min(top, viewportBottom - height - 8));

    const next: AnchoredDropdownStyle = {
      position: 'fixed',
      top: Math.round(top),
      left: Math.round(left),
      width: Math.round(width),
      maxHeight: Math.round(limit),
      zIndex,
    };
    setStyle((prev) =>
      prev &&
      prev.top === next.top &&
      prev.left === next.left &&
      prev.width === next.width &&
      prev.maxHeight === next.maxHeight &&
      prev.zIndex === next.zIndex
        ? prev
        : next
    );
  }, [align, anchorRef, gap, maxHeight, menuRef, minWidth, zIndex]);

  useEffect(() => {
    if (!open) {
      setStyle(null);
      return;
    }
    update();
    const raf = window.requestAnimationFrame(update);
    const onChange = () => update();
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    window.addEventListener('scroll', onChange, true);
    const vv = window.visualViewport;
    vv?.addEventListener('resize', onChange);
    vv?.addEventListener('scroll', onChange);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
      window.removeEventListener('scroll', onChange, true);
      vv?.removeEventListener('resize', onChange);
      vv?.removeEventListener('scroll', onChange);
    };
  }, [open, update]);

  return style;
}

/** Rola o campo para o centro quando o teclado mobile abre (evita ficar tapado). */
export function revealInputOnMobile(input: HTMLElement | null) {
  if (!input || typeof window === 'undefined') return;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  if (!coarse) return;
  window.setTimeout(() => {
    try {
      input.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    } catch {
      try {
        input.scrollIntoView();
      } catch {
        // ignore
      }
    }
  }, 260);
}
