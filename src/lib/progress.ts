export interface ProgressTaskInput {
  estimatedSeconds?: number | null;
  accumulatedSeconds?: number | null;
  completed?: boolean | null;
}

export interface ProgressMetrics {
  /** 0..1: progresso creditado (verde), limitado a 100% da estimativa. */
  progress: number;
  /** 0..1: tempo acima da estimativa, proporcional à estimativa. */
  excess: number;
  /** Percentagem de evolução (0..100), mesmo quando há excesso. */
  percent: number;
  /** Percentagem de excesso sobre a estimativa (ex.: 25 = +25%). */
  excessPercent: number;
  /** Larguras normalizadas (0..100) para a barra verde + vermelha. */
  greenWidth: number;
  redWidth: number;
  solidGreen: boolean;
  estimateSeconds: number;
  trackedSeconds: number;
  creditedSeconds: number;
  taskCount?: number;
}

function finiteNonNegative(value: number | null | undefined): number {
  if (value == null || !Number.isFinite(value)) return 0;
  return Math.max(0, value);
}

function buildMetrics({
  progress,
  excess,
  estimateSeconds,
  trackedSeconds,
  creditedSeconds,
  taskCount,
}: {
  progress: number;
  excess: number;
  estimateSeconds: number;
  trackedSeconds: number;
  creditedSeconds: number;
  taskCount?: number;
}): ProgressMetrics {
  const boundedProgress = Math.max(0, Math.min(1, progress));
  const boundedExcess = Math.max(0, excess);
  const hasExcess = boundedExcess > 0.000001;
  const total = boundedProgress + boundedExcess;

  let greenWidth: number;
  let redWidth: number;
  if (hasExcess) {
    // Barra total normalizada: verde = 100% da estimativa; vermelho cresce
    // proporcionalmente ao excesso/estimativa, mantendo a proporção entre eles.
    greenWidth = total > 0 ? (boundedProgress / total) * 100 : 0;
    redWidth = total > 0 ? (boundedExcess / total) * 100 : 0;
  } else {
    greenWidth = boundedProgress * 100;
    redWidth = 0;
  }

  return {
    progress: boundedProgress,
    excess: boundedExcess,
    percent: boundedProgress * 100,
    excessPercent: boundedExcess * 100,
    greenWidth,
    redWidth,
    solidGreen: !hasExcess && boundedProgress >= 0.9999,
    estimateSeconds,
    trackedSeconds,
    creditedSeconds,
    taskCount,
  };
}

/**
 * Progresso de uma tarefa:
 * - estimativa obrigatória (>0);
 * - tarefa concluída conta 100% da estimativa;
 * - caso contrário, progresso = tempo acumulado / estimativa (limitado a 100%);
 * - tempo acima da estimativa gera uma barra vermelha proporcional ao excesso.
 */
export function taskProgress(task: ProgressTaskInput): ProgressMetrics | null {
  const estimate = finiteNonNegative(task.estimatedSeconds);
  if (estimate <= 0) return null;
  const tracked = finiteNonNegative(task.accumulatedSeconds);
  const completed = Boolean(task.completed);
  const progress = completed ? 1 : Math.min(1, tracked / estimate);
  const excess = Math.max(0, tracked - estimate) / estimate;
  return buildMetrics({
    progress,
    excess,
    estimateSeconds: estimate,
    trackedSeconds: tracked,
    creditedSeconds: completed ? estimate : Math.min(tracked, estimate),
  });
}

/**
 * Progresso de um projeto (ponderado pelas horas estimadas):
 * - total estimado = estimativa do projeto, se definida; senão soma das tarefas;
 * - cada tarefa contribui min(tempo acumulado, estimativa) ou 100% da sua
 *   estimativa se estiver concluída (tarefas sem estimativa não contribuem para
 *   o numerador, mas o seu tempo conta para o excesso global);
 * - excesso = tempo acumulado total acima do total estimado / total estimado.
 */
export function projectProgress(
  projectEstimateSeconds: number | null | undefined,
  tasks: ProgressTaskInput[]
): ProgressMetrics | null {
  const projectEstimate = finiteNonNegative(projectEstimateSeconds);
  const taskEstimates = tasks.reduce(
    (sum, task) => sum + finiteNonNegative(task.estimatedSeconds),
    0
  );
  const estimateTotal = projectEstimate > 0 ? projectEstimate : taskEstimates;
  if (estimateTotal <= 0) return null;

  let credited = 0;
  let tracked = 0;
  for (const task of tasks) {
    const taskEstimate = finiteNonNegative(task.estimatedSeconds);
    const taskTracked = finiteNonNegative(task.accumulatedSeconds);
    tracked += taskTracked;
    if (taskEstimate <= 0) continue;
    credited += task.completed ? taskEstimate : Math.min(taskTracked, taskEstimate);
  }

  const progress = Math.min(1, credited / estimateTotal);
  const excess = Math.max(0, tracked - estimateTotal) / estimateTotal;
  return buildMetrics({
    progress,
    excess,
    estimateSeconds: estimateTotal,
    trackedSeconds: tracked,
    creditedSeconds: credited,
    taskCount: tasks.length,
  });
}

export function formatProgressPercent(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  if (Math.abs(value - Math.round(value)) < 0.05) return `${Math.round(value)}%`;
  return `${(Math.floor(value * 10) / 10).toFixed(1)}%`;
}
