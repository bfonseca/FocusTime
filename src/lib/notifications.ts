import { SignJWT, jwtVerify } from 'jose';
import { prisma } from '@/lib/prisma';

export interface NotificationPrefs {
  newsletter: boolean;
  productUpdates: boolean;
  campaigns: boolean;
  supportReplies: boolean;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  newsletter: false,
  productUpdates: true,
  campaigns: true,
  supportReplies: true,
};

export function readPrefs(value: unknown): NotificationPrefs {
  const data = (value ?? {}) as Record<string, unknown>;
  return {
    newsletter: data.newsletter === true,
    productUpdates: data.productUpdates === undefined ? true : data.productUpdates !== false,
    campaigns: data.campaigns === undefined ? true : data.campaigns !== false,
    supportReplies: data.supportReplies === undefined ? true : data.supportReplies !== false,
  };
}

const secret = () =>
  new TextEncoder().encode(process.env.JWT_SECRET || 'your-super-secret-jwt-key-min-32-chars');

/** Token assinado para cancelar uma preferência num clique, a partir do email. */
export async function unsubscribeToken(userId: string, pref: keyof NotificationPrefs) {
  return new SignJWT({ userId, pref, purpose: 'unsubscribe' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('90d')
    .sign(secret());
}

export async function readUnsubscribeToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (payload.purpose !== 'unsubscribe') return null;
    return { userId: String(payload.userId), pref: String(payload.pref) as keyof NotificationPrefs };
  } catch {
    return null;
  }
}

/** Emails de quem aceita receber um determinado tipo de mensagem. */
export async function subscribers(pref: keyof NotificationPrefs) {
  const users = await prisma.user.findMany({
    where: { emailVerified: true },
    select: { id: true, email: true, name: true, notifications: true },
  });
  return users.filter((user) => readPrefs(user.notifications)[pref]);
}
