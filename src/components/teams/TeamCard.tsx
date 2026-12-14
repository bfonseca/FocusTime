'use client';

import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Save, UserPlus, Users } from 'lucide-react';
import { effectivePermissions, normalizePermissions } from '@/lib/permissions';
import { MemberRow } from './MemberRow';
import { ROLE_LABELS, type TeamDTO } from './types';

interface TeamCardProps {
  team: TeamDTO;
  currentUserId: string;
  onChanged: () => Promise<void> | void;
}

export function TeamCard({ team, currentUserId, onChanged }: TeamCardProps) {
  const actorMember = team.members.find((member) => member.userId === currentUserId);
  const actorRole = actorMember?.role ?? 'MEMBER';
  const actorPermissions = effectivePermissions(actorRole, actorMember?.permissions);
  const isOwnerActor = actorRole === 'OWNER';
  const canManage = isOwnerActor || actorPermissions.has('team.manage');

  const memberLimit = team.memberLimit;
  const noTeamPlan = memberLimit === 0;
  const unlimited = memberLimit === -1;
  const used = team.members.length;
  const placesLabel = unlimited ? `${used} / ilimitado` : `${used} / ${memberLimit} lugares`;
  const atLimit = !unlimited && !noTeamPlan && used >= memberLimit;

  const [name, setName] = useState(team.name);
  const [hourlyRate, setHourlyRate] = useState(
    team.hourlyRate != null ? (team.hourlyRate / 100).toFixed(2) : ''
  );
  const [savingTeam, setSavingTeam] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [teamSaved, setTeamSaved] = useState(false);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'MEMBER' | 'ADMIN'>('MEMBER');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSaved, setInviteSaved] = useState<string | null>(null);

  useEffect(() => {
    setName(team.name);
    setHourlyRate(team.hourlyRate != null ? (team.hourlyRate / 100).toFixed(2) : '');
  }, [team.id, team.name, team.hourlyRate]);

  useEffect(() => {
    if (!teamSaved) return;
    const timer = setTimeout(() => setTeamSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [teamSaved]);

  useEffect(() => {
    if (!inviteSaved) return;
    const timer = setTimeout(() => setInviteSaved(null), 3500);
    return () => clearTimeout(timer);
  }, [inviteSaved]);

  const saveTeam = async (event: React.FormEvent) => {
    event.preventDefault();
    setTeamError(null);
    setTeamSaved(false);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setTeamError('O nome da equipa é obrigatório.');
      return;
    }

    let hourlyRateCents: number | null = null;
    const rawRate = hourlyRate.trim().replace(',', '.');
    if (rawRate !== '') {
      const parsed = Number(rawRate);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setTeamError('Valor/hora inválido.');
        return;
      }
      hourlyRateCents = Math.round(parsed * 100);
    }

    setSavingTeam(true);
    try {
      const res = await fetch(`/api/teams/${team.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmedName, hourlyRate: hourlyRateCents }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTeamError(json.error ?? 'Não foi possível guardar a equipa.');
        return;
      }
      setTeamSaved(true);
      await onChanged();
    } catch {
      setTeamError('Não foi possível guardar a equipa.');
    } finally {
      setSavingTeam(false);
    }
  };

  const inviteMember = async (event: React.FormEvent) => {
    event.preventDefault();
    setInviteError(null);
    setInviteSaved(null);
    const email = inviteEmail.trim();
    if (!email) {
      setInviteError('Indica o email do membro a convidar.');
      return;
    }
    setInviting(true);
    try {
      const res = await fetch(`/api/teams/${team.id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, role: inviteRole }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setInviteError(json.error ?? 'Não foi possível convidar o membro.');
        return;
      }
      setInviteEmail('');
      setInviteRole('MEMBER');
      setInviteSaved('Membro adicionado à equipa.');
      await onChanged();
    } catch {
      setInviteError('Não foi possível convidar o membro.');
    } finally {
      setInviting(false);
    }
  };

  if (!actorMember) return null;

  return (
    <section className="surface-card rounded-lg p-4 md:p-5 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-muted" aria-hidden="true" />
            <h2 className="font-title text-title-md">{team.name}</h2>
          </div>
          <p className="font-body text-body-sm text-muted">
            Administrador: {team.owner.name || team.owner.email} · O teu papel:{' '}
            {ROLE_LABELS[actorRole]}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="pill-track rounded-full px-3 py-1 font-label text-[12px]">
            {placesLabel}
          </span>
          <span className="font-body text-[11px] text-muted">
            {unlimited
              ? 'Plano Equipas+: lugares ilimitados'
              : 'O administrador conta como 1 lugar'}
          </span>
        </div>
      </div>

      {noTeamPlan && (
        <p className="flex items-start gap-2 font-body text-body-sm text-accent">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          O plano do administrador não inclui equipas. A gestão da equipa está indisponível.
        </p>
      )}

      {/* Dados da equipa */}
      <form onSubmit={(event) => void saveTeam(event)} className="flex flex-col gap-3">
        <h3 className="font-label text-[12px] text-muted uppercase tracking-wide">Dados da equipa</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px]">Nome da equipa</span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={!canManage || noTeamPlan}
              maxLength={200}
              className="w-full rounded-md bg-[color:var(--bg-card-subtle)] border border-[color:var(--border-subtle)] px-3 py-2 font-body text-body-sm outline-none focus:border-[color:var(--accent)] disabled:opacity-60"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[12px]">Valor/hora (€)</span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="Ex.: 35.00"
              value={hourlyRate}
              onChange={(event) => setHourlyRate(event.target.value)}
              disabled={!canManage || noTeamPlan}
              className="w-full rounded-md bg-[color:var(--bg-card-subtle)] border border-[color:var(--border-subtle)] px-3 py-2 font-body text-body-sm outline-none focus:border-[color:var(--accent)] disabled:opacity-60"
            />
          </label>
        </div>
        {canManage && !noTeamPlan && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={savingTeam}
              className="btn-accent rounded-full px-4 py-2 font-label text-[12px] flex items-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              {savingTeam ? 'A guardar…' : 'Guardar dados'}
            </button>
            {teamSaved && (
              <span className="font-body text-body-sm text-accent flex items-center gap-1">
                <Check className="w-3.5 h-3.5" aria-hidden="true" /> Guardado
              </span>
            )}
            {teamError && <span className="font-body text-body-sm text-accent">{teamError}</span>}
          </div>
        )}
        {!canManage && teamError && (
          <p className="font-body text-body-sm text-accent">{teamError}</p>
        )}
      </form>

      {/* Convidar membro */}
      {canManage && !noTeamPlan && (
        <form onSubmit={(event) => void inviteMember(event)} className="flex flex-col gap-3">
          <h3 className="font-label text-[12px] text-muted uppercase tracking-wide">Convidar membro</h3>
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_160px_auto] gap-3 sm:items-end">
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px]">Email</span>
              <input
                type="email"
                required
                placeholder="nome@exemplo.com"
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                disabled={inviting || atLimit}
                className="w-full rounded-md bg-[color:var(--bg-card-subtle)] border border-[color:var(--border-subtle)] px-3 py-2 font-body text-body-sm outline-none focus:border-[color:var(--accent)] disabled:opacity-60"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px]">Papel</span>
              <select
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value as 'MEMBER' | 'ADMIN')}
                disabled={inviting || atLimit}
                className="w-full rounded-md bg-[color:var(--bg-card-subtle)] border border-[color:var(--border-subtle)] px-2.5 py-2 font-body text-body-sm outline-none focus:border-[color:var(--accent)] disabled:opacity-60"
              >
                <option value="MEMBER">{ROLE_LABELS.MEMBER}</option>
                {isOwnerActor && <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>}
              </select>
            </label>
            <button
              type="submit"
              disabled={inviting || atLimit}
              className="btn-accent rounded-full px-4 py-2 font-label text-[12px] flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              {inviting ? 'A convidar…' : 'Convidar'}
            </button>
          </div>
          {atLimit && (
            <p className="font-body text-body-sm text-accent">
              Limite de lugares do plano atingido ({used}/{memberLimit}). Faz upgrade para Equipas+
              para adicionar mais membros.
            </p>
          )}
          {inviteSaved && (
            <p className="font-body text-body-sm text-accent flex items-center gap-1">
              <Check className="w-3.5 h-3.5" aria-hidden="true" /> {inviteSaved}
            </p>
          )}
          {inviteError && <p className="font-body text-body-sm text-accent">{inviteError}</p>}
        </form>
      )}

      {/* Membros */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-label text-[12px] text-muted uppercase tracking-wide">
            Membros ({used})
          </h3>
        </div>
        <ul className="flex flex-col gap-3">
          {team.members.map((member) => (
            <MemberRow
              key={member.id}
              teamId={team.id}
              member={member}
              currentUserId={currentUserId}
              actorRole={actorRole}
              actorPermissions={actorPermissions}
              onChanged={onChanged}
            />
          ))}
        </ul>
      </div>

      {normalizePermissions(actorMember.permissions).length > 0 && !isOwnerActor && (
        <p className="font-body text-[11px] text-muted">
          Tens {normalizePermissions(actorMember.permissions).length} permissões atribuídas.
        </p>
      )}
    </section>
  );
}
