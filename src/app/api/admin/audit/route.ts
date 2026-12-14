import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin';

export const dynamic = 'force-dynamic';

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

export async function GET(request: NextRequest) {
  const { response } = await requireAdmin();
  if (response) return response;

  try {
    const url = new URL(request.url);
    const action = url.searchParams.get('action')?.trim();
    const actor = url.searchParams.get('actor')?.trim();
    const entityType = url.searchParams.get('entityType')?.trim();
    const from = url.searchParams.get('from');
    const to = url.searchParams.get('to');
    const format = url.searchParams.get('format');
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') ?? 50) || 50));

    const where: Prisma.AuditLogWhereInput = {};
    if (action) where.action = { contains: action, mode: 'insensitive' };
    if (entityType) where.entityType = { contains: entityType, mode: 'insensitive' };
    if (actor) {
      where.actor = {
        OR: [
          { email: { contains: actor, mode: 'insensitive' } },
          { name: { contains: actor, mode: 'insensitive' } },
        ],
      };
    }
    if (from || to) {
      where.createdAt = {
        ...(from ? { gte: new Date(from) } : {}),
        ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
      };
    }

    if (format === 'csv') {
      const logs = await prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 5000,
        include: { actor: { select: { email: true, name: true } } },
      });
      const header = 'id,data,ator_email,ator_nome,acao,entidade,entityId,metadata';
      const rows = logs.map((log) =>
        [
          csvCell(log.id),
          csvCell(log.createdAt.toISOString()),
          csvCell(log.actor?.email ?? ''),
          csvCell(log.actor?.name ?? ''),
          csvCell(log.action),
          csvCell(log.entityType),
          csvCell(log.entityId),
          csvCell(log.metadata ? JSON.stringify(log.metadata) : ''),
        ].join(',')
      );
      return new NextResponse(`\uFEFF${header}\n${rows.join('\n')}\n`, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="focustime-auditoria.csv"',
        },
      });
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { actor: { select: { email: true, name: true } } },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return NextResponse.json({
      logs: logs.map((log) => ({
        id: log.id,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        metadata: log.metadata,
        createdAt: log.createdAt.toISOString(),
        actor: log.actor ? { email: log.actor.email, name: log.actor.name } : null,
      })),
      total,
      page,
      pageSize,
    });
  } catch (error) {
    console.error('Admin audit list error:', error);
    return NextResponse.json({ error: 'Não foi possível carregar a auditoria' }, { status: 500 });
  }
}
