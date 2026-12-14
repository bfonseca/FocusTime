import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { logAudit } from '@/lib/audit';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  name: z.string().nullable().optional(),
  tier: z.enum(['FREE', 'PERSONAL', 'PERSONAL_PLUS', 'TEAM', 'TEAM_PLUS']).optional(),
  hourlyRate: z.number().int().nullable().optional(),
  emailVerified: z.boolean().optional(),
  action: z.enum(['suspend', 'reactivate']).optional(),
}).refine((data) => Object.keys(data).length > 0, { message: 'Nenhum campo para atualizar' });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const { userId } = await params;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        tier: true,
        hourlyRate: true,
        emailVerified: true,
        suspendedAt: true,
        subscriptionStatus: true,
        subscriptionPeriodEnd: true,
        createdAt: true,
        stripeCustomerId: true,
        stripeSubscriptionId: true,
        _count: {
          select: {
            clients: true,
            projects: true,
            tasks: true,
            timerSessions: true,
            teamMemberships: true,
            ownedTeams: true,
          },
        },
        teamMemberships: {
          select: {
            team: {
              select: { id: true, name: true },
            },
            role: true,
            joinedAt: true,
          },
        },
        ownedTeams: {
          select: {
            id: true,
            name: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
    }

    return NextResponse.json({ user });
  } catch (error) {
    console.error('Admin user detail error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar o utilizador' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { user: admin, response } = await requireAdmin();
  if (response) return response;

  try {
    const { userId } = await params;

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
        tier: true,
        hourlyRate: true,
        emailVerified: true,
        suspendedAt: true,
        subscriptionStatus: true,
      },
    });

    if (!target) {
      return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
    }

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos', details: parsed.error.flatten() }, { status: 400 });
    }

    const data = parsed.data;
    const before: Record<string, unknown> = {
      name: target.name,
      tier: target.tier,
      hourlyRate: target.hourlyRate,
      emailVerified: target.emailVerified,
      suspendedAt: target.suspendedAt,
    };
    const after: Record<string, unknown> = { ...before };
    const updateData: Record<string, unknown> = {};

    if (data.name !== undefined) {
      updateData.name = data.name;
      after.name = data.name;
    }
    if (data.tier !== undefined) {
      updateData.tier = data.tier;
      after.tier = data.tier;
    }
    if (data.hourlyRate !== undefined) {
      updateData.hourlyRate = data.hourlyRate;
      after.hourlyRate = data.hourlyRate;
    }
    if (data.emailVerified !== undefined) {
      updateData.emailVerified = data.emailVerified;
      after.emailVerified = data.emailVerified;
    }

    let action: 'admin.user.update' | 'admin.user.suspend' | 'admin.user.reactivate' = 'admin.user.update';
    if (data.action === 'suspend') {
      if (target.id === admin.id) {
        return NextResponse.json({ error: 'Não podes suspender a tua própria conta' }, { status: 400 });
      }
      updateData.suspendedAt = new Date();
      after.suspendedAt = new Date();
      action = 'admin.user.suspend';
    } else if (data.action === 'reactivate') {
      updateData.suspendedAt = null;
      after.suspendedAt = null;
      action = 'admin.user.reactivate';
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        email: true,
        name: true,
        tier: true,
        hourlyRate: true,
        emailVerified: true,
        suspendedAt: true,
        subscriptionStatus: true,
        subscriptionPeriodEnd: true,
      },
    });

    await logAudit({
      actorId: admin.id,
      action,
      entityType: 'User',
      entityId: userId,
      metadata: { before, after },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error('Admin user update error:', error);
    return NextResponse.json({ error: 'Não foi possível atualizar o utilizador' }, { status: 500 });
  }
}