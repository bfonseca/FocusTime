import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { codeEmail, sendMail } from '@/lib/mail';

export const CODE_TTL_MINUTES = 15;
export const MAX_ATTEMPTS = 5;

function randomCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

/**
 * Gera e envia um código novo de 6 dígitos. Devolve o código só em desenvolvimento
 * sem SMTP, para se poder testar o fluxo sem servidor de correio.
 */
export async function issueVerificationCode(user: {
  id: string;
  email: string;
  name?: string | null;
}) {
  const code = randomCode();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      verificationCode: await bcrypt.hash(code, 10),
      verificationExpires: new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000),
      verificationAttempts: 0,
    },
  });

  const sent = await sendMail({
    to: user.email,
    subject: `focustime · ${code} é o teu código de confirmação`,
    html: codeEmail(code),
  });

  // O código só aparece na resposta fora de produção (sem SMTP não há como testar).
  const devCode = sent.skipped && process.env.NODE_ENV !== 'production' ? code : undefined;
  if (sent.skipped) {
    console.warn(`[mail] sem SMTP — código de verificação para ${user.email}: ${code}`);
  }
  return { devCode, mailSent: !sent.skipped };
}

export async function checkVerificationCode(userId: string, code: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.verificationCode || !user.verificationExpires) {
    return { ok: false, reason: 'missing' as const };
  }
  if (user.verificationExpires.getTime() < Date.now()) {
    return { ok: false, reason: 'expired' as const };
  }
  if (user.verificationAttempts >= MAX_ATTEMPTS) {
    return { ok: false, reason: 'blocked' as const };
  }
  const valid = await bcrypt.compare(code, user.verificationCode);
  if (!valid) {
    await prisma.user.update({
      where: { id: userId },
      data: { verificationAttempts: { increment: 1 } },
    });
    return { ok: false, reason: 'invalid' as const };
  }
  return { ok: true as const };
}

export async function markVerified(userId: string) {
  await prisma.user.update({
    where: { id: userId },
    data: {
      emailVerified: true,
      verificationCode: null,
      verificationExpires: null,
      verificationAttempts: 0,
    },
  });
}
