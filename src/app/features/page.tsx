import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { defaultLocale, isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { getPage } from '@/lib/site-content';
import { PageView } from '@/components/content/PageView';
import { FeaturesFallback } from '@/components/content/FeaturesFallback';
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

export async function generateMetadata(): Promise<Metadata> {
  const locale = await currentLocale();
  const page = await getPage('features', locale);
  const title = page?.metaTitle || `${page?.title ?? 'Funcionalidades'} · ${SITE_NAME}`;
  const description =
    page?.metaDescription ||
    page?.lead ||
    'Cronómetro, pomodoro, plano do dia, tarefas, relatórios e PWA — sem conta obrigatória.';
  const image = absoluteUrl(page?.heroImage || DEFAULT_OG_IMAGE);
  return {
    title,
    description,
    keywords: page?.keywords?.length ? page.keywords : undefined,
    alternates: { canonical: '/features' },
    openGraph: {
      type: 'article',
      locale: localeToOpenGraph(locale),
      url: absoluteUrl('/features'),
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
  const locale = await currentLocale();
  const page = await getPage('features', locale);
  if (page) {
    const url = absoluteUrl('/features');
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
