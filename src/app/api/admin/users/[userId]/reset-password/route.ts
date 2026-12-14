import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { logAudit } from '@/lib/audit';
import { requestPasswordReset } from '@/lib/password-reset';

export const dynamic = 'force-dynamic';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { user: admin, response } = await requireAdmin();
  if (response) return response;

  try {
    const { userId } = await params;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });

    if (!user) {
      return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
    }

    await requestPasswordReset(user.email);

    await logAudit({
      actorId: admin.id,
      action: 'admin.user.reset_password',
      entityType: 'User',
      entityId: userId,
      metadata: { email: user.email },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('Admin password reset error:', error);
    return NextResponse.json({ error: 'Não foi possível enviar o email de recuperação' }, { status: 500 });
  }
}