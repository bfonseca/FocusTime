import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { defaultLocale, isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { getPage } from '@/lib/site-content';
import { PageView } from '@/components/content/PageView';

export const dynamic = 'force-dynamic';

async function currentLocale() {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return value && isLocale(value) ? value : defaultLocale;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPage(slug, await currentLocale());
  if (!page) return { title: 'focustime' };
  return {
    title: `${page.title} · focustime`,
    description: page.lead || undefined,
    alternates: { canonical: `/${page.slug}` },
  };
}

export default async function DynamicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await getPage(slug, await currentLocale());
  if (!page) notFound();
  return <PageView page={page} />;
}
