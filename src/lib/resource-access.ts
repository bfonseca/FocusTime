import { prisma } from '@/lib/prisma';
import { hasPermission, type Permission } from '@/lib/permissions';
import { normalizeTier, type TierId } from '@/lib/tiers';

const TIER_RANK: Record<TierId, number> = {
  FREE: 0,
  PERSONAL: 1,
  PERSONAL_PLUS: 2,
  TEAM: 3,
  TEAM_PLUS: 4,
};

/**
 * Plano efetivo do utilizador: o próprio plano ou, se for membro de uma equipa,
 * o plano do dono da equipa (o mais alto). Usado para funcionalidades/limites
 * de equipa; recursos pessoais continuam a usar o plano do dono do recurso
 * quando aplicável.
 */
export async function getEffectiveTier(userId: string): Promise<TierId> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { tier: true },
  });
  let best = normalizeTier(user?.tier);
  const memberships = await prisma.teamMember.findMany({
    where: { userId },
    select: { team: { select: { owner: { select: { tier: true } } } } },
  });
  for (const membership of memberships) {
    const candidate = normalizeTier(membership.team.owner.tier);
    if (TIER_RANK[candidate] > TIER_RANK[best]) best = candidate;
  }
  return best;
}

/** Equipas onde o utilizador tem pelo menos uma das permissões indicadas. */
export async function accessibleTeamIds(
  userId: string,
  permissions: Permission | Permission[]
): Promise<string[]> {
  const required = Array.isArray(permissions) ? permissions : [permissions];
  const memberships = await prisma.teamMember.findMany({
    where: { userId },
    select: { teamId: true, role: true, permissions: true },
  });
  return memberships
    .filter((membership) =>
      required.some((permission) =>
        hasPermission(membership.role, membership.permissions, permission)
      )
    )
    .map((membership) => membership.teamId);
}

/**
 * Verifica se o utilizador pode praticar uma ação sobre um recurso.
 * - Recurso pessoal (sem teamId): só o dono.
 * - Recurso de equipa: membro da equipa com a permissão pedida (OWNER passa sempre).
 */
export async function canActOnResource(
  userId: string,
  resource: { userId?: string | null; teamId?: string | null },
  permission: Permission
): Promise<boolean> {
  if (!resource.teamId) {
    return resource.userId === userId;
  }
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId: resource.teamId, userId } },
    select: { role: true, permissions: true },
  });
  if (!membership) return false;
  return hasPermission(membership.role, membership.permissions, permission);
}

export interface TeamCreateCheck {
  ok: boolean;
  teamId?: string;
  error?: string;
  status?: 403 | 404;
}

/** Valida a criação de um recurso dentro de uma equipa. */
export async function checkTeamCreate(
  userId: string,
  teamId: string | null | undefined,
  permission: Permission
): Promise<TeamCreateCheck> {
  if (!teamId) return { ok: true };
  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
    select: { role: true, permissions: true },
  });
  if (!membership) {
    return { ok: false, status: 404, error: 'Equipa não encontrada' };
  }
  if (!hasPermission(membership.role, membership.permissions, permission)) {
    return { ok: false, status: 403, error: 'Sem permissão para esta ação na equipa' };
  }
  return { ok: true, teamId };
}
