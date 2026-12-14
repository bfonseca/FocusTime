'use client';

import {
  formatHours,
  formatValue,
  type ReportNode,
  type ReportPayload,
  type ReportRecord,
} from '@/lib/reports-shared';
import type { ReportsLabels } from './labels';

interface ReportViewProps {
  report: ReportPayload;
  labels: ReportsLabels;
  locale: string;
}

function kindLabel(kind: ReportNode['kind'], labels: ReportsLabels): string {
  if (kind === 'project') return labels.kindProject;
  if (kind === 'client') return labels.kindClient;
  return labels.kindTask;
}

function nodeContext(node: ReportNode): string {
  if (node.kind === 'task') {
    return [node.projectName, node.clientName].filter(Boolean).join(' · ');
  }
  if (node.kind === 'project') return node.clientName ?? '';
  return '';
}

function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

function RecordRow({
  record,
  labels,
  locale,
}: {
  record: ReportRecord;
  labels: ReportsLabels;
  locale: string;
}) {
  const context = [record.projectName, record.clientName].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 py-1.5">
      <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline gap-x-3">
        <span className="font-label text-[11px] text-muted tabular-nums shrink-0">
          {formatDate(record.startedAt, locale)}
        </span>
        <span className="font-body text-body-sm break-words">{record.taskName}</span>
        {context && (
          <span className="font-body text-body-sm text-muted break-words">{context}</span>
        )}
      </div>
      <div className="flex items-center gap-3 shrink-0 tabular-nums">
        <span className="font-label text-[11px]">{formatHours(record.durationSeconds, locale)}</span>
        <span
          className="font-label text-[11px] text-accent"
          title={record.valueCents === null ? labels.partialNote : undefined}
        >
          {formatValue(record.valueCents, locale)}
        </span>
      </div>
    </div>
  );
}

function NodeBlock({
  node,
  level,
  labels,
  locale,
}: {
  node: ReportNode;
  level: number;
  labels: ReportsLabels;
  locale: string;
}) {
  const context = nodeContext(node);
  return (
    <div
      className={
        level === 0
          ? 'surface-card rounded-2xl p-4 flex flex-col gap-3'
          : 'rounded-xl border border-[color:var(--border-subtle)] p-3 flex flex-col gap-2'
      }
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="font-label text-[10px] uppercase tracking-wider text-muted">
            {kindLabel(node.kind, labels)}
          </p>
          <p
            className={
              level === 0
                ? 'font-title text-title-sm break-words'
                : 'font-label text-[13px] break-words'
            }
          >
            {node.name}
          </p>
          {context && (
            <p className="font-body text-body-sm text-muted break-words">{context}</p>
          )}
        </div>
        <div className="flex items-center gap-4 shrink-0 tabular-nums">
          <span className="font-label text-[12px]">
            {formatHours(node.totalSeconds, locale)}
          </span>
          <span
            className="font-label text-[12px] text-accent"
            title={node.valueCents !== null && node.hasUnrated ? labels.partialNote : undefined}
          >
            {formatValue(node.valueCents, locale)}
            {node.valueCents !== null && node.hasUnrated ? ' *' : ''}
          </span>
        </div>
      </div>

      {node.children && node.children.length > 0 && (
        <div className="flex flex-col gap-2 border-l border-[color:var(--border-subtle)] pl-3 ml-1">
          {node.children.map((child) => (
            <NodeBlock
              key={child.key}
              node={child}
              level={level + 1}
              labels={labels}
              locale={locale}
            />
          ))}
        </div>
      )}

      {node.records && node.records.length > 0 && (
        <div className="flex flex-col divide-y divide-[color:var(--border-subtle)] border-t border-[color:var(--border-subtle)] pt-1">
          {node.records.map((record) => (
            <RecordRow key={record.id} record={record} labels={labels} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}

export function ReportView({ report, labels, locale }: ReportViewProps) {
  const filterParts: string[] = [];
  if (report.filters.clientId) {
    filterParts.push(
      `${labels.client}: ${report.filters.clientName ?? report.filters.clientId}`
    );
  }
  if (report.filters.projectId) {
    filterParts.push(
      `${labels.project}: ${report.filters.projectName ?? report.filters.projectId}`
    );
  }
  if (report.filters.taskId) {
    filterParts.push(`${labels.task}: ${report.filters.taskName ?? report.filters.taskId}`);
  }

  const period =
    report.range.from || report.range.to
      ? `${report.range.from ?? '…'} — ${report.range.to ?? '…'}`
      : labels.periodAll;

  return (
    <div className="flex flex-col gap-3">
      <div className="surface-card rounded-2xl p-4 flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 flex flex-col gap-0.5">
            <p className="font-label text-[10px] uppercase tracking-wider text-muted">
              {labels.total}
            </p>
            <p className="font-body text-body-sm text-muted">
              {labels.periodLabel}: {period}
              {filterParts.length > 0 ? ` · ${filterParts.join(' · ')}` : ''}
            </p>
          </div>
          <div className="flex items-center gap-4 shrink-0 tabular-nums">
            <span className="font-display text-[22px] leading-none">
              {formatHours(report.summary.totalSeconds, locale)}
            </span>
            <span
              className="font-label text-[13px] text-accent"
              title={report.summary.hasUnrated ? labels.partialNote : undefined}
            >
              {formatValue(report.summary.valueCents, locale)}
              {report.summary.valueCents !== null && report.summary.hasUnrated ? ' *' : ''}
            </span>
          </div>
        </div>
        {report.summary.hasUnrated && (
          <p className="font-body text-body-sm text-muted">{labels.partialNote}</p>
        )}
      </div>

      {report.groups.length === 0 ? (
        <div className="surface-card rounded-2xl p-4">
          <p className="font-body text-body-sm text-muted">{labels.noData}</p>
        </div>
      ) : (
        report.groups.map((node) => (
          <NodeBlock key={node.key} node={node} level={0} labels={labels} locale={locale} />
        ))
      )}
    </div>
  );
}
