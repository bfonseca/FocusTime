'use client';

import { Loader2 } from 'lucide-react';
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
          <select
            value={value.clientId}
            onChange={(event) =>
              onChange({ ...value, clientId: event.target.value, projectId: '', taskId: '' })
            }
            className={inputClass}
          >
            <option value="">{labels.all}</option>
            {(options?.clients ?? []).map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.project}</span>
          <select
            value={value.projectId}
            onChange={(event) =>
              onChange({ ...value, projectId: event.target.value, taskId: '' })
            }
            className={inputClass}
          >
            <option value="">{labels.all}</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.task}</span>
          <select
            value={value.taskId}
            onChange={(event) => onChange({ ...value, taskId: event.target.value })}
            className={inputClass}
          >
            <option value="">{labels.all}</option>
            {tasks.map((task) => (
              <option key={task.id} value={task.id}>
                {task.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.groupBy}</span>
          <select
            value={value.groupBy}
            onChange={(event) =>
              onChange({ ...value, groupBy: event.target.value as ReportGroupBy })
            }
            className={inputClass}
          >
            <option value="task">{labels.groupTask}</option>
            <option value="project">{labels.groupProject}</option>
            <option value="client">{labels.groupClient}</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 min-w-0">
          <span className="font-label text-[11px] text-muted">{labels.depth}</span>
          <select
            value={value.depth}
            onChange={(event) =>
              onChange({ ...value, depth: event.target.value as ReportDepth })
            }
            className={inputClass}
          >
            <option value="totals">{labels.depthTotals}</option>
            <option value="groups">{labels.depthGroups}</option>
            <option value="records">{labels.depthRecords}</option>
          </select>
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
