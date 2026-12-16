import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Suporte e FAQ · focustime',
  description:
    'Contacto e perguntas frequentes do focustime: planos, publicidade, privacidade, conta e utilização.',
  alternates: { canonical: '/support' },
  openGraph: {
    type: 'website',
    url: '/support',
    title: 'Suporte e FAQ · focustime',
    description:
      'Contacto e perguntas frequentes do focustime: planos, publicidade, privacidade, conta e utilização.',
  },
};

export default function SupportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
