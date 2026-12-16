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
  const adSlots = useAdSlots();
  const sidebarSlot = findSlot(adSlots, 'sidebar');
  const showAds =
    !isPaid && siteConfig.blocks.ads !== false && siteConfig.ads.banner.enabled !== false;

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
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
            {page.title}
          </h1>
          {page.lead && <p className="font-body text-body-lg text-muted">{page.lead}</p>}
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

        {page.menu === 'none' && (
          <Link href="/" className="font-label text-[11px] text-muted">
            ← focustime
          </Link>
        )}
      </ContentLayout>
    </PageShell>
  );
}
