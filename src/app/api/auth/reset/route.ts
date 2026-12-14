import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { resetPassword } from '@/lib/password-reset';

export const dynamic = 'force-dynamic';

const schema = z.object({
  token: z.string().min(16).max(400),
  // Mesmo mínimo do registo (src/app/api/auth/register/route.ts).
  password: z.string().min(6, 'Password deve ter pelo menos 6 caracteres').max(200),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
        { status: 400 }
      );
    }

    const result = await resetPassword(parsed.data.token, parsed.data.password);

    if (!result.ok) {
      const error =
        result.reason === 'expired'
          ? 'Este link expirou. Pede um novo email de recuperação.'
          : result.reason === 'used'
            ? 'Este link já foi utilizado. Pede um novo email de recuperação.'
            : 'Link inválido. Pede um novo email de recuperação.';
      return NextResponse.json({ error }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: 'Não foi possível alterar a password' }, { status: 500 });
  }
}
