import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

interface TicketData {
  email?: string;
  subject?: string;
  message?: string;
  status?: string;
  userId?: string;
}

export async function GET(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const url = new URL(request.url);
    const status = url.searchParams.get('status')?.trim() || 'all';
    const q = url.searchParams.get('q')?.trim().toLowerCase() || '';
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(url.searchParams.get('pageSize') ?? 20) || 20));

    const items = await prisma.contentItem.findMany({
      where: { type: 'support' },
      orderBy: { createdAt: 'desc' },
    });

    const all = items.map((item) => {
      const data = (item.data ?? {}) as TicketData;
      return {
        id: item.id,
        key: item.key,
        createdAt: item.createdAt.toISOString(),
        active: item.active,
        data: {
          email: data.email ?? '',
          subject: data.subject ?? '',
          message: data.message ?? '',
          status: data.status ?? 'new',
        },
      };
    });

    const counts = {
      all: all.length,
      new: all.filter((t) => t.data.status === 'new').length,
      open: all.filter((t) => t.data.status === 'open').length,
      closed: all.filter((t) => t.data.status === 'closed').length,
    };

    const filtered = all.filter((ticket) => {
      if (status !== 'all' && ticket.data.status !== status) return false;
      if (!q) return true;
      return (
        ticket.data.email.toLowerCase().includes(q) ||
        ticket.data.subject.toLowerCase().includes(q) ||
        ticket.data.message.toLowerCase().includes(q)
      );
    });

    const total = filtered.length;
    const start = (page - 1) * pageSize;
    return NextResponse.json({
      tickets: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      counts,
    });
  } catch (error) {
    console.error('Admin support list error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar os tickets' }, { status: 500 });
  }
}
