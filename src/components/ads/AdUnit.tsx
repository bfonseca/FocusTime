'use client';

import { useEffect, useRef, useState } from 'react';
import type { AdSlotConfig } from '@/lib/content-schema';

type Ratio = '21:9' | '16:9' | '1:1';

interface AdUnitProps {
  slot?: AdSlotConfig | null;
  ratio?: Ratio;
  className?: string;
}

function ratioNumber(ratio: string): number {
  const [w, h] = ratio.split(':').map(Number);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return 21 / 9;
  return w / h;
}

/**
 * Caixa de anúncio AdSense responsiva:
 * - uma única unidade responsiva por zona (sem duplicar unidades para esconder);
 * - reserva espaço com `min-height` (não altura fixa/overflow escondido), para
 *   nunca cortar anúncios mais altos e minimizar CLS;
 * - carregamento lazy quando se aproxima do viewport;
 * - etiqueta \"Publicidade\" e slot/placement/formato vindos da administração.
 */
export function AdUnit({ slot, ratio = '21:9', className = '' }: AdUnitProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const insRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [minHeight, setMinHeight] = useState<number | null>(null);
  const pushedKey = useRef('');
  const effectiveRatio = slot?.ratio ?? ratio;
  const aspect = ratioNumber(effectiveRatio);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || visible) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  // Reserva espaço proporcional à largura real do contentor, usando min-height
  // (o anúncio pode crescer se o AdSense servir uma altura maior).
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const update = () => {
      const width = el.clientWidth;
      setMinHeight(width > 0 ? Math.round(width / aspect) : null);
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [aspect]);

  useEffect(() => {
    if (!visible) return;
    if (!slot?.clientId || !slot?.slotId) return;
    const host = insRef.current;
    if (!host) return;

    const key = `${slot.clientId}|${slot.slotId}|${slot.format ?? 'auto'}`;
    if (pushedKey.current === key) return;

    if (!document.querySelector('script[data-adsense-script="true"]')) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(slot.clientId)}`;
      script.setAttribute('data-adsense-script', 'true');
      document.head.appendChild(script);
    }

    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle';
    ins.style.display = 'block';
    ins.style.width = '100%';
    ins.setAttribute('data-ad-client', slot.clientId);
    ins.setAttribute('data-ad-slot', slot.slotId);
    ins.setAttribute('data-ad-format', slot.format || 'auto');
    ins.setAttribute('data-full-width-responsive', 'true');
    host.innerHTML = '';
    host.appendChild(ins);

    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      /* AdSense bloqueado */
    }
    pushedKey.current = key;
  }, [visible, slot?.clientId, slot?.slotId, slot?.format]);

  if (!slot?.clientId || !slot?.slotId) return null;

  return (
    <div ref={boxRef} className={`ad-unit ${className}`} data-ratio={effectiveRatio} aria-label="Publicidade">
      <span className="ad-unit-label">Publicidade</span>
      <div
        className="ad-unit-frame"
        style={
          minHeight != null
            ? { minHeight: `${minHeight}px` }
            : { aspectRatio: effectiveRatio.replace(':', ' / ') }
        }
      >
        <div ref={insRef} className="ad-unit-ins" />
      </div>
    </div>
  );
}

export default AdUnit;
