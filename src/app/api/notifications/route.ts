import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const unread = searchParams.get('unread') === '1';
  const limit = Math.min(Number(searchParams.get('limit')) || 20, 50);

  const where = unread
    ? { userId: session.userId, readAt: null, NOT: { type: 'schedule.email-dedupe' } }
    : { userId: session.userId, NOT: { type: 'schedule.email-dedupe' } };

  const [notifications, unreadCount] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
    }),
    prisma.notification.count({
      where: {
        userId: session.userId,
        readAt: null,
        NOT: { type: 'schedule.email-dedupe' },
      },
    }),
  ]);

  return NextResponse.json({ notifications, unreadCount });
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const { all } = body;

  if (all === true) {
    const result = await prisma.notification.updateMany({
      where: { userId: session.userId, readAt: null },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ success: true, updated: result.count });
  }

  return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
}