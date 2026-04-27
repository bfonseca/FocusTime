
export const UserTier = {
  FREE: 'FREE',
  PRO: 'PRO',
  TEAM: 'TEAM',
  ENTERPRISE: 'ENTERPRISE'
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
  priceMonthly: number;
  priceAnnual: number; // Monthly equivalent
}

export const TIER_LIMITS: Record<UserType, Record<UserTier, TierConfig>> = {
  [UserType.INDIVIDUAL]: {
    [UserTier.FREE]: {
      maxIndividualTimers: 1,
      maxGroups: 0,
      maxParticipantsPerGroup: 2,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: false,
      canUseGroups: false,
      editsPerMonth: 1,
      priceMonthly: 0,
      priceAnnual: 0,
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
      priceMonthly: 12.99,
      priceAnnual: 9.99,
    },
    [UserTier.TEAM]: {
      maxIndividualTimers: 10,
      maxGroups: 10,
      maxParticipantsPerGroup: 20,
      unlimitedEdits: true,
      canDelete: true,
      canUseMissions: true,
      canUseGroups: true,
      editsPerMonth: -1,
      priceMonthly: 34.99,
      priceAnnual: 29.99,
    },
    [UserTier.ENTERPRISE]: {
      maxIndividualTimers: 100,
      maxGroups: 100,
      maxParticipantsPerGroup: 100,
      unlimitedEdits: true,
      canDelete: true,
      canUseMissions: true,
      canUseGroups: true,
      editsPerMonth: -1,
      priceMonthly: 119.99,
      priceAnnual: 99.99,
    }
  },
  [UserType.COMPANY]: {
    [UserTier.FREE]: {
      maxIndividualTimers: 1,
      maxGroups: 1,
      maxParticipantsPerGroup: 2,
      unlimitedEdits: false,
      canDelete: false,
      canUseMissions: false,
      canUseGroups: true,
      editsPerMonth: 1,
      priceMonthly: 0,
      priceAnnual: 0,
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
      priceMonthly: 12.99,
      priceAnnual: 9.99,
    },
    [UserTier.TEAM]: {
      maxIndividualTimers: 20,
      maxGroups: 20,
      maxParticipantsPerGroup: 50,
      unlimitedEdits: true,
      canDelete: true,
      canUseMissions: true,
      canUseGroups: true,
      editsPerMonth: -1,
      priceMonthly: 34.99,
      priceAnnual: 29.99,
    },
    [UserTier.ENTERPRISE]: {
      maxIndividualTimers: 0, // unlimited
      maxGroups: 0,
      maxParticipantsPerGroup: 0,
      unlimitedEdits: true,
      canDelete: true,
      canUseMissions: true,
      canUseGroups: true,
      editsPerMonth: -1,
      priceMonthly: 119.99,
      priceAnnual: 99.99,
    }
  },
};

export const getTierName = (tier: string) => {
  switch (tier?.toUpperCase()) {
    case 'FREE':
    case 'GRATUITO': return 'Gratuito';
    case 'PRO': return 'Profissional';
    case 'TEAM': return 'Equipa';
    case 'ENTERPRISE': return 'Empresarial';
    default: return tier;
  }
};

export const getTypeName = (type: UserType) => {
  switch (type) {
    case UserType.INDIVIDUAL: return 'Individual';
    case UserType.COMPANY: return 'Empresarial';
    default: return type;
  }
};
