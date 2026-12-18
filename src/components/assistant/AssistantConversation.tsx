'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useAssistant } from '@/components/assistant/AssistantProvider';
import { useSessionUser } from '@/lib/use-session';
import { openAuthDialog } from '@/components/ui/AuthMenu';

const SUGGESTIONS = [
  'Onde consigo ver os meus relatórios?',
  'Inicia um pomodoro com 15 min e 2 de pausa',
  'Cria um projeto novo com tarefas',
  'Como instalo o focustime no iPhone?',
];

export function AssistantConversation({ variant }: { variant: 'page' | 'panel' }) {
  const user = useSessionUser();
  const {
    messages,
    pending,
    created,
    loading,
    confirming,
    error,
    input,
    setInput,
    send,
    confirmAction,
    dismissPending,
    clearConversation,
    runUiAction,
  } = useAssistant();
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, loading, pending]);

  if (user === undefined) {
    return (
      <div className={`${variant === 'panel' ? 'p-4' : 'surface-card rounded-lg p-4 max-w-2xl'}`}>
        <p className="font-body text-body-sm text-muted">A verificar sessão…</p>
      </div>
    );
  }
  if (user === null) {
    return (
      <div
        className={`${variant === 'panel' ? 'p-4' : 'surface-card rounded-lg p-4 max-w-2xl'} flex flex-col gap-2`}
      >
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
    );
  }

  return (
    <div className={`flex flex-col min-h-0 w-full ${variant === 'panel' ? 'flex-1' : ''}`}>
      <div
        ref={listRef}
        className={`flex flex-col gap-3 overflow-y-auto pr-1 ${
          variant === 'panel'
            ? 'flex-1 min-h-0 p-3'
            : 'surface-card rounded-lg p-3 sm:p-4 min-h-[280px] max-h-[56vh] max-w-3xl'
        }`}
        aria-live="polite"
      >
        {messages.length === 0 && (
          <div className="flex flex-col gap-2 py-1">
            <div className="flex items-start gap-2">
              <span className="w-8 h-8 rounded-full bg-[color:var(--bg-card-subtle)] flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-accent" aria-hidden="true" />
              </span>
              <div className="rounded-lg px-3 py-2 bg-[color:var(--bg-card-subtle)] font-body text-body-sm max-w-[88%]">
                Olá! Podes perguntar sobre o focustime (FAQ, guias e blog) ou pedir para criar
                tarefas, projetos e clientes. Peço-te os dados em falta e só crio depois de
                confirmares.
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 pl-10">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setInput(suggestion)}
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
              <div className={`flex flex-col gap-2 min-w-0 max-w-[88%] ${isUser ? 'items-end' : ''}`}>
                <div
                  className={`rounded-lg px-3 py-2 font-body text-body-sm whitespace-pre-wrap break-words w-full ${
                    isUser
                      ? 'btn-accent text-white'
                      : 'bg-[color:var(--bg-card-subtle)]'
                  }`}
                >
                  {message.content}
                </div>
                {!isUser && message.options && message.options.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {message.options.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        disabled={loading}
                        onClick={() => void send(option.value)}
                        className="rounded-full border border-[color:var(--accent)]/40 bg-[color:var(--bg-card-subtle)] px-3 py-1.5 font-label text-[11px] text-text-main hover:border-[color:var(--accent)] disabled:opacity-50 transition-colors"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                )}
                {!isUser && message.uiActions && message.uiActions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {message.uiActions.map((action) => (
                      <button
                        key={`${action.label}-${action.href ?? ''}-${action.target ?? ''}`}
                        type="button"
                        onClick={() => runUiAction(action)}
                        className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1.5"
                      >
                        {action.target ? (
                          <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {action.label}
                      </button>
                    ))}
                  </div>
                )}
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
            <p className="font-body text-body-sm whitespace-pre-wrap break-words">{pending.summary}</p>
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
                onClick={dismissPending}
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
            <p className="font-body text-body-sm min-w-0">
              {created.kind === 'project' && (
                <>
                  Projeto <strong>{created.name}</strong> criado.
                </>
              )}
              {created.kind === 'tasks' && (
                <>
                  {created.taskNames && created.taskNames.length > 1 ? (
                    <>
                      Tarefas{' '}
                      <strong>{created.taskNames.map((name) => `“${name}”`).join(', ')}</strong>{' '}
                      criadas
                    </>
                  ) : (
                    <>
                      Tarefa <strong>{created.name}</strong> criada
                    </>
                  )}{' '}
                  no projeto <strong>{created.projectName}</strong>.
                </>
              )}
              {created.kind === 'workspace' && (
                <>
                  {created.clientName && (
                    <>
                      Cliente <strong>{created.clientName}</strong>
                      {created.clientCreated ? ' criado' : ''}.{' '}
                    </>
                  )}
                  {created.projects && created.projects.length > 0 ? (
                    <>
                      {created.projects.length === 1 ? 'Projeto criado' : 'Projetos criados'}:{' '}
                      <strong>{created.projects.map((project) => project.name).join(', ')}</strong>.
                    </>
                  ) : (
                    'Cliente criado.'
                  )}
                </>
              )}
            </p>
            <Link
              href={
                created.kind === 'tasks'
                  ? '/tasks'
                  : created.kind === 'workspace' &&
                      (!created.projects || created.projects.length === 0)
                    ? '/clients'
                    : '/projects'
              }
              className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
            >
              {created.kind === 'tasks'
                ? 'Abrir tarefas'
                : created.kind === 'workspace' &&
                    (!created.projects || created.projects.length === 0)
                  ? 'Abrir clientes'
                  : 'Abrir projetos'}
            </Link>
          </div>
        )}
      </div>

      <div
        className={`flex flex-col gap-2 ${variant === 'panel' ? 'border-t border-[color:var(--border-subtle)] p-3' : 'max-w-3xl w-full'}`}
      >
        {error && <p className="font-body text-body-sm text-accent" role="alert">{error}</p>}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
          className="flex items-end gap-2"
        >
          <label htmlFor={`assistant-input-${variant}`} className="sr-only">
            Mensagem para o assistente
          </label>
          <textarea
            id={`assistant-input-${variant}`}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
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
        <div className="flex items-center justify-between gap-2">
          <p className="font-body text-[11px] text-muted">
            Modelo local incluído no servidor. As ações de escrita exigem sempre confirmação.
          </p>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearConversation}
              className="font-label text-[11px] text-muted hover:text-accent inline-flex items-center gap-1 shrink-0"
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" /> Nova conversa
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
