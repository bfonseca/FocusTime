'use client';

import { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, Pencil, Trash2 } from 'lucide-react';
import { PageShell } from '@/components/ui/PageShell';
import { Select } from '@/components/ui/Select';
import { AddressFields, EMPTY_ADDRESS, addressFromRecord, type AddressValue } from '@/components/management/address-fields';
import { postalCodeError } from '@/lib/location';
import { useSessionUser } from '@/lib/use-session';
import { notifyPaywall } from '@/lib/paywall';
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

interface ClientForm extends AddressValue {
  id: string | null;
  name: string;
  color: string;
  rate: string;
  taxId: string;
  email: string;
  phone: string;
  socialNetworks: string;
}

interface TeamOption {
  id: string;
  name: string;
}

export default function ClientsPage() {
  const sessionUser = useSessionUser();
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<ClientForm | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [addressErrors, setAddressErrors] = useState<Partial<Record<keyof AddressValue, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [teamsLoading, setTeamsLoading] = useState(true);
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');

  const loadTeams = useCallback(async () => {
    setTeamsLoading(true);
    try {
      const data = await apiJson<{ teams: TeamOption[] }>('/api/teams');
      const teamOptions = data.teams.map((team) => ({ id: team.id, name: team.name }));
      setTeams(teamOptions);
      // Load persisted team selection
      const stored = localStorage.getItem('management:teamId');
      if (stored && teamOptions.some((t) => t.id === stored)) {
        setSelectedTeamId(stored);
      }
    } catch {
      // If teams API fails (e.g., user has no teams plan), continue with empty list
      setTeams([]);
    } finally {
      setTeamsLoading(false);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const url = selectedTeamId ? `/api/clients?teamId=${encodeURIComponent(selectedTeamId)}` : '/api/clients';
      const data = await apiJson<{ clients: ClientRecord[] }>(url);
      setClients(data.clients);
      setLoadError(null);
    } catch (error) {
      setLoadError(errorMessage(error, 'Não foi possível carregar os clientes.'));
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
    setAddressErrors({});
    setActionError(null);
    setNotice(null);
    setForm({
      id: null,
      name: '',
      color: DEFAULT_COLOR,
      rate: '',
      taxId: '',
      email: '',
      phone: '',
      socialNetworks: '',
      ...EMPTY_ADDRESS,
    });
  };

  const openEdit = (client: ClientRecord) => {
    if (client.locked) {
      notifyPaywall();
      return;
    }
    setFormError(null);
    setAddressErrors({});
    setActionError(null);
    setNotice(null);
    setForm({
      id: client.id,
      name: client.name,
      color: client.color ?? DEFAULT_COLOR,
      rate: centsToEuroInput(client.hourlyRate),
      taxId: client.taxId ?? '',
      email: client.email ?? '',
      phone: client.phone ?? '',
      socialNetworks: client.socialNetworks ?? '',
      ...addressFromRecord(client),
    });
  };

  const closeForm = () => {
    setForm(null);
    setFormError(null);
    setAddressErrors({});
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
    const postalError = postalCodeError(form.country, form.postalCode);
    if (postalError) {
      setAddressErrors({ postalCode: postalError });
      setFormError(postalError);
      return;
    }
    setAddressErrors({});

    const payload = {
      name,
      color,
      hourlyRate: parsed.cents,
      taxId: form.taxId.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      socialNetworks: form.socialNetworks.trim(),
      addressLine1: form.addressLine1.trim(),
      addressLine2: form.addressLine2.trim(),
      postalCode: form.postalCode.trim(),
      locality: form.locality.trim(),
      city: form.city.trim(),
      district: form.district.trim(),
      country: form.country.trim(),
      teamId: selectedTeamId || null,
    };
    setSubmitting(true);
    setFormError(null);
    try {
      if (form.id) {
        await apiJson<{ client: ClientRecord }>(`/api/clients/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setNotice('Cliente atualizado.');
      } else {
        await apiJson<{ client: ClientRecord }>('/api/clients', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setNotice('Cliente criado.');
      }
      setForm(null);
      await load();
    } catch (error) {
      setFormError(errorMessage(error, 'Não foi possível guardar o cliente.'));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleHidden = async (client: ClientRecord) => {
    if (client.locked) {
      notifyPaywall();
      return;
    }
    setBusyId(client.id);
    setActionError(null);
    setNotice(null);
    try {
      const data = await apiJson<{ client: ClientRecord }>(`/api/clients/${client.id}`, {
        method: 'PUT',
        body: JSON.stringify({ hidden: !client.hidden }),
      });
      setClients((prev) =>
        prev.map((item) => (item.id === client.id ? { ...item, ...data.client } : item))
      );
      setNotice(client.hidden ? 'Cliente mostrado novamente.' : 'Cliente escondido.');
    } catch (error) {
      setActionError(errorMessage(error, 'Não foi possível alterar a visibilidade do cliente.'));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (client: ClientRecord) => {
    if (client.locked) {
      notifyPaywall();
      return;
    }
    if (!window.confirm(`Eliminar o cliente "${client.name}"?`)) return;
    setBusyId(client.id);
    setActionError(null);
    setNotice(null);
    try {
      await apiJson<{ success: boolean }>(`/api/clients/${client.id}`, { method: 'DELETE' });
      setClients((prev) => prev.filter((item) => item.id !== client.id));
      if (form?.id === client.id) setForm(null);
      setNotice('Cliente eliminado.');
    } catch (error) {
      setActionError(errorMessage(error, 'Não foi possível eliminar o cliente.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <PageShell>
      <PageHeader
        title="Clientes"
        description="Gere os clientes, o valor/hora e a visibilidade."
        onNew={openCreate}
        newLabel="Novo cliente"
        newTarget="new-client"
        canCreate={Boolean(sessionUser)}
      />

      {sessionUser === null ? (
        <LoginRequired resource="os teus clientes" />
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
              title={form.id ? 'Editar cliente' : 'Novo cliente'}
              onClose={closeForm}
              error={formError}
              submitting={submitting}
              submitLabel={form.id ? 'Guardar alterações' : 'Criar cliente'}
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
                    placeholder="Nome do cliente"
                    maxLength={200}
                    className={inputClass}
                  />
                </Field>
                <ColorField
                  value={form.color}
                  onChange={(color) => setForm((prev) => (prev ? { ...prev, color } : prev))}
                />
                <RateField
                  value={form.rate}
                  onChange={(rate) => setForm((prev) => (prev ? { ...prev, rate } : prev))}
                  hint="Deixa vazio para não definir valor/hora neste cliente."
                />
                <Field label="Identificação fiscal (NIF/NIPC/VAT)">
                  <input
                    type="text"
                    value={form.taxId}
                    onChange={(event) =>
                      setForm((prev) => (prev ? { ...prev, taxId: event.target.value } : prev))
                    }
                    placeholder="Opcional"
                    maxLength={100}
                    className={inputClass}
                  />
                </Field>
                <Field label="E-mail">
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm((prev) => (prev ? { ...prev, email: event.target.value } : prev))
                    }
                    placeholder="Opcional"
                    maxLength={200}
                    className={inputClass}
                  />
                </Field>
                <Field label="Telefone">
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(event) =>
                      setForm((prev) => (prev ? { ...prev, phone: event.target.value } : prev))
                    }
                    placeholder="Opcional"
                    maxLength={80}
                    className={inputClass}
                  />
                </Field>
                <Field label="Redes sociais">
                  <input
                    type="text"
                    value={form.socialNetworks}
                    onChange={(event) =>
                      setForm((prev) =>
                        prev ? { ...prev, socialNetworks: event.target.value } : prev
                      )
                    }
                    placeholder="Opcional (Instagram, LinkedIn, …)"
                    maxLength={1000}
                    className={inputClass}
                  />
                </Field>
                <div className="md:col-span-2">
                  <AddressFields
                    idPrefix="client-address"
                    value={form}
                    errors={addressErrors}
                    onChange={(patch) => {
                      setForm((prev) => (prev ? { ...prev, ...patch } : prev));
                      if (patch.postalCode !== undefined || patch.country !== undefined) {
                        setAddressErrors({});
                      }
                    }}
                  />
                </div>
              </div>
            </FormCard>
          )}

          {loading && clients.length === 0 ? (
            <LoadingCard label="A carregar clientes…" />
          ) : clients.length === 0 ? (
            <EmptyCard
              title="Sem clientes"
              description="Cria o primeiro cliente para associares projetos e valores/hora."
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {clients.map((client) => (
                <li
                  key={client.id}
                  className={`surface-card rounded-lg p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                    client.hidden || client.locked ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 mt-1.5 border border-border-subtle"
                      style={{ backgroundColor: client.color ?? DEFAULT_COLOR }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-title text-title-sm break-words">{client.name}</p>
                        {client.hidden && <HiddenBadge />}
                        {client.locked && (
                          <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] inline-flex items-center gap-1 text-accent">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            Bloqueado
                          </span>
                        )}
                      </div>
                      <p className="font-body text-body-sm text-muted">
                        {formatRate(client.hourlyRate)} ·{' '}
                        {plural(client._count?.projects ?? 0, 'projeto', 'projetos')}
                      </p>
                      {(client.taxId || client.email || client.phone) && (
                        <p className="font-body text-[11px] text-muted break-words">
                          {[
                            client.taxId ? `NIF ${client.taxId}` : null,
                            client.email,
                            client.phone,
                            [client.locality, client.city].filter(Boolean).join(', ') || null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <ActionButton
                      onClick={() => openEdit(client)}
                      icon={<Pencil className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Editar
                    </ActionButton>
                    <ActionButton
                      onClick={() => void toggleHidden(client)}
                      disabled={busyId === client.id}
                      icon={
                        client.hidden ? (
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        )
                      }
                    >
                      {client.hidden ? 'Mostrar' : 'Esconder'}
                    </ActionButton>
                    <ActionButton
                      onClick={() => void remove(client)}
                      disabled={busyId === client.id}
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
