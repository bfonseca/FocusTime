import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { mailLayout, sendMail } from '@/lib/mail';

/**
 * Recuperação de password por link de uso único.
 *
 * Os tokens vivem em `ContentItem` para não exigir migração:
 *  - type 'password-reset'      key sha256(token)  data { userId, expiresAt, used }
 *  - type 'password-reset-rate' key sha256(email)  data { lastAt }
 */

export const RESET_TOKEN_TTL_MINUTES = 60;
export const RESET_RATE_LIMIT_MINUTES = 5;
export const RESET_TOKENS = 'password-reset';
export const RESET_RATE = 'password-reset-rate';

/** Mesmo custo usado no registo (src/app/api/auth/register/route.ts). */
const BCRYPT_COST = 12;

interface ResetTokenData {
  userId: string;
  expiresAt: string;
  used: boolean;
  usedAt?: string;
}

export function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function hashEmail(email: string) {
  return crypto.createHash('sha256').update(email.toLowerCase().trim()).digest('hex');
}

function appUrl() {
  return (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

export function resetLink(token: string) {
  return `${appUrl()}/reset?token=${encodeURIComponent(token)}`;
}

function readResetData(value: Prisma.JsonValue | null): ResetTokenData | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const obj = value as Record<string, unknown>;
  if (typeof obj.userId !== 'string' || typeof obj.expiresAt !== 'string') return null;
  return {
    userId: obj.userId,
    expiresAt: obj.expiresAt,
    used: obj.used === true,
    ...(typeof obj.usedAt === 'string' ? { usedAt: obj.usedAt } : {}),
  };
}

export function passwordResetEmail(link: string) {
  return mailLayout(
    'Recuperar a password',
    `<p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#d4d4d8">Pediste para definir uma nova password da tua conta focustime. Clica no botão abaixo para escolher uma password nova.</p>
     <p style="margin:0 0 18px"><a href="${link}" style="display:inline-block;background:#F4A273;color:#1C120C;text-decoration:none;font-weight:600;font-size:14px;padding:10px 18px;border-radius:999px">Definir nova password</a></p>
     <p style="margin:0 0 12px;font-size:12px;line-height:1.5;color:#8e8e93">O link é válido durante 60 minutos e só pode ser usado uma vez. Se o botão não funcionar, copia este endereço para o navegador:<br><span style="color:#d4d4d8;word-break:break-all">${link}</span></p>
     <p style="margin:0;font-size:12px;color:#8e8e93">Se não pediste esta alteração, ignora este email — a tua password mantém-se igual.</p>`
  );
}

/**
 * Cria o token e envia o email. Nunca revela se a conta existe: sem utilizador
 * (ou sem password definida) termina em silêncio, tal como um envio bem sucedido.
 */
export async function requestPasswordReset(rawEmail: string): Promise<{ ok: true }> {
  const email = rawEmail.toLowerCase().trim();

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, passwordHash: true },
  });

  if (!user || !user.passwordHash) return { ok: true };

  // Limite de um pedido por email a cada 5 minutos.
  const rateKey = hashEmail(email);
  const now = new Date();
  const previous = await prisma.contentItem.findUnique({
    where: { type_key: { type: RESET_RATE, key: rateKey } },
  });

  if (
    previous &&
    now.getTime() - previous.updatedAt.getTime() < RESET_RATE_LIMIT_MINUTES * 60 * 1000
  ) {
    return { ok: true };
  }

  await prisma.contentItem.upsert({
    where: { type_key: { type: RESET_RATE, key: rateKey } },
    create: {
      type: RESET_RATE,
      key: rateKey,
      data: { lastAt: now.toISOString() } as Prisma.InputJsonValue,
      active: true,
    },
    update: {
      data: { lastAt: now.toISOString() } as Prisma.InputJsonValue,
      active: true,
    },
  });

  // Um único link válido por utilizador: os pedidos anteriores deixam de funcionar.
  const open = await prisma.contentItem.findMany({
    where: { type: RESET_TOKENS, active: true },
    select: { id: true, data: true },
  });
  const stale = open
    .filter((item) => readResetData(item.data)?.userId === user.id)
    .map((item) => item.id);
  if (stale.length > 0) {
    await prisma.contentItem.updateMany({
      where: { id: { in: stale } },
      data: { active: false },
    });
  }

  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

  await prisma.contentItem.create({
    data: {
      type: RESET_TOKENS,
      key: hashToken(token),
      data: {
        userId: user.id,
        expiresAt: expiresAt.toISOString(),
        used: false,
      } as Prisma.InputJsonValue,
      active: true,
    },
  });

  const link = resetLink(token);
  try {
    const sent = await sendMail({
      to: user.email,
      subject: 'focustime · definir nova password',
      html: passwordResetEmail(link),
    });
    if (sent.skipped && process.env.NODE_ENV !== 'production') {
      // Sem SMTP em desenvolvimento não há como testar o fluxo pelo email.
      console.warn(`[mail] sem SMTP — link de recuperação para ${user.email}: ${link}`);
    }
  } catch (error) {
    console.error('Password reset mail error:', error);
  }

  return { ok: true };
}

export type ResetResult =
  | { ok: true; userId: string }
  | { ok: false; reason: 'invalid' | 'expired' | 'used' };

/** Valida e consome o token, guardando a nova password (bcrypt, custo 12). */
export async function resetPassword(rawToken: string, password: string): Promise<ResetResult> {
  const token = rawToken.trim();
  if (!token) return { ok: false, reason: 'invalid' };

  const key = hashToken(token);
  const record = await prisma.contentItem.findUnique({
    where: { type_key: { type: RESET_TOKENS, key } },
  });

  if (!record || !record.active) return { ok: false, reason: 'invalid' };

  const data = readResetData(record.data);
  if (!data) return { ok: false, reason: 'invalid' };
  if (data.used) return { ok: false, reason: 'used' };

  if (new Date(data.expiresAt).getTime() <= Date.now()) {
    await prisma.contentItem.update({
      where: { id: record.id },
      data: { active: false },
    });
    return { ok: false, reason: 'expired' };
  }

  const user = await prisma.user.findUnique({
    where: { id: data.userId },
    select: { id: true },
  });
  if (!user) {
    await prisma.contentItem.update({ where: { id: record.id }, data: { active: false } });
    return { ok: false, reason: 'invalid' };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const usedAt = new Date().toISOString();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    }),
    prisma.contentItem.update({
      where: { id: record.id },
      data: {
        active: false,
        data: { ...data, used: true, usedAt } as Prisma.InputJsonValue,
      },
    }),
  ]);

  return { ok: true, userId: user.id };
}
