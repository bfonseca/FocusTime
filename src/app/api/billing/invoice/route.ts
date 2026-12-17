import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { canActOnResource } from '@/lib/resource-access';
import { getAccountLimitAccess, paywallResponse } from '@/lib/account-access';
import { z } from 'zod';

const invoiceSchema = z.object({
  sessionIds: z.array(z.string().min(1)).min(1, 'Seleciona pelo menos um registo'),
  invoiceNumber: z.string().trim().min(1, 'Número de fatura obrigatório').max(120),
  invoiceDate: z.string().datetime().optional(),
});

// POST /api/billing/invoice
// Marca registos de tempo como faturados. Depois de faturados, os registos
// ficam imutáveis (não podem ser editados nem eliminados).
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const body = await request.json();
    const data = invoiceSchema.parse(body);
    const uniqueIds = Array.from(new Set(data.sessionIds));

    const sessions = await prisma.timerSession.findMany({
      where: {
        id: { in: uniqueIds },
        OR: [
          { userId: session.userId },
          { team: { members: { some: { userId: session.userId } } } },
        ],
      },
      select: {
        id: true,
        invoiced: true,
        teamId: true,
        userId: true,
        taskId: true,
        projectId: true,
        task: { select: { projectId: true, project: { select: { id: true, clientId: true } } } },
        project: { select: { id: true, clientId: true } },
      },
    });

    if (sessions.length !== uniqueIds.length) {
      return NextResponse.json({ error: 'Registos não encontrados' }, { status: 404 });
    }

    const access = await getAccountLimitAccess(session.userId);
    const hasLocked = sessions.some((item) => {
      if (item.taskId && access.blockedTasks.has(item.taskId)) return true;
      const project = item.project ?? item.task?.project ?? null;
      if (project && access.blockedProjects.has(project.id)) return true;
      const clientId = project?.clientId ?? null;
      if (clientId && access.blockedClients.has(clientId)) return true;
      return false;
    });
    if (hasLocked) return paywallResponse('tasks');

    for (const item of sessions) {
      if (!(await canActOnResource(session.userId, item, 'billing.invoice'))) {
        return NextResponse.json(
          { error: 'Sem permissão para faturar um ou mais registos' },
          { status: 403 }
        );
      }
    }

    if (sessions.some((item) => item.invoiced)) {
      return NextResponse.json(
        { error: 'Um ou mais registos já estão faturados e não podem ser alterados' },
        { status: 409 }
      );
    }

    const invoiceDate = data.invoiceDate ? new Date(data.invoiceDate) : new Date();

    await prisma.timerSession.updateMany({
      where: { id: { in: uniqueIds }, invoiced: false },
      data: {
        invoiced: true,
        invoiceNumber: data.invoiceNumber.trim(),
        invoiceDate,
      },
    });

    await logAudit({
      actorId: session.userId,
      teamId: sessions.find((item) => item.teamId)?.teamId ?? null,
      action: 'billing.invoice',
      entityType: 'TimerSession',
      entityId: uniqueIds.join(','),
      metadata: {
        sessionIds: uniqueIds,
        invoiceNumber: data.invoiceNumber.trim(),
        invoiceDate: invoiceDate.toISOString(),
      },
    });

    return NextResponse.json({
      success: true,
      invoiced: uniqueIds.length,
      invoiceNumber: data.invoiceNumber.trim(),
      invoiceDate: invoiceDate.toISOString(),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Invoice sessions error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
