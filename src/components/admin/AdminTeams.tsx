'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminNav } from '@/components/admin/AdminNav';

interface Team {
  id: string;
  name: string;
  hourlyRate: number | null;
  createdAt: string;
  owner: { id: string; email: string; name: string | null; tier: string };
  members: Array<{ id: string; userId: string; email: string; name: string | null; role: string; joinedAt: string }>;
  _count: { projects: number; clients: number; tasks: number; timerSessions: number };
}

export default function AdminTeams({ adminEmail }: { adminEmail: string }) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ pageSize: '100' });
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/admin/teams?${params.toString()}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível carregar as equipas.');
        return;
      }
      setTeams(body.teams ?? []);
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setLoading(false);
    }
  }, [q]);

  const removeMember = useCallback(async (teamId: string, memberId: string, memberEmail: string) => {
    const confirmMsg = `Tem a certeza que quer remover ${memberEmail} desta equipa?`;
    if (!window.confirm(confirmMsg)) return;

    setRemoving(memberId);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/teams/${teamId}/members/${memberId}`, {
        method: 'DELETE',
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body?.error ?? 'Não foi possível remover o membro.');
        return;
      }
      setMessage(`Membro ${memberEmail} removido com sucesso.`);
      void load();
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setRemoving(null);
    }
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Equipas</h1>
          <p className="font-body text-body-sm text-muted">Sessão de {adminEmail} · visão global das equipas</p>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="pill-track rounded-full px-3 py-2 font-label text-[11px] disabled:opacity-60">
          {loading ? 'A atualizar…' : 'Atualizar'}
        </button>
      </header>
      <AdminNav current="/admin/teams" />

      <div className="flex flex-wrap items-end gap-2 mb-4">
        <label className="flex flex-col gap-1">
          <span className="font-label text-[10px] text-muted">Pesquisar</span>
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="equipa, dono ou membro…"
            className="pill-track rounded-md px-3 py-2 font-body text-body-sm"
          />
        </label>
        <span className="font-label text-[10px] text-muted pb-2">{teams.length} equipa(s)</span>
      </div>

      {error && <p className="font-body text-body-sm text-[color:var(--accent)] mb-3">{error}</p>}
      {message && <p className="font-body text-body-sm text-[color:var(--success)] mb-3">{message}</p>}
      {loading ? (
        <p className="font-body text-body-sm text-muted">A carregar…</p>
      ) : teams.length === 0 ? (
        <p className="font-body text-body-sm text-muted">Sem equipas.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {teams.map((team) => (
            <section key={team.id} className="surface-card rounded-lg p-4 flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-headline text-headline-md">{team.name}</h2>
                  <p className="font-body text-body-sm text-muted">
                    Dono: {team.owner.email} · plano {team.owner.tier} · {team.members.length} membro(s)
                    {team.hourlyRate !== null ? ` · valor/hora equipa ${(team.hourlyRate / 100).toFixed(2)} €` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === team.id ? null : team.id)}
                  className="pill-track rounded-full px-3 py-1.5 font-label text-[10px]"
                >
                  {expanded === team.id ? 'Esconder membros' : 'Ver membros'}
                </button>
              </div>
              <div className="flex flex-wrap gap-3 font-label text-[10px] text-muted">
                <span>{team._count.clients} clientes</span>
                <span>{team._count.projects} projetos</span>
                <span>{team._count.tasks} tarefas</span>
                <span>{team._count.timerSessions} registos</span>
              </div>
              {expanded === team.id && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-body text-body-sm">
                    <thead className="font-label text-[10px] text-muted">
                      <tr>
                        <th className="p-2">Membro</th>
                        <th className="p-2">Papel</th>
                        <th className="p-2">Desde</th>
                        <th className="p-2">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {team.members.map((member) => (
                        <tr key={member.id} className="border-t border-[color:var(--border-subtle)]">
                          <td className="p-2">
                            {member.email}
                            {member.name ? <span className="text-muted"> · {member.name}</span> : null}
                          </td>
                          <td className="p-2">{member.role}</td>
                          <td className="p-2 text-muted">{new Date(member.joinedAt).toLocaleDateString('pt-PT')}</td>
                          <td className="p-2">
                            {member.role !== 'OWNER' && (
                              <button
                                type="button"
                                onClick={() => removeMember(team.id, member.id, member.email)}
                                disabled={removing === member.id || loading}
                                className="pill-track rounded-full px-2.5 py-1 font-label text-[10px] text-[color:var(--accent)] hover:bg-[color:var(--accent)] hover:text-white disabled:opacity-40"
                              >
                                {removing === member.id ? 'A remover…' : 'Remover'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
