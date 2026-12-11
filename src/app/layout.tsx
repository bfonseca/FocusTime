import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: 'focustime — Uma coisa de cada vez',
  description: 'Gestão de tempo focada. Pomodoro, cronómetro, tarefas e relatórios.',
  keywords: ['pomodoro', 'timer', 'produtividade', 'gestão de tempo', 'foco'],
  authors: [{ name: 'focustime' }],
  creator: 'focustime',
  publisher: 'focustime',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'pt_PT',
    url: 'https://focustime.ileve.com.pt',
    title: 'focustime — Uma coisa de cada vez',
    description: 'Gestão de tempo focada. Pomodoro, cronómetro, tarefas e relatórios.',
    siteName: 'focustime',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'focustime',
    description: 'Gestão de tempo focada. Pomodoro, cronómetro, tarefas e relatórios.',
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt" suppressHydrationWarning>
      <body className="min-h-screen" suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}