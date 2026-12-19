'use client';

import { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Pause,
  Square,
  X,
  Check,
  Volume1,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  ChevronDown,
  Gauge,
  RotateCcw,
  Settings2,
  Lock,
} from 'lucide-react';
import { notifyPaywall } from '@/lib/paywall';
import { useAnonymousStore } from '@/lib/anonymous-store';
import { useTaskTimers, taskTimerElapsed, useNow, type TaskTimer } from '@/lib/task-timers';
import { useAnchoredDropdown, revealInputOnMobile, type AnchoredDropdownStyle } from '@/lib/use-anchored-dropdown';
import { HybridCombobox } from '@/components/ui/HybridCombobox';
import { useI18n } from '@/components/providers/i18n-provider';
import { useThemeProvider } from '@/components/providers/theme-provider';
import {
  getSoundVolume,
  playBreakCueSound,
  playChimeSound,
  setSoundVolume,
  unlockAudio,
} from '@/lib/feedback';
import { startAmbientAudio, stopAmbientAudio } from '@/lib/ambient-audio';
import {
  DEFAULT_POMODORO_SETTINGS,
  getPomodoroSettings,
  normalizePomodoroSettings,
  savePomodoroSettings,
  type PomodoroSettings,
} from '@/lib/pomodoro-settings';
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
  locked?: boolean;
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
    note?: string;
  }) => Promise<void> | void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  /** Fecha uma contagem de tarefa (o pai grava a sessão) */
  onTaskTimerStop?: (taskId: string, startedAt: string, durationSeconds: number, serverSessionId?: string, note?: string) => void;
  /** Inicia a contagem de uma tarefa (o pai garante que só há uma a correr) */
  onStartTaskTimer?: (taskId: string) => void;
  /** Descarta uma contagem de tarefa sem gravar tempo */
  onTaskTimerDiscard?: (taskId: string, serverSessionId?: string) => void;
}

const MAIN_TIMER_STORAGE_KEY = 'ft_main_timer_v1';

interface MainTimerSnapshot {
  mode: 'pomodoro' | 'stopwatch';
  isRunning: boolean;
  /** Segundos (decorridos no cronómetro / restantes no pomodoro) quando pausado */
  seconds: number;
  /** Âncora de tempo absoluta para contar mesmo com a app fechada/throttled */
  anchor: { baseSeconds: number; startedAtMs: number } | null;
  hasActiveSession: boolean;
  startedAt: string | null;
  note: string;
  /** Fase do pomodoro (foco ou descanso) */
  phase?: 'focus' | 'break';
  /** Tarefa associada à contagem principal (ex.: Pomodoro iniciado pelo assistente) */
  selectedTaskId?: string | null;
}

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
  onTaskTimerDiscard,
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
  const [phase, setPhase] = useState<'focus' | 'break'>('focus');
  const [pomodoroSettings, setPomodoroSettings] = useState<PomodoroSettings>(
    DEFAULT_POMODORO_SETTINGS
  );
  const [showPomodoroSettings, setShowPomodoroSettings] = useState(false);
  const [focusInput, setFocusInput] = useState(String(DEFAULT_POMODORO_SETTINGS.focusMinutes));
  const [breakInput, setBreakInput] = useState(String(DEFAULT_POMODORO_SETTINGS.breakMinutes));
  const completedPomodoroRef = useRef(false);
  const focusSeconds = pomodoroSettings.focusMinutes * 60;
  const breakSeconds = pomodoroSettings.breakMinutes * 60;
  const phaseSeconds = phase === 'break' ? breakSeconds : focusSeconds;
  const onBreak = mode === 'pomodoro' && phase === 'break';
  const [watchface, setWatchface] = useState<WatchfaceId>(() => {
    if (typeof window === 'undefined') return 'digital';
    const saved = window.localStorage.getItem('tempo_studio_watchface');
    return WATCHFACES.some((face) => face.id === saved) ? (saved as WatchfaceId) : 'digital';
  });
  const [openMenu, setOpenMenu] = useState<'face' | 'project' | 'task' | null>(null);
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(0.6);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [hasActiveSession, setHasActiveSession] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [anchor, setAnchor] = useState<{ baseSeconds: number; startedAtMs: number } | null>(null);
  const [sessionNote, setSessionNote] = useState('');
  const [noteOptions, setNoteOptions] = useState<string[]>([]);
  const mainSnapshotRef = useRef<MainTimerSnapshot | null>(null);
  const savedSelectedTaskRef = useRef<string | null>(null);
  const breakCuesPlayedRef = useRef<Set<number>>(new Set());
  const lastBreakRemainingRef = useRef<number | null>(null);
  const mainSavedKeyRef = useRef<string | null>(null);
  const faceBtnRef = useRef<HTMLButtonElement | null>(null);
  const projectBtnRef = useRef<HTMLButtonElement | null>(null);
  const taskBtnRef = useRef<HTMLButtonElement | null>(null);
  const volumeBtnRef = useRef<HTMLButtonElement | null>(null);
  const faceMenuRef = useRef<HTMLDivElement | null>(null);
  const projectMenuRef = useRef<HTMLDivElement | null>(null);
  const taskMenuRef = useRef<HTMLDivElement | null>(null);
  const volumeMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mounted) return;
    setVolume(getSoundVolume());
  }, [mounted]);

  useEffect(() => {
    return () => setTimerRunning(false);
  }, [setTimerRunning]);

  const faceMenuStyle = useAnchoredDropdown({
    open: openMenu === 'face',
    anchorRef: faceBtnRef,
    menuRef: faceMenuRef,
    minWidth: 150,
    maxHeight: 240,
    zIndex: 180,
  });
  const projectMenuStyle = useAnchoredDropdown({
    open: openMenu === 'project',
    anchorRef: projectBtnRef,
    menuRef: projectMenuRef,
    minWidth: 190,
    maxHeight: 260,
    zIndex: 180,
  });
  const taskMenuStyle = useAnchoredDropdown({
    open: openMenu === 'task',
    anchorRef: taskBtnRef,
    menuRef: taskMenuRef,
    minWidth: 210,
    maxHeight: 300,
    zIndex: 180,
  });
  const volumeMenuStyle = useAnchoredDropdown({
    open: volumeOpen,
    anchorRef: volumeBtnRef,
    menuRef: volumeMenuRef,
    minWidth: 64,
    maxHeight: 200,
    zIndex: 190,
    align: 'end',
  });

  useEffect(() => {
    if (!volumeOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (volumeMenuRef.current?.contains(target) || volumeBtnRef.current?.contains(target)) {
        return;
      }
      setVolumeOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVolumeOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [volumeOpen]);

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
  const showingTaskTimer = Boolean(selectedTaskTimer) && !hasActiveSession && !onBreak;
  const displayIsRunning = onBreak
    ? isRunning
    : showingTaskTimer
      ? Boolean(selectedTaskTimer?.isRunning)
      : isRunning;
  const displaySeconds = showingTaskTimer
    ? selectedTaskTimer
      ? taskTimerElapsed(selectedTaskTimer, now)
      : seconds
    : seconds;
  const sessionActive = hasActiveSession || Boolean(selectedTaskTimer) || onBreak;

  // Ação do assistente: iniciar Pomodoro com tempos definidos (após confirmação
  // do utilizador na conversa). Não interrompe uma contagem já em curso.
  useEffect(() => {
    const handleAssistantPomodoro = (event: Event) => {
      const detail = (event as CustomEvent<{
        focusMinutes?: number;
        breakMinutes?: number;
        taskId?: string;
        taskName?: string;
      }>).detail ?? {};
      if (isRunning || hasActiveSession || showingTaskTimer || anyTaskTimerRunning || onBreak) {
        window.dispatchEvent(
          new CustomEvent('ft_assistant_pomodoro_result', {
            detail: { ok: false, reason: 'ACTIVE' },
          })
        );
        return;
      }
      const pickedTask = detail.taskId
        ? tasks.find((task) => task.id === detail.taskId) ?? null
        : null;
      if (detail.taskId && (!pickedTask || pickedTask.locked)) {
        window.dispatchEvent(
          new CustomEvent('ft_assistant_pomodoro_result', {
            detail: { ok: false, reason: 'TASK_UNAVAILABLE' },
          })
        );
        return;
      }
      const next = normalizePomodoroSettings({
        focusMinutes: Number.isFinite(Number(detail.focusMinutes))
          ? Number(detail.focusMinutes)
          : DEFAULT_POMODORO_SETTINGS.focusMinutes,
        breakMinutes: Number.isFinite(Number(detail.breakMinutes))
          ? Number(detail.breakMinutes)
          : DEFAULT_POMODORO_SETTINGS.breakMinutes,
      });
      unlockAudio();
      savePomodoroSettings(next);
      setPomodoroSettings(next);
      setFocusInput(String(next.focusMinutes));
      setBreakInput(String(next.breakMinutes));
      setMode('pomodoro');
      setPhase('focus');
      if (pickedTask) {
        setSelectedTaskId(pickedTask.id);
        onTaskSelect?.(pickedTask.id);
        if (pickedTask.projectName) setProjectFilter(pickedTask.projectName);
      } else {
        setSelectedTaskId(null);
        onTaskSelect?.(null);
      }
      const baseSeconds = next.focusMinutes * 60;
      const nowMs = Date.now();
      setSeconds(baseSeconds);
      startedAtRef.current = new Date(nowMs).toISOString();
      setAnchor({ baseSeconds, startedAtMs: nowMs });
      setHasActiveSession(true);
      completedPomodoroRef.current = false;
      setShowTaskModal(false);
      setShowPomodoroSettings(false);
      setOpenMenu(null);
      setIsRunning(true);
      window.dispatchEvent(
        new CustomEvent('ft_assistant_pomodoro_result', {
          detail: {
            ok: true,
            focusMinutes: next.focusMinutes,
            breakMinutes: next.breakMinutes,
            taskId: pickedTask?.id ?? null,
            taskName: pickedTask?.name ?? null,
          },
        })
      );
    };
    window.addEventListener('ft_assistant_pomodoro_start', handleAssistantPomodoro);
    return () => window.removeEventListener('ft_assistant_pomodoro_start', handleAssistantPomodoro);
  }, [isRunning, hasActiveSession, showingTaskTimer, anyTaskTimerRunning, onBreak, tasks, onTaskSelect]);

  useEffect(() => {
    setMounted(true);
    const storedSettings = getPomodoroSettings();
    setPomodoroSettings(storedSettings);
    setFocusInput(String(storedSettings.focusMinutes));
    setBreakInput(String(storedSettings.breakMinutes));
    const storedFocusSeconds = storedSettings.focusMinutes * 60;
    const storedBreakSeconds = storedSettings.breakMinutes * 60;
    // Restaurar contagem principal (cronómetro/pomodoro) guardada antes de
    // fechar a app. A âncora permite continuar o tempo decorrido com a app fechada.
    try {
      const raw = window.localStorage.getItem(MAIN_TIMER_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<MainTimerSnapshot>;
      const savedMode: 'pomodoro' | 'stopwatch' =
        saved.mode === 'pomodoro' ? 'pomodoro' : 'stopwatch';
      const savedPhase: 'focus' | 'break' =
        savedMode === 'pomodoro' && saved.phase === 'break' ? 'break' : 'focus';
      setMode(savedMode);
      setPhase(savedPhase);
      setSessionNote(typeof saved.note === 'string' ? saved.note : '');
      setHasActiveSession(Boolean(saved.hasActiveSession));
      if (
        typeof saved.selectedTaskId === 'string' &&
        (propTasks ?? []).some((task) => task.id === saved.selectedTaskId)
      ) {
        setSelectedTaskId(saved.selectedTaskId);
        onTaskSelect?.(saved.selectedTaskId);
      } else if (typeof saved.selectedTaskId === 'string') {
        // As tarefas podem ainda não ter carregado; aplicar quando a lista chegar.
        savedSelectedTaskRef.current = saved.selectedTaskId;
      }
      const savedAnchor =
        saved.anchor &&
        typeof saved.anchor.baseSeconds === 'number' &&
        typeof saved.anchor.startedAtMs === 'number'
          ? saved.anchor
          : null;
      if (saved.isRunning && savedAnchor) {
        const elapsed = Math.max(0, Math.floor((Date.now() - savedAnchor.startedAtMs) / 1000));
        const current =
          savedMode === 'pomodoro'
            ? Math.max(0, savedAnchor.baseSeconds - elapsed)
            : savedAnchor.baseSeconds + elapsed;
        setSeconds(current);
        setAnchor(savedAnchor);
        setIsRunning(true);
        startedAtRef.current =
          saved.startedAt ?? new Date(savedAnchor.startedAtMs).toISOString();
      } else {
        const idleSeconds =
          savedMode === 'pomodoro'
            ? savedPhase === 'break'
              ? storedBreakSeconds
              : storedFocusSeconds
            : 0;
        const savedSeconds =
          typeof saved.seconds === 'number' && Number.isFinite(saved.seconds)
            ? saved.seconds
            : idleSeconds;
        const preserveSeconds =
          saved.hasActiveSession || (savedMode === 'pomodoro' && savedPhase === 'break');
        setSeconds(preserveSeconds ? savedSeconds : idleSeconds);
        setAnchor(null);
        setIsRunning(false);
        startedAtRef.current = saved.startedAt ?? null;
      }
    } catch {
      // snapshot inválido — ignora
    }
  }, []);

  useEffect(() => {
    const pendingTaskId = savedSelectedTaskRef.current;
    if (!pendingTaskId) return;
    const found = (propTasks ?? []).find((task) => task.id === pendingTaskId);
    if (!found) return;
    savedSelectedTaskRef.current = null;
    setSelectedTaskId(found.id);
    onTaskSelect?.(found.id);
    if (found.projectName) setProjectFilter(found.projectName);
  }, [propTasks, onTaskSelect]);

  // Persistir a contagem principal (sem escrever a cada segundo enquanto corre).
  useEffect(() => {
    if (!mounted) return;
    const snapshot: MainTimerSnapshot = {
      mode,
      isRunning,
      seconds,
      anchor,
      hasActiveSession,
      startedAt: startedAtRef.current,
      note: sessionNote,
      phase,
      selectedTaskId,
    };
    mainSnapshotRef.current = snapshot;
    const keyVal = JSON.stringify(
      isRunning && anchor ? { ...snapshot, seconds: anchor.baseSeconds } : snapshot
    );
    if (mainSavedKeyRef.current === keyVal) return;
    mainSavedKeyRef.current = keyVal;
    try {
      window.localStorage.setItem(MAIN_TIMER_STORAGE_KEY, keyVal);
    } catch {
      // localStorage indisponível
    }
  }, [mounted, mode, isRunning, seconds, anchor, hasActiveSession, selectedTaskId, sessionNote, phase]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saveNow = () => {
      const snapshot = mainSnapshotRef.current;
      if (!snapshot) return;
      try {
        const keyVal = JSON.stringify(
          snapshot.isRunning && snapshot.anchor
            ? { ...snapshot, seconds: snapshot.anchor.baseSeconds }
            : snapshot
        );
        window.localStorage.setItem(MAIN_TIMER_STORAGE_KEY, keyVal);
      } catch {
        // ignore
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Sugestões de notas para a tarefa selecionada (de toda a equipa).
  useEffect(() => {
    if (!selectedTaskId) {
      setNoteOptions([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/timer-sessions/notes?taskId=${encodeURIComponent(selectedTaskId)}`, {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.notes)) {
          setNoteOptions(data.notes.filter((n: unknown): n is string => typeof n === 'string'));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedTaskId]);

  useEffect(() => {
    setTimerRunning(isRunning || anyTaskTimerRunning);
  }, [isRunning, anyTaskTimerRunning, setTimerRunning]);

  // Ambiente sonoro generativo: só durante o foco/tarefa, nunca durante a pausa.
  const ambientShouldPlay =
    (isRunning || anyTaskTimerRunning) && !onBreak && !isMuted && volume > 0;
  useEffect(() => {
    if (ambientShouldPlay) {
      unlockAudio();
      startAmbientAudio();
    } else {
      stopAmbientAudio();
    }
  }, [ambientShouldPlay]);
  useEffect(() => {
    return () => stopAmbientAudio();
  }, []);

  const playBreakCue = useCallback(() => {
    if (isMuted || volume <= 0 || typeof window === 'undefined') return;
    playBreakCueSound();
  }, [isMuted, volume]);

  const resetBreakCues = useCallback(() => {
    breakCuesPlayedRef.current = new Set();
    lastBreakRemainingRef.current = null;
  }, []);

  // Pequenos sinais sonoros a 30, 20, 10, 5, 4, 3, 2 e 1 s do fim da pausa.
  useEffect(() => {
    if (!isRunning || !onBreak) {
      lastBreakRemainingRef.current = null;
      return;
    }
    const remaining = seconds;
    const previous = lastBreakRemainingRef.current;
    const cues = [30, 20, 10, 5, 4, 3, 2, 1];
    if (previous !== null && remaining > 0 && remaining < previous) {
      const cue = cues.find(
        (value) =>
          !breakCuesPlayedRef.current.has(value) &&
          previous > value &&
          remaining <= value &&
          remaining >= value - 2
      );
      if (cue !== undefined) {
        breakCuesPlayedRef.current.add(cue);
        playBreakCue();
      }
    }
    lastBreakRemainingRef.current = remaining;
  }, [seconds, isRunning, onBreak, playBreakCue]);


  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-menu-root], [data-timer-menu]')) {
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
    if (isMuted || volume <= 0 || typeof window === 'undefined') return;
    playChimeSound();
  }, [isMuted, volume]);

  const handleVolumeChange = useCallback((nextRaw: number) => {
    const next = Math.max(0, Math.min(1, nextRaw));
    setVolume(next);
    setSoundVolume(next);
    setIsMuted(next <= 0);
  }, []);

  const openVolumePanel = useCallback(() => {
    if (volumeOpen) {
      setVolumeOpen(false);
      return;
    }
    unlockAudio();
    setVolumeOpen(true);
    if (isMuted || volume <= 0) {
      const next = volume > 0 ? volume : 0.6;
      if (next !== volume) {
        setVolume(next);
        setSoundVolume(next);
      }
      setIsMuted(false);
    }
  }, [isMuted, volume, volumeOpen]);

  const toggleMute = useCallback(() => {
    if (isMuted || volume <= 0) {
      unlockAudio();
      const next = volume > 0 ? volume : 0.6;
      if (next !== volume) {
        setVolume(next);
        setSoundVolume(next);
      }
      setIsMuted(false);
    } else {
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  useEffect(() => {
    if (activeTaskId !== undefined) {
      setSelectedTaskId(activeTaskId);
    }
  }, [activeTaskId]);

  const startBreakPhase = useCallback(() => {
    const nowMs = Date.now();
    resetBreakCues();
    setPhase('break');
    setSeconds(breakSeconds);
    setAnchor({ baseSeconds: breakSeconds, startedAtMs: nowMs });
    setHasActiveSession(false);
    setShowTaskModal(false);
    startedAtRef.current = null;
    completedPomodoroRef.current = false;
    setIsRunning(true);
  }, [breakSeconds, resetBreakCues]);

  const finishSession = useCallback(
    async (
      status: 'completed' | 'discarded',
      elapsedSeconds: number,
      taskIdOverride?: string | null,
      options?: { startBreak?: boolean; silent?: boolean }
    ) => {
      const startedAt = startedAtRef.current || new Date().toISOString();
      const completedAt = new Date().toISOString();
      const targetTaskId = taskIdOverride !== undefined ? taskIdOverride : selectedTaskId;

      setIsRunning(false);
      setAnchor(null);
      setHasActiveSession(false);
      startedAtRef.current = null;
      if (mode === 'pomodoro') {
        if (status === 'completed' && options?.startBreak) {
          startBreakPhase();
        } else {
          setPhase('focus');
          setSeconds(focusSeconds);
        }
      } else {
        setPhase('focus');
        setSeconds(0);
      }
      const note = sessionNote.trim() || undefined;
      setSessionNote('');
      if (status === 'completed' && !options?.silent) {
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
        note,
      });
    },
    [mode, onSessionComplete, playChime, selectedTaskId, sessionNote, focusSeconds, startBreakPhase]
  );

  const handleBreakComplete = useCallback(() => {
    resetBreakCues();
    setIsRunning(false);
    setAnchor(null);
    setPhase('focus');
    setSeconds(focusSeconds);
    setHasActiveSession(false);
    startedAtRef.current = null;
    playChime();
  }, [focusSeconds, playChime, resetBreakCues]);

  const handleFocusComplete = useCallback(() => {
    if (selectedTaskId) {
      void finishSession('completed', focusSeconds, selectedTaskId, { startBreak: true });
      return;
    }
    setIsRunning(false);
    setAnchor(null);
    setSeconds(0);
    completedPomodoroRef.current = true;
    setShowTaskModal(true);
    playChime();
  }, [finishSession, focusSeconds, playChime, selectedTaskId]);

  // Timer tick — conta com âncora de tempo absoluta (não perde tempo com a
  // app em segundo plano/ecrã bloqueado; continua ao voltar).
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      if (anchor) {
        const elapsed = Math.max(0, Math.floor((Date.now() - anchor.startedAtMs) / 1000));
        if (mode === 'pomodoro') {
          const remaining = Math.max(0, anchor.baseSeconds - elapsed);
          setSeconds(remaining);
          if (remaining <= 0) {
            setIsRunning(false);
            setAnchor(null);
            if (phase === 'break') {
              handleBreakComplete();
            } else {
              handleFocusComplete();
            }
          }
        } else {
          setSeconds(anchor.baseSeconds + elapsed);
        }
        return;
      }
      setSeconds((prev) => {
        if (mode === 'pomodoro') {
          if (prev <= 1) {
            if (phase === 'break') {
              handleBreakComplete();
            } else {
              handleFocusComplete();
            }
            return 0;
          }
          return prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning, mode, phase, anchor, handleFocusComplete, handleBreakComplete]);

  const handleModeChange = (nextMode: 'pomodoro' | 'stopwatch') => {
    if (isRunning || hasActiveSession || onBreak) return;
    setMode(nextMode);
    setPhase('focus');
    setAnchor(null);
    setSeconds(nextMode === 'pomodoro' ? focusSeconds : 0);
    completedPomodoroRef.current = false;
  };

  const startNewTimer = () => {
    unlockAudio();
    const baseSeconds = mode === 'pomodoro' ? focusSeconds : 0;
    const nowMs = Date.now();
    setPhase('focus');
    setSeconds(baseSeconds);
    startedAtRef.current = new Date(nowMs).toISOString();
    setAnchor({ baseSeconds, startedAtMs: nowMs });
    setHasActiveSession(true);
    completedPomodoroRef.current = false;
    setIsRunning(true);
  };

  const currentDisplaySeconds = () => {
    if (!isRunning || !anchor) return seconds;
    const elapsed = Math.max(0, Math.floor((Date.now() - anchor.startedAtMs) / 1000));
    return mode === 'pomodoro'
      ? Math.max(0, anchor.baseSeconds - elapsed)
      : anchor.baseSeconds + elapsed;
  };

  const handlePause = () => {
    const current = currentDisplaySeconds();
    setSeconds(current);
    setAnchor(null);
    setIsRunning(false);
  };

  const handleResume = () => {
    unlockAudio();
    setAnchor({ baseSeconds: seconds, startedAtMs: Date.now() });
    setIsRunning(true);
  };

  const getElapsedSeconds = () => {
    const current = currentDisplaySeconds();
    if (mode !== 'pomodoro') return current;
    const total = anchor?.baseSeconds ?? phaseSeconds;
    return Math.max(0, total - current);
  };

  const handleStop = () => {
    // Descanso: terminar o descanso e voltar ao foco.
    if (onBreak) {
      resetBreakCues();
      setIsRunning(false);
      setAnchor(null);
      setPhase('focus');
      setSeconds(focusSeconds);
      setHasActiveSession(false);
      startedAtRef.current = null;
      return;
    }
    // Contagem de tarefa (iniciada na lista/seletor): pára e grava o tempo.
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
    completedPomodoroRef.current = false;
    if (onBreak) {
      resetBreakCues();
      setIsRunning(false);
      setAnchor(null);
      setPhase('focus');
      setSeconds(focusSeconds);
      setHasActiveSession(false);
      return;
    }
    if (showingTaskTimer && selectedTaskId) {
      if (onTaskTimerDiscard) {
        onTaskTimerDiscard(selectedTaskId, selectedTaskTimer?.serverSessionId);
      } else {
        useTaskTimers.getState().clear(selectedTaskId);
      }
      return;
    }
    if (!hasActiveSession) return;
    finishSession('discarded', getElapsedSeconds(), null);
  };

  const handleRestart = () => {
    setShowTaskModal(false);
    completedPomodoroRef.current = false;
    const nowMs = Date.now();
    if (onBreak) {
      resetBreakCues();
      setSeconds(breakSeconds);
      setAnchor({ baseSeconds: breakSeconds, startedAtMs: nowMs });
      setIsRunning(true);
      setHasActiveSession(false);
      return;
    }
    if (showingTaskTimer && selectedTaskId) {
      const serverSessionId = selectedTaskTimer?.serverSessionId;
      if (onTaskTimerDiscard) {
        onTaskTimerDiscard(selectedTaskId, serverSessionId);
      } else {
        useTaskTimers.getState().clear(selectedTaskId);
      }
      if (onStartTaskTimer) {
        onStartTaskTimer(selectedTaskId);
      } else {
        useTaskTimers.getState().start(selectedTaskId);
      }
      return;
    }
    if (!hasActiveSession) return;
    const baseSeconds = mode === 'pomodoro' ? focusSeconds : 0;
    setPhase('focus');
    setSeconds(baseSeconds);
    setAnchor({ baseSeconds, startedAtMs: nowMs });
    setHasActiveSession(true);
    startedAtRef.current = new Date(nowMs).toISOString();
    setIsRunning(true);
  };

  const handleCloseTaskModal = () => {
    setShowTaskModal(false);
    completedPomodoroRef.current = false;
    setNewTaskName('');
    setNewTaskProject('');
  };

  const openPomodoroSettings = () => {
    setFocusInput(String(pomodoroSettings.focusMinutes));
    setBreakInput(String(pomodoroSettings.breakMinutes));
    setShowPomodoroSettings(true);
  };

  const applyPomodoroSettings = () => {
    const next = savePomodoroSettings({
      focusMinutes: Number(focusInput),
      breakMinutes: Number(breakInput),
    });
    setPomodoroSettings(next);
    setFocusInput(String(next.focusMinutes));
    setBreakInput(String(next.breakMinutes));
    if (mode === 'pomodoro' && phase === 'focus' && !isRunning && !hasActiveSession) {
      setSeconds(next.focusMinutes * 60);
    }
    setShowPomodoroSettings(false);
  };

  useEffect(() => {
    if (!showPomodoroSettings) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowPomodoroSettings(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showPomodoroSettings]);

  useEffect(() => {
    if (!showTaskModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowTaskModal(false);
        completedPomodoroRef.current = false;
        setNewTaskName('');
        setNewTaskProject('');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showTaskModal]);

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
      elapsed,
      timer.serverSessionId,
      timer.note
    );
  };

  const handleAssignTask = async (taskId: string) => {
    const target = tasks.find((task) => task.id === taskId);
    if (target?.locked) {
      notifyPaywall();
      return;
    }
    const fromCompleted = completedPomodoroRef.current;
    completedPomodoroRef.current = false;
    setSelectedTaskId(taskId);
    setShowTaskModal(false);
    onTaskSelect?.(taskId);
    await finishSession(
      'completed',
      getElapsedSeconds(),
      taskId,
      fromCompleted ? { startBreak: true, silent: true } : undefined
    );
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
  const currentNote = showingTaskTimer ? selectedTaskTimer?.note ?? '' : sessionNote;
  const handleNoteChange = (value: string) => {
    if (showingTaskTimer && selectedTaskId) {
      useTaskTimers.getState().setNote(selectedTaskId, value);
    } else {
      setSessionNote(value);
    }
  };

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
    if (taskId) {
      const pickedCheck = tasks.find((t) => t.id === taskId);
      if (pickedCheck?.locked) {
        notifyPaywall();
        setOpenMenu(null);
        return;
      }
    }
    setSelectedTaskId(taskId);
    onTaskSelect?.(taskId);
    if (taskId) {
      const picked = tasks.find((t) => t.id === taskId);
      if (picked) setProjectFilter(picked.projectName);
    }
    setOpenMenu(null);
  };

  const soundButton = (
    <button
      type="button"
      ref={volumeBtnRef}
      onClick={openVolumePanel}
      aria-label={isMuted ? t('timer.soundOn') : t('timer.volumeAria')}
      title={isMuted ? t('timer.soundOn') : t('timer.volumeAria')}
      aria-haspopup="dialog"
      aria-expanded={volumeOpen}
      className={`p-1.5 rounded-full transition-colors ${
        !isMuted && volume > 0 ? 'btn-accent' : 'text-muted hover:opacity-85'
      }`}
    >
      {isMuted || volume <= 0 ? (
        <VolumeX className="w-3.5 h-3.5" />
      ) : volume < 0.5 ? (
        <Volume1 className="w-3.5 h-3.5" />
      ) : (
        <Volume2 className="w-3.5 h-3.5" />
      )}
    </button>
  );

  const volumePopover =
    volumeOpen && mounted && volumeMenuStyle && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={volumeMenuRef}
            role="dialog"
            aria-label={t('timer.volume')}
            style={volumeMenuStyle}
            className="menu-surface rounded-2xl px-2 py-2.5 shadow-lg flex flex-col items-center gap-2"
          >
            <div className="h-[92px] w-[28px] flex items-center justify-center">
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(volume * 100)}
                onPointerDown={() => unlockAudio()}
                onChange={(e) => handleVolumeChange(Number(e.target.value) / 100)}
                aria-label={t('timer.volumeAria')}
                aria-orientation="vertical"
                aria-valuetext={`${Math.round(volume * 100)}%`}
                className="volume-range"
                style={{ transform: 'rotate(-90deg)' }}
              />
            </div>
            <span className="font-label text-[10px] leading-none text-muted tabular-nums">
              {Math.round(volume * 100)}%
            </span>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted || volume <= 0 ? t('timer.soundOn') : t('timer.soundOff')}
              title={isMuted || volume <= 0 ? t('timer.soundOn') : t('timer.soundOff')}
              className={`p-1.5 rounded-full transition-colors ${
                !isMuted && volume > 0 ? 'text-accent' : 'text-muted hover:opacity-85'
              }`}
            >
              {isMuted || volume <= 0 ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>,
          document.fullscreenElement ?? document.body
        )
      : null;

  return (
    <div
      className={
        isFullscreen
          ? 'flex-1 flex flex-col justify-center gap-6'
          : 'space-y-4 sm:space-y-6'
      }
    >
      {isFullscreen && (
        <>
          <div className="absolute top-[calc(1rem+var(--safe-area-top))] right-4 md:top-[calc(1.5rem+var(--safe-area-top))] md:right-6 z-30 pill-track rounded-full p-0.5 inline-flex items-center gap-0.5 shadow-lg">
            {soundButton}
            <button
              type="button"
              onClick={() => onToggleFullscreen?.()}
              aria-label={t('timer.exitFullscreen')}
              title={t('timer.exitFullscreen')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity"
            >
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
              {t('timer.exit')}
            </button>
          </div>
          {volumePopover}
        </>
      )}
      {/* Top Row: Mode Tabs (left), Watchface Dropdown (center), Quick Utility Buttons (right)
          Em ecrã inteiro os controlos passam para o canto superior direito. */}
      {!isFullscreen && (
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <div className="pill-track rounded-full p-0.5 inline-flex items-center gap-0.5 justify-self-start" role="tablist" aria-label={t('timer.stopwatch')}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'stopwatch'}
            onClick={() => handleModeChange('stopwatch')}
            disabled={isRunning || hasActiveSession || onBreak}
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
            data-assistant-target="timer-pomodoro"
            disabled={isRunning || hasActiveSession || onBreak}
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
            ref={faceBtnRef}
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

          <TimerDropdown style={faceMenuStyle} menuRef={faceMenuRef} label="Selecionar mostrador">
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
          </TimerDropdown>
        </div>

        <div className="pill-track rounded-full p-0.5 inline-flex items-center gap-0.5 justify-self-end" role="group" aria-label="Opções rápidas">
          {soundButton}
          <button
            type="button"
            onClick={() => onToggleFullscreen?.()}
            aria-label={isFullscreen ? t('timer.exitFullscreen') : t('timer.fullscreen')}
            title={isFullscreen ? t('timer.exitFullscreen') : t('timer.fullscreen')}
            data-assistant-target="timer-fullscreen"
            aria-pressed={isFullscreen}
            className={`p-1.5 rounded-full transition-colors ${
              isFullscreen ? 'btn-accent' : 'text-muted hover:opacity-85'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>

        {volumePopover}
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
                totalSeconds={phaseSeconds}
                mode={mode}
              />
            )}
            {watchface === 'flip' && <FlipWatchface seconds={displaySeconds} />}
            {watchface === 'orbital' && (
              <OrbitalWatchface
                seconds={displaySeconds}
                totalSeconds={phaseSeconds}
                mode={mode}
              />
            )}
          </div>
        </div>

        {/* Tarefa ativa */}
        {(activeTask || (sessionActive && !tasks.length)) && (
          <div className="flex items-center justify-center gap-2 w-full min-w-0 max-w-lg">
            {onBreak ? (
              <div className="flex flex-col items-end min-w-0 max-w-[55%]">
                <h3 className="font-title text-title-lg truncate max-w-full">{t('timer.break')}</h3>
                {activeTask && (
                  <p className="font-body text-body-sm text-muted truncate max-w-full">{activeTask.name}</p>
                )}
              </div>
            ) : activeTask ? (
              <div className="flex flex-col items-end min-w-0 max-w-[55%]">
                <h3 className="font-title text-title-lg truncate max-w-full inline-flex items-center gap-1.5">
                  {activeTask.locked && <Lock className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />}
                  {activeTask.name}
                </h3>
                <p className="font-body text-body-sm text-muted truncate max-w-full">{activeTask.projectName}</p>
              </div>
            ) : null}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center justify-center flex-wrap gap-2 sm:gap-3">
          {displayIsRunning ? (
            <button
              type="button"
              aria-label={t('timer.pause')}
              onClick={() => {
                if (activeTask?.locked && selectedTaskId) {
                  notifyPaywall();
                  return;
                }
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
          ) : showingTaskTimer || hasActiveSession || onBreak ? (
            <button
              type="button"
              aria-label={t('timer.resume')}
              onClick={() => {
                if (activeTask?.locked && selectedTaskId) {
                  notifyPaywall();
                  return;
                }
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
              data-assistant-target="timer-start"
              onClick={() => {
                if (selectedTaskId) {
                  const picked = tasks.find((t) => t.id === selectedTaskId);
                  if (picked?.locked) {
                    notifyPaywall();
                    return;
                  }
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
            <>
              <button
                type="button"
                aria-label={onBreak ? t('timer.endBreak') : t('timer.stop')}
                title={onBreak ? t('timer.endBreak') : t('timer.stop')}
                onClick={handleStop}
                className="pill-track p-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
              >
                <Square className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label={t('timer.restart')}
                title={t('timer.restart')}
                onClick={handleRestart}
                className="pill-track p-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
              >
                <RotateCcw className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label={t('timer.discard')}
                title={t('timer.discard')}
                onClick={handleDiscard}
                className="pill-track p-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
              >
                <X className="w-5 h-5" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={t('timer.pomodoroSettings')}
            title={t('timer.pomodoroSettings')}
            data-assistant-target="timer-pomodoro-settings"
            onClick={openPomodoroSettings}
            className="pill-track p-3 rounded-full font-label text-label-lg transition-opacity hover:opacity-80"
          >
            <Settings2 className="w-5 h-5" />
          </button>
        </div>

        {/* Projeto + Tarefa (+ nota ao lado do dropdown da tarefa) */}
        {(tasks.length > 0 || (sessionActive && !onBreak)) && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {tasks.length > 0 && (
            <>
            {/* Projeto */}
            <div data-menu-root className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={openMenu === 'project'}
                aria-label="Filtrar tarefas por projeto"
                ref={projectBtnRef}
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

              <TimerDropdown style={projectMenuStyle} menuRef={projectMenuRef} label="Selecionar projeto">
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
              </TimerDropdown>
            </div>

            {/* Tarefa + nota ao lado do dropdown da tarefa */}
            <div className="flex items-center gap-2 min-w-0">
            <div data-menu-root className="relative">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={openMenu === 'task'}
                aria-label="Selecionar tarefa"
                ref={taskBtnRef}
                onClick={() => setOpenMenu((prev) => (prev === 'task' ? null : 'task'))}
                className="pill-track rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity max-w-[230px]"
              >
                <span className="text-muted">Tarefa</span>
                <span className="truncate inline-flex items-center gap-1">
                  {activeTask?.locked && <Lock className="w-3 h-3 text-accent shrink-0" aria-hidden="true" />}
                  {activeTask?.name ?? 'Nenhuma'}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-muted shrink-0 transition-transform duration-150 ${
                    openMenu === 'task' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              <TimerDropdown style={taskMenuStyle} menuRef={taskMenuRef} label="Selecionar tarefa">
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
                            <span className={`truncate inline-flex items-center gap-1 ${task.completed ? 'line-through opacity-70' : ''}`}>
                              {task.locked && <Lock className="w-3 h-3 text-accent shrink-0" aria-hidden="true" />}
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
              </TimerDropdown>
            </div>

            {sessionActive && !onBreak && (
              <div className="w-[112px] sm:w-[150px] max-w-[42vw] shrink-0">
                <HybridCombobox
                  id="timer-session-note"
                  value={currentNote}
                  onChangeText={handleNoteChange}
                  onSelect={(option) => handleNoteChange(option.label)}
                  options={noteOptions.map((noteValue) => ({ value: noteValue, label: noteValue }))}
                  placeholder={t('timer.note')}
                  emptyHint="Usar esta nota"
                  maxResults={8}
                  aria-label={t('timer.noteAria')}
                  className="w-full"
                  inputClassName="w-full min-w-0 pl-2 pr-6 py-0.5 rounded-full bg-transparent border border-[color:var(--border-subtle)] font-body text-[10.5px] leading-[1.15] text-text-main placeholder:text-muted outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
                />
              </div>
            )}
            </div>
            </>
            )}
          </div>
        )}
      </div>

      {/* Pomodoro Settings Modal */}
      {mounted &&
        showPomodoroSettings &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setShowPomodoroSettings(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('timer.pomodoroSettings')}
              className="surface-card rounded-lg p-5 w-full max-w-xs animate-fade-in"
            >
              <div className="flex items-center justify-between gap-3 mb-4">
                <h2 className="font-headline text-headline-md">{t('timer.pomodoroSettings')}</h2>
                <button
                  type="button"
                  onClick={() => setShowPomodoroSettings(false)}
                  aria-label={t('timer.close')}
                  title={t('timer.close')}
                  className="pill-track p-1.5 rounded-full inline-flex items-center justify-center hover:opacity-80 transition-opacity"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); applyPomodoroSettings(); }}>
                <label className="flex flex-col gap-1.5 font-label text-[11px] text-muted">
                  {t('timer.focusMinutes')}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={180}
                    step={1}
                    value={focusInput}
                    onChange={(e) => setFocusInput(e.target.value)}
                    className="w-full rounded-md px-3 py-2 bg-transparent border border-[color:var(--border-subtle)] font-body text-body-sm text-text-main outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
                  />
                </label>
                <label className="flex flex-col gap-1.5 font-label text-[11px] text-muted">
                  {t('timer.breakMinutes')}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={60}
                    step={1}
                    value={breakInput}
                    onChange={(e) => setBreakInput(e.target.value)}
                    className="w-full rounded-md px-3 py-2 bg-transparent border border-[color:var(--border-subtle)] font-body text-body-sm text-text-main outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
                  />
                </label>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowPomodoroSettings(false)}
                    className="flex-1 pill-track py-2 rounded-full font-label text-label-lg"
                  >
                    {t('timer.cancel')}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 btn-accent py-2 rounded-full font-label text-label-lg"
                  >
                    {t('timer.save')}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.fullscreenElement ?? document.body
        )}

      {/* Task Assignment Modal */}
      {showTaskModal && mounted && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="surface-card rounded-lg p-6 w-full max-w-md animate-fade-in">
            <div className="flex items-start justify-between gap-3 mb-4">
              <h2 className="font-headline text-headline-md">
                Associar tempo a uma tarefa
              </h2>
              <button
                type="button"
                onClick={handleCloseTaskModal}
                aria-label={t('timer.close')}
                title={t('timer.close')}
                className="pill-track p-1.5 rounded-full inline-flex items-center justify-center hover:opacity-80 transition-opacity shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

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
                  hint: task.projectName,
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
function TimerDropdown({
  style,
  menuRef,
  label,
  children,
}: {
  style: AnchoredDropdownStyle | null;
  menuRef: React.RefObject<HTMLDivElement | null>;
  label: string;
  children: React.ReactNode;
}) {
  if (!style || typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={menuRef as React.Ref<HTMLDivElement>}
      data-timer-menu
      role="listbox"
      aria-label={label}
      style={style}
      className="menu-surface rounded-md p-1 shadow-lg flex flex-col gap-0.5 overflow-y-auto"
    >
      {children}
    </div>,
    document.fullscreenElement ?? document.body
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const portalTarget = typeof document !== 'undefined'
    ? document.fullscreenElement ?? document.body
    : null;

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
  const floatingStyle = useAnchoredDropdown({
    open: showList,
    anchorRef: inputRef,
    menuRef,
    minWidth: 240,
    maxHeight: 224,
    zIndex: 200,
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (target && (inputRef.current?.contains(target) || menuRef.current?.contains(target))) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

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
          setOpen(true);
          setActiveIndex(0);
          revealInputOnMobile(inputRef.current);
        }}
        onClick={() => {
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

      {portalReady && portalTarget && showList && floatingStyle && createPortal(
        <div
          ref={menuRef}
          id={listId}
          role="listbox"
          aria-label={label}
          style={floatingStyle}
          className="menu-surface rounded-md p-0.5 shadow-xl overflow-y-auto flex flex-col"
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
              className={`w-full text-left px-2.5 py-1.5 rounded-sm font-body text-[13px] leading-tight truncate transition-colors ${
                index === activeIndex ? 'btn-accent' : 'text-text-main hover:bg-[color:var(--bg-card-subtle)]'
              }`}
            >
              {option.hint ? `${option.hint} | ${option.label}` : option.label}
            </button>
          ))}
          {value.trim() && !exactMatch && emptyHint && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setOpen(false)}
              className="w-full text-left px-2.5 py-1.5 rounded-sm font-body text-[13px] leading-tight text-muted hover:bg-[color:var(--bg-card-subtle)] border-t border-[color:var(--border-subtle)] truncate"
            >
              <span className="text-accent">{emptyHint}:</span> “{value.trim()}”
            </button>
          )}
        </div>,
        portalTarget ?? document.body
      )}
    </div>
  );
}
