'use client';

import { create } from 'zustand';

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
  completed: boolean;
  position: number;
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
  load: (userId?: string | null) => Promise<void>;
  clear: () => void;
  setError: (message: string | null) => void;
  createTask: (input: WorkspaceInput) => Promise<WorkspaceTask | null>;
  updateTask: (
    id: string,
    patch: Partial<
      Pick<WorkspaceTask, 'name' | 'completed' | 'accumulatedSeconds' | 'estimatedSeconds'>
    >
  ) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  recordSession: (input: {
    taskId: string;
    type: 'stopwatch' | 'pomodoro';
    startedAt: string;
    completedAt?: string;
    durationSeconds: number;
    pomodoroCycle: number;
  }) => Promise<void>;
}

async function readError(res: Response, fallback: string) {
  try {
    const data = await res.json();
    return (data?.error as string) || fallback;
  } catch {
    return fallback;
  }
}

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => ({
  tasks: [],
  loading: false,
  loadedFor: null,
  error: null,

  setError: (message) => set({ error: message }),

  clear: () => set({ tasks: [], loadedFor: null, loading: false, error: null }),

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
      return task;
    } catch (error) {
      console.error('Workspace create error:', error);
      set({ error: 'Não foi possível criar a tarefa.' });
      return null;
    }
  },

  updateTask: async (id, patch) => {
    const current = get().tasks.find((task) => task.id === id);
    if (!current) return;

    // Atualização otimista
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
        set({ error: await readError(res, 'Não foi possível guardar a tarefa.') });
        // Reverte
        set((state) => ({
          tasks: state.tasks.map((task) => (task.id === id ? current : task)),
        }));
      }
    } catch (error) {
      console.error('Workspace update error:', error);
      set((state) => ({
        tasks: state.tasks.map((task) => (task.id === id ? current : task)),
      }));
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
      }
    } catch (error) {
      console.error('Workspace delete error:', error);
      set((state) => ({ tasks: [...state.tasks, current] }));
    }
  },

  recordSession: async (input) => {
    try {
      const res = await fetch('/api/timer-sessions/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          taskId: input.taskId,
          type: input.type === 'pomodoro' ? 'POMODORO' : 'STOPWATCH',
          startedAt: input.startedAt,
          completedAt: input.completedAt,
          durationSeconds: Math.max(0, Math.round(input.durationSeconds)),
          pomodoroCycle: input.pomodoroCycle,
        }),
      });
      if (!res.ok) {
        set({ error: await readError(res, 'Não foi possível guardar o registo de tempo.') });
        return;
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
    } catch (error) {
      console.error('Workspace record session error:', error);
      set({ error: 'Não foi possível guardar o registo de tempo.' });
    }
  },
}));
