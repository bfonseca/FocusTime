'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Play,
  Pause,
  Square,
  X,
  Check,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  ChevronDown,
} from 'lucide-react';
import { useAnonymousStore } from '@/lib/anonymous-store';
import { useThemeProvider } from '@/components/providers/theme-provider';
import {
  WATCHFACES,
  WatchfaceId,
  DigitalWatchface,
  AnalogWatchface,
  FlipWatchface,
  OrbitalWatchface,
} from '@/components/ui/Watchfaces';

export interface TimerTaskItem {
  id: string;
  name: string;
  projectName: string;
  accumulatedSeconds: number;
  estimatedSeconds?: number;
  completed?: boolean;
  position: number;
}

interface TimerControlsProps {
  tasks?: TimerTaskItem[];
  activeTaskId?: string | null;
  onTaskSelect?: (taskId: string | null) => void;
  onCreateTask?: (name: string, projectName: string) => Promise<string>;
  onSessionComplete?: (session: {
    type: 'pomodoro' | 'stopwatch';
    status: 'completed' | 'discarded';
    taskId?: string;
    durationSeconds: number;
    pomodoroCycle: number;
    startedAt: string;
    completedAt?: string;
  }) => Promise<void> | void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const POMODORO_SECONDS = 25 * 60;

export function TimerControls({
  tasks: propTasks,
  activeTaskId,
  onTaskSelect,
  onCreateTask,
  onSessionComplete,
  isFullscreen = false,
  onToggleFullscreen,
}: TimerControlsProps) {
  const { setTimerRunning } = useThemeProvider();
  const { tasks: anonTasks } = useAnonymousStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const tasks = propTasks ?? (mounted ? anonTasks : []);

  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('stopwatch');
  const [watchface, setWatchface] = useState<WatchfaceId>('digital');
  const [watchfaceMenuOpen, setWatchfaceMenuOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    setTimerRunning(isRunning);
  }, [isRunning, setTimerRunning]);

  useEffect(() => {
    return () => setTimerRunning(false);
  }, [setTimerRunning]);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(activeTaskId ?? null);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskProject, setNewTaskProject] = useState('');
  const startedAtRef = useRef<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!watchfaceMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setWatchfaceMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWatchfaceMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [watchfaceMenuOpen]);

  const playChime = useCallback(() => {
    if (isMuted || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.08, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.36);
      });
    } catch {
      // Ignore audio context errors
    }
  }, [isMuted]);

  useEffect(() => {
    if (activeTaskId !== undefined) {
      setSelectedTaskId(activeTaskId);
    }
  }, [activeTaskId]);

  const finishSession = useCallback(
    async (
      status: 'completed' | 'discarded',
      elapsedSeconds: number,
      taskIdOverride?: string | null
    ) => {
      const startedAt = startedAtRef.current || new Date().toISOString();
      const completedAt = new Date().toISOString();
      const targetTaskId = taskIdOverride !== undefined ? taskIdOverride : selectedTaskId;

      setIsRunning(false);
      setHasActiveSession(false);
      startedAtRef.current = null;
      setSeconds(mode === 'pomodoro' ? POMODORO_SECONDS : 0);
      if (status === 'completed') {
        playChime();
      }

      await onSessionComplete?.({
        type: mode,
        status,
        taskId: targetTaskId || undefined,
        durationSeconds: Math.max(0, elapsedSeconds),
        pomodoroCycle: mode === 'pomodoro' && status === 'completed' ? 1 : 0,
        startedAt,
        completedAt: status === 'completed' ? completedAt : undefined,
      });
    },
    [mode, onSessionComplete, playChime, selectedTaskId]
  );

  // Timer tick
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setSeconds((prev) => {
        if (mode === 'pomodoro') {
          if (prev <= 1) {
            if (selectedTaskId) {
              finishSession('completed', POMODORO_SECONDS, selectedTaskId);
            } else {
              setIsRunning(false);
              setShowTaskModal(true);
            }
            return 0;
          }
          return prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, mode, selectedTaskId, finishSession]);

  const handleModeChange = (nextMode: 'pomodoro' | 'stopwatch') => {
    if (isRunning || hasActiveSession) return;
    setMode(nextMode);
    setSeconds(nextMode === 'pomodoro' ? POMODORO_SECONDS : 0);
  };

  const startNewTimer = () => {
    setSeconds(mode === 'pomodoro' ? POMODORO_SECONDS : 0);
    startedAtRef.current = new Date().toISOString();
    setHasActiveSession(true);
    setIsRunning(true);
  };

  const handlePause = () => {
    setIsRunning(false);
  };

  const handleResume = () => {
    setIsRunning(true);
  };

  const getElapsedSeconds = () => {
    return mode === 'pomodoro' ? Math.max(0, POMODORO_SECONDS - seconds) : seconds;
  };

  const handleStop = () => {
    if (!hasActiveSession) return;
    setIsRunning(false);
    if (selectedTaskId) {
      finishSession('completed', getElapsedSeconds(), selectedTaskId);
    } else {
      setShowTaskModal(true);
    }
  };

  const handleDiscard = () => {
    setShowTaskModal(false);
    finishSession('discarded', getElapsedSeconds(), null);
  };

  const handleAssignTask = async (taskId: string) => {
    setSelectedTaskId(taskId);
    setShowTaskModal(false);
    onTaskSelect?.(taskId);
    await finishSession('completed', getElapsedSeconds(), taskId);
  };

  const handleCreateAndAssign = async () => {
    if (!newTaskName.trim()) return;
    const projectName = newTaskProject.trim() || 'Pessoal';
    const taskId = await onCreateTask?.(newTaskName.trim(), projectName);
    if (taskId) {
      setNewTaskName('');
      setNewTaskProject('');
      await handleAssignTask(taskId);
    }
  };

  const activeTask = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) : undefined;

  return (
    <div className="space-y-6">
      {/* Top Row: Mode Tabs (left), Watchface Dropdown (center), Quick Utility Buttons (right) */}
      <div className="flex flex-wrap sm:grid sm:grid-cols-[1fr_auto_1fr] items-center justify-between gap-2">
        <div className="pill-track rounded-full p-0.5 inline-flex items-center gap-0.5 justify-self-start" role="tablist" aria-label="Modo do temporizador">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'stopwatch'}
            onClick={() => handleModeChange('stopwatch')}
            disabled={isRunning || hasActiveSession}
            className={`px-2.5 py-1.5 rounded-full font-label text-[11px] leading-none font-medium transition-colors ${
              mode === 'stopwatch' ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            Cronómetro
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pomodoro'}
            onClick={() => handleModeChange('pomodoro')}
            disabled={isRunning || hasActiveSession}
            className={`px-2.5 py-1.5 rounded-full font-label text-[11px] leading-none font-medium transition-colors ${
              mode === 'pomodoro' ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            Pomodoro
          </button>
        </div>

        {/* Centered Watchface Dropdown */}
        <div ref={dropdownRef} className="relative justify-self-center">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={watchfaceMenuOpen}
            aria-label="Estilo do mostrador"
            onClick={() => setWatchfaceMenuOpen((prev) => !prev)}
            className="pill-track rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity"
          >
            <span>{WATCHFACES.find((f) => f.id === watchface)?.label ?? 'Digital'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-muted transition-transform duration-150 ${
                watchfaceMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {watchfaceMenuOpen && (
            <div
              role="listbox"
              aria-label="Selecionar mostrador"
              className="surface-card rounded-md p-1 min-w-[144px] absolute left-1/2 -translate-x-1/2 mt-1.5 z-30 shadow-lg flex flex-col gap-0.5"
            >
              {WATCHFACES.map((face) => {
                const isSelected = watchface === face.id;
                return (
                  <button
                    key={face.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setWatchface(face.id);
                      setWatchfaceMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-sm font-label text-[11px] leading-none font-medium flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'btn-accent' : 'text-muted hover:opacity-85'
                    }`}
                  >
                    <span>{face.label}</span>
                    {isSelected && <Check className="w-3 h-3" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="pill-track rounded-full p-0.5 inline-flex items-center gap-0.5 justify-self-end" role="group" aria-label="Opções rápidas">
          <button
            type="button"
            onClick={() => setIsMuted((prev) => !prev)}
            aria-label={isMuted ? 'Ativar som' : 'Silenciar som'}
            title={isMuted ? 'Som desligado (clica para ativar)' : 'Som ligado (clica para silenciar)'}
            aria-pressed={!isMuted}
            className={`p-1.5 rounded-full transition-colors ${
              !isMuted ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => onToggleFullscreen?.()}
            aria-label={isFullscreen ? 'Sair de ecrã inteiro' : 'Ecrã inteiro'}
            title={isFullscreen ? 'Sair de ecrã inteiro' : 'Ecrã inteiro'}
            aria-pressed={isFullscreen}
            className={`p-1.5 rounded-full transition-colors ${
              isFullscreen ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Timer Display */}
      <div className="flex flex-col items-center gap-4">
        <div className="w-full min-h-[190px] sm:min-h-[220px] flex items-center justify-center">
          {watchface === 'digital' && (
            <DigitalWatchface seconds={seconds} isRunning={isRunning} />
          )}
          {watchface === 'analog' && (
            <AnalogWatchface seconds={seconds} totalSeconds={POMODORO_SECONDS} mode={mode} />
          )}
          {watchface === 'flip' && <FlipWatchface seconds={seconds} />}
          {watchface === 'orbital' && (
            <OrbitalWatchface
              seconds={seconds}
              totalSeconds={POMODORO_SECONDS}
              mode={mode}
            />
          )}
        </div>

        {/* Current Task Display */}
        {activeTask && (
          <div className="flex flex-col items-center gap-0.5">
            <h3 className="font-title text-title-lg">{activeTask.name}</h3>
            <p className="font-body text-body-sm text-muted">{activeTask.projectName}</p>
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-3">
          {isRunning ? (
            <button
              type="button"
              aria-label="Pausar"
              onClick={handlePause}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <Pause className="w-5 h-5" />
            </button>
          ) : hasActiveSession ? (
            <button
              type="button"
              aria-label="Retomar"
              onClick={handleResume}
              className="btn-accent px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-90"
            >
              <Play className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Iniciar"
              onClick={startNewTimer}
              className="btn-accent px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-90"
            >
              <Play className="w-5 h-5" />
            </button>
          )}

          {hasActiveSession && (
            <button
              type="button"
              aria-label="Parar e guardar"
              onClick={handleStop}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <Square className="w-5 h-5" />
            </button>
          )}

          {hasActiveSession && (
            <button
              type="button"
              aria-label="Descartar"
              onClick={handleDiscard}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Quick Task Selector (when no task assigned and timer running) */}
        {!selectedTaskId && hasActiveSession && tasks.length > 0 && (
          <div className="pill-track rounded-full px-4 py-2 flex items-center gap-2">
            <span className="font-body text-body-sm text-muted">Sem tarefa associada</span>
            <select
              value={selectedTaskId || ''}
              onChange={(e) => {
                const nextId = e.target.value || null;
                setSelectedTaskId(nextId);
                onTaskSelect?.(nextId);
              }}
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
              Associar tempo a uma tarefa
            </h2>

            <p className="font-body text-body-md text-muted mb-6">
              O temporizador parou sem tarefa associada. Seleciona uma existente ou cria uma nova.
            </p>

            {/* Existing Tasks */}
            {tasks.length > 0 && (
              <div className="space-y-2 mb-6">
                <h3 className="font-label text-label-sm uppercase text-muted mb-2">
                  Tarefas existentes
                </h3>
                <div className="max-h-48 overflow-y-auto space-y-2">
                  {tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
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
              <h3 className="font-label text-label-sm uppercase text-muted">
                Ou criar nova tarefa
              </h3>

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
                  type="button"
                  onClick={handleCreateAndAssign}
                  disabled={!newTaskName.trim()}
                  className="flex-1 btn-accent py-2 rounded-full font-label text-label-lg"
                >
                  Criar e associar
                </button>
                <button
                  type="button"
                  onClick={handleDiscard}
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