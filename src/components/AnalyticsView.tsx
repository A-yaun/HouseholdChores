import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ChoreItem,
  CompletionRecord,
  Roommate,
  WeeklyHistoryBucket,
} from '../types/chore';
import { ROOM_DEFINITIONS } from '../data/seedData';
import {
  buildDayOfWeekRhythm,
  buildLeaderboard,
  buildWeeklyTrendData,
  calculateFairnessScore,
  summarizeRoomProgress,
} from '../utils/choreEngine';

interface AnalyticsViewProps {
  weekNumber: number;
  chores: ChoreItem[];
  members: Roommate[];
  completions: CompletionRecord[];
  weeklyHistory: WeeklyHistoryBucket[];
  isDark: boolean;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  weekNumber,
  chores,
  members,
  completions,
  weeklyHistory,
  isDark,
}) => {
  const trendData = useMemo(
    () => buildWeeklyTrendData(weeklyHistory, weekNumber, chores),
    [weeklyHistory, weekNumber, chores],
  );
  const dayRhythm = useMemo(() => buildDayOfWeekRhythm(completions), [completions]);
  const leaderboard = useMemo(() => buildLeaderboard(members), [members]);
  const fairnessScore = useMemo(() => calculateFairnessScore(members), [members]);
  const roomSummary = useMemo(() => summarizeRoomProgress(chores), [chores]);

  const totalAssigned = chores.length;
  const totalCompleted = chores.filter((c) => c.status === 'completed').length;
  const completionPct =
    totalAssigned > 0 ? Math.round((totalCompleted / totalAssigned) * 100) : 100;

  const totalHistoricalCompleted = members.reduce((s, m) => s + m.completedCount, 0);
  const totalHistoricalOnTime = members.reduce((s, m) => s + m.onTimeCount, 0);
  const overallOnTimePct =
    totalHistoricalCompleted > 0
      ? Math.round((totalHistoricalOnTime / totalHistoricalCompleted) * 100)
      : 100;

  const equalTargetShare =
    members.length > 0 ? Math.round(100 / members.length) : 25;

  const memberShareData = leaderboard.map((entry) => ({
    name: entry.member.name,
    share: entry.sharePercent,
    completed: entry.member.completedCount,
    color: entry.member.color,
  }));

  const gridStroke = isDark ? 'rgba(255,255,255,0.07)' : '#E4E4E7';
  const axisTick = isDark ? '#A1A1AA' : '#71717A';
  const tooltipStyle = {
    backgroundColor: isDark ? '#111116' : '#FFFFFF',
    borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#E4E4E7',
    borderRadius: '14px',
    color: isDark ? '#FAFAFA' : '#09090B',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
          Productivity &amp; Fairness Analytics
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Track completion momentum across weekly cycles, day-of-week rhythm, roommate equity, and room health.
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-5 sm:p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Week {weekNumber} Completion
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-zinc-950 dark:text-white mt-1.5">
            {completionPct}%
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-1">
            {totalCompleted} of {totalAssigned} chores done
          </p>
        </div>

        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-5 sm:p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            On-Time Reliability
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1.5">
            {overallOnTimePct}%
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-1">
            {totalHistoricalOnTime} of {totalHistoricalCompleted} logged on time
          </p>
        </div>

        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-5 sm:p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Fairness Equity Score
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1.5">
            {fairnessScore}/100
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            {fairnessScore >= 85 ? 'Balanced workload' : 'Rotation rebalancing'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-5 sm:p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Verified Completions
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-zinc-950 dark:text-white mt-1.5">
            {completions.length}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Tamper-proof timestamps
          </p>
        </div>
      </div>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Productivity Trend */}
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                Weekly Completion Trend
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Assigned vs completed vs on-time tasks across Monday cycles
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="hcBlueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="hcGreenGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="assigned"
                  name="Assigned"
                  stroke="#71717A"
                  strokeWidth={1.75}
                  fill="none"
                  strokeDasharray="4 4"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#6366F1"
                  strokeWidth={2.25}
                  fill="url(#hcBlueGrad)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="onTime"
                  name="On Time"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#hcGreenGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Day of Week Completion Rhythm */}
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
              Day-of-Week Rhythm
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              When roommates complete chores during the Mon–Sun cycle
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayRhythm} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="day" tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: axisTick, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="completed" name="Completed" fill="#6366F1" radius={[6, 6, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                <Bar dataKey="onTime" name="On Time" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={32} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Fairness Share & Room Cleanliness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Member Completion Share vs Equal Split */}
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
                Member Completion Share
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Equal target split is {equalTargetShare}% per active roommate
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={memberShareData}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 50]}
                  unit="%"
                  tick={{ fill: axisTick, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={68}
                  tick={{ fill: axisTick, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} formatter={(val) => [`${val ?? 0}%`, 'Share']} />
                <ReferenceLine
                  x={equalTargetShare}
                  stroke="#71717A"
                  strokeDasharray="4 4"
                  label={{ value: 'Equal', fill: axisTick, fontSize: 10, position: 'top' }}
                />
                <Bar dataKey="share" radius={[0, 6, 6, 0]} maxBarSize={24} isAnimationActive={false}>
                  {memberShareData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Room Cleanliness Breakdown */}
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
              Room Completion Health
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Live cleanliness progress mirrored in the 3D apartment rings
            </p>
          </div>
          <ul className="space-y-3.5 pt-1">
            {ROOM_DEFINITIONS.map((room) => {
              const stat = roomSummary[room.id];
              const barColor =
                stat.overdue > 0
                  ? 'bg-rose-500'
                  : stat.percent >= 100
                    ? 'bg-emerald-500'
                    : stat.percent >= 50
                      ? 'bg-indigo-500'
                      : 'bg-amber-500';
              return (
                <li key={room.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      {room.name}
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {stat.completed}/{stat.total} done · {stat.percent}%
                      {stat.overdue > 0 ? ` · ${stat.overdue} overdue` : ''}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-white/[0.07] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${stat.percent}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
};
