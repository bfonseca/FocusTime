import { jsPDF } from 'jspdf';
import type { ReportNode, ReportPayload, ReportType } from '@/lib/reports-shared';

const TYPE_LABELS: Record<ReportType, string> = {
  summary: 'Resumo',
  task: 'Por tarefa',
  project: 'Por projeto',
  client: 'Por cliente',
  custom: 'Personalizado',
};

const KIND_LABELS: Record<ReportNode['kind'], string> = {
  task: 'Tarefa',
  project: 'Projeto',
  client: 'Cliente',
};

function csvEscape(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function toCsv(rows: string[][]): string {
  return `\uFEFF${rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')}\r\n`;
}

function csvHours(seconds: number): string {
  return (Math.max(0, seconds) / 3600).toFixed(2);
}

function csvValue(cents: number | null): string {
  return cents === null ? '—' : (cents / 100).toFixed(2);
}

function pushNodeRows(rows: string[][], node: ReportNode): void {
  rows.push([
    KIND_LABELS[node.kind],
    node.clientName ?? '',
    node.projectName ?? '',
    node.taskName ?? '',
    '',
    csvHours(node.totalSeconds),
    csvValue(node.valueCents),
  ]);

  if (node.children) {
    for (const child of node.children) pushNodeRows(rows, child);
  }

  if (node.records) {
    for (const record of node.records) {
      rows.push([
        'Registo',
        record.clientName,
        record.projectName,
        record.taskName,
        record.startedAt.slice(0, 10),
        csvHours(record.durationSeconds),
        csvValue(record.valueCents),
      ]);
    }
  }
}

export function buildReportCsv(report: ReportPayload): string {
  if (report.type === 'summary') {
    const rows: string[][] = [['Categoria', 'Horas', 'Valor (EUR)']];
    rows.push([
      'Tarefas',
      csvHours(report.summary.cards.tasks.totalSeconds),
      csvValue(report.summary.cards.tasks.valueCents),
    ]);
    rows.push([
      'Projetos',
      csvHours(report.summary.cards.projects.totalSeconds),
      csvValue(report.summary.cards.projects.valueCents),
    ]);
    rows.push([
      'Clientes',
      csvHours(report.summary.cards.clients.totalSeconds),
      csvValue(report.summary.cards.clients.valueCents),
    ]);
    return toCsv(rows);
  }

  const rows: string[][] = [
    ['Nível', 'Cliente', 'Projeto', 'Tarefa', 'Data', 'Horas', 'Valor (EUR)'],
  ];
  for (const node of report.groups) pushNodeRows(rows, node);
  return toCsv(rows);
}

/* ------------------------------------------------------------------ */
/*                                PDF                                  */
/* ------------------------------------------------------------------ */

function pdfHours(seconds: number): string {
  return `${(Math.max(0, seconds) / 3600).toFixed(2).replace('.', ',')} h`;
}

function pdfValue(cents: number | null): string {
  if (cents === null) return '—';
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`;
}

function pdfDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat('pt-PT').format(date);
}

interface PdfLine {
  text: string;
  hours: string;
  value: string;
  indent: number;
  bold: boolean;
}

function nodeContext(node: ReportNode): string {
  if (node.kind === 'task') {
    const parts = [node.projectName, node.clientName].filter(
      (part): part is string => Boolean(part)
    );
    return parts.length > 0 ? ` (${parts.join(' · ')})` : '';
  }
  if (node.kind === 'project') {
    return node.clientName ? ` (${node.clientName})` : '';
  }
  return '';
}

function pushNodeLines(lines: PdfLine[], node: ReportNode, indent = 0): void {
  lines.push({
    text: `${KIND_LABELS[node.kind]}: ${node.name}${nodeContext(node)}`,
    hours: pdfHours(node.totalSeconds),
    value: pdfValue(node.valueCents),
    indent,
    bold: true,
  });

  if (node.children) {
    for (const child of node.children) pushNodeLines(lines, child, indent + 1);
  }

  if (node.records) {
    for (const record of node.records) {
      const contextParts = [record.taskName, record.projectName, record.clientName].filter(
        (part) => Boolean(part)
      );
      lines.push({
        text: `${pdfDate(record.startedAt)} · ${contextParts.join(' · ')}`,
        hours: pdfHours(record.durationSeconds),
        value: pdfValue(record.valueCents),
        indent: indent + 1,
        bold: false,
      });
    }
  }
}

export function buildReportPdf(report: ReportPayload): Uint8Array {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const bottomLimit = pageHeight - 48;
  let y = margin + 8;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      y = margin + 8;
    }
  };

  // Cabeçalho
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 28, 45);
  doc.text('Relatório FocusTime', margin, y);
  y += 20;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(80, 90, 110);
  const subtitle = `${TYPE_LABELS[report.type]} · Gerado em ${pdfDate(report.generatedAt)}`;
  doc.text(subtitle, margin, y);
  y += 14;

  const period =
    report.range.from || report.range.to
      ? `Período: ${report.range.from ?? '…'} a ${report.range.to ?? '…'}`
      : 'Período: todo o período';
  doc.text(period, margin, y);
  y += 12;

  const filterParts: string[] = [];
  if (report.filters.clientId) {
    filterParts.push(`Cliente: ${report.filters.clientName ?? report.filters.clientId}`);
  }
  if (report.filters.projectId) {
    filterParts.push(`Projeto: ${report.filters.projectName ?? report.filters.projectId}`);
  }
  if (report.filters.taskId) {
    filterParts.push(`Tarefa: ${report.filters.taskName ?? report.filters.taskId}`);
  }
  if (filterParts.length > 0) {
    doc.text(`Filtros: ${filterParts.join(' · ')}`, margin, y);
    y += 12;
  }

  y += 6;

  let lines: PdfLine[];

  if (report.type === 'summary') {
    lines = [
      {
        text: 'Tarefas',
        hours: pdfHours(report.summary.cards.tasks.totalSeconds),
        value: pdfValue(report.summary.cards.tasks.valueCents),
        indent: 0,
        bold: true,
      },
      {
        text: 'Projetos',
        hours: pdfHours(report.summary.cards.projects.totalSeconds),
        value: pdfValue(report.summary.cards.projects.valueCents),
        indent: 0,
        bold: true,
      },
      {
        text: 'Clientes',
        hours: pdfHours(report.summary.cards.clients.totalSeconds),
        value: pdfValue(report.summary.cards.clients.valueCents),
        indent: 0,
        bold: true,
      },
    ];
  } else {
    lines = [];
    for (const node of report.groups) pushNodeLines(lines, node);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(20, 28, 45);
    ensureSpace(18);
    doc.text(
      `Total: ${pdfHours(report.summary.totalSeconds)} · ${pdfValue(report.summary.valueCents)}`,
      margin,
      y
    );
    y += 20;
  }

  if (lines.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(80, 90, 110);
    ensureSpace(18);
    doc.text('Sem registos para estes filtros.', margin, y);
  } else {
    // Cabeçalho da tabela
    const hoursRight = pageWidth - margin - 70;
    const valueRight = pageWidth - margin;

    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(80, 90, 110);
    doc.text('Descrição', margin, y);
    doc.text('Horas', hoursRight, y, { align: 'right' });
    doc.text('Valor', valueRight, y, { align: 'right' });
    doc.setDrawColor(210, 215, 225);
    doc.line(margin, y + 4, pageWidth - margin, y + 4);
    y += 14;

    for (const line of lines) {
      const descX = margin + line.indent * 12;
      const maxWidth = Math.max(80, hoursRight - 14 - descX);
      doc.setFont('helvetica', line.bold ? 'bold' : 'normal');
      doc.setFontSize(9);
      const wrapped = doc.splitTextToSize(line.text, maxWidth) as string[];
      const rowHeight = wrapped.length * 11 + 4;
      ensureSpace(rowHeight);

      doc.setTextColor(line.bold ? 25 : 55, line.bold ? 35 : 65, line.bold ? 55 : 85);
      wrapped.forEach((text, index) => {
        doc.text(text, descX, y + index * 11);
      });
      doc.text(line.hours, hoursRight, y, { align: 'right' });
      doc.text(line.value, valueRight, y, { align: 'right' });
      y += rowHeight;
    }
  }

  // Rodapé com paginação
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(130, 140, 160);
    doc.text(
      `FocusTime · ${page} / ${totalPages}`,
      pageWidth / 2,
      pageHeight - 24,
      { align: 'center' }
    );
  }

  const buffer = doc.output('arraybuffer');
  return new Uint8Array(buffer);
}
