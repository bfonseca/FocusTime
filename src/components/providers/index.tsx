'use client';

import { ThemeProvider } from './theme-provider';
import { AnonymousProvider } from './anonymous-provider';
import { PWAProvider } from './pwa-provider';
import { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <AnonymousProvider>
        <PWAProvider>
          {children}
        </PWAProvider>
      </AnonymousProvider>
    </ThemeProvider>
  );
}