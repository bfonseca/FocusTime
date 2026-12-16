import { headers, cookies } from 'next/headers';
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from '@/i18n/config';
import { isAppPathname } from '@/i18n/routing';

/**
 * Locale do pedido no servidor:
 * - URLs públicas: /en/* -> en, restantes -> pt (ignora cookie para SEO);
 * - páginas da app: usa o cookie ft_locale;
 * - fallback: header x-ft-locale definido no middleware.
 */
export async function getServerLocale(): Promise<Locale> {
  const h = await headers();
  const headerLocale = h.get('x-ft-locale');
  if (isLocale(headerLocale)) return headerLocale;

  const pathname = h.get('x-ft-pathname') ?? '';
  if (pathname === '/en' || pathname.startsWith('/en/')) return 'en';
  if (isAppPathname(pathname)) {
    const store = await cookies();
    const cookieLocale = store.get(LOCALE_COOKIE)?.value;
    if (isLocale(cookieLocale)) return cookieLocale;
  }
  return defaultLocale;
}
