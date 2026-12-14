import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'your-super-secret-jwt-key-min-32-chars'
);
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface JWTPayload {
  userId: string;
  email: string;
  tier: string;
  teamId?: string;
  role?: string;
}

export async function createToken(payload: JWTPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(JWT_SECRET);
}

export async function verifyToken(token: string): Promise<JWTPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    return payload as unknown as JWTPayload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<JWTPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  if (!token) return null;
  const payload = await verifyToken(token);
  if (!payload) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { suspendedAt: true },
  });
  if (!user || user.suspendedAt) return null;
  return payload;
}

export async function requireAuth(): Promise<JWTPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error('Não autenticado');
  }
  return session;
}

export async function requireTier(allowedTiers: string[]): Promise<JWTPayload> {
  const session = await requireAuth();
  if (!allowedTiers.includes(session.tier)) {
    throw new Error('Plano insuficiente');
  }
  return session;
}

export async function setAuthCookie(token: string) {
  const cookieStore = await cookies();
  const isSecure = process.env.NODE_ENV === 'production';
  // Limpa o cookie antigo com Domain (versões anteriores) antes de definir o
  // novo cookie host-only. Isto evita que fiquem dois auth_token no iPhone.
  const legacyDomain = process.env.COOKIE_DOMAIN?.trim();
  if (legacyDomain) {
    cookieStore.set('auth_token', '', {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
      domain: legacyDomain,
    });
    if (!legacyDomain.startsWith('.')) {
      cookieStore.set('auth_token', '', {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        maxAge: 0,
        path: '/',
        domain: `.${legacyDomain}`,
      });
    }
  }
  // Cookie host-only (sem Domain) e SameSite=Lax: é o que o WebKit/iOS
  // standalone PWA aceita de forma fiável. Um cookie com Domain + SameSite=None
  // podia ser rejeitado/ignorado ao navegar na app instalada no iPhone.
  cookieStore.set('auth_token', token, {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
  });
}

/** Expira cookies antigos com Domain (versões anteriores à correção iOS). */
export function appendLegacyCookieClear(response: NextResponse): NextResponse {
  const domain = process.env.COOKIE_DOMAIN?.trim();
  if (!domain) return response;
  const d = new Date(0).toUTCString();
  const domains = domain.startsWith('.') ? [domain] : [domain, `.${domain}`];
  for (const value of domains) {
    response.headers.append(
      'Set-Cookie',
      `auth_token=; Path=/; Expires=${d}; Max-Age=0; Domain=${value}; HttpOnly; Secure; SameSite=Lax`
    );
  }
  return response;
}

export async function clearAuthCookie() {
  const cookieStore = await cookies();
  const isSecure = process.env.NODE_ENV === 'production';
  // Limpa o cookie atual (host-only) e o cookie antigo com Domain, se existir.
  cookieStore.set('auth_token', '', {
    httpOnly: true,
    secure: isSecure,
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  const domain = process.env.COOKIE_DOMAIN?.trim();
  if (domain) {
    cookieStore.set('auth_token', '', {
      httpOnly: true,
      secure: isSecure,
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
      domain,
    });
    if (!domain.startsWith('.')) {
      cookieStore.set('auth_token', '', {
        httpOnly: true,
        secure: isSecure,
        sameSite: 'lax',
        maxAge: 0,
        path: '/',
        domain: `.${domain}`,
      });
    }
  }
}

export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      tier: true,
      stripeCustomerId: true,
      subscriptionStatus: true,
      subscriptionPeriodEnd: true,
      suspendedAt: true,
    },
  });

  if (!user || user.suspendedAt) return null;

  return user;
}

export async function getCurrentTeam() {
  const session = await getSession();
  if (!session?.teamId) return null;

  const team = await prisma.team.findUnique({
    where: { id: session.teamId },
    include: {
      members: {
        include: { user: { select: { id: true, email: true, name: true, avatarUrl: true } } },
      },
    },
  });

  return team;
}