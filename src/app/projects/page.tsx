'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, Lock, ListTodo, Pencil, Trash2, FilePlus2, X } from 'lucide-react';
import { notifyPaywall } from '@/lib/paywall';
import { PageShell } from '@/components/ui/PageShell';
import { HybridCombobox } from '@/components/ui/HybridCombobox';
import { QuickCreateModal } from '@/components/ui/QuickCreateModal';
import { Select } from '@/components/ui/Select';
import { useSessionUser } from '@/lib/use-session';
import {
  DEFAULT_COLOR,
  apiJson,
  centsToEuroInput,
  errorMessage,
  formatRate,
  isValidColor,
  parseEuroInput,
  parseMinutesInput,
  plural,
  secondsToMinutesInput,
  type ClientRecord,
  type ProjectRecord,
} from '@/components/management/utils';
import { ProjectEstimateBar } from '@/components/ui/ProgressEstimateBar';
import {
  ActionButton,
  ColorField,
  EmptyCard,
  Field,
  FormCard,
  HiddenBadge,
  LoadingCard,
  LoginRequired,
  Notice,
  PageHeader,
  PrimaryButton,
  RateField,
  inputClass,
} from '@/components/management/ui';

interface ProjectForm {
  id: string | null;
  name: string;
  description: string;
  color: string;
  clientId: string;
  clientName: string;
  rate: string;
  minutes: string;
}

interface TeamOption {
  id: string;
  name: string;
}

export default function ProjectsPage() {
  const sessionUser = useSessionUser();
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<ProjectForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingNewClient, setPendingNewClient] = useState<string | null>(null);
  const [creatingClient, setCreatingClient] = useState(false);
  const [clientModalError, setClientModalError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingAsTemplateId, setSavingAsTemplateId] = useState<string | null>(null);
  const [saveTemplateName, setSaveTemplateName] = useState<string>('');
  const [saveTemplateProjectId, setSaveTemplateProjectId] = useState<string | null>(null);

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
      const [projectsData, clientsData] = await Promise.all([
        apiJson<{ projects: ProjectRecord[] }>(`/api/projects${teamParam}`),
        apiJson<{ clients: ClientRecord[] }>(`/api/clients${teamParam}`),
      ]);
      setProjects(projectsData.projects);
      setClients(clientsData.clients);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Não foi possível carregar os projetos.'));
    } finally {
      setLoading(false);
    }
  }, [selectedTeamId]);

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
  };

  const openCreate = () => {
    setFormError(null);
    setActionError(null);
    setNotice(null);
    setForm({
      id: null,
      name: '',
      description: '',
      color: DEFAULT_COLOR,
      clientId: '',
      clientName: '',
      rate: '',
      minutes: '',
    });
  };

  const openEdit = (project: ProjectRecord) => {
    if (project.locked) {
      notifyPaywall();
      return;
    }
    setFormError(null);
    setActionError(null);
    setNotice(null);
    setForm({
      id: project.id,
      name: project.name,
      description: project.description ?? '',
      color: project.color ?? DEFAULT_COLOR,
      clientId: project.clientId ?? '',
      clientName: clients.find((client) => client.id === project.clientId)?.name ?? '',
      rate: centsToEuroInput(project.hourlyRate),
      minutes: secondsToMinutesInput(project.estimatedSeconds),
    });
  };

  const closeForm = () => {
    setForm(null);
    setFormError(null);
  };

  const persistProject = async (clientId: string | null) => {
    if (!form) return;
    const name = form.name.trim();
    const color = form.color.trim();
    const parsed = parseEuroInput(form.rate);
    const parsedMinutes = parseMinutesInput(form.minutes);
    const payload = {
      name,
      description: form.description.trim(),
      color,
      clientId,
      hourlyRate: parsed.cents,
      estimatedSeconds: parsedMinutes.seconds,
      teamId: selectedTeamId || null,
    };

    setSubmitting(true);
    setFormError(null);
    try {
      if (form.id) {
        await apiJson<{ project: ProjectRecord }>(`/api/projects/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setNotice('Projeto atualizado.');
      } else {
        await apiJson<{ project: ProjectRecord }>('/api/projects', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Projeto criado.');
      }
      setForm(null);
      await load();
    } catch (error) {
      setFormError(errorMessage(error, 'Não foi possível guardar o projeto.'));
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
    const color = form.color.trim();
    if (!isValidColor(color)) {
      setFormError('Cor inválida. Usa o formato #RRGGBB.');
      return;
    }
    const parsed = parseEuroInput(form.rate);
    if (parsed.error) {
      setFormError(parsed.error);
      return;
    }
    const parsedMinutes = parseMinutesInput(form.minutes);
    if (parsedMinutes.error) {
      setFormError(parsedMinutes.error);
      return;
    }
    if (!form.clientId && form.clientName.trim()) {
      setClientModalError(null);
      setPendingNewClient(form.clientName.trim());
      return;
    }
    await persistProject(form.clientId || null);
  };

  const confirmCreateClient = async () => {
    if (!pendingNewClient) return;
    setCreatingClient(true);
    setClientModalError(null);
    try {
      const data = await apiJson<{ client: ClientRecord }>('/api/clients', {
        method: 'POST',
        body: JSON.stringify({ name: pendingNewClient, teamId: selectedTeamId || null }),
      });
      const newClientId = data.client.id;
      setPendingNewClient(null);
      await persistProject(newClientId);
    } catch (error) {
      setClientModalError(errorMessage(error, 'Não foi possível criar o cliente.'));
    } finally {
      setCreatingClient(false);
    }
  };

  const toggleHidden = async (project: ProjectRecord) => {
    if (project.locked) {
      notifyPaywall();
      return;
    }
    setBusyId(project.id);
    setActionError(null);
    setNotice(null);
    try {
      const data = await apiJson<{ project: ProjectRecord }>(`/api/projects/${project.id}`, {
        method: 'PUT',
        body: JSON.stringify({ hidden: !project.hidden }),
      });
      setProjects((prev) =>
        prev.map((item) => (item.id === project.id ? { ...item, ...data.project } : item))
      );
      setNotice(project.hidden ? 'Projeto mostrado novamente.' : 'Projeto escondido.');
    } catch (error) {
      setActionError(errorMessage(error, 'Não foi possível alterar a visibilidade do projeto.'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (project: ProjectRecord) => {
    if (project.locked) {
      notifyPaywall();
      return;
    }
    if (!window.confirm(`Eliminar o projeto "${project.name}"? As tarefas associadas podem ser removidas.`)) {
      return;
    }
    setBusyId(project.id);
    setActionError(null);
    setNotice(null);
    try {
      await apiJson<{ success: boolean }>(`/api/projects/${project.id}`, { method: 'DELETE' });
      setProjects((prev) => prev.filter((item) => item.id !== project.id));
      if (form?.id === project.id) setForm(null);
      setNotice('Projeto eliminado.');
    } catch (error) {
      setActionError(errorMessage(error, 'Não foi possível eliminar o projeto.'));
    } finally {
      setBusyId(null);
    }
  };

  const openSaveAsTemplate = (project: ProjectRecord) => {
    if (project.locked) {
      notifyPaywall();
      return;
    }
    setSaveTemplateProjectId(project.id);
    setSaveTemplateName(`${project.name} (modelo)`);
    setActionError(null);
    setNotice(null);
  };

  const closeSaveAsTemplate = () => {
    setSaveTemplateProjectId(null);
    setSaveTemplateName('');
  };

  const confirmSaveAsTemplate = async () => {
    if (!saveTemplateProjectId || !saveTemplateName.trim()) return;

    const project = projects.find((p) => p.id === saveTemplateProjectId);
    if (!project) return;

    setSavingAsTemplateId(saveTemplateProjectId);
    setActionError(null);
    setNotice(null);

    try {
      // Fetch tasks for the project
      const tasksData = await apiJson<{ tasks: Array<{
        name: string;
        description: string | null;
        estimatedSeconds: number | null;
        position: number;
      }> }>(`/api/projects/${saveTemplateProjectId}/tasks`);

      const payload = {
        name: saveTemplateName.trim(),
        description: project.description ?? '',
        sourceType: 'from_project' as const,
        sourceProjectId: saveTemplateProjectId,
        data: {
          project: {
            name: project.name,
            description: project.description ?? '',
            color: project.color ?? DEFAULT_COLOR,
            estimatedSeconds: project.estimatedSeconds ?? undefined,
            pomodoroConfig: { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
          },
          tasks: tasksData.tasks.map((t) => ({
            name: t.name,
            description: t.description ?? '',
            estimatedSeconds: t.estimatedSeconds ?? undefined,
            position: t.position ?? 0,
          })),
        },
      };

      await apiJson<{ template: unknown }>('/api/templates', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setNotice('Modelo criado com sucesso.');
      closeSaveAsTemplate();
    } catch (error) {
      setActionError(errorMessage(error, 'Não foi possível criar o modelo.'));
    } finally {
      setSavingAsTemplateId(null);
    }
  };

  return (
    <PageShell>
      <PageHeader
        title="Projetos"
        description="Organiza projetos por cliente, com valor/hora e contagem de tarefas."
        onNew={openCreate}
        newLabel="Novo projeto"
        newTarget="new-project"
        canCreate={Boolean(sessionUser)}
      />

      {sessionUser === null ? (
        <LoginRequired resource="os teus projetos" />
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
              title={form.id ? 'Editar projeto' : 'Novo projeto'}
              onClose={closeForm}
              error={formError}
              submitting={submitting}
              submitLabel={form.id ? 'Guardar alterações' : 'Criar projeto'}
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
                    placeholder="Nome do projeto"
                    maxLength={200}
                    className={inputClass}
                  />
                </Field>
                <Field label="Cliente">
                  <HybridCombobox
                    value={form.clientName}
                    selectedValue={form.clientId || null}
                    onChangeText={(text) => {
                      const match = clients.find(
                        (client) => client.name.trim().toLowerCase() === text.trim().toLowerCase()
                      );
                      setForm((prev) =>
                        prev ? { ...prev, clientName: text, clientId: match?.id ?? '' } : prev
                      );
                    }}
                    onSelect={(option) =>
                      setForm((prev) =>
                        prev ? { ...prev, clientId: option.value, clientName: option.label } : prev
                      )
                    }
                    options={clients.map((client) => ({
                      value: client.id,
                      label: `${client.name}${client.locked ? ' (bloqueado)' : ''}`,
                    }))}
                    placeholder="Sem cliente"
                    emptyHint="Cliente novo"
                  />
                </Field>
                <ColorField
                  value={form.color}
                  onChange={(color) => setForm((prev) => (prev ? { ...prev, color } : prev))}
                />
                <RateField
                  value={form.rate}
                  onChange={(rate) => setForm((prev) => (prev ? { ...prev, rate } : prev))}
                  hint="Deixa vazio para herdar do cliente."
                />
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
                    placeholder="Ex.: 480"
                    className={`${inputClass} font-metric`}
                  />
                </Field>
                <p className="font-body text-[11px] text-muted md:col-span-2">
                  Opcional. Se ficar vazio, o progresso do projeto usa a soma das estimativas das tarefas.
                </p>
                <Field label="Descrição" className="md:col-span-2">
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) =>
                        prev ? { ...prev, description: event.target.value } : prev
                      )
                    }
                    placeholder="Descrição opcional do projeto"
                    rows={3}
                    className={`${inputClass} resize-y`}
                  />
                </Field>
              </div>
              {clients.length === 0 && (
                <p className="font-body text-body-sm text-muted">
                  Ainda não tens clientes. Escreve o nome no campo Cliente para criares um cliente
                  novo ao guardar o projeto.
                </p>
              )}
            </FormCard>
          )}

          {pendingNewClient && form && (
            <QuickCreateModal
              title={`Criar cliente «${pendingNewClient}»`}
              description="O cliente ainda não existe. Confirma para o criar e guardar o projeto."
              hiddenValues={{ clientName: pendingNewClient, projectName: form.name }}
              submitLabel="Criar cliente e guardar projeto"
              submitting={creatingClient}
              error={clientModalError}
              onCancel={() => {
                setPendingNewClient(null);
                setClientModalError(null);
              }}
              onSubmit={() => void confirmCreateClient()}
            />
          )}

          {loading && projects.length === 0 ? (
            <LoadingCard label="A carregar projetos…" />
          ) : projects.length === 0 ? (
            <EmptyCard
              title="Sem projetos"
              description="Cria o primeiro projeto para começares a organizar tarefas."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {projects.map((project) => (
                <li
                  key={project.id}
                  className={`surface-card rounded-lg p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between ${
                    project.hidden || project.locked ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 mt-1.5 border border-border-subtle"
                      style={{ backgroundColor: project.color ?? DEFAULT_COLOR }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-title text-title-sm break-words">{project.name}</p>
                        {project.hidden && <HiddenBadge />}
                        {project.locked && (
                          <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] inline-flex items-center gap-1 text-accent">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Bloqueado
                          </span>
                        )}
                        {project.client && (
                          <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-muted">
                            {project.client.name}
                          </span>
                        )}
                      </div>
                      {project.description && (
                        <p className="font-body text-body-sm text-muted break-words whitespace-pre-line">
                          {project.description}
                        </p>
                      )}
                      <p className="font-body text-body-sm text-muted">
                        {formatRate(project.hourlyRate, 'Sem valor/hora')} ·{' '}
                        {plural(project._count?.tasks ?? 0, 'tarefa', 'tarefas')}
                        {project.client ? '' : ' · Sem cliente'}
                      </p>
                      <ProjectEstimateBar
                        projectEstimateSeconds={project.estimatedSeconds}
                        tasks={project.tasks ?? []}
                        className="mt-1 max-w-md"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Link
                      href={`/tasks?projectId=${encodeURIComponent(project.id)}`}
                      onClick={(event) => {
                        if (project.locked) {
                          event.preventDefault();
                          notifyPaywall();
                        }
                      }}
                      className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1.5 hover:border-[color:var(--accent)] transition-colors"
                    >
                      <ListTodo className="w-3.5 h-3.5" aria-hidden="true" />
                      Tarefas
                    </Link>
                    <ActionButton
                      onClick={() => openEdit(project)}
                      icon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Editar
                    </ActionButton>
                    <ActionButton
                      onClick={() => void toggleHidden(project)}
                      disabled={busyId === project.id}
                      icon={
                        project.hidden ? (
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        )
                      }
                    >
                      {project.hidden ? 'Mostrar' : 'Esconder'}
                    </ActionButton>
                    <ActionButton
                      onClick={() => void remove(project)}
                      disabled={busyId === project.id}
                      icon={<Trash2 className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Eliminar
                    </ActionButton>
                    <ActionButton
                      onClick={() => openSaveAsTemplate(project)}
                      icon={<FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      disabled={savingAsTemplateId === project.id}
                    >
                      Guardar como modelo
                    </ActionButton>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {saveTemplateProjectId && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              onClick={closeSaveAsTemplate}
              role="dialog"
              aria-modal="true"
              aria-labelledby="save-template-title"
            >
              <div
                className="surface-card rounded-lg p-4 w-full max-w-md"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-2 mb-4">
                  <h2 id="save-template-title" className="font-title text-title-sm">
                    Guardar como modelo
                  </h2>
                  <button
                    type="button"
                    onClick={closeSaveAsTemplate}
                    aria-label="Fechar"
                    className="text-muted hover:text-accent shrink-0"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <p className="font-body text-body-sm text-muted mb-4">
                  Dá um nome ao modelo baseado no projeto <strong>{projects.find((p) => p.id === saveTemplateProjectId)?.name}</strong>.
                </p>

                <Field label="Nome do modelo">
                  <input
                    type="text"
                    value={saveTemplateName}
                    onChange={(event) => setSaveTemplateName(event.target.value)}
                    placeholder="Nome do modelo"
                    maxLength={200}
                    className={inputClass}
                    autoFocus
                  />
                </Field>

                {actionError && savingAsTemplateId === saveTemplateProjectId && (
                  <Notice tone="error">
                    {actionError}
                  </Notice>
                )}

                <div className="flex flex-wrap gap-2 mt-4">
                  <PrimaryButton
                    onClick={confirmSaveAsTemplate}
                    disabled={savingAsTemplateId === saveTemplateProjectId || !saveTemplateName.trim()}
                  >
                    {savingAsTemplateId === saveTemplateProjectId ? 'A guardar…' : 'Criar modelo'}
                  </PrimaryButton>
                  <button
                    type="button"
                    onClick={closeSaveAsTemplate}
                    disabled={savingAsTemplateId === saveTemplateProjectId}
                    className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </PageShell>
  );
}
