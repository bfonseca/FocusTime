import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { defaultLocale, isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { dictionaries } from '@/i18n/dictionaries';
import { getPublishedBlogPosts } from '@/lib/blog-content';
import { BlogList } from '@/components/blog/BlogList';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  absoluteUrl,
  localeToLanguage,
  localeToOpenGraph,
  serializeJsonLd,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

async function currentLocale() {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return value && isLocale(value) ? value : defaultLocale;
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  const dict = dictionaries[locale];
  const title = `${dict['blog.title']} · ${SITE_NAME}`;
  const description = dict['blog.lead'];
  return {
    title,
    description,
    alternates: { canonical: '/blog' },
    openGraph: {
      type: 'website',
      locale: localeToOpenGraph(locale),
      url: absoluteUrl('/blog'),
      siteName: SITE_NAME,
      title,
      description,
      images: [{ url: DEFAULT_OG_IMAGE, alt: 'focustime' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
  };
}

export default async function BlogPage() {
  const locale = await currentLocale();
  const posts = await getPublishedBlogPosts(locale);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: `${dictionaries[locale]['blog.title']} · ${SITE_NAME}`,
    url: absoluteUrl('/blog'),
    inLanguage: localeToLanguage(locale),
    blogPost: posts.map((post) => ({
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      url: absoluteUrl(`/blog/${post.slug}`),
      image: absoluteUrl(post.heroImage || DEFAULT_OG_IMAGE),
      dateModified: post.updatedAt || undefined,
    })),
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <BlogList posts={posts} />
    </>
  );
}
