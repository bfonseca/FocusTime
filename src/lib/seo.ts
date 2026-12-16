import type { Metadata } from 'next';
import { localizedPaths } from '@/i18n/routing';
import type { Locale } from '@/i18n/config';

export const SITE_URL = 'https://focustime.ileve.com.pt';
export const SITE_NAME = 'focustime';
export const DEFAULT_OG_IMAGE = '/uploads/og-focustime.png';
export const DEFAULT_OG_IMAGE_EN = '/uploads/og-focustime-en.png';

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function localeToOpenGraph(locale: string): string {
  return locale === 'en' ? 'en_GB' : 'pt_PT';
}

export function localeToLanguage(locale: string): string {
  return locale === 'en' ? 'en-GB' : 'pt-PT';
}

/** URL absoluta para uma rota pública no idioma pedido. */
export function localizedUrl(basePath: string, locale: Locale): string {
  const paths = localizedPaths(basePath);
  return absoluteUrl(locale === 'en' ? paths.en : paths.pt);
}

/** Canonical + hreflang (pt-PT, en, x-default) para uma rota pública. */
export function alternatesFor(basePath: string, locale: Locale): NonNullable<Metadata['alternates']> {
  const paths = localizedPaths(basePath);
  const pt = absoluteUrl(paths.pt);
  const en = absoluteUrl(paths.en);
  return {
    canonical: locale === 'en' ? paths.en : paths.pt,
    languages: {
      'pt-PT': pt,
      en,
      'x-default': pt,
    },
  };
}
