'use client';

import { ThemeProvider } from './theme-provider';
import { I18nProvider } from './i18n-provider';
import { SiteConfigProvider } from './site-config-provider';
import { AnonymousProvider } from './anonymous-provider';
import { PWAProvider } from './pwa-provider';
import { FeedbackProvider } from './feedback-provider';
import { PaywallDialog } from '@/components/ui/PaywallDialog';
import { AssistantProvider } from '@/components/assistant/AssistantProvider';
import { AssistantPanel } from '@/components/assistant/AssistantPanel';
import { ReactNode } from 'react';
import type { Locale } from '@/i18n/config';

export function Providers({
  children,
  initialLocale,
}: {
  children: ReactNode;
  initialLocale?: Locale;
}) {
  return (
    <I18nProvider initialLocale={initialLocale}>
      <ThemeProvider>
        <SiteConfigProvider>
          <AnonymousProvider>
            <FeedbackProvider>
              <AssistantProvider>
                <PWAProvider>{children}</PWAProvider>
                <AssistantPanel />
              </AssistantProvider>
              <PaywallDialog />
            </FeedbackProvider>
          </AnonymousProvider>
        </SiteConfigProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}
