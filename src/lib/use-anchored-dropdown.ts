'use client';

import { useCallback, useEffect, useState, type RefObject } from 'react';

export interface AnchoredDropdownStyle {
  position: 'fixed';
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  zIndex: number;
}

let fixedProbe: HTMLDivElement | null = null;

/**
 * Descobre o desvio entre as coordenadas de `getBoundingClientRect()` e as
 * coordenadas usadas por `position: fixed`.
 *
 * No iOS Safari (com teclado aberto) `getBoundingClientRect()` é relativo ao
 * visual viewport, enquanto `position: fixed` é relativo ao layout viewport;
 * no Chrome/desktop coincidem. Um probe fixo em (0,0) mede esse desvio em
 * qualquer browser, sem sniffing de user-agent.
 */
function getFixedCalibration() {
  if (typeof document === 'undefined') return { x: 0, y: 0 };
  const root = document.fullscreenElement ?? document.body;
  if (!fixedProbe || !fixedProbe.isConnected || fixedProbe.parentElement !== root) {
    if (fixedProbe?.parentElement) fixedProbe.parentElement.removeChild(fixedProbe);
    fixedProbe = document.createElement('div');
    fixedProbe.setAttribute('aria-hidden', 'true');
    fixedProbe.style.cssText =
      'position:fixed;top:0;left:0;width:1px;height:1px;visibility:hidden;pointer-events:none;z-index:-2147483648;';
    root.appendChild(fixedProbe);
  }
  const rect = fixedProbe.getBoundingClientRect();
  return { x: rect.left, y: rect.top };
}

/**
 * Posiciona um dropdown em `position: fixed` (para usar em portal) junto ao
 * campo âncora. Tem em conta o VisualViewport (teclado mobile), calibra a
 * diferença visual/layout viewport (iOS), abre para cima quando não há espaço
 * em baixo e mantém-se dentro do ecrã em mobile/tablet.
 *
 * O cálculo corre em requestAnimationFrame enquanto o menu está aberto para
 * acompanhar scroll suave, animação do teclado e pans do visual viewport.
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
    if (!anchor || typeof window === 'undefined') return;
    const box = anchor.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) return;

    const vv = window.visualViewport;
    const cal = getFixedCalibration();

    // Converte o rect (coordenadas do visual viewport em iOS) para coordenadas
    // de `position: fixed` (layout viewport), usando o probe calibrado.
    const boxTop = box.top - cal.y;
    const boxBottom = box.bottom - cal.y;
    const boxLeft = box.left - cal.x;
    const boxRight = box.right - cal.x;

    const visibleLeft = vv?.offsetLeft ?? 0;
    const visibleTop = vv?.offsetTop ?? 0;
    const viewportWidth = vv?.width ?? window.innerWidth;
    const viewportHeight = vv?.height ?? window.innerHeight;
    const visibleRight = visibleLeft + viewportWidth;
    const visibleBottom = visibleTop + viewportHeight;
    const layoutHeight = document.documentElement.clientHeight;

    const width = Math.min(
      Math.max(boxRight - boxLeft, minWidth),
      Math.max(160, viewportWidth - 16)
    );

    let left =
      align === 'end'
        ? boxRight - width
        : align === 'center'
          ? boxLeft + (boxRight - boxLeft) / 2 - width / 2
          : boxLeft;
    left = Math.max(visibleLeft + 8, Math.min(left, visibleRight - width - 8));

    const spaceBelow = visibleBottom - boxBottom - gap - 8;
    const spaceAbove = boxTop - visibleTop - gap - 8;
    const openUp = spaceBelow < 160 && spaceAbove > spaceBelow;

    const available = Math.max(80, openUp ? spaceAbove : spaceBelow);
    const limit = Math.round(Math.min(maxHeight, available));

    const next: AnchoredDropdownStyle = openUp
      ? {
          position: 'fixed',
          // Ancorado pela base: fica sempre colado ao topo do campo.
          bottom: Math.round(layoutHeight - (boxTop - gap)),
          left: Math.round(left),
          width: Math.round(width),
          maxHeight: limit,
          zIndex,
        }
      : {
          position: 'fixed',
          top: Math.round(
            Math.min(boxBottom + gap, Math.max(visibleTop, visibleBottom - limit - 8))
          ),
          left: Math.round(left),
          width: Math.round(width),
          maxHeight: limit,
          zIndex,
        };

    setStyle((prev) =>
      prev &&
      prev.top === next.top &&
      prev.bottom === next.bottom &&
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
    let raf = 0;
    const tick = () => {
      update();
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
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
