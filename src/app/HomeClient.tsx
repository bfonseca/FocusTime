'use client';

import { useState, useEffect, useMemo, useCallback, useRef, Fragment, FormEvent } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { Check, Trash2, Play, Square, ChevronDown, Lock } from 'lucide-react';
import { notifyPaywall } from '@/lib/paywall';
import { useThemeProvider } from '@/components/providers/theme-provider';
import { TimerControls, TimerTaskItem } from '@/components/ui/TimerControls';
import { HybridCombobox } from '@/components/ui/HybridCombobox';
import { AdUnit } from '@/components/ads/AdUnit';
import { TaskEstimateBar } from '@/components/ui/ProgressEstimateBar';
import { useAdSlots, findSlot } from '@/lib/use-ad-slots';
import type { AdSlotConfig } from '@/lib/content-schema';
import { AppHeader } from '@/components/ui/AppHeader';
import { AppDock } from '@/components/ui/AppDock';
import { AuthMenu } from '@/components/ui/AuthMenu';
import { InstallPrompt } from '@/components/ui/InstallPrompt';
import { ElasticScroll } from '@/components/ui/ElasticScroll';
import { useTaskTimers, taskTimerElapsed, useNow } from '@/lib/task-timers';
import { useWakeLock } from '@/lib/use-wake-lock';
import { useIsPaidUser, useSessionUser } from '@/lib/use-session';
import { useI18n } from '@/components/providers/i18n-provider';
import { localizeHref } from '@/i18n/routing';
import { useSiteConfig } from '@/components/providers/site-config-provider';
import { useAnonymousStore, useAnonymousTasks } from '@/lib/anonymous-store';
import { useWorkspaceStore } from '@/lib/workspace';
import { useAnchoredDropdown } from '@/lib/use-anchored-dropdown';
import {
  enqueuePendingTimeRecord,
  loadPendingTimeRecords,
  removePendingTimeRecord,
} from '@/lib/offline-time-queue';
import { formatDuration } from '@/lib/utils';

export default function HomePage() {
  const { study, theme, motionEnabled, timerRunning, setMotionEnabled, setStudy, setTheme, studies, themes } = useThemeProvider();
  const sessionUser = useSessionUser();
  const isAuthenticated = Boolean(sessionUser);
  const anonTasks = useAnonymousTasks();
  const { addTask, updateTask, deleteTask, startTimer, updateTimer, discardTimer, setCurrentTimer } = useAnonymousStore();
  const workspaceTasks = useWorkspaceStore((state) => state.tasks);
  const loadWorkspace = useWorkspaceStore((state) => state.load);
  const workspaceError = useWorkspaceStore((state) => state.error);
  const overLimit = useWorkspaceStore((state) => state.overLimit);

  const [mounted, setMounted] = useState(false);
  const [dateLabel, setDateLabel] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  useWakeLock(isFullscreen && timerRunning);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskProject, setNewTaskProject] = useState('');
  const [planProjectFilter, setPlanProjectFilter] = useState<string | null>(null);
  const [planClientFilter, setPlanClientFilter] = useState<string | null>(null);
  const [openPlanFilter, setOpenPlanFilter] = useState<'project' | 'client' | null>(null);
  const { isPaid } = useIsPaidUser();
  const { t, locale } = useI18n();
  const siteConfig = useSiteConfig();
  const adSlots = useAdSlots();
  const bannerFallback: AdSlotConfig | null =
    siteConfig.ads.banner.enabled !== false && siteConfig.ads.banner.clientId && siteConfig.ads.banner.slotId
      ? {
          key: 'banner',
          label: 'Banner',
          clientId: siteConfig.ads.banner.clientId,
          slotId: siteConfig.ads.banner.slotId,
          format: 'auto',
          placement: 'main',
          ratio: '21:9',
        }
      : null;
  const sidebarFallback: AdSlotConfig | null =
    siteConfig.ads.sidebar.enabled !== false && siteConfig.ads.sidebar.clientId && siteConfig.ads.sidebar.slotId
      ? {
          key: 'sidebar',
          label: 'Sidebar',
          clientId: siteConfig.ads.sidebar.clientId,
          slotId: siteConfig.ads.sidebar.slotId,
          format: 'auto',
          placement: 'sidebar',
          ratio: '16:9',
        }
      : null;
  const mainSlot = findSlot(adSlots, 'main') ?? bannerFallback;
  const sidebarSlot = findSlot(adSlots, 'sidebar') ?? sidebarFallback;
  const feedSlot = findSlot(adSlots, 'feed');
  const blocks = siteConfig.blocks;
  const show = (id: string) => blocks[id] !== false;
  const [campaignDismissed, setCampaignDismissed] = useState(false);
  const campaign = campaignDismissed ? null : siteConfig.campaign;
  const taskTimers = useTaskTimers((state) => state.timers);
  const now = useNow();
  const [reopenPrompt, setReopenPrompt] = useState<{
    taskId: string;
    taskName: string;
    pendingSession?: {
      type: 'pomodoro' | 'stopwatch';
      status: 'completed' | 'discarded';
      taskId?: string;
      durationSeconds: number;
      pomodoroCycle: number;
      startedAt: string;
      completedAt?: string;
      sessionId?: string;
    };
  } | null>(null);
  const [reopenBusy, setReopenBusy] = useState(false);
  const [reopenError, setReopenError] = useState<string | null>(null);
  const [planMessage, setPlanMessage] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    setDateLabel(
      new Date().toLocaleDateString(locale === 'en' ? 'en-GB' : 'pt-PT', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      })
    );

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    const timerCard = document.getElementById('timer-card');
    if (!isFullscreen) {
      if (timerCard?.requestFullscreen) {
        try {
          await timerCard.requestFullscreen();
          return;
        } catch {
          // Fallback to viewport-fixed fullscreen mode if blocked (e.g. iframe policy)
        }
      }
      setIsFullscreen(true);
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        try {
          await document.exitFullscreen();
          return;
        } catch {
          // Fallback
        }
      }
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    if (!openPlanFilter) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest('[data-plan-filter], [data-plan-menu]')) setOpenPlanFilter(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenPlanFilter(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openPlanFilter]);

  const tasks: TimerTaskItem[] = useMemo(() => {
    if (!mounted) return [];
    const source = isAuthenticated ? workspaceTasks : anonTasks;
    return source.map((task) => ({
      ...task,
      clientName: task.clientName ?? undefined,
      estimatedSeconds: task.estimatedSeconds ?? undefined,
    }));
  }, [mounted, isAuthenticated, workspaceTasks, anonTasks]);

  useEffect(() => {
    if (!isAuthenticated) {
      useWorkspaceStore.getState().clear();
      return;
    }
    void loadWorkspace(sessionUser?.id ?? null);

    const onDataChanged = () => {
      void loadWorkspace(sessionUser?.id ?? null);
    };
    window.addEventListener('focustime:data-changed', onDataChanged);
    return () => window.removeEventListener('focustime:data-changed', onDataChanged);
  }, [isAuthenticated, sessionUser?.id, loadWorkspace]);

  // Depois de hidratar/retomar uma contagem, mostrar automaticamente a tarefa ativa.
  useEffect(() => {
    if (selectedTaskId) return;
    const entries = Object.values(taskTimers);
    if (entries.length === 0) return;
    const preferred = entries.find((timer) => timer.isRunning) ?? entries[0];
    const preferredTask = tasks.find((task) => task.id === preferred.taskId);
    if (preferredTask?.locked) return;
    setSelectedTaskId(preferred.taskId);
  }, [taskTimers, selectedTaskId, tasks]);

  useEffect(() => {
    if (!selectedTaskId) return;
    const selected = tasks.find((task) => task.id === selectedTaskId);
    if (selected?.locked) {
      setSelectedTaskId(null);
    }
  }, [tasks, selectedTaskId]);

  const planProjects = useMemo(
    () =>
      Array.from(new Set(tasks.map((t) => t.projectName).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b)
      ),
    [tasks]
  );

  const planClients = useMemo(
    () =>
      Array.from(
        new Set(tasks.map((t) => t.clientName).filter((c): c is string => Boolean(c)))
      ).sort((a, b) => a.localeCompare(b)),
    [tasks]
  );

  const planTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (!planProjectFilter || t.projectName === planProjectFilter) &&
          (!planClientFilter || (t.clientName ?? '') === planClientFilter)
      ),
    [tasks, planProjectFilter, planClientFilter]
  );

  const handleSessionComplete = useCallback(
    async (session: {
      type: 'pomodoro' | 'stopwatch';
      status: 'completed' | 'discarded';
      taskId?: string;
      durationSeconds: number;
      pomodoroCycle: number;
      startedAt: string;
      completedAt?: string;
      sessionId?: string;
      note?: string;
    }) => {
      // Utilizador com sessão: grava o troço na base de dados.
      if (isAuthenticated) {
        if (session.status === 'discarded' || !session.taskId) return;
        if (session.durationSeconds <= 0) return;
        const payload = {
          taskId: session.taskId,
          type: session.type,
          startedAt: session.startedAt,
          completedAt: session.completedAt,
          durationSeconds: session.durationSeconds,
          pomodoroCycle: session.pomodoroCycle,
          sessionId: session.sessionId,
          note: session.note,
        };
        const result = await useWorkspaceStore.getState().recordSession(payload);
        if (!result.ok && result.code === 'TASK_COMPLETED') {
          const taskName =
            useWorkspaceStore.getState().tasks.find((item) => item.id === session.taskId)?.name ??
            'Tarefa';
          setReopenError(null);
          setReopenPrompt({ taskId: session.taskId, taskName, pendingSession: session });
          return;
        }
        if (!result.ok && result.retryable) {
          enqueuePendingTimeRecord(payload, sessionUser?.id);
          useWorkspaceStore.getState().setError(null);
          setPlanMessage(
            'Sem ligação — o registo ficou guardado neste dispositivo e será sincronizado quando voltares a estar online.'
          );
          return;
        }
        if (!result.ok) {
          setPlanMessage(result.error ?? 'Não foi possível guardar o registo de tempo.');
          return;
        }
        setPlanMessage(null);
        return;
      }

      // Visitante: mantém tudo no dispositivo até decidir importar.
      const sessionId = startTimer({
        type: session.type,
        status: 'running',
        startedAt: session.startedAt,
        durationSeconds: session.durationSeconds,
        pomodoroCycle: session.pomodoroCycle,
        taskId: session.taskId,
        note: session.note,
      });

      if (session.status === 'completed') {
        updateTimer(sessionId, {
          status: 'completed',
          completedAt: session.completedAt || new Date().toISOString(),
          durationSeconds: session.durationSeconds,
          taskId: session.taskId,
        });
        if (session.taskId) {
          const existing = anonTasks.find((t) => t.id === session.taskId);
          if (existing) {
            updateTask(session.taskId, {
              accumulatedSeconds: existing.accumulatedSeconds + session.durationSeconds,
            });
          }
        }
        setCurrentTimer(undefined);
      } else {
        discardTimer(sessionId);
      }
    },
    [isAuthenticated, updateTask, updateTimer, discardTimer, setCurrentTimer, anonTasks, startTimer]
  );

  /** Só pode haver uma contagem a correr: fecha as restantes e grava o tempo. */
  const stopOtherTaskTimers = useCallback(
    (exceptTaskId?: string) => {
      const running = useTaskTimers.getState().timers;
      for (const [taskId, timer] of Object.entries(running)) {
        if (taskId === exceptTaskId) continue;
        const elapsed = taskTimerElapsed(timer, Date.now());
        useTaskTimers.getState().clear(taskId);
        if (elapsed > 0) {
          void handleSessionComplete({
            type: 'stopwatch',
            status: 'completed',
            taskId,
            durationSeconds: elapsed,
            pomodoroCycle: 0,
            // Início estimado a partir do tempo decorrido (inclui troços pausados)
            startedAt: new Date(Date.now() - elapsed * 1000).toISOString(),
            completedAt: new Date().toISOString(),
            sessionId: timer.serverSessionId,
            note: timer.note,
          });
        }
      }
    },
    [handleSessionComplete]
  );

  const creatingSessionRef = useRef<Set<string>>(new Set());

  const ensureServerSession = useCallback(
    async (taskId: string) => {
      if (!isAuthenticated || creatingSessionRef.current.has(taskId)) return;
      creatingSessionRef.current.add(taskId);
      try {
        const res = await fetch('/api/timer-sessions/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ taskId, type: 'STOPWATCH' }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.session?.id) {
          const sessionId = data.session.id as string;
          // Só liga se a contagem local ainda existe (pode ter sido parada entretanto).
          if (useTaskTimers.getState().timers[taskId]) {
            useTaskTimers.getState().attachServerSession(taskId, sessionId);
          }
          return;
        }
        if (res.status === 409 && data?.code === 'TASK_COMPLETED') {
          if (useTaskTimers.getState().timers[taskId]) {
            useTaskTimers.getState().clear(taskId);
            const taskName =
              useWorkspaceStore.getState().tasks.find((item) => item.id === taskId)?.name ??
              'Tarefa';
            setReopenError(null);
            setReopenPrompt({ taskId, taskName });
          }
        }
      } catch {
        // Sem rede: a contagem local continua; o registo será sincronizado depois.
      } finally {
        creatingSessionRef.current.delete(taskId);
      }
    },
    [isAuthenticated]
  );

  const startTaskTimer = useCallback(
    async (taskId: string, skipCompletedCheck = false) => {
      const task = tasks.find((item) => item.id === taskId);
      if (task?.locked) {
        notifyPaywall();
        return;
      }
      if (!skipCompletedCheck && task?.completed) {
        setReopenError(null);
        setReopenPrompt({ taskId, taskName: task.name });
        return;
      }

      // Arranca já localmente (persistido em localStorage) para que uma quebra
      // de rede ou fecho da app não impeça a contagem. A sessão de presença no
      // servidor é criada em segundo plano e ligada quando responder.
      stopOtherTaskTimers(taskId);
      useTaskTimers.getState().start(taskId);
      setSelectedTaskId(taskId);
      if (isAuthenticated) {
        void ensureServerSession(taskId);
      }
    },
    [isAuthenticated, tasks, stopOtherTaskTimers, ensureServerSession]
  );

  const confirmReopenTask = async () => {
    if (!reopenPrompt) return;
    const prompt = reopenPrompt;
    setReopenBusy(true);
    setReopenError(null);
    if (isAuthenticated) {
      const result = await useWorkspaceStore
        .getState()
        .updateTask(prompt.taskId, { completed: false });
      if (!result.ok) {
        setReopenError(result.error ?? 'Não foi possível reabrir a tarefa.');
        setReopenBusy(false);
        return;
      }
    } else {
      updateTask(prompt.taskId, { completed: false });
    }

    if (prompt.pendingSession) {
      const pending = prompt.pendingSession;
      if (isAuthenticated && pending.taskId) {
        const saved = await useWorkspaceStore.getState().recordSession({
          taskId: pending.taskId,
          type: pending.type,
          startedAt: pending.startedAt,
          completedAt: pending.completedAt,
          durationSeconds: pending.durationSeconds,
          pomodoroCycle: pending.pomodoroCycle,
          sessionId: pending.sessionId,
        });
        if (!saved.ok) {
          setReopenError(saved.error ?? 'Não foi possível guardar o registo.');
          setReopenBusy(false);
          return;
        }
      }
    }

    setReopenPrompt(null);
    setReopenBusy(false);
    if (!prompt.pendingSession) {
      await startTaskTimer(prompt.taskId, true);
    }
  };

  const stopTaskTimer = useCallback(
    (
      taskId: string,
      startedAt: string,
      durationSeconds: number,
      serverSessionId?: string,
      note?: string
    ) => {
      const timer = useTaskTimers.getState().timers[taskId];
      useTaskTimers.getState().clear(taskId);
      if (durationSeconds <= 0) return;
      void handleSessionComplete({
        type: 'stopwatch',
        status: 'completed',
        taskId,
        durationSeconds,
        pomodoroCycle: 0,
        startedAt,
        completedAt: new Date().toISOString(),
        sessionId: serverSessionId ?? timer?.serverSessionId,
        note: note ?? timer?.note,
      });
    },
    [handleSessionComplete]
  );

  /** Descarta uma contagem de tarefa sem gravar tempo (limpa local + sessão no servidor). */
  const discardTaskTimer = useCallback(
    (taskId: string, serverSessionId?: string) => {
      const timer = useTaskTimers.getState().timers[taskId];
      useTaskTimers.getState().clear(taskId);
      const id = serverSessionId ?? timer?.serverSessionId;
      if (id) {
        void fetch(`/api/timer-sessions/${id}`, {
          method: 'DELETE',
          credentials: 'include',
        }).catch(() => {});
      }
    },
    []
  );

  const handleRowTimer = (task: TimerTaskItem) => {
    if (task.locked) {
      notifyPaywall();
      return;
    }
    const timer = taskTimers[task.id];
    if (timer?.isRunning) {
      stopTaskTimer(
        task.id,
        timer.startedAt,
        taskTimerElapsed(timer, Date.now()),
        timer.serverSessionId
      );
      return;
    }
    // Se está pausada, retoma o mesmo troço em vez de iniciar outra contagem.
    if (timer) {
      useTaskTimers.getState().resume(task.id);
      setSelectedTaskId(task.id);
      return;
    }
    void startTaskTimer(task.id);
  };

  // Heartbeat das sessões em curso no servidor (20s) + sincronizar pausa/retoma,
  // tempo acumulado e nota. Também cria a sessão se a contagem arrancou offline.
  useEffect(() => {
    if (!isAuthenticated) return;
    if (Object.keys(taskTimers).length === 0) return;
    let cancelled = false;
    const sync = () => {
      if (cancelled) return;
      const current = Object.values(useTaskTimers.getState().timers);
      for (const timer of current) {
        if (!timer.serverSessionId) {
          void ensureServerSession(timer.taskId);
          continue;
        }
        const elapsed = taskTimerElapsed(timer, Date.now());
        void fetch(`/api/timer-sessions/${timer.serverSessionId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            status: timer.isRunning ? 'RUNNING' : 'PAUSED',
            elapsedSeconds: elapsed,
            note: timer.note?.trim() || null,
          }),
        })
          .then((res) => {
            if (res.status === 404 || res.status === 409) {
              useTaskTimers.getState().detachServerSession(timer.taskId);
              void ensureServerSession(timer.taskId);
            }
          })
          .catch(() => {});
      }
    };
    const timeout = window.setTimeout(sync, 450);
    const interval = window.setInterval(sync, 20_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    const onOnline = () => sync();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [taskTimers, isAuthenticated, ensureServerSession]);

  // Retomar contagem noutro dispositivo / se o armazenamento local foi limpo.
  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/timer-sessions/active', { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json();
        const sessions = Array.isArray(data?.sessions) ? data.sessions : [];
        for (const remote of sessions) {
          if (cancelled) return;
          if (!remote?.taskId || useTaskTimers.getState().timers[remote.taskId]) continue;
          const elapsed = Math.max(0, Math.floor(Number(remote.elapsedSeconds) || 0));
          if (remote.isRunning) {
            useTaskTimers.getState().restore(remote.taskId, {
              startedAt: new Date(Date.now() - elapsed * 1000).toISOString(),
              accumulatedSeconds: 0,
              isRunning: true,
              serverSessionId: remote.serverSessionId,
              note: remote.note ?? '',
            });
          } else {
            useTaskTimers.getState().restore(remote.taskId, {
              startedAt: new Date().toISOString(),
              accumulatedSeconds: elapsed,
              isRunning: false,
              serverSessionId: remote.serverSessionId,
              note: remote.note ?? '',
            });
          }
        }
      } catch {
        // offline ou sem sessão; a hidratação local já tratou do essencial
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, sessionUser?.id]);

  // Sincronizar registos guardados offline (localStorage) quando há rede.
  const flushingQueueRef = useRef(false);
  useEffect(() => {
    if (!isAuthenticated) return;
    const flush = async () => {
      if (flushingQueueRef.current || typeof navigator !== 'undefined' && !navigator.onLine) return;
      const pending = loadPendingTimeRecords();
      if (pending.length === 0) return;
      flushingQueueRef.current = true;
      let synced = 0;
      try {
        for (const item of pending) {
          if (item.userId && item.userId !== sessionUser?.id) continue;
          const result = await useWorkspaceStore.getState().recordSession(item.input);
          if (result.ok) {
            removePendingTimeRecord(item.key);
            synced += 1;
          } else if (!result.retryable) {
            removePendingTimeRecord(item.key);
          } else {
            break;
          }
        }
      } finally {
        flushingQueueRef.current = false;
      }
      if (synced > 0) {
        await useWorkspaceStore.getState().load(sessionUser?.id ?? null);
        useWorkspaceStore.getState().setError(null);
        setPlanMessage(
          `${synced} registo${synced === 1 ? '' : 's'} de tempo sincronizado${synced === 1 ? '' : 's'}.`
        );
      }
    };
    void flush();
    const onOnline = () => void flush();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void flush();
    };
    const interval = window.setInterval(() => void flush(), 30_000);
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [isAuthenticated, sessionUser?.id]);

  const handleCreateTask = async (name: string, projectName: string): Promise<string> => {
    if (isAuthenticated) {
      const created = await useWorkspaceStore.getState().createTask({
        name,
        projectName,
        estimatedSeconds: 25 * 60,
      });
      if (created?.locked) {
        notifyPaywall();
        return '';
      }
      return created?.id ?? '';
    }
    return addTask({
      name,
      projectName,
      clientName: undefined,
      estimatedSeconds: 25 * 60,
    });
  };

  const handleQuickAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const taskId = await handleCreateTask(
      newTaskTitle.trim(),
      newTaskProject.trim() || 'Pessoal'
    );
    if (taskId) {
      const created = isAuthenticated
        ? useWorkspaceStore.getState().tasks.find((task) => task.id === taskId)
        : undefined;
      if (created?.locked) {
        notifyPaywall();
      } else {
        setSelectedTaskId(taskId);
      }
    }
    setNewTaskTitle('');
    setNewTaskProject('');
    setShowAddForm(false);
  };

  const handleDeleteTask = async (taskId: string) => {
    const target = tasks.find((task) => task.id === taskId);
    if (target?.locked) {
      notifyPaywall();
      return;
    }
    if (selectedTaskId === taskId) {
      setSelectedTaskId(null);
    }
    useTaskTimers.getState().clear(taskId);
    if (isAuthenticated) {
      await useWorkspaceStore.getState().deleteTask(taskId);
      return;
    }
    deleteTask(taskId);
  };

  const handleToggleTaskCompleted = async (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    if (task.locked) {
      notifyPaywall();
      return;
    }
    const next = !task.completed;
    setPlanMessage(null);
    if (next && taskTimers[taskId]) {
      setPlanMessage(
        'Existem contagens em curso nesta tarefa. Para a concluir, pára primeiro a contagem.'
      );
      return;
    }
    if (isAuthenticated) {
      const result = await useWorkspaceStore.getState().updateTask(taskId, { completed: next });
      if (!result.ok) {
        setPlanMessage(result.error ?? null);
      }
      return;
    }
    updateTask(taskId, { completed: next });
  };

  return (
    <div id="app-shell" className="min-h-screen relative flex flex-col" data-study={study} data-theme={theme}>
      {/* Dynamic Ambient Background */}
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-blob ambient-blob-1" />
        <div className="ambient-blob ambient-blob-2" />
        <div className="ambient-blob ambient-blob-3" />
      </div>

      {/* App Shell Wrapper — corresponds to Stitch design */}
      <div className="relative z-10 max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 py-4 lg:py-6 pb-28 lg:pb-6 flex flex-col justify-between gap-4 lg:gap-6 w-full safe-top-mobile">

        {/* Top Navigation Bar */}
        {show('header') && <AppHeader />}

        {campaign && (
          <div className="surface-card rounded-lg px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              {campaign.title && (
                <p className="font-title text-title-sm truncate">{campaign.title}</p>
              )}
              <p className="font-body text-body-sm text-muted">{campaign.message}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {campaign.ctaHref && campaign.ctaLabel && (
                <a
                  href={campaign.ctaHref}
                  className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px]"
                >
                  {campaign.ctaLabel}
                </a>
              )}
              <button
                type="button"
                onClick={() => setCampaignDismissed(true)}
                aria-label={t('campaign.dismiss')}
                className="px-1 text-muted hover:opacity-80"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Page Header */}
        {show('hero') && (
        <section className="flex items-end justify-between gap-4 pt-1">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-accent">
              {t('hero.eyebrow')}
            </span>
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-balance">
              {t('hero.title')}
            </h1>
          </div>
          <span className="hidden md:block font-body text-body-md text-muted whitespace-nowrap min-h-[20px]">
            {mounted ? dateLabel : ''}
          </span>
        </section>
        )}

        {/* Main Workspace — 12 cols desktop, stacked below lg */}
        <main className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start flex-1">
          {/* Left 8 Columns: Focus Timer Card */}
          <section
            id="timer-card"
            className={
              isFullscreen
                ? 'fixed inset-0 z-50 focus-fullscreen flex flex-col overflow-hidden'
                : 'relative z-20 md:col-span-8 surface-card rounded-lg p-4 md:p-6 lg:p-8 flex flex-col justify-between min-h-[380px] lg:min-h-[520px] animate-fade-in'
            }
          >
            {/* Em fullscreen o fundo ambiente vive dentro do próprio cartão */}
            {isFullscreen && (
              <div className="ambient-bg focus-ambient" aria-hidden="true">
                <div className="ambient-blob ambient-blob-1" />
                <div className="ambient-blob ambient-blob-2" />
                <div className="ambient-blob ambient-blob-3" />
              </div>
            )}

            <div
              data-elastic={isFullscreen ? '' : undefined}
              className={
                isFullscreen
                  ? 'relative z-10 flex flex-1 flex-col justify-center gap-6 md:gap-8 p-5 md:p-10 overflow-y-auto overflow-x-hidden w-full max-w-[1100px] mx-auto'
                  : 'contents'
              }
            >
              {overLimit && (
                <div className="flex flex-col gap-2 rounded-lg pill-track p-3 mb-1">
                  <h2 className="font-headline text-headline-sm">{t('limit.title')}</h2>
                  <p className="font-body text-body-sm text-muted">
                    {t('limit.body', { tier: overLimit.tier })}
                  </p>
                  <ul className="font-label text-[11px] text-muted flex flex-wrap gap-x-3 gap-y-1">
                    {overLimit.exceeded.map((key) => (
                      <li key={key}>
                        {t(`limit.${key}`)}: {overLimit.counts[key]} / {overLimit.limits[key]}
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center gap-3">
                    <p className="font-label text-[11px] text-muted">{t('limit.deleteHint')}</p>
                    <Link
                      href={localizeHref('/pricing', locale)}
                      className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px]"
                    >
                      {t('limit.plans')}
                    </Link>
                  </div>
                </div>
              )}

              <TimerControls
                tasks={tasks}
                activeTaskId={selectedTaskId}
                onTaskSelect={setSelectedTaskId}
                onCreateTask={handleCreateTask}
                onSessionComplete={handleSessionComplete}
                isFullscreen={isFullscreen}
                onToggleFullscreen={handleToggleFullscreen}
                onTaskTimerStop={stopTaskTimer}
                onTaskTimerDiscard={discardTaskTimer}
                onStartTaskTimer={startTaskTimer}
              />

              {/* Card Bottom Row: Google AdSense Banner (escondido em ecrã inteiro) */}
              {!isFullscreen && !isPaid && show('ads') && (
                <AdUnit slot={mainSlot} ratio="21:9" />
              )}
            </div>
          </section>

          {/* Right 4 Columns: Daily Task Plan */}
          {show('plan') && (
          <aside
            id="plan-panel"
            className="md:col-span-4 surface-panel rounded-lg p-4 md:p-6 flex flex-col gap-4 animate-slide-up self-start w-full"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md">{t('plan.title')}</h2>
              <button
                type="button"
                className="font-label text-label-lg text-accent hover:opacity-80 whitespace-nowrap"
                onClick={() => setShowAddForm((prev) => !prev)}
              >
                {t('plan.addTask')}
              </button>
            </div>

            {/* Quick Add Task Form */}
            {showAddForm && (
              <form
                onSubmit={handleQuickAddSubmit}
                className="flex flex-col gap-2 p-3 rounded-md pill-track"
                id="new-task-form"
              >
                <input
                  id="new-task-input"
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder={t('plan.taskName')}
                  className="w-full bg-transparent border-0 p-0 text-body-md focus:ring-0"
                  autoFocus
                />
                <HybridCombobox
                  bare
                  value={newTaskProject}
                  selectedValue={null}
                  onChangeText={setNewTaskProject}
                  onSelect={(option) => setNewTaskProject(option.label)}
                  options={planProjects.map((project) => ({ value: project, label: project }))}
                  placeholder={t('plan.taskProject')}
                  emptyHint="Projeto novo"
                />
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    id="cancel-task-btn"
                    onClick={() => setShowAddForm(false)}
                    className="font-label text-label-sm text-muted px-2 py-1"
                  >
                    {t('plan.cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={!newTaskTitle.trim()}
                    className="btn-accent font-label text-label-sm px-3 py-1 rounded-full"
                  >
                    {t('plan.save')}
                  </button>
                </div>
              </form>
            )}

            {/* Filtros por projeto e cliente */}
            {tasks.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <PlanFilter
                  label={t('plan.project')}
                  value={planProjectFilter}
                  options={planProjects}
                  emptyLabel={t('plan.all')}
                  open={openPlanFilter === 'project'}
                  onToggle={() =>
                    setOpenPlanFilter((prev) => (prev === 'project' ? null : 'project'))
                  }
                  onSelect={(next) => {
                    setPlanProjectFilter(next);
                    setOpenPlanFilter(null);
                  }}
                />
                {planClients.length > 0 && (
                  <PlanFilter
                    label={t('plan.client')}
                    value={planClientFilter}
                    options={planClients}
                    emptyLabel={t('plan.all')}
                    open={openPlanFilter === 'client'}
                    onToggle={() =>
                      setOpenPlanFilter((prev) => (prev === 'client' ? null : 'client'))
                    }
                    onSelect={(next) => {
                      setPlanClientFilter(next);
                      setOpenPlanFilter(null);
                    }}
                  />
                )}
              </div>
            )}

            {/* Zona publicitária do plano (contas gratuitas) */}
            {!isPaid && show('ads') && (
              <AdUnit slot={sidebarSlot} ratio="16:9" />
            )}

            {/* Aviso de erro do plano/limites */}
            {workspaceError && (
              <p className="font-body text-body-sm text-accent py-1">{workspaceError}</p>
            )}
            {planMessage && (
              <p className="font-body text-body-sm text-accent py-1">{planMessage}</p>
            )}

            {/* Task Items */}
            <div id="task-list" className="grid grid-cols-1 gap-1.5">
              {planTasks.length === 0 ? (
                <p className="font-body text-body-sm text-muted py-6 text-center">
                  {tasks.length === 0 ? t('plan.empty') : t('plan.noMatch')}
                </p>
              ) : (
                planTasks.map((task, index) => {
                  const isSelected = selectedTaskId === task.id;
                  const taskTimer = taskTimers[task.id];
                  const isThisRunning = Boolean(taskTimer?.isRunning);
                  const subtitle = task.clientName
                    ? `${task.clientName} · ${task.projectName}`
                    : task.projectName;
                  const timeLabel = taskTimer
                    ? formatDuration(taskTimerElapsed(taskTimer, now))
                    : task.accumulatedSeconds > 0
                    ? formatDuration(task.accumulatedSeconds)
                    : task.estimatedSeconds
                    ? `${Math.floor(task.estimatedSeconds / 60)} min`
                    : '—';

                  return (
                    <Fragment key={task.id}>
                      {!isPaid && show('ads') && index > 0 && index % 3 === 0 && index <= 6 && feedSlot && (
                        <AdUnit slot={feedSlot} className="my-1" />
                      )}
                    <div
                      key={task.id}
                      role="button"
                      tabIndex={0}
                      data-task-item
                      data-title={task.name}
                      data-project={task.projectName}
                      data-client={task.clientName ?? ''}
                      aria-pressed={isSelected}
                      onClick={() => {
                        if (task.locked) {
                          notifyPaywall();
                          return;
                        }
                        setSelectedTaskId(isSelected ? null : task.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (task.locked) {
                            notifyPaywall();
                            return;
                          }
                          setSelectedTaskId(isSelected ? null : task.id);
                        }
                      }}
                      className={`task-card rounded-md pl-2 pr-2.5 py-2 flex items-center gap-2.5 cursor-pointer transition-opacity ${
                        isSelected || isThisRunning ? 'surface-card' : 'hover:opacity-85'
                      } ${task.locked ? 'opacity-70' : ''}`}
                    >
                      <button
                        type="button"
                        aria-label={`${isThisRunning ? t('plan.stopTimer') : t('plan.startTimer')} — ${task.name}`}
                        title={isThisRunning ? t('plan.stopTimer') : t('plan.startTimer')}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRowTimer(task);
                        }}
                        className={`w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center transition-colors ${
                          isThisRunning ? 'btn-accent' : 'pill-track hover:opacity-85'
                        }`}
                      >
                        {isThisRunning ? (
                          <Square className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          <Play className="w-3 h-3" aria-hidden="true" />
                        )}
                      </button>

                      <span className="font-label text-[11px] leading-none tabular-nums text-muted w-11 shrink-0">
                        {timeLabel}
                      </span>

                      <div className="min-w-0 flex-1">
                        <h3
                          className={`font-title text-title-sm leading-tight truncate ${
                            task.completed ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {task.locked && (
                            <Lock className="w-3 h-3 text-accent inline mr-1" aria-hidden="true" />
                          )}
                          {task.name}
                        </h3>
                        <p className="font-body text-[12px] leading-tight text-muted truncate">
                          {subtitle}
                        </p>
                        <TaskEstimateBar
                          task={task}
                          label={false}
                          compact
                          nativeTitle
                          className="mt-1"
                        />
                      </div>

                      <button
                        type="button"
                        aria-label={t('plan.complete')}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleTaskCompleted(task.id);
                        }}
                        className={`p-1 rounded-full shrink-0 transition-colors ${
                          task.completed ? 'btn-accent' : 'text-muted hover:opacity-80'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={t('plan.remove')}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTask(task.id);
                        }}
                        className="p-1 text-muted hover:opacity-80 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    </Fragment>
                  );
                })
              )}
            </div>
          </aside>
          )}
        </main>
      </div>

      {reopenPrompt && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reopen-task-title"
            className="surface-card rounded-lg p-5 w-full max-w-sm flex flex-col gap-3"
          >
            <h2 id="reopen-task-title" className="font-headline text-headline-md">
              Tarefa concluída
            </h2>
            <p className="font-body text-body-sm text-muted">
              A tarefa «{reopenPrompt.taskName}» está concluída. Queres reabri-la para
              adicionar um novo registo de tempo?
            </p>
            {reopenError && (
              <p className="font-body text-body-sm text-[color:var(--accent)]">{reopenError}</p>
            )}
            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                disabled={reopenBusy}
                onClick={() => {
                  setReopenPrompt(null);
                  setReopenError(null);
                }}
                className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={reopenBusy}
                onClick={() => void confirmReopenTask()}
                className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60"
              >
                {reopenBusy
                  ? 'A reabrir…'
                  : reopenPrompt.pendingSession
                    ? 'Reabrir e guardar'
                    : 'Reabrir tarefa'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ElasticScroll />

      {!isFullscreen && show('installPrompt') && <InstallPrompt />}

      {/* Mobile Bottom Navigation Dock */}
      {!isFullscreen && show('dock') && <AppDock />}
    </div>
  );
}

function PlanFilter({
  label,
  value,
  options,
  emptyLabel,
  open,
  onToggle,
  onSelect,
}: {
  label: string;
  value: string | null;
  options: string[];
  emptyLabel: string;
  open: boolean;
  onToggle: () => void;
  onSelect: (value: string | null) => void;
}) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const floatingStyle = useAnchoredDropdown({
    open,
    anchorRef: buttonRef,
    menuRef,
    minWidth: 180,
    maxHeight: 260,
    zIndex: 190,
  });
  const portalTarget =
    typeof document !== 'undefined' ? document.fullscreenElement ?? document.body : null;

  return (
    <div data-plan-filter className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Filtrar por ${label.toLowerCase()}`}
        onClick={onToggle}
        className="pill-track rounded-full px-3 py-1.5 inline-flex items-center gap-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity max-w-[190px]"
      >
        <span className="text-muted">{label}</span>
        <span className="truncate">{value ?? emptyLabel}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-muted transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && portalTarget && floatingStyle && createPortal(
        <div
          ref={menuRef}
          data-plan-menu
          role="listbox"
          aria-label={label}
          style={floatingStyle}
          className="menu-surface rounded-md p-1 z-30 shadow-lg flex flex-col gap-0.5 overflow-y-auto"
        >
          {[null, ...options].map((option) => {
            const isSelected = value === option;
            return (
              <button
                key={option ?? '__all'}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => onSelect(option)}
                className={`w-full text-left px-3 py-1.5 rounded-sm font-label text-[11px] leading-none font-medium flex items-center justify-between gap-2 transition-colors ${
                  isSelected ? 'btn-accent' : 'text-muted hover:opacity-85'
                }`}
              >
                <span className="truncate">{option ?? emptyLabel}</span>
                {isSelected && <Check className="w-3 h-3 shrink-0" />}
              </button>
            );
          })}
        </div>,
        portalTarget
      )}
    </div>
  );
}
