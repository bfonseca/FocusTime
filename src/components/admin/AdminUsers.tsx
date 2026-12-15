'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  User,
  Shield,
  AlertCircle,
  CheckCircle,
  XCircle,
  Mail,
  Edit,
  Save,
  Loader2,
  Users,
  Briefcase,
  ClipboardList,
  Activity,
  Settings,
  Eye,
  Download,
} from 'lucide-react';
import { AdminNav } from '@/components/admin/AdminNav';
import { Select } from '@/components/ui/Select';

type UserTier = 'FREE' | 'PERSONAL' | 'PERSONAL_PLUS' | 'TEAM' | 'TEAM_PLUS';
type UserStatus = 'all' | 'active' | 'suspended' | 'verified' | 'unverified' | 'subscribed';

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

function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function centsToEuro(cents: number | null): string {
  if (cents === null || cents === undefined) return '—';
  return (cents / 100).toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

function euroToCents(euro: string): number | null {
  const num = parseFloat(euro.replace(',', '.').replace('€', '').trim());
  if (isNaN(num)) return null;
  return Math.round(num * 100);
}

function SubscriptionBadge({ status, periodEnd }: { status: string | null; periodEnd: string | null }) {
  if (!status) return <span className="text-muted">—</span>;

  const labels: Record<string, { label: string; className: string }> = {
    ACTIVE: { label: 'Ativa', className: 'bg-green-500/20 text-green-400' },
    TRIALING: { label: 'Trial', className: 'bg-blue-500/20 text-blue-400' },
    CANCELED: { label: 'Cancelada', className: 'bg-gray-500/20 text-gray-400' },
    PAST_DUE: { label: 'Atrasada', className: 'bg-red-500/20 text-red-400' },
    INCOMPLETE: { label: 'Incompleta', className: 'bg-yellow-500/20 text-yellow-400' },
  };

  const info = labels[status] ?? { label: status, className: 'bg-gray-500/20 text-gray-400' };
  return (
    <span className={`rounded-full px-2 py-0.5 font-label text-[10px] ${info.className}`}>
      {info.label}
      {periodEnd && <span className="ml-1.5 opacity-70">até {formatDate(periodEnd)}</span>}
    </span>
  );
}

function StatusBadge({ suspendedAt, emailVerified }: { suspendedAt: string | null; emailVerified: boolean }) {
  if (suspendedAt) {
    return (
      <span className="flex items-center gap-1 rounded-full px-2 py-0.5 font-label text-[10px] bg-red-500/20 text-red-400">
        <AlertCircle className="w-3 h-3" />
        Suspenso
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 rounded-full px-2 py-0.5 font-label text-[10px] bg-green-500/20 text-green-400">
      <CheckCircle className="w-3 h-3" />
      Ativo
    </span>
  );
}

function VerifiedBadge({ verified }: { verified: boolean }) {
  return (
    <span className="flex items-center gap-1 rounded-full px-2 py-0.5 font-label text-[10px]" title={verified ? 'Email verificado' : 'Email não verificado'}>
      {verified ? (
        <>
          <CheckCircle className="w-3 h-3 text-green-400" />
          <span className="text-green-400">Verificado</span>
        </>
      ) : (
        <>
          <XCircle className="w-3 h-3 text-yellow-400" />
          <span className="text-yellow-400">Não verificado</span>
        </>
      )}
    </span>
  );
}

function TierBadge({ tier }: { tier: UserTier }) {
  const colors: Record<UserTier, string> = {
    FREE: 'bg-gray-500/20 text-gray-400',
    PERSONAL: 'bg-blue-500/20 text-blue-400',
    PERSONAL_PLUS: 'bg-indigo-500/20 text-indigo-400',
    TEAM: 'bg-purple-500/20 text-purple-400',
    TEAM_PLUS: 'bg-pink-500/20 text-pink-400',
  };
  return (
    <span className={`rounded-full px-2 py-0.5 font-label text-[10px] ${colors[tier]}`}>
      {TIER_LABELS[tier]}
    </span>
  );
}

function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirmar',
  variant = 'destructive',
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: 'destructive' | 'primary';
  loading?: boolean;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="surface-card rounded-lg p-5 max-w-md w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-headline text-headline-sm mb-2">{title}</h3>
        <p className="font-body text-body-sm text-muted mb-4">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="pill-track rounded-full px-4 py-2 font-label text-[11px]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-full px-4 py-2 font-label text-[11px] ${variant === 'destructive' ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' : 'btn-accent'}`}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminUsers({ adminEmail }: { adminEmail: string }) {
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
  const [confirmVariant, setConfirmVariant] = useState<'destructive' | 'primary'>('destructive');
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
    load();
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

  const handleSelect = useCallback((user: UserSummary) => {
    loadDetail(user.id);
  }, [loadDetail]);

  const exportUser = useCallback(
    async (userId: string, email: string) => {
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
    },
    []
  );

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

    const formData = new FormData();
    // We'll use JSON instead
    const hourlyRateInput = (
      document.getElementById('hourlyRateInput') as HTMLInputElement
    )?.value;
    const hourlyRate = hourlyRateInput ? euroToCents(hourlyRateInput) : selectedUser.hourlyRate;

    try {
      const res = await fetch(`/api/admin/users/${selectedUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: (document.getElementById('nameInput') as HTMLInputElement)?.value || null,
          tier: editTier,
          hourlyRate,
          emailVerified: (document.getElementById('emailVerifiedInput') as HTMLInputElement)?.checked,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falhou ao guardar');
      setSaveStatus('Guardado com sucesso.');
      // Refresh list and detail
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
      variant: 'destructive' | 'primary' = 'destructive',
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
    <div className="min-h-screen w-full px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Utilizadores</h1>
          <p className="font-body text-body-sm text-muted">
            Sessão de {adminEmail} · gestão de contas e permissões
          </p>
        </div>
        <Link href="/admin/subscriptions" className="pill-track rounded-full px-3 py-2 font-label text-[11px] flex items-center gap-1.5">
          <Settings className="w-3.5 h-3.5" />
          Subscrições
        </Link>
      </header>

      <AdminNav current="/admin/users" />

      {/* Filters and Search */}
      <section className="surface-card rounded-lg p-4 mb-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Procurar por email ou nome…"
              className="w-full pl-9 pr-4 py-2 rounded-md bg-transparent border border-border-subtle"
              aria-label="Procurar utilizadores"
            />
          </div>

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
            className="w-full sm:w-auto sm:min-w-[100px]"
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
        </div>
      </section>

      {/* Users Table / List */}
      <section className="surface-card rounded-lg overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-6 h-6 animate-spin text-accent" />
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
            <Users className="w-10 h-10 text-muted mb-2" />
            <p className="font-headline text-headline-sm">Nenhum utilizador encontrado</p>
            <p className="font-body text-body-sm text-muted">
              {debouncedQ || tier || status !== 'all'
                ? 'Tente ajustar os filtros ou a pesquisa.'
                : 'Ainda não há utilizadores registados.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full" role="grid">
                <thead>
                  <tr className="border-b border-border-subtle">
                    <th className="text-left px-4 py-3 font-label text-[11px] uppercase tracking-wider text-muted">Utilizador</th>
                    <th className="text-left px-4 py-3 font-label text-[11px] uppercase tracking-wider text-muted">Plano</th>
                    <th className="text-left px-4 py-3 font-label text-[11px] uppercase tracking-wider text-muted hidden md:table-cell">Estado</th>
                    <th className="text-left px-4 py-3 font-label text-[11px] uppercase tracking-wider text-muted hidden lg:table-cell">Verificado</th>
                    <th className="text-left px-4 py-3 font-label text-[11px] uppercase tracking-wider text-muted hidden xl:table-cell">Subscrição</th>
                    <th className="text-left px-4 py-3 font-label text-[11px] uppercase tracking-wider text-muted">Criado</th>
                    <th className="text-right px-4 py-3 font-label text-[11px] uppercase tracking-wider text-muted">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr
                      key={user.id}
                      onClick={() => handleSelect(user)}
                      className={`cursor-pointer transition-colors ${
                        selectedUser?.id === user.id ? 'bg-accent/5' : 'hover:bg-white/[0.02]'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
                            <User className="w-4 h-4 text-accent" />
                          </div>
                          <div>
                            <p className="font-body text-body-sm">{user.email}</p>
                            {user.name && (
                              <p className="font-body text-body-xs text-muted">{user.name}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><TierBadge tier={user.tier} /></td>
                      <td className="px-4 py-3 hidden md:table-cell"><StatusBadge suspendedAt={user.suspendedAt} emailVerified={user.emailVerified} /></td>
                      <td className="px-4 py-3 hidden lg:table-cell"><VerifiedBadge verified={user.emailVerified} /></td>
                      <td className="px-4 py-3 hidden xl:table-cell"><SubscriptionBadge status={user.subscriptionStatus} periodEnd={user.subscriptionPeriodEnd} /></td>
                      <td className="px-4 py-3 font-body text-body-sm text-muted">{formatDate(user.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={(e) => { e.stopPropagation(); handleSelect(user); }}
                          className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] flex items-center gap-1.5"
                          aria-label={`Ver detalhes de ${user.email}`}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Ver
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile List */}
            <div className="lg:hidden">
              {users.map((user) => (
                <button
                  key={user.id}
                  onClick={() => handleSelect(user)}
                  className={`w-full text-left p-4 border-b border-border-subtle/50 transition-colors ${
                    selectedUser?.id === user.id ? 'bg-accent/5' : 'hover:bg-white/[0.02]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center flex-shrink-0">
                      <User className="w-4 h-4 text-accent" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-body text-body-sm truncate">{user.email}</p>
                        <TierBadge tier={user.tier} />
                        <StatusBadge suspendedAt={user.suspendedAt} emailVerified={user.emailVerified} />
                      </div>
                      {user.name && (
                        <p className="font-body text-body-xs text-muted mt-0.5">{user.name}</p>
                      )}
                      <div className="flex items-center gap-3 mt-2 text-muted font-body text-body-xs">
                        <span className="flex items-center gap-1"><Activity className="w-3 h-3" /> {user._count.timerSessions} sessões</span>
                        <span className="flex items-center gap-1"><ClipboardList className="w-3 h-3" /> {user._count.tasks} tarefas</span>
                        <span className="flex items-center gap-1"><Briefcase className="w-3 h-3" /> {user._count.projects} projetos</span>
                      </div>
                      <p className="font-body text-body-xs text-muted mt-1">Criado em {formatDate(user.createdAt)}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border-subtle">
            <p className="font-body text-body-sm text-muted">
              Página {page} de {totalPages} · {total} utilizador{total !== 1 ? 'es' : ''}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="pill-track rounded-full p-2 disabled:opacity-40"
                aria-label="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="pill-track rounded-full p-2 disabled:opacity-40"
                aria-label="Página seguinte"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Detail Panel */}
      {selectedUser && (
        <section className="mt-5 surface-card rounded-lg overflow-hidden" aria-label="Detalhes do utilizador">
          <div className="p-4 border-b border-border-subtle flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-accent/20 flex items-center justify-center">
                <User className="w-5 h-5 text-accent" />
              </div>
              <div>
                <h2 className="font-headline text-headline-sm">{selectedUser.email}</h2>
                <p className="font-body text-body-xs text-muted">{selectedUser.name || 'Sem nome'}</p>
              </div>
            </div>
            <button
              onClick={() => setSelectedUser(null)}
              className="pill-track rounded-full p-2"
              aria-label="Fechar painel"
            >
              <XCircle className="w-4 h-4 text-muted" />
            </button>
          </div>

          {detailLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-accent" />
            </div>
          ) : (
            <div className="p-4">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Form */}
                <div className="lg:col-span-2 space-y-4">
                  <div>
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-[11px] text-muted">Nome</span>
                      <input
                        id="nameInput"
                        type="text"
                        defaultValue={selectedUser.name || ''}
                        className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                        placeholder="Nome do utilizador"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[11px] text-muted">Plano</span>
                        <Select
                          value={editTier}
                          onChange={(next) => setEditTier(next as UserTier)}
                          options={TIER_OPTIONS.map((opt) => ({ value: opt.value, label: opt.label }))}
                        />
                      </label>
                    </div>

                    <div>
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-[11px] text-muted">Valor/hora (€)</span>
                        <input
                          id="hourlyRateInput"
                          type="text"
                          defaultValue={selectedUser.hourlyRate !== null ? centsToEuro(selectedUser.hourlyRate).replace(' €', '') : ''}
                          className="w-full p-2 rounded-md bg-transparent border border-border-subtle"
                          placeholder="Ex: 75.00"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        id="emailVerifiedInput"
                        type="checkbox"
                        defaultChecked={selectedUser.emailVerified}
                        className="w-4 h-4 accent-accent"
                      />
                      <span className="font-body text-body-sm">Email verificado</span>
                    </label>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-border-subtle">
                    <button
                      onClick={handleSave}
                      disabled={saving}
                      className="btn-accent rounded-full px-4 py-2 font-label text-[11px] disabled:opacity-60"
                    >
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Guardar alterações'}
                    </button>
                    {saveStatus && <span className="font-body text-body-sm text-green-400">{saveStatus}</span>}
                    {saveError && <span className="font-body text-body-sm text-red-400">{saveError}</span>}
                  </div>
                </div>

                {/* Info & Actions */}
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => void exportUser(selectedUser.id, selectedUser.email)}
                    className="pill-track rounded-full px-3 py-2 font-label text-[11px] w-full flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Exportar dados (RGPD / JSON)
                  </button>

                  <div className="surface-panel rounded-lg p-3 space-y-2">
                    <h3 className="font-label text-[10px] uppercase tracking-wider text-muted">Contagens</h3>
                    <dl className="space-y-1.5 font-body text-body-sm">
                      <div className="flex justify-between"><dt className="text-muted">Clientes</dt><dd>{selectedUser._count.clients}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Projetos</dt><dd>{selectedUser._count.projects}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Tarefas</dt><dd>{selectedUser._count.tasks}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Sessões de timer</dt><dd>{selectedUser._count.timerSessions}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Membro de equipas</dt><dd>{selectedUser._count.teamMemberships}</dd></div>
                      <div className="flex justify-between"><dt className="text-muted">Equipas como dono</dt><dd>{selectedUser._count.ownedTeams}</dd></div>
                    </dl>
                  </div>

                  {selectedUser.teamMemberships.length > 0 && (
                    <div className="surface-panel rounded-lg p-3 space-y-2">
                      <h3 className="font-label text-[10px] uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        Equipas (membro)
                      </h3>
                      <ul className="space-y-1 font-body text-body-sm">
                        {selectedUser.teamMemberships.map((m) => (
                          <li key={m.team.id} className="flex items-center justify-between">
                            <span>{m.team.name}</span>
                            <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px]">{m.role}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedUser.ownedTeams.length > 0 && (
                    <div className="surface-panel rounded-lg p-3 space-y-2">
                      <h3 className="font-label text-[10px] uppercase tracking-wider text-muted flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" />
                        Equipas (dono)
                      </h3>
                      <ul className="space-y-1 font-body text-body-sm">
                        {selectedUser.ownedTeams.map((t) => (
                          <li key={t.id} className="flex items-center justify-between">
                            <span>{t.name}</span>
                            <span className="text-muted">{formatDate(t.createdAt)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="surface-panel rounded-lg p-3 space-y-2">
                    <h3 className="font-label text-[10px] uppercase tracking-wider text-muted">Ações</h3>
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
                          className="btn-accent rounded-full px-3 py-2 font-label text-[11px] w-full"
                        >
                          <CheckCircle className="w-3.5 h-3.5 mr-1.5" /> Reativar conta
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
                          className="bg-red-500/20 text-red-400 hover:bg-red-500/30 rounded-full px-3 py-2 font-label text-[11px] w-full flex items-center justify-center gap-1.5"
                        >
                          <AlertCircle className="w-3.5 h-3.5" /> Suspender conta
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
                        className="pill-track rounded-full px-3 py-2 font-label text-[11px] w-full flex items-center justify-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5" /> Enviar reset de password
                      </button>
                    </div>
                  </div>

                  <div className="surface-panel rounded-lg p-3 space-y-1.5">
                    <h3 className="font-label text-[10px] uppercase tracking-wider text-muted">Subscrição (Stripe)</h3>
                    <dl className="font-body text-body-sm space-y-1">
                      <div className="flex justify-between"><dt className="text-muted">Estado</dt><dd><SubscriptionBadge status={selectedUser.subscriptionStatus} periodEnd={selectedUser.subscriptionPeriodEnd} /></dd></div>
                      {selectedUser.stripeCustomerId && (
                        <div className="flex justify-between"><dt className="text-muted">Cliente</dt><dd className="font-mono text-[11px] truncate max-w-[140px]">{selectedUser.stripeCustomerId}</dd></div>
                      )}
                      {selectedUser.stripeSubscriptionId && (
                        <div className="flex justify-between"><dt className="text-muted">Subscrição</dt><dd className="font-mono text-[11px] truncate max-w-[140px]">{selectedUser.stripeSubscriptionId}</dd></div>
                      )}
                    </dl>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* GDPR: deletion requests */}
      <section className="mt-5 surface-card rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="font-headline text-headline-sm">Pedidos de eliminação (RGPD)</h2>
            <p className="font-body text-body-xs text-muted">
              Histórico de eliminações de conta e retenção no arquivo durante 12 meses.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadDeletionRequests()}
            disabled={deletionLoading}
            className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] disabled:opacity-50"
          >
            {deletionLoading ? 'A carregar…' : 'Atualizar'}
          </button>
        </div>
        {deletionRequests.length === 0 ? (
          <p className="font-body text-body-sm text-muted">Sem pedidos de eliminação registados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body text-body-sm">
              <thead className="font-label text-[10px] uppercase text-muted">
                <tr>
                  <th className="p-2">Data</th>
                  <th className="p-2">Email</th>
                  <th className="p-2">Purga após</th>
                  <th className="p-2">Arquivo</th>
                </tr>
              </thead>
              <tbody>
                {deletionRequests.map((request) => (
                  <tr key={request.id} className="border-t border-border-subtle">
                    <td className="p-2 whitespace-nowrap">
                      {new Date(request.createdAt).toLocaleString('pt-PT')}
                    </td>
                    <td className="p-2">{request.email ?? '—'}</td>
                    <td className="p-2 whitespace-nowrap">
                      {request.purgeAfter ? new Date(request.purgeAfter).toLocaleDateString('pt-PT') : '—'}
                    </td>
                    <td className="p-2 font-mono text-[10px] text-muted">{request.archiveId ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Confirm Modal */}
      <ConfirmModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => {
          confirmAction();
          setConfirmOpen(false);
        }}
        title={confirmTitle}
        message={confirmMessage}
        confirmLabel={confirmLabel}
        variant={confirmVariant}
        loading={confirmLoading}
      />
    </div>
  );
}