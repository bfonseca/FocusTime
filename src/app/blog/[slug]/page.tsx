'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PageShell } from '@/components/ui/PageShell';
import { useI18n } from '@/components/providers/i18n-provider';

interface Post {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
}

export default function BlogPostPage() {
  const { t } = useI18n();
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;
  const [post, setPost] = useState<Post | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    fetch(`/api/blog?slug=${encodeURIComponent(String(slug))}`, { cache: 'no-store' })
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
  }, [slug]);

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
        <article className="flex flex-col gap-3 max-w-2xl">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
            {post.title}
          </h1>
          {post.excerpt && <p className="font-body text-body-lg text-muted">{post.excerpt}</p>}
          <div className="flex flex-col gap-3">
            {post.body
              .split(/\n{2,}/)
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index} className="font-body text-body-md leading-relaxed">
                  {paragraph}
                </p>
              ))}
          </div>
        </article>
      )}
    </PageShell>
  );
}
