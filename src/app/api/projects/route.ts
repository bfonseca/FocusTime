import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { accessibleTeamIds, checkTeamCreate, canActOnResource } from '@/lib/resource-access';
import {
  getAccountLimitAccess,
  isClientLocked,
  isProjectLocked,
  paywallResponse,
} from '@/lib/account-access';
import { z } from 'zod';

const projectSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  teamId: z.string().min(1).optional().nullable(),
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

    const teamIds = await accessibleTeamIds(session.userId, 'projects.view');
    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { userId: session.userId },
          ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
        ],
      },
      include: {
        client: true,
        tasks: {
          select: {
            id: true,
            estimatedSeconds: true,
            accumulatedSeconds: true,
            completed: true,
          },
        },
        _count: { select: { tasks: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const access = await getAccountLimitAccess(session.userId);
    const enrichedProjects = projects.map((project) => ({
      ...project,
      locked: isProjectLocked(access, project),
    }));

    return NextResponse.json({ projects: enrichedProjects });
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

    const teamCheck = await checkTeamCreate(session.userId, data.teamId, 'projects.create');
    if (!teamCheck.ok) {
      return NextResponse.json(
        { error: teamCheck.error ?? 'Sem permissão' },
        { status: teamCheck.status ?? 403 }
      );
    }

    // Verify client access if provided
    if (data.clientId) {
      const client = await prisma.client.findUnique({ where: { id: data.clientId } });
      if (!client) {
        return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
      }
      const access = await getAccountLimitAccess(session.userId);
      if (isClientLocked(access, client)) return paywallResponse('clients');
      if (!(await canActOnResource(session.userId, client, 'clients.view'))) {
        return NextResponse.json({ error: 'Cliente não encontrado' }, { status: 404 });
      }
      if (data.teamId && client.teamId && client.teamId !== data.teamId) {
        return NextResponse.json(
          { error: 'O cliente pertence a outra equipa' },
          { status: 400 }
        );
      }
    }

    const project = await prisma.project.create({
      data: {
        ...data,
        teamId: data.teamId ?? null,
        pomodoroConfig: data.pomodoroConfig || { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
        userId: session.userId,
      },
      include: { client: true },
    });

    const after = await getAccountLimitAccess(session.userId);
    return NextResponse.json(
      { project: { ...project, locked: isProjectLocked(after, project) } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create project error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}