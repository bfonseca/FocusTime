import type { Metadata } from 'next';
import { DEFAULT_OG_IMAGE } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Preços · focustime',
  description:
    'Planos do focustime: Grátis, Pessoal, Pessoal+, Equipas e Equipas+. Cronómetro, pomodoro, tarefas e planificação.',
  alternates: { canonical: '/pricing' },
  openGraph: {
    type: 'website',
    url: '/pricing',
    title: 'Preços · focustime',
    description:
      'Planos do focustime: Grátis, Pessoal, Pessoal+, Equipas e Equipas+. Cronómetro, pomodoro, tarefas e planificação.',
    images: [{ url: DEFAULT_OG_IMAGE, alt: 'focustime — planos' }],
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
