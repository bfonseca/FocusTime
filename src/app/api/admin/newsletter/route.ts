import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { readPrefs } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const url = new URL(request.url);
    const format = url.searchParams.get('format');
    const q = url.searchParams.get('q')?.trim().toLowerCase() || '';

    const users = await prisma.user.findMany({
      where: { emailVerified: true },
      select: { id: true, email: true, name: true, notifications: true },
      orderBy: { createdAt: 'desc' },
    });

    const subscribers = users
      .filter((user) => {
        if (!q) return true;
        return (
          user.email.toLowerCase().includes(q) ||
          (user.name ?? '').toLowerCase().includes(q)
        );
      })
      .map((user) => {
        const prefs = readPrefs(user.notifications);
        return { id: user.id, email: user.email, name: user.name ?? '', notifications: prefs };
      });

    const counts = {
      total: subscribers.length,
      newsletter: subscribers.filter((s) => s.notifications.newsletter).length,
      productUpdates: subscribers.filter((s) => s.notifications.productUpdates).length,
      campaigns: subscribers.filter((s) => s.notifications.campaigns).length,
      supportReplies: subscribers.filter((s) => s.notifications.supportReplies).length,
    };

    if (format === 'csv') {
      const header = 'email,nome,newsletter,productUpdates,campaigns,supportReplies';
      const rows = subscribers.map((s) =>
        [
          csvCell(s.email),
          csvCell(s.name),
          s.notifications.newsletter ? 'Sim' : 'Nao',
          s.notifications.productUpdates ? 'Sim' : 'Nao',
          s.notifications.campaigns ? 'Sim' : 'Nao',
          s.notifications.supportReplies ? 'Sim' : 'Nao',
        ].join(',')
      );
      return new NextResponse(`\uFEFF${header}\n${rows.join('\n')}\n`, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="focustime-subscritores.csv"',
        },
      });
    }

    const campaigns = await prisma.contentItem.findMany({
      where: { type: 'newsletter' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, key: true, active: true, data: true, createdAt: true },
    });

    return NextResponse.json({
      subscribers,
      campaigns: campaigns.map((campaign) => {
        const data = (campaign.data ?? {}) as Record<string, unknown>;
        return {
          id: campaign.id,
          key: campaign.key,
          active: campaign.active,
          subject: String(data.subject ?? ''),
          createdAt: campaign.createdAt.toISOString(),
        };
      }),
      total: counts.total,
      counts,
    });
  } catch (error) {
    console.error('Admin newsletter list error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar a newsletter' }, { status: 500 });
  }
}
