import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Archive,
  CalendarClock,
  Check,
  Columns3,
  Lock,
  Plus,
  RotateCw,
  Search,
  Table as TableIcon,
  Trash2,
  X,
} from 'lucide-react';
import {
  ChoreItem,
  ChoreStatus,
  CompletionRecord,
  PriorityLevel,
  RecurrenceCadence,
  RoomId,
  Roommate,
} from '../types/chore';
import { ROOM_DEFINITIONS, ROOM_MAP } from '../data/seedData';
import { getNextAssigneeId, validateChoreInput } from '../utils/choreEngine';

interface ChoresViewProps {
  weekNumber: number;
  cycleStartIso: string;
  chores: ChoreItem[];
  members: Roommate[];
  completions: CompletionRecord[];
  activeMemberId: string;
  initialModalRoom?: RoomId | null;
  onClearInitialModalRoom: () => void;
  onAddChore: (payload: {
    title: string;
    description: string;
    roomId: RoomId;
    priority: PriorityLevel;
    recurrence: RecurrenceCadence;
    points: number;
    assigneeId: string;
    dueAtIso: string;
  }) => void;
  onCompleteChore: (choreId: string) => void;
  onUpdateStatus: (choreId: string, status: 'todo' | 'in_progress') => void;
  onDeleteChore: (choreId: string) => void;
  onAdvanceMonday: () => void;
}

type ViewTab = 'table' | 'board' | 'archive';

const PRIORITY_TEXT_STYLE: Record<PriorityLevel, string> = {
  high: 'text-rose-600 dark:text-rose-400 font-semibold',
  medium: 'text-amber-600 dark:text-amber-400 font-medium',
  low: 'text-zinc-500 dark:text-zinc-400',
};

const RECURRENCE_LABEL: Record<RecurrenceCadence, string> = {
  daily: 'Daily',
  weekly: 'Weekly · Monday',
  biweekly: 'Bi-weekly',
  monthly: 'Monthly',
};

function formatShortDue(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Scheduled';
  const diffMin = Math.round((dt.getTime() - Date.now()) / 60000);
  if (diffMin < 0) {
    const hrs = Math.max(1, Math.round(Math.abs(diffMin) / 60));
    return `Overdue ${hrs}h`;
  }
  if (diffMin < 60) return `In ${Math.max(1, diffMin)}m`;
  if (diffMin < 1440) return `In ${Math.round(diffMin / 60)}h`;
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatTimestamp(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const ChoresView: React.FC<ChoresViewProps> = ({
  weekNumber,
  cycleStartIso,
  chores,
  members,
  completions,
  activeMemberId,
  initialModalRoom,
  onClearInitialModalRoom,
  onAddChore,
  onCompleteChore,
  onUpdateStatus,
  onDeleteChore,
  onAdvanceMonday,
}) => {
  const [viewTab, setViewTab] = useState<ViewTab>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomFilter, setRoomFilter] = useState<RoomId | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | 'all'>('all');
  const [onlyMine, setOnlyMine] = useState(false);
  const [archiveWeekFilter, setArchiveWeekFilter] = useState<number | 'all'>('all');

  // Add Chore Modal state
  const [isModalOpen, setIsModalOpen] = useState(Boolean(initialModalRoom));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [roomId, setRoomId] = useState<RoomId>(initialModalRoom ?? 'kitchen');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [recurrence, setRecurrence] = useState<RecurrenceCadence>('weekly');
  const [points, setPoints] = useState(25);
  const [assigneeId, setAssigneeId] = useState(activeMemberId || members[0]?.id || 'ana');
  const [dueDateStr, setDueDateStr] = useState(() => {
    const dt = new Date(Date.now() + 24 * 3600 * 1000);
    return dt.toISOString().slice(0, 16);
  });
  const [formError, setFormError] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialModalRoom) {
      setRoomId(initialModalRoom);
      setIsModalOpen(true);
      onClearInitialModalRoom();
    }
  }, [initialModalRoom, onClearInitialModalRoom]);

  const memberMap = useMemo(() => {
    const map = new Map<string, Roommate>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const filteredChores = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chores.filter((c) => {
      if (roomFilter !== 'all' && c.roomId !== roomFilter) return false;
      if (priorityFilter !== 'all' && c.priority !== priorityFilter) return false;
      if (onlyMine && c.assigneeId !== activeMemberId) return false;
      if (q && !c.title.toLowerCase().includes(q) && !(c.description ?? '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [chores, searchQuery, roomFilter, priorityFilter, onlyMine, activeMemberId]);

  const completedThisWeek = chores.filter((c) => c.status === 'completed').length;
  const availableArchiveWeeks = useMemo(
    () => Array.from(new Set(completions.map((c) => c.weekNumber))).sort((a, b) => b - a),
    [completions],
  );
  const filteredCompletions = useMemo(
    () =>
      archiveWeekFilter === 'all'
        ? completions
        : completions.filter((c) => c.weekNumber === archiveWeekFilter),
    [completions, archiveWeekFilter],
  );

  const previewNextAssignee = memberMap.get(getNextAssigneeId(assigneeId, members));

  const handleSubmitChore = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateChoreInput({
      title,
      description,
      roomId,
      priority,
      recurrence,
      points: Number(points),
      assigneeId,
    });
    if (!check.valid) {
      setFormError(check.error);
      return;
    }
    const dueDt = new Date(dueDateStr);
    const dueAtIso = Number.isNaN(dueDt.getTime())
      ? new Date(Date.now() + 24 * 3600 * 1000).toISOString()
      : dueDt.toISOString();

    onAddChore({
      title: check.sanitized.title,
      description: check.sanitized.description,
      roomId,
      priority,
      recurrence,
      points: check.sanitized.points,
      assigneeId,
      dueAtIso,
    });

    setTitle('');
    setDescription('');
    setFormError(null);
    setIsModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
            Week {weekNumber} Schedule
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
            Cycle starting {cycleStartIso} · {completedThisWeek}/{chores.length} completed · Rotates every Monday
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onAdvanceMonday}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] text-zinc-800 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-white/[0.24] transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Next Monday
          </button>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setIsModalOpen(true);
            }}
            className="ms-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Chore
          </button>
        </div>
      </div>

      {/* MotionSites-Style Segmented View Rail & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/70 dark:border-white/[0.06] w-full sm:w-fit justify-between sm:justify-start">
          {[
            { id: 'table' as const, label: 'Table', mobileLabel: 'Table', icon: TableIcon },
            { id: 'board' as const, label: 'Kanban Board', mobileLabel: 'Board', icon: Columns3 },
            { id: 'archive' as const, label: 'Weekly Archive', mobileLabel: 'Archive', icon: Archive },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewTab(tab.id)}
                className={`relative flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'text-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="chores-view-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-white"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10 shrink-0" />
                <span className="relative z-10 sm:hidden">{tab.mobileLabel}</span>
                <span className="relative z-10 hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        {viewTab !== 'archive' ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none sm:w-52">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter chores..."
                aria-label="Filter chores by title"
                className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <select
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value as RoomId | 'all')}
              aria-label="Filter by room"
              className="px-3 py-1.5 text-xs rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all" className="bg-white dark:bg-zinc-950">All rooms</option>
              {ROOM_DEFINITIONS.map((r) => (
                <option key={r.id} value={r.id} className="bg-white dark:bg-zinc-950">
                  {r.name}
                </option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityLevel | 'all')}
              aria-label="Filter by priority"
              className="px-3 py-1.5 text-xs rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all" className="bg-white dark:bg-zinc-950">All priorities</option>
              <option value="high" className="bg-white dark:bg-zinc-950">High priority</option>
              <option value="medium" className="bg-white dark:bg-zinc-950">Medium priority</option>
              <option value="low" className="bg-white dark:bg-zinc-950">Low priority</option>
            </select>

            <button
              type="button"
              onClick={() => setOnlyMine((v) => !v)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors whitespace-nowrap cursor-pointer ${
                onlyMine
                  ? 'bg-zinc-950 dark:bg-white border-zinc-950 dark:border-white text-white dark:text-zinc-950'
                  : 'border-zinc-200 dark:border-white/[0.1] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              My chores
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <label htmlFor="archive-week-select" className="text-xs text-zinc-500 dark:text-zinc-400">
              Archive cycle:
            </label>
            <select
              id="archive-week-select"
              value={archiveWeekFilter}
              onChange={(e) =>
                setArchiveWeekFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="px-3 py-1.5 text-xs rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-800 dark:text-zinc-200"
            >
              <option value="all" className="bg-white dark:bg-zinc-950">All recorded weeks</option>
              {availableArchiveWeeks.map((wk) => (
                <option key={wk} value={wk} className="bg-white dark:bg-zinc-950">
                  Week {wk}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* TAB 1: TABLE VIEW */}
      {viewTab === 'table' && (
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl overflow-hidden">
          {filteredChores.length === 0 ? (
            <div className="p-10 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                No chores match the current filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRoomFilter('all');
                  setPriorityFilter('all');
                  setOnlyMine(false);
                }}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <>
              {/* Mobile Compact List (< md) */}
              <ul className="md:hidden divide-y divide-zinc-100 dark:divide-white/[0.06]">
                {filteredChores.map((chore) => {
                  const assignee = memberMap.get(chore.assigneeId);
                  const isDone = chore.status === 'completed';
                  return (
                    <li key={chore.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            disabled={isDone}
                            onClick={() => onCompleteChore(chore.id)}
                            aria-label={`Complete ${chore.title}`}
                            className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              isDone
                                ? 'bg-emerald-600 text-white cursor-default'
                                : 'border border-zinc-300 dark:border-white/[0.2] text-transparent hover:border-indigo-400 cursor-pointer'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={`text-sm font-semibold leading-snug ${
                                isDone
                                  ? 'line-through text-zinc-400 dark:text-zinc-500'
                                  : 'text-zinc-950 dark:text-zinc-100'
                              }`}
                            >
                              {chore.title}
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                              {ROOM_MAP[chore.roomId].name} ·{' '}
                              <span className={`capitalize ${PRIORITY_TEXT_STYLE[chore.priority]}`}>
                                {chore.priority}
                              </span>{' '}
                              · {isDone ? 'Completed' : formatShortDue(chore.dueAtIso)}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-semibold tabular-nums text-zinc-600 dark:text-zinc-300 shrink-0">
                          +{chore.points}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pl-8 text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                            style={{ backgroundColor: assignee?.color ?? '#6366F1' }}
                          >
                            {(assignee?.name ?? '?').slice(0, 1)}
                          </span>
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            {assignee?.name ?? 'Unassigned'}
                          </span>
                        </div>
                        {isDone ? (
                          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                            <Lock className="w-3 h-3" />
                            Locked
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateStatus(
                                chore.id,
                                chore.status === 'in_progress' ? 'todo' : 'in_progress',
                              )
                            }
                            className="px-3 py-1 rounded-full border border-zinc-200 dark:border-white/[0.12] text-zinc-700 dark:text-zinc-300 font-medium cursor-pointer"
                          >
                            {chore.status === 'in_progress' ? 'Pause' : 'Start'}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop Dense Data Table (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                    <th className="py-3.5 pl-6 pr-3">Chore</th>
                    <th className="py-3.5 px-3">Assignee</th>
                    <th className="py-3.5 px-3">Room &amp; Cadence</th>
                    <th className="py-3.5 px-3">Priority &amp; Due</th>
                    <th className="py-3.5 px-3 text-right">Pts</th>
                    <th className="py-3.5 pl-3 pr-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.06] text-sm">
                  {filteredChores.map((chore) => {
                    const assignee = memberMap.get(chore.assigneeId);
                    const nextAssignee = memberMap.get(chore.nextAssigneeId);
                    const isDone = chore.status === 'completed';
                    return (
                      <tr
                        key={chore.id}
                        className="hover:bg-zinc-50/80 dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-3.5 pl-6 pr-3 min-w-[220px]">
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              disabled={isDone}
                              onClick={() => onCompleteChore(chore.id)}
                              aria-label={`Complete ${chore.title}`}
                              className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                                isDone
                                  ? 'bg-emerald-600 text-white cursor-default'
                                  : 'border border-zinc-300 dark:border-white/[0.2] text-transparent hover:border-indigo-400 hover:text-indigo-400 cursor-pointer'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <div className="min-w-0">
                              <p
                                className={`font-semibold ${
                                  isDone
                                    ? 'line-through text-zinc-400 dark:text-zinc-500'
                                    : 'text-zinc-950 dark:text-zinc-100'
                                }`}
                              >
                                {chore.title}
                              </p>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate max-w-xs">
                                {isDone && chore.completedAtIso
                                  ? `Locked · Done ${formatTimestamp(chore.completedAtIso)}`
                                  : chore.description || `Next Mon: ${nextAssignee?.name ?? 'Auto'}`}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                              style={{ backgroundColor: assignee?.color ?? '#6366F1' }}
                            >
                              {(assignee?.name ?? '?').slice(0, 1)}
                            </span>
                            <div>
                              <p className="text-xs font-semibold text-zinc-950 dark:text-zinc-100">
                                {assignee?.name ?? 'Unassigned'}
                              </p>
                              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                                Next: {nextAssignee?.name ?? '—'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                            {ROOM_MAP[chore.roomId].name}
                          </p>
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {RECURRENCE_LABEL[chore.recurrence]}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <p className={`text-xs capitalize ${PRIORITY_TEXT_STYLE[chore.priority]}`}>
                            {chore.priority} priority
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                            {isDone ? 'Completed' : formatShortDue(chore.dueAtIso)}
                          </p>
                        </td>
                        <td className="py-3.5 px-3 text-right font-mono text-xs font-semibold tabular-nums text-zinc-700 dark:text-zinc-300">
                          +{chore.points}
                        </td>
                        <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {!isDone && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateStatus(
                                    chore.id,
                                    chore.status === 'in_progress' ? 'todo' : 'in_progress',
                                  )
                                }
                                className="px-3 py-1 text-xs font-medium rounded-full border border-zinc-200 dark:border-white/[0.12] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                              >
                                {chore.status === 'in_progress' ? 'Pause' : 'Start'}
                              </button>
                            )}
                            {isDone ? (
                              <span
                                title="Tamper-proof locked record"
                                className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium px-2"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                Locked
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onDeleteChore(chore.id)}
                                aria-label={`Delete ${chore.title}`}
                                className="p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-full transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* TAB 2: KANBAN BOARD VIEW */}
      {viewTab === 'board' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(
            [
              { status: 'todo', label: 'To Do' },
              { status: 'in_progress', label: 'In Progress' },
              { status: 'completed', label: 'Completed & Locked' },
            ] as Array<{ status: ChoreStatus; label: string }>
          ).map((col) => {
            const items = filteredChores.filter((c) => c.status === col.status);
            return (
              <div
                key={col.status}
                className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-5 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between pb-2.5 border-b border-zinc-100 dark:border-white/[0.06]">
                  <h3 className="text-sm font-bold text-zinc-950 dark:text-white">{col.label}</h3>
                  <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {items.length}
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className="text-xs text-zinc-400 dark:text-zinc-500 py-8 text-center">
                    No chores in this column
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {items.map((chore) => {
                      const assignee = memberMap.get(chore.assigneeId);
                      return (
                        <div
                          key={chore.id}
                          className="rounded-2xl border border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50 dark:bg-white/[0.025] p-4 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 leading-snug">
                              {chore.title}
                            </p>
                            <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400 shrink-0">
                              +{chore.points}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {ROOM_MAP[chore.roomId].name} ·{' '}
                            <span className={PRIORITY_TEXT_STYLE[chore.priority]}>
                              {chore.priority}
                            </span>{' '}
                            · {RECURRENCE_LABEL[chore.recurrence]}
                          </p>
                          <div className="flex items-center justify-between pt-1">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center"
                                style={{ backgroundColor: assignee?.color ?? '#6366F1' }}
                              >
                                {(assignee?.name ?? '?').slice(0, 1)}
                              </span>
                              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                {assignee?.name}
                              </span>
                            </div>

                            {chore.status === 'todo' && (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onUpdateStatus(chore.id, 'in_progress')}
                                  className="px-2.5 py-1 text-[11px] font-medium rounded-full bg-white dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.12] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.12] cursor-pointer"
                                >
                                  Start
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onCompleteChore(chore.id)}
                                  className="ms-btn-primary px-2.5 py-1 text-[11px] font-semibold rounded-full cursor-pointer"
                                >
                                  Done
                                </button>
                              </div>
                            )}

                            {chore.status === 'in_progress' && (
                              <button
                                type="button"
                                onClick={() => onCompleteChore(chore.id)}
                                className="px-3 py-1 text-[11px] font-semibold rounded-full bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                Mark Done
                              </button>
                            )}

                            {chore.status === 'completed' && (
                              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                Locked
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: READ-ONLY WEEKLY ARCHIVE */}
      {viewTab === 'archive' && (
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl overflow-hidden">
          <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.08] flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                Tamper-Proof Completion Archive
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Append-only log of finished chores across closed and active Monday cycles.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              {filteredCompletions.length} records
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 pl-6 pr-3">Cycle</th>
                  <th className="py-3 px-3">Chore</th>
                  <th className="py-3 px-3">Room</th>
                  <th className="py-3 px-3">Completed By</th>
                  <th className="py-3 px-3">Timestamp</th>
                  <th className="py-3 pl-3 pr-6 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.06] text-xs">
                {filteredCompletions.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-3 pl-6 pr-3 font-mono font-medium text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      Week {rec.weekNumber}
                    </td>
                    <td className="py-3 px-3 font-semibold text-zinc-950 dark:text-zinc-100">
                      {rec.choreTitle}
                    </td>
                    <td className="py-3 px-3 text-zinc-600 dark:text-zinc-300 whitespace-nowrap">
                      {ROOM_MAP[rec.roomId]?.name ?? rec.roomId}
                    </td>
                    <td className="py-3 px-3 font-medium text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                      {rec.memberName}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                      {formatTimestamp(rec.completedAtIso)} · {rec.onTime ? 'On time' : 'Late'}
                    </td>
                    <td className="py-3 pl-3 pr-6 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      +{rec.pointsAwarded}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ADD RECURRING CHORE MODAL */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-chore-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#111116] border border-zinc-200 dark:border-white/[0.12] p-6 space-y-5 max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                <h3 id="add-chore-heading" className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
                  Schedule Recurring Chore
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitChore} className="space-y-4">
              {formError && (
                <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-2xl px-3.5 py-2.5">
                  {formError}
                </p>
              )}

              <div>
                <label htmlFor="chore-title" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Chore title
                </label>
                <input
                  id="chore-title"
                  type="text"
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Wipe kitchen counters & stovetop"
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="chore-notes" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Notes (optional)
                </label>
                <textarea
                  id="chore-notes"
                  rows={2}
                  maxLength={400}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Supplies location or checklist steps..."
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="chore-room" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Room (3D linked)
                  </label>
                  <select
                    id="chore-room"
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value as RoomId)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-950 dark:text-zinc-100"
                  >
                    {ROOM_DEFINITIONS.map((r) => (
                      <option key={r.id} value={r.id} className="bg-white dark:bg-zinc-950">
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="chore-recurrence" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Recurrence schedule
                  </label>
                  <select
                    id="chore-recurrence"
                    value={recurrence}
                    onChange={(e) => setRecurrence(e.target.value as RecurrenceCadence)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-950 dark:text-zinc-100"
                  >
                    <option value="daily" className="bg-white dark:bg-zinc-950">Daily</option>
                    <option value="weekly" className="bg-white dark:bg-zinc-950">Weekly (Monday rotation)</option>
                    <option value="biweekly" className="bg-white dark:bg-zinc-950">Bi-weekly</option>
                    <option value="monthly" className="bg-white dark:bg-zinc-950">Monthly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="chore-priority" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Alert priority
                  </label>
                  <select
                    id="chore-priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-950 dark:text-zinc-100"
                  >
                    <option value="high" className="bg-white dark:bg-zinc-950">High</option>
                    <option value="medium" className="bg-white dark:bg-zinc-950">Medium</option>
                    <option value="low" className="bg-white dark:bg-zinc-950">Low</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="chore-points" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Leaderboard pts
                  </label>
                  <input
                    id="chore-points"
                    type="number"
                    min={5}
                    max={500}
                    step={5}
                    value={points}
                    onChange={(e) => setPoints(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-950 dark:text-zinc-100"
                  />
                </div>

                <div>
                  <label htmlFor="chore-assignee" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                    Starting assignee
                  </label>
                  <select
                    id="chore-assignee"
                    value={assigneeId}
                    onChange={(e) => setAssigneeId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-950 dark:text-zinc-100"
                  >
                    {members.map((m) => (
                      <option key={m.id} value={m.id} className="bg-white dark:bg-zinc-950">
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="chore-due" className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  First deadline
                </label>
                <input
                  id="chore-due"
                  type="datetime-local"
                  value={dueDateStr}
                  onChange={(e) => setDueDateStr(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-xl border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-950 dark:text-zinc-100"
                />
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">
                  Next Monday rotation handoff: <strong className="text-zinc-800 dark:text-zinc-200">{previewNextAssignee?.name ?? 'Auto'}</strong>
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.08] rounded-full transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="ms-btn-primary px-5 py-2 text-xs font-semibold rounded-full transition-all cursor-pointer"
                >
                  Save Chore
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
