import { SignJWT, jwtVerify } from 'jose';
import { prisma } from '@/lib/prisma';
import { normalizeScheduleNotifications } from '@/lib/schedule-core';

export interface NotificationPrefs {
  newsletter: boolean;
  productUpdates: boolean;
  campaigns: boolean;
  supportReplies: boolean;
  scheduleInApp: boolean;
  scheduleEmail: boolean;
  scheduleReminderMinutes: number;
}

export const DEFAULT_PREFS: NotificationPrefs = {
  newsletter: false,
  productUpdates: true,
  campaigns: true,
  supportReplies: true,
  scheduleInApp: true,
  scheduleEmail: false,
  scheduleReminderMinutes: 10,
};

export function readPrefs(value: unknown): NotificationPrefs {
  const data = (value ?? {}) as Record<string, unknown>;
  return {
    newsletter: data.newsletter === true,
    productUpdates: data.productUpdates === undefined ? true : data.productUpdates !== false,
    campaigns: data.campaigns === undefined ? true : data.campaigns !== false,
    supportReplies: data.supportReplies === undefined ? true : data.supportReplies !== false,
    scheduleInApp: data.scheduleInApp === undefined ? true : data.scheduleInApp !== false,
    scheduleEmail: data.scheduleEmail === undefined ? false : data.scheduleEmail !== false,
    scheduleReminderMinutes: [5, 10, 15, 20, 30, 60].includes(Number(data.scheduleReminderMinutes))
      ? Number(data.scheduleReminderMinutes)
      : DEFAULT_PREFS.scheduleReminderMinutes,
  };
}

/** Channel-level schedule preferences (inApp, email, reminderMinutes) */
export interface ScheduleChannelPrefs {
  inApp: boolean;
  email: boolean;
  reminderMinutes: number;
}

export const DEFAULT_SCHEDULE_CHANNEL_PREFS: ScheduleChannelPrefs = {
  inApp: true,
  email: false,
  reminderMinutes: 10,
};

/**
 * Read schedule prefs from user notifications JSON, falling back to team default.
 * User raw keys override team default. Uses normalizeScheduleNotifications for normalization.
 * teamDefault is Team.scheduleNotifications object or null.
 * Defaults: inApp=true, email=false, reminderMinutes=10.
 */
export function readSchedulePrefs(
  userNotifications: unknown,
  teamDefault?: unknown
): ScheduleChannelPrefs {
  const userRaw = userNotifications as Record<string, unknown> | null | undefined;

  // Normalize team default if provided
  const teamPrefs = teamDefault !== undefined
    ? normalizeScheduleNotifications(teamDefault)
    : DEFAULT_SCHEDULE_CHANNEL_PREFS;

  // Check which keys the user has explicitly set in their raw data
  const userHasInApp = typeof userRaw?.scheduleInApp !== 'undefined';
  const userHasEmail = typeof userRaw?.scheduleEmail !== 'undefined';
  const userHasReminderMinutes = typeof userRaw?.scheduleReminderMinutes !== 'undefined';

  // Determine reminder minutes: validate against allowed values [5,10,15,30,60]
  let reminderMinutes = teamPrefs.reminderMinutes;
  if (userHasReminderMinutes) {
    const rm = Number(userRaw.scheduleReminderMinutes);
    if ([5, 10, 15, 20, 30, 60].includes(rm)) {
      reminderMinutes = rm;
    }
  }

  // User raw keys override team default
  return {
    inApp: userHasInApp ? (userRaw.scheduleInApp !== false) : teamPrefs.inApp,
    email: userHasEmail ? (userRaw.scheduleEmail === true) : teamPrefs.email,
    reminderMinutes,
  };
}

/** Token assinado para cancelar uma preferência num clique, a partir do email. */
export async function unsubscribeToken(userId: string, pref: keyof NotificationPrefs) {
  return new SignJWT({ userId, pref, purpose: 'unsubscribe' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('90d')
    .sign(new TextEncoder().encode(process.env.JWT_SECRET || 'your-super-secret-jwt-key-min-32-chars'));
}

/** Verify unsubscribe token. */
export async function readUnsubscribeToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.JWT_SECRET || 'your-super-secret-jwt-key-min-32-chars'));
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