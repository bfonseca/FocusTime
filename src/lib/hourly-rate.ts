/**
 * Precedência do valor/hora:
 * Cliente (menos importante) → Projeto → Tarefa → Equipa → Utilizador (ganha a tudo).
 */
export interface HourlyRateSources {
  client?: number | null;
  project?: number | null;
  task?: number | null;
  team?: number | null;
  user?: number | null;
}

function validRate(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

export function resolveHourlyRate(sources: HourlyRateSources): number | null {
  const order = [sources.user, sources.team, sources.task, sources.project, sources.client];
  for (const rate of order) {
    if (validRate(rate)) return rate;
  }
  return null;
}

/** Valor em cêntimos para uma duração, arredondado ao cêntimo. */
export function valueCentsForSeconds(durationSeconds: number, hourlyRateCents: number | null): number {
  if (!validRate(hourlyRateCents) || hourlyRateCents === 0) return 0;
  return Math.round((Math.max(0, durationSeconds) * hourlyRateCents) / 3600);
}

export function formatCents(cents: number, currency = 'EUR', locale = 'pt-PT'): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(cents / 100);
}
