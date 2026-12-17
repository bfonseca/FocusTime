'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle,
  Download,
  Eye,
  Loader2,
  Mail,
  Search,
  Settings,
  User as UserIcon,
  Users as UsersIcon,
  XCircle,
} from 'lucide-react';
import { Select } from '@/components/ui/Select';
import {
  AdminField,
  AdminPageHeader,
  AdminTable,
  AdminToolbar,
  ConfirmDialog,
  EmptyState,
  Notice,
  SaveBar,
  StatusBadge,
  useAdmin,
} from '@/components/admin/ui';

type UserTier = 'FREE' | 'PERSONAL' | 'PERSONAL_PLUS' | 'TEAM' | 'TEAM_PLUS';
type UserStatus = 'all' | 'active' | 'suspended' | 'verified' | 'unverified' | 'subscribed';
type ConfirmVariant = 'destructive' | 'primary';

interface UserSummary {
  id: string;
  email: string;
  name: string | null;
  tier: UserTier;
  hourlyRate: number | null;
  emailVerified: boolean;
  suspendedAt: string | null;
  subscriptionStatus: string | null;
  subscriptionPeriodEnd: string | null;
  createdAt: string;
  _count: {
    clients: number;
    projects: number;
    tasks: number;
    timerSessions: number;
    teamMemberships: number;
    ownedTeams: number;
  };
}

interface UserDetail extends UserSummary {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  teamMemberships: Array<{
    team: { id: string; name: string };
    role: string;
    joinedAt: string;
  }>;
  ownedTeams: Array<{
    id: string;
    name: string;
    createdAt: string;
  }>;
}

interface ListResponse {
  users: UserSummary[];
  total: number;
  page: number;
  pageSize: number;
}

interface DeletionRequest {
  id: string;
  createdAt: string;
  userId: string;
  email: string | null;
  archiveId: string | null;
  purgeAfter: string | null;
  stripeSubscriptionCanceled: boolean;
}

const TIER_LABELS: Record<UserTier, string> = {
  FREE: 'Gratuito',
  PERSONAL: 'Pessoal',
  PERSONAL_PLUS: 'Pessoal+',
  TEAM: 'Equipas',
  TEAM_PLUS: 'Equipas+',
};

const STATUS_OPTIONS: { value: UserStatus; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'active', label: 'Ativos' },
  { value: 'suspended', label: 'Suspensos' },
  { value: 'verified', label: 'Verificados' },
  { value: 'unverified', label: 'Não verificados' },
  { value: 'subscribed', label: 'Subscritos' },
];

const TIER_OPTIONS: { value: UserTier; label: string }[] = [
  { value: 'FREE', label: 'Gratuito' },
  { value: 'PERSONAL', label: 'Pessoal' },
  { value: 'PERSONAL_PLUS', label: 'Pessoal+' },
  { value: 'TEAM', label: 'Equipas' },
  { value: 'TEAM_PLUS', label: 'Equipas+' },
];

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function centsToEuro(cents: number | null): string {
  if (cents === null || cents === undefined) return '—';
  return (
    (cents / 100).toLocaleString('pt-PT', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + ' €'
  );
}

function euroToCents(euro: string): number | null {
  const num = parseFloat(euro.replace(',', '.').replace('€', '').trim());
  if (isNaN(num)) return null;
  return Math.round(num * 100);
}

function SubscriptionBadge({
  status,
  periodEnd,
}: {
  status: string | null;
  periodEnd: string | null;
}) {
  if (!status) return <span className="text-muted">—</span>;
  const toneMap: Record<string, 'ok' | 'info' | 'danger' | 'warn' | 'neutral'> = {
    ACTIVE: 'ok',
    TRIALING: 'info',
    CANCELED: 'neutral',
    PAST_DUE: 'danger',
    INCOMPLETE: 'warn',
  };
  const labelMap: Record<string, string> = {
    ACTIVE: 'Ativa',
    TRIALING: 'Trial',
    CANCELED: 'Cancelada',
    PAST_DUE: 'Atrasada',
    INCOMPLETE: 'Incompleta',
  };
  return (
    <StatusBadge tone={toneMap[status] ?? 'neutral'} dot>
      {labelMap[status] ?? status}
      {periodEnd && <span className="ml-1 opacity-70">até {formatDate(periodEnd)}</span>}
    </StatusBadge>
  );
}

function AccountStatusBadge({ suspendedAt }: { suspendedAt: string | null }) {
  if (suspendedAt) {
    return (
      <StatusBadge tone="danger" icon={<AlertCircle className="w-3 h-3" aria-hidden="true" />}>
        Suspenso
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="ok" icon={<CheckCircle className="w-3 h-3" aria-hidden="true" />}>
      Ativo
    </StatusBadge>
  );
}

function EmailVerifiedBadge({ verified }: { verified: boolean }) {
  return verified ? (
    <StatusBadge tone="ok" icon={<CheckCircle className="w-3 h-3" aria-hidden="true" />}>
      Verificado
    </StatusBadge>
  ) : (
    <StatusBadge tone="warn" icon={<XCircle className="w-3 h-3" aria-hidden="true" />}>
      Não verificado
    </StatusBadge>
  );
}

function TierBadge({ tier }: { tier: UserTier }) {
  const tones: Record<UserTier, 'neutral' | 'info' | 'ok'> = {
    FREE: 'neutral',
    PERSONAL: 'info',
    PERSONAL_PLUS: 'info',
    TEAM: 'ok',
    TEAM_PLUS: 'ok',
  };
  return <StatusBadge tone={tones[tier]}>{TIER_LABELS[tier]}</StatusBadge>;
}

export function AdminUsers() {
  const { adminEmail } = useAdmin();
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [tier, setTier] = useState<UserTier | ''>('');
  const [status, setStatus] = useState<UserStatus>('all');
  const [debouncedQ, setDebouncedQ] = useState('');

  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [editTier, setEditTier] = useState<UserTier>('FREE');
  const [deletionRequests, setDeletionRequests] = useState<DeletionRequest[]>([]);
  const [deletionLoading, setDeletionLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<() => void>(() => () => {});
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmMessage, setConfirmMessage] = useState('');
  const [confirmVariant, setConfirmVariant] = useState<ConfirmVariant>('destructive');
  const [confirmLabel, setConfirmLabel] = useState('Confirmar');
  const [confirmLoading, setConfirmLoading] = useState(false);

  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (debouncedQ) params.set('q', debouncedQ);
      if (tier) params.set('tier', tier);
      if (status && status !== 'all') params.set('status', status);

      const res = await fetch(`/api/admin/users?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Falhou');
      const data: ListResponse = await res.json();
      setUsers(data.users);
      setTotal(data.total);
    } catch {
      setError('Não foi possível carregar os utilizadores.');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedQ, tier, status]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedQ(q), 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [q]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadDetail = useCallback(async (userId: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Falhou');
      const { user } = await res.json();
      setSelectedUser(user);
      if (user) setEditTier(user.tier);
      setSaveStatus(null);
      setSaveError(null);
    } catch {
      setSaveError('Não foi possível carregar os detalhes.');
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleSelect = useCallback(
    (user: UserSummary) => {
      void loadDetail(user.id);
    },
    [loadDetail]
  );

  const exportUser = useCallback(async (userId: string, email: string) => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/export`, { credentials: 'include' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSaveError(body?.error ?? 'Não foi possível exportar os dados.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `focustime-export-${email.replace(/[^a-z0-9._-]+/gi, '_')}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setSaveError('Sem ligação ao servidor.');
    }
  }, []);

  const loadDeletionRequests = useCallback(async () => {
    setDeletionLoading(true);
    try {
      const res = await fetch('/api/admin/gdpr/deletion-requests', { credentials: 'include' });
      const body = await res.json().catch(() => ({}));
      if (res.ok) setDeletionRequests(body.requests ?? []);
    } catch {
      // silencioso: a lista principal continua disponível
    } finally {
      setDeletionLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDeletionRequests();
  }, [loadDeletionRequests]);

  const handleSave = useCallback(async () => {
    if (!selectedUser) return;
    setSaving(true);
    setSaveError(null);
    setSaveStatus(null);

    const hourlyRateInput = (
      document.getElementById('hourlyRateInput') as HTMLInputElement | null
    )?.value;
    const hourlyRate = hourlyRateInput ? euroToCents(hourlyRateInput) : selectedUser.hourlyRate;

    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: (document.getElementById('nameInput') as HTMLInputElement | null)?.value || null,
          tier: editTier,
          hourlyRate,
          emailVerified: (
            document.getElementById('emailVerifiedInput') as HTMLInputElement | null
          )?.checked,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falhou ao guardar');
      setSaveStatus('Guardado com sucesso.');
      await load();
      await loadDetail(selectedUser.id);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Falhou ao guardar');
    } finally {
      setSaving(false);
    }
  }, [selectedUser, editTier, load, loadDetail]);

  const handleSuspend = useCallback(async () => {
    if (!selectedUser) return;
    setConfirmLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'suspend' }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Falhou ao suspender');
      }
      setConfirmOpen(false);
      await load();
      await loadDetail(selectedUser.id);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Falhou ao suspender');
    } finally {
      setConfirmLoading(false);
    }
  }, [selectedUser, load, loadDetail]);

  const handleReactivate = useCallback(async () => {
    if (!selectedUser) return;
    setConfirmLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reactivate' }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Falhou ao reativar');
      }
      setConfirmOpen(false);
      await load();
      await loadDetail(selectedUser.id);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Falhou ao reativar');
    } finally {
      setConfirmLoading(false);
    }
  }, [selectedUser, load, loadDetail]);

  const handleResetPassword = useCallback(async () => {
    if (!selectedUser) return;
    setConfirmLoading(true);
    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}/reset-password`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Falhou ao enviar email');
      }
      setConfirmOpen(false);
      setSaveStatus('Email de recuperação enviado.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Falhou ao enviar email');
    } finally {
      setConfirmLoading(false);
    }
  }, [selectedUser]);

  const requestConfirm = useCallback(
    (
      action: () => void,
      title: string,
      message: string,
      variant: ConfirmVariant = 'destructive',
      label = 'Confirmar'
    ) => {
      setConfirmAction(action);
      setConfirmTitle(title);
      setConfirmMessage(message);
      setConfirmVariant(variant);
      setConfirmLabel(label);
      setConfirmOpen(true);
    },
    []
  );

  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div className="admin-page">
      <AdminPageHeader
        breadcrumb={[
          { label: 'Pessoas e receita', href: '/admin/users' },
          { label: 'Utilizadores', href: '/admin/users' },
        ]}
        title="Utilizadores"
        description={`Sessão de ${adminEmail} · gestão de contas e permissões`}
        actions={
          <Link href="/admin/subscriptions" className="admin-btn">
            <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            Subscrições
          </Link>
        }
      />

      {error && (
        <Notice tone="error" className="mb-3" onDismiss={() => setError(null)}>
          {error}
        </Notice>
      )}

      <AdminToolbar
        search={
          <div className="relative w-full min-w-0">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Procurar por email ou nome…"
              className="admin-input pl-9"
              aria-label="Procurar utilizadores"
            />
          </div>
        }
        filters={
          <>
            <Select
              className="w-full sm:w-auto sm:min-w-[150px]"
              value={tier}
              onChange={(next) => setTier(next as UserTier | '')}
              options={[
                { value: '', label: 'Todos os planos' },
                ...TIER_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label })),
              ]}
            />
            <Select
              className="w-full sm:w-auto sm:min-w-[160px]"
              value={status}
              onChange={(next) => setStatus(next as UserStatus)}
              options={STATUS_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
            />
            <Select
              className="w-full sm:w-auto sm:min-w-[140px]"
              value={String(pageSize)}
              onChange={(next) => {
                setPageSize(Number(next));
                setPage(1);
              }}
              options={[
                { value: '10', label: '10 por página' },
                { value: '20', label: '20 por página' },
                { value: '50', label: '50 por página' },
              ]}
            />
          </>
        }
        meta={
          <span className="font-body text-body-sm text-muted">
            {total} utilizador{total !== 1 ? 'es' : ''}
          </span>
        }
      />

      <AdminTable
        rows={users}
        columns={[
          {
            key: 'user',
            header: 'Utilizador',
            cardLabel: 'Utilizador',
            render: (user) => (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[color:var(--bg-card-subtle)] flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4 text-accent" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-body text-body-sm break-all">{user.email}</p>
                  {user.name && (
                    <p className="font-body text-[11px] text-muted break-words">{user.name}</p>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: 'tier',
            header: 'Plano',
            cardLabel: 'Plano',
            render: (user) => <TierBadge tier={user.tier} />,
          },
          {
            key: 'status',
            header: 'Estado',
            cardLabel: 'Estado',
            render: (user) => <AccountStatusBadge suspendedAt={user.suspendedAt} />,
          },
          {
            key: 'verified',
            header: 'Verificado',
            cardLabel: 'Verificado',
            render: (user) => <EmailVerifiedBadge verified={user.emailVerified} />,
          },
          {
            key: 'subscription',
            header: 'Subscrição',
            cardLabel: 'Subscrição',
            hideBelow: 'lg',
            render: (user) => (
              <SubscriptionBadge
                status={user.subscriptionStatus}
                periodEnd={user.subscriptionPeriodEnd}
              />
            ),
          },
          {
            key: 'activity',
            header: 'Atividade',
            cardLabel: 'Atividade',
            hideBelow: 'xl',
            render: (user) => (
              <span className="font-body text-[11px] text-muted">
                {user._count.timerSessions} sessões · {user._count.tasks} tarefas ·{' '}
                {user._count.projects} projetos
              </span>
            ),
          },
          {
            key: 'createdAt',
            header: 'Criado',
            cardLabel: 'Criado',
            render: (user) => (
              <span className="font-body text-body-sm text-muted">
                {formatDate(user.createdAt)}
              </span>
            ),
          },
          {
            key: 'actions',
            header: 'Ações',
            cardLabel: 'Ações',
            render: (user) => (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  handleSelect(user);
                }}
                className="admin-btn admin-btn--sm"
                aria-label={`Ver detalhes de ${user.email}`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                Ver
              </button>
            ),
          },
        ]}
        rowKey={(user) => user.id}
        onRowClick={handleSelect}
        selectedRowKey={selectedUser?.id ?? null}
        loading={loading}
        loadingLabel="A carregar utilizadores…"
        empty={
          <EmptyState
            icon={<UsersIcon className="w-8 h-8" aria-hidden="true" />}
            title="Nenhum utilizador encontrado"
            description={
              debouncedQ || tier || status !== 'all'
                ? 'Tente ajustar os filtros ou a pesquisa.'
                : 'Ainda não há utilizadores registados.'
            }
          />
        }
        pagination={
          totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-body text-body-sm text-muted">
                Página {page} de {totalPages} · {total} utilizador{total !== 1 ? 'es' : ''}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="admin-btn admin-btn--sm"
                  aria-label="Página anterior"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="admin-btn admin-btn--sm"
                  aria-label="Página seguinte"
                >
                  Próxima
                </button>
              </div>
            </div>
          ) : undefined
        }
        cardBreakpoint="md"
      />

      {selectedUser && (
        <section
          className="mt-4 surface-card rounded-lg p-4 min-w-0"
          aria-label="Detalhes do utilizador"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[color:var(--border-subtle)] pb-3 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[color:var(--bg-card-subtle)] flex items-center justify-center shrink-0">
                <UserIcon className="w-5 h-5 text-accent" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-headline text-headline-sm break-all">{selectedUser.email}</h2>
                <p className="font-body text-[11px] text-muted">{selectedUser.name || 'Sem nome'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedUser(null)}
              className="admin-btn admin-btn--icon admin-btn--sm shrink-0"
              aria-label="Fechar painel"
            >
              <XCircle className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {detailLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-accent" aria-hidden="true" />
            </div>
          ) : (
            <>
              {saveError && (
                <Notice tone="error" className="mb-3" onDismiss={() => setSaveError(null)}>
                  {saveError}
                </Notice>
              )}
              {saveStatus && (
                <Notice tone="success" className="mb-3" onDismiss={() => setSaveStatus(null)}>
                  {saveStatus}
                </Notice>
              )}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 min-w-0 flex flex-col gap-3">
                  <AdminField label="Nome" htmlFor="nameInput">
                    <input
                      key={`${selectedUser.id}-name`}
                      id="nameInput"
                      type="text"
                      defaultValue={selectedUser.name || ''}
                      className="admin-input"
                      placeholder="Nome do utilizador"
                    />
                  </AdminField>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <AdminField label="Plano" htmlFor="tierInput">
                      <Select
                        value={editTier}
                        onChange={(next) => setEditTier(next as UserTier)}
                        options={TIER_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
                      />
                    </AdminField>
                    <AdminField label="Valor/hora (€)" htmlFor="hourlyRateInput">
                      <input
                        key={`${selectedUser.id}-hourly`}
                        id="hourlyRateInput"
                        type="text"
                        defaultValue={
                          selectedUser.hourlyRate !== null
                            ? centsToEuro(selectedUser.hourlyRate).replace(' €', '')
                            : ''
                        }
                        className="admin-input"
                        placeholder="Ex: 75.00"
                      />
                    </AdminField>
                  </div>

                  <div className="flex items-center gap-2 min-h-[44px]">
                    <input
                      key={`${selectedUser.id}-verified`}
                      id="emailVerifiedInput"
                      type="checkbox"
                      defaultChecked={selectedUser.emailVerified}
                      className="w-4 h-4 accent-[color:var(--accent)]"
                    />
                    <label htmlFor="emailVerifiedInput" className="font-body text-body-sm">
                      Email verificado
                    </label>
                  </div>

                  <SaveBar
                    onCancel={() => setSelectedUser(null)}
                    onSave={() => void handleSave()}
                    saving={saving}
                    saveLabel="Guardar alterações"
                    status={selectedUser.email}
                  />
                </div>

                <div className="min-w-0 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => void exportUser(selectedUser.id, selectedUser.email)}
                    className="admin-btn w-full"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Exportar dados (RGPD / JSON)
                  </button>

                  <div className="surface-card rounded-lg p-3 flex flex-col gap-2">
                    <h3 className="font-label text-[10px] uppercase tracking-wider text-muted">
                      Contagens
                    </h3>
                    <dl className="space-y-1.5 font-body text-body-sm">
                      <div className="flex justify-between">
                        <dt className="text-muted">Clientes</dt>
                        <dd>{selectedUser._count.clients}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted">Projetos</dt>
                        <dd>{selectedUser._count.projects}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted">Tarefas</dt>
                        <dd>{selectedUser._count.tasks}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted">Sessões de timer</dt>
                        <dd>{selectedUser._count.timerSessions}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted">Membro de equipas</dt>
                        <dd>{selectedUser._count.teamMemberships}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-muted">Equipas como dono</dt>
                        <dd>{selectedUser._count.ownedTeams}</dd>
                      </div>
                    </dl>
                  </div>

                  {selectedUser.teamMemberships.length > 0 && (
                    <div className="surface-card rounded-lg p-3 flex flex-col gap-2">
                      <h3 className="font-label text-[10px] uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <UsersIcon className="w-3.5 h-3.5" aria-hidden="true" />
                        Equipas (membro)
                      </h3>
                      <ul className="space-y-1 font-body text-body-sm">
                        {selectedUser.teamMemberships.map((m) => (
                          <li key={m.team.id} className="flex items-center justify-between gap-2">
                            <span>{m.team.name}</span>
                            <StatusBadge tone="neutral">{m.role}</StatusBadge>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedUser.ownedTeams.length > 0 && (
                    <div className="surface-card rounded-lg p-3 flex flex-col gap-2">
                      <h3 className="font-label text-[10px] uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                        Equipas (dono)
                      </h3>
                      <ul className="space-y-1 font-body text-body-sm">
                        {selectedUser.ownedTeams.map((t) => (
                          <li key={t.id} className="flex items-center justify-between gap-2">
                            <span>{t.name}</span>
                            <span className="text-muted">{formatDate(t.createdAt)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="surface-card rounded-lg p-3 flex flex-col gap-2">
                    <h3 className="font-label text-[10px] uppercase tracking-wider text-muted">
                      Ações
                    </h3>
                    <div className="flex flex-col gap-2">
                      {selectedUser.suspendedAt ? (
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm(
                              handleReactivate,
                              'Reativar utilizador',
                              `Tem a certeza que quer reativar ${selectedUser.email}? O utilizador voltará a ter acesso à conta.`,
                              'primary',
                              'Reativar'
                            )
                          }
                          className="admin-btn admin-btn--primary w-full"
                        >
                          <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Reativar conta
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            requestConfirm(
                              handleSuspend,
                              'Suspender utilizador',
                              `Tem a certeza que quer suspender ${selectedUser.email}? O utilizador perderá acesso imediato à conta.`,
                              'destructive',
                              'Suspender'
                            )
                          }
                          className="admin-btn admin-btn--danger w-full"
                        >
                          <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          Suspender conta
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          requestConfirm(
                            handleResetPassword,
                            'Enviar reset de password',
                            `Vai ser enviado um email para ${selectedUser.email} com um link para definir uma nova password. O link expira em 60 minutos.`,
                            'primary',
                            'Enviar'
                          )
                        }
                        className="admin-btn w-full"
                      >
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                        Enviar reset de password
                      </button>
                    </div>
                  </div>

                  <div className="surface-card rounded-lg p-3 flex flex-col gap-2">
                    <h3 className="font-label text-[10px] uppercase tracking-wider text-muted">
                      Subscrição (Stripe)
                    </h3>
                    <dl className="font-body text-body-sm space-y-1">
                      <div className="flex justify-between gap-2">
                        <dt className="text-muted">Estado</dt>
                        <dd>
                          <SubscriptionBadge
                            status={selectedUser.subscriptionStatus}
                            periodEnd={selectedUser.subscriptionPeriodEnd}
                          />
                        </dd>
                      </div>
                      {selectedUser.stripeCustomerId && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted">Cliente</dt>
                          <dd className="font-mono text-[11px] truncate max-w-[160px]">
                            {selectedUser.stripeCustomerId}
                          </dd>
                        </div>
                      )}
                      {selectedUser.stripeSubscriptionId && (
                        <div className="flex justify-between gap-2">
                          <dt className="text-muted">Subscrição</dt>
                          <dd className="font-mono text-[11px] truncate max-w-[160px]">
                            {selectedUser.stripeSubscriptionId}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      <section className="mt-4 min-w-0 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm">Pedidos de eliminação (RGPD)</h2>
            <p className="font-body text-[11px] text-muted">
              Histórico de eliminações de conta e retenção no arquivo durante 12 meses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDeletionRequests()}
            disabled={deletionLoading}
            className="admin-btn admin-btn--sm"
          >
            {deletionLoading ? 'A carregar…' : 'Atualizar'}
          </button>
        </div>
        <AdminTable
          rows={deletionRequests}
          columns={[
            {
              key: 'createdAt',
              header: 'Data',
              cardLabel: 'Data',
              render: (request) => (
                <span className="font-body text-body-sm whitespace-nowrap">
                  {new Date(request.createdAt).toLocaleString('pt-PT')}
                </span>
              ),
            },
            {
              key: 'email',
              header: 'Email',
              cardLabel: 'Email',
              render: (request) => (
                <span className="font-body text-body-sm break-all">{request.email ?? '—'}</span>
              ),
            },
            {
              key: 'purgeAfter',
              header: 'Purga após',
              cardLabel: 'Purga após',
              render: (request) => (
                <span className="font-body text-body-sm whitespace-nowrap">
                  {request.purgeAfter
                    ? new Date(request.purgeAfter).toLocaleDateString('pt-PT')
                    : '—'}
                </span>
              ),
            },
            {
              key: 'archiveId',
              header: 'Arquivo',
              cardLabel: 'Arquivo',
              render: (request) => (
                <span className="font-mono text-[11px] text-muted break-all">
                  {request.archiveId ?? '—'}
                </span>
              ),
            },
          ]}
          rowKey={(request) => request.id}
          loading={deletionLoading}
          loadingLabel="A carregar pedidos…"
          empty={
            <EmptyState
              title="Sem pedidos de eliminação"
              description="Não existem pedidos de eliminação registados."
            />
          }
          cardBreakpoint="md"
        />
      </section>

      <ConfirmDialog
        open={confirmOpen}
        title={confirmTitle}
        description={confirmMessage}
        confirmLabel={confirmLabel}
        tone={confirmVariant === 'destructive' ? 'danger' : 'primary'}
        loading={confirmLoading}
        onConfirm={() => confirmAction()}
        onCancel={() => {
          if (!confirmLoading) setConfirmOpen(false);
        }}
      />
    </div>
  );
}
