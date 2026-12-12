import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { checkOverLimit, tierLimits, normalizeTier } from '@/lib/tiers';

// GET /api/account/usage
// Contagem do que já existe na conta + limites do plano. Usado pela modal
// de importação para avisar de conflitos e limites.
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const [user, tasks, projects, clients, sessions] = await Promise.all([
      prisma.user.findUnique({ where: { id: session.userId }, select: { tier: true } }),
      prisma.task.count({ where: { userId: session.userId } }),
      prisma.project.count({ where: { userId: session.userId } }),
      prisma.client.count({ where: { userId: session.userId } }),
      prisma.timerSession.count({ where: { userId: session.userId, status: 'COMPLETED' } }),
    ]);

    const counts = { tasks, projects, clients };
    const limits = tierLimits(user?.tier);

    return NextResponse.json({
      tier: normalizeTier(user?.tier),
      counts,
      sessions,
      limits,
      overLimit: checkOverLimit(user?.tier, counts),
    });
  } catch (error) {
    console.error('Usage error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
