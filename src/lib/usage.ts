import { prisma } from '@/lib/prisma';
import type { UsageCounts } from '@/lib/tiers';

/**
 * Contagens para os limites do plano (totais por conta):
 * - tasks: total de tarefas da conta;
 * - projects: total de projetos da conta;
 * - clients: total de clientes da conta.
 *
 * Quando o total excede o limite, os IDs mais altos ficam bloqueados
 * (ver `src/lib/account-access.ts`).
 */
export async function getUsageCounts(userId: string): Promise<UsageCounts> {
  const [clients, projects, tasks] = await Promise.all([
    prisma.client.count({ where: { userId } }),
    prisma.project.count({ where: { userId } }),
    prisma.task.count({ where: { userId } }),
  ]);
  return { tasks, projects, clients };
}
