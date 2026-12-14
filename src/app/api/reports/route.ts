import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getReportForUser, parseReportQuery, ReportError } from '@/lib/reports';

export const dynamic = 'force-dynamic';

// GET /api/reports?type=summary|task|project|client|custom
// Resumo (3 cartões) disponível a todas as contas; relatórios detalhados e
// personalizáveis exigem o plano adequado (verificado no servidor).
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const url = new URL(request.url);
    const parsed = parseReportQuery(Object.fromEntries(url.searchParams.entries()));
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const result = await getReportForUser(session.userId, parsed.query);
    return NextResponse.json(result);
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
    console.error('Reports GET error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
