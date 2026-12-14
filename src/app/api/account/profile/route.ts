import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const profileSchema = z.object({
  name: z.string().max(120).optional().transform((v) => (v === '' ? null : v)),
  hourlyRate: z
    .number()
    .int()
    .min(0)
    .max(10_000_000)
    .nullable()
    .optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      tier: true,
      hourlyRate: true,
      emailVerified: true,
      subscriptionStatus: true,
      subscriptionPeriodEnd: true,
    },
  });

  if (!user) return NextResponse.json({ error: 'Conta não encontrada' }, { status: 404 });

  return NextResponse.json(user);
}

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

  const parsed = profileSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos' },
      { status: 400 }
    );
  }

  const { name, hourlyRate } = parsed.data;
  const data: { name?: string | null; hourlyRate?: number | null } = {};
  if (name !== undefined) data.name = name;
  if (hourlyRate !== undefined) data.hourlyRate = hourlyRate;

  const user = await prisma.user.update({
    where: { id: session.userId },
    data,
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      tier: true,
      hourlyRate: true,
      emailVerified: true,
      subscriptionStatus: true,
      subscriptionPeriodEnd: true,
    },
  });

  await logAudit({
    actorId: session.userId,
    action: 'account.profile.update',
    entityType: 'User',
    entityId: session.userId,
    metadata: { changed: Object.keys(data) },
  });

  return NextResponse.json(user);
}