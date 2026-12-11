'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Share, SquarePlus, X, Download } from 'lucide-react';
import { useI18n } from '@/components/providers/i18n-provider';

const DISMISS_KEY = 'hideInstallPrompt';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Platform = 'ios' | 'android' | 'other';

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'other';
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function InstallPrompt() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const [platform, setPlatform] = useState<Platform>('other');
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // Só em mobile/tablet, nunca em standalone, e nunca se já foi dispensado.
    if (typeof window === 'undefined') return;
    if (isStandalone() || wasDismissed()) return;
    if (!window.matchMedia('(max-width: 1024px)').matches) return;

    setPlatform(detectPlatform());

    // Android/Chrome: guardar o evento para disparar no botão "Instalar".
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      setPlatform((prev) => (prev === 'ios' ? prev : 'android'));
      setVisible(true);
    };

    const handleInstalled = () => {
      deferredPromptRef.current = null;
      setVisible(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    // iOS e restantes não têm evento: mostrar depois do primeiro momento de uso.
    const timer = window.setTimeout(() => {
      if (!isStandalone() && !wasDismissed()) setVisible(true);
    }, 6000);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const dismiss = useCallback(() => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, 'true');
    } catch {
      // localStorage indisponível (modo privado) — simplesmente fecha
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [visible, dismiss]);

  const install = useCallback(async () => {
    const prompt = deferredPromptRef.current;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    deferredPromptRef.current = null;
    if (outcome === 'accepted') {
      setVisible(false);
    } else {
      dismiss();
    }
  }, [dismiss]);

  if (!visible) return null;

  const canPrompt = platform === 'android' && deferredPromptRef.current !== null;

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="install-title"
      aria-describedby="install-desc"
      className="install-sheet fixed inset-x-3 z-40 lg:hidden animate-slide-up max-w-md mx-auto"
    >
      <div className="menu-surface rounded-lg p-4 flex flex-col gap-3 shadow-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-md btn-accent flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="install-title" className="font-title text-title-sm">
                {t('install.title')}
              </h2>
              <p id="install-desc" className="font-body text-body-sm text-muted">
                {t('install.desc')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t('install.close')}
            className="p-1.5 rounded-full text-muted hover:opacity-80 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {platform === 'ios' ? (
          <div className="flex flex-col gap-2 rounded-md pill-track px-3 py-2.5">
            <p className="font-body text-body-sm flex items-center gap-2">
              <Share className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              <span>
                {t('install.ios1').split('{share}')[0]}
                <strong className="font-label">{t('install.ios1.word')}</strong>
                {t('install.ios1').split('{share}')[1] ?? ''}
              </span>
            </p>
            <p className="font-body text-body-sm flex items-center gap-2">
              <SquarePlus className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              <span>
                {t('install.ios2').split('{add}')[0]}
                <strong className="font-label">{t('install.ios2.word')}</strong>
                {t('install.ios2').split('{add}')[1] ?? ''}
              </span>
            </p>
          </div>
        ) : (
          <p className="font-body text-body-sm text-muted">
            {t('install.android')}
          </p>
        )}

        <div className="flex items-center gap-2">
          {canPrompt && (
            <button
              type="button"
              onClick={install}
              className="btn-accent font-label text-label-lg px-4 py-2 rounded-full"
            >
              {t('install.install')}
            </button>
          )}
          <button
            type="button"
            onClick={dismiss}
            className="pill-track font-label text-label-lg px-4 py-2 rounded-full text-muted"
          >
            {t('install.notNow')}
          </button>
        </div>
      </div>
    </div>
  );
}
