'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AdminPageHeader,
  AdminToolbar,
  AdminTable,
  StatusBadge,
  ConfirmDialog,
  EmptyState,
  Notice,
  useAdmin,
} from '@/components/admin/ui';

interface Team {
  id: string;
  name: string;
  hourlyRate: number | null;
  createdAt: string;
  owner: { id: string; email: string; name: string | null; tier: string };
  members: Array<{
    id: string;
    userId: string;
    email: string;
    name: string | null;
    role: string;
    joinedAt: string;
  }>;
  _count: { projects: number; clients: number; tasks: number; timerSessions: number };
}

interface MemberRef {
  teamId: string;
  memberId: string;
  email: string;
}

export default function AdminTeams() {
  const { adminEmail } = useAdmin();
  const [teams, setTeams] = useState<Team[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<MemberRef | null>(null);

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
      await load();
    } catch {
      setError('Sem ligação ao servidor.');
    } finally {
      setRemoving(null);
      setConfirmRemove(null);
    }
  }, [load]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={[
          { label: 'Pessoas e receita', href: '/admin/users' },
          { label: 'Equipas', href: '/admin/teams' },
        ]}
        title="Equipas"
        description={`Sessão de ${adminEmail} · visão global das equipas`}
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="admin-btn"
          >
            {loading ? 'A atualizar…' : 'Atualizar'}
          </button>
        }
      />

      {error && (
        <Notice tone="error" className="mb-3" onDismiss={() => setError(null)}>
          {error}
        </Notice>
      )}
      {message && (
        <Notice tone="success" className="mb-3" onDismiss={() => setMessage(null)}>
          {message}
        </Notice>
      )}

      <AdminToolbar
        search={
          <input
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="equipa, dono ou membro…"
            aria-label="Pesquisar equipas"
            className="admin-input"
          />
        }
        meta={<span className="font-body text-body-sm text-muted">{teams.length} equipa(s)</span>}
      />

      {loading ? (
        <p className="font-body text-body-sm text-muted py-6">A carregar equipas…</p>
      ) : teams.length === 0 ? (
        <EmptyState title="Sem equipas" description="Não existem equipas com os filtros atuais." />
      ) : (
        <div className="flex flex-col gap-3">
          {teams.map((team) => (
            <section key={team.id} className="surface-card rounded-lg p-4 flex flex-col gap-3 min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-headline text-headline-md break-words">{team.name}</h2>
                  <p className="font-body text-body-sm text-muted break-words">
                    Dono: {team.owner.email} · plano {team.owner.tier} · {team.members.length}{' '}
                    membro(s)
                    {team.hourlyRate !== null
                      ? ` · valor/hora equipa ${(team.hourlyRate / 100).toFixed(2)} €`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === team.id ? null : team.id)}
                  className="admin-btn admin-btn--sm"
                  aria-expanded={expanded === team.id}
                >
                  {expanded === team.id ? 'Esconder membros' : 'Ver membros'}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge tone="neutral">{team.owner.tier}</StatusBadge>
                <span className="font-label text-[10px] text-muted">
                  {team._count.clients} clientes
                </span>
                <span className="font-label text-[10px] text-muted">
                  {team._count.projects} projetos
                </span>
                <span className="font-label text-[10px] text-muted">
                  {team._count.tasks} tarefas
                </span>
                <span className="font-label text-[10px] text-muted">
                  {team._count.timerSessions} registos
                </span>
              </div>
              {expanded === team.id && (
                <AdminTable
                  rows={team.members}
                  columns={[
                    {
                      key: 'member',
                      header: 'Membro',
                      cardLabel: 'Membro',
                      render: (member) => (
                        <span className="font-body text-body-sm break-all">
                          {member.email}
                          {member.name ? (
                            <span className="text-muted"> · {member.name}</span>
                          ) : null}
                        </span>
                      ),
                    },
                    {
                      key: 'role',
                      header: 'Papel',
                      cardLabel: 'Papel',
                      render: (member) => (
                        <StatusBadge tone={member.role === 'OWNER' ? 'info' : 'neutral'}>
                          {member.role}
                        </StatusBadge>
                      ),
                    },
                    {
                      key: 'joinedAt',
                      header: 'Desde',
                      cardLabel: 'Desde',
                      render: (member) => (
                        <span className="font-body text-body-sm text-muted">
                          {new Date(member.joinedAt).toLocaleDateString('pt-PT')}
                        </span>
                      ),
                    },
                    {
                      key: 'actions',
                      header: 'Ações',
                      cardLabel: 'Ações',
                      render: (member) =>
                        member.role !== 'OWNER' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmRemove({
                                teamId: team.id,
                                memberId: member.id,
                                email: member.email,
                              })
                            }
                            disabled={removing === member.id || loading}
                            className="admin-btn admin-btn--danger admin-btn--sm"
                          >
                            {removing === member.id ? 'A remover…' : 'Remover'}
                          </button>
                        ) : (
                          <span className="font-body text-body-sm text-muted">—</span>
                        ),
                    },
                  ]}
                  rowKey={(member) => member.id}
                  cardBreakpoint="md"
                />
              )}
            </section>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title="Remover membro"
        description={
          confirmRemove
            ? `Tem a certeza que quer remover ${confirmRemove.email} desta equipa?`
            : ''
        }
        confirmLabel="Remover"
        loading={Boolean(confirmRemove && removing === confirmRemove.memberId)}
        onConfirm={() => {
          if (confirmRemove) {
            void removeMember(
              confirmRemove.teamId,
              confirmRemove.memberId,
              confirmRemove.email
            );
          }
        }}
        onCancel={() => {
          if (!removing) setConfirmRemove(null);
        }}
      />
    </div>
  );
}
