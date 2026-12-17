'use client';

import { create } from 'zustand';
import type { OverLimitInfo } from '@/lib/tiers';
import { notifyPaywall } from '@/lib/paywall';

/**
 * Tarefas do utilizador autenticado, guardadas na base de dados.
 * Para visitantes sem sessão usamos a store anónima (localStorage);
 * esta store só é usada quando há sessão iniciada.
 */
export interface WorkspaceTask {
  id: string;
  name: string;
  projectId: string;
  projectName: string;
  clientName: string | null;
  accumulatedSeconds: number;
  estimatedSeconds: number | null;
  dueAt?: string | null;
  completed: boolean;
  position: number;
  locked?: boolean;
}

export interface WorkspaceInput {
  name: string;
  projectName?: string;
  clientName?: string;
  estimatedSeconds?: number;
}

interface WorkspaceState {
  tasks: WorkspaceTask[];
  loading: boolean;
  loadedFor: string | null;
  error: string | null;
  tier: string;
  overLimit: OverLimitInfo | null;
  load: (userId?: string | null) => Promise<void>;
  clear: () => void;
  setError: (message: string | null) => void;
  createTask: (input: WorkspaceInput) => Promise<WorkspaceTask | null>;
  updateTask: (
    id: string,
    patch: Partial<
      Pick<WorkspaceTask, 'name' | 'completed' | 'accumulatedSeconds' | 'estimatedSeconds'>
    >
  ) => Promise<{ ok: boolean; code?: string; error?: string }>;
  deleteTask: (id: string) => Promise<void>;
  recordSession: (input: {
    taskId: string;
    type: 'stopwatch' | 'pomodoro';
    startedAt: string;
    completedAt?: string;
    durationSeconds: number;
    pomodoroCycle: number;
    sessionId?: string;
    note?: string;
  }) => Promise<{ ok: boolean; code?: string; error?: string; retryable?: boolean }>;
}

/** Recarrega contagens + limites (após criar/apagar) para atualizar o bloqueio. */
async function refreshUsage(set: (partial: Partial<WorkspaceState>) => void) {
  try {
    const res = await fetch('/api/account/usage', { credentials: 'include' });
    if (!res.ok) return;
    const usage = await res.json();
    set({
      tier: (usage.tier as string) ?? 'FREE',
      overLimit: (usage.overLimit as OverLimitInfo | null) ?? null,
    });
  } catch {
    // silencioso: o próximo load corrige
  }
}

async function readError(res: Response, fallback: string) {
  try {
    const data = await res.json();
    return (data?.error as string) || fallback;
  } catch {
    return fallback;
  }
}

async function readErrorInfo(res: Response, fallback: string) {
  try {
    const data = await res.json();
    return { error: (data?.error as string) || fallback, code: data?.code as string | undefined };
  } catch {
    return { error: fallback, code: undefined };
  }
}

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => ({
  tasks: [],
  loading: false,
  loadedFor: null,
  error: null,
  tier: 'FREE',
  overLimit: null,

  setError: (message) => set({ error: message }),

  clear: () =>
    set({ tasks: [], loadedFor: null, loading: false, error: null, overLimit: null }),

  load: async (userId) => {
    set({ loading: true });
    try {
      const res = await fetch('/api/workspace', { credentials: 'include' });
      if (!res.ok) {
        set({ loading: false });
        return;
      }
      const data = await res.json();
      set({
        tasks: (data.tasks as WorkspaceTask[]) ?? [],
        loading: false,
        loadedFor: userId ?? null,
        tier: (data.tier as string) ?? 'FREE',
        overLimit: (data.overLimit as OverLimitInfo | null) ?? null,
      });
    } catch (error) {
      console.error('Workspace load error:', error);
      set({ loading: false });
    }
  },

  createTask: async (input) => {
    set({ error: null });
    try {
      const res = await fetch('/api/workspace/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        set({ error: await readError(res, 'Não foi possível criar a tarefa.') });
        return null;
      }
      const data = await res.json();
      const task = data.task as WorkspaceTask;
      set((state) => ({ tasks: [...state.tasks, task] }));
      await refreshUsage(set);
      return task;
    } catch (error) {
      console.error('Workspace create error:', error);
      set({ error: 'Não foi possível criar a tarefa.' });
      return null;
    }
  },

  updateTask: async (id, patch) => {
    const current = get().tasks.find((task) => task.id === id);
    if (!current) return { ok: false, error: 'Tarefa não encontrada' };

    // Atualização otimista
    set({ error: null });
    set((state) => ({
      tasks: state.tasks.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    }));

    try {
      const res = await fetch(`/api/projects/${current.projectId}/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        if (res.status === 402) {
          notifyPaywall();
          return { ok: false, code: 'OVER_LIMIT_PAYWALL', error: 'Item bloqueado pelo limite do plano.' };
        }
        const info = await readErrorInfo(res, 'Não foi possível guardar a tarefa.');
        set({ error: info.error });
        // Reverte
        set((state) => ({
          tasks: state.tasks.map((task) => (task.id === id ? current : task)),
        }));
        return { ok: false, code: info.code, error: info.error };
      }
      return { ok: true };
    } catch (error) {
      console.error('Workspace update error:', error);
      set({ error: 'Não foi possível guardar a tarefa.' });
      set((state) => ({
        tasks: state.tasks.map((task) => (task.id === id ? current : task)),
      }));
      return { ok: false, error: 'Não foi possível guardar a tarefa.' };
    }
  },

  deleteTask: async (id) => {
    const current = get().tasks.find((task) => task.id === id);
    if (!current) return;

    set((state) => ({ tasks: state.tasks.filter((task) => task.id !== id) }));

    try {
      const res = await fetch(`/api/projects/${current.projectId}/tasks/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!res.ok) {
        set((state) => ({ tasks: [...state.tasks, current] }));
        set({ error: await readError(res, 'Não foi possível remover a tarefa.') });
        return;
      }
      await refreshUsage(set);
    } catch (error) {
      console.error('Workspace delete error:', error);
      set((state) => ({ tasks: [...state.tasks, current] }));
    }
  },

  recordSession: async (input) => {
    set({ error: null });
    try {
      const basePayload = {
        taskId: input.taskId,
        type: input.type === 'pomodoro' ? 'POMODORO' : 'STOPWATCH',
        startedAt: input.startedAt,
        completedAt: input.completedAt,
        durationSeconds: Math.max(0, Math.round(input.durationSeconds)),
        pomodoroCycle: input.pomodoroCycle,
        note: input.note?.trim() ? input.note.trim() : undefined,
      };
      const post = (sessionId?: string) =>
        fetch('/api/timer-sessions/record', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ ...basePayload, sessionId }),
        });
      let res = await post(input.sessionId);
      // A sessão RUNNING pode ter sido limpa (ex.: noutro dispositivo).
      // O registo continua válido sem sessionId, criando uma sessão concluída.
      if (!res.ok && res.status === 404 && input.sessionId) {
        res = await post(undefined);
      }
      if (!res.ok) {
        const info = await readErrorInfo(res, 'Não foi possível guardar o registo de tempo.');
        set({ error: info.error });
        return {
          ok: false,
          code: info.code,
          error: info.error,
          retryable: res.status >= 500 || res.status === 408 || res.status === 429,
        };
      }
      const data = await res.json();
      const accumulated = data?.task?.accumulatedSeconds as number | undefined;
      if (typeof accumulated === 'number') {
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === input.taskId ? { ...task, accumulatedSeconds: accumulated } : task
          ),
        }));
      }
      return { ok: true };
    } catch (error) {
      console.error('Workspace record session error:', error);
      const message = 'Sem ligação — o registo fica guardado e será sincronizado.';
      set({ error: message });
      return { ok: false, error: message, retryable: true };
    }
  },
}));
