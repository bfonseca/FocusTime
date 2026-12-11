import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { issueVerificationCode } from '@/lib/verification';

export const dynamic = 'force-dynamic';

const schema = z.object({ email: z.string().email() });

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Email inválido' }, { status: 400 });
  }
  const email = parsed.data.email.toLowerCase().trim();
  const user = await prisma.user.findUnique({ where: { email } });

  // resposta igual exista ou não a conta, para não revelar emails registados
  if (!user || user.emailVerified) {
    return NextResponse.json({ ok: true });
  }

  const { devCode } = await issueVerificationCode(user);
  return NextResponse.json({ ok: true, ...(devCode ? { devCode } : {}) });
}
