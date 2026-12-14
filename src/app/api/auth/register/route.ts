import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { issueVerificationCode } from '@/lib/verification';
import { mailConfigured } from '@/lib/mail';
import { clientIp, verifyTurnstile } from '@/lib/turnstile';

const registerSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Password deve ter pelo menos 6 caracteres'),
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').optional(),
  fingerprint: z.string().optional(),
  turnstileToken: z.string().max(2048).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
        { status: 400 }
      );
    }
    const { email, password, name } = parsed.data;
    const normalized = email.toLowerCase().trim();

    const captcha = await verifyTurnstile(parsed.data.turnstileToken, {
      action: 'register',
      ip: clientIp(request),
    });
    if (!captcha.ok) {
      return NextResponse.json(
        { error: 'Confirmação de segurança inválida. Tenta outra vez.' },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({ where: { email: normalized } });

    if (existingUser) {
      // conta criada mas nunca verificada: reenvia o código em vez de bloquear
      if (!existingUser.emailVerified && existingUser.passwordHash) {
        const stillValid = await bcrypt.compare(password, existingUser.passwordHash);
        if (stillValid) {
          const { devCode } = await issueVerificationCode(existingUser);
          return NextResponse.json({
            requiresVerification: true,
            email: normalized,
            resent: true,
            ...(devCode ? { devCode } : {}),
          });
        }
      }
      return NextResponse.json({ error: 'Este email já está registado' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email: normalized,
        passwordHash,
        name,
        tier: 'FREE',
        emailVerified: false,
      },
    });

    const { devCode, mailSent } = await issueVerificationCode(user);
    if (!mailSent && process.env.NODE_ENV === 'production') {
      // sem SMTP a conta ficaria inacessível: avisa em vez de fingir sucesso
      await prisma.user.delete({ where: { id: user.id } }).catch(() => null);
      return NextResponse.json(
        { error: 'Envio de email indisponível. Tenta mais tarde.' },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        requiresVerification: true,
        email: user.email,
        ...(devCode ? { devCode } : {}),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Register error:', error);
    return NextResponse.json({ error: 'Não foi possível criar a conta' }, { status: 500 });
  }
}
