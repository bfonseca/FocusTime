'use client';

import { useState } from 'react';

export function AccountPasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = async () => {
    setError(null);
    setSaved(false);
    if (newPassword.length < 8) {
      setError('A nova password tem de ter pelo menos 8 caracteres.');
      return;
    }
    if (newPassword !== confirm) {
      setError('A confirmação não coincide com a nova password.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/account/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ currentPassword: currentPassword || undefined, newPassword }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível alterar a password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-2xl">
      <div>
        <h2 className="font-title text-title-md">Alterar password</h2>
        <p className="font-body text-body-sm text-muted">Usa pelo menos 8 caracteres.</p>
      </div>
      <form
        className="flex flex-col gap-2 max-w-sm"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-muted">Password atual</span>
          <input type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-muted">Nova password</span>
          <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-muted">Confirmar nova password</span>
          <input type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
        </label>
        <div className="flex items-center gap-3 pt-1">
          <button type="submit" disabled={busy} className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60">
            {busy ? 'A guardar…' : 'Alterar password'}
          </button>
          {saved && <span className="font-body text-body-sm text-accent">Password alterada</span>}
        </div>
      </form>
      {error && <p className="font-body text-body-sm text-[color:var(--accent)]">{error}</p>}
    </section>
  );
}
