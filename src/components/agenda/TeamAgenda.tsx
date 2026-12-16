'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Lock,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import { formatDurationLabel, type ScheduleNotificationPrefs } from '@/lib/schedule-core';
import { inputClass } from '@/components/management/ui';
import type {
  AdvisorProposal,
  AdvisorResponse,
  ScheduleBlock,
  TeamMemberSchedule,
  TeamOption,
  TeamScheduleResponse,
} from '@/components/agenda/types';
import { Select } from '@/components/ui/Select';
import { ModalPortal } from '@/components/ui/ModalPortal';

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}
function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}
function startOfWeekMonday(date: Date): Date {
  const day = startOfLocalDay(date);
  const dow = day.getDay();
  return addDays(day, dow === 0 ? -6 : 1 - dow);
}
function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function toDateTimeLocal(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}
function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-PT', { weekday: 'short', day: '2-digit', month: '2-digit' });
}
function roleLabel(role: string): string {
  if (role === 'OWNER') return 'Administrador';
  if (role === 'ADMIN') return 'Gestor';
  return 'Membro';
}

interface EditableProposal extends AdvisorProposal {
  selected: boolean;
  startLocal: string;
  endLocal: string;
}

interface TeamSettingsState {
  schedulePrivacy: 'BUSY' | 'DETAILS';
  notifications: ScheduleNotificationPrefs;
}

function TeamSettingsModal({
  team,
  onClose,
  onSaved,
}: {
  team: TeamScheduleResponse['team'];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [privacy, setPrivacy] = useState<'BUSY' | 'DETAILS'>(team.schedulePrivacy);
  const [inApp, setInApp] = useState(team.scheduleNotifications?.inApp ?? true);
  const [email, setEmail] = useState(team.scheduleNotifications?.email ?? false);
  const [reminderMinutes, setReminderMinutes] = useState(
    String(team.scheduleNotifications?.reminderMinutes ?? 10)
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/schedule/team', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          teamId: team.id,
          schedulePrivacy: privacy,
          scheduleNotifications: {
            inApp,
            email,
            reminderMinutes: Number(reminderMinutes) || 10,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? 'Não foi possível guardar as definições.');
      onSaved('Definições de agenda da equipa guardadas.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar as definições.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalPortal>
    <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-black/40 p-2 sm:p-3" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="surface-card rounded-xl w-full max-w-lg max-h-[calc(100dvh-1rem)] overflow-y-auto p-4 flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md">Definições da equipa</h2>
            <p className="font-body text-body-sm text-muted">{team.name}</p>
          </div>
          <button type="button" onClick={onClose} className="pill-track rounded-full p-2" aria-label="Fechar">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        {error && <p className="font-body text-body-sm text-accent">{error}</p>}
        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-muted">Privacidade da agenda da equipa</span>
          <select value={privacy} onChange={(e) => setPrivacy(e.target.value as 'BUSY' | 'DETAILS')} className={inputClass}>
            <option value="BUSY">Ocupado (sem detalhes) — predefinição</option>
            <option value="DETAILS">Detalhes visíveis para a equipa</option>
          </select>
          <span className="font-body text-[11px] text-muted">
            Mesmo em “Ocupado”, os blocos marcados individualmente como “Detalhes visíveis” só mostram detalhes se este nível permitir.
          </span>
        </label>
        <div className="rounded-md border border-[color:var(--border-subtle)] p-3 flex flex-col gap-2">
          <p className="font-label text-[11px] text-muted">Lembretes por omissão da equipa</p>
          <div className="flex flex-wrap gap-4 items-center">
            <label className="flex items-center gap-2 font-body text-body-sm">
              <input type="checkbox" checked={inApp} onChange={(e) => setInApp(e.target.checked)} />
              Na aplicação
            </label>
            <label className="flex items-center gap-2 font-body text-body-sm">
              <input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />
              Por email
            </label>
            <label className="flex items-center gap-2 font-body text-body-sm">
              Antecedência
              <select value={reminderMinutes} onChange={(e) => setReminderMinutes(e.target.value)} className={`${inputClass} w-24`}>
                {[5, 10, 15, 20, 30, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="font-body text-[11px] text-muted">
            Cada membro pode sobrepor estas preferências nas suas definições pessoais.
          </p>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="pill-track rounded-full px-4 py-2 font-label text-[11px]">
            Cancelar
          </button>
          <button type="button" onClick={() => void save()} disabled={saving} className="btn-accent rounded-full px-4 py-2 font-label text-[11px] inline-flex items-center gap-1.5 disabled:opacity-60">
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            {saving ? 'A guardar…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
    </ModalPortal>
  );
}

export function TeamAgenda({
  teams,
  teamsLoading,
  initialTeamId,
  anchor,
  view,
  onNotice,
  onError,
}: {
  teams: TeamOption[];
  teamsLoading: boolean;
  initialTeamId: string;
  anchor: Date;
  view: 'day' | 'week';
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [teamId, setTeamId] = useState(initialTeamId);
  const [teamData, setTeamData] = useState<TeamScheduleResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [advisorLoading, setAdvisorLoading] = useState(false);
  const [advisorWarnings, setAdvisorWarnings] = useState<string[]>([]);
  const [proposals, setProposals] = useState<EditableProposal[]>([]);
  const [applying, setApplying] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);

  useEffect(() => {
    if (!settingsOpen && !advisorOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setSettingsOpen(false);
      setAdvisorOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen, advisorOpen]);

  useEffect(() => {
    if (!teamId && teams.length > 0) setTeamId(teams[0].id);
  }, [teamId, teams]);

  const range = useMemo(() => {
    if (view === 'day') {
      const from = startOfLocalDay(anchor);
      return { from, to: addDays(from, 1) };
    }
    const from = startOfWeekMonday(anchor);
    return { from, to: addDays(from, 7) };
  }, [anchor, view]);

  const loadTeam = useCallback(async () => {
    if (!teamId) return;
    setLoading(true);
    setLocalError(null);
    try {
      const params = new URLSearchParams({
        teamId,
        from: range.from.toISOString(),
        to: range.to.toISOString(),
      });
      const res = await fetch(`/api/schedule/team?${params.toString()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload) throw new Error(payload?.error ?? 'Não foi possível carregar a agenda da equipa.');
      setTeamData(payload as TeamScheduleResponse);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Não foi possível carregar a agenda da equipa.';
      setLocalError(message);
      onError(message);
    } finally {
      setLoading(false);
    }
  }, [teamId, range, onError]);

  useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const team = teamData?.team;
  const canManage = Boolean(team?.canManage);

  const requestAdvice = async () => {
    if (!teamId || !teamData) return;
    setAdvisorLoading(true);
    setLocalError(null);
    onError('');
    try {
      const from = new Date(Math.max(Date.now(), range.from.getTime()));
      const to = range.to.getTime() > from.getTime() ? range.to : addDays(from, 7);
      const res = await fetch('/api/schedule/advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          teamId,
          from: from.toISOString(),
          to: to.toISOString(),
        }),
      });
      const payload = (await res.json().catch(() => null)) as (AdvisorResponse & { error?: string }) | null;
      if (!res.ok || !payload) throw new Error(payload?.error ?? 'Não foi possível gerar sugestões.');
      setProposals(
        (payload.proposals ?? []).map((p) => ({
          ...p,
          selected: true,
          startLocal: toDateTimeLocal(p.startAt),
          endLocal: toDateTimeLocal(p.endAt),
        }))
      );
      setAdvisorWarnings(payload.warnings ?? []);
      setAdvisorOpen(true);
      if ((payload.proposals ?? []).length === 0) {
        onNotice('O conselheiro não encontrou novas propostas para este período.');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Não foi possível gerar sugestões.');
    } finally {
      setAdvisorLoading(false);
    }
  };

  const applyProposals = async () => {
    const selected = proposals.filter((p) => p.selected);
    if (selected.length === 0) {
      setLocalError('Seleciona pelo menos uma sugestão.');
      return;
    }
    for (const p of selected) {
      const s = new Date(p.startLocal);
      const e = new Date(p.endLocal);
      if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e <= s) {
        setLocalError(`Horário inválido na sugestão de ${p.taskName}.`);
        return;
      }
    }
    setApplying(true);
    setLocalError(null);
    try {
      const res = await fetch('/api/schedule/advisor/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          teamId,
          proposals: selected.map((p) => ({
            taskId: p.taskId,
            title: p.taskName,
            memberId: p.memberId,
            startAt: new Date(p.startLocal).toISOString(),
            endAt: new Date(p.endLocal).toISOString(),
            type: 'TASK',
          })),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error ?? 'Não foi possível aplicar as sugestões.');
      onNotice(`${payload?.applied ?? selected.length} bloco(s) criado(s) a partir das sugestões.`);
      setProposals([]);
      setAdvisorWarnings([]);
      setAdvisorOpen(false);
      await loadTeam();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Não foi possível aplicar as sugestões.');
    } finally {
      setApplying(false);
    }
  };

  const visibleDays = useMemo(() => {
    const days: Date[] = [];
    let cursor = startOfLocalDay(range.from);
    while (cursor < range.to) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [range]);

  if (teamsLoading) {
    return <div className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">A carregar equipas…</div>;
  }
  if (teams.length === 0) {
    return (
      <div className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">
        Não pertences a nenhuma equipa. Cria uma equipa em Equipa para usar a planificação em conjunto.
      </div>
    );
  }
  if (!teamId) {
    return <div className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">Seleciona uma equipa.</div>;
  }

  const memberById = new Map<string, TeamMemberSchedule>();
  for (const member of teamData?.members ?? []) memberById.set(member.id, member);

  return (
    <div className="flex flex-col gap-4">
      <div className="surface-card rounded-lg p-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 min-w-0">
          <span className="font-label text-[11px] text-muted shrink-0">Equipa</span>
          <Select
            value={teamId}
            onChange={(next) => {
              setTeamId(next);
              setTeamData(null);
              setProposals([]);
            }}
            className="w-56"
            options={teams.map((t) => ({ value: t.id, label: t.name }))}
            aria-label="Selecionar equipa"
          />
        </label>
        {team && (
          <span className="pill-track rounded-full px-2.5 py-1 font-label text-[10px] inline-flex items-center gap-1">
            <Lock className="w-3 h-3" aria-hidden="true" />
            {team.schedulePrivacy === 'BUSY' ? 'Privacidade: Ocupado (predefinição)' : 'Privacidade: Detalhes visíveis'}
          </span>
        )}
        <div className="flex flex-wrap gap-2 ml-auto">
          {canManage && (
            <>
              <button
                type="button"
                onClick={() => void requestAdvice()}
                disabled={advisorLoading || loading}
                className="btn-accent rounded-full px-3 py-2 font-label text-[11px] inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                {advisorLoading ? 'A consultar…' : 'Pedir sugestões ao conselheiro'}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="pill-track rounded-full px-3 py-2 font-label text-[11px] inline-flex items-center gap-1.5"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                Definições da equipa
              </button>
            </>
          )}
          <button type="button" onClick={() => void loadTeam()} className="pill-track rounded-full px-3 py-2 font-label text-[11px]">
            Atualizar
          </button>
        </div>
      </div>

      {localError && <p className="font-body text-body-sm text-accent">{localError}</p>}

      {advisorWarnings.length > 0 && (
        <div className="surface-card rounded-lg p-3 flex flex-col gap-1">
          <p className="font-label text-[11px] text-amber-700 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            Avisos do conselheiro
          </p>
          <ul className="list-disc pl-5 font-body text-body-sm text-muted flex flex-col gap-0.5">
            {advisorWarnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {loading && !teamData ? (
        <div className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">A carregar agenda da equipa…</div>
      ) : !teamData ? null : (
        <>
          {!teamData.team.canView && (
            <div className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">
              Não tens permissão para ver a agenda desta equipa. Pede ao administrador/gestor a permissão “Ver agenda da equipa”.
            </div>
          )}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {teamData.members.map((member) => {
              const pct =
                member.capacitySeconds > 0
                  ? Math.min(100, Math.round((member.plannedSeconds / member.capacitySeconds) * 100))
                  : 0;
              const memberBlocks = member.blocks.filter((block) => {
                const s = new Date(block.startAt);
                const e = new Date(block.endAt);
                return e > range.from && s < range.to;
              });
              const grouped = visibleDays
                .map((day) => {
                  const dayStart = day.getTime();
                  const dayEnd = addDays(day, 1).getTime();
                  const items = memberBlocks.filter((b) => {
                    const s = new Date(b.startAt).getTime();
                    const e = new Date(b.endAt).getTime();
                    return e > dayStart && s < dayEnd;
                  });
                  return { day, items };
                })
                .filter((group) => group.items.length > 0);
              return (
                <section key={member.id} className="surface-card rounded-lg p-3 flex flex-col gap-2">
                  <header className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-[14px] break-words">{member.name}</p>
                      <p className="font-body text-[11px] text-muted">
                        {roleLabel(member.role)} · {member.email}
                      </p>
                    </div>
                    <span className={`pill-track rounded-full px-2 py-0.5 font-label text-[10px] ${member.overCapacity ? 'text-amber-700 bg-amber-500/15' : ''}`}>
                      {member.overCapacity ? 'Sobrecarga' : 'Capacidade OK'}
                    </span>
                  </header>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between font-body text-[11px] text-muted">
                      <span>Planeado {formatDurationLabel(member.plannedSeconds)}</span>
                      <span>Capacidade {formatDurationLabel(member.capacitySeconds)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-black/10 overflow-hidden">
                      <div className={`h-full rounded-full ${member.overCapacity ? 'bg-amber-500' : 'bg-[color:var(--accent)]'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <p className="font-mono text-[10px] text-muted">
                      Real {formatDurationLabel(member.actualSeconds)} · {memberBlocks.length} bloco(s)
                    </p>
                  </div>
                  {grouped.length === 0 ? (
                    <p className="font-body text-[12px] text-muted">Sem blocos neste período.</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {grouped.map(({ day, items }) => (
                        <div key={day.toISOString()} className="flex flex-col gap-1">
                          <p className="font-label text-[10px] uppercase tracking-wide text-muted">{formatDay(day.toISOString())}</p>
                          <ul className="flex flex-col gap-1">
                            {items.map((block: ScheduleBlock) => (
                              <li
                                key={block.id}
                                className="rounded-md border border-[color:var(--border-subtle)] px-2 py-1.5 flex flex-wrap items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="font-body text-[12px] break-words">
                                    <span className="font-mono text-muted">{formatTime(block.startAt)}–{formatTime(block.endAt)}</span>{' '}
                                    {block.masked ? <span className="italic text-muted">Ocupado</span> : block.title}
                                  </p>
                                  {!block.masked && (block.projectName || block.clientName) && (
                                    <p className="font-body text-[10px] text-muted">
                                      {[block.projectName, block.clientName].filter(Boolean).join(' · ')}
                                    </p>
                                  )}
                                </div>
                                {block.masked && (
                                  <span className="pill-track rounded-full px-2 py-0.5 font-label text-[9px] text-muted inline-flex items-center gap-1">
                                    <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                    Ocupado
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}

      {settingsOpen && teamData && (
        <TeamSettingsModal
          team={teamData.team}
          onClose={() => setSettingsOpen(false)}
          onSaved={(message) => {
            setSettingsOpen(false);
            onNotice(message);
            void loadTeam();
          }}
        />
      )}

      {advisorOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-black/40 p-2 sm:p-3" role="dialog" aria-modal="true" onClick={() => setAdvisorOpen(false)}>
          <div className="surface-card rounded-xl w-full max-w-3xl max-h-[calc(100dvh-1rem)] overflow-y-auto p-4 flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-accent" aria-hidden="true" />
                  Sugestões do conselheiro
                </h2>
                <p className="font-body text-body-sm text-muted">
                  Revê, altera o membro ou o horário e aplica apenas o que quiseres. Nada é gravado até confirmares.
                </p>
              </div>
              <button type="button" onClick={() => setAdvisorOpen(false)} className="pill-track rounded-full p-2" aria-label="Fechar">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {advisorWarnings.length > 0 && (
              <ul className="list-disc pl-5 font-body text-body-sm text-amber-700 flex flex-col gap-0.5">
                {advisorWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
            {proposals.length === 0 ? (
              <p className="font-body text-body-sm text-muted">Sem propostas.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[color:var(--border-subtle)]">
                {proposals.map((proposal, index) => (
                  <li key={proposal.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-2">
                    <div className="flex flex-wrap items-start gap-2">
                      <input
                        type="checkbox"
                        checked={proposal.selected}
                        onChange={(e) =>
                          setProposals((prev) =>
                            prev.map((p, i) => (i === index ? { ...p, selected: e.target.checked } : p))
                          )
                        }
                        aria-label={`Selecionar sugestão ${proposal.taskName}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-[13px] break-words">{proposal.taskName}</p>
                        <p className="font-body text-[11px] text-muted">
                          {[proposal.projectName, formatDurationLabel(proposal.durationSeconds)].filter(Boolean).join(' · ')}
                        </p>
                        <p className="font-body text-[11px] text-muted">{proposal.reason}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[10px] text-muted">Membro</span>
                        <select
                          value={proposal.memberId}
                          onChange={(e) =>
                            setProposals((prev) =>
                              prev.map((p, i) => (i === index ? { ...p, memberId: e.target.value } : p))
                            )
                          }
                          className={inputClass}
                        >
                          {(teamData?.members ?? []).map((member) => (
                            <option key={member.id} value={member.id}>
                              {member.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[10px] text-muted">Início</span>
                        <input
                          type="datetime-local"
                          value={proposal.startLocal}
                          onChange={(e) =>
                            setProposals((prev) =>
                              prev.map((p, i) => (i === index ? { ...p, startLocal: e.target.value } : p))
                            )
                          }
                          className={inputClass}
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[10px] text-muted">Fim</span>
                        <input
                          type="datetime-local"
                          value={proposal.endLocal}
                          onChange={(e) =>
                            setProposals((prev) =>
                              prev.map((p, i) => (i === index ? { ...p, endLocal: e.target.value } : p))
                            )
                          }
                          className={inputClass}
                        />
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdvisorOpen(false)} className="pill-track rounded-full px-4 py-2 font-label text-[11px]">
                Fechar
              </button>
              {proposals.length > 0 && (
                <button
                  type="button"
                  onClick={() => void applyProposals()}
                  disabled={applying || proposals.filter((p) => p.selected).length === 0}
                  className="btn-accent rounded-full px-4 py-2 font-label text-[11px] inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                  {applying
                    ? 'A aplicar…'
                    : `Aplicar ${proposals.filter((p) => p.selected).length} selecionada${
                        proposals.filter((p) => p.selected).length === 1 ? '' : 's'
                      }`}
                </button>
              )}
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
