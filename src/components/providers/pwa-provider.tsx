'use client';

import { useEffect } from 'react';
import { useTaskTimers } from '@/lib/task-timers';

export function PWAProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Restaura contagens de tarefas guardadas antes de a app fechar/recarregar.
    useTaskTimers.getState().hydrate();
  }, []);

  useEffect(() => {
    // iOS PWA: a media query (display-mode: standalone) não é fiável em todas as
    // versões do WebKit, por isso marcamos o body também via navigator.standalone.
    const isStandalone = () =>
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    const syncStandaloneClass = () => {
      const standalone = isStandalone();
      document.body.classList.toggle('pwa-standalone', standalone);
      document.body.dataset.displayMode = standalone ? 'standalone' : 'browser';
    };

    syncStandaloneClass();
    const displayModeQuery = window.matchMedia('(display-mode: standalone)');
    displayModeQuery.addEventListener?.('change', syncStandaloneClass);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then(async (registration) => {
          await registration.update().catch(() => undefined);
          return registration;
        })
        .then(
        (registration) => {
          // Request notification permission
          if ('Notification' in window && Notification.permission === 'default') {
            Notification.requestPermission();
          }

          // Set up periodic background sync if supported
          if ('periodicSync' in registration) {
            navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName }).then((permission) => {
              if (permission.state === 'granted') {
                // @ts-expect-error - periodicSync is not in TypeScript types yet
                registration.periodicSync.register('periodic-timer-sync', {
                  minInterval: 24 * 60 * 60 * 1000, // 24 hours
                }).catch(console.error);
              }
            });
          }
        },
        (error) => {
          console.error('SW registration failed:', error);
        }
      );
    }

    // Listen for messages from SW
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data?.type === 'SYNC_TIMER_DATA') {
        // Trigger sync in the app
        window.dispatchEvent(new CustomEvent('sync-timer-data'));
      }
    });

    // Handle beforeinstallprompt for custom install button
    let deferredPrompt: BeforeInstallPromptEvent | null = null;
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e as BeforeInstallPromptEvent;
      window.dispatchEvent(new CustomEvent('pwa-install-available'));
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      window.dispatchEvent(new CustomEvent('pwa-installed'));
    });

    return () => {
      // Cleanup
    };
  }, []);

  return <>{children}</>;
}

// TypeScript declaration for beforeinstallprompt
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

declare global {
  interface WindowEventMap {
    'pwa-install-available': CustomEvent;
    'pwa-installed': CustomEvent;
    'sync-timer-data': CustomEvent;
  }
}