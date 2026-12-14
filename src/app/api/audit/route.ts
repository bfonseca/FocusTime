import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { effectivePermissions } from '@/lib/permissions';

// GET /api/audit
// Lista os últimos registos de auditoria do utilizador/equipas a que pertence.
// Só administradores (OWNER) ou membros com permissão `audit.view` têm acesso.
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Não autenticado' }, { status: 401 });
    }

    const url = new URL(request.url);
    const teamId = url.searchParams.get('teamId');
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit') ?? 50)));
    const userId = session.userId;

    let allowed = false;
    let teamFilter: string[] = [];

    if (teamId) {
      const membership = await prisma.teamMember.findUnique({
        where: { teamId_userId: { teamId, userId } },
      });
      if (membership) {
        const permissions = effectivePermissions(membership.role, membership.permissions);
        allowed = membership.role === 'OWNER' || permissions.has('audit.view');
        teamFilter = [teamId];
      }
    } else {
      const memberships = await prisma.teamMember.findMany({
        where: { userId },
        select: { teamId: true, role: true, permissions: true },
      });
      const allowedTeams = memberships
        .filter((membership) => {
          if (membership.role === 'OWNER') return true;
          return effectivePermissions(membership.role, membership.permissions).has('audit.view');
        })
        .map((membership) => membership.teamId);
      allowed = true;
      teamFilter = allowedTeams;
    }

    if (!allowed) {
      return NextResponse.json({ error: 'Sem permissão para consultar auditoria' }, { status: 403 });
    }

    const logs = await prisma.auditLog.findMany({
      where: {
        OR: [
          { actorId: userId, teamId: null },
          ...(teamFilter.length > 0 ? [{ teamId: { in: teamFilter } }] : []),
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        actor: { select: { id: true, email: true, name: true } },
      },
    });

    return NextResponse.json({ logs });
  } catch (error) {
    console.error('Audit list error:', error);
    return NextResponse.json({ error: 'Erro interno' }, { status: 500 });
  }
}
