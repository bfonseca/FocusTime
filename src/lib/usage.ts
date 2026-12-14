import { prisma } from '@/lib/prisma';
import type { UsageCounts } from '@/lib/tiers';

/**
 * Contagens para os limites do plano:
 * - tasks: máximo de tarefas num único projeto (o limite é por projeto);
 * - projects: máximo de projetos num único cliente (o limite é por cliente);
 * - clients: total de clientes da conta.
 */
export async function getUsageCounts(userId: string): Promise<UsageCounts> {
  const [clients, taskGroups, projectGroups] = await Promise.all([
    prisma.client.count({ where: { userId } }),
    prisma.task.groupBy({
      by: ['projectId'],
      where: { userId },
      _count: { _all: true },
    }),
    prisma.project.groupBy({
      by: ['clientId'],
      where: { userId },
      _count: { _all: true },
    }),
  ]);

  const tasks = taskGroups.reduce((max, group) => Math.max(max, group._count._all), 0);
  const projects = projectGroups.reduce((max, group) => Math.max(max, group._count._all), 0);

  return { tasks, projects, clients };
}
