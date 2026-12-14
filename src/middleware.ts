import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken, JWTPayload } from '@/lib/auth';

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

  // Allow public paths
  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Check for auth token (cookie novo host-only ou legado com Domain)
  const token =
    request.cookies.get('ft_session')?.value ??
    request.cookies.get('auth_token')?.value;

  if (!token) {
    // Redirect to login for protected paths
    if (PROTECTED_PATHS.some((path) => pathname.startsWith(path))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Verify token
  const payload = await verifyToken(token);
  if (!payload) {
    const response = NextResponse.next();
    response.cookies.delete('ft_session');
    response.cookies.delete('auth_token');
    if (PROTECTED_PATHS.some((path) => pathname.startsWith(path))) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Add user info to headers for downstream use
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-user-id', payload.userId);
  requestHeaders.set('x-user-email', payload.email);
  requestHeaders.set('x-user-tier', payload.tier);
  if (payload.teamId) requestHeaders.set('x-team-id', payload.teamId);
  if (payload.role) requestHeaders.set('x-user-role', payload.role);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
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