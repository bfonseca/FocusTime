import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: 'tempo / studio — Uma coisa de cada vez',
  description: 'Gestão de tempo focada. Pomodoro, cronómetro, tarefas e relatórios.',
  keywords: ['pomodoro', 'timer', 'produtividade', 'gestão de tempo', 'foco'],
  authors: [{ name: 'tempo / studio' }],
  creator: 'tempo / studio',
  publisher: 'tempo / studio',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'pt_PT',
    url: 'https://focustime.ileve.com.pt',
    title: 'tempo / studio — Uma coisa de cada vez',
    description: 'Gestão de tempo focada. Pomodoro, cronómetro, tarefas e relatórios.',
    siteName: 'tempo / studio',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'tempo / studio',
    description: 'Gestão de tempo focada. Pomodoro, cronómetro, tarefas e relatórios.',
  },
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F4F4F6' },
    { media: '(prefers-color-scheme: dark)', color: '#121214' },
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
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&amp;display=block" rel="stylesheet" />
      </head>
      <body className="min-h-screen">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}