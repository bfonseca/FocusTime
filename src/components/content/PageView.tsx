'use client';

import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { ContentBody } from '@/components/content/ContentBody';
import { useSiteConfig } from '@/components/providers/site-config-provider';
import { useIsPaidUser } from '@/lib/use-session';
import type { PageConfig } from '@/lib/content-schema';

const WIDTH: Record<PageConfig['style'], string> = {
  standard: 'max-w-3xl',
  wide: 'max-w-none',
  centered: 'max-w-2xl mx-auto text-center',
  hero: 'max-w-3xl',
};

export function PageView({ page }: { page: PageConfig }) {
  const siteConfig = useSiteConfig();
  const { isPaid } = useIsPaidUser();
  const showAds =
    !isPaid && siteConfig.blocks.ads !== false && siteConfig.ads.banner.enabled !== false;

  return (
    <PageShell>
      {page.style === 'hero' && page.coverImage ? (
        <div className="relative rounded-lg overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={page.coverImage}
            alt=""
            className="w-full h-[240px] lg:h-[320px] object-cover"
            loading="eager"
          />
          <div className="absolute inset-0 flex items-end p-4 lg:p-6 bg-gradient-to-t from-black/70 to-transparent">
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-white text-balance">
              {page.title}
            </h1>
          </div>
        </div>
      ) : (
        <header className={`flex flex-col gap-2 pt-1 ${WIDTH[page.style]}`}>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
            {page.title}
          </h1>
          {page.lead && <p className="font-body text-body-lg text-muted">{page.lead}</p>}
        </header>
      )}

      {page.style !== 'hero' && page.coverImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={page.coverImage}
          alt=""
          className={`w-full rounded-lg border border-border-subtle ${WIDTH[page.style]}`}
          loading="lazy"
        />
      )}

      {page.style === 'hero' && page.lead && (
        <p className={`font-body text-body-lg text-muted ${WIDTH[page.style]}`}>{page.lead}</p>
      )}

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

      {page.gallery.length > 0 && (
        <section className={`grid grid-cols-2 md:grid-cols-3 gap-2 ${WIDTH[page.style]}`}>
          {page.gallery.map((src) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt=""
              loading="lazy"
              className="w-full h-40 object-cover rounded-lg border border-border-subtle"
            />
          ))}
        </section>
      )}

      {page.menu === 'none' && (
        <Link href="/" className="font-label text-[11px] text-muted">
          ← focustime
        </Link>
      )}
    </PageShell>
  );
}
