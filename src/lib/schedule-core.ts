/**
 * Núcleo de Planificação & Agenda — funções puras (sem Prisma) para tempo,
 * horas de trabalho, capacidade, recorrência e privacidade.
 */

export type WorkDay = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export const WORK_DAYS: WorkDay[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export interface WorkWindow {
  /** Horário local "HH:MM" (24h). */
  start: string;
  end: string;
}

export type WorkWeek = Record<WorkDay, WorkWindow[]>;

export interface Interval {
  /** Milissegundos epoch UTC. */
  start: number;
  end: number;
}

export type SchedulePrivacy = 'BUSY' | 'DETAILS';
export type PlanBlockVisibility = 'BUSY' | 'DETAILS';

export interface ScheduleNotificationPrefs {
  inApp: boolean;
  email: boolean;
  reminderMinutes: number;
}

export const DEFAULT_TIMEZONE = 'Europe/Lisbon';

export const DEFAULT_WORK_WEEK: WorkWeek = {
  mon: [{ start: '09:00', end: '12:00' }, { start: '13:00', end: '18:00' }],
  tue: [{ start: '09:00', end: '12:00' }, { start: '13:00', end: '18:00' }],
  wed: [{ start: '09:00', end: '12:00' }, { start: '13:00', end: '18:00' }],
  thu: [{ start: '09:00', end: '12:00' }, { start: '13:00', end: '18:00' }],
  fri: [{ start: '09:00', end: '12:00' }, { start: '13:00', end: '18:00' }],
  sat: [],
  sun: [],
};

export const DEFAULT_SCHEDULE_NOTIFICATIONS: ScheduleNotificationPrefs = {
  inApp: true,
  email: false,
  reminderMinutes: 10,
};

const HHMM_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidTime(value: unknown): value is string {
  return typeof value === 'string' && HHMM_RE.test(value);
}

export function timeToMinutes(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(minutes: number): string {
  const total = Math.max(0, Math.min(24 * 60, Math.round(minutes)));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isValidTimezone(timeZone: unknown): timeZone is string {
  if (typeof timeZone !== 'string' || !timeZone.trim() || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

/** Normaliza workWeek vindo da BD/JSON; completa dias em falta com []. */
export function normalizeWorkWeek(value: unknown): WorkWeek {
  const source = value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  const result = {} as WorkWeek;
  for (const day of WORK_DAYS) {
    const raw = source[day];
    const windows: WorkWindow[] = [];
    if (Array.isArray(raw)) {
      for (const item of raw.slice(0, 6)) {
        if (!item || typeof item !== 'object') continue;
        const start = (item as { start?: unknown }).start;
        const end = (item as { end?: unknown }).end;
        if (!isValidTime(start) || !isValidTime(end)) continue;
        if (timeToMinutes(end) <= timeToMinutes(start)) continue;
        if (!windows.some((w) => w.start === start && w.end === end)) {
          windows.push({ start, end });
        }
      }
    }
    windows.sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    result[day] = windows;
  }
  return result;
}

export function validateWorkWeek(value: unknown): { ok: true; workWeek: WorkWeek } | { ok: false; error: string } {
  if (!value || typeof value !== 'object') return { ok: false, error: 'workWeek inválido' };
  const source = value as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    if (!(WORK_DAYS as string[]).includes(key)) {
      return { ok: false, error: `Dia desconhecido: ${key}` };
    }
  }
  for (const day of WORK_DAYS) {
    const raw = source[day];
    if (raw === undefined) continue;
    if (!Array.isArray(raw)) return { ok: false, error: `Janelas inválidas em ${day}` };
    if (raw.length > 6) return { ok: false, error: `Máximo de 6 janelas em ${day}` };
    for (const item of raw) {
      if (!item || typeof item !== 'object') return { ok: false, error: `Janela inválida em ${day}` };
      const start = (item as { start?: unknown }).start;
      const end = (item as { end?: unknown }).end;
      if (!isValidTime(start) || !isValidTime(end)) {
        return { ok: false, error: `Hora inválida em ${day} (use HH:MM)` };
      }
      if (timeToMinutes(end) <= timeToMinutes(start)) {
        return { ok: false, error: `A hora de fim tem de ser posterior ao início (${day})` };
      }
    }
  }
  return { ok: true, workWeek: normalizeWorkWeek(value) };
}

export function normalizeScheduleNotifications(value: unknown): ScheduleNotificationPrefs {
  const data = (value ?? {}) as Record<string, unknown>;
  const rawMinutes = Number(data.reminderMinutes);
  const reminderMinutes = [5, 10, 15, 20, 30, 60].includes(rawMinutes)
    ? rawMinutes
    : DEFAULT_SCHEDULE_NOTIFICATIONS.reminderMinutes;
  return {
    inApp: data.inApp === undefined ? DEFAULT_SCHEDULE_NOTIFICATIONS.inApp : data.inApp !== false,
    email: data.email === undefined ? DEFAULT_SCHEDULE_NOTIFICATIONS.email : data.email === true,
    reminderMinutes,
  };
}

/* ------------------------------------------------------------------ */
/*                          Fuso horário                              */
/* ------------------------------------------------------------------ */

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function getLocalParts(date: Date, timeZone: string): LocalParts {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = fmt.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const hour = get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    // Intl pode devolver 24 para meia-noite em alguns ambientes
    hour: hour === 24 ? 0 : hour,
    minute: get('minute'),
    second: get('second'),
  };
}

/** Offset local-UTC em minutos para o instante dado (ex.: Lisboa verão = +60). */
export function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const p = getLocalParts(date, timeZone);
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUTC - date.getTime()) / 60000);
}

/** Converte data/hora local ("YYYY-MM-DD", "HH:MM") no fuso para Date UTC. */
export function localDateTimeToUtc(dateStr: string, time: string, timeZone: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!dm || !isValidTime(time)) return null;
  const [, y, m, d] = dm.map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const naive = Date.UTC(y, m - 1, d, hh, mm, 0, 0);
  let offset = getTimeZoneOffsetMinutes(new Date(naive), timeZone);
  let candidate = naive - offset * 60000;
  const offset2 = getTimeZoneOffsetMinutes(new Date(candidate), timeZone);
  if (offset2 !== offset) {
    offset = offset2;
    candidate = naive - offset * 60000;
  }
  return new Date(candidate);
}

/** "YYYY-MM-DD" na data local do fuso. */
export function localDateString(date: Date, timeZone: string): string {
  const p = getLocalParts(date, timeZone);
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(
    next.getUTCDate()
  ).padStart(2, '0')}`;
}

/** Dia da semana (0=domingo…6=sábado) de uma data "YYYY-MM-DD". */
export function weekdayNumber(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function workDayFromDateString(dateStr: string): WorkDay {
  return WORK_DAYS[(weekdayNumber(dateStr) + 6) % 7];
}

/* ------------------------------------------------------------------ */
/*                    Janelas, capacidade e livre                    */
/* ------------------------------------------------------------------ */

export function mergeIntervals(intervals: Interval[]): Interval[] {
  const valid = intervals
    .filter((i) => Number.isFinite(i.start) && Number.isFinite(i.end) && i.end > i.start)
    .map((i) => ({ start: i.start, end: i.end }))
    .sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const current of valid) {
    const last = merged[merged.length - 1];
    if (last && current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

/** Subtrai intervalos ocupados de janelas disponíveis. */
export function subtractIntervals(windows: Interval[], busy: Interval[]): Interval[] {
  let result = mergeIntervals(windows);
  const blocks = mergeIntervals(busy);
  for (const block of blocks) {
    const next: Interval[] = [];
    for (const window of result) {
      if (block.end <= window.start || block.start >= window.end) {
        next.push(window);
        continue;
      }
      if (block.start > window.start) next.push({ start: window.start, end: block.start });
      if (block.end < window.end) next.push({ start: block.end, end: window.end });
    }
    result = next;
  }
  return result;
}

export function sumIntervalsSeconds(intervals: Interval[]): number {
  return Math.max(
    0,
    Math.round(mergeIntervals(intervals).reduce((sum, i) => sum + (i.end - i.start), 0) / 1000)
  );
}

/**
 * Converte o horário semanal em janelas UTC dentro de [from, to], uma por
 * dia local e por janela de trabalho; recorta os limites ao intervalo pedido.
 */
export function expandWorkingWindows(
  from: Date,
  to: Date,
  timeZone: string,
  workWeek: unknown
): Interval[] {
  if (!(from instanceof Date) || !(to instanceof Date)) return [];
  const fromMs = from.getTime();
  const toMs = to.getTime();
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return [];
  const tz = isValidTimezone(timeZone) ? timeZone : DEFAULT_TIMEZONE;
  const week = normalizeWorkWeek(workWeek);
  const startDate = localDateString(from, tz);
  const endDate = localDateString(new Date(toMs - 1), tz);
  const windows: Interval[] = [];
  let dateStr = startDate;
  let guard = 0;
  while (dateStr <= endDate && guard < 400) {
    guard += 1;
    const dayKey = workDayFromDateString(dateStr);
    for (const w of week[dayKey]) {
      const start = localDateTimeToUtc(dateStr, w.start, tz);
      const end = localDateTimeToUtc(dateStr, w.end, tz);
      if (!start || !end) continue;
      const s = Math.max(start.getTime(), fromMs);
      const e = Math.min(end.getTime(), toMs);
      if (e > s) windows.push({ start: s, end: e });
    }
    dateStr = addDaysToDateString(dateStr, 1);
  }
  return mergeIntervals(windows);
}

/**
 * Janelas livres: horário semanal menos blocos ocupados (com buffer opcional em
 * torno de cada bloco), dentro de [from, to].
 */
export function freeSlotsForRange(
  from: Date,
  to: Date,
  timeZone: string,
  workWeek: unknown,
  blocks: Array<{ startAt: Date | string; endAt: Date | string }>,
  bufferMinutes = 0
): Interval[] {
  const windows = expandWorkingWindows(from, to, timeZone, workWeek);
  const bufferMs = Math.max(0, bufferMinutes) * 60000;
  const busy: Interval[] = [];
  for (const block of blocks) {
    const s = new Date(block.startAt).getTime();
    const e = new Date(block.endAt).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) continue;
    busy.push({ start: s - bufferMs, end: e + bufferMs });
  }
  return subtractIntervals(windows, busy);
}

/** Capacidade disponível (segundos) no intervalo, sem blocos ocupados. */
export function totalCapacitySeconds(
  from: Date,
  to: Date,
  timeZone: string,
  workWeek: unknown
): number {
  return sumIntervalsSeconds(expandWorkingWindows(from, to, timeZone, workWeek));
}

/* ------------------------------------------------------------------ */
/*                         Recorrência                               */
/* ------------------------------------------------------------------ */

export type RecurrenceFrequency = 'NONE' | 'DAILY' | 'WEEKDAYS' | 'WEEKLY' | 'CUSTOM';

export interface ParsedRecurrence {
  frequency: RecurrenceFrequency;
  /** Dias da semana (0=domingo…6=sábado); usado em CUSTOM (e WEEKLY). */
  days: number[];
}

export function parseRecurrenceRule(rule: string | null | undefined): ParsedRecurrence {
  if (!rule || !rule.trim()) return { frequency: 'NONE', days: [] };
  const value = rule.trim().toUpperCase();
  if (value === 'DAILY') return { frequency: 'DAILY', days: [] };
  if (value === 'WEEKDAYS') return { frequency: 'WEEKDAYS', days: [] };
  if (value === 'WEEKLY') return { frequency: 'WEEKLY', days: [] };
  if (value.startsWith('CUSTOM:')) {
    const days = Array.from(
      new Set(
        value
          .slice('CUSTOM:'.length)
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
      )
    ).sort((a, b) => a - b);
    if (days.length > 0) return { frequency: 'CUSTOM', days };
  }
  return { frequency: 'NONE', days: [] };
}

export function normalizeRecurrenceRule(rule: unknown): string | null {
  if (rule === null || rule === undefined || rule === '') return null;
  if (typeof rule !== 'string') return null;
  const parsed = parseRecurrenceRule(rule);
  if (parsed.frequency === 'NONE') return null;
  if (parsed.frequency === 'CUSTOM') return `CUSTOM:${parsed.days.join(',')}`;
  return parsed.frequency;
}

/**
 * Materializa ocorrências de recorrência: devolve sempre a primeira ocorrência
 * (startAt/endAt originais) e as seguintes até `until` (ou +90 dias por omissão),
 * com o máximo indicado (default 120) a contar da primeira.
 */
export function materializeOccurrences(
  startAt: Date,
  endAt: Date,
  rule: string | null | undefined,
  until: Date | null | undefined,
  timeZone: string,
  maxOccurrences = 120
): Array<{ startAt: Date; endAt: Date }> {
  const first = { startAt: new Date(startAt), endAt: new Date(endAt) };
  const parsed = parseRecurrenceRule(rule);
  if (parsed.frequency === 'NONE' || first.endAt.getTime() <= first.startAt.getTime()) {
    return [first];
  }
  const tz = isValidTimezone(timeZone) ? timeZone : DEFAULT_TIMEZONE;
  const durationMs = first.endAt.getTime() - first.startAt.getTime();
  const limitMs = until
    ? until.getTime()
    : first.startAt.getTime() + 90 * 24 * 60 * 60 * 1000;
  const startLocal = getLocalParts(first.startAt, tz);
  const startTime = `${String(startLocal.hour).padStart(2, '0')}:${String(
    startLocal.minute
  ).padStart(2, '0')}`;
  const firstLocalDate = `${startLocal.year}-${String(startLocal.month).padStart(2, '0')}-${String(
    startLocal.day
  ).padStart(2, '0')}`;
  const startWeekday = weekdayNumber(firstLocalDate);
  const occurrences: Array<{ startAt: Date; endAt: Date }> = [first];

  for (let offset = 1; offset <= 370 && occurrences.length < maxOccurrences; offset += 1) {
    const dateStr = addDaysToDateString(firstLocalDate, offset);
    const weekday = weekdayNumber(dateStr);
    let matches = false;
    if (parsed.frequency === 'DAILY') matches = true;
    else if (parsed.frequency === 'WEEKDAYS') matches = weekday >= 1 && weekday <= 5;
    else if (parsed.frequency === 'WEEKLY') matches = weekday === startWeekday;
    else if (parsed.frequency === 'CUSTOM') matches = parsed.days.includes(weekday);
    if (!matches) continue;
    const occStart = localDateTimeToUtc(dateStr, startTime, tz);
    if (!occStart) continue;
    if (occStart.getTime() <= first.startAt.getTime()) continue;
    if (occStart.getTime() > limitMs) break;
    occurrences.push({
      startAt: occStart,
      endAt: new Date(occStart.getTime() + durationMs),
    });
  }
  return occurrences;
}

/* ------------------------------------------------------------------ */
/*                          Privacidade                              */
/* ------------------------------------------------------------------ */

export function shouldMaskBlock(
  block: { userId?: string | null; visibility?: string | null },
  viewerId: string,
  teamPrivacy: SchedulePrivacy | string | null | undefined
): boolean {
  if (block.userId && block.userId === viewerId) return false;
  if ((teamPrivacy ?? 'BUSY') === 'BUSY') return true;
  return (block.visibility ?? 'BUSY') !== 'DETAILS';
}

export function maskBlock<T extends Record<string, unknown>>(block: T): T & {
  masked: true;
  title: string;
  notes: null;
  taskId: null;
  projectId: null;
  projectName: null;
  clientName: null;
  taskName: null;
} {
  return {
    ...block,
    masked: true,
    title: 'Ocupado',
    notes: null,
    taskId: null,
    projectId: null,
    projectName: null,
    clientName: null,
    taskName: null,
  };
}

/* ------------------------------------------------------------------ */
/*                    Planeamento — utilidades UI                     */
/* ------------------------------------------------------------------ */

/** Arredonda para baixo ao bloco de 15 minutos mais próximo. */
export function snapToQuarterHour(date: Date): Date {
  const step = 15 * 60 * 1000;
  return new Date(Math.floor(date.getTime() / step) * step);
}

export function formatDurationLabel(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  if (h > 0 && m > 0) return `${h}h${String(m).padStart(2, '0')}`;
  if (h > 0) return `${h}h`;
  return `${m}min`;
}
