'use client';

import { useEffect, useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { PERMISSION_KEYS, normalizePermissions, type Permission, type TeamRole } from '@/lib/permissions';
import { PermissionChecklist } from './PermissionChecklist';
import { ROLE_LABELS, type TeamMemberDTO } from './types';

interface MemberRowProps {
  teamId: string;
  member: TeamMemberDTO;
  currentUserId: string;
  actorRole: TeamRole;
  actorPermissions: Set<Permission>;
  onChanged: () => Promise<void> | void;
}

const ALL_KEYS = new Set<Permission>(PERMISSION_KEYS);

export function MemberRow({
  teamId,
  member,
  currentUserId,
  actorRole,
  actorPermissions,
  onChanged,
}: MemberRowProps) {
  const isOwnerTarget = member.role === 'OWNER';
  const isSelf = member.userId === currentUserId;
  const isOwnerActor = actorRole === 'OWNER';

  const initialKey = normalizePermissions(member.permissions).join(',');
  const [draft, setDraft] = useState<Set<Permission>>(
    () => new Set(normalizePermissions(member.permissions))
  );
  const [savingPerms, setSavingPerms] = useState(false);
  const [savingRole, setSavingRole] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDraft(new Set(normalizePermissions(member.permissions)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member.id, initialKey]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [saved]);

  const canChangeRole =
    !isOwnerTarget &&
    !isSelf &&
    (isOwnerActor || (actorRole === 'ADMIN' && actorPermissions.has('team.roles')));

  const allowedKeys: Set<Permission> = isOwnerActor
    ? ALL_KEYS
    : actorRole === 'ADMIN' && actorPermissions.has('team.delegate')
      ? new Set(Array.from(actorPermissions))
      : new Set<Permission>();

  const canEditPermissions = !isOwnerTarget && !isSelf && allowedKeys.size > 0;

  const savedKey = normalizePermissions(member.permissions).sort().join(',');
  const draftKey = Array.from(draft).sort().join(',');
  const dirty = draftKey !== savedKey;

  const updateRole = async (role: 'ADMIN' | 'MEMBER') => {
    if (role === member.role) return;
    setSavingRole(true);
    setError(null);
    try {
      const res = await fetch(`/api/teams/${teamId}/members/${member.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? 'Não foi possível alterar o papel.');
        return;
      }
      await onChanged();
    } catch {
      setError('Não foi possível alterar o papel.');
    } finally {
      setSavingRole(false);
    }
  };

  const savePermissions = async () => {
    setSavingPerms(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/teams/${teamId}/members/${member.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ permissions: Array.from(draft) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? 'Não foi possível guardar as permissões.');
        return;
      }
      setSaved(true);
      await onChanged();
    } catch {
      setError('Não foi possível guardar as permissões.');
    } finally {
      setSavingPerms(false);
    }
  };

  const removeMember = async () => {
    const label = member.user.name || member.user.email;
    const question = isSelf
      ? 'Queres sair desta equipa?'
      : `Remover ${label} da equipa?`;
    if (!window.confirm(question)) return;
    setRemoving(true);
    setError(null);
    try {
      const res = await fetch(`/api/teams/${teamId}/members/${member.id}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? 'Não foi possível remover o membro.');
        return;
      }
      await onChanged();
    } catch {
      setError('Não foi possível remover o membro.');
    } finally {
      setRemoving(false);
    }
  };

  const canRemove = !isOwnerTarget;

  return (
    <li className="surface-card rounded-lg p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-label text-[13px]">
              {member.user.name || member.user.email}
              {isSelf && <span className="text-muted font-normal"> (tu)</span>}
            </p>
            <span className="pill-track rounded-full px-2.5 py-0.5 font-label text-[11px]">
              {ROLE_LABELS[member.role]}
            </span>
          </div>
          <p className="font-body text-body-sm text-muted break-all">{member.user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canChangeRole ? (
            <select
              aria-label={`Papel de ${member.user.name || member.user.email}`}
              className="rounded-md bg-[color:var(--bg-card-subtle)] border border-[color:var(--border-subtle)] px-2.5 py-1.5 font-body text-body-sm outline-none focus:border-[color:var(--accent)]"
              value={member.role === 'OWNER' ? 'MEMBER' : member.role}
              disabled={savingRole || removing}
              onChange={(event) => void updateRole(event.target.value as 'ADMIN' | 'MEMBER')}
            >
              <option value="MEMBER">{ROLE_LABELS.MEMBER}</option>
              <option value="ADMIN">{ROLE_LABELS.ADMIN}</option>
            </select>
          ) : null}

          {canRemove && (
            <button
              type="button"
              onClick={() => void removeMember()}
              disabled={removing}
              className="pill-track rounded-full px-3 py-1.5 font-label text-[12px] flex items-center gap-1.5 disabled:opacity-50 hover:opacity-80"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              {isSelf ? 'Sair' : 'Remover'}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="font-label text-[12px] text-muted">
            {isOwnerTarget
              ? 'O Administrador tem sempre todas as permissões.'
              : isSelf
                ? 'As tuas permissões são geridas pelo Administrador ou Gestor.'
                : 'Permissões deste membro'}
          </p>
          {canEditPermissions && (
            <button
              type="button"
              onClick={() => void savePermissions()}
              disabled={savingPerms || !dirty}
              className="btn-accent rounded-full px-3 py-1.5 font-label text-[12px] flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {savingPerms ? 'A guardar…' : 'Guardar permissões'}
            </button>
          )}
        </div>

        <PermissionChecklist
          selected={draft}
          allowed={canEditPermissions ? allowedKeys : new Set<Permission>()}
          disabled={!canEditPermissions}
          allChecked={isOwnerTarget}
          onChange={setDraft}
        />
      </div>

      {saved && (
        <p className="font-body text-body-sm text-accent flex items-center gap-1">
          <Check className="w-3.5 h-3.5" aria-hidden="true" /> Permissões guardadas
        </p>
      )}
      {error && <p className="font-body text-body-sm text-accent">{error}</p>}
    </li>
  );
}
