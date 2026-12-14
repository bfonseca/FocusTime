import { formatCents } from '@/lib/hourly-rate';

export type ReportType = 'summary' | 'task' | 'project' | 'client' | 'custom';
export type ReportGroupBy = 'task' | 'project' | 'client';
export type ReportDepth = 'totals' | 'groups' | 'records';

export interface ReportQuery {
  type: ReportType;
  from?: string;
  to?: string;
  clientId?: string;
  projectId?: string;
  taskId?: string;
  groupBy?: ReportGroupBy;
  depth?: ReportDepth;
}

export interface ReportLimits {
  reports: boolean;
  customReports: boolean;
  exportData: boolean;
}

export interface ReportTotals {
  totalSeconds: number;
  /** null quando nenhum registo do grupo tem valor/hora definido (mostrar "—"). */
  valueCents: number | null;
  /** true quando pelo menos um registo do grupo não tem valor/hora. */
  hasUnrated: boolean;
}

export interface ReportSummaryCard extends ReportTotals {
  /** Número de tarefas/projetos/clientes distintos. */
  count: number;
}

export interface ReportSummary {
  totalSeconds: number;
  valueCents: number | null;
  hasUnrated: boolean;
  cards: {
    tasks: ReportSummaryCard;
    projects: ReportSummaryCard;
    clients: ReportSummaryCard;
  };
}

export interface ReportRecord {
  id: string;
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number;
  taskName: string;
  projectName: string;
  clientName: string;
  rateCents: number | null;
  valueCents: number | null;
}

export interface ReportNode {
  key: string;
  kind: ReportGroupBy;
  id: string | null;
  name: string;
  clientName: string | null;
  projectName: string | null;
  taskName: string | null;
  totalSeconds: number;
  valueCents: number | null;
  hasUnrated: boolean;
  children?: ReportNode[];
  records?: ReportRecord[];
}

export interface ReportPayload {
  type: ReportType;
  groupBy: ReportGroupBy | null;
  depth: ReportDepth | null;
  range: { from: string | null; to: string | null };
  filters: {
    clientId: string | null;
    projectId: string | null;
    taskId: string | null;
    clientName: string | null;
    projectName: string | null;
    taskName: string | null;
  };
  generatedAt: string;
  summary: ReportSummary;
  groups: ReportNode[];
}

export interface ReportFilterOptions {
  clients: Array<{ id: string; name: string }>;
  projects: Array<{ id: string; name: string; clientId: string | null }>;
  tasks: Array<{ id: string; name: string; projectId: string }>;
}

export interface ReportApiResponse {
  report: ReportPayload;
  tier: string;
  limits: ReportLimits;
  filterOptions?: ReportFilterOptions;
}

export function formatHours(seconds: number, locale = 'pt-PT'): string {
  const hours = Math.max(0, seconds) / 3600;
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(hours)} h`;
}

export function formatValue(cents: number | null, locale = 'pt-PT'): string {
  if (cents === null) return '—';
  return formatCents(cents, 'EUR', locale);
}

export function localeTag(locale: string | undefined): string {
  return locale === 'en' ? 'en-GB' : 'pt-PT';
}
