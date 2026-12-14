'use client';

import { Loader2 } from 'lucide-react';
import { Select } from '@/components/ui/Select';
import type {
  ReportDepth,
  ReportFilterOptions,
  ReportGroupBy,
} from '@/lib/reports-shared';
import type { ReportsLabels } from './labels';

export interface CustomReportState {
  from: string;
  to: string;
  clientId: string;
  projectId: string;
  taskId: string;
  groupBy: ReportGroupBy;
  depth: ReportDepth;
}

interface ReportControlsProps {
  labels: ReportsLabels;
  options: ReportFilterOptions | null;
  value: CustomReportState;
  loading: boolean;
  onChange: (next: CustomReportState) => void;
  onApply: () => void;
}

const inputClass =
  'w-full min-w-0 rounded-xl border border-[color:var(--border-subtle)] bg-[color:var(--bg-card-subtle)] px-3 py-2 font-body text-body-sm text-[color:var(--text-main)] outline-none focus:border-[color:var(--accent)]';

export function ReportControls({
  labels,
  options,
  value,
  loading,
  onChange,
  onApply,
}: ReportControlsProps) {
  const projects = (options?.projects ?? []).filter(
    (project) => !value.clientId || project.clientId === value.clientId
  );
  const allowedProjectIds = new Set(projects.map((project) => project.id));
  const tasks = (options?.tasks ?? []).filter((task) => {
    if (value.projectId) return task.projectId === value.projectId;
    if (value.clientId) return allowedProjectIds.has(task.projectId);
    return true;
  });

  return (
    <form
      className="flex flex-col gap-3 border-t border-[color:var(--border-subtle)] pt-3"
      onSubmit={(event) => {
        event.preventDefault();
        onApply();
      }}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.from}</span>
          <input
            type="date"
            value={value.from}
            onChange={(event) => onChange({ ...value, from: event.target.value })}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.to}</span>
          <input
            type="date"
            value={value.to}
            onChange={(event) => onChange({ ...value, to: event.target.value })}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.client}</span>
          <Select
            value={value.clientId}
            onChange={(next) =>
              onChange({ ...value, clientId: next, projectId: '', taskId: '' })
            }
            options={[
              { value: '', label: labels.all },
              ...(options?.clients ?? []).map((client) => ({ value: client.id, label: client.name })),
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.project}</span>
          <Select
            value={value.projectId}
            onChange={(next) =>
              onChange({ ...value, projectId: next, taskId: '' })
            }
            options={[
              { value: '', label: labels.all },
              ...projects.map((project) => ({ value: project.id, label: project.name })),
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.task}</span>
          <Select
            value={value.taskId}
            onChange={(next) => onChange({ ...value, taskId: next })}
            options={[
              { value: '', label: labels.all },
              ...tasks.map((task) => ({ value: task.id, label: task.name })),
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.groupBy}</span>
          <Select
            value={value.groupBy}
            onChange={(next) => onChange({ ...value, groupBy: next as ReportGroupBy })}
            options={[
              { value: 'task', label: labels.groupTask },
              { value: 'project', label: labels.groupProject },
              { value: 'client', label: labels.groupClient },
            ]}
          />
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.depth}</span>
          <Select
            value={value.depth}
            onChange={(next) => onChange({ ...value, depth: next as ReportDepth })}
            options={[
              { value: 'totals', label: labels.depthTotals },
              { value: 'groups', label: labels.depthGroups },
              { value: 'records', label: labels.depthRecords },
            ]}
          />
        </label>
      </div>

      <div className="flex items-center">
        <button
          type="submit"
          disabled={loading}
          className="btn-accent rounded-full px-4 py-2 font-label text-[12px] inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity disabled:opacity-60"
        >
          {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
          {loading ? labels.loading : labels.apply}
        </button>
      </div>
    </form>
  );
}
