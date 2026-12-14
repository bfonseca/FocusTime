'use client';

import { formatHours, formatValue, type ReportSummary } from '@/lib/reports-shared';
import type { ReportsLabels } from './labels';

interface SummaryCardsProps {
  summary: ReportSummary;
  labels: ReportsLabels;
  locale: string;
}

export function SummaryCards({ summary, labels, locale }: SummaryCardsProps) {
  const cards = [
    {
      key: 'tasks',
      label: labels.tasks,
      unit: labels.taskUnit,
      data: summary.cards.tasks,
    },
    {
      key: 'projects',
      label: labels.projects,
      unit: labels.projectUnit,
      data: summary.cards.projects,
    },
    {
      key: 'clients',
      label: labels.clients,
      unit: labels.clientUnit,
      data: summary.cards.clients,
    },
  ];

  const showPartial = cards.some((card) => card.data.hasUnrated);

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-4">
        {cards.map((card) => (
          <article
            key={card.key}
            className="surface-card rounded-2xl p-4 lg:p-5 flex flex-col gap-2 min-w-0"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-[11px] uppercase tracking-wider text-muted">
                {card.label}
              </p>
              <span className="font-label text-[10px] text-muted tabular-nums">
                {card.data.count} {card.unit}
              </span>
            </div>
            <p className="font-display text-[26px] leading-none tabular-nums">
              {formatHours(card.data.totalSeconds, locale)}
            </p>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-body text-body-sm text-muted">{labels.value}</span>
              <span
                className="font-label text-[13px] tabular-nums"
                title={
                  card.data.valueCents !== null && card.data.hasUnrated
                    ? labels.partialNote
                    : undefined
                }
              >
                {formatValue(card.data.valueCents, locale)}
                {card.data.valueCents !== null && card.data.hasUnrated ? ' *' : ''}
              </span>
            </div>
          </article>
        ))}
      </div>
      <p className="font-body text-body-sm text-muted">
        {labels.summaryNote}
        {showPartial ? ` ${labels.partialNote}` : ''}
      </p>
    </div>
  );
}
