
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
      editsPerMonth: -1, // unlimited
    },
  },
};

/**
 * Safely get limits for a user, falling back to basic free tier if anything is missing
 */
export function getTierLimits(userType?: string, userTier?: string): TierConfig {
  const type = (userType as UserType) || UserType.INDIVIDUAL;
  const tier = (userTier as UserTier) || UserTier.GRATUITO;
  
  // Robust lookup
  const typeConfig = TIER_LIMITS[type] || TIER_LIMITS[UserType.INDIVIDUAL];
  return typeConfig[tier] || typeConfig[UserTier.GRATUITO];
}
