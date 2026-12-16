import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const { read } = await request.json().catch(() => ({ read: true }));

  const notification = await prisma.notification.findUnique({
    where: { id },
  });

  if (!notification || notification.userId !== session.userId) {
    return NextResponse.json({ error: 'Não encontrado' }, { status: 404 });
  }

  const updated = await prisma.notification.update({
    where: { id },
    data: { readAt: read === false ? null : new Date() },
    select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
  });

  return NextResponse.json({ notification: updated });
}