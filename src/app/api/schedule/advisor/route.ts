import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logAudit } from '@/lib/audit';
import { getSession } from '@/lib/auth';
import { getTeamAccess } from '@/lib/team-access';
import { hasPermission } from '@/lib/permissions';
import { generateAdvisorSuggestions } from '@/lib/schedule-advisor';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const schema = z.object({
  teamId: z.string().min(1),
  from: z.string().datetime(),
  to: z.string().datetime(),
  memberIds: z.array(z.string().min(1)).max(100).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Dados inválidos' }, { status: 400 });
    }
    const { teamId, from, to, memberIds } = parsed.data;
    const fromDate = new Date(from);
    const toDate = new Date(to);
    if (Number.isNaN(fromDate.getTime()) || Number.isNaN(toDate.getTime())) {
      return NextResponse.json({ error: 'Datas inválidas' }, { status: 400 });
    }
    if (toDate.getTime() <= fromDate.getTime()) {
      return NextResponse.json({ error: 'to tem de ser posterior a from' }, { status: 400 });
    }
    if (toDate.getTime() - fromDate.getTime() > 31 * 24 * 60 * 60 * 1000) {
      return NextResponse.json({ error: 'O intervalo máximo é de 31 dias' }, { status: 400 });
    }
    const access = await getTeamAccess(teamId, session.userId);
    if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
    const canManage =
      access.membership.role === 'OWNER' ||
      hasPermission(access.membership.role, access.membership.permissions, 'schedule.manage');
    if (!canManage) {
      return NextResponse.json(
        { error: 'Sem permissão para consultar o conselheiro desta equipa' },
        { status: 403 }
      );
    }
    const result = await generateAdvisorSuggestions({
      teamId,
      from: fromDate,
      to: toDate,
      memberIds,
      userId: session.userId,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error('Advisor suggestions error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
