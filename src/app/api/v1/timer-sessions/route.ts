import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireApiAuth, apiJsonError } from '@/lib/api-auth';
import { accessibleTeamIds } from '@/lib/resource-access';

export async function GET(request: NextRequest) {
  const { auth, response } = await requireApiAuth(request, 'read');
  if (!auth) return response;

  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get('projectId') || undefined;
    const taskId = searchParams.get('taskId') || undefined;
    const teamIds = await accessibleTeamIds(auth.userId, 'time.record');
    const sessions = await prisma.timerSession.findMany({
      where: {
        ...(projectId ? { projectId } : {}),
        ...(taskId ? { taskId } : {}),
        OR: [
          { userId: auth.userId },
          ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
        ],
      },
      include: {
        task: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: { startedAt: 'desc' },
      take: 200,
    });

    return NextResponse.json({
      timerSessions: sessions.map((session) => ({
        ...session,
        invoiced: session.invoiced,
        invoiceNumber: session.invoiceNumber,
        invoiceDate: session.invoiceDate,
      })),
    });
  } catch (error) {
    console.error('API v1 list timer sessions error:', error);
    return apiJsonError('Erro interno', 500, 'INTERNAL_ERROR');
  }
}
