'use client';

import { useEffect, useState } from 'react';
import {
  BarChart3,
  FolderKanban,
  ListChecks,
  Loader2,
  Lock,
  SlidersHorizontal,
  FileText,
  X,
} from 'lucide-react';
import { useI18n } from '@/components/providers/i18n-provider';
import { openAuthDialog } from '@/components/ui/AuthMenu';
import {
  localeTag,
  type ReportApiResponse,
  type ReportFilterOptions,
  type ReportLimits,
  type ReportPayload,
  type ReportQuery,
  type ReportType,
} from '@/lib/reports-shared';
import { REPORTS_TEXT, type ReportsLabels, type ReportsLang } from './labels';
import { SummaryCards } from './SummaryCards';
import { ExportButtons } from './ExportButtons';
import { ReportControls, type CustomReportState } from './ReportControls';
import { ReportView } from './ReportView';
import { PaywallModal } from './PaywallModal';

type ActiveReportType = Exclude<ReportType, 'summary'>;

interface ApiPayload extends Partial<ReportApiResponse> {
  error?: string;
  code?: string;
  feature?: string;
}

function buildQueryString(query: ReportQuery): string {
  const params = new URLSearchParams();
  params.set('type', query.type);
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.clientId) params.set('clientId', query.clientId);
  if (query.projectId) params.set('projectId', query.projectId);
  if (query.taskId) params.set('taskId', query.taskId);
  if (query.groupBy) params.set('groupBy', query.groupBy);
  if (query.depth) params.set('depth', query.depth);
  return params.toString();
}

export function ReportsClient() {
  const { locale } = useI18n();
  const lang: ReportsLang = locale === 'en' ? 'en' : 'pt';
  const L: ReportsLabels = REPORTS_TEXT[lang];
  const tag = localeTag(locale);

  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);
  const [summaryReport, setSummaryReport] = useState<ReportPayload | null>(null);
  const [limits, setLimits] = useState<ReportLimits | null>(null);
  const [tier, setTier] = useState<string | null>(null);
  const [options, setOptions] = useState<ReportFilterOptions | null>(null);

  const [activeType, setActiveType] = useState<ActiveReportType | null>(null);
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [activeQuery, setActiveQuery] = useState<ReportQuery>({ type: 'summary' });
  const [error, setError] = useState<string | null>(null);
  const [paywallMessage, setPaywallMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);
  const [invoicingModalOpen, setInvoicingModalOpen] = useState(false);

  // Auto-close invoicing modal after 10 seconds
  useEffect(() => {
    if (!invoicingModalOpen) return;
    const timer = setTimeout(() => setInvoicingModalOpen(false), 10000);
    return () => clearTimeout(timer);
  }, [invoicingModalOpen]);

  const [custom, setCustom] = useState<CustomReportState>({
    from: '',
    to: '',
    clientId: '',
    projectId: '',
    taskId: '',
    groupBy: 'project',
    depth: 'records',
  });

  const paywallMessageFor = (feature?: string, fallback?: string): string => {
    if (feature === 'reports') return L.paywallReports;
    if (feature === 'customReports') return L.paywallCustom;
    if (feature === 'exportData') return L.paywallExport;
    return fallback || L.paywallDefault;
  };

  const runReport = async (query: ReportQuery) => {
    setReportLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports?${buildQueryString(query)}`, {
        cache: 'no-store',
        credentials: 'include',
      });
      if (res.status === 401) {
        setUnauthenticated(true);
        setReport(null);
        return;
      }
      const data = (await res.json().catch(() => null)) as ApiPayload | null;
      if (!res.ok || !data?.report) {
        if (res.status === 403 && data?.code === 'PAYWALL') {
          setReport(null);
          setPaywallMessage(paywallMessageFor(data.feature, data.error));
          return;
        }
        setReport(null);
        setError(data?.error || L.errorGeneric);
        return;
      }
      setReport(data.report);
      if (data.limits) setLimits(data.limits);
      if (data.tier) setTier(data.tier);
      if (data.filterOptions) setOptions(data.filterOptions);
      setActiveQuery(query);
    } catch {
      setReport(null);
      setError(L.errorGeneric);
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch('/api/reports?type=summary', {
          cache: 'no-store',
          credentials: 'include',
        });
        if (cancelled) return;
        if (res.status === 401) {
          setUnauthenticated(true);
          setLoading(false);
          return;
        }
        const data = (await res.json().catch(() => null)) as ApiPayload | null;
        if (cancelled) return;
        if (!res.ok || !data?.report) {
          setError(data?.error || L.errorGeneric);
          setLoading(false);
          return;
        }
        setSummaryReport(data.report);
        if (data.limits) setLimits(data.limits);
        if (data.tier) setTier(data.tier);
        if (data.filterOptions) setOptions(data.filterOptions);
        setActiveQuery({ type: 'summary' });
        setLoading(false);

        const urlParams =
          typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        if (urlParams?.get('type') === 'custom') {
          const groupParam = urlParams.get('groupBy');
          const depthParam = urlParams.get('depth');
          const nextCustom: CustomReportState = {
            from: urlParams.get('from') ?? '',
            to: urlParams.get('to') ?? '',
            clientId: urlParams.get('clientId') ?? '',
            projectId: urlParams.get('projectId') ?? '',
            taskId: urlParams.get('taskId') ?? '',
            groupBy:
              groupParam === 'task' || groupParam === 'client' || groupParam === 'project'
                ? groupParam
                : 'project',
            depth:
              depthParam === 'totals' || depthParam === 'groups' || depthParam === 'records'
                ? depthParam
                : 'records',
          };
          setCustom(nextCustom);
          setActiveType('custom');
          void runReport({
            type: 'custom',
            from: nextCustom.from || undefined,
            to: nextCustom.to || undefined,
            clientId: nextCustom.clientId || undefined,
            projectId: nextCustom.projectId || undefined,
            taskId: nextCustom.taskId || undefined,
            groupBy: nextCustom.groupBy,
            depth: nextCustom.depth,
          });
          return;
        }

        if (data.limits?.reports) {
          setActiveType('task');
          void runReport({ type: 'task' });
        }
      } catch {
        if (!cancelled) {
          setError(L.errorGeneric);
          setLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buildCustomQuery = (): ReportQuery | null => {
    if (custom.from && custom.to && custom.from > custom.to) {
      setError(L.rangeError);
      return null;
    }
    return {
      type: 'custom',
      from: custom.from || undefined,
      to: custom.to || undefined,
      clientId: custom.clientId || undefined,
      projectId: custom.projectId || undefined,
      taskId: custom.taskId || undefined,
      groupBy: custom.groupBy,
      depth: custom.depth,
    };
  };

  const selectType = (type: ActiveReportType | 'invoicing') => {
    if (type === 'invoicing') {
      setInvoicingModalOpen(true);
      return;
    }
    setActiveType(type);
    setError(null);
    if (type === 'custom') {
      const query = buildCustomQuery();
      if (query) void runReport(query);
      return;
    }
    void runReport({ type });
  };

  const applyCustom = () => {
    setError(null);
    const query = buildCustomQuery();
    if (query) void runReport(query);
  };

  const handleExport = async (format: 'csv' | 'pdf', section: 'summary' | 'active') => {
    if (exporting) return;
    if (!limits?.exportData) {
      setPaywallMessage(L.paywallExport);
      return;
    }
    const query: ReportQuery = section === 'summary' ? { type: 'summary' } : activeQuery;
    setExporting(format);
    setError(null);
    try {
      const res = await fetch(
        `/api/reports/export?${buildQueryString(query)}&format=${format}`,
        { cache: 'no-store', credentials: 'include' }
      );
      if (res.status === 401) {
        setUnauthenticated(true);
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as ApiPayload | null;
        if (res.status === 403 && data?.code === 'PAYWALL') {
          setPaywallMessage(paywallMessageFor(data.feature, data.error));
          return;
        }
        setError(data?.error || L.exportError);
        return;
      }
      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') ?? '';
      const match = disposition.match(/filename="?([^";]+)"?/i);
      const filename = match?.[1] ?? `relatorio-focustime-${query.type}.${format}`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(L.exportError);
    } finally {
      setExporting(null);
    }
  };

  const typeTitle = (type: ReportType): string => {
    if (type === 'task') return L.reportTask;
    if (type === 'project') return L.reportProject;
    if (type === 'client') return L.reportClient;
    if (type === 'custom') return L.reportCustom;
    return L.summaryTitle;
  };

  if (loading) {
    return (
      <div className="surface-card rounded-2xl p-5 flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-muted" aria-hidden="true" />
        <span className="font-body text-body-sm text-muted">{L.loading}</span>
      </div>
    );
  }

  if (unauthenticated) {
    return (
      <div className="flex flex-col gap-5">
        <header className="flex flex-col gap-1 pt-1">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">{L.title}</h1>
          <p className="font-body text-body-lg text-muted">{L.lead}</p>
        </header>
        <div className="surface-card rounded-2xl p-5 flex flex-col gap-2 max-w-md">
          <h2 className="font-title text-title-md">{L.signInTitle}</h2>
          <p className="font-body text-body-sm text-muted">{L.signInDesc}</p>
          <button
            type="button"
            onClick={() => openAuthDialog('login')}
            className="btn-accent rounded-full px-4 py-2 font-label text-[12px] self-start"
          >
            {L.signInCta}
          </button>
        </div>
      </div>
    );
  }

  if (!summaryReport) {
    return (
      <div className="surface-card rounded-2xl p-5">
        <p className="font-body text-body-sm text-accent">{error || L.errorGeneric}</p>
      </div>
    );
  }

  const reportOptions: Array<{
    type: ActiveReportType | 'invoicing';
    label: string;
    icon: typeof BarChart3;
    locked: boolean;
  }> = [
    { type: 'task', label: L.reportTask, icon: ListChecks, locked: !limits?.reports },
    { type: 'project', label: L.reportProject, icon: FolderKanban, locked: !limits?.reports },
    { type: 'client', label: L.reportClient, icon: BarChart3, locked: !limits?.reports },
    {
      type: 'custom',
      label: L.reportCustom,
      icon: SlidersHorizontal,
      locked: !limits?.customReports,
    },
    {
      type: 'invoicing',
      label: 'Faturação',
      icon: FileText,
      locked: false,
    },
  ];

  return (
    <div className="flex flex-col gap-5 lg:gap-6">
      <header className="flex flex-wrap items-start justify-between gap-2 pt-1">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">{L.title}</h1>
          <p className="font-body text-body-lg text-muted">{L.lead}</p>
        </div>
        {tier && (
          <span className="pill-track rounded-full px-3 py-1 font-label text-[11px] text-muted">
            {tier}
          </span>
        )}
      </header>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-title text-title-md">{L.summaryTitle}</h2>
          <ExportButtons
            labels={L}
            exporting={exporting}
            onExport={(format) => void handleExport(format, 'summary')}
          />
        </div>
        <SummaryCards summary={summaryReport.summary} labels={L} locale={tag} />
      </section>

      <section
        data-assistant-target="reports-panel"
        className="surface-card rounded-2xl p-4 flex flex-col gap-3"
      >
        <h2 className="font-title text-title-md">{L.reportsTitle}</h2>
        <div className="flex flex-wrap gap-2">
          {reportOptions.map((option) => {
            const Icon = option.icon;
            const active = activeType === option.type;
            return (
              <button
                key={option.type}
                type="button"
                title={option.locked ? L.locked : undefined}
                data-assistant-target={`report-${option.type}`}
                onClick={() => selectType(option.type)}
                className={`${
                  active ? 'btn-accent' : 'pill-track'
                } rounded-full px-3.5 py-2 font-label text-[12px] inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {option.label}
                {option.locked && <Lock className="w-3 h-3 opacity-70" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        {activeType === 'custom' && (
          <ReportControls
            labels={L}
            options={options}
            value={custom}
            loading={reportLoading}
            onChange={setCustom}
            onApply={applyCustom}
          />
        )}

        {error && <p className="font-body text-body-sm text-accent">{error}</p>}
      </section>

      {reportLoading && (
        <div className="surface-card rounded-2xl p-5 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-muted" aria-hidden="true" />
          <span className="font-body text-body-sm text-muted">{L.loading}</span>
        </div>
      )}

      {!reportLoading && report && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-title text-title-md">{typeTitle(report.type)}</h2>
            <ExportButtons
              labels={L}
              exporting={exporting}
              onExport={(format) => void handleExport(format, 'active')}
            />
          </div>
          <ReportView report={report} labels={L} locale={tag} />
        </section>
      )}

      {!reportLoading && !report && activeType && !error && (
        <p className="font-body text-body-sm text-muted">{L.openReportHint}</p>
      )}

      {paywallMessage !== null && (
        <PaywallModal
          labels={L}
          message={paywallMessage}
          onClose={() => setPaywallMessage(null)}
        />
      )}

      {invoicingModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setInvoicingModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="invoicing-modal-title"
            className="menu-surface rounded-2xl p-5 max-w-md w-full flex flex-col gap-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                <h2 id="invoicing-modal-title" className="font-title text-title-md">
                  Faturação
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInvoicingModalOpen(false)}
                aria-label="Fechar"
                className="pill-track rounded-full p-1.5 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <p className="font-body text-body-sm text-muted">
              A emissão de relatórios de faturação ainda não está disponível.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setInvoicingModalOpen(false)}
                className="btn-accent rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
