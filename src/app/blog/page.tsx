import type { Metadata } from 'next';
import { dictionaries } from '@/i18n/dictionaries';
import { getPublishedBlogPosts } from '@/lib/blog-content';
import { getServerLocale } from '@/lib/locale-server';
import { BlogList } from '@/components/blog/BlogList';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  absoluteUrl,
  alternatesFor,
  localizedUrl,
  localeToLanguage,
  localeToOpenGraph,
  serializeJsonLd,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const dict = dictionaries[locale];
  const title = `${dict['blog.title']} · ${SITE_NAME}`;
  const description = dict['blog.lead'];
  return {
    title,
    description,
    alternates: alternatesFor('/blog', locale),
    openGraph: {
      type: 'website',
      locale: localeToOpenGraph(locale),
      url: localizedUrl('/blog', locale),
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
  const locale = await getServerLocale();
  const posts = await getPublishedBlogPosts(locale);
  const blogUrl = localizedUrl('/blog', locale);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: `${dictionaries[locale]['blog.title']} · ${SITE_NAME}`,
    url: blogUrl,
    inLanguage: localeToLanguage(locale),
    blogPost: posts.map((post) => ({
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.excerpt,
      url: localizedUrl(`/blog/${post.slug}`, locale),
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
