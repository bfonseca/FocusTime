'use client';

import Link from 'next/link';
import { PageShell } from '@/components/ui/PageShell';
import { ContentLayout } from '@/components/ui/ContentLayout';
import { AdUnit } from '@/components/ads/AdUnit';
import { SecondaryNav } from '@/components/content/SecondaryNav';
import { useAdSlots, findSlot } from '@/lib/use-ad-slots';
import { useI18n } from '@/components/providers/i18n-provider';
import { useSiteConfig } from '@/components/providers/site-config-provider';
import { useIsPaidUser } from '@/lib/use-session';
import type { PublishedBlogPost } from '@/lib/blog-content';
import { localizeHref } from '@/i18n/routing';

export function BlogList({ posts }: { posts: PublishedBlogPost[] }) {
  const { t, locale } = useI18n();
  const adSlots = useAdSlots();
  const siteConfig = useSiteConfig();
  const { isPaid } = useIsPaidUser();
  const sidebarSlot = findSlot(adSlots, 'sidebar');
  const showAds = !isPaid && siteConfig.blocks.ads !== false;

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
        <section className="flex flex-col gap-2 pt-1">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">
            {t('blog.title')}
          </h1>
          <p className="font-body text-body-lg text-muted">{t('blog.lead')}</p>
        </section>

        {posts.length === 0 ? (
          <p className="font-body text-body-sm text-muted">{t('blog.empty')}</p>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {posts.map((post) => (
              <article
                key={post.slug}
                className="surface-card rounded-lg overflow-hidden flex flex-col gap-2"
              >
                {post.heroImage && (
                  <Link href={localizeHref(`/blog/${post.slug}`, locale)} aria-hidden="true" tabIndex={-1}>
                    <img
                      src={post.heroImage}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="w-full aspect-[16/9] object-cover border-b border-[color:var(--border-subtle)]"
                    />
                  </Link>
                )}
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <h2 className="font-title text-title-sm">{post.title}</h2>
                  <p className="font-body text-body-sm text-muted">{post.excerpt}</p>
                  <Link
                    href={localizeHref(`/blog/${post.slug}`, locale)}
                    className="font-label text-[11px] text-accent mt-auto"
                  >
                    {t('blog.readMore')} →
                  </Link>
                </div>
              </article>
            ))}
          </section>
        )}
      </ContentLayout>
    </PageShell>
  );
}
