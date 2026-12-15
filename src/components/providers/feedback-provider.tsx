'use client';

import { useEffect } from 'react';
import { useThemeProvider } from '@/components/providers/theme-provider';
import { playClickSound, triggerHaptic } from '@/lib/feedback';

const INTERACTIVE_SELECTOR =
  'button, a[href], [role="button"], [role="option"], [role="menuitem"]';

/**
 * Feedback tátil leve + som de clique opcional nos controlos principais em mobile.
 * Haptic usa Vibration API quando existe; som só toca se ativado nas Opções de layout.
 */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const { clickSoundEnabled } = useThemeProvider();

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const isTouch =
        event.pointerType === 'touch' ||
        (event.pointerType === 'pen' && window.matchMedia('(pointer: coarse)').matches);
      if (!isTouch) return;

      const target = event.target as Element | null;
      const control = target?.closest?.(INTERACTIVE_SELECTOR) as HTMLElement | null;
      if (!control) return;
      if (control.hasAttribute('disabled') || control.getAttribute('aria-disabled') === 'true') {
        return;
      }
      if (control.dataset.feedback === 'off' || control.closest('[data-feedback="off"]')) {
        return;
      }

      triggerHaptic(8);
      if (clickSoundEnabled) playClickSound();
    };

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [clickSoundEnabled]);

  return <>{children}</>;
}
