import type { Metadata } from 'next';
import { getPage } from '@/lib/site-content';
import { PageView } from '@/components/content/PageView';
import { FeaturesFallback } from '@/components/content/FeaturesFallback';
import { getServerLocale } from '@/lib/locale-server';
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

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const page = await getPage('features', locale);
  const title = page?.metaTitle || `${page?.title ?? 'Funcionalidades'} · ${SITE_NAME}`;
  const description =
    page?.metaDescription ||
    page?.lead ||
    'Cronómetro, pomodoro, plano do dia, tarefas, relatórios e PWA — sem conta obrigatória.';
  const image = absoluteUrl(page?.heroImage || DEFAULT_OG_IMAGE);
  const url = localizedUrl('/features', locale);
  return {
    title,
    description,
    keywords: page?.keywords?.length ? page.keywords : undefined,
    alternates: alternatesFor('/features', locale),
    openGraph: {
      type: 'article',
      locale: localeToOpenGraph(locale),
      url,
      siteName: SITE_NAME,
      title,
      description,
      images: [{ url: image, alt: page?.title ?? 'Funcionalidades' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

/** A página vive na administração (type=page, key=features); o layout fixo é só o fallback. */
export default async function FeaturesPage() {
  const locale = await getServerLocale();
  const page = await getPage('features', locale);
  if (page) {
    const url = localizedUrl('/features', locale);
    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: page.title,
      description: page.metaDescription || page.lead,
      url,
      inLanguage: localeToLanguage(locale),
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: absoluteUrl(page.heroImage || DEFAULT_OG_IMAGE),
      },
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
  return <FeaturesFallback />;
}
