'use client';

import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { ContentLayout } from '@/components/ui/ContentLayout';
import { AdUnit } from '@/components/ads/AdUnit';
import { SecondaryNav } from '@/components/content/SecondaryNav';
import { useAdSlots, findSlot } from '@/lib/use-ad-slots';
import { ContentBody } from '@/components/content/ContentBody';
import { useSiteConfig } from '@/components/providers/site-config-provider';
import { useIsPaidUser } from '@/lib/use-session';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';
import type { PageConfig } from '@/lib/content-schema';

const WIDTH: Record<PageConfig['style'], string> = {
  standard: 'max-w-3xl',
  wide: 'max-w-none',
  centered: 'max-w-2xl mx-auto text-center',
  hero: 'max-w-3xl',
};

export function PageView({ page }: { page: PageConfig }) {
  const { locale } = useI18n();
  const siteConfig = useSiteConfig();
  const { isPaid } = useIsPaidUser();
  const adSlots = useAdSlots();
  const sidebarSlot = findSlot(adSlots, 'sidebar');
  const showAds =
    !isPaid && siteConfig.blocks.ads !== false && siteConfig.ads.banner.enabled !== false;
  const hero = page.heroImage || '';
  const gallery = page.gallery ?? [];

  return (
    <PageShell>
      <ContentLayout
        aside={
          <>
            <AdUnit slot={showAds ? sidebarSlot : null} ratio="16:9" />
            <SecondaryNav />
          </>
        }
      >
        <header className={`flex flex-col gap-2 pt-1 ${WIDTH[page.style]}`}>
          {hero && page.style === 'hero' ? (
            <div className="relative w-full min-h-[240px] max-h-[440px] aspect-[21/9] rounded-xl overflow-hidden border border-[color:var(--border-subtle)]">
              <img
                src={hero}
                alt={page.title}
                className="absolute inset-0 w-full h-full object-cover"
                loading="eager"
                decoding="async"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
              <div className="relative z-10 h-full p-4 sm:p-6 flex flex-col justify-end gap-2 text-white">
                <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
                  {page.title}
                </h1>
                {page.lead && <p className="font-body text-body-lg text-white/85">{page.lead}</p>}
              </div>
            </div>
          ) : (
            <>
              <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
                {page.title}
              </h1>
              {page.lead && <p className="font-body text-body-lg text-muted">{page.lead}</p>}
              {hero && (
                <img
                  src={hero}
                  alt={page.title}
                  className="mt-2 w-full rounded-xl border border-[color:var(--border-subtle)] object-cover max-h-[420px]"
                  loading="eager"
                  decoding="async"
                />
              )}
            </>
          )}
        </header>

        <article className={WIDTH[page.style]}>
          <ContentBody
            body={page.body}
            showAds={showAds}
            adsMode={page.ads}
            adSlot={{
              clientId: siteConfig.ads.banner.clientId,
              slotId: siteConfig.ads.banner.slotId,
            }}
          />
        </article>

        {gallery.length > 0 && (
          <section
            aria-label="Galeria"
            className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${WIDTH[page.style]}`}
          >
            {gallery.map((src, index) => (
              <img
                key={`${src}-${index}`}
                src={src}
                alt={`${page.title} — imagem ${index + 1}`}
                className="w-full rounded-lg border border-[color:var(--border-subtle)] object-cover"
                loading="lazy"
                decoding="async"
              />
            ))}
          </section>
        )}

        {page.menu === 'none' && (
          <Link href={localizeHref('/', locale)} className="font-label text-[11px] text-muted">
            ← focustime
          </Link>
        )}
      </ContentLayout>
    </PageShell>
  );
}
