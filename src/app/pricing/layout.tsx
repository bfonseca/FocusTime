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
  const title = locale === 'en' ? 'Pricing · focustime' : 'Preços · focustime';
  const description =
    locale === 'en'
      ? 'focustime plans: Free, Personal, Personal+, Teams and Teams+. Timer, pomodoro, tasks and planning.'
      : 'Planos do focustime: Grátis, Pessoal, Pessoal+, Equipas e Equipas+. Cronómetro, pomodoro, tarefas e planificação.';
  return {
    title,
    description,
    alternates: alternatesFor('/pricing', locale),
    openGraph: {
      type: 'website',
      locale: localeToOpenGraph(locale),
      url: localizedUrl('/pricing', locale),
      title,
      description,
      images: [{ url: DEFAULT_OG_IMAGE, alt: 'focustime — planos' }],
    },
  };
}

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
