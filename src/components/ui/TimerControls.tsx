'use client';

import { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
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
  Gauge,
} from 'lucide-react';
import { useAnonymousStore } from '@/lib/anonymous-store';
import { useTaskTimers, taskTimerElapsed, useNow } from '@/lib/task-timers';
import { useI18n } from '@/components/providers/i18n-provider';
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
  clientName?: string;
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
  /** Fecha uma contagem de tarefa (o pai grava a sessão) */
  onTaskTimerStop?: (taskId: string, startedAt: string, durationSeconds: number) => void;
  /** Inicia a contagem de uma tarefa (o pai garante que só há uma a correr) */
  onStartTaskTimer?: (taskId: string) => void;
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
  onTaskTimerStop,
  onStartTaskTimer,
}: TimerControlsProps) {
  const { setTimerRunning } = useThemeProvider();
  const { t } = useI18n();
  const { tasks: anonTasks } = useAnonymousStore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const tasks = propTasks ?? (mounted ? anonTasks : []);

  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('stopwatch');
  const [watchface, setWatchface] = useState<WatchfaceId>(() => {
    if (typeof window === 'undefined') return 'digital';
    const saved = window.localStorage.getItem('tempo_studio_watchface');
    return WATCHFACES.some((face) => face.id === saved) ? (saved as WatchfaceId) : 'digital';
  });
  const [openMenu, setOpenMenu] = useState<'face' | 'project' | 'task' | null>(null);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    return () => setTimerRunning(false);
  }, [setTimerRunning]);

  useEffect(() => {
    try {
      window.localStorage.setItem('tempo_studio_watchface', watchface);
    } catch {
      // localStorage indisponível (modo privado)
    }
  }, [watchface]);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(activeTaskId ?? null);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskProject, setNewTaskProject] = useState('');
  const startedAtRef = useRef<string | null>(null);
  const taskTimers = useTaskTimers((state) => state.timers);
  const now = useNow();
  const selectedTaskTimer = selectedTaskId ? taskTimers[selectedTaskId] : undefined;
  const anyTaskTimerRunning = Object.values(taskTimers).some((timer) => timer.isRunning);
  const showingTaskTimer = Boolean(selectedTaskTimer) && !hasActiveSession;
  const displayIsRunning = showingTaskTimer ? Boolean(selectedTaskTimer?.isRunning) : isRunning;
  const displaySeconds = showingTaskTimer
    ? selectedTaskTimer
      ? taskTimerElapsed(selectedTaskTimer, now)
      : seconds
    : seconds;
  const sessionActive = hasActiveSession || Boolean(selectedTaskTimer);

  useEffect(() => {
    setTimerRunning(isRunning || anyTaskTimerRunning);
  }, [isRunning, anyTaskTimerRunning, setTimerRunning]);


  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-menu-root]')) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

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
    // Contagem de tarefa (iniciada na lista/seletor): pára e grava o tempo.
    // Antes isto não fazia nada porque só olhava para hasActiveSession.
    if (showingTaskTimer && selectedTaskId) {
      stopTaskTimer(selectedTaskId);
      return;
    }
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

  const startTaskTimer = (taskId: string) => {
    if (onStartTaskTimer) {
      onStartTaskTimer(taskId);
    } else {
      useTaskTimers.getState().start(taskId);
    }
    setSelectedTaskId(taskId);
    onTaskSelect?.(taskId);
  };

  const stopTaskTimer = (taskId: string) => {
    const timer = useTaskTimers.getState().timers[taskId];
    if (!timer) return;
    const elapsed = taskTimerElapsed(timer, Date.now());
    useTaskTimers.getState().clear(taskId);
    onTaskTimerStop?.(
      taskId,
      new Date(Date.now() - elapsed * 1000).toISOString(),
      elapsed
    );
  };

  const handleAssignTask = async (taskId: string) => {
    setSelectedTaskId(taskId);
    setShowTaskModal(false);
    onTaskSelect?.(taskId);
    await finishSession('completed', getElapsedSeconds(), taskId);
  };

  const handleCreateAndAssign = async () => {
    if (!newTaskName.trim()) return;
    const match = tasks.find(
      (task) => task.name.trim().toLowerCase() === newTaskName.trim().toLowerCase()
    );
    if (match) {
      await handleAssignTask(match.id);
      return;
    }
    const projectName = newTaskProject.trim() || 'Pessoal';
    const taskId = await onCreateTask?.(newTaskName.trim(), projectName);
    if (taskId) {
      setNewTaskName('');
      setNewTaskProject('');
      await handleAssignTask(taskId);
    }
  };

  const activeTask = selectedTaskId ? tasks.find((t) => t.id === selectedTaskId) : undefined;

  const projectOptions = useMemo(
    () => Array.from(new Set(tasks.map((task) => task.projectName).filter(Boolean))).sort((a, b) => a.localeCompare(b)),
    [tasks]
  );

  const projects = useMemo(
    () =>
      Array.from(new Set(tasks.map((t) => t.projectName).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [tasks]
  );

  const displayAreaRef = useRef<HTMLDivElement | null>(null);
  const displayContentRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(1);

  useLayoutEffect(() => {
    if (!isFullscreen) {
      setFitScale(1);
      return;
    }
    const compute = () => {
      const area = displayAreaRef.current;
      const content = displayContentRef.current;
      if (!area || !content) return;
      const availableW = area.clientWidth - 20;
      const availableH = area.clientHeight - 20;
      // scrollWidth/Height apanham o que transborda (ex.: cartões do flip)
      const naturalW = Math.max(content.offsetWidth, content.scrollWidth) || 1;
      const naturalH = Math.max(content.offsetHeight, content.scrollHeight) || 1;
      if (availableW <= 0 || availableH <= 0) return;
      const next = Math.min(availableW / naturalW, availableH / naturalH);
      setFitScale(Math.max(0.5, Math.min(next, 4)));
    };
    compute();
    const observer = new ResizeObserver(compute);
    if (displayAreaRef.current) observer.observe(displayAreaRef.current);
    if (displayContentRef.current) observer.observe(displayContentRef.current);
    window.addEventListener('resize', compute);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', compute);
    };
  }, [isFullscreen, watchface]);

  const visibleTasks = useMemo(
    () => (projectFilter ? tasks.filter((t) => t.projectName === projectFilter) : tasks),
    [tasks, projectFilter]
  );

  const handleProjectPick = (project: string | null) => {
    setProjectFilter(project);
    if (selectedTaskId) {
      const current = tasks.find((t) => t.id === selectedTaskId);
      if (project && current && current.projectName !== project) {
        setSelectedTaskId(null);
        onTaskSelect?.(null);
      }
    }
    setOpenMenu(null);
  };

  const handleTaskPick = (taskId: string | null) => {
    setSelectedTaskId(taskId);
    onTaskSelect?.(taskId);
    if (taskId) {
      const picked = tasks.find((t) => t.id === taskId);
      if (picked) setProjectFilter(picked.projectName);
    }
    setOpenMenu(null);
  };

  return (
    <div
      className={
        isFullscreen
          ? 'flex-1 flex flex-col justify-center gap-6'
          : 'space-y-4 sm:space-y-6'
      }
    >
      {isFullscreen && (
        <button
          type="button"
          onClick={() => onToggleFullscreen?.()}
          aria-label={t('timer.exitFullscreen')}
          className="absolute bottom-[calc(1rem+var(--safe-area-bottom))] right-4 md:bottom-[calc(1.5rem+var(--safe-area-bottom))] md:right-6 z-30 pill-track rounded-full px-3 py-2 inline-flex items-center gap-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity shadow-lg"
        >
          <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
          {t('timer.exit')}
        </button>
      )}
      {/* Top Row: Mode Tabs (left), Watchface Dropdown (center), Quick Utility Buttons (right)
          Em ecrã inteiro desaparece para dar o máximo de área ao mostrador */}
      {!isFullscreen && (
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="pill-track rounded-full p-0.5 inline-flex items-center gap-0.5 justify-self-start" role="tablist" aria-label={t('timer.stopwatch')}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'stopwatch'}
            onClick={() => handleModeChange('stopwatch')}
            disabled={isRunning || hasActiveSession}
            className={`px-2 sm:px-2.5 py-1.5 rounded-full font-label text-[10.5px] sm:text-[11px] leading-none font-medium transition-colors ${
              mode === 'stopwatch' ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            {t('timer.stopwatch')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'pomodoro'}
            onClick={() => handleModeChange('pomodoro')}
            disabled={isRunning || hasActiveSession}
            className={`px-2 sm:px-2.5 py-1.5 rounded-full font-label text-[10.5px] sm:text-[11px] leading-none font-medium transition-colors ${
              mode === 'pomodoro' ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            {t('timer.pomodoro')}
          </button>
        </div>

        {/* Centered Watchface Dropdown */}
        <div data-menu-root className="relative justify-self-center">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={openMenu === 'face'}
            aria-label={t('timer.face')}
            onClick={() => setOpenMenu((prev) => (prev === 'face' ? null : 'face'))}
            className="pill-track rounded-full px-2.5 sm:px-3 py-1.5 inline-flex items-center gap-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity"
          >
            <Gauge className="w-3.5 h-3.5 text-muted sm:hidden" aria-hidden="true" />
            <span className="hidden sm:inline">{WATCHFACES.find((f) => f.id === watchface)?.label ?? 'Digital'}</span>
            <span className="sr-only sm:hidden">{WATCHFACES.find((f) => f.id === watchface)?.label ?? 'Digital'}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-muted transition-transform duration-150 ${
                openMenu === 'face' ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenu === 'face' && (
            <div
              role="listbox"
              aria-label="Selecionar mostrador"
              className="menu-surface rounded-md p-1 min-w-[144px] absolute left-1/2 -translate-x-1/2 mt-1.5 z-30 shadow-lg flex flex-col gap-0.5"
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
                      setOpenMenu(null);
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
            aria-label={isMuted ? t('timer.soundOn') : t('timer.soundOff')}
            title={isMuted ? t('timer.soundOn') : t('timer.soundOff')}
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
            aria-label={isFullscreen ? t('timer.exitFullscreen') : t('timer.fullscreen')}
            title={isFullscreen ? t('timer.exitFullscreen') : t('timer.fullscreen')}
            aria-pressed={isFullscreen}
            className={`p-1.5 rounded-full transition-colors ${
              isFullscreen ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      )}

      {/* Timer Display */}
      <div className={`flex flex-col items-center gap-4 ${isFullscreen ? 'flex-1 w-full' : ''}`}>
        <div
          ref={displayAreaRef}
          className={`timer-display w-full flex items-center justify-center ${
            isFullscreen ? 'flex-1 min-h-[132px]' : 'min-h-[132px] sm:min-h-[220px]'
          }`}
        >
          <div
            ref={displayContentRef}
            className={isFullscreen ? 'inline-flex items-center justify-center' : 'contents'}
            style={isFullscreen ? { transform: `scale(${fitScale})` } : undefined}
          >
            {watchface === 'digital' && (
              <DigitalWatchface seconds={displaySeconds} isRunning={displayIsRunning} />
            )}
            {watchface === 'analog' && (
              <AnalogWatchface
                seconds={displaySeconds}
                totalSeconds={POMODORO_SECONDS}
                mode={mode}
              />
            )}
            {watchface === 'flip' && <FlipWatchface seconds={displaySeconds} />}
            {watchface === 'orbital' && (
              <OrbitalWatchface
                seconds={displaySeconds}
                totalSeconds={POMODORO_SECONDS}
                mode={mode}
              />
            )}
          </div>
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
          {displayIsRunning ? (
            <button
              type="button"
              aria-label={t('timer.pause')}
              onClick={() => {
                if (showingTaskTimer && selectedTaskId) {
                  useTaskTimers.getState().pause(selectedTaskId);
                } else {
                  handlePause();
                }
              }}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <Pause className="w-5 h-5" />
            </button>
          ) : showingTaskTimer || hasActiveSession ? (
            <button
              type="button"
              aria-label={t('timer.resume')}
              onClick={() => {
                if (showingTaskTimer && selectedTaskId) {
                  useTaskTimers.getState().resume(selectedTaskId);
                } else {
                  handleResume();
                }
              }}
              className="btn-accent px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-90"
            >
              <Play className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              aria-label={t('timer.start')}
              onClick={() => {
                if (selectedTaskId) {
                  startTaskTimer(selectedTaskId);
                } else if (anyTaskTimerRunning) {
                  // Já existe uma contagem a correr: o mostrador espelha-a
                  const runningId = Object.keys(taskTimers).find(
                    (id) => taskTimers[id]?.isRunning
                  );
                  if (runningId) startTaskTimer(runningId);
                } else {
                  startNewTimer();
                }
              }}
              className="btn-accent px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-90"
            >
              <Play className="w-5 h-5" />
            </button>
          )}

          {sessionActive && (
            <button
              type="button"
              aria-label={t('timer.stop')}
              onClick={handleStop}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <Square className="w-5 h-5" />
            </button>
          )}

          {hasActiveSession && !showingTaskTimer && (
            <button
              type="button"
              aria-label={t('timer.discard')}
              onClick={handleDiscard}
              className="pill-track px-6 py-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Projeto + Tarefa (mesmo padrão visual do seletor de mostrador) */}
        {tasks.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Projeto */}
            <div data-menu-root className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={openMenu === 'project'}
                aria-label="Filtrar tarefas por projeto"
                onClick={() => setOpenMenu((prev) => (prev === 'project' ? null : 'project'))}
                className="pill-track rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity max-w-[230px]"
              >
                <span className="text-muted">Projeto</span>
                <span className="truncate">{projectFilter ?? 'Todos'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-150 ${
                    openMenu === 'project' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'project' && (
                <div
                  role="listbox"
                  aria-label="Selecionar projeto"
                  className="menu-surface rounded-md p-1 min-w-[190px] max-h-64 overflow-y-auto absolute left-1/2 -translate-x-1/2 mt-1.5 z-30 shadow-lg flex flex-col gap-0.5"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={projectFilter === null}
                    onClick={() => handleProjectPick(null)}
                    className={`w-full text-left px-3 py-1.5 rounded-sm font-label text-[11px] leading-none font-medium flex items-center justify-between gap-2 transition-colors ${
                      projectFilter === null ? 'btn-accent' : 'text-muted hover:opacity-85'
                    }`}
                  >
                    <span>Todos os projetos</span>
                    {projectFilter === null && <Check className="w-3 h-3" />}
                  </button>
                  {projects.map((project) => {
                    const isSelected = projectFilter === project;
                    return (
                      <button
                        key={project}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleProjectPick(project)}
                        className={`w-full text-left px-3 py-1.5 rounded-sm font-label text-[11px] leading-none font-medium flex items-center justify-between gap-2 transition-colors ${
                          isSelected ? 'btn-accent' : 'text-muted hover:opacity-85'
                        }`}
                      >
                        <span className="truncate">{project}</span>
                        {isSelected && <Check className="w-3 h-3" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Tarefa */}
            <div data-menu-root className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={openMenu === 'task'}
                aria-label="Selecionar tarefa"
                onClick={() => setOpenMenu((prev) => (prev === 'task' ? null : 'task'))}
                className="pill-track rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity max-w-[230px]"
              >
                <span className="text-muted">Tarefa</span>
                <span className="truncate">{activeTask?.name ?? 'Nenhuma'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-150 ${
                    openMenu === 'task' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'task' && (
                <div
                  role="listbox"
                  aria-label="Selecionar tarefa"
                  className="menu-surface rounded-md p-1 min-w-[210px] max-h-64 overflow-y-auto absolute left-1/2 -translate-x-1/2 mt-1.5 z-30 shadow-lg flex flex-col gap-0.5"
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={!selectedTaskId}
                    onClick={() => handleTaskPick(null)}
                    className={`w-full text-left px-3 py-1.5 rounded-sm font-label text-[11px] leading-none font-medium flex items-center justify-between gap-2 transition-colors ${
                      !selectedTaskId ? 'btn-accent' : 'text-muted hover:opacity-85'
                    }`}
                  >
                    <span>Sem tarefa</span>
                    {!selectedTaskId && <Check className="w-3 h-3" />}
                  </button>

                  {visibleTasks.length === 0 ? (
                    <span className="px-3 py-2 font-body text-body-sm text-muted">
                      Sem tarefas neste projeto.
                    </span>
                  ) : (
                    visibleTasks.map((task) => {
                      const isSelected = selectedTaskId === task.id;
                      return (
                        <button
                          key={task.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleTaskPick(task.id)}
                          className={`w-full text-left px-3 py-1.5 rounded-sm font-label text-[11px] leading-none font-medium flex items-center justify-between gap-2 transition-colors ${
                            isSelected ? 'btn-accent' : 'text-muted hover:opacity-85'
                          }`}
                        >
                          <span className="flex flex-col gap-0.5 min-w-0">
                            <span className={`truncate ${task.completed ? 'line-through opacity-70' : ''}`}>
                              {task.name}
                            </span>
                            {!projectFilter && (
                              <span className="font-body text-[10px] opacity-70 truncate">
                                {task.projectName}
                              </span>
                            )}
                          </span>
                          {isSelected && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Task Assignment Modal */}
      {showTaskModal && mounted && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="surface-card rounded-lg p-6 w-full max-w-md animate-fade-in">
            <h2 className="font-headline text-headline-md mb-4">
              Associar tempo a uma tarefa
            </h2>

            <p className="font-body text-body-md text-muted mb-6">
              O temporizador parou sem tarefa associada. Escreve o nome — sugerimos as tuas tarefas —
              ou cria uma nova.
            </p>

            {/* Nome: sugere tarefas existentes enquanto escreve */}
            <div className="space-y-3">
              <ComboField
                id="assign-task-name"
                label="Nome da tarefa"
                value={newTaskName}
                onChange={setNewTaskName}
                placeholder="Ex: Desenhar a página inicial"
                autoFocus
                options={tasks.map((task) => ({
                  id: task.id,
                  label: task.name,
                  hint: task.clientName
                    ? `${task.clientName} · ${task.projectName}`
                    : task.projectName,
                }))}
                onPick={(taskId) => handleAssignTask(taskId)}
                emptyHint="Tarefa nova"
              />

              <ComboField
                id="assign-task-project"
                label="Projeto"
                value={newTaskProject}
                onChange={setNewTaskProject}
                placeholder="Ex: Website · Acme"
                options={projectOptions.map((project) => ({ id: project, label: project }))}
                onPick={(_, label) => setNewTaskProject(label)}
                emptyHint="Projeto novo"
              />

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
interface ComboOption {
  id: string;
  label: string;
  hint?: string;
}

function ComboField({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  onPick,
  autoFocus = false,
  emptyHint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: ComboOption[];
  placeholder?: string;
  onPick: (id: string, label: string) => void;
  autoFocus?: boolean;
  emptyHint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [portalReady, setPortalReady] = useState(false);
  const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  const filtered = useMemo(() => {
    const query = value.trim().toLowerCase();
    const list = query
      ? options.filter(
          (option) =>
            option.label.toLowerCase().includes(query) ||
            (option.hint ?? '').toLowerCase().includes(query)
        )
      : options;
    return list.slice(0, 8);
  }, [options, value]);

  const exactMatch = useMemo(
    () =>
      options.some(
        (option) => option.label.trim().toLowerCase() === value.trim().toLowerCase()
      ),
    [options, value]
  );

  const listId = `${id}-listbox`;
  const showList = open && (filtered.length > 0 || Boolean(value.trim()));

  const updateRect = useCallback(() => {
    const element = inputRef.current;
    if (!element) return;
    const box = element.getBoundingClientRect();
    const width = Math.max(box.width, 240);
    const left = Math.min(box.left, Math.max(8, window.innerWidth - width - 8));
    setRect({ top: box.bottom + 6, left, width });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateRect();
    const onViewportChange = () => updateRect();
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && (inputRef.current?.contains(target) || menuRef.current?.contains(target))) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, updateRect]);

  const pick = (option: ComboOption) => {
    onPick(option.id, option.label);
    setOpen(false);
  };

  const activeOption = filtered[activeIndex];

  return (
    <div className="relative">
      <label htmlFor={id} className="font-label text-label-sm">
        {label}
      </label>
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && activeOption ? `${id}-option-${activeIndex}` : undefined}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onFocus={() => {
          updateRect();
          setOpen(true);
          setActiveIndex(0);
        }}
        onClick={() => {
          updateRect();
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActiveIndex((index) => Math.min(index + 1, Math.max(filtered.length - 1, 0)));
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActiveIndex((index) => Math.max(index - 1, 0));
          } else if (event.key === 'Enter' && showList && activeOption) {
            event.preventDefault();
            pick(activeOption);
          } else if (event.key === 'Escape') {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        className="w-full mt-1 p-2 rounded-md bg-transparent border border-border-subtle focus:border-[color:var(--accent)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)]/30"
      />

      {portalReady && showList && rect && createPortal(
        <div
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-label={label}
          style={{ position: 'fixed', top: rect.top, left: rect.left, width: rect.width, zIndex: 200 }}
          className="menu-surface rounded-md p-1 shadow-xl max-h-56 overflow-y-auto flex flex-col gap-0.5"
        >
          {filtered.map((option, index) => (
            <button
              key={option.id}
              id={`${id}-option-${index}`}
              type="button"
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => pick(option)}
              className={`w-full text-left px-3 py-2 rounded-sm font-label text-[11px] leading-tight transition-colors ${
                index === activeIndex ? 'btn-accent' : 'text-text-main hover:bg-[color:var(--bg-card-subtle)]'
              }`}
            >
              <span className="block truncate">{option.label}</span>
              {option.hint && (
                <span className="block text-[10px] opacity-70 truncate">{option.hint}</span>
              )}
            </button>
          ))}
          {value.trim() && !exactMatch && emptyHint && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setOpen(false)}
              className="w-full text-left px-3 py-2 rounded-sm font-label text-[11px] leading-tight text-muted hover:bg-[color:var(--bg-card-subtle)] border-t border-[color:var(--border-subtle)] mt-0.5"
            >
              <span className="text-accent">{emptyHint}:</span> “{value.trim()}”
            </button>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}
