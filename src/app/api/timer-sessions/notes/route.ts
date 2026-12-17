import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { canActOnResource } from '@/lib/resource-access';
import { getAccountLimitAccess, isTaskLocked, paywallResponse } from '@/lib/account-access';
import { loadTaskForAccess, taskResource } from '@/lib/time-access';

export const dynamic = 'force-dynamic';

// GET /api/timer-sessions/notes?taskId=... — notas já usadas nesta tarefa
// (de todos os membros da equipa), para autocompletar novas contagens.
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const taskId = request.nextUrl.searchParams.get('taskId');
    if (!taskId) {
      return NextResponse.json({ error: 'taskId obrigatório' }, { status: 400 });
    }
    const task = await loadTaskForAccess(taskId);
    if (!task) {
      return NextResponse.json({ error: 'Tarefa não encontrada' }, { status: 404 });
    }
    const access = await getAccountLimitAccess(session.userId);
    if (isTaskLocked(access, task)) return paywallResponse('tasks');
    if (!(await canActOnResource(session.userId, taskResource(task), 'tasks.view'))) {
      return NextResponse.json({ error: 'Sem permissão para ver esta tarefa' }, { status: 403 });
    }

    const rows = await prisma.timerSession.findMany({
      where: { taskId, status: 'COMPLETED', note: { not: null } },
      orderBy: { startedAt: 'desc' },
      take: 500,
      select: { note: true },
    });

    const seen = new Set<string>();
    const notes: string[] = [];
    for (const row of rows) {
      const note = (row.note ?? '').trim();
      if (!note) continue;
      const key = note.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      notes.push(note);
      if (notes.length >= 60) break;
    }

    return NextResponse.json({ notes });
  } catch (error) {
    console.error('List timer notes error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
