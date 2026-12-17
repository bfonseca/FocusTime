import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getAccountLimitAccess } from '@/lib/account-access';

// GET /api/account/usage
// Contagem do que já existe na conta + limites do plano. Usado pela modal
// de importação para avisar de conflitos e limites.
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const [access, sessions] = await Promise.all([
      getAccountLimitAccess(session.userId),
      prisma.timerSession.count({ where: { userId: session.userId, status: 'COMPLETED' } }),
    ]);

    return NextResponse.json({
      tier: access.tier,
      counts: access.counts,
      sessions,
      limits: access.limits,
      overLimit: access.overLimit,
    });
  } catch (error) {
    console.error('Usage error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
