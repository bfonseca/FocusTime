'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Bot, X } from 'lucide-react';
import { useAssistant } from '@/components/assistant/AssistantProvider';
import { AssistantConversation } from '@/components/assistant/AssistantConversation';
import { stripLocalePrefix } from '@/i18n/routing';

export function AssistantPanel() {
  const pathname = usePathname() ?? '/';
  const basePath = stripLocalePrefix(pathname).basePath;
  const { open, togglePanel, closePanel, clearConversation, messages } = useAssistant();
  const [timerFullscreen, setTimerFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => {
      const active =
        Boolean(document.fullscreenElement) ||
        document.documentElement.getAttribute('data-timer-fullscreen') === 'true';
      setTimerFullscreen(active);
    };
    const onTimerFullscreen = (event: Event) => {
      const detail = (event as CustomEvent<{ isFullscreen?: boolean }>).detail;
      setTimerFullscreen(Boolean(detail?.isFullscreen));
    };
    sync();
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('ft-timer-fullscreen', onTimerFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      window.removeEventListener('ft-timer-fullscreen', onTimerFullscreen);
    };
  }, []);

  const routeHidden = basePath.startsWith('/admin') || basePath === '/assistant';
  const hidden = routeHidden || timerFullscreen;
  useEffect(() => {
    if (routeHidden && open) closePanel();
  }, [routeHidden, open, closePanel]);

  if (hidden) return null;

  return (
    <>
      {open && (
        <section
          aria-label="Assistente focustime"
          className="surface-card fixed z-[75] right-3 bottom-[calc(6.5rem+var(--safe-area-bottom))] sm:right-4 lg:right-5 lg:bottom-5 w-[min(420px,calc(100vw-1.5rem))] max-h-[min(74dvh,660px)] rounded-2xl border border-[color:var(--border-subtle)] shadow-2xl flex flex-col overflow-hidden"
        >
          <header className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-[color:var(--border-subtle)] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-full bg-[color:var(--bg-card-subtle)] flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-accent" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-title text-title-xs leading-tight">Assistente</p>
                <p className="font-label text-[10px] text-muted">0.8B local · respostas com FAQ</p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={clearConversation}
                  className="font-label text-[10px] text-muted hover:text-accent px-2 py-1"
                >
                  Limpar
                </button>
              )}
              <button
                type="button"
                onClick={closePanel}
                aria-label="Fechar assistente"
                className="text-muted hover:text-accent p-1.5"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </header>
          <AssistantConversation variant="panel" />
        </section>
      )}

      {!open && (
        <button
          type="button"
          onClick={togglePanel}
          aria-label="Abrir assistente"
          title="Assistente focustime"
          className="btn-accent fixed z-[70] right-4 bottom-[calc(5.75rem+var(--safe-area-bottom))] lg:right-5 lg:bottom-5 w-12 h-12 rounded-full shadow-xl inline-flex items-center justify-center"
        >
          <Bot className="w-5 h-5" aria-hidden="true" />
        </button>
      )}
    </>
  );
}
