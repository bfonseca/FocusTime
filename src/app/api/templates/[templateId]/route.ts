import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth, requireTier } from '@/lib/auth';
import { z } from 'zod';

const updateTemplateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional(),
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
  }).optional(),
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ templateId: string }> }
) {
  try {
    const session = await requireAuth();
    const { templateId } = await params;

    const template = await prisma.template.findFirst({
      where: {
        id: templateId,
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
    });

    if (!template) {
      return NextResponse.json({ error: 'Template não encontrado' }, { status: 404 });
    }

    return NextResponse.json({ template });
  } catch (error) {
    console.error('Get template error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ templateId: string }> }
) {
  try {
    await requireTier(['PERSONAL', 'TEAM']);
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const { templateId } = await params;
    const body = await request.json();
    const data = updateTemplateSchema.parse(body);

    const template = await prisma.template.findFirst({
      where: {
        id: templateId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!template) {
      return NextResponse.json({ error: 'Template não encontrado' }, { status: 404 });
    }

    const updatedTemplate = await prisma.template.update({
      where: { id: templateId },
      data: {
        ...data,
        data: data.data ? data.data as any : template.data,
      },
    });

    return NextResponse.json({ template: updatedTemplate });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Update template error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ templateId: string }> }
) {
  try {
    await requireTier(['PERSONAL', 'TEAM']);
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });

    const { templateId } = await params;

    const template = await prisma.template.findFirst({
      where: {
        id: templateId,
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
    });

    if (!template) {
      return NextResponse.json({ error: 'Template não encontrado' }, { status: 404 });
    }

    await prisma.template.delete({ where: { id: templateId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete template error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}