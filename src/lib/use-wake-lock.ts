'use client';

import { useEffect, useState } from 'react';

type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
};

type NavigatorWithWakeLock = Navigator & {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
};

/**
 * Mantém o ecrã acordado enquanto `active` for true (ex.: contagem em fullscreen).
 * Re-adquire o lock quando o documento volta a ficar visível.
 * Em browsers sem Screen Wake Lock API devolve supported=false e não faz nada.
 */
export function useWakeLock(active: boolean) {
  const [supported, setSupported] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    const nav = typeof navigator !== 'undefined' ? (navigator as NavigatorWithWakeLock) : null;
    setSupported(Boolean(nav?.wakeLock?.request));
  }, []);

  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return;
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock?.request) return;

    let disposed = false;
    let sentinel: WakeLockSentinelLike | null = null;

    const request = async () => {
      if (disposed || document.visibilityState !== 'visible') return;
      if (sentinel && !sentinel.released) return;
      try {
        const lock = await nav.wakeLock!.request('screen');
        if (disposed) {
          await lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
        setLocked(true);
        lock.addEventListener?.('release', () => {
          if (sentinel === lock) {
            sentinel = null;
            setLocked(false);
          }
        });
      } catch {
        setLocked(false);
      }
    };

    void request();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void request();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      const current = sentinel;
      sentinel = null;
      setLocked(false);
      if (current) void current.release().catch(() => {});
    };
  }, [active]);

  return { supported, locked };
}
