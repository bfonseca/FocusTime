import { formatDurationLabel } from '@/lib/schedule-core';
import {
  formatProgressPercent,
  projectProgress,
  taskProgress,
  type ProgressMetrics,
  type ProgressTaskInput,
} from '@/lib/progress';

interface ProgressBarProps {
  metrics: ProgressMetrics | null;
  label?: boolean;
  projectMode?: boolean;
  className?: string;
  compact?: boolean;
}

/**
 * Barra de progresso com estimativa:
 * - gradiente vermelho → amarelo → verde até 99.9%;
 * - verde sólida aos 100%;
 * - acima da estimativa: verde 100% + vermelho proporcional ao excesso.
 */
export function EstimateProgressBar({
  metrics,
  label = true,
  projectMode = false,
  className = '',
  compact = false,
}: ProgressBarProps) {
  if (!metrics) return null;

  const {
    greenWidth,
    redWidth,
    solidGreen,
    percent,
    excessPercent,
    estimateSeconds,
    trackedSeconds,
    creditedSeconds,
  } = metrics;
  const hasExcess = redWidth > 0.0001;
  const pctLabel = formatProgressPercent(percent);
  const excessLabel = formatProgressPercent(excessPercent);
  const overSeconds = Math.max(0, trackedSeconds - estimateSeconds);

  const ariaValue = Math.min(100, Math.round(percent * 10) / 10);
  const ariaText = hasExcess
    ? `${pctLabel} concluído, excesso de ${excessLabel} (${formatDurationLabel(overSeconds)} acima da estimativa)`
    : `${pctLabel} concluído`;

  let detail = '';
  if (projectMode) {
    detail = hasExcess
      ? `${pctLabel} · ${formatDurationLabel(trackedSeconds)} / ${formatDurationLabel(estimateSeconds)} · excesso +${excessLabel}`
      : `${pctLabel} · ${formatDurationLabel(trackedSeconds)} / ${formatDurationLabel(estimateSeconds)}`;
  } else {
    detail = hasExcess
      ? `${pctLabel} · excesso +${excessLabel} (${formatDurationLabel(overSeconds)})`
      : `${pctLabel} · ${formatDurationLabel(trackedSeconds)} / ${formatDurationLabel(estimateSeconds)}`;
  }

  const heightClass = compact ? 'h-1' : 'h-1.5';
  const bar = (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={ariaValue}
      aria-valuetext={ariaText}
      aria-label={projectMode ? 'Progresso do projeto' : 'Progresso da tarefa'}
      title={`${detail}${creditedSeconds > 0 && projectMode ? '' : ''}`}
      className={`relative w-full ${heightClass} rounded-full bg-black/10 overflow-hidden`}
    >
      {hasExcess ? (
        <div className="absolute inset-0 flex">
          <div
            className="h-full bg-[#22c55e]"
            style={{ width: `${Math.max(0, Math.min(100, greenWidth))}%` }}
          />
          <div
            className="h-full bg-[#ef4444]"
            style={{ width: `${Math.max(0, Math.min(100, redWidth))}%` }}
          />
        </div>
      ) : solidGreen ? (
        <div className="absolute inset-0 bg-[#22c55e]" />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(90deg, #ef4444 0%, #f59e0b 50%, #22c55e 100%)',
            clipPath: `inset(0 ${Math.max(0, Math.min(100, 100 - greenWidth))}% 0 0)`,
          }}
        />
      )}
    </div>
  );

  if (!label) {
    return <div className={className}>{bar}</div>;
  }

  return (
    <div className={`flex flex-col gap-1 min-w-0 ${className}`}>
      {bar}
      <p
        className={`font-mono text-[10px] leading-tight ${
          hasExcess ? 'text-[#ef4444]' : 'text-muted'
        }`}
      >
        {detail}
      </p>
    </div>
  );
}

export function TaskEstimateBar({
  task,
  label = true,
  compact = false,
  nativeTitle = false,
  className = '',
}: {
  task: ProgressTaskInput;
  label?: boolean;
  compact?: boolean;
  nativeTitle?: boolean;
  className?: string;
}) {
  const metrics = taskProgress(task);
  if (!metrics) return null;

  if (nativeTitle) {
    const detail = metrics.excess > 0
      ? `${formatProgressPercent(metrics.percent)} · excesso +${formatProgressPercent(metrics.excessPercent)}`
      : `${formatProgressPercent(metrics.percent)} · ${formatDurationLabel(metrics.trackedSeconds)} / ${formatDurationLabel(metrics.estimateSeconds)}`;
    return (
      <div className={className} title={detail}>
        <EstimateProgressBar metrics={metrics} label={label} compact={compact} />
      </div>
    );
  }

  return (
    <EstimateProgressBar
      metrics={metrics}
      label={label}
      compact={compact}
      className={className}
    />
  );
}

export function ProjectEstimateBar({
  projectEstimateSeconds,
  tasks,
  label = true,
  compact = false,
  className = '',
}: {
  projectEstimateSeconds: number | null | undefined;
  tasks: ProgressTaskInput[];
  label?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const metrics = projectProgress(projectEstimateSeconds, tasks);
  if (!metrics) return null;
  return (
    <EstimateProgressBar
      metrics={metrics}
      label={label}
      projectMode
      compact={compact}
      className={className}
    />
  );
}
