'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Renderiza overlays/modais directamente no body (ou no elemento em fullscreen),
 * fora de stacking contexts com z-index próprio (ex.: PageShell z-10 vs dock z-40).
 */
export function ModalPortal({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Element | null>(null);

  useEffect(() => {
    setTarget(document.fullscreenElement ?? document.body);
  }, []);

  if (!target) return null;
  return createPortal(children, target);
}
