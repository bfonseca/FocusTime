'use client';

import { useEffect, useState } from 'react';
import type { AdSlotConfig } from '@/lib/content-schema';

let cache: AdSlotConfig[] | null = null;
let inflight: Promise<AdSlotConfig[]> | null = null;

/** Slots de anúncio (com placement/ratio) partilhados por todos os componentes. */
export function useAdSlots(): AdSlotConfig[] {
  const [slots, setSlots] = useState<AdSlotConfig[]>(cache ?? []);

  useEffect(() => {
    if (cache) {
      setSlots(cache);
      return;
    }
    if (!inflight) {
      inflight = fetch('/api/ad-slots')
        .then((response) => response.json())
        .then((data) => {
          cache = (data?.slots ?? []) as AdSlotConfig[];
          return cache;
        })
        .catch(() => {
          cache = [];
          return [] as AdSlotConfig[];
        });
    }
    let alive = true;
    inflight.then((value) => {
      if (alive) setSlots(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  return slots;
}

export function findSlot(
  slots: AdSlotConfig[],
  placement: 'main' | 'sidebar' | 'feed',
): AdSlotConfig | null {
  return slots.find((slot) => slot.placement === placement) ?? null;
}
