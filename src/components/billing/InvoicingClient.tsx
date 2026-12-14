'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CheckSquare,
  Square,
  Calendar,
  FileText,
  Loader2,
  AlertCircle,
  Info,
  X,
  Filter,
  Trash2,
} from 'lucide-react';
import { useI18n } from '@/components/providers/i18n-provider';
import { openAuthDialog } from '@/components/ui/AuthMenu';
import { localeTag, formatHours, formatValue } from '@/lib/reports-shared';
import {
  PrimaryButton,
  Notice,
  Field,
  ActionButton,
  EmptyCard,
  LoadingCard,
  LoginRequired,
} from '@/components/management/ui';
import { apiJson, ApiError, errorMessage } from '@/components/management/utils';

interface BillingSession {
  id: string;
  durationSeconds: number;
  startedAt: string;
  completedAt: string | null;
  invoiced: boolean;
  invoiceNumber: string | null;
  invoiceDate: string | null;
  taskId: string | null;
  taskName: string | null;
  projectId: string | null;
  projectName: string | null;
  clientId: string | null;
  clientName: string | null;
  userId: string;
  userEmail: string | null;
  rateCents: number | null;
  valueCents: number | null;
}

interface BillingResponse {
  sessions: BillingSession[];
  totals: {
    seconds: number;
    count: number;
    valueCents: number;
  };
}

interface FilterState {
  status: 'unbilled' | 'invoiced' | 'all';
  clientId: string;
  projectId: string;
  taskId: string;
  from: string;
  to: string;
}

interface GroupedSession {
  clientId: string | null;
  clientName: string;
  projectId: string | null;
  projectName: string;
  taskId: string | null;
  taskName: string;
  sessions: BillingSession[];
  totalSeconds: number;
  totalValueCents: number;
  hasRate: boolean;
}

const STATUS_OPTIONS = [
  { value: 'unbilled', label: 'Por faturar' },
  { value: 'invoiced', label: 'Faturados' },
  { value: 'all', label: 'Todos' },
] as const;

const STATUS_OPTIONS_INVOICED = [
  { value: 'invoiced', label: 'Faturados' },
  { value: 'all', label: 'Todos' },
] as const;

function useAuth() {
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<BillingResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async (filters: FilterState) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set('status', filters.status);
      if (filters.clientId) params.set('clientId', filters.clientId);
      if (filters.projectId) params.set('projectId', filters.projectId);
      if (filters.taskId) params.set('taskId', filters.taskId);
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      params.set('limit', '200');

      const res = await fetch(`/api/billing/sessions?${params.toString()}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      if (res.status === 401) {
        setUnauthenticated(true);
        setData(null);
        return;
      }
      const json = (await res.json().catch(() => null)) as BillingResponse | null;
      if (!res.ok || !json) {
        setError('Não foi possível carregar os registos.');
        setData(null);
        return;
      }
      setData(json);
    } catch {
      setError('Erro de ligação ao servidor.');
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  return { unauthenticated, loading, data, error, fetchData, setError };
}

function groupSessions(sessions: BillingSession[]): GroupedSession[] {
  const map = new Map<string, GroupedSession>();

  for (const s of sessions) {
    const clientKey = s.clientId ?? 'no-client';
    const projectKey = s.projectId ?? 'no-project';
    const taskKey = s.taskId ?? 'no-task';
    const key = `${clientKey}|${projectKey}|${taskKey}`;

    let group = map.get(key);
    if (!group) {
      group = {
        clientId: s.clientId,
        clientName: s.clientName ?? (s.clientId ? 'Cliente' : 'Sem cliente'),
        projectId: s.projectId,
        projectName: s.projectName ?? (s.projectId ? 'Projeto' : 'Sem projeto'),
        taskId: s.taskId,
        taskName: s.taskName ?? (s.taskId ? 'Tarefa' : 'Sem tarefa'),
        sessions: [],
        totalSeconds: 0,
        totalValueCents: 0,
        hasRate: false,
      };
      map.set(key, group);
    }
    group.sessions.push(s);
    group.totalSeconds += s.durationSeconds;
    group.totalValueCents += s.valueCents ?? 0;
    if (s.rateCents !== null) group.hasRate = true;
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.clientName !== b.clientName) return a.clientName.localeCompare(b.clientName);
    if (a.projectName !== b.projectName) return a.projectName.localeCompare(b.projectName);
    return a.taskName.localeCompare(b.taskName);
  });
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('pt-PT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return '—';
  }
}

function InvoicingModal({
  isOpen,
  onClose,
  selectedSessions,
  onConfirm,
  loading,
}: {
  isOpen: boolean;
  onClose: () => void;
  selectedSessions: BillingSession[];
  onConfirm: (invoiceNumber: string, invoiceDate: string) => void;
  loading: boolean;
}) {
  const { t } = useI18n();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      const today = new Date();
      setInvoiceDate(today.toISOString().split('T')[0]);
      setInvoiceNumber('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!invoiceNumber.trim()) {
      setError('Número de fatura obrigatório');
      return;
    }
    onConfirm(invoiceNumber.trim(), invoiceDate);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-modal-title"
        className="menu-surface rounded-2xl p-5 max-w-md w-full flex flex-col gap-3"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
            <h2 id="invoice-modal-title" className="font-title text-title-md">
              Marcar como faturado
            </h2>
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

        <p className="font-body text-body-sm text-muted">
          {selectedSessions.length} registo{selectedSessions.length !== 1 ? 's' : ''} selecionado{selectedSessions.length !== 1 ? 's' : ''}.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <Field label="Número da fatura">
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="Ex: FT-2024-001"
              className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm placeholder:text-muted focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
              autoFocus
            />
          </Field>

          <Field label="Data da fatura">
            <input
              type="date"
              value={invoiceDate}
              onChange={(e) => setInvoiceDate(e.target.value)}
              className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
            />
          </Field>

          {error && <Notice tone="error">{error}</Notice>}

          <div className="flex flex-wrap gap-2 pt-1">
            <PrimaryButton type="submit" disabled={loading || !invoiceNumber.trim()}>
              {loading ? 'A processar…' : 'Marcar como faturado'}
            </PrimaryButton>
            <button
              type="button"
              onClick={onClose}
              className="pill-track rounded-full px-4 py-2 font-label text-[12px]"
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SessionRow({
  session,
  selected,
  onToggle,
  readOnly = false,
}: {
  session: BillingSession;
  selected: boolean;
  onToggle: (id: string) => void;
  readOnly?: boolean;
}) {
  const tag = localeTag('pt-PT');

  return (
    <tr className="border-t border-[color:var(--border-subtle)] hover:bg-[color:var(--bg-card-subtle)] transition-colors">
      <td className="p-2 text-center">
        {!readOnly && (
          <input
            type="checkbox"
            checked={selected}
            onChange={() => onToggle(session.id)}
            className="w-4 h-4 accent-[color:var(--accent)]"
            aria-label="Selecionar registo"
          />
        )}
      </td>
      <td className="p-2 font-body text-body-sm">
        {formatDate(session.startedAt)}
      </td>
      <td className="p-2 font-body text-body-sm">
        {session.taskName ?? '—'}
      </td>
      <td className="p-2 font-body text-body-sm">
        {session.projectName ?? '—'}
      </td>
      <td className="p-2 font-body text-body-sm">
        {session.clientName ?? '—'}
      </td>
      <td className="p-2 font-metric text-body-sm tabular-nums text-right">
        {formatHours(session.durationSeconds, tag)}
      </td>
      <td className="p-2 font-metric text-body-sm tabular-nums text-right">
        {formatValue(session.valueCents, tag)}
      </td>
      {session.invoiced && (
        <td className="p-2">
          <div className="flex flex-col gap-0.5 items-end">
            <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-accent">
              Faturado
            </span>
            <span className="font-label text-[10px] text-muted">
              {session.invoiceNumber}
            </span>
            <span className="font-label text-[10px] text-muted">
              {formatDate(session.invoiceDate)}
            </span>
          </div>
        </td>
      )}
    </tr>
  );
}

function GroupSection({
  group,
  selectedIds,
  onToggleSession,
  onToggleAll,
  allSelected,
  readOnly = false,
  showInvoiceInfo = false,
}: {
  group: GroupedSession;
  selectedIds: Set<string>;
  onToggleSession: (id: string) => void;
  onToggleAll: (sessionIds: string[]) => void;
  allSelected: boolean;
  readOnly?: boolean;
  showInvoiceInfo?: boolean;
}) {
  const [expanded, setExpanded] = useState(true);
  const checkboxRef = useRef<HTMLInputElement>(null);
  const tag = localeTag('pt-PT');

  const sessionIds = group.sessions.map((s) => s.id);
  const groupAllSelected = sessionIds.every((id) => selectedIds.has(id));
  const groupSomeSelected = sessionIds.some((id) => selectedIds.has(id));

  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = groupSomeSelected && !groupAllSelected;
    }
  }, [groupSomeSelected, groupAllSelected]);

  return (
    <tbody>
      <tr className="bg-[color:var(--bg-card-subtle)]">
        <td className="p-2 text-center">
          {!readOnly && (
            <input
              ref={checkboxRef}
              type="checkbox"
              checked={groupAllSelected}
              onChange={() => onToggleAll(sessionIds)}
              className="w-4 h-4 accent-[color:var(--accent)]"
              aria-label={groupAllSelected ? 'Desselecionar todos' : 'Selecionar todos'}
            />
          )}
        </td>
        <td className="p-2" colSpan={showInvoiceInfo ? 7 : 6}>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="flex items-center gap-2 w-full text-left font-title text-title-sm hover:opacity-80 transition-opacity"
          >
            {expanded ? <ChevronDown className="w-4 h-4 text-muted" /> : <ChevronUp className="w-4 h-4 text-muted" />}
            <span className="font-medium">{group.clientName}</span>
            {group.projectId && (
              <>
                <span className="text-muted">/</span>
                <span className="font-medium">{group.projectName}</span>
              </>
            )}
            {group.taskId && (
              <>
                <span className="text-muted">/</span>
                <span>{group.taskName}</span>
              </>
            )}
            <span className="ml-auto pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-muted">
              {group.sessions.length} registo{group.sessions.length !== 1 ? 's' : ''}
            </span>
            <span className="pill-track rounded-full px-2 py-0.5 font-metric text-[10px] tabular-nums text-muted">
              {formatHours(group.totalSeconds, tag)}
            </span>
            <span className="pill-track rounded-full px-2 py-0.5 font-metric text-[10px] tabular-nums {group.hasRate ? '' : 'text-muted'}">
              {formatValue(group.totalValueCents, tag)}
            </span>
            {!group.hasRate && (
              <span className="flex items-center gap-1" title="Sem valor/hora definido">
                <Info className="w-3.5 h-3.5 text-muted" aria-hidden="true" />
              </span>
            )}
          </button>
        </td>
      </tr>
      {expanded && (
        <>
          {group.sessions.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              selected={selectedIds.has(session.id)}
              onToggle={onToggleSession}
              readOnly={readOnly}
            />
          ))}
        </>
      )}
    </tbody>
  );
}

function InvoicingTable({
  groups,
  selectedIds,
  onToggleSession,
  onToggleAll,
  readOnly = false,
  showInvoiceInfo = false,
}: {
  groups: GroupedSession[];
  selectedIds: Set<string>;
  onToggleSession: (id: string) => void;
  onToggleAll: (sessionIds: string[]) => void;
  readOnly?: boolean;
  showInvoiceInfo?: boolean;
}) {
  const tag = localeTag('pt-PT');

  if (groups.length === 0) {
    return (
      <EmptyCard
        title="Sem registos"
        description="Não há registos de tempo para os filtros selecionados."
      />
    );
  }

  return (
    <div className="surface-card rounded-lg overflow-hidden">
      <table className="w-full text-left" role="table">
        <thead>
          <tr className="border-b border-[color:var(--border-subtle)] bg-[color:var(--bg-card-subtle)] font-label text-[11px] text-muted">
            {!readOnly && <th className="p-2 text-center w-10" />}
            <th className="p-2">Data</th>
            <th className="p-2">Tarefa</th>
            <th className="p-2">Projeto</th>
            <th className="p-2">Cliente</th>
            <th className="p-2 text-right">Horas</th>
            <th className="p-2 text-right">Valor</th>
            {showInvoiceInfo && <th className="p-2">Faturação</th>}
          </tr>
        </thead>
        {groups.map((group) => (
          <GroupSection
            key={`${group.clientId}|${group.projectId}|${group.taskId}`}
            group={group}
            selectedIds={selectedIds}
            onToggleSession={onToggleSession}
            onToggleAll={onToggleAll}
            allSelected={false}
            readOnly={readOnly}
            showInvoiceInfo={showInvoiceInfo}
          />
        ))}
      </table>
    </div>
  );
}

function FilterBar({
  filters,
  onChange,
  clients,
  projects,
  tasks,
  loading,
}: {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  clients: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; name: string; clientId: string | null }>;
  tasks: Array<{ id: string; name: string; projectId: string }>;
  loading: boolean;
}) {
  const { t } = useI18n();

  const filteredProjects = projects.filter(
    (p) => !filters.clientId || p.clientId === filters.clientId
  );
  const filteredTasks = tasks.filter(
    (t) => !filters.projectId || t.projectId === filters.projectId
  );

  return (
    <section className="surface-card rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-muted" aria-hidden="true" />
        <h2 className="font-title text-title-sm">Filtros</h2>
      </div>

      <div className="flex flex-wrap gap-3">
        <Field label="Estado" className="min-w-[160px]">
          <select
            value={filters.status}
            onChange={(e) => onChange({ ...filters, status: e.target.value as FilterState['status'] })}
            disabled={loading}
            className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Cliente" className="min-w-[180px] flex-1">
          <select
            value={filters.clientId}
            onChange={(e) => onChange({ ...filters, clientId: e.target.value, projectId: '', taskId: '' })}
            disabled={loading}
            className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
          >
            <option value="">Todos</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Projeto" className="min-w-[180px] flex-1">
          <select
            value={filters.projectId}
            onChange={(e) => onChange({ ...filters, projectId: e.target.value, taskId: '' })}
            disabled={loading || filteredProjects.length === 0}
            className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
          >
            <option value="">Todos</option>
            {filteredProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Tarefa" className="min-w-[180px] flex-1">
          <select
            value={filters.taskId}
            onChange={(e) => onChange({ ...filters, taskId: e.target.value })}
            disabled={loading || filteredTasks.length === 0}
            className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
          >
            <option value="">Todas</option>
            {filteredTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="De" className="min-w-[140px]">
          <input
            type="date"
            value={filters.from}
            onChange={(e) => onChange({ ...filters, from: e.target.value })}
            disabled={loading}
            className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
          />
        </Field>

        <Field label="Até" className="min-w-[140px]">
          <input
            type="date"
            value={filters.to}
            onChange={(e) => onChange({ ...filters, to: e.target.value })}
            disabled={loading}
            className="w-full min-w-0 p-2 rounded-md bg-transparent border border-[color:var(--border-subtle)] text-text-main font-body text-body-sm focus:outline-none focus:border-[color:var(--accent)] focus:ring-2 focus:ring-[color:var(--accent)]/30"
          />
        </Field>
      </div>
    </section>
  );
}

function TotalsBar({ totals, hasUnrated }: { totals: BillingResponse['totals']; hasUnrated: boolean }) {
  const tag = localeTag('pt-PT');

  return (
    <div className="surface-panel rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 font-body text-body-sm">
      <div className="flex items-center gap-4">
        <span className="text-muted">Total:</span>
        <span className="font-metric tabular-nums">{formatHours(totals.seconds, tag)}</span>
        <span className="text-muted">|</span>
        <span className="font-metric tabular-nums">{formatValue(totals.valueCents, tag)}</span>
        <span className="text-muted">|</span>
        <span>{totals.count} registo{totals.count !== 1 ? 's' : ''}</span>
      </div>
      {hasUnrated && (
        <span className="pill-track rounded-full px-2 py-0.5 font-label text-[10px] text-muted flex items-center gap-1">
          <Info className="w-3 h-3" aria-hidden="true" />
          Inclui registos sem valor/hora
        </span>
      )}
    </div>
  );
}

export function InvoicingClient() {
  const { t } = useI18n();
  const tag = localeTag('pt-PT');

  const { unauthenticated, loading, data, error, fetchData, setError } = useAuth();

  const [filters, setFilters] = useState<FilterState>({
    status: 'unbilled',
    clientId: '',
    projectId: '',
    taskId: '',
    from: '',
    to: '',
  });

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [clients, setClients] = useState<Array<{ id: string; name: string }>>([]);
  const [projects, setProjects] = useState<Array<{ id: string; name: string; clientId: string | null }>>([]);
  const [tasks, setTasks] = useState<Array<{ id: string; name: string; projectId: string }>>([]);
  const [filterOptionsLoading, setFilterOptionsLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    fetchData(filters);
  }, [filters]);

  useEffect(() => {
    const loadFilterOptions = async () => {
      setFilterOptionsLoading(true);
      try {
        const [clientsRes, projectsRes, tasksRes] = await Promise.all([
          apiJson<Array<{ id: string; name: string }>>('/api/clients?limit=500'),
          apiJson<Array<{ id: string; name: string; clientId: string | null }>>('/api/projects?limit=500'),
          apiJson<Array<{ id: string; name: string; projectId: string }>>('/api/tasks?limit=500'),
        ]);
        setClients(clientsRes);
        setProjects(projectsRes);
        setTasks(tasksRes);
      } catch {
        // silencioso
      } finally {
        setFilterOptionsLoading(false);
      }
    };
    loadFilterOptions();
  }, []);

  const handleFilterChange = (newFilters: FilterState) => {
    setFilters(newFilters);
    setSelectedIds(new Set());
  };

  const allSessions = data?.sessions ?? [];
  const groups = groupSessions(allSessions);

  const allSelectableIds = new Set(
    allSessions.filter((s) => !s.invoiced).map((s) => s.id)
  );
  const allSelected = allSelectableIds.size > 0 && [...allSelectableIds].every((id) => selectedIds.has(id));

  const onToggleSession = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onToggleAll = (sessionIds: string[]) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const allInSet = sessionIds.every((id) => next.has(id));
      if (allInSet) {
        sessionIds.forEach((id) => next.delete(id));
      } else {
        sessionIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const handleInvoice = async (invoiceNumber: string, invoiceDate: string) => {
    setModalLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/billing/invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          sessionIds: Array.from(selectedIds),
          invoiceNumber,
          invoiceDate: new Date(invoiceDate).toISOString(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new ApiError(json.error || 'Erro ao faturar', res.status);
      }
      setNotice({ type: 'success', message: `${json.invoiced} registo(s) marcado(s) como faturado(s).` });
      setSelectedIds(new Set());
      setModalOpen(false);
      // Recarregar dados
      void fetchData(filters);
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível faturar os registos.'));
    } finally {
      setModalLoading(false);
    }
  };

  const unbilledGroups = groups.filter((g) => g.sessions.some((s) => !s.invoiced));
  const invoicedGroups = groups.filter((g) => g.sessions.some((s) => s.invoiced));

  const hasUnrated = allSessions.some((s) => s.rateCents === null);

  if (loading) {
    return <LoadingCard label="A carregar faturação…" />;
  }

  if (unauthenticated) {
    return (
      <LoginRequired
        resource="faturação"
      />
    );
  }

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between pt-1">
        <div className="min-w-0">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Faturação</h1>
          <p className="font-body text-body-md text-muted">
            Regista e marca sessões de tempo como faturadas. Registos faturados ficam imutáveis.
          </p>
        </div>
      </header>

      {notice && (
        <Notice tone={notice.type} onClose={() => setNotice(null)}>
          {notice.message}
        </Notice>
      )}

      {error && <Notice tone="error">{error}</Notice>}

      <FilterBar
        filters={filters}
        onChange={handleFilterChange}
        clients={clients}
        projects={projects}
        tasks={tasks}
        loading={loading || filterOptionsLoading}
      />

      <TotalsBar totals={data?.totals ?? { seconds: 0, count: 0, valueCents: 0 }} hasUnrated={hasUnrated} />

      <div className="flex flex-col gap-5">
        {/* Separador: Por faturar */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-md">Por faturar</h2>
            {selectedIds.size > 0 && (
              <PrimaryButton
                onClick={() => setModalOpen(true)}
                disabled={modalLoading}
                icon={<FileText className="w-4 h-4" aria-hidden="true" />}
              >
                Marcar {selectedIds.size} como faturado
              </PrimaryButton>
            )}
          </div>
          <InvoicingTable
            groups={unbilledGroups}
            selectedIds={selectedIds}
            onToggleSession={onToggleSession}
            onToggleAll={onToggleAll}
            readOnly={false}
            showInvoiceInfo={false}
          />
        </section>

        {/* Separador: Faturados (só leitura) */}
        {invoicedGroups.length > 0 && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md">Faturados</h2>
              <span className="pill-track rounded-full px-2 py-1 font-label text-[10px] text-muted">
                {invoicedGroups.reduce((sum, g) => sum + g.sessions.filter((s) => s.invoiced).length, 0)} registo{invoicedGroups.reduce((sum, g) => sum + g.sessions.filter((s) => s.invoiced).length, 1) !== 1 ? 's' : ''}
              </span>
            </div>
            <Notice tone="success">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                <div className="font-body text-body-sm text-muted">
                  <p className="font-medium mb-1">Registos faturados são imutáveis.</p>
                  <p>Não podem ser editados, eliminados nem desmarcados como faturados.</p>
                  <p>Tarefas e projetos com registos faturados só podem ser escondidos (não eliminados).</p>
                </div>
              </div>
            </Notice>
            <InvoicingTable
              groups={invoicedGroups}
              selectedIds={new Set()}
              onToggleSession={() => {}}
              onToggleAll={() => {}}
              readOnly={true}
              showInvoiceInfo={true}
            />
          </section>
        )}

        {unbilledGroups.length === 0 && invoicedGroups.length === 0 && (
          <EmptyCard
            title="Sem registos"
            description="Não há sessões concluídas para os filtros atuais."
          />
        )}
      </div>

      <InvoicingModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        selectedSessions={allSessions.filter((s) => selectedIds.has(s.id))}
        onConfirm={handleInvoice}
        loading={modalLoading}
      />
    </div>
  );
}