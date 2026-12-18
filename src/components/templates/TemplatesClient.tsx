'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  Edit2,
  FileText,
  Lock,
  Plus,
  Save,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { HybridCombobox } from '@/components/ui/HybridCombobox';
import { QuickCreateModal } from '@/components/ui/QuickCreateModal';
import { useSessionUser } from '@/lib/use-session';
import { notifyPaywall } from '@/lib/paywall';
import {
  apiJson,
  errorMessage,
  parseMinutesInput,
  secondsToMinutesInput,
  type TemplateRecord,
  type ClientRecord,
} from '@/components/management/utils';
import {
  ActionButton,
  EmptyCard,
  Field,
  FormCard,
  LoadingCard,
  LoginRequired,
  Notice,
  PageHeader,
  PrimaryButton,
  inputClass,
} from '@/components/management/ui';

interface TemplateForm {
  id: string | null;
  name: string;
  description: string;
  tasks: Array<{
    id: string;
    name: string;
    description: string;
    estimatedMinutes: string;
    position: number;
  }>;
}

interface UseTemplateForm {
  templateId: string;
  projectName: string;
  clientId: string;
  clientName: string;
}

export default function TemplatesClient() {
  const sessionUser = useSessionUser();
  const [templates, setTemplates] = useState<TemplateRecord[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<TemplateForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [useTemplateForm, setUseTemplateForm] = useState<UseTemplateForm | null>(null);
  const [useTemplateError, setUseTemplateError] = useState<string | null>(null);
  const [useTemplateSubmitting, setUseTemplateSubmitting] = useState(false);
  const [pendingNewClient, setPendingNewClient] = useState<string | null>(null);
  const [creatingClient, setCreatingClient] = useState(false);
  const [clientModalError, setClientModalError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [templatesData, clientsData] = await Promise.all([
        apiJson<{ templates: TemplateRecord[] }>('/api/templates'),
        apiJson<{ clients: ClientRecord[] }>('/api/clients'),
      ]);
      setTemplates(templatesData.templates);
      setClients(clientsData.clients);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Não foi possível carregar os modelos.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (sessionUser) void load();
  }, [sessionUser, load]);

  const openCreate = () => {
    setFormError(null);
    setActionError(null);
    setNotice(null);
    setForm({
      id: null,
      name: '',
      description: '',
      tasks: [{ id: crypto.randomUUID(), name: '', description: '', estimatedMinutes: '', position: 0 }],
    });
  };

  const openEdit = (template: TemplateRecord) => {
    if (template.locked) {
      notifyPaywall({ resource: 'templates' });
      return;
    }
    setFormError(null);
    setActionError(null);
    setNotice(null);
    const templateData = template.data as {
      project: { name: string; description?: string; color?: string; pomodoroConfig?: unknown };
      tasks: Array<{ name: string; description?: string; estimatedSeconds?: number; position: number }>;
    };
    setForm({
      id: template.id,
      name: template.name,
      description: template.description ?? '',
      tasks: templateData.tasks.map((t, idx) => ({
        id: crypto.randomUUID(),
        name: t.name,
        description: t.description ?? '',
        estimatedMinutes: secondsToMinutesInput(t.estimatedSeconds),
        position: t.position ?? idx,
      })),
    });
  };

  const closeForm = () => {
    setForm(null);
    setFormError(null);
  };

  const addTask = () => {
    if (!form) return;
    const newTask = {
      id: crypto.randomUUID(),
      name: '',
      description: '',
      estimatedMinutes: '',
      position: form.tasks.length,
    };
    setForm((prev) => (prev ? { ...prev, tasks: [...prev.tasks, newTask] } : prev));
  };

  const removeTask = (taskId: string) => {
    if (!form || form.tasks.length <= 1) return;
    setForm((prev) =>
      prev ? { ...prev, tasks: prev.tasks.filter((t) => t.id !== taskId) } : prev
    );
  };

  const updateTask = (taskId: string, field: string, value: string) => {
    if (!form) return;
    setForm((prev) =>
      prev
        ? {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId ? { ...t, [field]: value } : t
            ),
          }
        : prev
    );
  };

  const submit = async () => {
    if (!form) return;
    const name = form.name.trim();
    if (!name) {
      setFormError('O nome é obrigatório.');
      return;
    }
    if (form.tasks.some((t) => !t.name.trim())) {
      setFormError('Todas as tarefas precisam de um nome.');
      return;
    }

    const tasksPayload = form.tasks.map((t) => {
      const parsed = parseMinutesInput(t.estimatedMinutes);
      return {
        name: t.name.trim(),
        description: t.description.trim(),
        estimatedSeconds: parsed.seconds,
        position: t.position,
      };
    });

    const payload = {
      name,
      description: form.description.trim(),
      sourceType: 'manual' as const,
      data: {
        project: {
          name,
          description: form.description.trim(),
          color: '#6366f1',
          pomodoroConfig: { work: 25, shortBreak: 5, longBreak: 15, longBreakInterval: 4 },
        },
        tasks: tasksPayload,
      },
    };

    setSubmitting(true);
    setFormError(null);
    try {
      if (form.id) {
        await apiJson<{ template: TemplateRecord }>(`/api/templates/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setNotice('Modelo atualizado.');
      } else {
        await apiJson<{ template: TemplateRecord }>('/api/templates', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Modelo criado.');
      }
      setForm(null);
      await load();
    } catch (error) {
      setFormError(errorMessage(error, 'Não foi possível guardar o modelo.'));
    } finally {
      setSubmitting(false);
    }
  };

  const openUseTemplate = (template: TemplateRecord) => {
    if (template.locked) {
      notifyPaywall({ resource: 'templates' });
      return;
    }
    setUseTemplateError(null);
    setUseTemplateForm({
      templateId: template.id,
      projectName: '',
      clientId: '',
      clientName: '',
    });
  };

  const closeUseTemplate = () => {
    setUseTemplateForm(null);
    setUseTemplateError(null);
  };

  const persistUseTemplate = async (clientId: string | null) => {
    if (!useTemplateForm) return;
    const selectedTemplate = templates.find((item) => item.id === useTemplateForm.templateId);
    if (selectedTemplate?.locked) {
      notifyPaywall({ resource: 'templates' });
      return;
    }
    const projectName = useTemplateForm.projectName.trim();
    setUseTemplateSubmitting(true);
    setUseTemplateError(null);
    try {
      await apiJson<{ project: unknown }>('/api/projects/from-template', {
        method: 'POST',
        body: JSON.stringify({
          templateId: useTemplateForm.templateId,
          projectName,
          clientId,
        }),
      });
      setNotice('Projeto criado a partir do modelo.');
      setUseTemplateForm(null);
    } catch (error) {
      setUseTemplateError(errorMessage(error, 'Não foi possível criar o projeto.'));
    } finally {
      setUseTemplateSubmitting(false);
    }
  };

  const submitUseTemplate = async () => {
    if (!useTemplateForm) return;
    const projectName = useTemplateForm.projectName.trim();
    if (!projectName) {
      setUseTemplateError('O nome do projeto é obrigatório.');
      return;
    }
    if (!useTemplateForm.clientId && useTemplateForm.clientName.trim()) {
      setClientModalError(null);
      setPendingNewClient(useTemplateForm.clientName.trim());
      return;
    }
    await persistUseTemplate(useTemplateForm.clientId || null);
  };

  const confirmCreateClient = async () => {
    if (!pendingNewClient) return;
    setCreatingClient(true);
    setClientModalError(null);
    try {
      const data = await apiJson<{ client: ClientRecord }>('/api/clients', {
        method: 'POST',
        body: JSON.stringify({ name: pendingNewClient }),
      });
      const newClientId = data.client.id;
      setPendingNewClient(null);
      await persistUseTemplate(newClientId);
    } catch (error) {
      setClientModalError(errorMessage(error, 'Não foi possível criar o cliente.'));
    } finally {
      setCreatingClient(false);
    }
  };

  const remove = async (template: TemplateRecord) => {
    if (template.locked) {
      notifyPaywall({ resource: 'templates' });
      return;
    }
    if (!window.confirm(`Eliminar o modelo "${template.name}"?`)) return;
    setDeletingId(template.id);
    setActionError(null);
    setNotice(null);
    try {
      await apiJson<{ success: boolean }>(`/api/templates/${template.id}`, {
        method: 'DELETE',
      });
      setTemplates((prev) => prev.filter((item) => item.id !== template.id));
      if (form?.id === template.id) setForm(null);
      setNotice('Modelo eliminado.');
    } catch (error) {
      setActionError(errorMessage(error, 'Não foi possível eliminar o modelo.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <PageShell>
      <PageHeader
        title="Modelos de projeto"
        description="Cria modelos reutilizáveis com tarefas pré-definidas para novos projetos."
        onNew={openCreate}
        newLabel="Novo modelo"
        newTarget="new-template"
        canCreate={Boolean(sessionUser)}
      />

      {sessionUser === null ? (
        <LoginRequired resource="os teus modelos" />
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
              title={form.id ? 'Editar modelo' : 'Novo modelo'}
              onClose={closeForm}
              error={formError}
              submitting={submitting}
              submitLabel={form.id ? 'Guardar alterações' : 'Criar modelo'}
              onSubmit={() => void submit()}
            >
              <div className="grid grid-cols-1 gap-3">
                <Field label="Nome">
                  <input
                    type="text"
                    value={form.name}
                    onChange={(event) =>
                      setForm((prev) =>
                        prev ? { ...prev, name: event.target.value } : prev
                      )
                    }
                    placeholder="Nome do modelo"
                    maxLength={200}
                    className={inputClass}
                  />
                </Field>
                <Field label="Descrição">
                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      setForm((prev) =>
                        prev ? { ...prev, description: event.target.value } : prev
                      )
                    }
                    placeholder="Descrição opcional do modelo"
                    rows={3}
                    className={`${inputClass} resize-y`}
                  />
                </Field>
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-label text-[11px] text-muted">Tarefas do modelo</h3>
                  <ActionButton onClick={addTask} icon={<Plus className="w-3.5 h-3.5" />}>
                    Adicionar tarefa
                  </ActionButton>
                </div>
                {form.tasks.map((task, idx) => (
                  <div
                    key={task.id}
                    className="surface-panel rounded-lg p-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3"
                  >
                    <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <Field label="Nome" className="min-w-0">
                        <input
                          type="text"
                          value={task.name}
                          onChange={(event) => updateTask(task.id, 'name', event.target.value)}
                          placeholder="Nome da tarefa"
                          maxLength={200}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Descrição" className="min-w-0">
                        <input
                          type="text"
                          value={task.description}
                          onChange={(event) => updateTask(task.id, 'description', event.target.value)}
                          placeholder="Descrição opcional"
                          maxLength={500}
                          className={inputClass}
                        />
                      </Field>
                      <Field label="Estimativa (min)" className="min-w-0">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={task.estimatedMinutes}
                          onChange={(event) =>
                            updateTask(task.id, 'estimatedMinutes', event.target.value)
                          }
                          placeholder="Opcional"
                          maxLength={6}
                          className={`${inputClass} font-metric`}
                        />
                      </Field>
                    </div>
                    {form.tasks.length > 1 && (
                      <ActionButton
                        onClick={() => removeTask(task.id)}
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        title="Remover tarefa"
                      >
                        Remover
                      </ActionButton>
                    )}
                  </div>
                ))}
              </div>
            </FormCard>
          )}

          {useTemplateForm && (
            <FormCard
              title="Usar modelo"
              onClose={closeUseTemplate}
              error={useTemplateError}
              submitting={useTemplateSubmitting}
              submitLabel="Criar projeto"
              onSubmit={() => void submitUseTemplate()}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Field label="Nome do projeto">
                  <input
                    type="text"
                    value={useTemplateForm.projectName}
                    onChange={(event) =>
                      setUseTemplateForm((prev) =>
                        prev ? { ...prev, projectName: event.target.value } : prev
                      )
                    }
                    placeholder="Nome do novo projeto"
                    maxLength={200}
                    className={inputClass}
                  />
                </Field>
                <Field label="Cliente (opcional)">
                  <HybridCombobox
                    value={useTemplateForm.clientName}
                    selectedValue={useTemplateForm.clientId || null}
                    onChangeText={(text) => {
                      const match = clients.find(
                        (client) => client.name.trim().toLowerCase() === text.trim().toLowerCase()
                      );
                      setUseTemplateForm((prev) =>
                        prev ? { ...prev, clientName: text, clientId: match?.id ?? '' } : prev
                      );
                    }}
                    onSelect={(option) =>
                      setUseTemplateForm((prev) =>
                        prev ? { ...prev, clientId: option.value, clientName: option.label } : prev
                      )
                    }
                    options={clients.map((client) => ({
                      value: client.id,
                      label: client.name,
                    }))}
                    placeholder="Sem cliente"
                    emptyHint="Cliente novo"
                  />
                </Field>
              </div>
            </FormCard>
          )}

          {pendingNewClient && useTemplateForm && (
            <QuickCreateModal
              title={`Criar cliente «${pendingNewClient}»`}
              description="O cliente ainda não existe. Confirma para o criar e guardar o projeto a partir do modelo."
              hiddenValues={{ clientName: pendingNewClient, projectName: useTemplateForm.projectName }}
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

          {loading && templates.length === 0 ? (
            <LoadingCard label="A carregar modelos…" />
          ) : templates.length === 0 ? (
            <EmptyCard
              title="Sem modelos"
              description="Cria o primeiro modelo para acelerares a criação de projetos futuros."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {templates.map((template) => {
                const templateData = template.data as {
                  project: { name: string; description?: string; color?: string };
                  tasks: Array<{ name: string; description?: string; estimatedSeconds?: number }>;
                };
                const isTeam = !!template.teamId;
                return (
                  <li
                    key={template.id}
                    className={`surface-card rounded-lg p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between ${
                      template.locked ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: `${templateData.project.color ?? '#6366f1'}20` }}
                      >
                        <FileText className="w-5 h-5" style={{ color: templateData.project.color ?? '#6366f1' }} aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-title text-title-sm break-words">{template.name}</p>
                          {template.locked && (
                            <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-accent inline-flex items-center gap-1">
                              <Lock className="w-3 h-3" aria-hidden="true" />
                              Bloqueado
                            </span>
                          )}
                          {isTeam && (
                            <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-muted">
                              <Users className="w-3 h-3" aria-hidden="true" />
                              Equipa
                            </span>
                          )}
                          {template.sourceType === 'from_project' && (
                            <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-muted">
                              De projeto
                            </span>
                          )}
                        </div>
                        {template.description && (
                          <p className="font-body text-body-sm text-muted break-words whitespace-pre-line">
                            {template.description}
                          </p>
                        )}
                        <p className="font-body text-body-sm text-muted">
                          {templateData.tasks.length} {templateData.tasks.length === 1 ? 'tarefa' : 'tarefas'}
                          {template.sourceProject && (
                            <>
                              {' · '}
                              <span className="underline cursor-default" title={`Origem: ${template.sourceProject.name}`}>
                                de "{template.sourceProject.name}"
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      <ActionButton
                        onClick={() => openUseTemplate(template)}
                        icon={<Copy className="w-3.5 h-3.5" />}
                      >
                        Usar modelo
                      </ActionButton>
                      <ActionButton
                        onClick={() => openEdit(template)}
                        icon={<Edit2 className="w-3.5 h-3.5" />}
                      >
                        Editar
                      </ActionButton>
                      <ActionButton
                        onClick={() => void remove(template)}
                        disabled={deletingId === template.id}
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                      >
                        Eliminar
                      </ActionButton>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </PageShell>
  );
}