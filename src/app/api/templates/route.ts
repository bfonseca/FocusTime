import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth, requireTier } from '@/lib/auth';
import { z } from 'zod';

const templateSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(200),
  description: z.string().optional(),
  sourceType: z.enum(['manual', 'from_project']).default('manual'),
  sourceProjectId: z.string().optional(),
  data: z.object({
    project: z.object({
      name: z.string(),
      description: z.string().optional(),
      color: z.string().optional(),
      pomodoroConfig: z.object({
        work: z.number(),
        shortBreak: z.number(),
        longBreak: z.number(),
        longBreakInterval: z.number(),
      }).optional(),
    }),
    tasks: z.array(z.object({
      name: z.string(),
      description: z.string().optional(),
      estimatedSeconds: z.number().optional(),
      position: z.number(),
    })),
  }),
});

export async function GET(request: NextRequest) {
  try {
    const session = await requireAuth();

    const templates = await prisma.template.findMany({
      where: {
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
      include: {
        sourceProject: {
          select: { id: true, name: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ templates });
  } catch (error) {
    console.error('Get templates error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    // Require paid tier for templates
    await requireTier(['PERSONAL', 'TEAM']);
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const body = await request.json();
    const data = templateSchema.parse(body);

    // If sourceType is from_project, verify project access
    if (data.sourceType === 'from_project' && data.sourceProjectId) {
      const project = await prisma.project.findFirst({
        where: {
          id: data.sourceProjectId,
          OR: [
            { userId: session.userId },
            { team: { members: { some: { userId: session.userId } } } },
          ],
        },
      });
      if (!project) {
        return NextResponse.json({ error: 'Projeto de origem não encontrado' }, { status: 404 });
      }
    }

    const template = await prisma.template.create({
      data: {
        ...data,
        data: data.data as any,
        userId: session.userId,
      },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Create template error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}