import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { generateDeviceFingerprint } from '@/lib/utils';

// Types
export interface AnonymousTask {
  id: string;
  name: string;
  projectName: string;
  clientName?: string;
  estimatedSeconds?: number;
  accumulatedSeconds: number;
  position: number;
  completed?: boolean;
  locked?: boolean;
}

export interface AnonymousTimerSession {
  id: string;
  type: 'stopwatch' | 'pomodoro';
  status: 'running' | 'paused' | 'completed' | 'discarded';
  taskId?: string; // optional - timer without task
  projectId?: string;
  startedAt: string;
  pausedAt?: string;
  completedAt?: string;
  durationSeconds: number;
  pomodoroCycle: number;
  note?: string;
  pomodoroConfig?: {
    work: number;
    shortBreak: number;
    longBreak: number;
    longBreakInterval: number;
  };
}

export interface AnonymousData {
  tasks: AnonymousTask[];
  timerSessions: AnonymousTimerSession[];
  currentTimerId?: string;
  lastSyncedAt: string;
}

export interface AnonymousStore extends AnonymousData {
  // Actions
  addTask: (task: Omit<AnonymousTask, 'id' | 'accumulatedSeconds' | 'position'> & { id?: string }) => string;
  updateTask: (id: string, updates: Partial<AnonymousTask>) => void;
  deleteTask: (id: string) => void;
  reorderTasks: (taskIds: string[]) => void;
  
  startTimer: (timer: Omit<AnonymousTimerSession, 'id'> & { id?: string }) => string;
  updateTimer: (id: string, updates: Partial<AnonymousTimerSession>) => void;
  stopTimer: (id: string, taskId?: string) => void;
  discardTimer: (id: string) => void;
  setCurrentTimer: (id: string | undefined) => void;
  
  // Sync
  syncToServer: () => Promise<{ success: boolean; migrated?: { tasks: number; sessions: number }; error?: string }>;
  loadFromServer: () => Promise<void>;
  clearLocal: () => void;
}

const FINGERPRINT_KEY = 'tempo_fingerprint';
const ANONYMOUS_STORAGE_KEY = 'tempo_anonymous_data';

// Generate or get device fingerprint
export function getDeviceFingerprint(): string {
  if (typeof window === 'undefined') return '';
  let fp = localStorage.getItem(FINGERPRINT_KEY);
  if (!fp) {
    fp = generateDeviceFingerprint();
    localStorage.setItem(FINGERPRINT_KEY, fp);
  }
  return fp;
}

// Default empty state
const defaultState: AnonymousData = {
  tasks: [],
  timerSessions: [],
  lastSyncedAt: new Date().toISOString(),
};

// Store local: os registos sem sessão ficam guardados neste dispositivo até o
// utilizador decidir importá-los para a conta (ou apagá-los).
export const useAnonymousStore = create<AnonymousStore>()(
  persist(
    (set, get) => ({
    ...defaultState,
    
    // Tasks
    addTask: (task) => {
      const id = task.id || crypto.randomUUID();
      const newTask: AnonymousTask = {
        ...task,
        id,
        accumulatedSeconds: 0,
        position: get().tasks.length,
      };
      set((state) => ({ tasks: [...state.tasks, newTask] }));
      return id;
    },
    
    updateTask: (id, updates) => {
      set((state) => ({
        tasks: state.tasks.map((t) => (t.id === id ? { ...t, ...updates } : t)),
      }));
    },
    
    deleteTask: (id) => {
      set((state) => ({
        tasks: state.tasks.filter((t) => t.id !== id),
        timerSessions: state.timerSessions.map((s) =>
          s.taskId === id ? { ...s, taskId: undefined } : s
        ),
      }));
    },
    
    reorderTasks: (taskIds) => {
      set((state) => ({
        tasks: taskIds.map((id, index) => {
          const task = state.tasks.find((t) => t.id === id);
          return task ? { ...task, position: index } : null;
        }).filter(Boolean) as AnonymousTask[],
      }));
    },
    
    // Timers
    startTimer: (timer) => {
      const id = timer.id || crypto.randomUUID();
      const newTimer: AnonymousTimerSession = {
        ...timer,
        id,
        status: 'running',
        startedAt: timer.startedAt || new Date().toISOString(),
      };
      set((state) => ({
        timerSessions: [...state.timerSessions, newTimer],
        currentTimerId: id,
      }));
      return id;
    },
    
    updateTimer: (id, updates) => {
      set((state) => ({
        timerSessions: state.timerSessions.map((s) =>
          s.id === id ? { ...s, ...updates } : s
        ),
      }));
    },
    
    stopTimer: (id, taskId) => {
      const now = new Date().toISOString();
      set((state) => ({
        timerSessions: state.timerSessions.map((s) =>
          s.id === id
            ? {
                ...s,
                status: 'completed',
                completedAt: now,
                durationSeconds: Math.floor(
                  (new Date(now).getTime() - new Date(s.startedAt).getTime()) / 1000
                ),
                taskId: taskId || s.taskId,
              }
            : s
        ),
        currentTimerId: undefined,
      }));
      
      // If taskId provided, accumulate time to task
      if (taskId) {
        const session = get().timerSessions.find((s) => s.id === id);
        if (session) {
          get().updateTask(taskId, {
            accumulatedSeconds: (get().tasks.find((t) => t.id === taskId)?.accumulatedSeconds || 0) + session.durationSeconds,
          });
        }
      }
    },
    
    discardTimer: (id) => {
      set((state) => ({
        timerSessions: state.timerSessions.map((s) =>
          s.id === id ? { ...s, status: 'discarded' } : s
        ),
        currentTimerId: state.currentTimerId === id ? undefined : state.currentTimerId,
      }));
    },
    
    setCurrentTimer: (id) => {
      set({ currentTimerId: id });
    },
    
    // Sync to server (called periodically or on auth)
    syncToServer: async () => {
      const fingerprint = getDeviceFingerprint();
      if (!fingerprint) return { success: false, error: 'No fingerprint' };
      
      const data = {
        tasks: get().tasks,
        timerSessions: get().timerSessions,
        currentTimerId: get().currentTimerId,
      };
      
      try {
        const response = await fetch('/api/anonymous/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fingerprint, data }),
        });
        
        if (!response.ok) throw new Error('Sync failed');
        
        const result = await response.json();
        if (result.success) {
          set({ lastSyncedAt: new Date().toISOString() });
        }
        return result;
      } catch (error) {
        console.error('Anonymous sync error:', error);
        return { success: false, error: String(error) };
      }
    },
    
    // Load from server (on app init if logged in)
    loadFromServer: async () => {
      const fingerprint = getDeviceFingerprint();
      if (!fingerprint) return;
      
      try {
        const response = await fetch(`/api/anonymous/sync?fingerprint=${fingerprint}`);
        if (!response.ok) return;
        
        const result = await response.json();
        if (result.data) {
          set({
            tasks: result.data.tasks || [],
            timerSessions: result.data.timerSessions || [],
            currentTimerId: result.data.currentTimerId,
            lastSyncedAt: new Date().toISOString(),
          });
        }
      } catch (error) {
        console.error('Anonymous load error:', error);
      }
    },
    
    clearLocal: () => {
      set(defaultState);
      if (typeof window !== 'undefined') {
        localStorage.removeItem(ANONYMOUS_STORAGE_KEY);
        localStorage.removeItem('tempo_anonymous_data_v2');
      }
    },
    }),
    {
      name: 'tempo_anonymous_data_v2',
      // Dados sem conta vivem apenas na página atual: um refresh limpa o que
      // estava guardado. A importação para a conta acontece antes de qualquer
      // refresh, no fluxo de login/registo.
      storage: createJSONStorage(() => ({
        getItem: (name: string) => {
          if (typeof window === 'undefined') return null;
          window.localStorage.removeItem(name);
          return null;
        },
        setItem: (name: string, value: string) => {
          if (typeof window !== 'undefined') window.localStorage.setItem(name, value);
        },
        removeItem: (name: string) => {
          if (typeof window !== 'undefined') window.localStorage.removeItem(name);
        },
      })),
      partialize: (state) => ({
        tasks: state.tasks,
        timerSessions: state.timerSessions,
        currentTimerId: state.currentTimerId,
        lastSyncedAt: state.lastSyncedAt,
      }),
    }
  )
);

/** Há registos de tempo locais? (tarefas sem tempo não contam) */
export function hasLocalAnonymousData() {
  const state = useAnonymousStore.getState();
  const recorded = state.timerSessions.some(
    (s) => s.status !== 'discarded' && s.durationSeconds > 0
  );
  const tasksWithTime = state.tasks.some((t) => (t.accumulatedSeconds ?? 0) > 0);
  return recorded || tasksWithTime;
}

/** Fotografia dos dados locais para enviar na importação. */
export function getLocalAnonymousData() {
  const state = useAnonymousStore.getState();
  return {
    tasks: state.tasks,
    timerSessions: state.timerSessions,
    currentTimerId: state.currentTimerId,
  };
}

/** Contagem para mostrar na modal de importação. */
export function localAnonymousCounts() {
  const state = useAnonymousStore.getState();
  const recorded = state.timerSessions.filter((s) => s.status !== 'discarded').length;
  return { tasks: state.tasks.length, sessions: recorded };
}

// Hook for current running timer
export function useCurrentTimer() {
  const currentTimerId = useAnonymousStore((s) => s.currentTimerId);
  const timerSessions = useAnonymousStore((s) => s.timerSessions);
  return currentTimerId ? timerSessions.find((t) => t.id === currentTimerId) : null;
}

// Hook for tasks
export function useAnonymousTasks() {
  return useAnonymousStore((s) => s.tasks);
}