import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { effectivePermissions, hasPermission } from '@/lib/permissions';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import {
  DEFAULT_TIMEZONE,
  DEFAULT_WORK_WEEK,
  isValidTimezone,
  normalizeScheduleNotifications,
  normalizeWorkWeek,
  validateWorkWeek,
} from '@/lib/schedule-core';

export const dynamic = 'force-dynamic';

function userScheduleNotifications(raw: unknown) {
  const data = (raw ?? {}) as Record<string, unknown>;
  return normalizeScheduleNotifications({
    inApp: data.scheduleInApp,
    email: data.scheduleEmail,
    reminderMinutes: data.scheduleReminderMinutes,
  });
}

async function readSettings(userId: string) {
  const [row, user] = await Promise.all([
    prisma.scheduleSettings.findUnique({ where: { userId } }),
    prisma.user.findUnique({ where: { id: userId }, select: { notifications: true } }),
  ]);
  return {
    timezone: row?.timezone ?? DEFAULT_TIMEZONE,
    workWeek: normalizeWorkWeek(row?.workWeek ?? DEFAULT_WORK_WEEK),
    bufferMinutes: row?.bufferMinutes ?? 5,
    defaultBlockMinutes: row?.defaultBlockMinutes ?? 60,
    notifications: userScheduleNotifications(user?.notifications),
  };
}

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const [settings, memberships] = await Promise.all([
      readSettings(session.userId),
      prisma.teamMember.findMany({
        where: { userId: session.userId },
        include: { team: true },
        orderBy: { joinedAt: 'asc' },
      }),
    ]);

    const teams = memberships.map((membership) => {
      const perms = effectivePermissions(membership.role, membership.permissions);
      const canManage =
        membership.role === 'OWNER' || hasPermission(membership.role, membership.permissions, 'schedule.manage');
      return {
        id: membership.team.id,
        name: membership.team.name,
        role: membership.role,
        canManage,
        canView: canManage || perms.has('schedule.view'),
        schedulePrivacy: membership.team.schedulePrivacy,
        scheduleNotifications: normalizeScheduleNotifications(membership.team.scheduleNotifications),
      };
    });

    return NextResponse.json({ settings, teams });
  } catch (error) {
    console.error('Get schedule settings error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

const putSchema = z.object({
  timezone: z.string().min(1).max(64).optional(),
  workWeek: z.unknown().optional(),
  bufferMinutes: z.number().int().min(0).max(60).optional(),
  defaultBlockMinutes: z.number().int().min(15).max(480).optional(),
  notifications: z
    .object({
      inApp: z.boolean().optional(),
      email: z.boolean().optional(),
      reminderMinutes: z.number().int().optional(),
    })
    .optional(),
});

export async function PUT(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await request.json().catch(() => null);
    const parsed = putSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }
    const { timezone, workWeek, bufferMinutes, defaultBlockMinutes, notifications } = parsed.data;

    if (timezone !== undefined && !isValidTimezone(timezone)) {
      return NextResponse.json({ error: 'Fuso horário inválido' }, { status: 400 });
    }
    let normalizedWeek: ReturnType<typeof validateWorkWeek> | null = null;
    if (workWeek !== undefined) {
      const checked = validateWorkWeek(workWeek);
      if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
      normalizedWeek = checked;
    }

    const existing = await prisma.scheduleSettings.findUnique({ where: { userId: session.userId } });
    const nextWorkWeek =
      normalizedWeek && normalizedWeek.ok
        ? normalizedWeek.workWeek
        : normalizeWorkWeek(existing?.workWeek ?? DEFAULT_WORK_WEEK);
    const nextTimezone = timezone ?? existing?.timezone ?? DEFAULT_TIMEZONE;
    const nextBuffer = bufferMinutes ?? existing?.bufferMinutes ?? 5;
    const nextDefault = defaultBlockMinutes ?? existing?.defaultBlockMinutes ?? 60;

    await prisma.scheduleSettings.upsert({
      where: { userId: session.userId },
      update: {
        timezone: nextTimezone,
        workWeek: nextWorkWeek as unknown as Prisma.InputJsonValue,
        bufferMinutes: nextBuffer,
        defaultBlockMinutes: nextDefault,
      },
      create: {
        userId: session.userId,
        timezone: nextTimezone,
        workWeek: nextWorkWeek as unknown as Prisma.InputJsonValue,
        bufferMinutes: nextBuffer,
        defaultBlockMinutes: nextDefault,
      },
    });

    if (notifications) {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { notifications: true },
      });
      const current = (user?.notifications ?? {}) as Record<string, unknown>;
      const merged = normalizeScheduleNotifications({
        inApp: notifications.inApp ?? current.scheduleInApp,
        email: notifications.email ?? current.scheduleEmail,
        reminderMinutes: notifications.reminderMinutes ?? current.scheduleReminderMinutes,
      });
      await prisma.user.update({
        where: { id: session.userId },
        data: {
          notifications: {
            ...current,
            scheduleInApp: merged.inApp,
            scheduleEmail: merged.email,
            scheduleReminderMinutes: merged.reminderMinutes,
          } as unknown as Prisma.InputJsonValue,
        },
      });
    }

    const settings = await readSettings(session.userId);
    await logAudit({
      actorId: session.userId,
      action: 'schedule.settings.update',
      entityType: 'ScheduleSettings',
      entityId: session.userId,
      metadata: { timezone: nextTimezone, bufferMinutes: nextBuffer, defaultBlockMinutes: nextDefault },
    });

    return NextResponse.json({ settings });
  } catch (error) {
    console.error('Update schedule settings error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
