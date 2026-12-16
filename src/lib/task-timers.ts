'use client';

import { useEffect, useState } from 'react';
import { create } from 'zustand';

/**
 * Contagem por tarefa. Só pode haver **uma** a correr por utilizador: quem
 * arranca outra é responsável por fechar a anterior (ver `stopOtherTaskTimers`
 * em `app/page.tsx`). O mostrador principal espelha a tarefa selecionada.
 *
 * O estado é persistido em localStorage com âncoras de tempo absolutas
 * (`startedAt`), para que fechar a app/PWA ou ficar sem rede não perca a
 * contagem: ao voltar, o tempo decorrido é recalculado com `Date.now()`.
 */
export interface TaskTimer {
  taskId: string;
  /** ISO do início do troço atual */
  startedAt: string;
  /** Segundos acumulados de troços anteriores */
  accumulatedSeconds: number;
  isRunning: boolean;
  /** Sessão RUNNING/PAUSED no servidor (presença em equipa). */
  serverSessionId?: string;
  /** Nota/descrição desta contagem (passos, contexto). */
  note?: string;
}

interface TaskTimersStore {
  timers: Record<string, TaskTimer>;
  hydrated: boolean;
  hydrate: () => void;
  start: (
    taskId: string,
    serverSessionId?: string,
    options?: { startedAt?: string; accumulatedSeconds?: number; note?: string }
  ) => void;
  restore: (taskId: string, timer: Omit<TaskTimer, 'taskId'>) => void;
  setNote: (taskId: string, note: string) => void;
  attachServerSession: (taskId: string, serverSessionId: string) => void;
  detachServerSession: (taskId: string) => void;
  pause: (taskId: string) => void;
  resume: (taskId: string) => void;
  clear: (taskId: string) => void;
}

const STORAGE_KEY = 'ft_task_timers_v1';

const secondsSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));

function isValidTimer(value: unknown, taskId: string): value is TaskTimer {
  if (!value || typeof value !== 'object') return false;
  const timer = value as Partial<TaskTimer>;
  return (
    typeof timer.taskId === 'string' &&
    timer.taskId === taskId &&
    typeof timer.startedAt === 'string' &&
    Number.isFinite(new Date(timer.startedAt).getTime()) &&
    typeof timer.accumulatedSeconds === 'number' &&
    Number.isFinite(timer.accumulatedSeconds) &&
    timer.accumulatedSeconds >= 0 &&
    typeof timer.isRunning === 'boolean'
  );
}

function readStoredTimers(): Record<string, TaskTimer> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { timers?: unknown } | unknown;
    const source =
      parsed && typeof parsed === 'object' && 'timers' in parsed
        ? (parsed as { timers?: unknown }).timers
        : parsed;
    if (!source || typeof source !== 'object') return {};
    const result: Record<string, TaskTimer> = {};
    for (const [taskId, timer] of Object.entries(source as Record<string, unknown>)) {
      if (isValidTimer(timer, taskId)) {
        result[taskId] = {
          ...timer,
          accumulatedSeconds: Math.max(0, Math.floor(timer.accumulatedSeconds)),
          note: typeof timer.note === 'string' ? timer.note : undefined,
          serverSessionId:
            typeof timer.serverSessionId === 'string' ? timer.serverSessionId : undefined,
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

function writeTimers(timers: Record<string, TaskTimer>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, timers }));
  } catch {
    // localStorage indisponível (modo privado / quota)
  }
}

export const useTaskTimers = create<TaskTimersStore>((set, get) => ({
  timers: {},
  hydrated: false,

  hydrate: () => {
    if (get().hydrated || typeof window === 'undefined') return;
    const stored = readStoredTimers();
    set((state) => ({
      // Timers já iniciados nesta sessão prevalecem sobre os persistidos.
      timers: { ...stored, ...state.timers },
      hydrated: true,
    }));
  },

  start: (taskId, serverSessionId, options) => {
    const existing = get().timers[taskId];
    if (existing?.isRunning) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: {
          taskId,
          startedAt: options?.startedAt ?? new Date().toISOString(),
          accumulatedSeconds: options?.accumulatedSeconds ?? existing?.accumulatedSeconds ?? 0,
          isRunning: true,
          serverSessionId: serverSessionId ?? existing?.serverSessionId,
          note: options?.note ?? existing?.note ?? '',
        },
      },
    }));
  },

  restore: (taskId, timer) => {
    if (get().timers[taskId]) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: { taskId, ...timer },
      },
    }));
  },

  setNote: (taskId, note) => {
    const timer = get().timers[taskId];
    if (!timer) return;
    if ((timer.note ?? '') === note) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: { ...state.timers[taskId], note },
      },
    }));
  },

  attachServerSession: (taskId, serverSessionId) => {
    const timer = get().timers[taskId];
    if (!timer) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: { ...state.timers[taskId], serverSessionId },
      },
    }));
  },

  detachServerSession: (taskId) => {
    const timer = get().timers[taskId];
    if (!timer?.serverSessionId) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: { ...state.timers[taskId], serverSessionId: undefined },
      },
    }));
  },

  pause: (taskId) => {
    const timer = get().timers[taskId];
    if (!timer || !timer.isRunning) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: {
          ...timer,
          accumulatedSeconds: timer.accumulatedSeconds + secondsSince(timer.startedAt, Date.now()),
          isRunning: false,
        },
      },
    }));
  },

  resume: (taskId) => {
    const timer = get().timers[taskId];
    if (!timer || timer.isRunning) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: { ...timer, startedAt: new Date().toISOString(), isRunning: true },
      },
    }));
  },

  clear: (taskId) => {
    set((state) => {
      const next = { ...state.timers };
      delete next[taskId];
      return { timers: next };
    });
  },
}));

// Persistência reativa (só depois de hidratar, para não apagar o que está guardado).
if (typeof window !== 'undefined') {
  useTaskTimers.subscribe((state, prev) => {
    if (state.hydrated && state.timers !== prev.timers) {
      writeTimers(state.timers);
    }
  });
  window.addEventListener('pagehide', () => {
    const state = useTaskTimers.getState();
    if (state.hydrated) writeTimers(state.timers);
  });
  document.addEventListener('visibilitychange', () => {
    const state = useTaskTimers.getState();
    if (document.visibilityState === 'hidden' && state.hydrated) writeTimers(state.timers);
  });
}

/** Segundos decorridos de uma contagem de tarefa. */
export function taskTimerElapsed(timer: TaskTimer, now: number) {
  return timer.accumulatedSeconds + (timer.isRunning ? secondsSince(timer.startedAt, now) : 0);
}

/** Relógio que faz re-render a cada segundo (para os contadores ao vivo). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}
