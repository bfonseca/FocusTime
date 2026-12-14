import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { clientIp, verifyTurnstile } from '@/lib/turnstile';

export const dynamic = 'force-dynamic';

const schema = z.object({
  email: z.string().email().max(200),
  subject: z.string().min(2).max(200),
  message: z.string().min(5).max(5000),
  // honeypot: se vier preenchido, é bot
  website: z.string().max(0).optional(),
  turnstileToken: z.string().max(2048).optional(),
});

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  const session = await getSession();
  const { email, subject, message } = parsed.data;

  const captcha = await verifyTurnstile(parsed.data.turnstileToken, {
    action: 'support',
    ip: clientIp(request),
  });
  if (!captcha.ok) {
    return NextResponse.json({ error: 'Confirmação de segurança inválida.' }, { status: 400 });
  }

  const key = `ticket-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

  try {
    await prisma.contentItem.create({
      data: {
        type: 'support',
        key,
        data: {
          email,
          subject,
          message,
          status: 'new',
          ...(session?.userId ? { userId: session.userId } : {}),
        } as Prisma.InputJsonValue,
        active: true,
      },
    });
    return NextResponse.json({ ok: true, reference: key }, { status: 201 });
  } catch (error) {
    console.error('Support API error:', error);
    return NextResponse.json({ error: 'Não foi possível enviar' }, { status: 500 });
  }
}
