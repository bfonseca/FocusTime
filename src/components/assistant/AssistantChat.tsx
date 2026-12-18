'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, CheckCircle2, Loader2, Send, Sparkles, X } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useSessionUser } from '@/lib/use-session';
import { openAuthDialog } from '@/components/ui/AuthMenu';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface PendingProjectAction {
  kind: 'project';
  token: string;
  clientName: string;
  templateName: string;
  projectName: string;
  summary: string;
}

interface PendingTaskAction {
  kind: 'task';
  token: string;
  projectId: string;
  projectName: string;
  taskName: string;
  summary: string;
}

type PendingAction = PendingProjectAction | PendingTaskAction;

interface CreatedProject {
  kind: 'project';
  id: string;
  name: string;
  tasksCreated?: number;
}

interface CreatedTask {
  kind: 'task';
  id: string;
  name: string;
  projectName: string;
}

type CreatedItem = CreatedProject | CreatedTask;

const SUGGESTIONS = [
  'Onde consigo ver os meus relatórios?',
  'Cria uma nova tarefa',
  'Como instalo o focustime no iPhone?',
  'Quero adicionar um projeto a partir de um modelo.',
];

export function AssistantChat() {
  const user = useSessionUser();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [created, setCreated] = useState<CreatedItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading, pending]);

  const send = async (event?: FormEvent) => {
    event?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;
    setError(null);
    setCreated(null);
    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);
    setPending(null);
    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: nextMessages.slice(-12) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'O assistente não respondeu.');
      const reply = String(data?.reply || '').trim() || 'Sem resposta.';
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
      if (data?.pendingAction?.token) {
        setPending(data.pendingAction as PendingAction);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao falar com o assistente.');
    } finally {
      setLoading(false);
    }
  };

  const confirmAction = async () => {
    if (!pending || confirming) return;
    setConfirming(true);
    setError(null);
    try {
      const res = await fetch('/api/assistant/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: pending.token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || 'Não foi possível criar o item.');
      if (pending.kind === 'task' && data.task) {
        const task = data.task as { id: string; name: string; projectName: string };
        setCreated({ kind: 'task', id: task.id, name: task.name, projectName: task.projectName });
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `Tarefa “${task.name}” criada no projeto “${task.projectName}”. Já a podes abrir em /tasks.`,
          },
        ]);
      } else {
        const project = data.project as Omit<CreatedProject, 'kind'>;
        setCreated({ ...project, kind: 'project' });
        setMessages((prev) => [
          ...prev,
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
  };

  return (
    <PageShell>
      <header className="flex flex-col gap-1">
        <p className="font-label text-label-sm text-accent uppercase tracking-wider flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" /> IA local
        </p>
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Assistente</h1>
        <p className="font-body text-body-lg text-muted max-w-2xl">
          Pede ajuda para usar a app (FAQ, guias e blog) ou cria um projeto a partir de um modelo e uma
          tarefa num projeto. O modelo corre localmente no teu servidor e só executa depois da tua
          confirmação.
        </p>
      </header>

      {user === undefined ? (
        <div className="surface-card rounded-lg p-4 max-w-2xl">
          <p className="font-body text-body-sm text-muted">A verificar sessão…</p>
        </div>
      ) : user === null ? (
        <div className="surface-card rounded-lg p-4 flex flex-col gap-2 max-w-2xl">
          <p className="font-body text-body-sm text-muted">
            Entra na tua conta para usar o assistente.
          </p>
          <button
            type="button"
            onClick={() => openAuthDialog('login')}
            className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start"
          >
            Entrar
          </button>
        </div>
      ) : (
        <section className="surface-card rounded-lg p-3 sm:p-4 flex flex-col gap-3 max-w-3xl w-full">
          <div
            ref={listRef}
            className="flex flex-col gap-3 min-h-[280px] max-h-[56vh] overflow-y-auto pr-1"
            aria-live="polite"
          >
            {messages.length === 0 && (
              <div className="flex flex-col gap-2 py-2">
                <div className="flex items-start gap-2">
                  <span className="w-8 h-8 rounded-full bg-[color:var(--bg-card-subtle)] flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-accent" aria-hidden="true" />
                  </span>
                  <div className="rounded-lg px-3 py-2 bg-[color:var(--bg-card-subtle)] font-body text-body-sm max-w-[85%]">
                    Olá! Em que posso ajudar? Podes perguntar sobre o focustime (FAQ, guias e blog) ou
                    pedir para criar um projeto a partir de um modelo ou uma tarefa num projeto. Peço-te
                    os dados em falta e só crio depois de confirmares.
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pl-10">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => {
                        setInput(suggestion);
                      }}
                      className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] text-left"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => {
              const isUser = message.role === 'user';
              return (
                <div
                  key={`${message.role}-${index}`}
                  className={`flex items-start gap-2 ${isUser ? 'justify-end' : ''}`}
                >
                  {!isUser && (
                    <span className="w-8 h-8 rounded-full bg-[color:var(--bg-card-subtle)] flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 text-accent" aria-hidden="true" />
                    </span>
                  )}
                  <div
                    className={`rounded-lg px-3 py-2 font-body text-body-sm max-w-[85%] whitespace-pre-wrap break-words ${
                      isUser
                        ? 'btn-accent text-white'
                        : 'bg-[color:var(--bg-card-subtle)]'
                    }`}
                  >
                    {message.content}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-2 text-muted font-body text-body-sm">
                <span className="w-8 h-8 rounded-full bg-[color:var(--bg-card-subtle)] flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-accent" aria-hidden="true" />
                </span>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                A pensar localmente…
              </div>
            )}

            {pending && (
              <div className="rounded-lg border border-[color:var(--accent)]/40 p-3 flex flex-col gap-2">
                <p className="font-label text-[11px] text-accent">Confirmação necessária</p>
                <p className="font-body text-body-sm">{pending.summary}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void confirmAction()}
                    disabled={confirming}
                    className="btn-accent rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {confirming ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {confirming ? 'A criar…' : 'Confirmar e criar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPending(null)}
                    disabled={confirming}
                    className="pill-track rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" /> Cancelar
                  </button>
                </div>
              </div>
            )}

            {created && (
              <div className="rounded-lg border border-[color:var(--border-subtle)] p-3 flex flex-wrap items-center justify-between gap-2">
                <p className="font-body text-body-sm">
                  {created.kind === 'project' ? (
                    <>
                      Projeto <strong>{created.name}</strong> criado.
                    </>
                  ) : (
                    <>
                      Tarefa <strong>{created.name}</strong> criada no projeto{' '}
                      <strong>{created.projectName}</strong>.
                    </>
                  )}
                </p>
                <Link
                  href={created.kind === 'project' ? '/projects' : '/tasks'}
                  className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
                >
                  {created.kind === 'project' ? 'Abrir projetos' : 'Abrir tarefas'}
                </Link>
              </div>
            )}
          </div>

          {error && <p className="font-body text-body-sm text-accent">{error}</p>}

          <form onSubmit={(e) => void send(e)} className="flex items-end gap-2">
            <label htmlFor="assistant-input" className="sr-only">
              Mensagem para o assistente
            </label>
            <textarea
              id="assistant-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={2}
              maxLength={2000}
              placeholder="Escreve o que precisas… (Enter para enviar)"
              className="pill-track rounded-lg px-3 py-2 font-body text-body-sm flex-1 min-w-0 resize-none"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Enviar mensagem"
              className="btn-accent rounded-full p-3 disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
          <p className="font-body text-[11px] text-muted">
            Modelo local incluído no servidor. As ações de escrita exigem sempre confirmação.
          </p>
        </section>
      )}
    </PageShell>
  );
}
