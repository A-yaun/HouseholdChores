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

  const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
  const axisTick = isDark ? '#94A3B8' : '#64748B';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    borderColor: isDark ? '#334155' : '#E2E8F0',
    borderRadius: '10px',
    color: isDark ? '#F8FAFC' : '#0F172A',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Productivity &amp; Fairness Analytics
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Track completion momentum across weekly cycles, day-of-week rhythm, roommate equity, and room health.
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Week {weekNumber} Completion
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
            {completionPct}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-1">
            {totalCompleted} of {totalAssigned} chores done
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            On-Time Reliability
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1.5">
            {overallOnTimePct}%
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-1">
            {totalHistoricalOnTime} of {totalHistoricalCompleted} logged on time
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Fairness Equity Score
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1.5">
            {fairnessScore}/100
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {fairnessScore >= 85 ? 'Balanced workload' : 'Rotation rebalancing'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Verified Completions
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
            {completions.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tamper-proof timestamps
          </p>
        </div>
      </div>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Productivity Trend */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Weekly Completion Trend
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Assigned vs completed vs on-time tasks across Monday cycles
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="hcBlueGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="hcGreenGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A34A" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#16A34A" stopOpacity={0.02} />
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
                  stroke="#94A3B8"
                  strokeWidth={1.75}
                  fill="none"
                  strokeDasharray="4 4"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#2563EB"
                  strokeWidth={2.25}
                  fill="url(#hcBlueGrad)"
                  isAnimationActive={false}
                />
                <Area
                  type="monotone"
                  dataKey="onTime"
                  name="On Time"
                  stroke="#16A34A"
                  strokeWidth={2}
                  fill="url(#hcGreenGrad)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Day of Week Completion Rhythm */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Day-of-Week Rhythm
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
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
                <Bar dataKey="completed" name="Completed" fill="#2563EB" radius={[6, 6, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                <Bar dataKey="onTime" name="On Time" fill="#0D9488" radius={[6, 6, 0, 0]} maxBarSize={32} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Fairness Share & Room Cleanliness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Member Completion Share vs Equal Split */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Member Completion Share
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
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
                  stroke="#94A3B8"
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Room Completion Health
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live cleanliness progress mirrored in the 3D apartment rings
            </p>
          </div>
          <ul className="space-y-3.5 pt-1">
            {ROOM_DEFINITIONS.map((room) => {
              const stat = roomSummary[room.id];
              const barColor =
                stat.overdue > 0
                  ? 'bg-red-600'
                  : stat.percent >= 100
                    ? 'bg-emerald-600'
                    : stat.percent >= 50
                      ? 'bg-blue-600'
                      : 'bg-amber-500';
              return (
                <li key={room.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {room.name}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {stat.completed}/{stat.total} done · {stat.percent}%
                      {stat.overdue > 0 ? ` · ${stat.overdue} overdue` : ''}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
