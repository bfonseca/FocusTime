'use client';

import type { ReactNode } from 'react';
import { useThemeProvider } from '@/components/providers/theme-provider';
import { AppHeader } from '@/components/ui/AppHeader';
import { AppDock } from '@/components/ui/AppDock';

/** Estrutura comum das páginas públicas (header + conteúdo + dock mobile). */
export function PageShell({ children }: { children: ReactNode }) {
  const { study, theme } = useThemeProvider();

  return (
    <div className="min-h-screen relative flex flex-col" data-study={study} data-theme={theme}>
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-blob ambient-blob-1" />
        <div className="ambient-blob ambient-blob-2" />
        <div className="ambient-blob ambient-blob-3" />
      </div>

      <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 py-4 lg:py-6 pb-28 lg:pb-6 flex flex-col gap-5 lg:gap-6 w-full safe-top-mobile">
        <AppHeader />
        <main className="flex flex-col gap-5 lg:gap-6">{children}</main>
      </div>

      <AppDock />
    </div>
  );
}
