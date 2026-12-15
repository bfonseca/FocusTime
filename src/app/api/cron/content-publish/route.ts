import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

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

  try {
    const items = await prisma.contentItem.findMany({
      where: { type: { in: ['page', 'blog', 'faq'] }, active: false },
      select: { id: true, data: true },
    });
    const now = Date.now();
    const due = items.filter((item) => {
      const data = (item.data ?? {}) as Record<string, unknown>;
      const raw = data.publishAt ?? data.scheduledAt;
      if (typeof raw !== 'string' || !raw.trim()) return false;
      const time = new Date(raw).getTime();
      return Number.isFinite(time) && time <= now;
    });
    if (due.length === 0) {
      return NextResponse.json({ ok: true, published: 0 });
    }
    const result = await prisma.contentItem.updateMany({
      where: { id: { in: due.map((item) => item.id) } },
      data: { active: true },
    });
    return NextResponse.json({ ok: true, published: result.count });
  } catch (error) {
    console.error('Content publish cron error:', error);
    return NextResponse.json({ error: 'Erro ao publicar conteúdos agendados' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return run(request);
}

export async function POST(request: NextRequest) {
  return run(request);
}
