'use client';

import { useEffect, useRef, useState } from 'react';
import type { AdSlotConfig } from '@/lib/content-schema';

type Ratio = '21:9' | '16:9' | '1:1';

interface AdUnitProps {
  slot?: AdSlotConfig | null;
  ratio?: Ratio;
  className?: string;
}

/**
 * Caixa de anúncio com proporção reservada (evita CLS), etiqueta "Publicidade"
 * e carregamento lazy. Sem slot configurado não renderiza nada.
 */
export function AdUnit({ slot, ratio = '21:9', className = '' }: AdUnitProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const insRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const pushed = useRef(false);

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

  useEffect(() => {
    if (!visible || pushed.current) return;
    if (!slot?.clientId || !slot?.slotId) return;
    const host = insRef.current;
    if (!host) return;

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
    ins.style.height = '100%';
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
    pushed.current = true;
  }, [visible, slot?.clientId, slot?.slotId, slot?.format]);

  if (!slot?.clientId || !slot?.slotId) return null;

  return (
    <div ref={boxRef} className={`ad-unit ${className}`} data-ratio={ratio} aria-label="Publicidade">
      <span className="ad-unit-label">Publicidade</span>
      <div className="ad-unit-frame" style={{ aspectRatio: ratio.replace(':', ' / ') }}>
        <div ref={insRef} className="ad-unit-ins" />
      </div>
    </div>
  );
}

export default AdUnit;
