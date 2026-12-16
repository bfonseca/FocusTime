import type { Metadata } from 'next';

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
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
