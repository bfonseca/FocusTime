'use client';

export interface PendingTimeRecordInput {
  taskId: string;
  type: 'stopwatch' | 'pomodoro';
  startedAt: string;
  completedAt?: string;
  durationSeconds: number;
  pomodoroCycle: number;
  sessionId?: string;
  note?: string;
}

export interface PendingTimeRecord {
  key: string;
  queuedAt: string;
  userId?: string;
  input: PendingTimeRecordInput;
}

const STORAGE_KEY = 'ft_pending_time_records_v1';

function canUseStorage() {
  return typeof window !== 'undefined';
}

export function loadPendingTimeRecords(): PendingTimeRecord[] {
  if (!canUseStorage()) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingTimeRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as PendingTimeRecord).key === 'string' &&
        Boolean((item as PendingTimeRecord).input?.taskId)
    );
  } catch {
    return [];
  }
}

function savePending(records: PendingTimeRecord[]) {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // quota/privado
  }
}

export function enqueuePendingTimeRecord(
  input: PendingTimeRecordInput,
  userId?: string
): PendingTimeRecord {
  const key =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const record: PendingTimeRecord = {
    key,
    queuedAt: new Date().toISOString(),
    userId,
    input,
  };
  const current = loadPendingTimeRecords();
  // Evita duplicar o mesmo troço se o utilizador fizer stop repetido offline.
  const duplicate = current.find(
    (item) =>
      item.input.taskId === input.taskId &&
      item.input.startedAt === input.startedAt &&
      item.input.durationSeconds === input.durationSeconds &&
      item.input.completedAt === input.completedAt
  );
  if (duplicate) return duplicate;
  savePending([...current, record]);
  return record;
}

export function removePendingTimeRecord(key: string) {
  const current = loadPendingTimeRecords();
  const next = current.filter((item) => item.key !== key);
  if (next.length !== current.length) savePending(next);
}
