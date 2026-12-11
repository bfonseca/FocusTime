import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { createToken, setAuthCookie } from '@/lib/auth';
import { checkVerificationCode, markVerified } from '@/lib/verification';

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

  const token = await createToken({ userId: user.id, email: user.email, tier: user.tier });
  await setAuthCookie(token);

  let migrated = { tasks: 0, sessions: 0 };
  if (parsed.data.fingerprint) {
    try {
      const migrationResponse = await fetch(new URL('/api/anonymous/migrate', request.url), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: request.headers.get('cookie') || '',
        },
        body: JSON.stringify({ fingerprint: parsed.data.fingerprint }),
      });
      if (migrationResponse.ok) {
        const migrationResult = await migrationResponse.json();
        migrated = migrationResult.migrated || { tasks: 0, sessions: 0 };
      }
    } catch (error) {
      console.error('Migration failed:', error);
    }
  }

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      tier: user.tier,
    },
    migrated,
  });
}
