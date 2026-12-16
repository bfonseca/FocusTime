import type { Team, TeamMember } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { effectivePermissions, type Permission } from '@/lib/permissions';
import { normalizeTier, type TierId } from '@/lib/tiers';
import { resolveTierLimits } from '@/lib/tier-limits';

export type TeamAccessResult =
  | {
      ok: true;
      team: Team & { owner: { id: string; tier: string } };
      membership: TeamMember;
      permissions: Set<Permission>;
      planTier: TierId;
      /** -1 = ilimitado; 0 = plano sem equipas */
      memberLimit: number;
    }
  | { ok: false; status: 403 | 404; error: string };

/**
 * Carrega a equipa, o plano do dono e a filiação do utilizador.
 * O limite de lugares vem sempre de `resolveTierLimits(tier do dono).teamMembers`
 * (da Administração → Preços, com fallback ao código; nunca de `Team.maxMembers`).
 */
export async function getTeamAccess(teamId: string, userId: string): Promise<TeamAccessResult> {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { owner: { select: { id: true, tier: true } } },
  });

  if (!team) {
    return { ok: false, status: 404, error: 'Equipa não encontrada' };
  }

  const membership = await prisma.teamMember.findUnique({
    where: { teamId_userId: { teamId, userId } },
  });

  if (!membership) {
    return { ok: false, status: 403, error: 'Não é membro desta equipa' };
  }

  const planTier = normalizeTier(team.owner.tier);
  const memberLimit = (await resolveTierLimits(team.owner.tier)).teamMembers;

  return {
    ok: true,
    team,
    membership,
    permissions: effectivePermissions(membership.role, membership.permissions),
    planTier,
    memberLimit,
  };
}

/** O plano do dono inclui equipas? (Equipas / Equipas+ => teamMembers !== 0). */
export function planHasTeams(memberLimit: number): boolean {
  return memberLimit !== 0;
}

export function planLimitMessage(memberLimit: number): string {
  if (memberLimit === -1) return 'ilimitado';
  return String(memberLimit);
}

export function isOwner(role: string): boolean {
  return role === 'OWNER';
}
