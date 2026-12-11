'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/ui/PageShell';
import { ContentBody } from '@/components/content/ContentBody';
import { useI18n } from '@/components/providers/i18n-provider';
import { useSiteConfig } from '@/components/providers/site-config-provider';
import { useIsPaidUser } from '@/lib/use-session';

interface Post {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImage: string;
  gallery?: string[];
  ads: 'none' | 'inline' | 'top-bottom' | 'all';
}

export default function BlogPostPage() {
  const { t, locale } = useI18n();
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const siteConfig = useSiteConfig();
  const { isPaid } = useIsPaidUser();
  const [post, setPost] = useState<Post | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setPost(null);
    setMissing(false);
    fetch(`/api/blog?slug=${encodeURIComponent(String(slug))}&locale=${locale}`, {
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.post) setPost(data.post);
        else setMissing(true);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, locale]);

  const showAds =
    !isPaid && siteConfig.blocks.ads !== false && siteConfig.ads.banner.enabled !== false;

  return (
    <PageShell>
      <Link href="/blog" className="font-label text-[11px] text-muted">
        ← {t('blog.back')}
      </Link>

      {missing ? (
        <p className="font-body text-body-lg text-muted">404</p>
      ) : !post ? (
        <p className="font-body text-body-sm text-muted">…</p>
      ) : (
        <article className="flex flex-col gap-3 max-w-3xl">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
            {post.title}
          </h1>
          {post.excerpt && <p className="font-body text-body-lg text-muted">{post.excerpt}</p>}
          {post.coverImage && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.coverImage}
              alt=""
              className="w-full rounded-lg border border-border-subtle"
              loading="eager"
            />
          )}
          {post.gallery && post.gallery.length > 0 && (
            <section className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {post.gallery.map((src) => (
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

          <ContentBody
            body={post.body}
            showAds={showAds}
            adsMode={post.ads ?? 'none'}
            adSlot={{
              clientId: siteConfig.ads.banner.clientId,
              slotId: siteConfig.ads.banner.slotId,
            }}
          />
        </article>
      )}
    </PageShell>
  );
}
