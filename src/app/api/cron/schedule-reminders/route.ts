import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { sendMail, mailLayout } from '@/lib/mail';
import { normalizeScheduleNotifications } from '@/lib/schedule-core';
import { readSchedulePrefs } from '@/lib/notifications';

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

  const now = new Date();
  const sixtyMin = 60 * 60 * 1000;

  const blocks = await prisma.planBlock.findMany({
    where: {
      startAt: { gt: now, lte: new Date(now.getTime() + sixtyMin) },
      userId: { not: null },
    },
    include: {
      user: { select: { id: true, email: true, name: true, emailVerified: true, notifications: true } },
      team: { select: { id: true, scheduleNotifications: true } },
    },
  });

  let created = 0;
  let emailed = 0;
  let skipped = 0;

  for (const block of blocks) {
    // block.user is guaranteed not-null by where clause, but TS doesn't know
    const user = block.user;
    if (!user || !block.userId) {
      skipped += 1;
      continue;
    }
    const teamDefault = block.team?.scheduleNotifications ?? null;

    const prefs = readSchedulePrefs(user.notifications, teamDefault);

    const msUntil = block.startAt.getTime() - now.getTime();
    if (msUntil <= 0 || msUntil > prefs.reminderMinutes * 60000) continue;

    const dedupeKey = `block-reminder:${block.id}:${prefs.reminderMinutes}`;
    const startLabel = new Intl.DateTimeFormat('pt-PT', {
      timeZone: 'Europe/Lisbon',
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(block.startAt));

    try {
      await prisma.notification.create({
        data: {
          userId: block.userId,
          type: prefs.inApp ? 'schedule.reminder' : 'schedule.email-dedupe',
          title: 'Bloco a começar em breve',
          body: `${block.title} começa às ${startLabel}`,
          link: '/agenda',
          dedupeKey,
          readAt: prefs.inApp ? null : new Date(),
        },
      });
      created += 1;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        skipped += 1;
        continue;
      }
      throw error;
    }

    // Send email if enabled and user has verified email
    if (prefs.email && user.emailVerified && user.email) {
      try {
        await sendMail({
          to: user.email,
          subject: `Lembrete: ${block.title}`,
          html: mailLayout('Bloco a começar em breve', `<p>${block.title} começa às ${new Intl.DateTimeFormat('pt-PT', {
            timeZone: 'Europe/Lisbon',
            hour: '2-digit',
            minute: '2-digit',
          }).format(new Date(block.startAt))} (${new Intl.DateTimeFormat('pt-PT', {
            timeZone: 'Europe/Lisbon',
            weekday: 'short',
          }).format(new Date(block.startAt))})</p>`),
        });
        emailed += 1;
      } catch (emailError) {
        console.error('Email reminder error:', emailError);
        // continue on email error
      }
    }
  }

  return NextResponse.json({ ok: true, checked: blocks.length, created, emailed, skipped });
}

export async function GET(request: NextRequest) {
  return run(request);
}

export async function POST(request: NextRequest) {
  return run(request);
}