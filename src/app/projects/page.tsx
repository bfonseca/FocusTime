'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, ListTodo, Pencil, Trash2 } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { useSessionUser } from '@/lib/use-session';
import {
  DEFAULT_COLOR,
  apiJson,
  centsToEuroInput,
  errorMessage,
  formatRate,
  isValidColor,
  parseEuroInput,
  plural,
  type ClientRecord,
  type ProjectRecord,
} from '@/components/management/utils';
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
  RateField,
  inputClass,
} from '@/components/management/ui';

interface ProjectForm {
  id: string | null;
  name: string;
  description: string;
  color: string;
  clientId: string;
  rate: string;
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

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [projectsData, clientsData] = await Promise.all([
        apiJson<{ projects: ProjectRecord[] }>('/api/projects'),
        apiJson<{ clients: ClientRecord[] }>('/api/clients'),
      ]);
      setProjects(projectsData.projects);
      setClients(clientsData.clients);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Não foi possível carregar os projetos.'));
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
      color: DEFAULT_COLOR,
      clientId: '',
      rate: '',
    });
  };

  const openEdit = (project: ProjectRecord) => {
    setFormError(null);
    setActionError(null);
    setNotice(null);
    setForm({
      id: project.id,
      name: project.name,
      description: project.description ?? '',
      color: project.color ?? DEFAULT_COLOR,
      clientId: project.clientId ?? '',
      rate: centsToEuroInput(project.hourlyRate),
    });
  };

  const closeForm = () => {
    setForm(null);
    setFormError(null);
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

    const payload = {
      name,
      description: form.description.trim(),
      color,
      clientId: form.clientId || null,
      hourlyRate: parsed.cents,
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

  const toggleHidden = async (project: ProjectRecord) => {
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

  return (
    <PageShell>
      <PageHeader
        title="Projetos"
        description="Organiza projetos por cliente, com valor/hora e contagem de tarefas."
        onNew={openCreate}
        newLabel="Novo projeto"
        canCreate={Boolean(sessionUser)}
      />

      {sessionUser === null ? (
        <LoginRequired resource="os teus projetos" />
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
                  <select
                    value={form.clientId}
                    onChange={(event) =>
                      setForm((prev) => (prev ? { ...prev, clientId: event.target.value } : prev))
                    }
                    className={inputClass}
                  >
                    <option value="">Sem cliente</option>
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name}
                        {client.hidden ? ' (escondido)' : ''}
                      </option>
                    ))}
                  </select>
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
                  Ainda não tens clientes.{' '}
                  <Link href="/clients" className="text-accent underline">
                    Cria um cliente
                  </Link>{' '}
                  para poderes associar projetos.
                </p>
              )}
            </FormCard>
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
                    project.hidden ? 'opacity-70' : ''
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
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Link
                      href={`/tasks?projectId=${encodeURIComponent(project.id)}`}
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
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </PageShell>
  );
}
