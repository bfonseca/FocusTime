import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { tierLimits } from '@/lib/tiers';
import { z } from 'zod';

const projectSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  clientId: z.string().optional().nullable(),
  pomodoroConfig: z.object({
    work: z.number().int().positive(),
    shortBreak: z.number().int().positive(),
    longBreak: z.number().int().positive(),
    longBreakInterval: z.number().int().positive(),
  }).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();

    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
      include: {
        client: true,
        _count: { select: { tasks: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return NextResponse.json({ projects });
  } catch (error) {
    console.error('Get projects error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAuth();
    const body = await request.json();
    const data = projectSchema.parse(body);

    // Check tier limits (projetos são limitados por cliente)
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { tier: true },
    });

    const limit = tierLimits(user?.tier).projects;
    if (limit !== -1) {
      const projectCount = await prisma.project.count({
        where: { userId: session.userId, clientId: data.clientId ?? null },
      });
      if (projectCount >= limit) {
        return NextResponse.json(
          { error: `Limite de ${limit} projetos por cliente atingido no plano atual` },
          { status: 403 }
        );
      }
    }

    // Verify client access if provided
    if (data.clientId) {
      const client = await prisma.client.findFirst({
        where: {
          id: data.clientId,
          OR: [
            { userId: session.userId },
            { team: { members: { some: { userId: session.userId } } } },
          ],
        },
      });
      if (!client) {
        return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
      }
    }

    const project = await prisma.project.create({
      data: {
        ...data,
        pomodoroConfig: data.pomodoroConfig || { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
        userId: session.userId,
      },
      include: { client: true },
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create project error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}