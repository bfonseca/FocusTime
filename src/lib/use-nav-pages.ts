'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/components/providers/i18n-provider';

export interface NavPage {
  slug: string;
  title: string;
  order?: number;
}

/** Páginas publicadas com link no menu principal (geridas na administração). */
export function useNavPages(): NavPage[] {
  const { locale } = useI18n();
  const [pages, setPages] = useState<NavPage[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/pages/nav?locale=${locale}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { pages: [] }))
      .then((data) => {
        if (!cancelled) setPages(Array.isArray(data.pages) ? data.pages : []);
      })
      .catch(() => {
        /* sem menu extra */
      });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  return pages;
}

/** Páginas legais publicadas (menu=legal) para o dropdown e o "Mais" mobile. */
export function useLegalPages(): NavPage[] {
  const { locale } = useI18n();
  const [pages, setPages] = useState<NavPage[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/pages/nav?locale=${locale}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { legal: [] }))
      .then((data) => {
        if (!cancelled) setPages(Array.isArray(data.legal) ? data.legal : []);
      })
      .catch(() => {
        /* sem menu legal */
      });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  return pages;
}
