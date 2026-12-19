'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { stripLocalePrefix } from '@/i18n/routing';

export interface AssistantOption {
  label: string;
  value: string;
}

export interface AssistantUiAction {
  label: string;
  href?: string;
  target?: string;
}

interface ClientPomodoroAction {
  type: 'start_pomodoro';
  focusMinutes: number;
  breakMinutes: number;
  taskId?: string;
  taskName?: string;
}

export interface AssistantChatMessage {
  role: 'user' | 'assistant';
  content: string;
  options?: AssistantOption[];
  uiActions?: AssistantUiAction[];
}

export interface PendingAction {
  kind: 'project' | 'tasks' | 'workspace';
  token: string;
  summary: string;
  [key: string]: unknown;
}

export interface CreatedItem {
  kind: 'project' | 'tasks' | 'workspace';
  name?: string;
  projectName?: string;
  taskNames?: string[];
  clientName?: string;
  clientCreated?: boolean;
  projects?: Array<{ name: string; tasksCreated: number }>;
  totalTasks?: number;
}

interface WorkspaceResponse {
  client?: { id: string; name: string; created?: boolean };
  projects?: Array<{ id: string; name: string; tasksCreated: number; tasks?: string[] }>;
  totalProjects?: number;
  totalTasks?: number;
}

interface AssistantContextValue {
  messages: AssistantChatMessage[];
  pending: PendingAction | null;
  created: CreatedItem | null;
  loading: boolean;
  confirming: boolean;
  error: string | null;
  open: boolean;
  input: string;
  setInput: (value: string) => void;
  send: (text?: string) => Promise<void>;
  confirmAction: () => Promise<void>;
  dismissPending: () => void;
  clearConversation: () => void;
  openPanel: () => void;
  closePanel: () => void;
  togglePanel: () => void;
  runUiAction: (action: AssistantUiAction) => void;
}

const AssistantContext = createContext<AssistantContextValue | null>(null);
const STORAGE_KEY = 'ft_assistant_chat_v2';
const PENDING_POMODORO_KEY = 'ft_assistant_pending_pomodoro_v1';

export function useAssistant(): AssistantContextValue {
  const context = useContext(AssistantContext);
  if (!context) throw new Error('useAssistant tem de estar dentro de AssistantProvider');
  return context;
}

export function AssistantProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const [messages, setMessages] = useState<AssistantChatMessage[]>([]);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [created, setCreated] = useState<CreatedItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [hydrated, setHydrated] = useState(false);
  const [pendingPomodoro, setPendingPomodoro] = useState<ClientPomodoroAction | null>(null);
  const pendingHighlightRef = useRef<{ target: string; path: string } | null>(null);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          messages?: AssistantChatMessage[];
          pending?: PendingAction | null;
          created?: CreatedItem | null;
        };
        if (Array.isArray(parsed.messages)) setMessages(parsed.messages.slice(-40));
        if (parsed.pending && typeof parsed.pending.token === 'string') setPending(parsed.pending);
        if (parsed.created && typeof parsed.created.kind === 'string') setCreated(parsed.created);
      }
    } catch {
      // sessionStorage indisponível (modo privado restrito, SSR, etc.)
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ messages: messages.slice(-40), pending, created })
      );
    } catch {
      // ignorar falha de quota/storage
    }
  }, [messages, pending, created, hydrated]);

  const tryHighlight = useCallback((target: string): boolean => {
    const element = document.querySelector<HTMLElement>(`[data-assistant-target="${target}"]`);
    if (!element) return false;
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    element.classList.remove('assistant-target-highlight');
    // Reinicia a animação CSS quando o mesmo alvo é destacado outra vez.
    void element.offsetWidth;
    element.classList.add('assistant-target-highlight');
    window.setTimeout(() => element.classList.remove('assistant-target-highlight'), 5200);
    return true;
  }, []);

  useEffect(() => {
    const pendingHighlight = pendingHighlightRef.current;
    if (!pendingHighlight || pathname !== pendingHighlight.path) return;
    let attempts = 0;
    let timer = 0;
    const attempt = () => {
      if (!pendingHighlightRef.current) return;
      if (tryHighlight(pendingHighlight.target)) {
        pendingHighlightRef.current = null;
        return;
      }
      attempts += 1;
      if (attempts < 24) timer = window.setTimeout(attempt, 150);
    };
    timer = window.setTimeout(attempt, 120);
    return () => window.clearTimeout(timer);
  }, [pathname, tryHighlight]);

  const runUiAction = useCallback(
    (action: AssistantUiAction) => {
      if (action.href && action.href !== pathname) {
        pendingHighlightRef.current = action.target
          ? { target: action.target, path: action.href }
          : null;
        router.push(action.href);
        return;
      }
      if (action.target) {
        pendingHighlightRef.current = null;
        tryHighlight(action.target);
      }
    },
    [pathname, router, tryHighlight]
  );

  // Ações de cliente pedidas pelo assistente (ex.: iniciar Pomodoro 15/2).
  // Executadas depois de a página inicial montar o TimerControls.
  useEffect(() => {
    if (!pendingPomodoro) return;
    const basePath = stripLocalePrefix(pathname).basePath;
    if (basePath !== '/') return;
    let cancelled = false;
    let attempts = 0;
    let dispatchTimer = 0;
    const clearPending = () => {
      try {
        window.sessionStorage.removeItem(PENDING_POMODORO_KEY);
      } catch {
        // ignorar
      }
      setPendingPomodoro(null);
    };
    const dispatchStart = () => {
      if (cancelled) return;
      window.dispatchEvent(
        new CustomEvent('ft_assistant_pomodoro_start', { detail: pendingPomodoro })
      );
      attempts += 1;
      if (attempts < 12) dispatchTimer = window.setTimeout(dispatchStart, 250);
    };
    const onResult = (event: Event) => {
      const detail = (event as CustomEvent<{
        ok?: boolean;
        reason?: string;
        focusMinutes?: number;
        breakMinutes?: number;
        taskName?: string | null;
      }>).detail;
      if (!detail) return;
      cancelled = true;
      window.clearTimeout(dispatchTimer);
      clearPending();
      const content = detail.ok
        ? detail.taskName
          ? `Pomodoro iniciado na tarefa “${detail.taskName}”: ${detail.focusMinutes ?? pendingPomodoro.focusMinutes} min de foco + ${detail.breakMinutes ?? pendingPomodoro.breakMinutes} min de pausa.`
          : `Pomodoro iniciado: ${detail.focusMinutes ?? pendingPomodoro.focusMinutes} min de foco + ${detail.breakMinutes ?? pendingPomodoro.breakMinutes} min de pausa.`
        : detail.reason === 'ACTIVE'
          ? 'Não iniciei o Pomodoro porque já existe uma contagem em curso. Pára-a primeiro e volta a pedir.'
          : detail.reason === 'TASK_UNAVAILABLE'
            ? 'A tarefa selecionada já não está disponível. Pede novamente para escolher outra tarefa.'
            : 'Não consegui iniciar o Pomodoro. Abre o cronómetro em / e tenta novamente.';
      setMessages((previous) => [...previous, { role: 'assistant', content }]);
    };
    window.addEventListener('ft_assistant_pomodoro_result', onResult);
    dispatchTimer = window.setTimeout(dispatchStart, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(dispatchTimer);
      window.removeEventListener('ft_assistant_pomodoro_result', onResult);
    };
  }, [pendingPomodoro, pathname]);

  const runClientActions = useCallback(
    (
      actions: Array<{
        type?: string;
        focusMinutes?: number;
        breakMinutes?: number;
        taskId?: string;
        taskName?: string;
      }>
    ) => {
      const action = actions.find((item) => item?.type === 'start_pomodoro');
      if (!action) return;
      const next: ClientPomodoroAction = {
        type: 'start_pomodoro',
        focusMinutes: Number(action.focusMinutes) || 25,
        breakMinutes: Number(action.breakMinutes) || 5,
        taskId: typeof action.taskId === 'string' ? action.taskId : undefined,
        taskName: typeof action.taskName === 'string' ? action.taskName : undefined,
      };
      setPendingPomodoro(next);
      try {
        window.sessionStorage.setItem(
          PENDING_POMODORO_KEY,
          JSON.stringify({ ...next, at: Date.now() })
        );
      } catch {
        // ignorar
      }
      const basePath = stripLocalePrefix(pathname).basePath;
      if (basePath !== '/') router.push('/');
    },
    [pathname, router]
  );

  const send = useCallback(
    async (text?: string) => {
      const content = (text ?? input).trim();
      if (!content || loading) return;
      setError(null);
      setCreated(null);
      const nextMessages: AssistantChatMessage[] = [
        ...messages,
        { role: 'user', content },
      ];
      setMessages(nextMessages);
      setInput('');
      setLoading(true);
      setPending(null);
      try {
        const response = await fetch('/api/assistant/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: nextMessages.slice(-12).map(({ role, content: messageContent }) => ({
              role,
              content: messageContent,
            })),
            context: { pathname },
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data?.error || 'O assistente não respondeu.');
        const reply = String(data?.reply || '').trim() || 'Sem resposta.';
        setMessages((previous) => [
          ...previous,
          {
            role: 'assistant',
            content: reply,
            options: Array.isArray(data?.options) ? data.options : undefined,
            uiActions: Array.isArray(data?.uiActions) ? data.uiActions : undefined,
          },
        ]);
        if (data?.pendingAction?.token) {
          setPending(data.pendingAction as PendingAction);
        }
        if (Array.isArray(data?.clientActions)) {
          runClientActions(data.clientActions);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao falar com o assistente.');
      } finally {
        setLoading(false);
      }
    },
    [input, loading, messages, pathname, runClientActions]
  );

  const confirmAction = useCallback(async () => {
    if (!pending || confirming) return;
    setConfirming(true);
    setError(null);
    try {
      const response = await fetch('/api/assistant/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: pending.token }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error || 'Não foi possível criar o item.');

      if (pending.kind === 'tasks' && data.project) {
        const project = data.project as { id: string; name: string };
        const tasks = Array.isArray(data.tasks)
          ? (data.tasks as Array<{ name: string }>)
          : [];
        const taskNames = tasks.map((task) => task.name);
        setCreated({
          kind: 'tasks',
          name: taskNames[0],
          projectName: project.name,
          taskNames,
        });
        const label =
          taskNames.length === 1
            ? `Tarefa “${taskNames[0]}” criada`
            : `Tarefas ${taskNames.map((name) => `“${name}”`).join(', ')} criadas`;
        setMessages((previous) => [
          ...previous,
          {
            role: 'assistant',
            content: `${label} no projeto “${project.name}”. Já as podes abrir em /tasks.`,
          },
        ]);
      } else if (pending.kind === 'workspace' || data.client || data.projects) {
        const workspace = data as WorkspaceResponse;
        const client = workspace.client;
        const projects = Array.isArray(workspace.projects) ? workspace.projects : [];
        setCreated({
          kind: 'workspace',
          clientName: client?.name,
          clientCreated: Boolean(client?.created),
          projects: projects.map((project) => ({
            name: project.name,
            tasksCreated: project.tasksCreated ?? 0,
          })),
          totalTasks: workspace.totalTasks ?? 0,
        });
        const parts: string[] = [];
        if (client?.name) {
          parts.push(
            client.created
              ? `Cliente “${client.name}” criado.`
              : `Cliente “${client.name}”.`
          );
        }
        if (projects.length > 0) {
          const projectList = projects
            .map((project) => {
              const count = project.tasksCreated ?? 0;
              return `“${project.name}”${count > 0 ? ` (${count} ${count === 1 ? 'tarefa' : 'tarefas'})` : ''}`;
            })
            .join(', ');
          parts.push(
            `${projects.length === 1 ? 'Projeto criado' : `${projects.length} projetos criados`}: ${projectList}.`
          );
        }
        setMessages((previous) => [
          ...previous,
          {
            role: 'assistant',
            content:
              projects.length > 0
                ? `${parts.join(' ')} Já ${projects.length === 1 ? 'o' : 'os'} podes abrir em /projects.`
                : `${parts.join(' ')} Podes consultar os clientes em /clients.`,
          },
        ]);
      } else {
        const project = data.project as { id: string; name: string; tasksCreated?: number };
        setCreated({ kind: 'project', name: project.name });
        setMessages((previous) => [
          ...previous,
          {
            role: 'assistant',
            content: `Projeto “${project.name}” criado${project.tasksCreated ? ` com ${project.tasksCreated} tarefa(s) do modelo` : ''}. Já o podes abrir em /projects.`,
          },
        ]);
      }
      setPending(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar o item.');
    } finally {
      setConfirming(false);
    }
  }, [confirming, pending]);

  const dismissPending = useCallback(() => setPending(null), []);
  const clearConversation = useCallback(() => {
    setMessages([]);
    setPending(null);
    setCreated(null);
    setError(null);
    setInput('');
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignorar
    }
  }, []);
  const openPanel = useCallback(() => setOpen(true), []);
  const closePanel = useCallback(() => setOpen(false), []);
  const togglePanel = useCallback(() => setOpen((value) => !value), []);

  const value = useMemo<AssistantContextValue>(
    () => ({
      messages,
      pending,
      created,
      loading,
      confirming,
      error,
      open,
      input,
      setInput,
      send,
      confirmAction,
      dismissPending,
      clearConversation,
      openPanel,
      closePanel,
      togglePanel,
      runUiAction,
    }),
    [
      messages,
      pending,
      created,
      loading,
      confirming,
      error,
      open,
      input,
      send,
      confirmAction,
      dismissPending,
      clearConversation,
      openPanel,
      closePanel,
      togglePanel,
      runUiAction,
    ]
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}
