'use client';

import { useState, type FormEvent } from 'react';
import { PageShell } from '@/components/ui/PageShell';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState('sending');
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      if (!res.ok) throw new Error('failed');
      setState('sent');
    } catch {
      setState('error');
    }
  };

  return (
    <PageShell>
      <section className="flex flex-col gap-2 pt-1 max-w-2xl">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Recuperar password</h1>
        <p className="font-body text-body-lg text-muted">
          Introduz o email da tua conta e enviamos-te um link para definires uma password nova.
        </p>
      </section>

      <form
        onSubmit={submit}
        className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-md"
      >
        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-muted">Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
            autoComplete="email"
            placeholder="tu@exemplo.com"
          />
        </label>

        <button
          type="submit"
          disabled={state === 'sending'}
          className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start disabled:opacity-60"
        >
          {state === 'sending' ? 'A enviar…' : 'Enviar link'}
        </button>

        {state === 'sent' && (
          <p className="font-body text-body-sm text-muted">
            Se existir uma conta com esse email, enviamos um link válido durante 60 minutos. Verifica
            também a pasta de spam.
          </p>
        )}
        {state === 'error' && (
          <p className="font-body text-body-sm text-accent">
            Não foi possível enviar o pedido. Tenta novamente.
          </p>
        )}
      </form>
    </PageShell>
  );
}
