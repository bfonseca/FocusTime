import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { DEFAULT_PREFS, readPrefs, readSchedulePrefs } from '@/lib/notifications';

export const dynamic = 'force-dynamic';

const schema = z.object({
  newsletter: z.boolean().optional(),
  productUpdates: z.boolean().optional(),
  campaigns: z.boolean().optional(),
  supportReplies: z.boolean().optional(),
  scheduleInApp: z.boolean().optional(),
  scheduleEmail: z.boolean().optional(),
  scheduleReminderMinutes: z.number().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { email: true, name: true, tier: true, notifications: true, emailVerified: true },
  });
  if (!user) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  return NextResponse.json({
    user: {
      email: user.email,
      name: user.name,
      tier: user.tier,
      emailVerified: user.emailVerified,
    },
    notifications: readPrefs(user.notifications),
  });
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });

  const current = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { notifications: true },
  });
  const merged = { ...DEFAULT_PREFS, ...readPrefs(current?.notifications), ...parsed.data };

  await prisma.user.update({
    where: { id: session.userId },
    data: { notifications: merged as unknown as Prisma.InputJsonValue },
  });

  return NextResponse.json({ notifications: merged });
}
