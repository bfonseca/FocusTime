import type { Metadata } from 'next';
import HomeClient from './HomeClient';
import { getServerLocale } from '@/lib/locale-server';
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_EN,
  alternatesFor,
  localizedUrl,
  localeToOpenGraph,
} from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const title =
    locale === 'en' ? 'focustime — One thing at a time' : 'focustime — Uma coisa de cada vez';
  const description =
    locale === 'en'
      ? 'Focused time management. Pomodoro, stopwatch, tasks, projects and planning — no account required.'
      : 'Gestão de tempo focada. Pomodoro, cronómetro, tarefas, projetos e planificação — sem conta obrigatória.';
  const image = locale === 'en' ? DEFAULT_OG_IMAGE_EN : DEFAULT_OG_IMAGE;
  return {
    title,
    description,
    alternates: alternatesFor('/', locale),
    openGraph: {
      type: 'website',
      locale: localeToOpenGraph(locale),
      url: localizedUrl('/', locale),
      title,
      description,
      images: [{ url: image, alt: 'focustime' }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export default function Page() {
  return <HomeClient />;
}
