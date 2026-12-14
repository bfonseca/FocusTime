import type { Permission, TeamRole } from '@/lib/permissions';
import type { TierId } from '@/lib/tiers';

export interface TeamMemberUser {
  id: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
}

export interface TeamMemberDTO {
  id: string;
  userId: string;
  role: TeamRole;
  permissions: unknown;
  user: TeamMemberUser;
  joinedAt?: string;
}

export interface TeamDTO {
  id: string;
  name: string;
  ownerId: string;
  hourlyRate: number | null;
  maxMembers: number;
  owner: TeamMemberUser;
  members: TeamMemberDTO[];
  _count?: { members: number; projects: number };
  planTier: TierId;
  /** -1 = ilimitado; 0 = plano sem equipas */
  memberLimit: number;
}

export interface TeamsResponse {
  teams: TeamDTO[];
  user: { id: string; tier: TierId };
  canCreateTeam: boolean;
  planLimit: number;
}

export interface ActorInfo {
  role: TeamRole;
  permissions: Set<Permission>;
}

export const ROLE_LABELS: Record<TeamRole, string> = {
  OWNER: 'Administrador',
  ADMIN: 'Gestor',
  MEMBER: 'Utilizador',
};
