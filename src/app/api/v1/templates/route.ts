import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireApiAuth, apiJsonError } from '@/lib/api-auth';
import { getAccountLimitAccess } from '@/lib/account-access';

export async function GET(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'read');
  if (!auth) return response;

  try {
    const [access, templates] = await Promise.all([
      getAccountLimitAccess(auth.userId),
      prisma.template.findMany({
        where: {
          OR: [
            { userId: auth.userId },
            { team: { members: { some: { userId: auth.userId } } } },
          ],
        },
        include: { sourceProject: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return NextResponse.json({
      templates: templates.map((template) => {
        const data = (template.data ?? {}) as {
          project?: { name?: string };
          tasks?: unknown[];
        };
        return {
          id: template.id,
          name: template.name,
          description: template.description,
          sourceType: template.sourceType,
          sourceProject: template.sourceProject,
          projectName: data.project?.name ?? null,
          tasksCount: Array.isArray(data.tasks) ? data.tasks.length : 0,
          locked: !access.templatesUnlocked,
          createdAt: template.createdAt,
          updatedAt: template.updatedAt,
        };
      }),
    });
  } catch (error) {
    console.error('API v1 list templates error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}
