import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { defaultLocale, isLocale, LOCALE_COOKIE } from '@/i18n/config';
import { isAppPathname } from '@/i18n/routing';

const PUBLIC_PATHS = [
  '/',
  '/login',
  '/register',
  '/pricing',
  '/about',
  '/blog',
  '/api/auth',
  '/api/health',
  '/manifest.json',
  '/favicon.ico',
];

const PROTECTED_PATHS = [
  '/dashboard',
  '/app',
  '/settings',
  '/team',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasEnPrefix = pathname === '/en' || pathname.startsWith('/en/');
  const basePath = hasEnPrefix ? (pathname === '/en' ? '/' : pathname.slice(3) || '/') : pathname;

  const requestHeaders = new Headers(request.headers);
  const cookieLocale = request.cookies.get(LOCALE_COOKIE)?.value;
  const locale = hasEnPrefix
    ? 'en'
    : isAppPathname(basePath)
      ? isLocale(cookieLocale)
        ? cookieLocale
        : defaultLocale
      : defaultLocale;
  requestHeaders.set('x-ft-locale', locale);
  requestHeaders.set('x-ft-pathname', pathname);

  const proceed = () => {
    if (!hasEnPrefix) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }
    const url = request.nextUrl.clone();
    url.pathname = basePath;
    return NextResponse.rewrite(url, { request: { headers: requestHeaders } });
  };

  // Allow public paths
  if (PUBLIC_PATHS.some((path) => basePath.startsWith(path))) {
    return proceed();
  }

  // Check for auth token (cookie novo host-only ou legado com Domain)
  const token =
    request.cookies.get('ft_session')?.value ??
    request.cookies.get('auth_token')?.value;

  if (!token) {
    if (PROTECTED_PATHS.some((path) => basePath.startsWith(path))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return proceed();
  }

  // Verify token
  const payload = await verifyToken(token);
  if (!payload) {
    const response = proceed();
    response.cookies.delete('ft_session');
    response.cookies.delete('auth_token');
    if (PROTECTED_PATHS.some((path) => basePath.startsWith(path))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Add user info to headers for downstream use
  requestHeaders.set('x-user-id', payload.userId);
  requestHeaders.set('x-user-email', payload.email);
  requestHeaders.set('x-user-tier', payload.tier);
  if (payload.teamId) requestHeaders.set('x-team-id', payload.teamId);
  if (payload.role) requestHeaders.set('x-user-role', payload.role);

  return proceed();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
};
