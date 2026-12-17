import { formatCents } from '@/lib/hourly-rate';

export const DEFAULT_COLOR = '#6366F1';

export interface ClientRecord {
  id: string;
  name: string;
  color: string | null;
  hourlyRate: number | null;
  taxId?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  postalCode?: string | null;
  locality?: string | null;
  city?: string | null;
  district?: string | null;
  country?: string | null;
  email?: string | null;
  phone?: string | null;
  socialNetworks?: string | null;
  hidden: boolean;
  locked?: boolean;
  _count?: { projects: number };
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  hourlyRate: number | null;
  estimatedSeconds?: number | null;
  hidden: boolean;
  locked?: boolean;
  clientId: string | null;
  client?: { id: string; name: string; color: string | null } | null;
  tasks?: Array<{
    id: string;
    estimatedSeconds: number | null;
    accumulatedSeconds: number;
    completed: boolean;
  }>;
  _count?: { tasks: number };
}

export interface TaskRecord {
  id: string;
  name: string;
  description: string | null;
  estimatedSeconds: number | null;
  dueAt?: string | null;
  hourlyRate: number | null;
  hidden: boolean;
  completed: boolean;
  locked?: boolean;
  accumulatedSeconds?: number;
  projectId: string;
  position?: number;
  _count?: { timerSessions: number };
}

export interface TemplateRecord {
  id: string;
  name: string;
  description: string | null;
  sourceType: string;
  sourceProjectId: string | null;
  data: {
    project: {
      name: string;
      description?: string;
      color?: string;
      estimatedSeconds?: number | null;
      pomodoroConfig?: {
        work: number;
        shortBreak: number;
        longBreak: number;
        longBreakInterval: number;
      };
    };
    tasks: Array<{
      name: string;
      description?: string;
      estimatedSeconds?: number;
      position: number;
    }>;
  };
  userId: string | null;
  teamId: string | null;
  locked?: boolean;
  sourceProject?: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');

  const res = await fetch(url, { cache: 'no-store', ...init, headers });
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : `Erro (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return payload as T;
}

/** Mensagem amigável para o utilizador; preserva erros 4xx (ex.: 409 faturado). */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.status >= 500 || error.status === 401) return fallback;
    return error.message || fallback;
  }
  return fallback;
}

export function formatRate(cents: number | null | undefined, fallback = 'Sem valor/hora'): string {
  if (cents == null) return fallback;
  return `${formatCents(cents)}/h`;
}

/** Cêntimos → valor em € para input numérico (ponto decimal). */
export function centsToEuroInput(cents: number | null | undefined): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}

/** Input em € (aceita vírgula ou ponto) → cêntimos inteiros. */
export function parseEuroInput(raw: string): { cents: number | null; error: string | null } {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return { cents: null, error: null };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0) {
    return { cents: null, error: 'Valor/hora inválido. Usa um número igual ou superior a 0.' };
  }
  return { cents: Math.round(value * 100), error: null };
}

export function isValidColor(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value.trim());
}

export function secondsToMinutesInput(seconds: number | null | undefined): string {
  if (seconds == null) return '';
  return String(Math.round(seconds / 60));
}

/** Input em minutos → segundos inteiros positivos. */
export function parseMinutesInput(raw: string): { seconds: number | null; error: string | null } {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return { seconds: null, error: null };
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) {
    return { seconds: null, error: 'Estimativa inválida. Usa minutos superiores a 0.' };
  }
  return { seconds: Math.max(1, Math.round(value * 60)), error: null };
}

export function formatEstimate(seconds: number | null | undefined): string {
  if (seconds == null) return 'Sem estimativa';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rest = mins % 60;
  return rest ? `${hours}h ${rest}min` : `${hours}h`;
}

export function plural(count: number, singular: string, pluralForm: string): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
