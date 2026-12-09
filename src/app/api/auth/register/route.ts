import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createToken, setAuthCookie } from '@/lib/auth';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

const registerSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Password deve ter pelo menos 6 caracteres'),
  name: z.string().min(2, 'Nome deve ter pelo menos 2 caracteres').optional(),
  fingerprint: z.string().optional(), // device fingerprint for anonymous migration
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, name, fingerprint } = registerSchema.parse(body);

    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: 'Este email já está registado' },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
      data: {
        email,
        passwordHash,
        name,
        tier: 'FREE',
      },
    });

    const token = await createToken({
      userId: user.id,
      email: user.email,
      tier: user.tier,
    });

    await setAuthCookie(token);

    // Trigger anonymous migration if fingerprint provided
    let migrated = { tasks: 0, sessions: 0 };
    if (fingerprint) {
      try {
        const migrationResponse = await fetch(
          new URL('/api/anonymous/migrate', request.url),
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Cookie: request.headers.get('cookie') || '' },
            body: JSON.stringify({ fingerprint }),
          }
        );
        if (migrationResponse.ok) {
          const migrationResult = await migrationResponse.json();
          migrated = migrationResult.migrated || { tasks: 0, sessions: 0 };
        }
      } catch (migrationError) {
        console.error('Migration failed:', migrationError);
        // Don't fail registration if migration fails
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
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error('Register error:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}