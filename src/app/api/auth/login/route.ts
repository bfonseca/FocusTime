import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { appendLegacyCookieClear, createToken, setAuthCookie } from '@/lib/auth';
import { isAdminEmail } from '@/lib/admin';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getArchiveByEmail, restoreArchive } from '@/lib/archive';

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Password deve ter pelo menos 6 caracteres'),
  fingerprint: z.string().optional(), // device fingerprint for anonymous migration
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, fingerprint } = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.passwordHash) {
      // Conta eliminada? Se a password corresponder ao arquivo, recupera a conta.
      if (!user) {
        try {
          const archived = await getArchiveByEmail(email, { includeSnapshot: true });
          const archivedHash =
            archived?.snapshot?.user && typeof archived.snapshot.user.passwordHash === 'string'
              ? archived.snapshot.user.passwordHash
              : null;
          if (archived && archivedHash && (await bcrypt.compare(password, archivedHash))) {
            try {
              const restored = await restoreArchive(archived.meta.id);
              const token = await createToken({
                userId: restored.id,
                email: restored.email,
                tier: restored.tier,
              });
              await setAuthCookie(token);
              return appendLegacyCookieClear(NextResponse.json({
                user: {
                  id: restored.id,
                  email: restored.email,
                  name: restored.name,
                  avatarUrl: restored.avatarUrl,
                  tier: restored.tier,
                  isAdmin: isAdminEmail(restored.email),
                },
                restored: true,
                migrated: { tasks: 0, sessions: 0 },
              }));
            } catch (error) {
              console.error('Archive restore error:', error);
              return NextResponse.json(
                { error: error instanceof Error ? error.message : 'Não foi possível recuperar a conta' },
                { status: 409 }
              );
            }
          }
        } catch (error) {
          console.error('Archive lookup error:', error);
        }
      }
      return NextResponse.json(
        { error: 'Credenciais inválidas' },
        { status: 401 }
      );
    }

    const isValid = await bcrypt.compare(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Credenciais inválidas' },
        { status: 401 }
      );
    }

    if (!user.emailVerified) {
      return NextResponse.json(
        {
          error: 'Conta por confirmar. Introduz o código que enviámos para o teu email.',
          requiresVerification: true,
          email: user.email,
        },
        { status: 403 }
      );
    }

    if (user.suspendedAt) {
      return NextResponse.json(
        { error: 'Conta suspensa. Contacta o suporte.' },
        { status: 403 }
      );
    }

    const token = await createToken({
      userId: user.id,
      email: user.email,
      tier: user.tier,
    });

    await setAuthCookie(token);

    // A importação dos dados locais é decidida pelo utilizador no cliente
    // (modal "guardar registos?"), por isso não migramos aqui.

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
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      );
    }
    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Erro interno do servidor' },
      { status: 500 }
    );
  }
}