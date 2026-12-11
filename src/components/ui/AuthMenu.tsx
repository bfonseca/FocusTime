'use client';

import { useCallback, useEffect, useRef, useState, FormEvent } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  CheckCircle,
  FolderKanban,
  LayoutTemplate,
  LogIn,
  LogOut,
  User,
  Users,
  X,
} from 'lucide-react';

interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  tier?: string | null;
}

type AuthMode = 'login' | 'register';

const NAV_ITEMS = [
  { label: 'Relatório', href: '#relatorios', icon: BarChart3 },
  { label: 'Equipa', href: '#equipa', icon: Users },
  { label: 'Projetos', href: '#projetos', icon: FolderKanban },
  { label: 'Tarefas', href: '#tarefas', icon: CheckCircle },
  { label: 'Templates', href: null, icon: LayoutTemplate },
  { label: 'Conta', href: null, icon: User },
] as const;

export function AuthMenu() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [open, setOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data) => {
        if (!cancelled) setUser(data.user ?? null);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleLogout = useCallback(async () => {
    setOpen(false);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } finally {
      setUser(null);
    }
  }, []);

  const handleAuthenticated = useCallback((nextUser: SessionUser) => {
    setUser(nextUser);
    setAuthMode(null);
  }, []);

  const initial = (user?.name?.trim()?.[0] ?? user?.email?.[0] ?? '?').toUpperCase();

  return (
    <div className="flex items-center gap-2">
      {user ? (
        <div ref={rootRef} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Conta de ${user.email}`}
            onClick={() => setOpen((prev) => !prev)}
            className="w-9 h-9 rounded-full btn-accent inline-flex items-center justify-center font-label text-label-lg leading-none"
          >
            {initial}
          </button>

          {open && (
            <div
              role="menu"
              aria-label="Menu da conta"
              className="menu-surface rounded-md p-1.5 min-w-[190px] absolute right-0 mt-1.5 z-40 shadow-lg flex flex-col gap-0.5"
            >
              <div className="px-3 py-2 border-b border-[color:var(--border-subtle)]">
                <p className="font-label text-[11px] leading-tight truncate">{user.email}</p>
                <p className="font-body text-body-sm text-muted">{user.tier ?? 'Free'}</p>
              </div>

              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                if (!item.href) {
                  return (
                    <span
                      key={item.label}
                      aria-disabled="true"
                      title="Em breve"
                      className="px-3 py-1.5 rounded-sm font-label text-[11px] leading-none flex items-center gap-2 text-muted opacity-50 cursor-default"
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      {item.label}
                    </span>
                  );
                }
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className="px-3 py-1.5 rounded-sm font-label text-[11px] leading-none flex items-center gap-2 hover:bg-[color:var(--bg-card-subtle)] transition-colors"
                  >
                    <Icon className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}

              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-sm font-label text-[11px] leading-none flex items-center gap-2 text-muted hover:opacity-80 transition-opacity border-t border-[color:var(--border-subtle)] mt-0.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Logout
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAuthMode('login')}
            className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] leading-none font-medium hover:opacity-85 transition-opacity whitespace-nowrap"
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setAuthMode('register')}
            className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] leading-none font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            Register
          </button>
        </div>
      )}

      {authMode && (
        <AuthDialog
          mode={authMode}
          onModeChange={setAuthMode}
          onClose={() => setAuthMode(null)}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </div>
  );
}

function AuthDialog({
  mode,
  onModeChange,
  onClose,
  onAuthenticated,
}: {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onClose: () => void;
  onAuthenticated: (user: SessionUser) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(
          mode === 'login' ? { email, password } : { email, password, name: name || undefined }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? 'Não foi possível continuar. Tenta outra vez.');
        return;
      }
      onAuthenticated(data.user ?? { id: 'me', email });
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      className="fixed inset-0 z-[60] flex items-center justify-center px-4"
    >
      <button
        type="button"
        aria-label="Fechar"
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <div className="menu-surface rounded-lg p-5 w-full max-w-sm relative z-10 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="auth-title" className="font-title text-title-lg">
              {mode === 'login' ? 'Entrar' : 'Criar conta'}
            </h2>
            <p className="font-body text-body-sm text-muted">
              {mode === 'login'
                ? 'Acede às tuas tarefas e relatórios.'
                : 'Guarda o teu tempo e sincroniza entre dispositivos.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-full text-muted hover:opacity-80"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="pill-track rounded-full p-0.5 inline-flex items-center gap-0.5 self-start">
          <button
            type="button"
            onClick={() => onModeChange('login')}
            className={`px-3 py-1.5 rounded-full font-label text-[11px] leading-none font-medium ${
              mode === 'login' ? 'btn-accent' : 'text-muted'
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => onModeChange('register')}
            className={`px-3 py-1.5 rounded-full font-label text-[11px] leading-none font-medium ${
              mode === 'register' ? 'btn-accent' : 'text-muted'
            }`}
          >
            Register
          </button>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-2">
          {mode === 'register' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-muted">Nome</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                className="pill-track rounded-md px-3 py-2 font-body text-body-sm w-full"
              />
            </label>
          )}
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="pill-track rounded-md px-3 py-2 font-body text-body-sm w-full"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className="pill-track rounded-md px-3 py-2 font-body text-body-sm w-full"
            />
          </label>

          {error && (
            <p role="alert" className="font-body text-body-sm text-[color:var(--accent)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-accent rounded-full px-4 py-2 font-label text-label-lg mt-1 inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            {submitting ? 'A processar…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>

        <button
          type="button"
          onClick={onClose}
          className="font-label text-[11px] text-muted self-center"
        >
          Continuar sem conta
        </button>
      </div>
    </div>
  );
}
