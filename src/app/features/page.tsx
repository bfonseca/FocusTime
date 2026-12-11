import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { defaultLocale, isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { getPage } from '@/lib/site-content';
import { PageView } from '@/components/content/PageView';
import { FeaturesFallback } from '@/components/content/FeaturesFallback';

export const dynamic = 'force-dynamic';

async function currentLocale() {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return value && isLocale(value) ? value : defaultLocale;
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage('features', await currentLocale());
  return { title: `${page?.title ?? 'Funcionalidades'} · focustime` };
}

/** A página vive na administração (type=page, key=features); o layout fixo é só o fallback. */
export default async function FeaturesPage() {
  const page = await getPage('features', await currentLocale());
  if (page) return <PageView page={page} />;
  return <FeaturesFallback />;
}
