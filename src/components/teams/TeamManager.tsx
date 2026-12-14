'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Users } from 'lucide-react';
import { TeamCard } from './TeamCard';
import type { TeamsResponse } from './types';

export function TeamManager() {
  const [data, setData] = useState<TeamsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/teams', { cache: 'no-store' });
      if (res.status === 401) {
        setUnauthenticated(true);
        setData(null);
        return;
      }
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? 'Não foi possível carregar as equipas.');
        return;
      }
      setData(json as TeamsResponse);
      setError(null);
      setUnauthenticated(false);
    } catch {
      setError('Não foi possível carregar as equipas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const createTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateError(null);
    const name = newName.trim();
    if (!name) {
      setCreateError('O nome da equipa é obrigatório.');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch('/api/teams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateError(json.error ?? 'Não foi possível criar a equipa.');
        return;
      }
      setNewName('');
      await load();
    } catch {
      setCreateError('Não foi possível criar a equipa.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <header className="flex flex-col gap-1 pt-1">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Equipas</h1>
        <p className="font-body text-body-lg text-muted">
          Gere membros, papéis e permissões da tua equipa.
        </p>
      </header>

      {loading && (
        <p className="font-body text-body-sm text-muted">A carregar equipas…</p>
      )}

      {!loading && unauthenticated && (
        <div className="surface-card rounded-lg p-4 flex flex-col gap-2 max-w-md">
          <p className="font-body text-body-sm text-muted">
            Entra na tua conta para veres e gerires a tua equipa.
          </p>
          <Link href="/" className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start">
            Entrar
          </Link>
        </div>
      )}

      {!loading && !unauthenticated && error && (
        <div className="surface-card rounded-lg p-4 max-w-2xl">
          <p className="font-body text-body-sm text-accent">{error}</p>
        </div>
      )}

      {!loading && !unauthenticated && data && (
        <>
          {data.teams.length === 0 && !data.canCreateTeam && (
            <div className="surface-card rounded-lg p-4 flex flex-col gap-2 max-w-2xl">
              <p className="font-body text-body-sm flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <span>
                  O teu plano atual não inclui equipas. Faz upgrade para{' '}
                  <strong>Equipas</strong> (até 5 membros, incluindo o administrador) ou{' '}
                  <strong>Equipas+</strong> (membros ilimitados) para criares e gerires uma equipa.
                </span>
              </p>
              <Link
                href="/pricing"
                className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start"
              >
                Ver planos
              </Link>
            </div>
          )}

          {data.canCreateTeam && data.teams.length === 0 && (
            <form
              onSubmit={(event) => void createTeam(event)}
              className="surface-card rounded-lg p-4 flex flex-col gap-3 max-w-2xl"
            >
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-muted" aria-hidden="true" />
                <h2 className="font-title text-title-md">Criar equipa</h2>
              </div>
              <p className="font-body text-body-sm text-muted">
                Vais ser o Administrador da equipa e ocupas 1 lugar
                {data.planLimit > 0 ? ` de ${data.planLimit}` : ''}.
              </p>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                <label className="flex flex-col gap-1 flex-1">
                  <span className="font-label text-[12px]">Nome da equipa</span>
                  <input
                    type="text"
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    placeholder="Ex.: Equipa de Design"
                    maxLength={200}
                    disabled={creating}
                    className="w-full rounded-md bg-[color:var(--bg-card-subtle)] border border-[color:var(--border-subtle)] px-3 py-2 font-body text-body-sm outline-none focus:border-[color:var(--accent)] disabled:opacity-60"
                  />
                </label>
                <button
                  type="submit"
                  disabled={creating}
                  className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-50"
                >
                  {creating ? 'A criar…' : 'Criar equipa'}
                </button>
              </div>
              {createError && <p className="font-body text-body-sm text-accent">{createError}</p>}
            </form>
          )}

          {data.teams.map((team) => (
            <TeamCard key={team.id} team={team} currentUserId={data.user.id} onChanged={load} />
          ))}
        </>
      )}
    </div>
  );
}
