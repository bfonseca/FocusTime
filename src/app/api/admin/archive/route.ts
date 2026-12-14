import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin';
import { archiveConfigured, listArchives } from '@/lib/archive';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  if (!archiveConfigured()) {
    return NextResponse.json({ configured: false, archives: [], total: 0 });
  }

  try {
    const url = new URL(request.url);
    const q = url.searchParams.get('q')?.trim() || undefined;
    const includeRestored = url.searchParams.get('restored') === '1';
    const result = await listArchives({ q, includeRestored, limit: 100 });
    return NextResponse.json({ configured: true, ...result });
  } catch (error) {
    console.error('Admin archive list error:', error);
    return NextResponse.json({ error: 'Não foi possível consultar o arquivo' }, { status: 500 });
  }
}
