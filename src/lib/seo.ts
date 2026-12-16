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
