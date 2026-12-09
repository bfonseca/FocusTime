'use client';

import { useState, useEffect, useCallback } from 'react';
import { Play, Pause, Square, X, Plus, Clock, Check } from 'lucide-react';
import { useAnonymousStore, useCurrentTimer, AnonymousTimerSession } from '@/lib/anonymous-store';
import { cn } from '@/lib/utils';

interface TimerControlsProps {
  onTaskSelect?: (taskId: string) => void;
  onCreateTask?: (name: string, projectName: string) => Promise<string>;
}

export function TimerControls({ onTaskSelect, onCreateTask }: TimerControlsProps) {
  const currentTimer = useCurrentTimer();
  const { 
    startTimer, 
    updateTimer, 
    stopTimer, 
    discardTimer, 
    setCurrentTimer,
    timerSessions,
    tasks 
  } = useAnonymousStore();

  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [seconds, setSeconds] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskProject, setNewTaskProject] = useState('');

  // Sync with store
  useEffect(() => {
    if (currentTimer) {
      setMode(currentTimer.type);
      setSeconds(currentTimer.durationSeconds || (mode === 'pomodoro' ? 25 * 60 : 0));
      setIsRunning(currentTimer.status === 'running');
      setSelectedTaskId(currentTimer.taskId || null);
    } else {
      setSeconds(mode === 'pomodoro' ? 25 * 60 : 0);
      setIsRunning(false);
      setSelectedTaskId(null);
    }
  }, [currentTimer, mode]);

  // Timer tick
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning) {
      interval = setInterval(() => {
        setSeconds((prev) => {
          if (mode === 'pomodoro') {
            if (prev <= 1) {
              setIsRunning(false);
              handleTimerComplete();
              return 0;
            }
            return prev - 1;
          } else {
            return prev + 1;
          }
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, mode]);

  const handleTimerComplete = () => {
    const timer = currentTimer;
    if (timer) {
      updateTimer(timer.id, { 
        status: 'completed', 
        completedAt: new Date().toISOString(),
        durationSeconds: mode === 'pomodoro' ? 25 * 60 : seconds,
      });
      
      // If timer has a task, accumulate time
      if (timer.taskId) {
        const task = tasks.find(t => t.id === timer.taskId);
        if (task) {
          useAnonymousStore.getState().updateTask(timer.taskId!, {
            accumulatedSeconds: task.accumulatedSeconds + (mode === 'pomodoro' ? 25 * 60 : seconds),
          });
        }
      } else {
        // No task - show modal to assign
        setShowTaskModal(true);
      }
      
      setCurrentTimer(undefined);
    }
  };

  const startNewTimer = (type: 'pomodoro' | 'stopwatch', taskId?: string) => {
    setMode(type);
    setSeconds(type === 'pomodoro' ? 25 * 60 : 0);
    setSelectedTaskId(taskId || null);
    
    const timerId = startTimer({
      type,
      status: 'running',
      startedAt: new Date().toISOString(),
      durationSeconds: 0,
      pomodoroCycle: 0,
      taskId,
    });
    setCurrentTimer(timerId);
    setIsRunning(true);
  };

  const handlePause = () => {
    const timer = currentTimer;
    if (timer) {
      updateTimer(timer.id, { 
        status: 'paused', 
        pausedAt: new Date().toISOString(),
        durationSeconds: mode === 'pomodoro' ? (25 * 60 - seconds) : seconds,
      });
      setIsRunning(false);
    }
  };

  const handleResume = () => {
    const timer = currentTimer;
    if (timer) {
      updateTimer(timer.id, { 
        status: 'running', 
        pausedAt: undefined,
      });
      setIsRunning(true);
    }
  };

  const handleStop = () => {
    const timer = currentTimer;
    if (timer) {
      const duration = mode === 'pomodoro' ? (25 * 60 - seconds) : seconds;
      
      if (selectedTaskId) {
        // Has task - stop and accumulate
        stopTimer(timer.id, selectedTaskId);
        setCurrentTimer(undefined);
        setIsRunning(false);
        setSelectedTaskId(null);
      } else {
        // No task - show modal to assign
        updateTimer(timer.id, { 
          status: 'paused', 
          pausedAt: new Date().toISOString(),
          durationSeconds: duration,
        });
        setIsRunning(false);
        setShowTaskModal(true);
      }
    }
  };

  const handleDiscard = () => {
    const timer = currentTimer;
    if (timer) {
      discardTimer(timer.id);
      setCurrentTimer(undefined);
      setIsRunning(false);
      setSelectedTaskId(null);
    }
  };

  const handleAssignTask = async (taskId: string) => {
    const timer = currentTimer;
    if (timer) {
      const duration = mode === 'pomodoro' ? (25 * 60 - seconds) : seconds;
      stopTimer(timer.id, taskId);
      setCurrentTimer(undefined);
      setIsRunning(false);
      setSelectedTaskId(null);
      setShowTaskModal(false);
      onTaskSelect?.(taskId);
    }
  };

  const handleCreateAndAssign = async () => {
    if (!newTaskName.trim()) return;
    
    const projectName = newTaskProject.trim() || 'Pessoal';
    const taskId = await onCreateTask?.(newTaskName.trim(), projectName);
    
    if (taskId) {
      await handleAssignTask(taskId);
      setNewTaskName('');
      setNewTaskProject('');
    }
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Mode Tabs */}
      <div className="pill-track rounded-full p-1 inline-flex items-center gap-1">
        <button
          role="tab"
          aria-selected={mode === 'pomodoro'}
          onClick={() => !isRunning && setMode('pomodoro')}
          disabled={isRunning}
          className={cn(
            'px-4 py-1.5 rounded-full font-label text-label-lg transition-colors',
            mode === 'pomodoro' ? 'btn-accent' : 'text-muted'
          )}
        >
          Pomodoro
        </button>
        <button
          role="tab"
          aria-selected={mode === 'stopwatch'}
          onClick={() => !isRunning && setMode('stopwatch')}
          disabled={isRunning}
          className={cn(
            'px-4 py-1.5 rounded-full font-label text-label-lg transition-colors',
            mode === 'stopwatch' ? 'btn-accent' : 'text-muted'
          )}
        >
          Cronómetro
        </button>
      </div>

      {/* Timer Display */}
      <div className="flex flex-col items-center gap-4">
        <div className="flex items-center gap-2 md:gap-3 w-full justify-center">
          <div className="flip-tile rounded-md w-[36vw] max-w-44 h-32 md:h-40 flex items-center justify-center">
            <span className="font-metric text-[56px] md:text-display-xl tabular-nums">
              {Math.floor(seconds / 60).toString().padStart(2, '0')}
            </span>
          </div>
          <span className="font-metric text-display-lg text-muted">:</span>
          <div className="flip-tile rounded-md w-[36vw] max-w-44 h-32 md:h-40 flex items-center justify-center">
            <span className="font-metric text-[56px] md:text-display-xl tabular-nums">
              {(seconds % 60).toString().padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Current Task Display */}
        {selectedTaskId && (
          <div className="flex flex-col items-center gap-0.5">
            <h3 className="font-title text-title-lg">
              {tasks.find(t => t.id === selectedTaskId)?.name || 'Tarefa'}
            </h3>
            <p className="font-body text-body-sm text-muted">
              {tasks.find(t => t.id === selectedTaskId)?.projectName || 'Sem projeto'}
            </p>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-3">
          {isRunning ? (
            <button
              onClick={handlePause}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <Pause className="w-5 h-5" />
            </button>
          ) : currentTimer ? (
            <button
              onClick={handleResume}
              className="btn-accent px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-90"
            >
              <Play className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={() => startNewTimer(mode)}
              className="btn-accent px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-90"
            >
              <Play className="w-5 h-5" />
            </button>
          )}

          {currentTimer && (
            <button
              onClick={handleStop}
              className="btn-accent px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-90"
            >
              <Square className="w-5 h-5" />
            </button>
          )}

          {currentTimer && (
            <button
              onClick={handleDiscard}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Quick Task Selector (when no task assigned and timer running) */}
        {!selectedTaskId && currentTimer && tasks.length > 0 && (
          <div className="pill-track rounded-full px-4 py-2 flex items-center gap-2">
            <span className="font-body text-body-sm text-muted">Sem tarefa associada</span>
            <select
              value={selectedTaskId || ''}
              onChange={(e) => setSelectedTaskId(e.target.value || null)}
              className="bg-transparent border-0 text-body-sm focus:ring-0"
            >
              <option value="">Selecionar tarefa...</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.name} — {task.projectName}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Task Assignment Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="surface-card rounded-lg p-6 w-full max-w-md animate-fade-in">
            <h2 className="font-headline text-headline-md mb-4">
              {currentTimer ? 'Associar tempo a uma tarefa' : 'Criar tarefa para este tempo'}
            </h2>
            
            <p className="font-body text-body-md text-muted mb-6">
              O cronómetro parou sem tarefa associada. Selecione uma existente ou crie nova.
            </p>

            {/* Existing Tasks */}
            {tasks.length > 0 && (
              <div className="space-y-2 mb-6">
                <h3 className="font-label text-label-sm uppercase text-muted mb-2">Tarefas existentes</h3>
                <div className="max-h-48 overflow-y-auto space-y-2">
                  {tasks.map((task) => (
                    <button
                      key={task.id}
                      onClick={() => handleAssignTask(task.id)}
                      className="w-full task-card rounded-md p-3 text-left"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-title text-title-sm">{task.name}</span>
                        <Check className="w-4 h-4 text-accent hidden peer-checked:block" />
                      </div>
                      <p className="font-body text-body-sm text-muted">{task.projectName}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Create New Task */}
            <div className="space-y-3">
              <h3 className="font-label text-label-sm uppercase text-muted">Ou criar nova tarefa</h3>
              
              <div>
                <label className="font-label text-label-sm">Nome da tarefa</label>
                <input
                  type="text"
                  value={newTaskName}
                  onChange={(e) => setNewTaskName(e.target.value)}
                  placeholder="Ex: Desenhar a página inicial"
                  className="w-full mt-1 p-2 rounded-md bg-transparent border border-border-subtle focus:ring-2 focus:ring-accent"
                  autoFocus
                />
              </div>

              <div>
                <label className="font-label text-label-sm">Projeto</label>
                <input
                  type="text"
                  value={newTaskProject}
                  onChange={(e) => setNewTaskProject(e.target.value)}
                  placeholder="Ex: Website · Acme"
                  className="w-full mt-1 p-2 rounded-md bg-transparent border border-border-subtle focus:ring-2 focus:ring-accent"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={handleCreateAndAssign}
                  disabled={!newTaskName.trim()}
                  className="flex-1 btn-accent py-2 rounded-full font-label text-label-lg"
                >
                  Criar e associar
                </button>
                <button
                  onClick={() => setShowTaskModal(false)}
                  className="flex-1 pill-track py-2 rounded-full font-label text-label-lg"
                >
                  Descartar tempo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}