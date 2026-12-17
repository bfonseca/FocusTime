import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { z } from 'zod';
import { resolveHourlyRate, valueCentsForSeconds } from '@/lib/hourly-rate';
import { accessibleTeamIds } from '@/lib/resource-access';
import { getAccountLimitAccess } from '@/lib/account-access';

const querySchema = z.object({
  status: z.enum(['unbilled', 'invoiced', 'all']).default('unbilled'),
  clientId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  taskId: z.string().min(1).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

type SessionWithRelations = {
  id: string;
  durationSeconds: number;
  status: string;
  startedAt: Date;
  completedAt: Date | null;
  invoiced: boolean;
  invoiceNumber: string | null;
  invoiceDate: Date | null;
  hidden: boolean;
  taskId: string | null;
  projectId: string | null;
  userId: string | null;
  teamId: string | null;
  task: {
    id: string;
    name: string;
    hourlyRate: number | null;
    projectId: string;
    project: {
      id: string;
      name: string;
      hourlyRate: number | null;
      clientId: string | null;
      client: {
        id: string;
        name: string;
        hourlyRate: number | null;
      } | null;
    } | null;
  } | null;
  project: {
    id: string;
    name: string;
    hourlyRate: number | null;
    clientId: string | null;
    client: {
      id: string;
      name: string;
      hourlyRate: number | null;
    } | null;
  } | null;
  user: {
    id: string;
    email: string;
    hourlyRate: number | null;
  } | null;
  team: {
    id: string;
    hourlyRate: number | null;
  } | null;
};

// GET /api/billing/sessions
// Lista sessões concluídas/visíveis para faturação, com filtros e totais.
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse(Object.fromEntries(searchParams));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0].message },
        { status: 400 }
      );
    }

    const { status, clientId, projectId, taskId, from, to, limit } = parsed.data;

    const teamIds = await accessibleTeamIds(session.userId, 'billing.invoice');
    const and: Record<string, unknown>[] = [
      {
        OR: [
          { userId: session.userId },
          ...(teamIds.length > 0 ? [{ teamId: { in: teamIds } }] : []),
        ],
      },
    ];

    const where: Record<string, unknown> = {
      status: 'COMPLETED',
      hidden: false,
      durationSeconds: { gt: 0 },
      AND: and,
    };

    if (status !== 'all') {
      where.invoiced = status === 'invoiced';
    }

    if (clientId) {
      and.push({
        OR: [
          { task: { project: { clientId } } },
          { project: { clientId } },
        ],
      });
    }

    if (projectId) {
      and.push({
        OR: [{ task: { projectId } }, { projectId }],
      });
    }

    if (taskId) {
      where.taskId = taskId;
    }

    if (from || to) {
      where.startedAt = {};
      if (from) (where.startedAt as Record<string, Date>).gte = new Date(from);
      if (to) (where.startedAt as Record<string, Date>).lte = new Date(to);
    }

    // Buscar todas as sessões para totais (limitado a 2000 por segurança)
    const allSessions = await prisma.timerSession.findMany({
      where,
      select: {
        id: true,
        durationSeconds: true,
        status: true,
        startedAt: true,
        completedAt: true,
        invoiced: true,
        invoiceNumber: true,
        invoiceDate: true,
        hidden: true,
        taskId: true,
        projectId: true,
        userId: true,
        teamId: true,
        task: {
          select: {
            id: true,
            name: true,
            hourlyRate: true,
            projectId: true,
            project: {
              select: {
                id: true,
                name: true,
                hourlyRate: true,
                clientId: true,
                client: {
                  select: { id: true, name: true, hourlyRate: true },
                },
              },
            },
          },
        },
        project: {
          select: {
            id: true,
            name: true,
            hourlyRate: true,
            clientId: true,
            client: {
              select: { id: true, name: true, hourlyRate: true },
            },
          },
        },
        user: {
          select: { id: true, email: true, hourlyRate: true },
        },
        team: {
          select: { id: true, hourlyRate: true },
        },
      },
      orderBy: { startedAt: 'desc' },
      take: 2000,
    });

    // Recursos bloqueados por excesso de plano não são acedidos na faturação.
    const access = await getAccountLimitAccess(session.userId);
    const allowedSessions = allSessions.filter((s) => {
      const task = s.task;
      const project = s.project ?? task?.project ?? null;
      const client = project?.client ?? task?.project?.client ?? null;
      if (task && access.blockedTasks.has(task.id)) return false;
      if (project && access.blockedProjects.has(project.id)) return false;
      if (client && access.blockedClients.has(client.id)) return false;
      return true;
    });

    // Calcular totais para toda a coleção filtrada
    let totalSeconds = 0;
    let totalValueCents = 0;

    for (const s of allowedSessions) {
      totalSeconds += s.durationSeconds;
      const task = s.task;
      const project = s.project ?? task?.project ?? null;
      const client = project?.client ?? task?.project?.client ?? null;

      const rate = resolveHourlyRate({
        client: client?.hourlyRate ?? null,
        project: project?.hourlyRate ?? null,
        task: task?.hourlyRate ?? null,
        team: s.team?.hourlyRate ?? null,
        user: s.user?.hourlyRate ?? null,
      });
      totalValueCents += valueCentsForSeconds(s.durationSeconds, rate);
    }

    // Página para resposta (limite do utilizador)
    const sessions = allowedSessions.slice(0, limit);

    const data = sessions.map((s) => {
      const task = s.task;
      const project = s.project ?? task?.project ?? null;
      const client = project?.client ?? task?.project?.client ?? null;

      const rate = resolveHourlyRate({
        client: client?.hourlyRate ?? null,
        project: project?.hourlyRate ?? null,
        task: task?.hourlyRate ?? null,
        team: s.team?.hourlyRate ?? null,
        user: s.user?.hourlyRate ?? null,
      });
      const valueCents = valueCentsForSeconds(s.durationSeconds, rate);

      return {
        id: s.id,
        durationSeconds: s.durationSeconds,
        startedAt: s.startedAt.toISOString(),
        completedAt: s.completedAt?.toISOString() ?? null,
        invoiced: s.invoiced,
        invoiceNumber: s.invoiceNumber,
        invoiceDate: s.invoiceDate?.toISOString() ?? null,
        taskId: s.taskId,
        taskName: task?.name ?? null,
        projectId: project?.id ?? null,
        projectName: project?.name ?? null,
        clientId: client?.id ?? null,
        clientName: client?.name ?? null,
        userId: s.userId,
        userEmail: s.user?.email ?? null,
        rateCents: rate,
        valueCents,
      };
    });

    return NextResponse.json({
      sessions: data,
      totals: {
        seconds: totalSeconds,
        count: allowedSessions.length,
        valueCents: totalValueCents,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    console.error('Billing sessions error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}