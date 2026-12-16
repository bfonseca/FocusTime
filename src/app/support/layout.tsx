import type { Metadata } from 'next';
import { getServerLocale } from '@/lib/locale-server';
import {
  DEFAULT_OG_IMAGE,
  alternatesFor,
  localizedUrl,
  localeToOpenGraph,
} from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const title = locale === 'en' ? 'Support & FAQ · focustime' : 'Suporte e FAQ · focustime';
  const description =
    locale === 'en'
      ? 'Contact and frequently asked questions about focustime: plans, ads, privacy, account and usage.'
      : 'Contacto e perguntas frequentes do focustime: planos, publicidade, privacidade, conta e utilização.';
  return {
    title,
    description,
    alternates: alternatesFor('/support', locale),
    openGraph: {
      type: 'website',
      locale: localeToOpenGraph(locale),
      url: localizedUrl('/support', locale),
      title,
      description,
      images: [{ url: DEFAULT_OG_IMAGE, alt: 'focustime — suporte' }],
    },
  };
}

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
