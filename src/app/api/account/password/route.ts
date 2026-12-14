import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const passwordSchema = z.object({
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(200),
});

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const parsed = passwordSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
      { status: 400 }
    );
  }

  const { currentPassword, newPassword } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { passwordHash: true, email: true },
  });

  if (!user) return NextResponse.json({ error: 'Conta não encontrada' }, { status: 404 });

  // Se o utilizador tem password, exige a password atual correta.
  if (user.passwordHash) {
    if (!currentPassword) {
      return NextResponse.json(
        { error: 'Introduz a password atual' },
        { status: 400 }
      );
    }
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) {
      return NextResponse.json({ error: 'Password atual incorreta' }, { status: 401 });
    }
  } else {
    // Conta sem password (OAuth): permite definir password sem currentPassword.
    // Se currentPassword foi enviada, ignoramos (não há contra o que validar).
  }

  const newHash = await bcrypt.hash(newPassword, 10);

  await prisma.user.update({
    where: { id: session.userId },
    data: { passwordHash: newHash },
  });

  await logAudit({
    actorId: session.userId,
    action: 'account.password.change',
    entityType: 'User',
    entityId: session.userId,
    metadata: { email: user.email },
  });

  return NextResponse.json({ ok: true });
}