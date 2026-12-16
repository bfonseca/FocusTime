import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { logAudit } from '@/lib/audit';
import { invalidateResolvedTierLimits } from '@/lib/tier-limits';

export const dynamic = 'force-dynamic';

const schema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(200),
  active: z.boolean(),
});

export async function POST(request: NextRequest) {
  const { user: admin, response } = await requireAdmin();
  if (response) return response;

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  try {
    const result = await prisma.contentItem.updateMany({
      where: { id: { in: parsed.data.ids } },
      data: { active: parsed.data.active },
    });
    invalidateResolvedTierLimits();
    await logAudit({
      actorId: admin?.id ?? null,
      action: parsed.data.active ? 'content.bulk_publish' : 'content.bulk_unpublish',
      entityType: 'ContentItem',
      entityId: parsed.data.ids[0],
      metadata: { count: result.count, ids: parsed.data.ids, active: parsed.data.active },
    });
    return NextResponse.json({ ok: true, updated: result.count });
  } catch (error) {
    console.error('Admin content bulk error:', error);
    return NextResponse.json({ error: 'Não foi possível atualizar os conteúdos' }, { status: 500 });
  }
}
