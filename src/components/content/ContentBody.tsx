'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AdUnit } from '@/components/ads/AdUnit';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';
import { transformContentAccordion } from '@/lib/content-accordion';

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
  /** 'faq': conteúdo FAQ legado (H3 = pergunta) sem H4/H5. */
  accordionMode?: 'h4' | 'faq';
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

function localizeHtmlLinks(html: string, locale: 'pt' | 'en'): string {
  if (locale !== 'en') return html;
  return html.replace(/href=(["'])(\/[^"']*)\1/gi, (match, quote: string, href: string) => {
    const localized = localizeHref(href, locale);
    return localized === href ? match : `href=${quote}${localized}${quote}`;
  });
}

export function ContentBody({
  body,
  showAds,
  adSlot,
  adsMode = 'none',
  accordionMode = 'h4',
  className,
}: ContentBodyProps) {
  const { locale } = useI18n();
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
    if (!root) return;

    const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-ad-block]'));
    if (!nodes.length) return;

    if (!showAds) {
      nodes.forEach((node) => {
        node.innerHTML = '';
      });
      return;
    }

    if (Object.keys(adSlots).length === 0) return;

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

      // O editor guarda uma proporção fixa; aqui convertemos em min-height
      // medido, para o anúncio responsivo poder crescer sem ser cortado.
      const ratioAttr = node.getAttribute('data-ratio') || '21:9';
      const [rw, rh] = ratioAttr.split(':').map(Number);
      node.style.aspectRatio = 'auto';
      if (Number.isFinite(rw) && Number.isFinite(rh) && rw > 0 && rh > 0) {
        const width = node.clientWidth;
        if (width > 0) node.style.minHeight = `${Math.round((width * rh) / rw)}px`;
      }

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
      ins.style.width = '100%';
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
  }, [adSlots, body, showAds]);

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

  const wrapperClass = `content-body ${showAds ? '' : 'ads-disabled'} ${className ?? ''}`;

  // Conteúdo rico (HTML produzido pelo editor WYSIWYG)
  if (looksLikeHtml(body)) {
    const html = transformContentAccordion(localizeHtmlLinks(scrub(body), locale), {
      faqLegacy: accordionMode === 'faq',
    });
    return (
      <div className={wrapperClass}>
        {showBanners && ad('ad-top')}
        <div
          className="content-rich"
          ref={contentRef}
          dangerouslySetInnerHTML={{ __html: html }}
        />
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
