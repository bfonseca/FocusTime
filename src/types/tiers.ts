
export const UserTier = {
  GRATUITO: 'GRATUITO',
  STANDARD: 'STANDARD',
  PRO: 'PRO'
} as const;
export type UserTier = typeof UserTier[keyof typeof UserTier];

export const UserType = {
  INDIVIDUAL: 'INDIVIDUAL',
  COMPANY: 'COMPANY'
} as const;
export type UserType = typeof UserType[keyof typeof UserType];

export const UserRole = {
  SUPERADMIN: 'SUPERADMIN',
  ADMIN: 'ADMIN',
  EDITOR: 'EDITOR',
  OWNER: 'OWNER',
  PARTICIPANT: 'PARTICIPANT'
} as const;
export type UserRole = typeof UserRole[keyof typeof UserRole];

export interface TierConfig {
  maxIndividualTimers: number;
  maxMissions: number;
  maxGroups: number;
  maxParticipants: number;
  maxParticipantsPerGroup: number;
  unlimitedEdits: boolean;
  canDelete: boolean;
  canUseMissions: boolean;
  canUseGroups: boolean;
  canUseParticipants: boolean;
  editsPerMonth: number;
}

export const TIER_LIMITS: Record<UserType, Record<UserTier, TierConfig>> = {
  [UserType.INDIVIDUAL]: {
    [UserTier.GRATUITO]: {
      maxIndividualTimers: 1,
      maxMissions: 1,
      maxGroups: 1,
      maxParticipants: 5,
      maxParticipantsPerGroup: 2,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: true,
      canUseGroups: true,
      canUseParticipants: true,
      editsPerMonth: 1,
    },
    [UserTier.STANDARD]: {
      maxIndividualTimers: 4,
      maxMissions: 3,
      maxGroups: 3,
      maxParticipants: 15,
      maxParticipantsPerGroup: 4,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: true,
      canUseGroups: true,
      canUseParticipants: true,
      editsPerMonth: 2,
    },
    [UserTier.PRO]: {
      maxIndividualTimers: 10,
      maxMissions: 10,
      maxGroups: 5,
      maxParticipants: 50,
      maxParticipantsPerGroup: 10,
      unlimitedEdits: true,
      canDelete: true,
      canUseMissions: true,
      canUseGroups: true,
      canUseParticipants: true,
      editsPerMonth: -1, // unlimited
    },
  },
  [UserType.COMPANY]: {
    [UserTier.GRATUITO]: {
      maxIndividualTimers: 1,
      maxMissions: 0,
      maxGroups: 1,
      maxParticipants: 5,
      maxParticipantsPerGroup: 2,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: false,
      canUseGroups: true,
      canUseParticipants: true,
      editsPerMonth: 1,
    },
    [UserTier.STANDARD]: {
      maxIndividualTimers: 5,
      maxMissions: 5,
      maxGroups: 5,
      maxParticipants: 50,
      maxParticipantsPerGroup: 10,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: true,
      canUseGroups: true,
      canUseParticipants: true,
      editsPerMonth: 5,
    },
    [UserTier.PRO]: {
      maxIndividualTimers: 10,
      maxMissions: 20,
      maxGroups: 20,
      maxParticipants: 200,
      maxParticipantsPerGroup: 50,
      unlimitedEdits: true,
      canDelete: true,
      canUseMissions: true,
      canUseGroups: true,
      canUseParticipants: true,
      editsPerMonth: -1, // unlimited
    },
  },
};

/**
 * Safely get limits for a user, falling back to basic free tier if anything is missing
 */
export function getTierLimits(userType?: string, userTier?: string, tier_info?: any): TierConfig {
  // If we have dynamic tier info from the database, use it as priority
  if (tier_info) {
    return {
      maxIndividualTimers: tier_info.timer_limit ?? 0,
      maxMissions: tier_info.mission_limit ?? 0,
      maxGroups: tier_info.group_limit ?? 0,
      maxParticipants: tier_info.participant_limit ?? 0,
      maxParticipantsPerGroup: tier_info.participant_limit ?? 0, // In this app, global and per-group share same limit logic usually
      unlimitedEdits: tier_info.timer_cadence_seconds === -1,
      canDelete: tier_info.can_delete_timers ?? true,
      canUseMissions: !!tier_info.has_missions,
      canUseGroups: !!tier_info.has_groups,
      canUseParticipants: !!tier_info.has_missions || !!tier_info.has_groups,
      editsPerMonth: tier_info.timer_cadence_seconds ?? 1,
    };
  }

  const type = (userType as UserType) || UserType.INDIVIDUAL;
  const tier = (userTier as UserTier) || UserTier.GRATUITO;
  
  // Robust lookup
  const typeConfig = TIER_LIMITS[type] || TIER_LIMITS[UserType.INDIVIDUAL];
  return typeConfig[tier] || typeConfig[UserTier.GRATUITO];
}
