import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { defaultLocale, isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { getPage } from '@/lib/site-content';
import { PageView } from '@/components/content/PageView';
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
  const page = await getPage(slug, locale);
  if (!page) return { title: SITE_NAME, robots: { index: false } };

  const title = page.metaTitle || `${page.title} · ${SITE_NAME}`;
  const description = page.metaDescription || page.lead || undefined;
  const url = absoluteUrl(`/${page.slug}`);
  const image = absoluteUrl(page.heroImage || DEFAULT_OG_IMAGE);

  return {
    title,
    description,
    keywords: page.keywords.length > 0 ? page.keywords : undefined,
    alternates: { canonical: `/${page.slug}` },
    openGraph: {
      type: 'article',
      locale: localeToOpenGraph(locale),
      url,
      siteName: SITE_NAME,
      title,
      description,
      images: [{ url: image, alt: page.title }],
      modifiedTime: page.updatedAt || undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default async function DynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await currentLocale();
  const page = await getPage(slug, locale);
  if (!page) notFound();

  const url = absoluteUrl(`/${page.slug}`);
  const description = page.metaDescription || page.lead;
  const image = absoluteUrl(page.heroImage || DEFAULT_OG_IMAGE);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: page.title,
    description,
    url,
    inLanguage: localeToLanguage(locale),
    primaryImageOfPage: image ? { '@type': 'ImageObject', url: image } : undefined,
    dateModified: page.updatedAt || undefined,
    isPartOf: { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PageView page={page} />
    </>
  );
}
