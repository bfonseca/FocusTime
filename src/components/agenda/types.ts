export type PlanBlockType =
  | 'TASK'
  | 'MEETING'
  | 'FOCUS'
  | 'BREAK'
  | 'PERSONAL'
  | 'ROUTINE'
  | 'UNAVAILABLE';

export type PlanBlockVisibility = 'BUSY' | 'DETAILS';
export type SchedulePrivacy = 'BUSY' | 'DETAILS';

export interface WorkWindow {
  start: string;
  end: string;
}

export type WorkDay = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type WorkWeek = Record<WorkDay, WorkWindow[]>;

export interface ScheduleNotificationPrefs {
  inApp: boolean;
  email: boolean;
  reminderMinutes: number;
}

export interface ScheduleBlock {
  id: string;
  title: string;
  notes: string | null;
  type: PlanBlockType;
  startAt: string;
  endAt: string;
  allDay: boolean;
  taskId: string | null;
  projectId: string | null;
  taskName?: string | null;
  projectName?: string | null;
  clientName?: string | null;
  taskCompleted?: boolean;
  userId?: string | null;
  assigneeName?: string | null;
  createdById?: string | null;
  teamId?: string | null;
  visibility: PlanBlockVisibility;
  recurrenceRule: string | null;
  recurrenceUntil: string | null;
  seriesId: string | null;
  actualSeconds: number;
  plannedSeconds: number;
  masked?: boolean;
}

export interface ScheduleTask {
  id: string;
  name: string;
  projectId: string;
  projectName: string | null;
  clientName: string | null;
  estimatedSeconds: number | null;
  accumulatedSeconds: number;
  dueAt: string | null;
  completed: boolean;
  teamId: string | null;
  plannedSecondsInRange: number;
}

export interface ScheduleSettingsData {
  timezone: string;
  workWeek: WorkWeek;
  bufferMinutes: number;
  defaultBlockMinutes: number;
  notifications: ScheduleNotificationPrefs;
}

export interface ScheduleResponse {
  range: { from: string; to: string };
  blocks: ScheduleBlock[];
  tasks: ScheduleTask[];
  settings: ScheduleSettingsData;
  stats: {
    plannedSeconds: number;
    actualSeconds: number;
    availableSeconds: number;
    overCapacity: boolean;
  };
}

export interface TeamScheduleTeam {
  id: string;
  name: string;
  schedulePrivacy: SchedulePrivacy;
  scheduleNotifications: ScheduleNotificationPrefs;
  canManage: boolean;
  canView: boolean;
}

export interface TeamMemberSchedule {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: string;
  settings: {
    timezone: string;
    workWeek: WorkWeek;
    bufferMinutes: number;
    defaultBlockMinutes: number;
  };
  capacitySeconds: number;
  plannedSeconds: number;
  actualSeconds: number;
  overCapacity: boolean;
  blocks: ScheduleBlock[];
  tasks: ScheduleTask[];
}

export interface TeamScheduleResponse {
  team: TeamScheduleTeam;
  range: { from: string; to: string };
  members: TeamMemberSchedule[];
  tasks: ScheduleTask[];
  notifications: ScheduleNotificationPrefs;
}

export interface AdvisorProposal {
  id: string;
  taskId: string | null;
  taskName: string;
  projectName: string | null;
  memberId: string;
  memberName: string;
  startAt: string;
  endAt: string;
  durationSeconds: number;
  reason: string;
}

export interface AdvisorResponse {
  range: { from: string; to: string };
  generatedAt: string;
  proposals: AdvisorProposal[];
  warnings: string[];
}

export interface TeamOption {
  id: string;
  name: string;
  schedulePrivacy?: SchedulePrivacy;
  canManage?: boolean;
  canView?: boolean;
}
