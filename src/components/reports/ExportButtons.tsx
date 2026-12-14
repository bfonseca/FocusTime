'use client';

import { Download, FileText, Loader2 } from 'lucide-react';
import type { ReportsLabels } from './labels';

interface ExportButtonsProps {
  labels: ReportsLabels;
  exporting: 'csv' | 'pdf' | null;
  onExport: (format: 'csv' | 'pdf') => void;
}

/** Botões de exportação — sempre visíveis; o paywall é tratado ao clicar. */
export function ExportButtons({ labels, exporting, onExport }: ExportButtonsProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => onExport('csv')}
        disabled={exporting !== null}
        className="pill-track rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1.5 hover:opacity-85 transition-opacity disabled:opacity-60"
      >
        {exporting === 'csv' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        {exporting === 'csv' ? labels.exporting : labels.exportCsv}
      </button>
      <button
        type="button"
        onClick={() => onExport('pdf')}
        disabled={exporting !== null}
        className="btn-accent rounded-full px-3 py-1.5 font-label text-[11px] inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity disabled:opacity-60"
      >
        {exporting === 'pdf' ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
        )}
        {exporting === 'pdf' ? labels.exporting : labels.exportPdf}
      </button>
    </div>
  );
}
