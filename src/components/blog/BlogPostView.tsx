'use client';

import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { ContentLayout } from '@/components/ui/ContentLayout';
import { AdUnit } from '@/components/ads/AdUnit';
import { SecondaryNav } from '@/components/content/SecondaryNav';
import { useAdSlots, findSlot } from '@/lib/use-ad-slots';
import { ContentBody } from '@/components/content/ContentBody';
import { useI18n } from '@/components/providers/i18n-provider';
import { useSiteConfig } from '@/components/providers/site-config-provider';
import { useIsPaidUser } from '@/lib/use-session';
import type { PublishedBlogPost } from '@/lib/blog-content';
import { localizeHref } from '@/i18n/routing';

export function BlogPostView({ post }: { post: PublishedBlogPost }) {
  const { t, locale } = useI18n();
  const siteConfig = useSiteConfig();
  const { isPaid } = useIsPaidUser();
  const adSlots = useAdSlots();
  const sidebarSlot = findSlot(adSlots, 'sidebar');
  const showAds =
    !isPaid && siteConfig.blocks.ads !== false && siteConfig.ads.banner.enabled !== false;
  const gallery = post.gallery ?? [];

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
        <Link href={localizeHref('/blog', locale)} className="font-label text-[11px] text-muted">
          ← {t('blog.back')}
        </Link>

        <article className="flex flex-col gap-3">
          {post.heroImage && (
            <img
              src={post.heroImage}
              alt=""
              className="w-full max-h-[420px] object-cover rounded-xl border border-[color:var(--border-subtle)]"
              loading="eager"
              decoding="async"
            />
          )}
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
            {post.title}
          </h1>
          {post.excerpt && <p className="font-body text-body-lg text-muted">{post.excerpt}</p>}

          <ContentBody
            body={post.body}
            showAds={showAds}
            adsMode={post.ads ?? 'none'}
            adSlot={{
              clientId: siteConfig.ads.banner.clientId,
              slotId: siteConfig.ads.banner.slotId,
            }}
          />

          {gallery.length > 0 && (
            <section aria-label="Galeria" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {gallery.map((src, index) => (
                <img
                  key={`${src}-${index}`}
                  src={src}
                  alt={`${post.title} — imagem ${index + 1}`}
                  className="w-full rounded-lg border border-[color:var(--border-subtle)] object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </section>
          )}
        </article>
      </ContentLayout>
    </PageShell>
  );
}
