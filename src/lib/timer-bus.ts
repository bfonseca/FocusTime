'use client';

/**
 * Ponte mínima entre o mostrador (que detém o estado do cronómetro) e
 * quaisquer sítios que queiram arrancar/parar contagens — hoje as linhas
 * de tarefa do plano lateral.
 */

export interface TimerBusState {
  taskId: string | null;
  isRunning: boolean;
  hasActiveSession: boolean;
}

type StateListener = (state: TimerBusState) => void;
type TaskHandler = (taskId: string) => void;
type VoidHandler = () => void;

let snapshot: TimerBusState = { taskId: null, isRunning: false, hasActiveSession: false };
const stateListeners = new Set<StateListener>();
const startHandlers = new Set<TaskHandler>();
const stopHandlers = new Set<VoidHandler>();

export const timerBus = {
  getSnapshot(): TimerBusState {
    return snapshot;
  },

  publish(next: TimerBusState) {
    if (
      snapshot.taskId === next.taskId &&
      snapshot.isRunning === next.isRunning &&
      snapshot.hasActiveSession === next.hasActiveSession
    ) {
      return;
    }
    snapshot = next;
    stateListeners.forEach((listener) => listener(snapshot));
  },

  subscribe(listener: StateListener) {
    stateListeners.add(listener);
    listener(snapshot);
    return () => {
      stateListeners.delete(listener);
    };
  },

  requestStart(taskId: string) {
    startHandlers.forEach((handler) => handler(taskId));
  },

  requestStop() {
    stopHandlers.forEach((handler) => handler());
  },

  onStart(handler: TaskHandler) {
    startHandlers.add(handler);
    return () => {
      startHandlers.delete(handler);
    };
  },

  onStop(handler: VoidHandler) {
    stopHandlers.add(handler);
    return () => {
      stopHandlers.delete(handler);
    };
  },
};
