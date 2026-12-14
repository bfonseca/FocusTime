import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requestPasswordReset } from '@/lib/password-reset';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().email().max(200),
});

/**
 * Pede um link de recuperação. Responde sempre 200 { ok: true } para não
 * revelar se o email está registado.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: true });
    }

    await requestPasswordReset(parsed.data.email);
  } catch (error) {
    console.error('Forgot password error:', error);
  }

  return NextResponse.json({ ok: true });
}
