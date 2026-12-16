import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, requireAuth } from '@/lib/auth';
import { resolveTierLimits } from '@/lib/tier-limits';
import { getEffectiveTier } from '@/lib/resource-access';
import { hasPermission } from '@/lib/permissions';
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

async function checkTemplatesAccess(session: { userId: string; tier?: string | null }) {
  const tier = await getEffectiveTier(session.userId);
  const limits = await resolveTierLimits(tier);
  if (!limits.templates) {
    return NextResponse.json(
      { error: 'O plano atual não inclui modelos de projetos' },
      { status: 403 }
    );
  }
  return null;
}

async function findTemplateWithAccess(templateId: string, userId: string) {
  return prisma.template.findFirst({
    where: {
      id: templateId,
      OR: [
        { userId },
        { team: { members: { some: { userId } } } },
      ],
    },
    include: {
      sourceProject: {
        select: { id: true, name: true },
      },
    },
  });
}

async function canDeleteTemplate(template: { userId: string | null; teamId: string | null }, session: { userId: string; tier?: string | null }) {
  // Creator can always delete
  if (template.userId === session.userId) return true;
  // If team template, check if user is OWNER/ADMIN with templates.manage permission
  if (template.teamId) {
    const membership = await prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId: template.teamId, userId: session.userId } },
      select: { role: true, permissions: true },
    });
    if (membership && hasPermission(membership.role, membership.permissions, 'templates.manage')) {
      return true;
    }
  }
  return false;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ templateId: string }> }
) {
  try {
    const session = await requireAuth();
    const { templateId } = await params;

    const template = await findTemplateWithAccess(templateId, session.userId);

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
    const session = await requireAuth();

    const accessError = await checkTemplatesAccess(session);
    if (accessError) return accessError;

    const { templateId } = await params;
    const body = await request.json();
    const data = updateTemplateSchema.parse(body);

    const template = await findTemplateWithAccess(templateId, session.userId);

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
    const session = await requireAuth();

    const accessError = await checkTemplatesAccess(session);
    if (accessError) return accessError;

    const { templateId } = await params;

    const template = await findTemplateWithAccess(templateId, session.userId);

    if (!template) {
      return NextResponse.json({ error: 'Template não encontrado' }, { status: 404 });
    }

    const canDelete = await canDeleteTemplate(template, session);
    if (!canDelete) {
      return NextResponse.json({ error: 'Não tens permissão para eliminar este modelo' }, { status: 403 });
    }

    await prisma.template.delete({ where: { id: templateId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete template error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}