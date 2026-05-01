import React, { useState, useEffect } from 'react';
import { X, Download, Share, PlusSquare } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useI18n } from '../lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export function InstallBanner() {
  const { t } = useI18n();
  const [isVisible, setIsVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isSafari, setIsSafari] = useState(false);

  useEffect(() => {
    // 1. Check if already in standalone mode
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || 
                        (window.navigator as any).standalone || 
                        document.referrer.includes('android-app://');

    if (isStandalone) return;

    // 2. Check localStorage for dismissal (24h)
    const hiddenUntil = localStorage.getItem('install_banner_hidden_until');
    if (hiddenUntil && Date.now() < parseInt(hiddenUntil)) return;

    // 3. Detect iOS and Safari
    const userAgent = navigator.userAgent;
    const isIOSDevice = /iPad|iPhone|iPod/.test(userAgent) && !(window as any).MSStream;
    const isSafariBrowser = /^((?!chrome|android|crios|fxios).)*safari/i.test(userAgent);
    
    setIsIOS(isIOSDevice);
    setIsSafari(isSafariBrowser);

    // 4. Listen for BeforeInstallPrompt (Android/Chrome)
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsVisible(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // If it's iOS, we show it manually after a small delay
    if (isIOSDevice) {
      setTimeout(() => setIsVisible(true), 3000);
    }

    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    // Hide for 24 hours
    const hideUntil = Date.now() + 24 * 60 * 60 * 1000;
    localStorage.setItem('install_banner_hidden_until', hideUntil.toString());
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;

    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    
    if (outcome === 'accepted') {
      setIsVisible(false);
    }
    setDeferredPrompt(null);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          className="fixed top-0 left-0 right-0 z-[1000] px-4 pt-4 pb-0 pointer-events-none"
        >
          <div className="max-w-xl mx-auto glass-surface bg-[rgba(13,13,13,0.95)] backdrop-blur-md border-b-2 border-transparent relative overflow-hidden pointer-events-auto rounded-2xl shadow-2xl">
            {/* Neon Border Bottom Effect */}
            <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-neon-flow" />
            
            <div className="p-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-neon-flow rounded-xl flex items-center justify-center shrink-0 shadow-lg shadow-purple-500/20">
                  <Download size={20} className="text-white" />
                </div>
                
                <div>
                  <h3 className="text-sm font-black italic uppercase tracking-tighter text-white">{t('install_title')}</h3>
                  {isIOS ? (
                    isSafari ? (
                      <p className="text-[10px] text-zinc-400 font-medium">
                        {t('common_click')} <Share size={12} className="inline mx-1" /> {t('common_and')} <PlusSquare size={12} className="inline mx-1" /> "{t('common_home_screen')}"
                      </p>
                    ) : (
                      <p className="text-[10px] text-neon-amber font-black animate-pulse">
                        {t('install_safari_req')}
                      </p>
                    )
                  ) : (
                    <p className="text-[10px] text-zinc-400 font-medium">{t('install_desc')}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!isIOS && deferredPrompt && (
                  <button
                    onClick={handleInstall}
                    className="px-4 py-2 bg-white text-black text-[10px] font-black italic uppercase rounded-lg hover:bg-zinc-200 transition-colors"
                  >
                    {t('common_install')}
                  </button>
                )}
                <button
                  onClick={handleDismiss}
                  className="p-2 text-zinc-500 hover:text-white transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
