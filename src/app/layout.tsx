import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  absoluteUrl,
  localeToLanguage,
  serializeJsonLd,
} from '@/lib/seo';
import { getServerLocale } from '@/lib/locale-server';

const DEFAULT_DESCRIPTION =
  'Gestão de tempo focada. Pomodoro, cronómetro, tarefas, projetos e planificação — sem conta obrigatória.';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: SITE_NAME,
  title: 'focustime — Uma coisa de cada vez',
  description: DEFAULT_DESCRIPTION,
  keywords: [
    'pomodoro',
    'timer',
    'cronómetro',
    'produtividade',
    'gestão de tempo',
    'foco',
    'plano do dia',
    'tarefas',
  ],
  authors: [{ name: 'focustime', url: SITE_URL }],
  creator: 'focustime',
  publisher: 'focustime',
  category: 'productivity',
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large' },
  },
  openGraph: {
    type: 'website',
    locale: 'pt_PT',
    url: SITE_URL,
    title: 'focustime — Uma coisa de cada vez',
    description: DEFAULT_DESCRIPTION,
    siteName: 'focustime',
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        alt: 'focustime — cronómetro, pomodoro e plano do dia',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'focustime',
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'focustime',
    // black-translucent: o conteúdo estende-se sob a barra de estado.
    // A compensação é feita em CSS com --safe-area-top.
    statusBarStyle: 'black-translucent',
  },
  formatDetection: { telephone: false },
  other: {
    // Safari < 17 ainda só reconhece a variante legada para abrir em standalone
    'apple-mobile-web-app-capable': 'yes',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F5F5F5' },
    { media: '(prefers-color-scheme: dark)', color: '#141414' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getServerLocale();
  const siteDescription =
    locale === 'en'
      ? 'Focused time management. Pomodoro, stopwatch, tasks, projects and planning — no account required.'
      : DEFAULT_DESCRIPTION;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: absoluteUrl('/icon-512.png') },
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        url: SITE_URL,
        name: SITE_NAME,
        description: siteDescription,
        inLanguage: localeToLanguage(locale),
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
      {
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        applicationCategory: 'ProductivityApplication',
        operatingSystem: 'Web',
        url: SITE_URL,
        description: siteDescription,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        publisher: { '@id': `${SITE_URL}/#organization` },
      },
    ],
  };
  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="min-h-screen" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <Providers initialLocale={locale}>{children}</Providers>
      </body>
    </html>
  );
}