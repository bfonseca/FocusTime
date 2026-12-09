import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes.toString().padStart(2, '0')}m`;
  }
  return `${minutes}m ${secs.toString().padStart(2, '0')}s`;
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function generateDeviceFingerprint(): string {
  if (typeof window === 'undefined') return '';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.textBaseline = 'top';
    ctx.font = '14px Arial';
    ctx.fillText('Device fingerprint', 2, 2);
  }
  const fingerprint = [
    navigator.userAgent,
    navigator.language,
    screen.width + 'x' + screen.height,
    new Date().getTimezoneOffset(),
    canvas.toDataURL(),
  ].join('|');
  return btoa(fingerprint).slice(0, 32);
}

export const TIER_LIMITS = {
  free: {
    tasks: 3,
    projects: 1,
    clients: 1,
    concurrentTimers: 1,
    reports: false,
    templates: false,
  },
  personal: {
    tasks: -1, // unlimited
    projects: -1,
    clients: -1,
    concurrentTimers: 5,
    reports: true,
    templates: true,
  },
  team: {
    tasks: -1,
    projects: -1,
    clients: -1,
    concurrentTimers: 5,
    reports: true,
    templates: true,
  },
} as const;

export type Tier = keyof typeof TIER_LIMITS;

export function getTierLimits(tier: Tier) {
  return TIER_LIMITS[tier];
}

export function canCreateTask(tier: Tier, currentCount: number): boolean {
  const limit = TIER_LIMITS[tier].tasks;
  return limit === -1 || currentCount < limit;
}

export function canCreateProject(tier: Tier, currentCount: number): boolean {
  const limit = TIER_LIMITS[tier].projects;
  return limit === -1 || currentCount < limit;
}

export function canCreateClient(tier: Tier, currentCount: number): boolean {
  const limit = TIER_LIMITS[tier].clients;
  return limit === -1 || currentCount < limit;
}

export function getMaxConcurrentTimers(tier: Tier): number {
  return TIER_LIMITS[tier].concurrentTimers;
}

export function hasReports(tier: Tier): boolean {
  return TIER_LIMITS[tier].reports;
}

export function hasTemplates(tier: Tier): boolean {
  return TIER_LIMITS[tier].templates;
}