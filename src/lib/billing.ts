import { prisma } from '@/lib/prisma';

export type BillingStatus = 'UNBILLED' | 'PARTIAL' | 'BILLED';

export function billingStatus(sessions: Array<{ invoiced: boolean }>): BillingStatus {
  const invoiced = sessions.filter((session) => session.invoiced).length;
  if (invoiced === 0) return 'UNBILLED';
  return invoiced === sessions.length ? 'BILLED' : 'PARTIAL';
}

export async function taskHasInvoicedSessions(taskId: string): Promise<boolean> {
  const count = await prisma.timerSession.count({ where: { taskId, invoiced: true } });
  return count > 0;
}

/** Há registos de tempo (faturados ou não) nesta tarefa? */
export async function taskHasTimeSessions(taskId: string): Promise<boolean> {
  const count = await prisma.timerSession.count({ where: { taskId } });
  return count > 0;
}

export async function projectHasInvoicedSessions(projectId: string): Promise<boolean> {
  const count = await prisma.timerSession.count({ where: { projectId, invoiced: true } });
  return count > 0;
}

/** Há registos de tempo em qualquer tarefa/sessão deste projeto? */
export async function projectHasTimeSessions(projectId: string): Promise<boolean> {
  const count = await prisma.timerSession.count({
    where: {
      OR: [{ projectId }, { task: { projectId } }],
    },
  });
  return count > 0;
}

export async function clientHasInvoicedSessions(clientId: string): Promise<boolean> {
  const count = await prisma.timerSession.count({
    where: {
      invoiced: true,
      OR: [
        { project: { clientId } },
        { task: { project: { clientId } } },
      ],
    },
  });
  return count > 0;
}
