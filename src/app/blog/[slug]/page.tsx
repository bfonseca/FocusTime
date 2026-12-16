import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { defaultLocale, isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { getPublishedBlogPost } from '@/lib/blog-content';
import { BlogPostView } from '@/components/blog/BlogPostView';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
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

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await currentLocale();
  const post = await getPublishedBlogPost(slug, locale);
  if (!post) return { title: `Artigo não encontrado · ${SITE_NAME}`, robots: { index: false } };

  const title = post.metaTitle || `${post.title} · ${SITE_NAME}`;
  const description = post.metaDescription || post.excerpt || undefined;
  const url = absoluteUrl(`/blog/${post.slug}`);
  const image = absoluteUrl(post.heroImage || DEFAULT_OG_IMAGE);

  return {
    title,
    description,
    keywords: post.keywords.length > 0 ? post.keywords : undefined,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      locale: localeToOpenGraph(locale),
      url,
      siteName: SITE_NAME,
      title,
      description,
      images: [{ url: image, alt: post.title }],
      publishedTime: post.updatedAt || undefined,
      modifiedTime: post.updatedAt || undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await currentLocale();
  const post = await getPublishedBlogPost(slug, locale);
  if (!post) notFound();

  const url = absoluteUrl(`/blog/${post.slug}`);
  const description = post.metaDescription || post.excerpt;
  const image = absoluteUrl(post.heroImage || DEFAULT_OG_IMAGE);
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description,
    image,
    url,
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    inLanguage: localeToLanguage(locale),
    datePublished: post.updatedAt || undefined,
    dateModified: post.updatedAt || undefined,
    author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: SITE_URL,
      logo: { '@type': 'ImageObject', url: absoluteUrl('/icon-512.png') },
    },
  };
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'focustime', item: SITE_URL },
      { '@type': 'ListItem', position: 2, name: 'Blog', item: absoluteUrl('/blog') },
      { '@type': 'ListItem', position: 3, name: post.title, item: url },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbLd) }}
      />
      <BlogPostView post={post} />
    </>
  );
}
