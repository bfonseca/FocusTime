'use client';

import { useEffect, useState } from 'react';

interface Profile {
  email: string;
  name: string | null;
  hourlyRate: number | null;
}

export function AccountProfileForm() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch('/api/account/profile', { cache: 'no-store', credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        setProfile(data);
        setName(data.name ?? '');
        setRate(data.hourlyRate === null || data.hourlyRate === undefined ? '' : (data.hourlyRate / 100).toString().replace('.', ','));
      })
      .catch(() => setError('Não foi possível carregar o perfil.'));
  }, []);

  const save = async () => {
    setError(null);
    setSaved(false);
    setBusy(true);
    try {
      if (rate.trim() !== '' && !/^\d+(?:[.,]\d{1,2})?$/.test(rate.trim())) {
        setError('Valor/hora inválido (ex.: 25 ou 25,50).');
        return;
      }
      const cents = rate.trim() === '' ? null : Math.round(Number(rate.trim().replace(',', '.')) * 100);
      const res = await fetch('/api/account/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name: name.trim() === '' ? null : name.trim(), hourlyRate: cents }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível guardar.');
        return;
      }
      setProfile(body);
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
        <h2 className="font-title text-title-md">Perfil</h2>
        <p className="font-body text-body-sm text-muted">
          O valor/hora do utilizador é opcional e, quando definido, sobrepõe-se aos valores de
          cliente, projeto, tarefa e equipa nos relatórios.
        </p>
      </div>
      {profile && (
        <div className="flex flex-col gap-2 max-w-sm">
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Email</span>
            <input value={profile.email} readOnly className="pill-track rounded-md px-3 py-2 font-body text-body-sm opacity-70" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Nome</span>
            <input value={name} onChange={(event) => setName(event.target.value)} className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Valor/hora (€ por hora, opcional)</span>
            <input value={rate} onChange={(event) => setRate(event.target.value)} placeholder="ex.: 25,00" className="pill-track rounded-md px-3 py-2 font-body text-body-sm" />
          </label>
          <div className="flex items-center gap-3 pt-1">
            <button type="button" disabled={busy} onClick={() => void save()} className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60">
              {busy ? 'A guardar…' : 'Guardar perfil'}
            </button>
            {saved && <span className="font-body text-body-sm text-accent">Guardado</span>}
          </div>
        </div>
      )}
      {error && <p className="font-body text-body-sm text-[color:var(--accent)]">{error}</p>}
    </section>
  );
}
