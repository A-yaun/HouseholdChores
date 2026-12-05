import React, { useMemo, useState } from 'react';
import { Award, Flame, Trophy, UserPlus } from 'lucide-react';
import { Roommate } from '../types/chore';
import { buildLeaderboard, calculateFairnessScore } from '../utils/choreEngine';

interface LeaderboardViewProps {
  members: Roommate[];
  activeMemberId: string;
  onSelectActiveMember: (memberId: string) => void;
  onAddRoommate: (name: string, color: string) => void;
}

const AVATAR_COLORS = ['#2563EB', '#D97706', '#0D9488', '#DC2626', '#7C3AED', '#475569'];

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  members,
  activeMemberId,
  onSelectActiveMember,
  onAddRoommate,
}) => {
  const [newName, setNewName] = useState('');
  const [selectedColor, setSelectedColor] = useState(AVATAR_COLORS[2]);
  const [nameError, setNameError] = useState<string | null>(null);

  const standings = useMemo(() => buildLeaderboard(members), [members]);
  const fairness = useMemo(() => calculateFairnessScore(members), [members]);
  const topThree = standings.slice(0, 3);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setNameError('Enter a roommate name.');
      return;
    }
    if (trimmed.length > 50) {
      setNameError('Name must be 50 characters or fewer.');
      return;
    }
    onAddRoommate(trimmed, selectedColor);
    setNewName('');
    setNameError(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
            Roommate Leaderboard
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Points earned from verified chore completions, on-time streaks, and weekly fairness equity.
          </p>
        </div>
        <div className="text-sm text-zinc-600 dark:text-zinc-300 tabular-nums">
          Fairness Equity Index:{' '}
          <strong className="font-mono text-zinc-950 dark:text-white">{fairness}/100</strong>
        </div>
      </div>

      {/* Top 3 Podium Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {topThree.map((entry) => (
          <div
            key={entry.member.id}
            className={`rounded-3xl border p-6 flex flex-col justify-between gap-4 bg-white dark:bg-[#111116] transition-colors ${
              entry.rank === 1
                ? 'border-zinc-900 dark:border-white/30'
                : 'border-zinc-200/90 dark:border-white/[0.08]'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="w-11 h-11 rounded-full text-white font-bold text-base flex items-center justify-center shrink-0"
                  style={{ backgroundColor: entry.member.color }}
                >
                  {entry.member.name.slice(0, 1)}
                </span>
                <div>
                  <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    Rank #{entry.rank} · {entry.member.role}
                  </p>
                  <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                    {entry.member.name}
                  </h3>
                </div>
              </div>
              {entry.rank === 1 ? (
                <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
              ) : (
                <Award className="w-5 h-5 text-zinc-400 shrink-0" />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-zinc-100 dark:border-white/[0.06] text-xs">
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Points</p>
                <p className="font-mono font-bold text-base tabular-nums text-zinc-950 dark:text-white">
                  {entry.member.points}
                </p>
              </div>
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">On-Time</p>
                <p className="font-mono font-bold text-base tabular-nums text-emerald-600 dark:text-emerald-400">
                  {entry.onTimeRate}%
                </p>
              </div>
              <div>
                <p className="text-zinc-500 dark:text-zinc-400">Streak</p>
                <p className="font-mono font-bold text-base tabular-nums text-zinc-950 dark:text-white inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500" />
                  {entry.member.streak}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Full Standings Table */}
      <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
            All Household Members
          </h3>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Click a roommate to act as them in this workspace
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200/80 dark:border-white/[0.08] text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                <th className="py-3 pl-6 pr-3">Rank</th>
                <th className="py-3 px-3">Roommate</th>
                <th className="py-3 px-3 text-right">Completed</th>
                <th className="py-3 px-3 text-right">Share</th>
                <th className="py-3 px-3 text-right">On-Time %</th>
                <th className="py-3 px-3 text-right">Streak</th>
                <th className="py-3 pl-3 pr-6 text-right">Total Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-white/[0.06] text-sm">
              {standings.map((entry) => {
                const isSelected = entry.member.id === activeMemberId;
                return (
                  <tr
                    key={entry.member.id}
                    className={`transition-colors ${
                      isSelected
                        ? 'bg-indigo-50/60 dark:bg-indigo-500/[0.08]'
                        : 'hover:bg-zinc-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="py-3.5 pl-6 pr-3 font-mono font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                      #{entry.rank}
                    </td>
                    <td className="py-3.5 px-3">
                      <button
                        type="button"
                        onClick={() => onSelectActiveMember(entry.member.id)}
                        className="flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span
                          className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: entry.member.color }}
                        >
                          {entry.member.name.slice(0, 1)}
                        </span>
                        <div>
                          <p className="font-semibold text-zinc-950 dark:text-white">
                            {entry.member.name}
                            {isSelected && (
                              <span className="ml-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                                (Active)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            Rotation slot #{entry.member.rotationOrder + 1} · {entry.member.role}
                          </p>
                        </div>
                      </button>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                      {entry.member.completedCount}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                      {entry.sharePercent}%
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-medium">
                      {entry.onTimeRate}%
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                      {entry.member.streak}w
                    </td>
                    <td className="py-3.5 pl-3 pr-6 text-right font-mono font-bold tabular-nums text-zinc-950 dark:text-white">
                      {entry.member.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Roommate Profile Form */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 flex flex-col md:flex-row md:items-end justify-between gap-4"
      >
        <div className="space-y-1 flex-1">
          <label htmlFor="new-roommate-name" className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Add roommate to rotation
          </label>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Supports roommates with or without login accounts. New members join the Monday rotation automatically.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2.5">
            <input
              id="new-roommate-name"
              type="text"
              maxLength={50}
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="Roommate name (e.g. Devon)"
              className="flex-1 min-w-[200px] px-4 py-2 text-sm rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.03] text-zinc-950 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Avatar color">
              {AVATAR_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setSelectedColor(hex)}
                  aria-label={`Select color ${hex}`}
                  aria-checked={selectedColor === hex}
                  role="radio"
                  className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                    selectedColor === hex ? 'ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-[#111116] scale-105' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
            <button
              type="submit"
              className="ms-btn-primary px-5 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer"
            >
              Add Roommate
            </button>
          </div>
          {nameError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 pt-1">{nameError}</p>
          )}
        </div>
      </form>
    </div>
  );
};
