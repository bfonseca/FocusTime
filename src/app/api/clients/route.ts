import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { z } from 'zod';

const clientSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();

    const clients = await prisma.client.findMany({
      where: {
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
      include: {
        _count: { select: { projects: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ clients });
  } catch (error) {
    console.error('Get clients error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json();
    const data = clientSchema.parse(body);

    // Check tier limits
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { tier: true },
    });

    const TIER_LIMITS = {
      FREE: 1,
      PERSONAL: -1,
      TEAM: -1,
    };

    const limit = TIER_LIMITS[user?.tier as keyof typeof TIER_LIMITS] || 1;
    if (limit !== -1) {
      const clientCount = await prisma.client.count({
        where: { userId: session.userId },
      });
      if (clientCount >= limit) {
        return NextResponse.json(
          { error: `Limite de ${limit} cliente atingido no plano gratuito` },
          { status: 403 }
        );
      }
    }

    const client = await prisma.client.create({
      data: {
        ...data,
        userId: session.userId,
      },
    });

    return NextResponse.json({ client }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create client error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}