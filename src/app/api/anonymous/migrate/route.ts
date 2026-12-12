import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { importAnonymousData, type AnonData, type ImportMode } from '@/lib/anonymous-import';
import { checkOverLimit } from '@/lib/tiers';

// POST /api/anonymous/migrate
// Importa os dados guardados no dispositivo para a conta autenticada.
// Corpo: { data, mode?: 'merge' | 'new' } (ou { fingerprint } por compatibilidade)
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }
    const userId = session.userId;

    const body = await request.json().catch(() => ({}));
    const mode: ImportMode = body?.mode === 'new' ? 'new' : 'merge';

    let anonData: AnonData | null = (body?.data as AnonData) ?? null;
    let anonSessionId: string | null = null;

    if (!anonData) {
      const fingerprint: string | undefined = body?.fingerprint;
      if (!fingerprint) {
        return NextResponse.json({ error: 'Dados ou fingerprint obrigatórios' }, { status: 400 });
      }
      const anonSession = await prisma.anonymousSession.findUnique({
        where: { deviceFingerprint: fingerprint },
      });
      if (!anonSession) {
        return NextResponse.json({ migrated: { tasks: 0, sessions: 0 }, overLimit: null });
      }
      anonData = anonSession.data as unknown as AnonData;
      anonSessionId = anonSession.id;
    }

    const hasData =
      (anonData.tasks?.length ?? 0) > 0 || (anonData.timerSessions?.length ?? 0) > 0;

    if (!hasData) {
      return NextResponse.json({ migrated: { tasks: 0, sessions: 0 }, overLimit: null });
    }

    const result = await importAnonymousData(userId, anonData, mode);

    if (anonSessionId) {
      await prisma.anonymousSession.delete({ where: { id: anonSessionId } }).catch(() => {});
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { tier: true },
    });
    const [tasks, projects, clients] = await Promise.all([
      prisma.task.count({ where: { userId } }),
      prisma.project.count({ where: { userId } }),
      prisma.client.count({ where: { userId } }),
    ]);

    return NextResponse.json({
      migrated: result,
      overLimit: checkOverLimit(user?.tier, { tasks, projects, clients }),
    });
  } catch (error) {
    console.error('Anonymous migration error:', error);
    return NextResponse.json({ error: 'Migração falhou' }, { status: 500 });
  }
}
