'use client';

import { useCallback, useEffect, useRef, useState, FormEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useSessionUser, setSessionUser, type SessionUser } from '@/lib/use-session';
import { getDeviceFingerprint, useAnonymousStore, hasLocalAnonymousData, getLocalAnonymousData, localAnonymousCounts } from '@/lib/anonymous-store';
import { useI18n } from '@/components/providers/i18n-provider';
import { Turnstile } from '@/components/ui/Turnstile';
import {
  BarChart3,
  CalendarDays,
  CheckCircle,
  Contact,
  CreditCard,
  Eye,
  EyeOff,
  FolderKanban,
  LayoutTemplate,
  LogIn,
  LogOut,
  Receipt,
  Shield,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';

export type AuthMode = 'login' | 'register';

export const AUTH_EVENT = 'ft:auth';

export function openAuthDialog(mode: AuthMode = 'login') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: mode }));
}

const NAV_ITEMS = [
  { key: 'account.assistant', href: '/assistant', icon: Sparkles },
  { key: 'account.report', href: '/reports', icon: BarChart3 },
  { key: 'account.agenda', href: '/agenda', icon: CalendarDays },
  { key: 'account.clients', href: '/clients', icon: Contact },
  { key: 'account.team', href: '/teams', icon: Users },
  { key: 'account.projects', href: '/projects', icon: FolderKanban },
  { key: 'account.tasks', href: '/tasks', icon: CheckCircle },
  { key: 'account.templates', href: '/templates', icon: LayoutTemplate },
  { key: 'account.invoicing', href: '/invoicing', icon: Receipt },
  { key: 'account.subscription', href: '/account/subscription', icon: CreditCard },
  { key: 'account.account', href: '/account', icon: User },
] as const;

async function logoutSession() {
  try {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
  } finally {
    setSessionUser(null);
  }
}

/** Lista de opções da conta — partilhada entre o menu de desktop e o dropup mobile. */
export function AccountMenuItems({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const user = useSessionUser() ?? null;
  if (!user) return null;

  return (
    <>
      <div className="px-3 py-2 border-b border-[color:var(--border-subtle)]">
        <p className="font-label text-[11px] leading-tight truncate">{user.email}</p>
        <p className="font-body text-body-sm text-muted">{user.tier ?? 'Free'}</p>
      </div>

      {(user.isAdmin
        ? [{ key: 'account.admin', href: '/admin/overview', icon: Shield } as const, ...NAV_ITEMS]
        : NAV_ITEMS
      ).map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.key}
            href={item.href}
            role="menuitem"
            onClick={onNavigate}
            className="px-3 py-1.5 rounded-sm font-label text-[11px] leading-none flex items-center gap-2 hover:bg-[color:var(--bg-card-subtle)] transition-colors"
          >
            <Icon className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
            {t(item.key)}
          </Link>
        );
      })}

      <button
        type="button"
        role="menuitem"
        onClick={async () => {
          await logoutSession();
          onNavigate?.();
        }}
        className="px-3 py-1.5 rounded-sm font-label text-[11px] leading-none flex items-center gap-2 text-muted hover:opacity-80 transition-opacity border-t border-[color:var(--border-subtle)] mt-0.5"
      >
        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
        {t('account.logout')}
      </button>
    </>
  );
}

export function AuthMenu() {
  const { t } = useI18n();
  const sessionUser = useSessionUser();
  const user = sessionUser ?? null;
  const [open, setOpen] = useState(false);
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [importPrompt, setImportPrompt] = useState<{
    local: { tasks: number; sessions: number };
    server: { tasks: number; sessions: number };
    tier: string;
  } | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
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
    await logoutSession();
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const detail = (event as CustomEvent<AuthMode>).detail;
      setAuthMode(detail === 'register' ? 'register' : 'login');
    };
    window.addEventListener(AUTH_EVENT, onOpen);
    return () => window.removeEventListener(AUTH_EVENT, onOpen);
  }, []);

  const handleAuthenticated = useCallback(
    async (nextUser: SessionUser) => {
      setSessionUser(nextUser);
      setAuthMode(null);

      // Só pergunta se existirem registos de tempo locais (tarefas sem tempo não contam).
      if (!hasLocalAnonymousData()) return;

      const local = localAnonymousCounts();
      let server = { tasks: 0, sessions: 0 };
      let tier = 'FREE';
      try {
        const res = await fetch('/api/account/usage', { credentials: 'include' });
        if (res.ok) {
          const usage = await res.json();
          server = { tasks: usage.counts?.tasks ?? 0, sessions: usage.sessions ?? 0 };
          tier = usage.tier ?? 'FREE';
        }
      } catch {
        // sem contexto do servidor mostramos só a importação simples
      }
      setImportPrompt({ local, server, tier });
    },
    []
  );

  const confirmImport = useCallback(
    async (mode: 'merge' | 'new') => {
      setImportBusy(true);
      setImportError(null);
      try {
        const res = await fetch('/api/anonymous/migrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ data: getLocalAnonymousData(), mode }),
        });
        if (!res.ok) {
          setImportError(t('auth.importError'));
          return;
        }
        const result = await res.json();
        useAnonymousStore.getState().clearLocal();
        window.dispatchEvent(new Event('focustime:data-changed'));
        // Invalida cache de limites (o plano pode ter mudado ou ficado acima do limite)
        const { invalidateTierLimitsCache } = await import('@/lib/tiers');
        invalidateTierLimitsCache(result?.migrated?.tier);
        if (result?.overLimit) {
          setImportError(
            t('auth.importOverLimit', { tier: result.overLimit.tier ?? 'FREE' })
          );
          setImportPrompt(null);
          return;
        }
        setImportPrompt(null);
      } catch {
        setImportError(t('auth.importError'));
      } finally {
        setImportBusy(false);
      }
    },
    [t]
  );

  const skipImport = useCallback(() => {
    // Mantém os registos no dispositivo; o utilizador pode importá-los mais tarde.
    setImportPrompt(null);
    setImportError(null);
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
              <AccountMenuItems onNavigate={() => setOpen(false)} />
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
            {t('auth.login')}
          </button>
          <button
            type="button"
            onClick={() => setAuthMode('register')}
            className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] leading-none font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            {t('auth.register')}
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

      {importPrompt && mounted && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-title"
          className="fixed inset-0 z-[85] flex items-center justify-center px-4"
        >
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" aria-hidden="true" />
          <div className="menu-surface rounded-lg p-5 w-full max-w-sm relative z-10 flex flex-col gap-3">
            <h2 id="import-title" className="font-title text-title-lg">
              {t('auth.importTitle')}
            </h2>
            <p className="font-body text-body-sm text-muted">
              {t('auth.importBody', {
                tasks: importPrompt.local.tasks,
                sessions: importPrompt.local.sessions,
              })}
            </p>

            {(importPrompt.server.tasks > 0 || importPrompt.server.sessions > 0) && (
              <>
                <p className="font-label text-[11px] text-accent">
                  {t('auth.importServerInfo', {
                    tasks: importPrompt.server.tasks,
                    sessions: importPrompt.server.sessions,
                  })}
                </p>
                <p className="font-body text-body-sm text-muted">
                  {t('auth.importConflict')}
                </p>
              </>
            )}

            {importError && (
              <p className="font-label text-[11px] text-accent">{importError}</p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {importPrompt.server.tasks > 0 || importPrompt.server.sessions > 0 ? (
                <>
                  <button
                    type="button"
                    onClick={() => confirmImport('merge')}
                    disabled={importBusy}
                    className="btn-accent rounded-full px-4 py-2 font-label text-label-sm disabled:opacity-60"
                  >
                    {importBusy ? t('auth.importWorking') : t('auth.importMerge')}
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmImport('new')}
                    disabled={importBusy}
                    className="pill-track rounded-full px-4 py-2 font-label text-label-sm disabled:opacity-60"
                  >
                    {t('auth.importNew')}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => confirmImport('merge')}
                  disabled={importBusy}
                  className="btn-accent rounded-full px-4 py-2 font-label text-label-sm disabled:opacity-60"
                >
                  {importBusy ? t('auth.importWorking') : t('auth.importSave')}
                </button>
              )}
              <button
                type="button"
                onClick={skipImport}
                disabled={importBusy}
                className="rounded-full px-4 py-2 font-label text-label-sm text-muted disabled:opacity-60"
              >
                {t('auth.importLater')}
              </button>
            </div>
          </div>
        </div>,
        document.body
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
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [verifyFor, setVerifyFor] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [archivedInfo, setArchivedInfo] = useState<{ error: string; purgeAfter: string } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const submit = async (event?: FormEvent, archivedAction?: 'delete_now' | 'keep_until_expiry') => {
    event?.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(
          mode === 'login'
            ? { email, password, fingerprint: getDeviceFingerprint() }
            : {
                email,
                password,
                name: name || undefined,
                fingerprint: getDeviceFingerprint(),
                turnstileToken,
                ...(archivedAction ? { archivedAction } : {}),
              }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.archivedAccount) {
          setArchivedInfo({
            error: data.error ?? t('auth.archivedExists'),
            purgeAfter: data.purgeAfter,
          });
          setError(null);
          return;
        }
        if (data?.requiresVerification && (data.email || email)) {
          setVerifyFor(data.email || email);
          setError(null);
          setNotice(t('auth.verifySent'));
          return;
        }
        setError(data.error ?? t('auth.error'));
        return;
      }
      if (data?.requiresVerification) {
        setVerifyFor(data.email || email);
        setDevCode(data.devCode ?? null);
        setNotice(t('auth.verifySent'));
        return;
      }
      onAuthenticated(data.user ?? { id: 'me', email });
    } catch {
      setError(t('auth.offline'));
    } finally {
      setSubmitting(false);
      if (mode === 'register') setTurnstileReset((value) => value + 1);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-title"
      className="fixed inset-0 z-[80] flex items-center justify-center px-4"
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
              {mode === 'login' ? t('auth.signIn') : t('auth.signUp')}
            </h2>
            <p className="font-body text-body-sm text-muted">
              {mode === 'login' ? t('auth.signInDesc') : t('auth.signUpDesc')}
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
            onClick={() => {
              setArchivedInfo(null);
              setError(null);
              onModeChange('login');
            }}
            className={`px-3 py-1.5 rounded-full font-label text-[11px] leading-none font-medium ${
              mode === 'login' ? 'btn-accent' : 'text-muted'
            }`}
          >
            {t('auth.login')}
          </button>
          <button
            type="button"
            onClick={() => {
              setArchivedInfo(null);
              setError(null);
              onModeChange('register');
            }}
            className={`px-3 py-1.5 rounded-full font-label text-[11px] leading-none font-medium ${
              mode === 'register' ? 'btn-accent' : 'text-muted'
            }`}
          >
            {t('auth.register')}
          </button>
        </div>

        {verifyFor ? (
          <VerifyStep
            email={verifyFor}
            devCode={devCode}
            onDone={onAuthenticated}
            onBack={() => {
              setVerifyFor(null);
              setCode('');
              setNotice(null);
            }}
          />
        ) : (
        <form onSubmit={submit} className="flex flex-col gap-2">
          {mode === 'register' && (
            <label className="flex flex-col gap-1">
              <span className="font-label text-[11px] text-muted">{t('auth.name')}</span>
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
            <span className="font-label text-[11px] text-muted">{t('auth.email')}</span>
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
            <span className="font-label text-[11px] text-muted">{t('auth.password')}</span>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="pill-track rounded-md px-3 py-2 pr-10 font-body text-body-sm w-full"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>
          {mode === 'login' && (
            <a
              href="/forgot"
              className="font-label text-[11px] text-muted self-end hover:text-foreground"
            >
              {t('auth.forgot')}
            </a>
          )}

          {mode === 'register' && (
            <Turnstile action="register" onToken={setTurnstileToken} resetKey={turnstileReset} />
          )}

          {archivedInfo && (
            <div className="surface-card rounded-md p-3 flex flex-col gap-2">
              <p className="font-body text-body-sm text-muted">{archivedInfo.error}</p>
              {archivedInfo.purgeAfter && (
                <p className="font-label text-[10px] text-muted">
                  {t('auth.archivedUntil')}:{' '}
                  {new Date(archivedInfo.purgeAfter).toLocaleDateString('pt-PT')}
                </p>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setArchivedInfo(null);
                  setPassword('');
                  setNotice(t('auth.archivedRecoverHint'));
                  onModeChange('login');
                }}
                className="btn-accent rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60"
              >
                {t('auth.archivedRecover')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submit(undefined, 'keep_until_expiry')}
                className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60"
              >
                {t('auth.archivedKeep')}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submit(undefined, 'delete_now')}
                className="rounded-full px-3 py-2 font-label text-[11px] text-muted disabled:opacity-60"
              >
                {t('auth.archivedDeleteNow')}
              </button>
            </div>
          )}

          {error && (
            <p role="alert" className="font-body text-body-sm text-[color:var(--accent)]">
              {error}
            </p>
          )}

          {!archivedInfo && (
          <button
            type="submit"
            disabled={submitting}
            className="btn-accent rounded-full px-4 py-2 font-label text-label-lg mt-1 inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" aria-hidden="true" />
            {submitting ? t('auth.working') : mode === 'login' ? t('auth.signIn') : t('auth.signUp')}
          </button>
          )}
        </form>
        )}

        {notice && <p className="font-body text-body-sm text-muted">{notice}</p>}

        <button
          type="button"
          onClick={onClose}
          className="font-label text-[11px] text-muted self-center"
        >
          {t('auth.continueAnon')}
        </button>
      </div>
    </div>,
    document.body
  );
}

function VerifyStep({
  email,
  devCode,
  onDone,
  onBack,
}: {
  email: string;
  devCode: string | null;
  onDone: (user: SessionUser) => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendNotice, setResendNotice] = useState<string | null>(null);

  const submit = async (event?: FormEvent, override?: string) => {
    event?.preventDefault();
    const value = override ?? code;
    if (value.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, code: value }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? t('auth.error'));
        return;
      }
      onDone(data.user ?? { id: 'me', email });
    } catch {
      setError(t('auth.offline'));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    setResendNotice(null);
    try {
      const res = await fetch('/api/auth/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      setResendNotice(data?.devCode ? `${t('auth.verifyDevCode')}: ${data.devCode}` : t('auth.verifyResent'));
    } catch {
      setError(t('auth.offline'));
    } finally {
      setResending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <p className="font-body text-body-sm text-muted">{t('auth.verifyIntro')}</p>
      <p className="font-label text-[11px]">{email}</p>

      <label className="flex flex-col gap-1">
        <span className="font-label text-[11px] text-muted">{t('auth.verifyCode')}</span>
        <input
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          autoFocus
          value={code}
          onChange={(event) => {
            const value = event.target.value.replace(/\D/g, '').slice(0, 6);
            setCode(value);
            if (value.length === 6) {
              // submeter automaticamente ao completar os 6 dígitos
              setTimeout(() => submit(undefined, value), 60);
            }
          }}
          className="pill-track rounded-md px-3 py-2 font-metric text-[20px] tracking-[8px] text-center w-full"
        />
      </label>

      {devCode && (
        <p className="font-label text-[10px] text-muted">{t('auth.verifyDevCode')}: {devCode}</p>
      )}
      {error && <p role="alert" className="font-body text-body-sm text-[color:var(--accent)]">{error}</p>}
      {resendNotice && <p className="font-body text-body-sm text-muted">{resendNotice}</p>}

      <button
        type="submit"
        disabled={busy || code.length !== 6}
        className="btn-accent rounded-full px-4 py-2 font-label text-label-lg mt-1 disabled:opacity-60"
      >
        {busy ? t('auth.working') : t('auth.verifyConfirm')}
      </button>

      <div className="flex items-center justify-between">
        <button type="button" onClick={resend} disabled={resending} className="font-label text-[11px] text-muted">
          {resending ? '…' : t('auth.verifyResend')}
        </button>
        <button type="button" onClick={onBack} className="font-label text-[11px] text-muted">
          {t('auth.back')}
        </button>
      </div>
    </form>
  );
}
