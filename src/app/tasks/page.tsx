'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Check, Clock, Eye, EyeOff, Lock, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { notifyPaywall } from '@/lib/paywall';
import { PageShell } from '@/components/ui/PageShell';
import { TaskTimeModal } from '@/components/management/TaskTimeModal';
import { HybridCombobox } from '@/components/ui/HybridCombobox';
import { QuickCreateModal } from '@/components/ui/QuickCreateModal';
import { Select } from '@/components/ui/Select';
import { ProjectEstimateBar, TaskEstimateBar } from '@/components/ui/ProgressEstimateBar';
import { useSessionUser } from '@/lib/use-session';
import {
  DEFAULT_COLOR,
  apiJson,
  centsToEuroInput,
  errorMessage,
  formatEstimate,
  formatRate,
  parseEuroInput,
  parseMinutesInput,
  plural,
  secondsToMinutesInput,
  type ProjectRecord,
  type TaskRecord,
} from '@/components/management/utils';
import {
  ActionButton,
  EmptyCard,
  Field,
  FormCard,
  HiddenBadge,
  LoadingCard,
  LoginRequired,
  Notice,
  PageHeader,
  RateField,
  inputClass,
} from '@/components/management/ui';

interface TaskGroup {
  project: ProjectRecord;
  tasks: TaskRecord[];
}

interface TaskForm {
  id: string | null;
  originalProjectId: string | null;
  name: string;
  description: string;
  minutes: string;
  rate: string;
  dueAt: string;
  projectId: string;
  projectName: string;
}

function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function formatDueDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface TeamOption {
  id: string;
  name: string;
}

export default function TasksPage() {
  const sessionUser = useSessionUser();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [groups, setGroups] = useState<TaskGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [projectFilter, setProjectFilter] = useState('');

  const [form, setForm] = useState<TaskForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingNewProject, setPendingNewProject] = useState<string | null>(null);
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectModalError, setProjectModalError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [timeTask, setTimeTask] = useState<TaskRecord | null>(null);

  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');

  const loadTeams = useCallback(async () => {
    setTeamsLoading(true);
    try {
      const data = await apiJson<{ teams: TeamOption[] }>('/api/teams');
      const teamOptions = data.teams.map((team) => ({ id: team.id, name: team.name }));
      setTeams(teamOptions);
      const stored = localStorage.getItem('management:teamId');
      if (stored && teamOptions.some((t) => t.id === stored)) {
        setSelectedTeamId(stored);
      }
    } catch {
      setTeams([]);
    } finally {
      setTeamsLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const teamParam = selectedTeamId ? `?teamId=${encodeURIComponent(selectedTeamId)}` : '';
      const projectsData = await apiJson<{ projects: ProjectRecord[] }>(`/api/projects${teamParam}`);
      const loadedProjects = projectsData.projects;
      const loadedGroups = await Promise.all(
        loadedProjects.map(async (project) => {
          // Projetos bloqueados por excesso de plano não são acedidos.
          if (project.locked) return { project, tasks: [] };
          const tasksData = await apiJson<{ tasks: TaskRecord[] }>(
            `/api/projects/${project.id}/tasks${teamParam}`
          );
          return { project, tasks: tasksData.tasks };
        })
      );
      setProjects(loadedProjects);
      setGroups(loadedGroups);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Não foi possível carregar as tarefas.'));
    } finally {
      setLoading(false);
    }
  }, [selectedTeamId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pid = params.get('projectId');
    if (pid) setProjectFilter(pid);
  }, []);

  useEffect(() => {
    if (sessionUser) {
      void loadTeams();
    }
  }, [sessionUser, loadTeams]);

  useEffect(() => {
    if (sessionUser && !teamsLoading) void load();
  }, [sessionUser, load, teamsLoading]);

  const handleTeamChange = (teamId: string) => {
    setSelectedTeamId(teamId);
    localStorage.setItem('management:teamId', teamId);
    setProjectFilter('');
  };

  useEffect(() => {
    if (loading) return;
    if (projectFilter && !projects.some((project) => project.id === projectFilter)) {
      setProjectFilter('');
    }
  }, [loading, projects, projectFilter]);

  const visibleGroups = useMemo(
    () =>
      projectFilter
        ? groups.filter((group) => group.project.id === projectFilter)
        : groups,
    [groups, projectFilter]
  );

  const totalTasks = useMemo(
    () => visibleGroups.reduce((sum, group) => sum + group.tasks.length, 0),
    [visibleGroups]
  );

  const openCreate = () => {
    const accessibleProjects = projects.filter((project) => !project.locked);
    const defaultProjectId =
      (projectFilter && accessibleProjects.some((project) => project.id === projectFilter)
        ? projectFilter
        : accessibleProjects[0]?.id) ?? '';
    setFormError(null);
    setActionError(null);
    setNotice(null);
    setForm({
      id: null,
      originalProjectId: null,
      name: '',
      description: '',
      minutes: '',
      rate: '',
      dueAt: '',
      projectId: defaultProjectId,
      projectName: projects.find((project) => project.id === defaultProjectId)?.name ?? '',
    });
  };

  const openEdit = (task: TaskRecord) => {
    if (task.locked) {
      notifyPaywall();
      return;
    }
    setFormError(null);
    setActionError(null);
    setNotice(null);
    setForm({
      id: task.id,
      originalProjectId: task.projectId,
      name: task.name,
      description: task.description ?? '',
      minutes: secondsToMinutesInput(task.estimatedSeconds),
      rate: centsToEuroInput(task.hourlyRate),
      dueAt: toDateTimeLocal(task.dueAt),
      projectId: task.projectId,
      projectName: projects.find((project) => project.id === task.projectId)?.name ?? '',
    });
  };

  const closeForm = () => {
    setForm(null);
    setFormError(null);
  };

  const persistTask = async (projectId: string) => {
    if (!form) return;
    const name = form.name.trim();
    const parsedMinutes = parseMinutesInput(form.minutes);
    const parsedRate = parseEuroInput(form.rate);
    let dueAtIso: string | null = null;
    if (form.dueAt.trim()) {
      const dueDate = new Date(form.dueAt);
      if (Number.isNaN(dueDate.getTime())) {
        setFormError('O prazo indicado é inválido.');
        return;
      }
      dueAtIso = dueDate.toISOString();
    }
    const payload = {
      name,
      description: form.description.trim(),
      estimatedSeconds: parsedMinutes.seconds,
      hourlyRate: parsedRate.cents,
      dueAt: dueAtIso,
      projectId,
      teamId: selectedTeamId || null,
    };

    setSubmitting(true);
    setFormError(null);
    try {
      if (form.id && form.originalProjectId) {
        await apiJson<{ task: TaskRecord }>(
          `/api/projects/${form.originalProjectId}/tasks/${form.id}`,
          { method: 'PUT', body: JSON.stringify(payload) }
        );
        setNotice('Tarefa atualizada.');
      } else {
        await apiJson<{ task: TaskRecord }>(`/api/projects/${projectId}/tasks`, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Tarefa criada.');
      }
      setForm(null);
      await load();
    } catch (error) {
      setFormError(errorMessage(error, 'Não foi possível guardar a tarefa.'));
    } finally {
      setSubmitting(false);
    }
  };

  const submit = async () => {
    if (!form) return;
    const name = form.name.trim();
    if (!name) {
      setFormError('O nome é obrigatório.');
      return;
    }
    const parsedMinutes = parseMinutesInput(form.minutes);
    if (parsedMinutes.error) {
      setFormError(parsedMinutes.error);
      return;
    }
    const parsedRate = parseEuroInput(form.rate);
    if (parsedRate.error) {
      setFormError(parsedRate.error);
      return;
    }
    if (!form.projectId) {
      const projectName = form.projectName.trim();
      if (!projectName) {
        setFormError('Seleciona ou escreve um projeto.');
        return;
      }
      setProjectModalError(null);
      setPendingNewProject(projectName);
      return;
    }
    await persistTask(form.projectId);
  };

  const confirmCreateProject = async () => {
    if (!pendingNewProject) return;
    setCreatingProject(true);
    setProjectModalError(null);
    try {
      const data = await apiJson<{ project: ProjectRecord }>('/api/projects', {
        method: 'POST',
        body: JSON.stringify({ name: pendingNewProject, color: DEFAULT_COLOR, teamId: selectedTeamId || null }),
      });
      const newProjectId = data.project.id;
      setPendingNewProject(null);
      await persistTask(newProjectId);
    } catch (error) {
      setProjectModalError(errorMessage(error, 'Não foi possível criar o projeto.'));
    } finally {
      setCreatingProject(false);
    }
  };

  const patchTask = async (
    task: TaskRecord,
    data: { hidden?: boolean; completed?: boolean },
    successMessage: string,
    fallbackError: string
  ) => {
    if (task.locked) {
      notifyPaywall();
      return;
    }
    setBusyId(task.id);
    setActionError(null);
    setNotice(null);
    try {
      const response = await apiJson<{ task: TaskRecord }>(
        `/api/projects/${task.projectId}/tasks/${task.id}`,
        { method: 'PUT', body: JSON.stringify(data) }
      );
      setGroups((prev) =>
        prev.map((group) =>
          group.project.id !== task.projectId
            ? group
            : {
                ...group,
                tasks: group.tasks.map((item) =>
                  item.id === task.id ? { ...item, ...response.task } : item
                ),
              }
        )
      );
      setNotice(successMessage);
    } catch (error) {
      setActionError(errorMessage(error, fallbackError));
    } finally {
      setBusyId(null);
    }
  };

  const handleTaskChangeFromTime = (taskId: string, patch: Partial<TaskRecord>) => {
    setGroups((prev) =>
      prev.map((group) => ({
        ...group,
        tasks: group.tasks.map((item) => (item.id === taskId ? { ...item, ...patch } : item)),
      }))
    );
    setTimeTask((prev) => (prev && prev.id === taskId ? { ...prev, ...patch } : prev));
  };

  const remove = async (task: TaskRecord) => {
    if (task.locked) {
      notifyPaywall();
      return;
    }
    if (!window.confirm(`Eliminar a tarefa "${task.name}"?`)) return;
    setBusyId(task.id);
    setActionError(null);
    setNotice(null);
    try {
      await apiJson<{ success: boolean }>(
        `/api/projects/${task.projectId}/tasks/${task.id}`,
        { method: 'DELETE' }
      );
      setGroups((prev) =>
        prev.map((group) =>
          group.project.id !== task.projectId
            ? group
            : { ...group, tasks: group.tasks.filter((item) => item.id !== task.id) }
        )
      );
      if (form?.id === task.id) setForm(null);
      setNotice('Tarefa eliminada.');
    } catch (error) {
      setActionError(errorMessage(error, 'Não foi possível eliminar a tarefa.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PageShell>
      <PageHeader
        title="Tarefas"
        description="Consulta e gere tarefas por projeto, com estimativa e valor/hora."
        onNew={openCreate}
        newLabel="Nova tarefa"
        newTarget="new-task"
        canCreate={Boolean(sessionUser) && projects.length > 0}
      />

      {sessionUser === null ? (
        <LoginRequired resource="as tuas tarefas" />
      ) : (
        <>
          {loadError && (
            <Notice tone="error" onClose={() => setLoadError(null)}>
              {loadError}
            </Notice>
          )}
          {notice && (
            <Notice tone="success" onClose={() => setNotice(null)}>
              {notice}
            </Notice>
          )}
          {actionError && (
            <Notice tone="error" onClose={() => setActionError(null)}>
              {actionError}
            </Notice>
          )}

          {form && (
            <FormCard
              title={form.id ? 'Editar tarefa' : 'Nova tarefa'}
              onClose={closeForm}
              error={formError}
              submitting={submitting}
              submitLabel={form.id ? 'Guardar alterações' : 'Criar tarefa'}
              onSubmit={() => void submit()}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Nome">
                  <input
                    type="text"
                    value={form.name}
                    onChange={(event) =>
                      setForm((prev) => (prev ? { ...prev, name: event.target.value } : prev))
                    }
                    placeholder="Nome da tarefa"
                    maxLength={200}
                    className={inputClass}
                  />
                </Field>
                <Field label="Projeto">
                  <HybridCombobox
                    value={form.projectName}
                    selectedValue={form.projectId || null}
                    onChangeText={(text) => {
                      const match = projects.find(
                        (project) => project.name.trim().toLowerCase() === text.trim().toLowerCase()
                      );
                      setForm((prev) =>
                        prev ? { ...prev, projectName: text, projectId: match?.id ?? '' } : prev
                      );
                    }}
                    onSelect={(option) =>
                      setForm((prev) =>
                        prev ? { ...prev, projectId: option.value, projectName: option.label } : prev
                      )
                    }
                    options={projects.map((project) => ({
                      value: project.id,
                      label: project.name,
                    }))}
                    placeholder="Escolhe ou escreve um projeto…"
                    emptyHint="Projeto novo"
                  />
                </Field>
                <Field label="Estimativa (minutos)">
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={1}
                    value={form.minutes}
                    onChange={(event) =>
                      setForm((prev) => (prev ? { ...prev, minutes: event.target.value } : prev))
                    }
                    placeholder="Ex.: 60"
                    className={`${inputClass} font-metric`}
                  />
                </Field>
                <RateField
                  value={form.rate}
                  onChange={(rate) => setForm((prev) => (prev ? { ...prev, rate } : prev))}
                  hint="Deixa vazio para herdar do projeto."
                />
                <Field label="Prazo (opcional)">
                  <input
                    type="datetime-local"
                    value={form.dueAt}
                    onChange={(event) =>
                      setForm((prev) => (prev ? { ...prev, dueAt: event.target.value } : prev))
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="Descrição" className="md:col-span-2">
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) =>
                        prev ? { ...prev, description: event.target.value } : prev
                      )
                    }
                    placeholder="Descrição opcional da tarefa"
                    rows={3}
                    className={`${inputClass} resize-y`}
                  />
                </Field>
              </div>
            </FormCard>
          )}

          {pendingNewProject && form && (
            <QuickCreateModal
              title={`Criar projeto «${pendingNewProject}»`}
              description="O projeto ainda não existe. Confirma para o criar e guardar a tarefa."
              hiddenValues={{ projectName: pendingNewProject, taskName: form.name }}
              submitLabel="Criar projeto e guardar tarefa"
              submitting={creatingProject}
              error={projectModalError}
              onCancel={() => {
                setPendingNewProject(null);
                setProjectModalError(null);
              }}
              onSubmit={() => void confirmCreateProject()}
            />
          )}

          {!loading && projects.length === 0 ? (
            <>
              <EmptyCard
                title="Sem projetos"
                description="Para criares tarefas precisas de ter pelo menos um projeto."
              />
              <p className="font-body text-body-sm text-muted">
                <Link href="/projects" className="text-accent underline">
                  Ir para Projetos
                </Link>
              </p>
            </>
          ) : loading && groups.length === 0 ? (
            <LoadingCard label="A carregar tarefas…" />
          ) : (
            <>
              {teams.length > 0 && (
                <div className="surface-card rounded-lg p-3 mb-4">
                  <label className="flex items-center gap-2 min-w-0">
                    <span className="font-label text-[11px] text-muted shrink-0">Equipa</span>
                    <Select
                      value={selectedTeamId}
                      onChange={handleTeamChange}
                      className="sm:w-64"
                      options={[
                        { value: '', label: 'Pessoal' },
                        ...teams.map((team) => ({ value: team.id, label: team.name })),
                      ]}
                      placeholder="Pessoal"
                      aria-label="Selecionar equipa"
                    />
                  </label>
                </div>
              )}
              <div className="surface-card rounded-lg p-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-body text-body-sm text-muted">
                  {plural(totalTasks, 'tarefa', 'tarefas')} em{' '}
                  {plural(visibleGroups.length, 'projeto', 'projetos')}
                </p>
                <label className="flex items-center gap-2 min-w-0">
                  <span className="font-label text-[11px] text-muted shrink-0">Projeto</span>
                  <Select
                    value={projectFilter}
                    onChange={setProjectFilter}
                    className="sm:w-64"
                    options={[
                      { value: '', label: 'Todos os projetos' },
                      ...projects.map((project) => ({
                        value: project.id,
                        label: `${project.name}${project.hidden ? ' (escondido)' : ''}${project.locked ? ' (bloqueado)' : ''}`,
                      })),
                    ]}
                  />
                </label>
              </div>

              {visibleGroups.length === 0 ? (
                <EmptyCard
                  title="Sem tarefas"
                  description="Cria a primeira tarefa para este projeto."
                />
              ) : (
                <div className="flex flex-col gap-4">
                  {visibleGroups.map(({ project, tasks }) => (
                    <section
                      key={project.id}
                      className={`surface-card rounded-lg p-4 flex flex-col gap-3 ${
                        project.hidden || project.locked ? 'opacity-70' : ''
                      }`}
                    >
                      <header className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 border border-border-subtle"
                            style={{ backgroundColor: project.color ?? DEFAULT_COLOR }}
                            aria-hidden="true"
                          />
                          <h2 className="font-title text-title-sm break-words">{project.name}</h2>
                          {project.client && (
                            <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-muted">
                              {project.client.name}
                            </span>
                          )}
                          {project.hidden && <HiddenBadge />}
                          {project.locked && (
                            <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] inline-flex items-center gap-1 text-accent">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Bloqueado
                            </span>
                          )}
                        </div>
                        <span className="font-body text-body-sm text-muted">
                          {plural(tasks.length, 'tarefa', 'tarefas')}
                        </span>
                      </header>

                      <ProjectEstimateBar
                        projectEstimateSeconds={project.estimatedSeconds}
                        tasks={tasks}
                        className="max-w-lg"
                      />

                      {project.locked ? (
                        <button
                          type="button"
                          onClick={() => notifyPaywall()}
                          className="text-left font-body text-body-sm text-accent hover:opacity-80"
                        >
                          Projeto bloqueado pelo limite do plano. Faz upgrade para aceder às tarefas.
                        </button>
                      ) : tasks.length === 0 ? (
                        <p className="font-body text-body-sm text-muted">
                          Sem tarefas neste projeto.
                        </p>
                      ) : (
                        <ul className="flex flex-col divide-y divide-[color:var(--border-subtle)]">
                          {tasks.map((task) => (
                            <li
                              key={task.id}
                              className={`py-3 first:pt-0 last:pb-0 flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between ${
                                task.hidden || task.locked ? 'opacity-70' : ''
                              }`}
                            >
                              <div className="min-w-0 flex flex-col gap-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p
                                    className={`font-title text-[14px] break-words ${
                                      task.completed ? 'line-through text-muted' : ''
                                    }`}
                                  >
                                    {task.name}
                                  </p>
                                  {task.completed && (
                                    <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px]">
                                      Concluída
                                    </span>
                                  )}
                                  {task.hidden && <HiddenBadge />}
                                  {task.locked && (
                                    <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] inline-flex items-center gap-1 text-accent">
                                      <Lock className="w-3 h-3" aria-hidden="true" />
                                      Bloqueada
                                    </span>
                                  )}
                                </div>
                                {task.description && (
                                  <p className="font-body text-body-sm text-muted break-words whitespace-pre-line">
                                    {task.description}
                                  </p>
                                )}
                                <p className="font-body text-body-sm text-muted">
                                  {formatEstimate(task.estimatedSeconds)} ·{' '}
                                  {formatRate(task.hourlyRate, 'Herda do projeto')}
                                  {task.dueAt && (
                                    <>
                                      {' · '}
                                      <span
                                        className={
                                          !task.completed && new Date(task.dueAt).getTime() < Date.now()
                                            ? 'text-amber-600'
                                            : undefined
                                        }
                                      >
                                        Prazo: {formatDueDate(task.dueAt)}
                                      </span>
                                    </>
                                  )}
                                </p>
                                <TaskEstimateBar task={task} className="mt-0.5 max-w-lg" />
                              </div>

                              <div className="flex flex-wrap gap-2 shrink-0">
                                <ActionButton
                                  onClick={() => {
                                    if (task.locked) {
                                      notifyPaywall();
                                      return;
                                    }
                                    setTimeTask(task);
                                  }}
                                  icon={<Clock className="w-3.5 h-3.5" aria-hidden="true" />}
                                >
                                  Registos
                                </ActionButton>
                                <ActionButton
                                  onClick={() => openEdit(task)}
                                  icon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                                >
                                  Editar
                                </ActionButton>
                                <ActionButton
                                  onClick={() =>
                                    void patchTask(
                                      task,
                                      { completed: !task.completed },
                                      task.completed ? 'Tarefa reaberta.' : 'Tarefa concluída.',
                                      'Não foi possível alterar o estado da tarefa.'
                                    )
                                  }
                                  disabled={busyId === task.id}
                                  icon={
                                    task.completed ? (
                                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                    )
                                  }
                                >
                                  {task.completed ? 'Reabrir' : 'Concluir'}
                                </ActionButton>
                                <ActionButton
                                  onClick={() =>
                                    void patchTask(
                                      task,
                                      { hidden: !task.hidden },
                                      task.hidden ? 'Tarefa mostrada novamente.' : 'Tarefa escondida.',
                                      'Não foi possível alterar a visibilidade da tarefa.'
                                    )
                                  }
                                  disabled={busyId === task.id}
                                  icon={
                                    task.hidden ? (
                                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                    ) : (
                                      <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                    )
                                  }
                                >
                                  {task.hidden ? 'Mostrar' : 'Esconder'}
                                </ActionButton>
                                <ActionButton
                                  onClick={() => void remove(task)}
                                  disabled={busyId === task.id}
                                  icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                                >
                                  Eliminar
                                </ActionButton>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {timeTask && (
        <TaskTimeModal
          task={timeTask}
          onClose={() => setTimeTask(null)}
          onTaskChange={handleTaskChangeFromTime}
        />
      )}
    </PageShell>
  );
}
