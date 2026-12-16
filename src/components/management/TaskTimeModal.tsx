'use client';

import { useCallback, useEffect, useState } from 'react';
import { Clock, Pencil, Plus, Trash2, X, RotateCcw } from 'lucide-react';
import { apiJson, ApiError, errorMessage, type TaskRecord } from '@/components/management/utils';
import { ActionButton, Field, Notice, inputClass } from '@/components/management/ui';
import { HybridCombobox } from '@/components/ui/HybridCombobox';

interface TimeSession {
  id: string;
  type: 'STOPWATCH' | 'POMODORO';
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number;
  invoiced: boolean;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  note?: string | null;
}

interface RecordForm {
  id: string | null;
  date: string;
  startTime: string;
  endTime: string;
  note: string;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function localDateInput(iso: string) {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function localTimeInput(iso: string) {
  const date = new Date(iso);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toIso(date: string, time: string) {
  const value = new Date(`${date}T${time}:00`);
  return Number.isNaN(value.getTime()) ? null : value.toISOString();
}

function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.round(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}h ${pad(m)}m`;
  if (m > 0) return `${m}m ${pad(s)}s`;
  return `${s}s`;
}

function formatDateTime(iso: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function todayInput() {
  return localDateInput(new Date().toISOString());
}

function defaultForm(): RecordForm {
  return {
    id: null,
    date: todayInput(),
    startTime: '09:00',
    endTime: '10:00',
    note: '',
  };
}

export function TaskTimeModal({
  task,
  onClose,
  onTaskChange,
}: {
  task: TaskRecord;
  onClose: () => void;
  onTaskChange: (taskId: string, patch: Partial<TaskRecord>) => void;
}) {
  const [sessions, setSessions] = useState<TimeSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<RecordForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteOptions, setNoteOptions] = useState<string[]>([]);
  const [completed, setCompleted] = useState(task.completed);
  const [reopenConfirm, setReopenConfirm] = useState(false);
  const [reopenBusy, setReopenBusy] = useState(false);

  useEffect(() => {
    setCompleted(task.completed);
  }, [task.completed]);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiJson<{ sessions: TimeSession[] }>(
        `/api/timer-sessions?taskId=${encodeURIComponent(task.id)}`
      );
      setSessions(data.sessions);
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível carregar os registos.'));
    } finally {
      setLoading(false);
    }
  }, [task.id]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/timer-sessions/notes?taskId=${encodeURIComponent(task.id)}`, {
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.notes)) {
          setNoteOptions(data.notes.filter((n: unknown): n is string => typeof n === 'string'));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [task.id]);

  const reopenAnd = async (next: () => void) => {
    setReopenBusy(true);
    setError(null);
    try {
      await apiJson<{ task: TaskRecord }>(
        `/api/projects/${task.projectId}/tasks/${task.id}`,
        { method: 'PUT', body: JSON.stringify({ completed: false }) }
      );
      setCompleted(false);
      onTaskChange(task.id, { completed: false });
      setReopenConfirm(false);
      next();
    } catch (err) {
      setError(
        errorMessage(
          err,
          'Não foi possível reabrir a tarefa. Confirma se tens permissão para a editar.'
        )
      );
    } finally {
      setReopenBusy(false);
    }
  };

  const startNew = () => {
    setFormError(null);
    if (completed) {
      setReopenConfirm(true);
      return;
    }
    setForm(defaultForm());
  };

  const startEdit = (session: TimeSession) => {
    if (session.invoiced) return;
    setFormError(null);
    setForm({
      id: session.id,
      date: localDateInput(session.startedAt),
      startTime: localTimeInput(session.startedAt),
      endTime: localTimeInput(session.completedAt ?? session.startedAt),
      note: session.note ?? '',
    });
  };

  const submitForm = async () => {
    if (!form) return;
    setFormError(null);
    if (!form.date || !form.startTime || !form.endTime) {
      setFormError('Preenche a data, a hora de início e a hora de fim.');
      return;
    }
    const startedAt = toIso(form.date, form.startTime);
    const completedAt = toIso(form.date, form.endTime);
    if (!startedAt || !completedAt) {
      setFormError('Data ou horas inválidas.');
      return;
    }
    if (new Date(completedAt).getTime() <= new Date(startedAt).getTime()) {
      setFormError('A hora de fim tem de ser posterior à hora de início.');
      return;
    }
    setSaving(true);
    const note = form.note.trim() || undefined;
    try {
      if (form.id) {
        const data = await apiJson<{
          task?: { accumulatedSeconds: number };
        }>(`/api/timer-sessions/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify({ startedAt, completedAt, note: note ?? null }),
        });
        if (typeof data.task?.accumulatedSeconds === 'number') {
          onTaskChange(task.id, { accumulatedSeconds: data.task.accumulatedSeconds });
        }
        setNotice('Registo atualizado.');
      } else {
        const data = await apiJson<{
          task?: { accumulatedSeconds: number };
        }>('/api/timer-sessions', {
          method: 'POST',
          body: JSON.stringify({ taskId: task.id, startedAt, completedAt, note: note ?? null }),
        });
        if (typeof data.task?.accumulatedSeconds === 'number') {
          onTaskChange(task.id, { accumulatedSeconds: data.task.accumulatedSeconds });
        }
        setNotice('Registo manual adicionado.');
      }
      if (note) {
        setNoteOptions((prev) =>
          prev.some((item) => item.toLowerCase() === note.toLowerCase()) ? prev : [note, ...prev]
        );
      }
      setForm(null);
      await loadSessions();
    } catch (err) {
      setFormError(errorMessage(err, 'Não foi possível guardar o registo.'));
    } finally {
      setSaving(false);
    }
  };

  const removeSession = async (session: TimeSession) => {
    if (session.invoiced) return;
    if (
      !window.confirm(
        `Eliminar o registo de ${formatDateTime(session.startedAt)} (${formatDuration(session.durationSeconds)})?`
      )
    ) {
      return;
    }
    setBusyId(session.id);
    setError(null);
    setNotice(null);
    try {
      const data = await apiJson<{
        task?: { accumulatedSeconds: number };
      }>(`/api/timer-sessions/${session.id}`, { method: 'DELETE' });
      if (typeof data.task?.accumulatedSeconds === 'number') {
        onTaskChange(task.id, { accumulatedSeconds: data.task.accumulatedSeconds });
      }
      setNotice('Registo eliminado.');
      await loadSessions();
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível eliminar o registo.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-start sm:items-center justify-center p-4 bg-black/50 backdrop-blur-sm overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-time-title"
        className="menu-surface rounded-lg p-4 w-full max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="task-time-title" className="font-title text-title-md flex items-center gap-2">
              <Clock className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
              Registos de tempo
            </h2>
            <p className="font-body text-body-sm text-muted break-words">
              {task.name}
              {completed && (
                <span className="ml-2 pill-track rounded-full px-2 py-0.5 font-label text-[10px]">
                  Concluída
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="pill-track rounded-full p-1.5 shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {error && <Notice tone="error">{error}</Notice>}
        {notice && <Notice tone="success">{notice}</Notice>}

        {reopenConfirm && (
          <div className="surface-card rounded-md p-3 flex flex-col gap-2">
            <p className="font-body text-body-sm">
              A tarefa está concluída. Para adicionar um registo manual é preciso reabri-la.
              Queres reabrir agora?
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={reopenBusy}
                onClick={() => void reopenAnd(() => setForm(defaultForm()))}
                className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60"
              >
                {reopenBusy ? 'A reabrir…' : 'Reabrir e continuar'}
              </button>
              <button
                type="button"
                disabled={reopenBusy}
                onClick={() => setReopenConfirm(false)}
                className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {!form && (
          <div className="flex items-center justify-between gap-2">
            <span className="font-body text-body-sm text-muted">
              {sessions.length} registo{sessions.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={startNew}
              className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Novo registo manual
            </button>
          </div>
        )}

        {form && (
          <form
            className="surface-card rounded-md p-3 flex flex-col gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submitForm();
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-title text-title-sm">
                {form.id ? 'Editar registo' : 'Novo registo manual'}
              </h3>
              {form.id && (
                <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] inline-flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Edição
                </span>
              )}
            </div>
            {formError && <Notice tone="error">{formError}</Notice>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="Data">
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm((prev) => (prev ? { ...prev, date: e.target.value } : prev))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label="Hora de início">
                <input
                  type="time"
                  value={form.startTime}
                  onChange={(e) =>
                    setForm((prev) => (prev ? { ...prev, startTime: e.target.value } : prev))
                  }
                  className={inputClass}
                />
              </Field>
              <Field label="Hora de fim">
                <input
                  type="time"
                  value={form.endTime}
                  onChange={(e) =>
                    setForm((prev) => (prev ? { ...prev, endTime: e.target.value } : prev))
                  }
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label="Nota / passo (opcional)">
              <HybridCombobox
                id="manual-session-note"
                value={form.note}
                onChangeText={(value) =>
                  setForm((prev) => (prev ? { ...prev, note: value } : prev))
                }
                onSelect={(option) =>
                  setForm((prev) => (prev ? { ...prev, note: option.label } : prev))
                }
                options={noteOptions.map((noteValue) => ({ value: noteValue, label: noteValue }))}
                placeholder="Descreve o passo dado nesta contagem"
                emptyHint="Usar esta nota"
                maxResults={8}
                aria-label="Nota do registo"
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={saving}
                className="btn-accent rounded-full px-4 py-2 font-label text-[12px] disabled:opacity-60"
              >
                {saving ? 'A guardar…' : form.id ? 'Guardar alterações' : 'Adicionar registo'}
              </button>
              <button
                type="button"
                onClick={() => setForm(null)}
                disabled={saving}
                className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="font-body text-body-sm text-muted py-4">A carregar registos…</p>
        ) : sessions.length === 0 ? (
          <p className="font-body text-body-sm text-muted py-4">
            Ainda não há registos de tempo nesta tarefa.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[color:var(--border-subtle)]">
            {sessions.map((session) => (
              <li
                key={session.id}
                className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-body text-body-sm">
                    {formatDateTime(session.startedAt)} →{' '}
                    {localTimeInput(session.completedAt ?? session.startedAt)}
                  </p>
                  {session.note && (
                    <p className="font-body text-[12px] text-muted break-words mt-0.5">
                      {session.note}
                    </p>
                  )}
                  <p className="font-label text-[11px] text-muted flex flex-wrap items-center gap-1.5">
                    <span>{formatDuration(session.durationSeconds)}</span>
                    <span>· {session.type === 'POMODORO' ? 'Pomodoro' : 'Cronómetro'}</span>
                    {session.invoiced && (
                      <span className="pill-track rounded-full px-2 py-0.5 text-[10px] text-accent">
                        Faturado{session.invoiceNumber ? ` · ${session.invoiceNumber}` : ''}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <ActionButton
                    onClick={() => startEdit(session)}
                    disabled={session.invoiced || busyId === session.id}
                    title={
                      session.invoiced
                        ? 'Registos faturados não podem ser editados'
                        : 'Editar registo'
                    }
                    icon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                  >
                    Editar
                  </ActionButton>
                  <ActionButton
                    onClick={() => void removeSession(session)}
                    disabled={session.invoiced || busyId === session.id}
                    title={
                      session.invoiced
                        ? 'Registos faturados não podem ser eliminados'
                        : 'Eliminar registo'
                    }
                    icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                  >
                    {busyId === session.id ? 'A eliminar…' : 'Eliminar'}
                  </ActionButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
