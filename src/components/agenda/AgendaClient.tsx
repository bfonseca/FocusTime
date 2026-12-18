'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderKanban,
  Pencil,
  Play,
  Plus,
  Settings2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useSessionUser } from '@/lib/use-session';
import { useTaskTimers } from '@/lib/task-timers';
import {
  formatDurationLabel,
  type WorkDay,
  type WorkWeek,
  type WorkWindow,
} from '@/lib/schedule-core';
import { LoginRequired, Notice, inputClass } from '@/components/management/ui';
import { NotificationBell } from '@/components/ui/NotificationBell';
import { ModalPortal } from '@/components/ui/ModalPortal';
import { TaskEstimateBar } from '@/components/ui/ProgressEstimateBar';
import { TeamAgenda } from '@/components/agenda/TeamAgenda';
import type {
  PlanBlockType,
  PlanBlockVisibility,
  ScheduleBlock,
  ScheduleResponse,
  ScheduleSettingsData,
  ScheduleTask,
  TeamOption,
} from '@/components/agenda/types';

const HOUR_HEIGHT = 64;
const WEEK_HOUR_HEIGHT = 44;
const DEFAULT_START_HOUR = 7;
const DEFAULT_END_HOUR = 22;
const DAY_KEYS: WorkDay[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABELS: Record<WorkDay, string> = {
  mon: 'Seg',
  tue: 'Ter',
  wed: 'Qua',
  thu: 'Qui',
  fri: 'Sex',
  sat: 'Sáb',
  sun: 'Dom',
};
const TYPE_LABELS: Record<PlanBlockType, string> = {
  TASK: 'Tarefa',
  MEETING: 'Reunião',
  FOCUS: 'Foco',
  BREAK: 'Pausa',
  PERSONAL: 'Pessoal',
  ROUTINE: 'Rotina',
  UNAVAILABLE: 'Indisponível',
};
const TYPE_COLORS: Record<PlanBlockType, string> = {
  TASK: '#6366f1',
  MEETING: '#0ea5e9',
  FOCUS: '#8b5cf6',
  BREAK: '#22c55e',
  PERSONAL: '#f59e0b',
  ROUTINE: '#14b8a6',
  UNAVAILABLE: '#64748b',
};
const RECURRENCE_OPTIONS = [
  { value: '', label: 'Não repetir' },
  { value: 'DAILY', label: 'Todos os dias' },
  { value: 'WEEKDAYS', label: 'Dias úteis' },
  { value: 'WEEKLY', label: 'Semanalmente' },
  { value: 'CUSTOM:1,2,3,4,5', label: 'Personalizado (seg–sex)' },
  { value: 'CUSTOM:1,3,5', label: 'Personalizado (seg, qua, sex)' },
  { value: 'CUSTOM:0,6', label: 'Personalizado (fim de semana)' },
];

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
  const dow = day.getDay(); // 0 dom
  const diff = dow === 0 ? -6 : 1 - dow;
  return addDays(day, diff);
}
function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}
function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function toDateTimeLocal(value: string | Date): string {
  const d = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}
function fromDateTimeLocal(value: string): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}
function formatTime(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
}
function formatDayNumber(date: Date): string {
  return date.toLocaleDateString('pt-PT', { day: '2-digit', month: 'short' });
}
function formatDateLong(date: Date): string {
  return date.toLocaleDateString('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}
function formatDueLabel(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
function snapDate(date: Date, minutesStep = 15): Date {
  const step = minutesStep * 60000;
  return new Date(Math.floor(date.getTime() / step) * step);
}
function ceilSnapDate(date: Date, minutesStep = 15): Date {
  const step = minutesStep * 60000;
  return new Date(Math.ceil(date.getTime() / step) * step);
}
function taskRemainingSeconds(task: ScheduleTask): number {
  const estimate = task.estimatedSeconds && task.estimatedSeconds > 0 ? task.estimatedSeconds : 3600;
  const planned = task.plannedSecondsInRange || 0;
  return Math.max(1800, Math.min(estimate - planned, 4 * 3600));
}
function nextWeekdayDate(date: Date): Date {
  const next = addDays(date, 1);
  while (next.getDay() === 0 || next.getDay() === 6) next.setDate(next.getDate() + 1);
  return next;
}

interface BlockModalState {
  mode: 'create' | 'edit';
  block?: ScheduleBlock;
  prefill?: {
    startAt?: Date;
    endAt?: Date;
    taskId?: string;
    title?: string;
    type?: PlanBlockType;
  };
}

interface BlockModalProps {
  state: BlockModalState;
  tasks: ScheduleTask[];
  settings: ScheduleSettingsData;
  onClose: () => void;
  onSaved: (message: string) => void;
  onStartTimer?: (block: ScheduleBlock) => void;
}

function BlockModal({
  state,
  tasks,
  settings,
  onClose,
  onSaved,
  onStartTimer,
}: BlockModalProps) {
  const block = state.block;
  const prefill = state.prefill;
  const initialStart = block ? new Date(block.startAt) : prefill?.startAt ?? new Date();
  const initialEnd = block
    ? new Date(block.endAt)
    : prefill?.endAt ?? new Date(initialStart.getTime() + settings.defaultBlockMinutes * 60000);
  const [title, setTitle] = useState(block?.title ?? prefill?.title ?? '');
  const [notes, setNotes] = useState(block?.notes ?? '');
  const [type, setType] = useState<PlanBlockType>(block?.type ?? prefill?.type ?? 'TASK');
  const [taskId, setTaskId] = useState(block?.taskId ?? prefill?.taskId ?? '');
  const [startLocal, setStartLocal] = useState(toDateTimeLocal(initialStart));
  const [endLocal, setEndLocal] = useState(toDateTimeLocal(initialEnd));
  const [visibility, setVisibility] = useState<PlanBlockVisibility>(block?.visibility ?? 'BUSY');
  const [recurrenceRule, setRecurrenceRule] = useState(block?.recurrenceRule ?? '');
  const [recurrenceUntil, setRecurrenceUntil] = useState(
    block?.recurrenceUntil ? toDateTimeLocal(block.recurrenceUntil).slice(0, 10) : ''
  );
  const [scope, setScope] = useState<'single' | 'series'>('single');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const selectedTask = tasks.find((t) => t.id === taskId) ?? null;

  const chooseTask = (nextId: string) => {
    setTaskId(nextId);
    const t = tasks.find((item) => item.id === nextId);
    if (t && !title.trim()) setTitle(t.name);
    if (t && state.mode === 'create') {
      const start = fromDateTimeLocal(startLocal);
      if (start) {
        const duration = Math.min(120, Math.max(30, Math.round(taskRemainingSeconds(t) / 60)));
        setEndLocal(toDateTimeLocal(new Date(start.getTime() + duration * 60000)));
      }
    }
  };

  const save = async () => {
    const start = fromDateTimeLocal(startLocal);
    const end = fromDateTimeLocal(endLocal);
    if (!start || !end || end.getTime() <= start.getTime()) {
      setError('A hora de fim tem de ser posterior à hora de início.');
      return;
    }
    if (!title.trim() && !selectedTask) {
      setError('Indica um título ou escolhe uma tarefa.');
      return;
    }
    if (state.mode === 'create' && recurrenceRule && !recurrenceUntil) {
      setError('Indica a data-limite da recorrência.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        title: title.trim() || selectedTask?.name || TYPE_LABELS[type],
        notes: notes.trim() || null,
        type,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        allDay: false,
        taskId: taskId || null,
        projectId: selectedTask?.projectId ?? null,
        visibility,
      };
      if (state.mode === 'create') {
        payload.recurrenceRule = recurrenceRule || null;
        payload.recurrenceUntil = recurrenceUntil
          ? new Date(`${recurrenceUntil}T23:59:59`).toISOString()
          : null;
      }
      const url = state.mode === 'edit' && block ? `/api/schedule/${block.id}` : '/api/schedule';
      const res = await fetch(url, {
        method: state.mode === 'edit' ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(
          state.mode === 'edit' ? { ...payload, scope } : payload
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? 'Não foi possível guardar o bloco.');
      onSaved(state.mode === 'edit' ? 'Bloco atualizado.' : 'Bloco criado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar o bloco.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!block) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/schedule/${block.id}?scope=${scope}`,
        { method: 'DELETE', credentials: 'include' }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? 'Não foi possível eliminar o bloco.');
      onSaved(scope === 'series' ? 'Blocos futuros eliminados.' : 'Bloco eliminado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível eliminar o bloco.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-black/40 p-2 sm:p-3" role="dialog" aria-modal="true" onClick={onClose}>
        <div className="surface-card rounded-xl w-full max-w-xl max-h-[calc(100dvh-1rem)] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-2 shrink-0">
            <h2 className="font-headline text-headline-md">
              {state.mode === 'edit' ? 'Editar bloco' : 'Novo bloco'}
            </h2>
            <button type="button" onClick={onClose} className="pill-track rounded-full p-2" aria-label="Fechar">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="overflow-y-auto px-4 pb-3 flex flex-col gap-3 min-h-0">
            {error && <p className="font-body text-body-sm text-accent">{error}</p>}

            <div className="grid grid-cols-2 gap-2 sm:gap-3">
              <label className="col-span-2 flex flex-col gap-1">
                <span className="font-label text-[11px] text-muted">Título</span>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={selectedTask?.name ?? 'Ex.: Preparar relatório'}
                  maxLength={200}
                  className={inputClass}
                />
              </label>
              <label className="col-span-2 flex flex-col gap-1 min-w-0">
                <span className="font-label text-[11px] text-muted">Tarefa (opcional)</span>
                <select value={taskId} onChange={(e) => chooseTask(e.target.value)} className={`${inputClass} min-w-0`}>
                  <option value="">Sem tarefa</option>
                  {tasks.map((task) => (
                    <option key={task.id} value={task.id}>
                      {task.name}
                      {task.projectName ? ` — ${task.projectName}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-[11px] text-muted">Tipo</span>
                <select value={type} onChange={(e) => setType(e.target.value as PlanBlockType)} className={`${inputClass} min-w-0`}>
                  {(Object.keys(TYPE_LABELS) as PlanBlockType[]).map((key) => (
                    <option key={key} value={key}>
                      {TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-[11px] text-muted">Visibilidade na equipa</span>
                <select value={visibility} onChange={(e) => setVisibility(e.target.value as PlanBlockVisibility)} className={`${inputClass} min-w-0`}>
                  <option value="BUSY">Ocupado (sem detalhes)</option>
                  <option value="DETAILS">Detalhes visíveis</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-[11px] text-muted">Início</span>
                <input
                  type="datetime-local"
                  value={startLocal}
                  onChange={(e) => {
                    const prevStart = fromDateTimeLocal(startLocal);
                    const prevEnd = fromDateTimeLocal(endLocal);
                    const nextStart = fromDateTimeLocal(e.target.value);
                    setStartLocal(e.target.value);
                    if (prevStart && prevEnd && nextStart) {
                      const duration = prevEnd.getTime() - prevStart.getTime();
                      setEndLocal(toDateTimeLocal(new Date(nextStart.getTime() + Math.max(duration, 15 * 60000))));
                    }
                  }}
                  className={`${inputClass} min-w-0`}
                />
              </label>
              <label className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-[11px] text-muted">Fim</span>
                <input type="datetime-local" value={endLocal} onChange={(e) => setEndLocal(e.target.value)} className={`${inputClass} min-w-0`} />
              </label>
              {state.mode === 'create' ? (
                <>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] text-muted">Repetir</span>
                    <select value={recurrenceRule} onChange={(e) => setRecurrenceRule(e.target.value)} className={`${inputClass} min-w-0`}>
                      {RECURRENCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {recurrenceRule && (
                    <label className="flex flex-col gap-1 min-w-0">
                      <span className="font-label text-[11px] text-muted">Repetir até</span>
                      <input type="date" value={recurrenceUntil} onChange={(e) => setRecurrenceUntil(e.target.value)} className={`${inputClass} min-w-0`} />
                    </label>
                  )}
                </>
              ) : (
                block?.seriesId && (
                  <label className="col-span-2 flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] text-muted">Aplicar alteração</span>
                    <select value={scope} onChange={(e) => setScope(e.target.value as 'single' | 'series')} className={`${inputClass} min-w-0`}>
                      <option value="single">Apenas este bloco</option>
                      <option value="series">Este e os próximos</option>
                    </select>
                  </label>
                )
              )}
              <label className="col-span-2 flex flex-col gap-1">
                <span className="font-label text-[11px] text-muted">Notas</span>
                <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} resize-y`} />
              </label>
            </div>

            {state.mode === 'edit' && block?.seriesId && confirmDelete && (
              <div className="rounded-md p-2 bg-amber-500/10 font-body text-body-sm">
                <p className="mb-2">Este bloco faz parte de uma série. O que queres eliminar?</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void remove()} disabled={saving} className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]">
                    Apenas este bloco
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScope('series');
                      void remove();
                    }}
                    disabled={saving}
                    className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]"
                  >
                    Este e os próximos
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(false)} disabled={saving} className="pill-track rounded-full px-3 py-1.5 font-label text-[11px]">
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t border-[color:var(--border-subtle)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              {state.mode === 'edit' && block?.taskId && !block.taskCompleted && onStartTimer && (
                <button
                  type="button"
                  onClick={() => {
                    onStartTimer(block);
                    onClose();
                  }}
                  className="btn-accent rounded-full px-3 py-2 font-label text-[11px] inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Iniciar contagem
                </button>
              )}
              {state.mode === 'edit' && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(true);
                  }}
                  className="pill-track rounded-full px-3 py-2 font-label text-[11px] inline-flex items-center gap-1.5 text-accent"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Eliminar
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2 ml-auto">
              {state.mode === 'edit' && confirmDelete && !block?.seriesId && (
                <button
                  type="button"
                  onClick={() => void remove()}
                  disabled={saving}
                  className="btn-accent rounded-full px-4 py-2 font-label text-[11px]"
                >
                  Confirmar eliminação
                </button>
              )}
              <button type="button" onClick={onClose} className="pill-track rounded-full px-4 py-2 font-label text-[11px]">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="btn-accent rounded-full px-4 py-2 font-label text-[11px] inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                {saving ? 'A guardar…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

function AvailabilityModal({
  settings,
  onClose,
  onSaved,
}: {
  settings: ScheduleSettingsData;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [workWeek, setWorkWeek] = useState<WorkWeek>(() => {
    const copy = {} as WorkWeek;
    for (const day of DAY_KEYS) {
      copy[day] = (settings.workWeek?.[day] ?? []).map((w) => ({ ...w }));
    }
    return copy;
  });
  const [timezone, setTimezone] = useState(settings.timezone || 'Europe/Lisbon');
  const [bufferMinutes, setBufferMinutes] = useState(String(settings.bufferMinutes ?? 5));
  const [defaultBlockMinutes, setDefaultBlockMinutes] = useState(String(settings.defaultBlockMinutes ?? 60));
  const [notifInApp, setNotifInApp] = useState(settings.notifications?.inApp ?? true);
  const [notifEmail, setNotifEmail] = useState(settings.notifications?.email ?? false);
  const [reminderMinutes, setReminderMinutes] = useState(String(settings.notifications?.reminderMinutes ?? 10));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateDay = (day: WorkDay, windows: WorkWindow[]) => {
    setWorkWeek((prev) => ({ ...prev, [day]: windows }));
  };
  const toggleDay = (day: WorkDay) => {
    setWorkWeek((prev) => ({
      ...prev,
      [day]: prev[day].length > 0 ? [] : [{ start: '09:00', end: '18:00' }],
    }));
  };
  const addWindow = (day: WorkDay) => {
    setWorkWeek((prev) => ({
      ...prev,
      [day]: [...prev[day], { start: '13:00', end: '18:00' }].slice(0, 6),
    }));
  };
  const updateWindow = (day: WorkDay, index: number, patch: Partial<WorkWindow>) => {
    updateDay(
      day,
      workWeek[day].map((w, i) => (i === index ? { ...w, ...patch } : w))
    );
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/schedule/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          timezone: timezone.trim(),
          workWeek,
          bufferMinutes: Number(bufferMinutes) || 0,
          defaultBlockMinutes: Number(defaultBlockMinutes) || 60,
          notifications: {
            inApp: notifInApp,
            email: notifEmail,
            reminderMinutes: Number(reminderMinutes) || 10,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? 'Não foi possível guardar a disponibilidade.');
      onSaved('Disponibilidade e notificações guardadas.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar a disponibilidade.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-black/40 p-2 sm:p-3" role="dialog" aria-modal="true" onClick={onClose}>
        <div className="surface-card rounded-xl w-full max-w-2xl max-h-[calc(100dvh-1rem)] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-2 shrink-0">
            <div>
              <h2 className="font-headline text-headline-md">Disponibilidade e notificações</h2>
              <p className="font-body text-body-sm text-muted">
                Define as tuas horas de trabalho para o cálculo de capacidade e os lembretes dos blocos.
              </p>
            </div>
            <button type="button" onClick={onClose} className="pill-track rounded-full p-2" aria-label="Fechar">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="overflow-y-auto px-4 pb-3 flex flex-col gap-3 min-h-0">
            {error && <p className="font-body text-body-sm text-accent">{error}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Fuso horário</span>
            <input value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="Europe/Lisbon" className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Buffer entre blocos (min)</span>
            <input type="number" min={0} max={60} value={bufferMinutes} onChange={(e) => setBufferMinutes(e.target.value)} className={inputClass} />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-muted">Duração padrão (min)</span>
            <input type="number" min={15} max={480} step={15} value={defaultBlockMinutes} onChange={(e) => setDefaultBlockMinutes(e.target.value)} className={inputClass} />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <p className="font-label text-[11px] text-muted">Horário semanal</p>
          {DAY_KEYS.map((day) => {
            const windows = workWeek[day] ?? [];
            const enabled = windows.length > 0;
            return (
              <div key={day} className="rounded-md border border-[color:var(--border-subtle)] p-2 flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleDay(day)}
                    aria-pressed={enabled}
                    className={`rounded-full px-3 py-1 font-label text-[11px] ${enabled ? 'btn-accent' : 'pill-track text-muted'}`}
                  >
                    {DAY_LABELS[day]}
                  </button>
                  <span className="font-body text-[12px] text-muted">{enabled ? `${windows.length} janela(s)` : 'Descanso'}</span>
                  {enabled && (
                    <button type="button" onClick={() => addWindow(day)} className="pill-track rounded-full px-2 py-1 font-label text-[10px] ml-auto">
                      + janela
                    </button>
                  )}
                </div>
                {enabled &&
                  windows.map((w, index) => (
                    <div key={`${day}-${index}`} className="flex flex-wrap items-center gap-2">
                      <input type="time" value={w.start} onChange={(e) => updateWindow(day, index, { start: e.target.value })} className={`${inputClass} w-28`} />
                      <span className="text-muted">–</span>
                      <input type="time" value={w.end} onChange={(e) => updateWindow(day, index, { end: e.target.value })} className={`${inputClass} w-28`} />
                      <button
                        type="button"
                        onClick={() => updateDay(day, windows.filter((_, i) => i !== index))}
                        className="pill-track rounded-full p-1.5"
                        aria-label={`Remover janela de ${DAY_LABELS[day]}`}
                      >
                        <X className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
              </div>
            );
          })}
        </div>

        <div className="rounded-md border border-[color:var(--border-subtle)] p-3 flex flex-col gap-2">
          <p className="font-label text-[11px] text-muted">Lembretes de agenda</p>
          <div className="flex flex-wrap gap-4 items-center">
            <label className="flex items-center gap-2 font-body text-body-sm">
              <input type="checkbox" checked={notifInApp} onChange={(e) => setNotifInApp(e.target.checked)} />
              Na aplicação
            </label>
            <label className="flex items-center gap-2 font-body text-body-sm">
              <input type="checkbox" checked={notifEmail} onChange={(e) => setNotifEmail(e.target.checked)} />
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
            O lembrete é enviado antes do início de cada bloco. O gestor/administrador pode definir valores por omissão da equipa.
          </p>
        </div>
          </div>

          <div className="shrink-0 border-t border-[color:var(--border-subtle)] px-4 py-3 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="pill-track rounded-full px-4 py-2 font-label text-[11px]">
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              className="btn-accent rounded-full px-4 py-2 font-label text-[11px] inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              {saving ? 'A guardar…' : 'Guardar'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

interface DayLayout {
  block: ScheduleBlock;
  startMs: number;
  endMs: number;
  lane: number;
  lanes: number;
}

function layoutBlocksForDay(blocks: ScheduleBlock[], dayStart: Date, dayEnd: Date): DayLayout[] {
  const startMs = dayStart.getTime();
  const endMs = dayEnd.getTime();
  const items = blocks
    .map((block) => {
      const s = Math.max(startMs, new Date(block.startAt).getTime());
      const e = Math.min(endMs, new Date(block.endAt).getTime());
      return { block, startMs: s, endMs: e };
    })
    .filter((item) => Number.isFinite(item.startMs) && Number.isFinite(item.endMs) && item.endMs > item.startMs)
    .sort((a, b) => a.startMs - b.startMs || b.endMs - a.endMs);
  const laneEnds: number[] = [];
  const placed = items.map((item) => {
    let lane = laneEnds.findIndex((end) => end <= item.startMs);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(item.endMs);
    } else {
      laneEnds[lane] = item.endMs;
    }
    return { ...item, lane, lanes: 1 };
  });
  const lanes = Math.max(1, laneEnds.length);
  return placed.map((item) => ({ ...item, lanes }));
}

export function AgendaClient() {
  const sessionUser = useSessionUser();
  const router = useRouter();
  const [anchor, setAnchor] = useState<Date | null>(null);
  const [today, setToday] = useState<Date | null>(null);
  const [view, setView] = useState<'day' | 'week'>('day');
  const [tab, setTab] = useState<'me' | 'team'>('me');
  const [data, setData] = useState<ScheduleResponse | null>(null);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [modal, setModal] = useState<BlockModalState | null>(null);
  const [availabilityOpen, setAvailabilityOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [taskQuery, setTaskQuery] = useState('');
  const [taskProjectFilter, setTaskProjectFilter] = useState('');
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragGhost, setDragGhost] = useState<{ taskId: string; name: string } | null>(null);
  const [dragPreview, setDragPreview] = useState<{
    dayIso: string;
    top: number;
    label: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [startingBlockId, setStartingBlockId] = useState<string | null>(null);
  const draggingRef = useRef<string | null>(null);
  const tasksListRef = useRef<HTMLUListElement | null>(null);
  const dragGhostRef = useRef<HTMLDivElement | null>(null);
  const dragPreviewRef = useRef<{ dayIso: string; top: number; label: string } | null>(null);
  const dragPreviewKeyRef = useRef('');
  const touchDragRef = useRef<{
    taskId: string;
    identifier: number;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    if (!modal && !availabilityOpen && !reviewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setModal(null);
      setAvailabilityOpen(false);
      setReviewOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [modal, availabilityOpen, reviewOpen]);

  useEffect(() => {
    const now = new Date();
    setAnchor(startOfLocalDay(now));
    setToday(startOfLocalDay(now));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const range = useMemo(() => {
    if (!anchor) return null;
    if (view === 'day') {
      const from = startOfLocalDay(anchor);
      return { from, to: addDays(from, 1) };
    }
    const from = startOfWeekMonday(anchor);
    return { from, to: addDays(from, 7) };
  }, [anchor, view]);

  const visibleDays = useMemo(() => {
    if (!range) return [];
    const days: Date[] = [];
    let cursor = startOfLocalDay(range.from);
    while (cursor < range.to) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [range]);

  const load = useCallback(
    async (silent = false) => {
      if (!range) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          from: range.from.toISOString(),
          to: range.to.toISOString(),
        });
        const res = await fetch(`/api/schedule?${params.toString()}`, {
          cache: 'no-store',
          credentials: 'include',
        });
        const payload = await res.json().catch(() => null);
        if (!res.ok || !payload) {
          throw new Error(payload?.error ?? 'Não foi possível carregar a agenda.');
        }
        setData(payload as ScheduleResponse);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Não foi possível carregar a agenda.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range]
  );

  useEffect(() => {
    if (sessionUser) void load();
  }, [sessionUser, load]);

  useEffect(() => {
    if (!sessionUser) return;
    setTeamsLoading(true);
    fetch('/api/teams', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : { teams: [] }))
      .then((payload) => {
        const list = (payload?.teams ?? []) as Array<{
          id: string;
          name: string;
          members?: Array<{ userId?: string; user?: { id?: string }; role?: string; permissions?: string[] }>;
        }>;
        const options = list.map((team) => {
          const membership = team.members?.find(
            (m) => (m.userId ?? m.user?.id) === sessionUser.id
          );
          const perms = Array.isArray(membership?.permissions) ? membership?.permissions ?? [] : [];
          const canManage = membership?.role === 'OWNER' || perms.includes('schedule.manage');
          const canView = canManage || perms.includes('schedule.view');
          return { id: team.id, name: team.name, canManage, canView };
        });
        setTeams(options);
      })
      .catch(() => setTeams([]))
      .finally(() => setTeamsLoading(false));
  }, [sessionUser]);

  const tasks = data?.tasks ?? [];
  const settings = data?.settings;
  const blocks = data?.blocks ?? [];

  const projectOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const task of tasks) {
      if (!map.has(task.projectId)) map.set(task.projectId, task.projectName ?? 'Sem projeto');
    }
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  }, [tasks]);

  useEffect(() => {
    if (taskProjectFilter && !projectOptions.some((project) => project.id === taskProjectFilter)) {
      setTaskProjectFilter('');
    }
  }, [projectOptions, taskProjectFilter]);

  const filteredTasks = useMemo(() => {
    const q = taskQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (taskProjectFilter && task.projectId !== taskProjectFilter) return false;
      if (!q) return true;
      return (
        task.name.toLowerCase().includes(q) ||
        (task.projectName ?? '').toLowerCase().includes(q) ||
        (task.clientName ?? '').toLowerCase().includes(q)
      );
    });
  }, [tasks, taskQuery, taskProjectFilter]);

  const hourRange = useMemo(() => {
    let startHour = DEFAULT_START_HOUR;
    let endHour = DEFAULT_END_HOUR;
    for (const block of blocks) {
      const s = new Date(block.startAt);
      const e = new Date(block.endAt);
      const sHour = s.getHours();
      const eHour = e.getHours() + (e.getMinutes() > 0 ? 1 : 0);
      startHour = Math.min(startHour, sHour);
      endHour = Math.max(endHour, eHour);
    }
    return { startHour: Math.max(0, startHour), endHour: Math.min(24, endHour) };
  }, [blocks]);

  const goPrev = () => {
    if (!anchor) return;
    setAnchor(addDays(anchor, view === 'day' ? -1 : -7));
  };
  const goNext = () => {
    if (!anchor) return;
    setAnchor(addDays(anchor, view === 'day' ? 1 : 7));
  };
  const goToday = () => {
    const now = startOfLocalDay(new Date());
    setAnchor(now);
    setToday(now);
  };

  const openCreate = (prefill?: BlockModalState['prefill']) => {
    setModal({ mode: 'create', prefill });
  };

  // Arrasto por toque (mobile/tablet): manter premido e arrastar a tarefa para
  // a timeline. No desktop mantém-se o drag-and-drop HTML5 acima.
  useEffect(() => {
    const listEl = tasksListRef.current;
    if (!listEl) return;

    const computeDrop = (x: number, y: number, taskIdOverride?: string) => {
      const state = touchDragRef.current;
      const taskId = taskIdOverride ?? state?.taskId;
      if (!taskId) return null;
      const task = tasks.find((item) => item.id === taskId) ?? null;
      const columns = document.querySelectorAll<HTMLElement>('[data-agenda-day]');
      for (const column of Array.from(columns)) {
        const rect = column.getBoundingClientRect();
        if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;
        const dayStartMs = Date.parse(column.dataset.agendaDay ?? '');
        const hourHeight = Number(column.dataset.agendaHourHeight);
        const startHour = Number(column.dataset.agendaStartHour);
        if (!Number.isFinite(dayStartMs) || !Number.isFinite(hourHeight) || !Number.isFinite(startHour)) {
          continue;
        }
        const yClamped = Math.min(Math.max(y - rect.top, 0), rect.height);
        const minutesFromStart = (yClamped / hourHeight) * 60;
        const raw = new Date(dayStartMs + (startHour * 60 + minutesFromStart) * 60000);
        const start = snapDate(raw, 15);
        const duration = task
          ? Math.min(120, Math.max(30, Math.round(taskRemainingSeconds(task) / 60)))
          : settings?.defaultBlockMinutes ?? 60;
        const end = new Date(start.getTime() + duration * 60000);
        const top = Math.max(
          0,
          ((start.getTime() - dayStartMs) / 3600000 - startHour) * hourHeight
        );
        return {
          dayStartMs,
          start,
          end,
          task,
          top,
          label: `${formatTime(start)}–${formatTime(end)}`,
        };
      }
      return null;
    };

    const publishPreview = (result: ReturnType<typeof computeDrop>) => {
      if (!result) {
        if (dragPreviewRef.current) {
          dragPreviewRef.current = null;
          dragPreviewKeyRef.current = '';
          setDragPreview(null);
        }
        return;
      }
      const key = `${result.dayStartMs}-${result.top.toFixed(1)}-${result.label}`;
      if (dragPreviewKeyRef.current === key) return;
      dragPreviewKeyRef.current = key;
      const next = {
        dayIso: new Date(result.dayStartMs).toISOString(),
        top: result.top,
        label: result.label,
      };
      dragPreviewRef.current = next;
      setDragPreview(next);
    };

    const setGhostPosition = (x: number, y: number) => {
      const ghost = dragGhostRef.current;
      if (!ghost) return;
      ghost.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -115%)`;
    };

    let pressTimer: number | null = null;
    let raf = 0;
    let lastPoint = { x: 0, y: 0 };

    const clearPressTimer = () => {
      if (pressTimer !== null) {
        window.clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    const stopDrag = (cancelled: boolean) => {
      clearPressTimer();
      if (raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
      const state = touchDragRef.current;
      touchDragRef.current = null;
      if (!state) return;
      const wasActive = state.active;
      const taskId = state.taskId;
      setDragGhost(null);
      setDraggingTaskId(null);
      setDragPreview(null);
      dragPreviewRef.current = null;
      dragPreviewKeyRef.current = '';
      if (wasActive && !cancelled) {
        const result = computeDrop(lastPoint.x, lastPoint.y, taskId);
        if (result) {
          setModal({
            mode: 'create',
            prefill: {
              startAt: result.start,
              endAt: result.end,
              taskId: result.task?.id,
              title: result.task?.name,
              type: result.task ? 'TASK' : 'FOCUS',
            },
          });
        }
      }
    };

    const tick = () => {
      const state = touchDragRef.current;
      if (!state || !state.active) return;
      const { x, y } = lastPoint;
      setGhostPosition(x, y);

      // Auto-scroll quando o dedo se aproxima do topo/fundo do ecrã.
      const vh = window.innerHeight;
      const margin = 96;
      let delta = 0;
      if (y > vh - margin) delta = Math.min(18, 6 + (y - (vh - margin)) * 0.16);
      else if (y < margin) delta = -Math.min(18, 6 + (margin - y) * 0.16);
      if (delta !== 0) window.scrollBy(0, delta);

      publishPreview(computeDrop(x, y));
      raf = window.requestAnimationFrame(tick);
    };

    const armDrag = () => {
      pressTimer = null;
      const state = touchDragRef.current;
      if (!state || state.active) return;
      state.active = true;
      const task = tasks.find((item) => item.id === state.taskId);
      setDraggingTaskId(state.taskId);
      setDragGhost({ taskId: state.taskId, name: task?.name ?? 'Tarefa' });
      if (typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(12);
        } catch {
          // ignorar
        }
      }
      raf = window.requestAnimationFrame(tick);
    };

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return;
      const target = event.target as Element | null;
      if (target?.closest('button, a, input, select, textarea, [data-no-drag]')) return;
      const card = target?.closest<HTMLElement>('[data-agenda-task-id]');
      if (!card?.dataset.agendaTaskId) return;
      clearPressTimer();
      const touch = event.changedTouches[0] ?? event.touches[0];
      lastPoint = { x: touch.clientX, y: touch.clientY };
      touchDragRef.current = {
        taskId: card.dataset.agendaTaskId,
        identifier: touch.identifier,
        startX: touch.clientX,
        startY: touch.clientY,
        active: false,
      };
      pressTimer = window.setTimeout(armDrag, 280);
    };

    const onTouchMove = (event: TouchEvent) => {
      const state = touchDragRef.current;
      if (!state) return;
      const touch =
        Array.from(event.touches).find((item) => item.identifier === state.identifier) ??
        event.touches[0];
      if (!touch) return;
      lastPoint = { x: touch.clientX, y: touch.clientY };
      if (!state.active) {
        const distance = Math.hypot(touch.clientX - state.startX, touch.clientY - state.startY);
        if (distance > 10) {
          clearPressTimer();
          touchDragRef.current = null;
        }
        return;
      }
      if (event.cancelable) event.preventDefault();
    };

    const onTouchEnd = (event: TouchEvent) => {
      const state = touchDragRef.current;
      if (!state) return;
      if (state.active && event.cancelable) event.preventDefault();
      stopDrag(event.type === 'touchcancel');
    };

    listEl.addEventListener('touchstart', onTouchStart, { passive: true });
    listEl.addEventListener('touchmove', onTouchMove, { passive: false });
    listEl.addEventListener('touchend', onTouchEnd, { passive: false });
    listEl.addEventListener('touchcancel', onTouchEnd, { passive: false });
    return () => {
      clearPressTimer();
      if (raf) window.cancelAnimationFrame(raf);
      listEl.removeEventListener('touchstart', onTouchStart);
      listEl.removeEventListener('touchmove', onTouchMove);
      listEl.removeEventListener('touchend', onTouchEnd);
      listEl.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [tasks, settings]);

  const openCreateForTask = (task: ScheduleTask) => {
    const day = anchor ?? startOfLocalDay(new Date());
    const now = new Date();
    let start: Date;
    if (isSameLocalDay(day, now)) {
      start = ceilSnapDate(new Date(now.getTime() + 5 * 60000));
    } else {
      start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 9, 0, 0, 0);
    }
    const duration = Math.min(120, Math.max(30, Math.round(taskRemainingSeconds(task) / 60)));
    openCreate({
      startAt: start,
      endAt: new Date(start.getTime() + duration * 60000),
      taskId: task.id,
      title: task.name,
      type: 'TASK',
    });
  };

  const startBlockTimer = async (block: ScheduleBlock) => {
    if (!block.taskId || startingBlockId) return;
    setStartingBlockId(block.id);
    setError(null);
    try {
      const res = await fetch('/api/timer-sessions/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ taskId: block.taskId, planBlockId: block.id, type: 'STOPWATCH' }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error ?? 'Não foi possível iniciar a contagem.');
      useTaskTimers.getState().start(block.taskId, payload?.session?.id);
      router.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível iniciar a contagem.');
    } finally {
      setStartingBlockId(null);
    }
  };

  const handleModalSaved = async (message: string) => {
    setModal(null);
    await load(true);
    setNotice(message);
  };

  const updateBlockTime = async (block: ScheduleBlock, start: Date, end: Date) => {
    setBusyReviewId(block.id);
    setError(null);
    try {
      const res = await fetch(`/api/schedule/${block.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ startAt: start.toISOString(), endAt: end.toISOString() }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error ?? 'Não foi possível atualizar o bloco.');
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar o bloco.');
    } finally {
      setBusyReviewId(null);
    }
  };

  const reviewCompleteTask = async (block: ScheduleBlock) => {
    if (!block.taskId || !block.projectId) {
      setError('Este bloco não está associado a uma tarefa editável.');
      return;
    }
    setBusyReviewId(block.id);
    setError(null);
    try {
      const res = await fetch(`/api/projects/${block.projectId}/tasks/${block.taskId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ completed: true }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error ?? 'Não foi possível concluir a tarefa.');
      setNotice('Tarefa concluída.');
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível concluir a tarefa.');
    } finally {
      setBusyReviewId(null);
    }
  };

  const reviewContinueTomorrow = async (block: ScheduleBlock) => {
    setBusyReviewId(block.id);
    setError(null);
    try {
      const start = new Date(block.startAt);
      const end = new Date(block.endAt);
      const tomorrow = nextWeekdayDate(startOfLocalDay(start));
      const nextStart = new Date(
        tomorrow.getFullYear(),
        tomorrow.getMonth(),
        tomorrow.getDate(),
        start.getHours(),
        start.getMinutes(),
        0,
        0
      );
      const nextEnd = new Date(nextStart.getTime() + (end.getTime() - start.getTime()));
      const res = await fetch('/api/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: block.title,
          notes: block.notes,
          type: block.type,
          startAt: nextStart.toISOString(),
          endAt: nextEnd.toISOString(),
          taskId: block.taskId,
          projectId: block.projectId,
          visibility: block.visibility,
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload?.error ?? 'Não foi possível criar o bloco de amanhã.');
      setNotice('Bloco continuado no próximo dia útil.');
      await load(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar o bloco de amanhã.');
    } finally {
      setBusyReviewId(null);
    }
  };

  const reviewPostpone = async (block: ScheduleBlock) => {
    const start = new Date(block.startAt);
    const end = new Date(block.endAt);
    const nextDay = nextWeekdayDate(startOfLocalDay(start));
    const nextStart = new Date(
      nextDay.getFullYear(),
      nextDay.getMonth(),
      nextDay.getDate(),
      start.getHours(),
      start.getMinutes(),
      0,
      0
    );
    await updateBlockTime(block, nextStart, new Date(nextStart.getTime() + (end.getTime() - start.getTime())));
  };

  const nowLine = useMemo(() => {
    if (!visibleDays.length) return null;
    const now = new Date(nowMs);
    const day = startOfLocalDay(now);
    if (!isSameLocalDay(day, visibleDays[0]) && !visibleDays.some((d) => isSameLocalDay(d, day))) {
      return null;
    }
    const mins = (now.getTime() - day.getTime()) / 60000;
    return { day, mins };
  }, [nowMs, visibleDays]);

  if (!anchor || !today) {
    return <div className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">A carregar agenda…</div>;
  }
  if (sessionUser === null) {
    return <LoginRequired resource="a tua planificação e agenda" />;
  }

  const selectedDay = startOfLocalDay(anchor);
  const dayStartHour = hourRange.startHour;
  const dayEndHour = hourRange.endHour;
  const totalHours = dayEndHour - dayStartHour;

  const renderDayColumn = (day: Date, compact: boolean) => {
    const dayStart = startOfLocalDay(day);
    const dayEnd = addDays(dayStart, 1);
    const hourHeight = compact ? WEEK_HOUR_HEIGHT : HOUR_HEIGHT;
    const height = totalHours * hourHeight;
    const layouts = layoutBlocksForDay(blocks, dayStart, dayEnd);
    const isToday = today ? isSameLocalDay(day, today) : false;
    const nowMins = nowLine && nowLine.day.getTime() === dayStart.getTime() ? nowLine.mins : null;
    const dropPreview =
      dragPreview && dragPreview.dayIso === dayStart.toISOString() ? dragPreview : null;
    const onDrop = (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const taskId = event.dataTransfer.getData('text/taskId') || draggingRef.current || draggingTaskId || '';
      const task = tasks.find((t) => t.id === taskId);
      const rect = event.currentTarget.getBoundingClientRect();
      const y = event.clientY - rect.top;
      const minutesFromStart = (y / hourHeight) * 60;
      const raw = new Date(dayStart.getTime() + (dayStartHour * 60 + minutesFromStart) * 60000);
      const start = snapDate(raw, 15);
      const duration = task ? Math.min(120, Math.max(30, Math.round(taskRemainingSeconds(task) / 60))) : settings?.defaultBlockMinutes ?? 60;
      setDraggingTaskId(null);
      draggingRef.current = null;
      openCreate({
        startAt: start,
        endAt: new Date(start.getTime() + duration * 60000),
        taskId: task?.id,
        title: task?.name,
        type: task ? 'TASK' : 'FOCUS',
      });
    };
    const onColumnClick = (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.target !== event.currentTarget) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const y = event.clientY - rect.top;
      const minutesFromStart = (y / hourHeight) * 60;
      const raw = new Date(dayStart.getTime() + (dayStartHour * 60 + minutesFromStart) * 60000);
      const start = snapDate(raw, 15);
      openCreate({
        startAt: start,
        endAt: new Date(start.getTime() + (settings?.defaultBlockMinutes ?? 60) * 60000),
        type: 'FOCUS',
      });
    };

    return (
      <div key={day.toISOString()} className={`relative ${compact ? '' : 'min-w-0'}`}>
        {compact && (
          <div className={`text-center pb-1 ${isToday ? 'text-accent' : 'text-muted'}`}>
            <div className="font-label text-[10px] uppercase">{day.toLocaleDateString('pt-PT', { weekday: 'short' })}</div>
            <div className="font-metric text-[13px]">{day.getDate()}</div>
          </div>
        )}
        <div
          className={`relative rounded-md border border-[color:var(--border-subtle)] overflow-hidden ${
            isToday ? 'ring-1 ring-[color:var(--accent)]' : ''
          }`}
          style={{ height }}
          data-agenda-day={dayStart.toISOString()}
          data-agenda-hour-height={hourHeight}
          data-agenda-start-hour={dayStartHour}
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'copy';
          }}
          onDrop={onDrop}
          onClick={onColumnClick}
          role="presentation"
        >
          {Array.from({ length: totalHours + 1 }).map((_, i) => (
            <div
              key={i}
              className="absolute left-0 right-0 border-t border-[color:var(--border-subtle)]/60 pointer-events-none"
              style={{ top: i * hourHeight }}
            />
          ))}
          {nowMins !== null && nowMins >= dayStartHour * 60 && nowMins <= dayEndHour * 60 && (
            <div
              className="absolute left-0 right-0 z-20 pointer-events-none"
              style={{ top: ((nowMins - dayStartHour * 60) / 60) * hourHeight }}
            >
              <div className="h-0.5 bg-[color:var(--accent)]" />
              <div className="absolute -left-1 -top-1 w-2 h-2 rounded-full bg-[color:var(--accent)]" />
            </div>
          )}
          {layouts.map(({ block, startMs, endMs, lane, lanes }) => {
            const top = ((startMs - dayStart.getTime()) / 3600000 - dayStartHour) * hourHeight;
            const blockHeight = Math.max(compact ? 18 : 26, ((endMs - startMs) / 3600000) * hourHeight - 2);
            const widthPct = 100 / lanes;
            const actualPct = block.plannedSeconds > 0 ? Math.min(100, Math.round((block.actualSeconds / block.plannedSeconds) * 100)) : 0;
            const color = block.masked ? '#64748b' : TYPE_COLORS[block.type] ?? '#6366f1';
            const title = block.masked ? 'Ocupado' : block.title || block.taskName || TYPE_LABELS[block.type];
            const sub = block.masked
              ? TYPE_LABELS[block.type]
              : [block.projectName, block.clientName].filter(Boolean).join(' · ') || TYPE_LABELS[block.type];
            return (
              <div
                key={block.id}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  setModal({ mode: 'edit', block });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    setModal({ mode: 'edit', block });
                  }
                }}
                aria-label={`${formatTime(block.startAt)}–${formatTime(block.endAt)} ${title}`}
                className="absolute rounded-md border border-black/10 p-1.5 text-left overflow-hidden cursor-pointer shadow-sm z-10 hover:z-30 focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)]"
                style={{
                  top: Math.max(0, top),
                  height: blockHeight,
                  left: `calc(${lane * widthPct}% + 2px)`,
                  width: `calc(${widthPct}% - 4px)`,
                  backgroundColor: `${color}22`,
                  borderLeft: `3px solid ${color}`,
                }}
                title={`${formatTime(block.startAt)}–${formatTime(block.endAt)} ${title}`}
              >
                <div className="flex items-start justify-between gap-1">
                  <div className="min-w-0">
                    <p className={`font-label leading-tight truncate ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
                      {formatTime(block.startAt)}–{formatTime(block.endAt)} · {title}
                    </p>
                    {!compact && blockHeight >= 40 && (
                      <p className="font-body text-[10px] text-muted truncate">{sub}</p>
                    )}
                  </div>
                  {block.taskId && !block.taskCompleted && !block.masked && (
                    <button
                      type="button"
                      disabled={startingBlockId === block.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        void startBlockTimer(block);
                      }}
                      className="shrink-0 rounded-full p-2 bg-[color:var(--bg-card)] border border-[color:var(--border-subtle)] disabled:opacity-50"
                      aria-label={`Iniciar contagem: ${title}`}
                      title="Iniciar contagem"
                    >
                      <Play className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {!compact && blockHeight >= 56 && (
                  <div className="mt-1 flex flex-col gap-0.5">
                    <div className="h-1 rounded-full bg-black/10 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${actualPct}%`, backgroundColor: color }} />
                    </div>
                    <p className="font-mono text-[9px] text-muted">
                      Real {formatDurationLabel(block.actualSeconds)} · {actualPct}% de {formatDurationLabel(block.plannedSeconds)}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
          {dropPreview && (
            <div
              className="absolute left-0 right-0 z-30 pointer-events-none px-1"
              style={{ top: dropPreview.top }}
            >
              <div className="rounded-md border border-dashed border-[color:var(--accent)] bg-[color:var(--accent)]/15 px-1.5 py-0.5 font-label text-[10px] text-accent truncate shadow-sm">
                {dropPreview.label}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const stats = data?.stats;
  const capacityPct =
    stats && stats.availableSeconds > 0
      ? Math.min(150, Math.round((stats.plannedSeconds / stats.availableSeconds) * 100))
      : 0;
  const reviewBlocks = blocks.filter((b) => {
    const bStart = new Date(b.startAt);
    const bEnd = new Date(b.endAt);
    return bEnd > selectedDay && bStart < addDays(selectedDay, 1);
  });

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-headline text-headline-lg flex items-center gap-2">
            <CalendarDays className="w-6 h-6 text-accent" aria-hidden="true" />
            Planificação &amp; Agenda
          </h1>
          <p className="font-body text-body-sm text-muted">
            Plano híbrido: tarefas “Para hoje” + timeline de blocos, com planeado vs real.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <NotificationBell className="lg:hidden" />
          <button
            type="button"
            onClick={() => setAvailabilityOpen(true)}
            className="pill-track rounded-full px-3 py-2 font-label text-[11px] inline-flex items-center gap-1.5"
          >
            <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
            Disponibilidade
          </button>
          <button
            type="button"
            onClick={() => openCreate()}
            data-assistant-target="new-block"
            className="btn-accent rounded-full px-3 py-2 font-label text-[11px] inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Novo bloco
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full pill-track p-1">
          <button
            type="button"
            onClick={() => setTab('me')}
            className={`rounded-full px-3 py-1.5 font-label text-[11px] ${tab === 'me' ? 'btn-accent' : ''}`}
          >
            O meu plano
          </button>
          {teams.length > 0 && (
            <button
              type="button"
              onClick={() => setTab('team')}
              className={`rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1 ${tab === 'team' ? 'btn-accent' : ''}`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              Equipa
            </button>
          )}
        </div>
        <>
          <div className="flex rounded-full pill-track p-1">
            <button
              type="button"
              onClick={() => setView('day')}
              className={`rounded-full px-3 py-1.5 font-label text-[11px] ${view === 'day' ? 'btn-accent' : ''}`}
            >
              Dia
            </button>
            <button
              type="button"
              onClick={() => setView('week')}
              className={`rounded-full px-3 py-1.5 font-label text-[11px] ${view === 'week' ? 'btn-accent' : ''}`}
            >
              Semana
            </button>
          </div>
          <div className="flex items-center gap-1 ml-auto">
            <button type="button" onClick={goPrev} className="pill-track rounded-full p-2" aria-label="Anterior">
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button type="button" onClick={goToday} className="pill-track rounded-full px-3 py-2 font-label text-[11px]">
              Hoje
            </button>
            <button type="button" onClick={goNext} className="pill-track rounded-full p-2" aria-label="Seguinte">
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <div className="w-full sm:w-auto sm:ml-2 font-label text-[12px]">
            {view === 'day'
              ? formatDateLong(selectedDay)
              : `${formatDayNumber(visibleDays[0])} — ${formatDayNumber(visibleDays[visibleDays.length - 1])}`}
          </div>
        </>
      </div>

      {error && (
        <Notice tone="error" onClose={() => setError(null)}>
          {error}
        </Notice>
      )}
      {notice && (
        <Notice tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}

      {tab === 'team' ? (
        <TeamAgenda
          teams={teams}
          teamsLoading={teamsLoading}
          initialTeamId={teams[0]?.id ?? ''}
          anchor={anchor}
          view={view}
          onNotice={setNotice}
          onError={setError}
        />
      ) : loading && !data ? (
        <div className="surface-card rounded-lg p-4 font-body text-body-sm text-muted">A carregar agenda…</div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-[260px_minmax(0,1fr)_240px] gap-4 items-start">
          <aside className="surface-card rounded-lg p-3 flex flex-col gap-3 xl:sticky xl:top-24">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md">Para hoje</h2>
              <span className="font-label text-[10px] text-muted">{tasks.length} tarefa(s)</span>
            </div>
            <label className="flex items-center gap-2 rounded-full pill-track px-3 py-1.5">
              <FolderKanban className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
              <select
                aria-label="Filtrar por projeto"
                value={taskProjectFilter}
                onChange={(e) => setTaskProjectFilter(e.target.value)}
                className="w-full min-w-0 bg-transparent outline-none font-body text-[12px]"
              >
                <option value="">Todos os projetos</option>
                {projectOptions.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 rounded-full pill-track px-3 py-1.5">
              <Clock className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
              <input
                value={taskQuery}
                onChange={(e) => setTaskQuery(e.target.value)}
                placeholder="Filtrar tarefas…"
                className="w-full min-w-0 bg-transparent outline-none font-body text-[12px]"
              />
            </label>
            {filteredTasks.length === 0 ? (
              <p className="font-body text-body-sm text-muted">
                {tasks.length === 0 ? 'Sem tarefas por planear.' : 'Sem tarefas para este filtro.'}
              </p>
            ) : (
              <ul
                ref={tasksListRef}
                className="flex flex-col gap-2 max-h-[520px] overflow-y-auto pr-1"
              >
                {filteredTasks.map((task) => {
                  const overdue = task.dueAt && new Date(task.dueAt).getTime() < nowMs;
                  const remaining = task.estimatedSeconds
                    ? Math.max(0, task.estimatedSeconds - task.accumulatedSeconds)
                    : null;
                  return (
                    <li
                      key={task.id}
                      data-agenda-task-id={task.id}
                      draggable
                      onContextMenu={(e) => e.preventDefault()}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/taskId', task.id);
                        e.dataTransfer.effectAllowed = 'copy';
                        draggingRef.current = task.id;
                        setDraggingTaskId(task.id);
                      }}
                      onDragEnd={() => {
                        draggingRef.current = null;
                        setDraggingTaskId(null);
                      }}
                      className={`rounded-md border border-[color:var(--border-subtle)] p-2 flex flex-col gap-1 cursor-grab active:cursor-grabbing select-none [-webkit-touch-callout:none] ${
                        draggingTaskId === task.id ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <p className="font-title text-[13px] leading-tight break-words">{task.name}</p>
                        <button
                          type="button"
                          onClick={() => openCreateForTask(task)}
                          className="pill-track rounded-full px-2 py-1 font-label text-[10px] shrink-0"
                          title="Agendar bloco"
                        >
                          Agendar
                        </button>
                      </div>
                      <p className="font-body text-[11px] text-muted break-words">
                        {[task.projectName, task.clientName].filter(Boolean).join(' · ') || 'Sem projeto'}
                      </p>
                      <TaskEstimateBar
                        task={task}
                        label={false}
                        compact
                        nativeTitle
                        className="mt-0.5"
                      />
                      <p className="font-mono text-[10px] text-muted">
                        {remaining !== null ? `Restam ${formatDurationLabel(remaining)}` : 'Sem estimativa'}
                        {task.plannedSecondsInRange > 0 ? ` · Planeado ${formatDurationLabel(task.plannedSecondsInRange)}` : ''}
                      </p>
                      {task.dueAt && (
                        <p className={`font-label text-[10px] ${overdue ? 'text-amber-600' : 'text-muted'}`}>
                          Prazo: {formatDueLabel(task.dueAt)}
                          {overdue ? ' · atrasada' : ''}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          <section className="surface-card rounded-lg p-3 flex flex-col gap-2 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-label text-[11px] text-muted">
                Arrasta tarefas para a timeline (no telemóvel, mantém premido e arrasta) ou toca num espaço vazio para criar um bloco.
              </p>
              {refreshing && <span className="font-label text-[10px] text-muted">A atualizar…</span>}
            </div>
            <div className="overflow-x-auto pb-1">
              <div className={view === 'week' ? 'lg:min-w-[760px]' : ''}>
                {view === 'day' ? (
                  <div className="grid grid-cols-[44px_minmax(0,1fr)] gap-1">
                    <div className="relative" style={{ height: totalHours * HOUR_HEIGHT }}>
                      {Array.from({ length: totalHours }).map((_, i) => (
                        <div
                          key={i}
                          className="absolute right-1 font-mono text-[10px] text-muted"
                          style={{ top: i * HOUR_HEIGHT + 2 }}
                        >
                          {`${pad2(dayStartHour + i)}:00`}
                        </div>
                      ))}
                    </div>
                    {renderDayColumn(selectedDay, false)}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
                    {visibleDays.map((day) => renderDayColumn(day, true))}
                  </div>
                )}
              </div>
            </div>
            {view === 'week' && (
              <div className="flex flex-wrap gap-3 font-body text-[11px] text-muted">
                {visibleDays.map((day) => {
                  const count = layoutBlocksForDay(blocks, startOfLocalDay(day), addDays(startOfLocalDay(day), 1)).length;
                  return (
                    <span key={day.toISOString()}>
                      {DAY_LABELS[DAY_KEYS[(day.getDay() + 6) % 7]]} {day.getDate()}: {count} bloco(s)
                    </span>
                  );
                })}
              </div>
            )}
          </section>

          <aside className="surface-card rounded-lg p-3 flex flex-col gap-3">
            <h2 className="font-headline text-headline-md">Resumo</h2>
            {stats ? (
              <>
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between font-body text-[12px]">
                    <span className="text-muted">Planeado</span>
                    <span className="font-mono">{formatDurationLabel(stats.plannedSeconds)}</span>
                  </div>
                  <div className="flex justify-between font-body text-[12px]">
                    <span className="text-muted">Real</span>
                    <span className="font-mono">{formatDurationLabel(stats.actualSeconds)}</span>
                  </div>
                  <div className="flex justify-between font-body text-[12px]">
                    <span className="text-muted">Capacidade</span>
                    <span className="font-mono">{formatDurationLabel(stats.availableSeconds)}</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/10 overflow-hidden mt-1">
                    <div
                      className={`h-full rounded-full ${stats.overCapacity ? 'bg-amber-500' : 'bg-[color:var(--accent)]'}`}
                      style={{ width: `${Math.min(100, capacityPct)}%` }}
                    />
                  </div>
                  <p className={`font-label text-[11px] ${stats.overCapacity ? 'text-amber-600' : 'text-muted'}`}>
                    {stats.overCapacity ? 'Sobrecarga: o plano excede a capacidade.' : `${capacityPct}% da capacidade planeada`}
                  </p>
                </div>
                {stats.overCapacity && (
                  <div className="rounded-md bg-amber-500/10 p-2 flex gap-2 font-body text-[11px] text-amber-700">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Considera adiar tarefas sem prazo ou reduzir blocos.
                  </div>
                )}
              </>
            ) : (
              <p className="font-body text-body-sm text-muted">Sem dados.</p>
            )}
            <div className="border-t border-[color:var(--border-subtle)] pt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                className="pill-track rounded-full px-3 py-2 font-label text-[11px] text-left"
              >
                Rever o dia
              </button>
              <p className="font-body text-[11px] text-muted">
                Fecho do dia com planeado vs real, concluir tarefas, continuar no próximo dia útil ou adiar.
              </p>
            </div>
          </aside>
        </div>
      )}

      {dragGhost &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dragGhostRef}
            className="fixed left-0 top-0 z-[100] pointer-events-none"
            style={{ transform: 'translate3d(-9999px, -9999px, 0)' }}
            aria-hidden="true"
          >
            <div className="rounded-lg border border-[color:var(--accent)] bg-[color:var(--bg-card)] px-3 py-1.5 shadow-lg max-w-[220px]">
              <p className="font-label text-[11px] text-accent truncate">{dragGhost.name}</p>
              <p className="font-body text-[10px] text-muted">Solta na timeline</p>
            </div>
          </div>,
          document.body
        )}

      {modal && settings && (
        <BlockModal
          state={modal}
          tasks={tasks}
          settings={settings}
          onClose={() => setModal(null)}
          onSaved={(message) => void handleModalSaved(message)}
          onStartTimer={(block) => void startBlockTimer(block)}
        />
      )}

      {availabilityOpen && settings && (
        <AvailabilityModal
          settings={settings}
          onClose={() => setAvailabilityOpen(false)}
          onSaved={(message) => {
            setAvailabilityOpen(false);
            setNotice(message);
            void load(true);
          }}
        />
      )}

      {reviewOpen && (
        <ModalPortal>
        <div className="fixed inset-0 z-[60] flex items-start sm:items-center justify-center bg-black/40 p-2 sm:p-3" role="dialog" aria-modal="true" onClick={() => setReviewOpen(false)}>
          <div className="surface-card rounded-xl w-full max-w-2xl max-h-[calc(100dvh-1rem)] overflow-y-auto p-4 flex flex-col gap-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md">Revisão do dia</h2>
                <p className="font-body text-body-sm text-muted">{formatDateLong(selectedDay)}</p>
              </div>
              <button type="button" onClick={() => setReviewOpen(false)} className="pill-track rounded-full p-2" aria-label="Fechar">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {reviewBlocks.length === 0 ? (
              <p className="font-body text-body-sm text-muted">Não há blocos planeados para este dia.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-[color:var(--border-subtle)]">
                {reviewBlocks.map((block) => (
                  <li key={block.id} className="py-3 first:pt-0 last:pb-0 flex flex-col gap-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-title text-[13px] break-words">
                          {formatTime(block.startAt)}–{formatTime(block.endAt)} · {block.masked ? 'Ocupado' : block.title}
                        </p>
                        <p className="font-body text-[11px] text-muted">
                          Planeado {formatDurationLabel(block.plannedSeconds)} · Real {formatDurationLabel(block.actualSeconds)}
                          {block.taskName && !block.masked ? ` · ${block.taskName}` : ''}
                        </p>
                      </div>
                      {block.taskId && !block.taskCompleted && !block.masked && (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void reviewCompleteTask(block)}
                            disabled={busyReviewId === block.id}
                            className="pill-track rounded-full px-2.5 py-1 font-label text-[10px] disabled:opacity-50"
                          >
                            Concluir tarefa
                          </button>
                          <button
                            type="button"
                            onClick={() => void reviewContinueTomorrow(block)}
                            disabled={busyReviewId === block.id}
                            className="pill-track rounded-full px-2.5 py-1 font-label text-[10px] disabled:opacity-50"
                          >
                            Continuar no próximo dia útil
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => void reviewPostpone(block)}
                        disabled={busyReviewId === block.id}
                        className="pill-track rounded-full px-2.5 py-1 font-label text-[10px] disabled:opacity-50"
                      >
                        Adiar para próximo dia útil
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-end">
              <button type="button" onClick={() => setReviewOpen(false)} className="btn-accent rounded-full px-4 py-2 font-label text-[11px]">
                Fechar
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
