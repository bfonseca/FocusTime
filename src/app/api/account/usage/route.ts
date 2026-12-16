import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { normalizeTier } from '@/lib/tiers';
import { checkOverLimitResolved, resolveTierLimits } from '@/lib/tier-limits';
import { getUsageCounts } from '@/lib/usage';

// GET /api/account/usage
// Contagem do que já existe na conta + limites do plano. Usado pela modal
// de importação para avisar de conflitos e limites.
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const [user, counts, sessions] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.userId }, select: { tier: true } }),
      getUsageCounts(session.userId),
      prisma.timerSession.count({ where: { userId: session.userId, status: 'COMPLETED' } }),
    ]);
    const limits = await resolveTierLimits(user?.tier);

    return NextResponse.json({
      tier: normalizeTier(user?.tier),
      counts,
      sessions,
      limits,
      overLimit: await checkOverLimitResolved(user?.tier, counts),
    });
  } catch (error) {
    console.error('Usage error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
