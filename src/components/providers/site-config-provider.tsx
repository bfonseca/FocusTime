'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { CampaignConfig, SiteConfig } from '@/lib/content-schema';
import { DEFAULT_ADS, DEFAULT_BLOCKS } from '@/lib/content-schema';

const fallback: SiteConfig = {
  blocks: Object.fromEntries(DEFAULT_BLOCKS.map((block) => [block.id, block.enabled])),
  blockLabels: Object.fromEntries(DEFAULT_BLOCKS.map((block) => [block.id, block.label])),
  ads: { banner: DEFAULT_ADS[0], sidebar: DEFAULT_ADS[1] },
  campaign: null,
};

const SiteConfigContext = createContext<SiteConfig>(fallback);

export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<SiteConfig>(fallback);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/site-config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setConfig({ ...fallback, ...data });
      })
      .catch(() => {
        /* usa os defaults */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(() => config, [config]);
  return <SiteConfigContext.Provider value={value}>{children}</SiteConfigContext.Provider>;
}

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}

export function useBlock(id: string) {
  const { blocks } = useSiteConfig();
  return blocks[id] !== false;
}

export function useCampaign(): CampaignConfig | null {
  return useSiteConfig().campaign;
}
