export type RoomId = 'kitchen' | 'living' | 'bathroom' | 'dining' | 'laundry';
export type PriorityLevel = 'high' | 'medium' | 'low';
export type RecurrenceCadence = 'daily' | 'weekly' | 'biweekly' | 'monthly';
export type ChoreStatus = 'todo' | 'in_progress' | 'completed';
export type MemberRole = 'admin' | 'member';
export type AlertChannel = 'push_and_app' | 'app_only' | 'muted';

/**
 * Synchronized verbatim with firebase-blueprint.json maxLength & pattern constraints.
 */
export const BLUEPRINT_LIMITS = {
  HOUSEHOLD_NAME_MAX: 80,
  MEMBER_NAME_MAX: 50,
  CHORE_TITLE_MAX: 100,
  CHORE_DESC_MAX: 400,
  ACTIVITY_MAX: 80,
  ID_MAX: 128,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  HEX_COLOR_PATTERN: /^#[0-9a-fA-F]{6}$/,
  POINTS_MIN: 5,
  POINTS_MAX: 500,
} as const;

export interface RoomDefinition {
  id: RoomId;
  name: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  floorBounds: { x: number; z: number; w: number; d: number };
}

export interface HouseholdInfo {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  weekNumber: number;
  cycleStartIso: string;
}

export interface Roommate {
  id: string;
  name: string;
  uid?: string;
  role: MemberRole;
  color: string;
  rotationOrder: number;
  points: number;
  streak: number;
  completedCount: number;
  onTimeCount: number;
  active: boolean;
}

export interface ChoreItem {
  id: string;
  title: string;
  description?: string;
  roomId: RoomId;
  priority: PriorityLevel;
  recurrence: RecurrenceCadence;
  points: number;
  assigneeId: string;
  nextAssigneeId: string;
  status: ChoreStatus;
  dueAtIso: string;
  completedAtIso?: string;
  completedBy?: string;
  locked: boolean;
}

export interface CompletionRecord {
  id: string;
  choreId: string;
  choreTitle: string;
  roomId: RoomId;
  memberId: string;
  memberName: string;
  weekNumber: number;
  pointsAwarded: number;
  onTime: boolean;
  completedAtIso: string;
}

export interface RoomOccupancyState {
  roomId: RoomId;
  occupied: boolean;
  occupantId: string;
  occupantName: string;
  occupantColor: string;
  activity: string;
  updatedAtIso: string;
}

export interface PriorityAlertRule {
  priority: PriorityLevel;
  enabled: boolean;
  leadMinutes: number;
  channel: AlertChannel;
}

export interface AlertSettings {
  browserPushEnabled: boolean;
  quietHoursEnabled: boolean;
  rules: Record<PriorityLevel, PriorityAlertRule>;
}

export interface LiveNotification {
  id: string;
  title: string;
  body: string;
  priority: PriorityLevel;
  choreId?: string;
  roomId?: RoomId;
  createdAtIso: string;
  read: boolean;
}

export interface WeeklyHistoryBucket {
  weekNumber: number;
  label: string;
  dateRange: string;
  assigned: number;
  completed: number;
  onTime: number;
}
