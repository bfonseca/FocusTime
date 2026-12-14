'use client';

import { useState } from 'react';
import { setSessionUser } from '@/lib/use-session';

export function DeleteAccountCard() {
  const [confirm, setConfirm] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (confirm !== 'APAGAR') {
      setError('Escreve APAGAR para confirmar.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ confirm, password: password || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? 'Não foi possível apagar a conta.');
        return;
      }
      setSessionUser(null);
      window.location.href = '/';
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-2xl border border-[color:var(--accent)]/30">
      <div>
        <h2 className="font-title text-title-md">Apagar conta</h2>
        <p className="font-body text-body-sm text-muted">
          A conta e os dados pessoais são removidos da aplicação e guardados num arquivo
          isolado durante 12 meses. Durante esse prazo podes recuperar a conta entrando com o
          email e a password atuais. A subscrição ativa é cancelada e o email fica livre para
          um novo registo. Se criares uma conta nova com o mesmo email, serás questionado
          sobre o que fazer à conta antiga.
        </p>
        <p className="font-body text-body-sm text-muted mt-1">
          Se fores administrador de uma equipa com outros membros, transfere ou remove os
          membros antes de apagar a conta.
        </p>
      </div>

      <label className="flex flex-col gap-1">
        <span className="font-label text-[11px] text-muted">Password atual (se aplicável)</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          className="pill-track rounded-md px-3 py-2 font-body text-body-sm w-full max-w-sm"
        />
      </label>

      <label className="flex flex-col gap-1">
        <span className="font-label text-[11px] text-muted">Escreve APAGAR para confirmar</span>
        <input
          type="text"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          className="pill-track rounded-md px-3 py-2 font-body text-body-sm w-full max-w-sm"
        />
      </label>

      {error && (
        <p role="alert" className="font-body text-body-sm text-[color:var(--accent)]">
          {error}
        </p>
      )}

      <div>
        <button
          type="button"
          disabled={busy || confirm !== 'APAGAR'}
          onClick={() => void submit()}
          className="rounded-full px-4 py-2 font-label text-[11px] border border-[color:var(--accent)] text-[color:var(--accent)] disabled:opacity-40"
        >
          {busy ? 'A apagar…' : 'Apagar conta definitivamente'}
        </button>
      </div>
    </section>
  );
}
