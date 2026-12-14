'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { PageShell } from '@/components/ui/PageShell';

const MIN_PASSWORD_LENGTH = 6;

function ResetForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`A password deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (password !== confirm) {
      setError('As passwords não coincidem.');
      return;
    }

    setState('sending');
    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setState('idle');
        setError(data?.error ?? 'Não foi possível alterar a password.');
        return;
      }
      setState('done');
    } catch {
      setState('idle');
      setError('Não foi possível alterar a password. Tenta novamente.');
    }
  };

  if (!token) {
    return (
      <div className="surface-card rounded-lg p-4 flex flex-col gap-2 max-w-md">
        <p className="font-body text-body-sm text-muted">
          Este link não tem um token válido. Pede um novo email de recuperação.
        </p>
        <Link
          href="/forgot"
          className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start"
        >
          Pedir novo link
        </Link>
      </div>
    );
  }

  if (state === 'done') {
    return (
      <div className="surface-card rounded-lg p-4 flex flex-col gap-2 max-w-md">
        <p className="font-body text-body-sm text-muted">
          Password alterada. Já podes entrar com a nova password.
        </p>
        <Link
          href="/"
          className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start"
        >
          Ir para o focustime
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-md">
      <label className="flex flex-col gap-1">
        <span className="font-label text-[11px] text-muted">Nova password</span>
        <input
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
          autoComplete="new-password"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-label text-[11px] text-muted">Repetir password</span>
        <input
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
          autoComplete="new-password"
        />
      </label>

      <p className="font-body text-body-sm text-muted">
        Pelo menos {MIN_PASSWORD_LENGTH} caracteres.
      </p>

      <button
        type="submit"
        disabled={state === 'sending'}
        className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start disabled:opacity-60"
      >
        {state === 'sending' ? 'A guardar…' : 'Guardar password'}
      </button>

      {error && <p className="font-body text-body-sm text-accent">{error}</p>}

      <p className="font-body text-body-sm text-muted">
        O link expira?{' '}
        <Link href="/forgot" className="text-accent">
          Pede um novo
        </Link>
      </p>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <PageShell>
      <section className="flex flex-col gap-2 pt-1 max-w-2xl">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Nova password</h1>
        <p className="font-body text-body-lg text-muted">Escolhe a password que vais usar a partir de agora.</p>
      </section>

      <Suspense
        fallback={<div className="surface-card rounded-lg p-4 max-w-md font-body text-body-sm text-muted">A carregar…</div>}
      >
        <ResetForm />
      </Suspense>
    </PageShell>
  );
}
