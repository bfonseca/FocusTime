import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const logs = await prisma.auditLog.findMany({
      where: { action: 'account.delete' },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        createdAt: true,
        entityId: true,
        metadata: true,
      },
    });

    const requests = logs.map((log) => {
      const meta = (log.metadata ?? {}) as Record<string, unknown>;
      return {
        id: log.id,
        createdAt: log.createdAt,
        userId: log.entityId,
        email: typeof meta.email === 'string' ? meta.email : null,
        archiveId: typeof meta.archiveId === 'string' ? meta.archiveId : null,
        purgeAfter: typeof meta.purgeAfter === 'string' ? meta.purgeAfter : null,
        stripeSubscriptionCanceled: Boolean(meta.stripeSubscriptionCanceled),
      };
    });

    return NextResponse.json({ requests });
  } catch (error) {
    console.error('GDPR deletion requests error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar os pedidos' }, { status: 500 });
  }
}
