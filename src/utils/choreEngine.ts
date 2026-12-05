import {
  AlertSettings,
  BLUEPRINT_LIMITS,
  ChoreItem,
  CompletionRecord,
  PriorityLevel,
  RecurrenceCadence,
  RoomId,
  Roommate,
  WeeklyHistoryBucket,
} from '../types/chore';

/**
 * Returns active roommates ordered by their Monday rotationOrder slot.
 */
export function getOrderedActiveMembers(members: Roommate[]): Roommate[] {
  return [...members]
    .filter((m) => m.active)
    .sort((a, b) => a.rotationOrder - b.rotationOrder);
}

/**
 * Resolves the next active roommate in the circular Monday rotation.
 */
export function getNextAssigneeId(currentAssigneeId: string, members: Roommate[]): string {
  const ordered = getOrderedActiveMembers(members);
  if (ordered.length === 0) return currentAssigneeId;
  const idx = ordered.findIndex((m) => m.id === currentAssigneeId);
  if (idx === -1) return ordered[0].id;
  return ordered[(idx + 1) % ordered.length].id;
}

/**
 * Computes the next due date ISO string based on recurrence cadence.
 */
export function computeNextDueIso(fromIso: string, recurrence: RecurrenceCadence): string {
  const base = new Date(fromIso);
  const validBase = Number.isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(validBase.getTime());
  switch (recurrence) {
    case 'daily':
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    case 'weekly':
      next.setUTCDate(next.getUTCDate() + 7);
      break;
    case 'biweekly':
      next.setUTCDate(next.getUTCDate() + 14);
      break;
    case 'monthly':
      next.setUTCMonth(next.getUTCMonth() + 1);
      break;
  }
  return next.toISOString();
}

/**
 * Advances all recurring chores to the next Monday rotation cycle.
 * Each chore hands off to its nextAssigneeId, unlocks, resets to 'todo', and advances its deadline.
 */
export function advanceMondayRotation(
  chores: ChoreItem[],
  members: Roommate[],
  currentWeekNumber: number,
  cycleStartIso: string,
): {
  nextWeekNumber: number;
  nextCycleStartIso: string;
  rotatedChores: ChoreItem[];
} {
  const ordered = getOrderedActiveMembers(members);
  const rotatedChores = chores.map((chore) => {
    const newAssignee = ordered.some((m) => m.id === chore.nextAssigneeId)
      ? chore.nextAssigneeId
      : getNextAssigneeId(chore.assigneeId, members);
    const followingAssignee = getNextAssigneeId(newAssignee, members);
    return {
      ...chore,
      assigneeId: newAssignee,
      nextAssigneeId: followingAssignee,
      status: 'todo' as const,
      locked: false,
      completedAtIso: undefined,
      completedBy: undefined,
      dueAtIso: computeNextDueIso(chore.dueAtIso, chore.recurrence),
    };
  });

  const cycleDate = new Date(cycleStartIso);
  const nextCycleDate = Number.isNaN(cycleDate.getTime()) ? new Date() : new Date(cycleDate.getTime());
  nextCycleDate.setUTCDate(nextCycleDate.getUTCDate() + 7);

  return {
    nextWeekNumber: currentWeekNumber + 1,
    nextCycleStartIso: nextCycleDate.toISOString().slice(0, 10),
    rotatedChores,
  };
}

/**
 * Simulates an 8-week Monday rotation timeline for the interactive fairness scrubber.
 */
export function simulateRotationTimeline(
  baseChores: Array<{ id: string; title: string; roomId: RoomId }>,
  members: Roommate[],
  weekIndex: number, // 1..8
): {
  assignments: Array<{ choreId: string; title: string; roomId: RoomId; member: Roommate }>;
  cumulativeShare: Array<{ member: Roommate; count: number }>;
  isEvenlySplit: boolean;
} {
  const ordered = getOrderedActiveMembers(members);
  const safeWeek = Math.max(1, Math.min(8, Math.floor(weekIndex)));
  if (ordered.length === 0) {
    return { assignments: [], cumulativeShare: [], isEvenlySplit: true };
  }

  const counts = new Map<string, number>();
  ordered.forEach((m) => counts.set(m.id, 0));

  for (let w = 1; w <= safeWeek; w++) {
    baseChores.forEach((_, idx) => {
      const assignee = ordered[(idx + (w - 1)) % ordered.length];
      counts.set(assignee.id, (counts.get(assignee.id) ?? 0) + 1);
    });
  }

  const assignments = baseChores.map((chore, idx) => {
    const member = ordered[(idx + (safeWeek - 1)) % ordered.length];
    return {
      choreId: chore.id,
      title: chore.title,
      roomId: chore.roomId,
      member,
    };
  });

  const cumulativeShare = ordered.map((member) => ({
    member,
    count: counts.get(member.id) ?? 0,
  }));

  const vals = cumulativeShare.map((s) => s.count);
  const isEvenlySplit = Math.max(...vals) - Math.min(...vals) <= 1;

  return { assignments, cumulativeShare, isEvenlySplit };
}

/**
 * Calculates a ranked roommate leaderboard with on-time rates and completion share percentages.
 */
export interface LeaderboardEntry {
  rank: number;
  member: Roommate;
  onTimeRate: number;
  sharePercent: number;
}

export function buildLeaderboard(members: Roommate[]): LeaderboardEntry[] {
  const totalCompleted = members.reduce((sum, m) => sum + m.completedCount, 0);
  const sorted = [...members].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
    return b.streak - a.streak;
  });

  return sorted.map((member, index) => ({
    rank: index + 1,
    member,
    onTimeRate:
      member.completedCount > 0
        ? Math.round((member.onTimeCount / member.completedCount) * 100)
        : 100,
    sharePercent:
      totalCompleted > 0 ? Math.round((member.completedCount / totalCompleted) * 100) : 0,
  }));
}

/**
 * Calculates a 0-100 Household Fairness Index based on standard deviation of member completions.
 * 100 means perfectly even distribution across all active roommates.
 */
export function calculateFairnessScore(members: Roommate[]): number {
  const active = members.filter((m) => m.active);
  if (active.length <= 1) return 100;
  const counts = active.map((m) => m.completedCount);
  const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
  if (mean === 0) return 100;
  const variance = counts.reduce((sum, val) => sum + (val - mean) ** 2, 0) / counts.length;
  const cv = Math.sqrt(variance) / mean; // coefficient of variation
  return Math.max(0, Math.min(100, Math.round((1 - Math.min(cv, 1)) * 100)));
}

/**
 * Computes completion percentage and stats per room for the 3D apartment visualizer and analytics.
 */
export interface RoomProgressSummary {
  roomId: RoomId;
  total: number;
  completed: number;
  overdue: number;
  percent: number;
}

export function summarizeRoomProgress(
  chores: ChoreItem[],
  nowMs: number = Date.now(),
): Record<RoomId, RoomProgressSummary> {
  const roomIds: RoomId[] = ['kitchen', 'living', 'bathroom', 'dining', 'laundry'];
  const result = {} as Record<RoomId, RoomProgressSummary>;

  for (const roomId of roomIds) {
    const roomChores = chores.filter((c) => c.roomId === roomId);
    const total = roomChores.length;
    const completed = roomChores.filter((c) => c.status === 'completed').length;
    const overdue = roomChores.filter(
      (c) => c.status !== 'completed' && new Date(c.dueAtIso).getTime() < nowMs,
    ).length;
    const percent = total === 0 ? 100 : Math.round((completed / total) * 100);
    result[roomId] = { roomId, total, completed, overdue, percent };
  }

  return result;
}

/**
 * Evaluates which incomplete chores should trigger deadline alerts given user-customized priority rules.
 */
export interface DueAlertCandidate {
  chore: ChoreItem;
  minutesRemaining: number;
  isOverdue: boolean;
  urgencyLabel: string;
}

export function evaluateDeadlineAlerts(
  chores: ChoreItem[],
  settings: AlertSettings,
  nowMs: number = Date.now(),
): DueAlertCandidate[] {
  const alerts: DueAlertCandidate[] = [];

  for (const chore of chores) {
    if (chore.status === 'completed') continue;
    const rule = settings.rules[chore.priority];
    if (!rule || !rule.enabled || rule.channel === 'muted') continue;

    const dueMs = new Date(chore.dueAtIso).getTime();
    if (Number.isNaN(dueMs)) continue;

    const minutesRemaining = Math.round((dueMs - nowMs) / 60000);
    if (minutesRemaining <= rule.leadMinutes) {
      const isOverdue = minutesRemaining < 0;
      const absMin = Math.abs(minutesRemaining);
      let urgencyLabel: string;
      if (isOverdue) {
        urgencyLabel =
          absMin >= 60 ? `Overdue by ${Math.round(absMin / 60)}h` : `Overdue by ${absMin}m`;
      } else if (minutesRemaining < 60) {
        urgencyLabel = `Due in ${Math.max(1, minutesRemaining)}m`;
      } else {
        urgencyLabel = `Due in ${Math.round(minutesRemaining / 60)}h`;
      }

      alerts.push({ chore, minutesRemaining, isOverdue, urgencyLabel });
    }
  }

  const priorityRank: Record<PriorityLevel, number> = { high: 0, medium: 1, low: 2 };
  return alerts.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (priorityRank[a.chore.priority] !== priorityRank[b.chore.priority]) {
      return priorityRank[a.chore.priority] - priorityRank[b.chore.priority];
    }
    return a.minutesRemaining - b.minutesRemaining;
  });
}

/**
 * Aggregates day-of-week completion counts (Mon..Sun) from completion logs.
 */
export function buildDayOfWeekRhythm(
  completions: CompletionRecord[],
): Array<{ day: string; completed: number; onTime: number }> {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const buckets = days.map((day) => ({ day, completed: 0, onTime: 0 }));

  for (const record of completions) {
    const dt = new Date(record.completedAtIso);
    if (Number.isNaN(dt.getTime())) continue;
    // JS getUTCDay(): 0=Sun, 1=Mon...6=Sat -> map to 0=Mon..6=Sun
    const idx = (dt.getUTCDay() + 6) % 7;
    buckets[idx].completed += 1;
    if (record.onTime) buckets[idx].onTime += 1;
  }

  return buckets;
}

/**
 * Merges live current week stats with historical weekly buckets for analytics trend charts.
 */
export function buildWeeklyTrendData(
  history: WeeklyHistoryBucket[],
  currentWeekNumber: number,
  currentChores: ChoreItem[],
): WeeklyHistoryBucket[] {
  const assigned = currentChores.length;
  const completed = currentChores.filter((c) => c.status === 'completed').length;
  const onTime = currentChores.filter(
    (c) =>
      c.status === 'completed' &&
      c.completedAtIso &&
      new Date(c.completedAtIso).getTime() <= new Date(c.dueAtIso).getTime(),
  ).length;

  const filteredHistory = history.filter((h) => h.weekNumber !== currentWeekNumber);
  return [
    ...filteredHistory,
    {
      weekNumber: currentWeekNumber,
      label: `Wk ${currentWeekNumber}`,
      dateRange: 'This week',
      assigned,
      completed,
      onTime,
    },
  ].sort((a, b) => a.weekNumber - b.weekNumber);
}

/**
 * Sanitizes and validates chore creation payloads to enforce firebase-blueprint.json limits.
 */
export function validateChoreInput(input: {
  title: string;
  description?: string;
  roomId: RoomId;
  priority: PriorityLevel;
  recurrence: RecurrenceCadence;
  points: number;
  assigneeId: string;
}): { valid: true; sanitized: { title: string; description: string; points: number } } | { valid: false; error: string } {
  const title = input.title.trim();
  const description = (input.description ?? '').trim();

  if (!title) {
    return { valid: false, error: 'Chore title is required.' };
  }
  if (title.length > BLUEPRINT_LIMITS.CHORE_TITLE_MAX) {
    return {
      valid: false,
      error: `Title must be ${BLUEPRINT_LIMITS.CHORE_TITLE_MAX} characters or fewer.`,
    };
  }
  if (description.length > BLUEPRINT_LIMITS.CHORE_DESC_MAX) {
    return {
      valid: false,
      error: `Notes must be ${BLUEPRINT_LIMITS.CHORE_DESC_MAX} characters or fewer.`,
    };
  }
  if (!Number.isInteger(input.points) || input.points < BLUEPRINT_LIMITS.POINTS_MIN || input.points > BLUEPRINT_LIMITS.POINTS_MAX) {
    return {
      valid: false,
      error: `Points must be a whole number between ${BLUEPRINT_LIMITS.POINTS_MIN} and ${BLUEPRINT_LIMITS.POINTS_MAX}.`,
    };
  }
  if (!input.assigneeId || !BLUEPRINT_LIMITS.ID_PATTERN.test(input.assigneeId)) {
    return { valid: false, error: 'Please select a valid roommate.' };
  }

  return {
    valid: true,
    sanitized: {
      title,
      description,
      points: input.points,
    },
  };
}
