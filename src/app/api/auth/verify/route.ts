import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { appendLegacyCookieClear, createToken, setAuthCookie } from '@/lib/auth';
import { isAdminEmail } from '@/lib/admin';
import { checkVerificationCode, markVerified } from '@/lib/verification';
import { purgeArchive } from '@/lib/archive';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().email(),
  code: z.string().regex(/^\d{6}$/, 'O código tem 6 dígitos'),
  fingerprint: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    return NextResponse.json({ error: 'Conta não encontrada' }, { status: 404 });
  }
  if (user.emailVerified) {
    return NextResponse.json({ error: 'Conta já confirmada. Entra normalmente.' }, { status: 400 });
  }

  const result = await checkVerificationCode(user.id, parsed.data.code);
  if (!result.ok) {
    const messages: Record<string, string> = {
      missing: 'Pede um código novo.',
      expired: 'O código expirou. Pede um novo.',
      blocked: 'Demasiadas tentativas. Pede um código novo.',
      invalid: 'Código incorrecto.',
    };
    return NextResponse.json({ error: messages[result.reason] }, { status: 400 });
  }

  await markVerified(user.id);

  if (user.pendingArchiveAction && user.pendingArchiveId) {
    if (user.pendingArchiveAction === 'delete_now') {
      try {
        await purgeArchive(user.pendingArchiveId);
      } catch (error) {
        console.error('Verify: erro ao apagar conta arquivada:', error);
      }
    }
    await prisma.user
      .update({
        where: { id: user.id },
        data: { pendingArchiveAction: null, pendingArchiveId: null },
      })
      .catch(() => null);
  }

  const token = await createToken({ userId: user.id, email: user.email, tier: user.tier });
  await setAuthCookie(token);

  // A importação de dados locais é pedida ao utilizador no cliente.

  return appendLegacyCookieClear(NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      tier: user.tier,
      isAdmin: isAdminEmail(user.email),
    },
    migrated: { tasks: 0, sessions: 0 },
  }));
}
