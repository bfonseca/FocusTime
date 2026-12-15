'use client';

import { useEffect, useState } from 'react';
import { create } from 'zustand';

/**
 * Contagem por tarefa. Só pode haver **uma** a correr por utilizador: quem
 * arranca outra é responsável por fechar a anterior (ver `stopOtherTaskTimers`
 * em `app/page.tsx`). O mostrador principal espelha a tarefa selecionada.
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
}

interface TaskTimersStore {
  timers: Record<string, TaskTimer>;
  start: (taskId: string, serverSessionId?: string) => void;
  pause: (taskId: string) => void;
  resume: (taskId: string) => void;
  clear: (taskId: string) => void;
}

const secondsSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));

export const useTaskTimers = create<TaskTimersStore>((set, get) => ({
  timers: {},

  start: (taskId, serverSessionId) => {
    const existing = get().timers[taskId];
    if (existing?.isRunning) return;
    set((state) => ({
      timers: {
        ...state.timers,
        [taskId]: {
          taskId,
          startedAt: new Date().toISOString(),
          accumulatedSeconds: existing?.accumulatedSeconds ?? 0,
          isRunning: true,
          serverSessionId: serverSessionId ?? existing?.serverSessionId,
        },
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
