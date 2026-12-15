import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';
import { buildAccountSnapshot } from '@/lib/archive';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const SENSITIVE_KEY = /password|token|secret|verificationcode|hash/i;

function sanitize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY.test(key)) continue;
      out[key] = sanitize(entry);
    }
    return out;
  }
  return value;
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  const { user: admin, response } = await requireAdmin();
  if (response) return response;

  const { userId: id } = await params;
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
  if (!target) {
    return NextResponse.json({ error: 'Utilizador não encontrado' }, { status: 404 });
  }

  try {
    const snapshot = await buildAccountSnapshot(id);
    const data = sanitize({
      exportedAt: new Date().toISOString(),
      exportedBy: admin?.email ?? null,
      ...snapshot,
    });

    await logAudit({
      actorId: admin?.id ?? null,
      action: 'gdpr.export',
      entityType: 'User',
      entityId: id,
      metadata: { email: target.email },
    });

    const safeEmail = target.email.replace(/[^a-z0-9._-]+/gi, '_');
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="focustime-export-${safeEmail}-${stamp}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('GDPR export error:', error);
    return NextResponse.json({ error: 'Não foi possível exportar os dados' }, { status: 500 });
  }
}
