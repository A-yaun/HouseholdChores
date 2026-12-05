import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceMondayRotation,
  buildDayOfWeekRhythm,
  buildLeaderboard,
  calculateFairnessScore,
  evaluateDeadlineAlerts,
  getNextAssigneeId,
  simulateRotationTimeline,
  summarizeRoomProgress,
  validateChoreInput,
} from './choreEngine';
import { AlertSettings, ChoreItem, CompletionRecord, Roommate } from '../types/chore';

const sampleMembers: Roommate[] = [
  { id: 'ana', name: 'Ana', role: 'admin', color: '#2563EB', rotationOrder: 0, points: 320, streak: 6, completedCount: 12, onTimeCount: 11, active: true },
  { id: 'marco', name: 'Marco', role: 'member', color: '#D97706', rotationOrder: 1, points: 290, streak: 4, completedCount: 11, onTimeCount: 10, active: true },
  { id: 'jules', name: 'Jules', role: 'member', color: '#475569', rotationOrder: 2, points: 265, streak: 3, completedCount: 10, onTimeCount: 9, active: true },
  { id: 'kira', name: 'Kira', role: 'member', color: '#DC2626', rotationOrder: 3, points: 345, streak: 8, completedCount: 13, onTimeCount: 13, active: true },
];

const sampleChores: ChoreItem[] = [
  {
    id: 'c1',
    title: 'Take out trash',
    roomId: 'kitchen',
    priority: 'high',
    recurrence: 'weekly',
    points: 25,
    assigneeId: 'ana',
    nextAssigneeId: 'marco',
    status: 'completed',
    dueAtIso: '2026-12-06T18:00:00.000Z',
    completedAtIso: '2026-12-05T10:00:00.000Z',
    completedBy: 'ana',
    locked: true,
  },
  {
    id: 'c2',
    title: 'Vacuum living room',
    roomId: 'living',
    priority: 'medium',
    recurrence: 'weekly',
    points: 30,
    assigneeId: 'jules',
    nextAssigneeId: 'kira',
    status: 'todo',
    dueAtIso: '2026-12-05T12:00:00.000Z',
    locked: false,
  },
];

test('getNextAssigneeId wraps cleanly around active roommates', () => {
  assert.equal(getNextAssigneeId('ana', sampleMembers), 'marco');
  assert.equal(getNextAssigneeId('kira', sampleMembers), 'ana');
});

test('advanceMondayRotation rotates assignees, unlocks tasks, and increments week', () => {
  const result = advanceMondayRotation(sampleChores, sampleMembers, 1, '2026-11-30');
  assert.equal(result.nextWeekNumber, 2);
  assert.equal(result.nextCycleStartIso, '2026-12-07');
  assert.equal(result.rotatedChores[0].assigneeId, 'marco');
  assert.equal(result.rotatedChores[0].nextAssigneeId, 'jules');
  assert.equal(result.rotatedChores[0].status, 'todo');
  assert.equal(result.rotatedChores[0].locked, false);
  assert.equal(result.rotatedChores[1].assigneeId, 'kira');
  assert.equal(result.rotatedChores[1].nextAssigneeId, 'ana');
});

test('simulateRotationTimeline distributes 4 chores evenly across 4 roommates over 8 weeks', () => {
  const base = [
    { id: '1', title: 'Trash', roomId: 'kitchen' as const },
    { id: '2', title: 'Dishes', roomId: 'kitchen' as const },
    { id: '3', title: 'Vacuum', roomId: 'living' as const },
    { id: '4', title: 'Bathroom', roomId: 'bathroom' as const },
  ];
  const wk8 = simulateRotationTimeline(base, sampleMembers, 8);
  assert.equal(wk8.isEvenlySplit, true);
  for (const share of wk8.cumulativeShare) {
    assert.equal(share.count, 8);
  }
});

test('buildLeaderboard ranks by points descending and computes on-time rate', () => {
  const board = buildLeaderboard(sampleMembers);
  assert.equal(board[0].member.id, 'kira');
  assert.equal(board[0].rank, 1);
  assert.equal(board[0].onTimeRate, 100);
  assert.equal(board[1].member.id, 'ana');
  assert.equal(board[3].member.id, 'jules');
});

test('calculateFairnessScore returns 100 for perfectly balanced counts and lower for skewed counts', () => {
  const evenMembers = sampleMembers.map((m) => ({ ...m, completedCount: 10 }));
  assert.equal(calculateFairnessScore(evenMembers), 100);

  const skewedMembers = sampleMembers.map((m, i) => ({ ...m, completedCount: i === 0 ? 30 : 1 }));
  assert.ok(calculateFairnessScore(skewedMembers) < 50);
});

test('summarizeRoomProgress computes per-room completion percent and overdue count', () => {
  const now = new Date('2026-12-05T15:00:00.000Z').getTime();
  const summary = summarizeRoomProgress(sampleChores, now);
  assert.equal(summary.kitchen.percent, 100);
  assert.equal(summary.kitchen.overdue, 0);
  assert.equal(summary.living.percent, 0);
  assert.equal(summary.living.overdue, 1);
});

test('evaluateDeadlineAlerts respects custom priority thresholds and channel muting', () => {
  const settings: AlertSettings = {
    browserPushEnabled: true,
    quietHoursEnabled: false,
    rules: {
      high: { priority: 'high', enabled: true, leadMinutes: 1440, channel: 'push_and_app' },
      medium: { priority: 'medium', enabled: true, leadMinutes: 360, channel: 'app_only' },
      low: { priority: 'low', enabled: false, leadMinutes: 60, channel: 'muted' },
    },
  };
  const now = new Date('2026-12-05T10:00:00.000Z').getTime();
  const alerts = evaluateDeadlineAlerts(sampleChores, settings, now);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].chore.id, 'c2');
  assert.equal(alerts[0].isOverdue, false);
  assert.equal(alerts[0].urgencyLabel, 'Due in 2h');
});

test('buildDayOfWeekRhythm buckets completion timestamps onto Mon..Sun correctly', () => {
  const logs: CompletionRecord[] = [
    { id: '1', choreId: 'c1', choreTitle: 'Trash', roomId: 'kitchen', memberId: 'ana', memberName: 'Ana', weekNumber: 1, pointsAwarded: 25, onTime: true, completedAtIso: '2026-11-30T10:00:00.000Z' }, // Monday
    { id: '2', choreId: 'c2', choreTitle: 'Dishes', roomId: 'kitchen', memberId: 'marco', memberName: 'Marco', weekNumber: 1, pointsAwarded: 20, onTime: false, completedAtIso: '2026-12-06T10:00:00.000Z' }, // Sunday
  ];
  const rhythm = buildDayOfWeekRhythm(logs);
  assert.equal(rhythm[0].day, 'Mon');
  assert.equal(rhythm[0].completed, 1);
  assert.equal(rhythm[0].onTime, 1);
  assert.equal(rhythm[6].day, 'Sun');
  assert.equal(rhythm[6].completed, 1);
  assert.equal(rhythm[6].onTime, 0);
});

test('validateChoreInput enforces blueprint title and points boundaries', () => {
  const emptyRes = validateChoreInput({
    title: '   ',
    roomId: 'kitchen',
    priority: 'high',
    recurrence: 'weekly',
    points: 20,
    assigneeId: 'ana',
  });
  assert.equal(emptyRes.valid, false);

  const okRes = validateChoreInput({
    title: 'Wipe kitchen counters',
    description: 'Use mild spray',
    roomId: 'kitchen',
    priority: 'high',
    recurrence: 'daily',
    points: 30,
    assigneeId: 'ana',
  });
  assert.equal(okRes.valid, true);
});
