import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { requireApiAuth, apiJsonError } from '@/lib/api-auth';
import { accessibleTeamIds, canActOnResource, checkTeamCreate } from '@/lib/resource-access';
import { getAccountLimitAccess, isClientLocked, isProjectLocked, paywallResponse } from '@/lib/account-access';

const projectSchema = z.object({
  name: z.string().trim().min(1, 'Nome obrigatório').max(200),
  description: z.string().max(4000).optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  hourlyRate: z.number().int().min(0).optional().nullable(),
  estimatedSeconds: z.number().int().positive().optional().nullable(),
  teamId: z.string().min(1).optional().nullable(),
  clientId: z.string().optional().nullable(),
  pomodoroConfig: z
    .object({
      work: z.number().int().positive(),
      shortBreak: z.number().int().positive(),
      longBreak: z.number().int().positive(),
      longBreakInterval: z.number().int().positive(),
    })
    .optional(),
});

export async function GET(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'read');
  if (!auth) return response;

  try {
    const teamIds = await accessibleTeamIds(auth.userId, 'projects.view');
    const [access, projects] = await Promise.all([
      getAccountLimitAccess(auth.userId),
      prisma.project.findMany({
        where: {
          OR: [
            { userId: auth.userId },
            ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
          ],
        },
        include: {
          client: { select: { id: true, name: true } },
          _count: { select: { tasks: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    return NextResponse.json({
      projects: projects.map((project) => ({
        ...project,
        locked: isProjectLocked(access, project),
      })),
    });
  } catch (error) {
    console.error('API v1 list projects error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}

export async function POST(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'write');
  if (!auth) return response;

  try {
    const body = await request.json().catch(() => null);
    const data = projectSchema.parse(body);

    const teamCheck = await checkTeamCreate(auth.userId, data.teamId, 'projects.create');
    if (!teamCheck.ok) {
      return apiJsonError(teamCheck.error ?? 'Sem permissão', teamCheck.status ?? 403, 'FORBIDDEN');
    }

    if (data.clientId) {
      const client = await prisma.client.findUnique({ where: { id: data.clientId } });
      if (!client) return apiJsonError('Cliente não encontrado', 404, 'CLIENT_NOT_FOUND');
      const access = await getAccountLimitAccess(auth.userId);
      if (isClientLocked(access, client)) return paywallResponse('clients');
      if (!(await canActOnResource(auth.userId, client, 'clients.view'))) {
        return apiJsonError('Cliente não encontrado', 404, 'CLIENT_NOT_FOUND');
      }
      if (data.teamId && client.teamId && client.teamId !== data.teamId) {
        return apiJsonError('O cliente pertence a outra equipa', 400, 'CLIENT_TEAM_MISMATCH');
      }
    }

    const project = await prisma.project.create({
      data: {
        ...data,
        teamId: data.teamId ?? null,
        pomodoroConfig: data.pomodoroConfig || {
          work: 25,
          shortBreak: 5,
          longBreak: 15,
          longBreakInterval: 4,
        },
        userId: auth.userId,
      },
      include: { client: { select: { id: true, name: true } } },
    });

    const after = await getAccountLimitAccess(auth.userId);
    return NextResponse.json(
      { project: { ...project, locked: isProjectLocked(after, project) } },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return apiJsonError(error.errors[0].message, 400, 'VALIDATION_ERROR');
    }
    console.error('API v1 create project error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}
