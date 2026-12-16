import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublishedBlogPost } from '@/lib/blog-content';
import { getServerLocale } from '@/lib/locale-server';
import { BlogPostView } from '@/components/blog/BlogPostView';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  alternatesFor,
  localizedUrl,
  localeToLanguage,
  localeToOpenGraph,
  serializeJsonLd,
} from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getServerLocale();
  const post = await getPublishedBlogPost(slug, locale);
  if (!post) return { title: `Artigo não encontrado · ${SITE_NAME}`, robots: { index: false } };

  const basePath = `/blog/${post.slug}`;
  const title = post.metaTitle || `${post.title} · ${SITE_NAME}`;
  const description = post.metaDescription || post.excerpt || undefined;
  const url = localizedUrl(basePath, locale);
  const image = absoluteUrl(post.heroImage || DEFAULT_OG_IMAGE);

  return {
    title,
    description,
    keywords: post.keywords.length > 0 ? post.keywords : undefined,
    alternates: alternatesFor(basePath, locale),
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
  const locale = await getServerLocale();
  const post = await getPublishedBlogPost(slug, locale);
  if (!post) notFound();

  const basePath = `/blog/${post.slug}`;
  const url = localizedUrl(basePath, locale);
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
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Blog',
        item: localizedUrl('/blog', locale),
      },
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
