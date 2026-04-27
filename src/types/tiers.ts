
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
  maxGroups: number;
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
      maxGroups: 0,
      maxParticipantsPerGroup: 2,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: false,
      canUseGroups: false,
      editsPerMonth: 1,
    },
    [UserTier.STANDARD]: {
      maxIndividualTimers: 4,
      maxGroups: 3,
      maxParticipantsPerGroup: 4,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: true,
      canUseGroups: true,
      editsPerMonth: 1,
    },
    [UserTier.PRO]: {
      maxIndividualTimers: 10,
      maxGroups: 5,
      maxParticipantsPerGroup: 8,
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
      maxGroups: 1,
      maxParticipantsPerGroup: 2,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: false,
      canUseGroups: true,
      editsPerMonth: 1,
    },
    [UserTier.STANDARD]: {
      maxIndividualTimers: 5,
      maxGroups: 3,
      maxParticipantsPerGroup: 4,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: true,
      canUseGroups: true,
      editsPerMonth: 1,
    },
    [UserTier.PRO]: {
      maxIndividualTimers: 10,
      maxGroups: 10,
      maxParticipantsPerGroup: 20,
      unlimitedEdits: true,
      canDelete: true,
      canUseMissions: true,
      canUseGroups: true,
      editsPerMonth: -1, // unlimited
    },
  },
};
