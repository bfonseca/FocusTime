import { defaultLocale, isLocale, type Locale } from './config';

/** Segmentos que pertencem à aplicação (autenticada) e não têm URL /en. */
export const APP_PATH_SEGMENTS = new Set([
  'admin',
  'account',
  'agenda',
  'tasks',
  'projects',
  'clients',
  'reports',
  'templates',
  'invoicing',
  'teams',
  'forgot',
  'reset',
  'login',
  'register',
]);

export function isAppPathname(pathname: string): boolean {
  const first = (pathname || '/').split('/').filter(Boolean)[0] ?? '';
  return APP_PATH_SEGMENTS.has(first);
}

export function stripLocalePrefix(pathname: string): { locale: Locale; basePath: string; prefixed: boolean } {
  const clean = pathname || '/';
  if (clean === '/en' || clean.startsWith('/en/')) {
    const base = clean === '/en' ? '/' : clean.slice(3) || '/';
    return { locale: 'en', basePath: base, prefixed: true };
  }
  return { locale: 'pt', basePath: clean, prefixed: false };
}

/** Locale forçado pela URL pública; null em páginas da app (usa cookie). */
export function localeForPathname(pathname: string): Locale | null {
  const clean = pathname || '/';
  if (clean === '/en' || clean.startsWith('/en/')) return 'en';
  if (isAppPathname(clean)) return null;
  return 'pt';
}

export function localizedPaths(basePath: string): { pt: string; en: string } {
  const clean = basePath === '/' ? '/' : basePath.startsWith('/') ? basePath : `/${basePath}`;
  return {
    pt: clean,
    en: clean === '/' ? '/en' : `/en${clean}`,
  };
}

/** Prefixa (ou remove) /en para links internos, deixando rotas da app intactas. */
export function localizeHref(href: string, locale: Locale): string {
  if (!href || !href.startsWith('/') || href.startsWith('//')) return href;
  if (
    href.startsWith('/api') ||
    href.startsWith('/uploads') ||
    href.startsWith('/_next') ||
    href.startsWith('/en') && (href === '/en' || href.startsWith('/en/') || href.startsWith('/en?') || href.startsWith('/en#'))
  ) {
    return href;
  }
  const match = href.match(/^([^?#]*)(.*)$/);
  const path = match?.[1] ?? href;
  const suffix = match?.[2] ?? '';
  if (isAppPathname(path)) return href;
  const { basePath } = stripLocalePrefix(path);
  const target = locale === 'en' ? localizedPaths(basePath).en : basePath;
  return `${target}${suffix}`;
}

export function localeFromHeader(value: string | null | undefined): Locale {
  return isLocale(value) ? value : defaultLocale;
}
