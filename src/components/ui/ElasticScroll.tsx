'use client';

import { useEffect } from 'react';

const MAX_OFFSET = 110;
const RELEASE_DELAY = 110;
const RELEASE_MS = 460;

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function edgeState(el: HTMLElement | null) {
  if (!el || el === document.documentElement || el === document.body) {
    const scrolled = window.scrollY;
    const doc = document.documentElement;
    return {
      atTop: scrolled <= 0,
      atBottom: scrolled + window.innerHeight >= doc.scrollHeight - 1,
    };
  }
  return {
    atTop: el.scrollTop <= 0,
    atBottom: el.scrollTop + el.clientHeight >= el.scrollHeight - 1,
  };
}

function canScroll(el: HTMLElement, deltaY: number) {
  const { scrollTop, scrollHeight, clientHeight } = el;
  if (scrollHeight <= clientHeight + 1) return false;
  return deltaY < 0 ? scrollTop > 0 : scrollTop + clientHeight < scrollHeight - 1;
}

/** Encontra o contentor rolável mais próximo (excluindo o próprio limite). */
function findScroller(target: EventTarget | null, stopAt?: HTMLElement | null): HTMLElement | null {
  let el = target instanceof Element ? (target as HTMLElement) : null;
  while (el && el !== document.body && el !== stopAt?.parentElement) {
    const overflowY = getComputedStyle(el).overflowY;
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

function createBouncer(content: HTMLElement) {
  let offset = 0;
  let releaseTimer: number | null = null;
  let clearTimer: number | null = null;

  // escrita directa (o browser já coalesce): não depende de rAF, que é
  // suspenso em separadores em segundo plano e atrasaria o efeito.
  const paint = () => {
    content.style.transform = `translate3d(0, ${offset.toFixed(2)}px, 0)`;
  };

  // ao terminar a transição, limpa o transform (evita deixar um containing
  // block permanente para os elementos fixed)
  const clearOnTransitionEnd = () => {
    content.removeEventListener('transitionend', clearOnTransitionEnd);
    if (offset === 0) {
      content.style.transform = '';
      content.classList.remove('elastic-release');
    }
  };

  return {
    push(delta: number) {
      if (releaseTimer) {
        window.clearTimeout(releaseTimer);
        releaseTimer = null;
      }
      if (clearTimer) {
        window.clearTimeout(clearTimer);
        clearTimer = null;
      }
      content.classList.remove('elastic-release');
      // resistência cresce com o deslocamento (elástico, não linear)
      const room = 1 - Math.min(Math.abs(offset) / MAX_OFFSET, 1) * 0.85;
      const next = offset + delta * 0.55 * Math.max(room, 0.12);
      offset = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, next));
      paint();
    },
    release() {
      if (releaseTimer) window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(() => {
        releaseTimer = null;
        content.classList.add('elastic-release');
        offset = 0;
        paint();
        content.addEventListener('transitionend', clearOnTransitionEnd);
        clearTimer = window.setTimeout(() => {
          clearTimer = null;
          content.classList.remove('elastic-release');
          content.style.transform = '';
        }, RELEASE_MS);
      }, RELEASE_DELAY);
    },
    cancel() {
      if (releaseTimer) window.clearTimeout(releaseTimer);
      releaseTimer = null;
    },
  };
}

/**
 * Reproduz o "rubber band" do iOS em qualquer scroll:
 * - a página (window) faz o body/shell saltitar;
 * - qualquer bloco com [data-elastic] faz o mesmo dentro do próprio bloco.
 * Em iOS não é aplicado a toque, porque o sistema já faz o bounce nativo.
 */
export function ElasticScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const shell = document.getElementById('app-shell');
    const bouncers = new WeakMap<HTMLElement, ReturnType<typeof createBouncer>>();

    const getBouncer = (el: HTMLElement) => {
      let b = bouncers.get(el);
      if (!b) {
        b = createBouncer(el);
        bouncers.set(el, b);
      }
      return b;
    };

    const pageBouncer = () => (shell ? getBouncer(shell) : null);

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) return;
      const delta = event.deltaY;
      if (!delta) return;

      const box = (event.target as Element | null)?.closest?.('[data-elastic]') as HTMLElement | null;

      if (box) {
        const inner = findScroller(event.target, box);
        if (inner && inner !== box && canScroll(inner, delta)) return;
        const { atTop, atBottom } = edgeState(box);
        if ((delta < 0 && atTop) || (delta > 0 && atBottom)) {
          event.preventDefault();
          const b = getBouncer(box);
          b.push(-delta);
          b.release();
        }
        return;
      }

      const inner = findScroller(event.target, shell);
      if (inner && canScroll(inner, delta)) return;

      const { atTop, atBottom } = edgeState(null);
      if ((delta < 0 && atTop) || (delta > 0 && atBottom)) {
        const b = pageBouncer();
        if (!b) return;
        event.preventDefault();
        b.push(-delta);
        b.release();
      }
    };

    let touchY = 0;
    let touchBox: HTMLElement | null = null;
    let touchBouncer: ReturnType<typeof createBouncer> | null = null;

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      touchY = event.touches[0].clientY;
      touchBox = (event.target as Element | null)?.closest?.('[data-elastic]') as HTMLElement | null;
      touchBouncer = touchBox ? getBouncer(touchBox) : null;
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const y = event.touches[0].clientY;
      const delta = y - touchY;
      touchY = y;
      if (!delta) return;

      const scroller = touchBox ?? shell;
      if (!scroller) return;

      const inner = findScroller(event.target, touchBox ?? null);
      if (inner && inner !== scroller && canScroll(inner, -delta)) return;

      // delta > 0 => dedo desce => conteúdo desce (scroll para o topo)
      const { atTop, atBottom } = edgeState(touchBox ?? null);
      const pulling = delta > 0 ? atTop : atBottom;
      if (!pulling) return;

      // com a caixa a saltar, o contentor emulado passa a rolar nativamente
      event.preventDefault();
      const b = touchBox ? touchBouncer : pageBouncer();
      if (!b) return;
      b.push(delta);
      b.release();
    };

    const handleTouchEnd = () => {
      const b = touchBox ? touchBouncer : pageBouncer();
      if (b) b.release();
      touchBox = null;
      touchBouncer = null;
    };

    const supportsTouchBounce = !isIOS();

    window.addEventListener('wheel', handleWheel, { passive: false });
    if (supportsTouchBounce) {
      window.addEventListener('touchstart', handleTouchStart, { passive: true });
      window.addEventListener('touchmove', handleTouchMove, { passive: false });
      window.addEventListener('touchend', handleTouchEnd, { passive: true });
      window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    }

    return () => {
      window.removeEventListener('wheel', handleWheel);
      if (supportsTouchBounce) {
        window.removeEventListener('touchstart', handleTouchStart);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleTouchEnd);
        window.removeEventListener('touchcancel', handleTouchEnd);
      }
      if (shell) {
        shell.style.transform = '';
        shell.classList.remove('elastic-release');
      }
    };
  }, []);

  return null;
}
