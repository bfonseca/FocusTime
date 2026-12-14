import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getReportForUser, parseExportQuery, ReportError } from '@/lib/reports';
import { buildReportCsv, buildReportPdf } from '@/lib/reports-export';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET /api/reports/export?type=...&format=csv|pdf&...
// Exporta o relatório atual. Exige exportData === true no plano (validado aqui).
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const url = new URL(request.url);
    const parsed = parseExportQuery(Object.fromEntries(url.searchParams.entries()));
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const result = await getReportForUser(session.userId, parsed.query, {
      requireExport: true,
    });
    const report = result.report;
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const filename = `relatorio-focustime-${report.type}-${stamp}.${parsed.format}`;

    if (parsed.format === 'pdf') {
      const bytes = buildReportPdf(report);
      const pdfBuffer = new ArrayBuffer(bytes.byteLength);
      new Uint8Array(pdfBuffer).set(bytes);
      return new NextResponse(pdfBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const csv = buildReportCsv(report);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    if (error instanceof ReportError) {
      return NextResponse.json(
        {
          error: error.message,
          ...(error.code ? { code: error.code } : {}),
          ...(error.feature ? { feature: error.feature } : {}),
        },
        { status: error.status }
      );
    }
    console.error('Reports export error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
