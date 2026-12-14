import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/admin';
import { logAudit } from '@/lib/audit';
import { archiveConfigured, purgeArchive, restoreArchive } from '@/lib/archive';

export const dynamic = 'force-dynamic';

const schema = z.object({
  action: z.enum(['restore', 'purge']),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ archiveId: string }> }
) {
  const { user: admin, response } = await requireAdmin();
  if (response) return response;
  if (!archiveConfigured()) {
    return NextResponse.json({ error: 'Arquivo não configurado' }, { status: 503 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
  }

  const { archiveId } = await params;
  try {
    if (parsed.data.action === 'purge') {
      const purged = await purgeArchive(archiveId);
      if (!purged) {
        return NextResponse.json({ error: 'Conta arquivada não encontrada' }, { status: 404 });
      }
      await logAudit({
        actorId: admin.id,
        action: 'admin.archive.purge',
        entityType: 'ArchivedAccount',
        entityId: archiveId,
      });
      return NextResponse.json({ ok: true, action: 'purge' });
    }

    const restored = await restoreArchive(archiveId);
    await logAudit({
      actorId: admin.id,
      action: 'admin.archive.restore',
      entityType: 'ArchivedAccount',
      entityId: archiveId,
      metadata: { userId: restored.id, email: restored.email },
    });
    return NextResponse.json({ ok: true, action: 'restore', user: restored });
  } catch (error) {
    console.error('Admin archive action error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Não foi possível concluir a ação' },
      { status: 409 }
    );
  }
}
