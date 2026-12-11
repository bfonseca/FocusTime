'use client';

import { ThemeProvider } from './theme-provider';
import { I18nProvider } from './i18n-provider';
import { SiteConfigProvider } from './site-config-provider';
import { AnonymousProvider } from './anonymous-provider';
import { PWAProvider } from './pwa-provider';
import { ReactNode } from 'react';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <I18nProvider>
      <ThemeProvider>
        <SiteConfigProvider>
          <AnonymousProvider>
            <PWAProvider>{children}</PWAProvider>
          </AnonymousProvider>
        </SiteConfigProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
