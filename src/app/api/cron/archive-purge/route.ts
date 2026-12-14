import { NextRequest, NextResponse } from 'next/server';
import { archiveConfigured, purgeExpiredArchives } from '@/lib/archive';

export const dynamic = 'force-dynamic';

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get('x-cron-secret');
  const query = new URL(request.url).searchParams.get('secret');
  return header === secret || query === secret;
}

async function run(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 403 });
  }
  if (!archiveConfigured()) {
    return NextResponse.json({ ok: true, purged: 0, configured: false });
  }
  try {
    const purged = await purgeExpiredArchives();
    return NextResponse.json({ ok: true, purged, configured: true });
  } catch (error) {
    console.error('Archive purge error:', error);
    return NextResponse.json({ error: 'Erro ao purgar arquivo' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return run(request);
}

export async function POST(request: NextRequest) {
  return run(request);
}
