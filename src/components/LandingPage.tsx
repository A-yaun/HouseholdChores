import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Box,
  Check,
  Columns3,
  Lock,
  Moon,
  Pause,
  Play,
  RotateCw,
  Sun,
  Trophy,
  BarChart3,
} from 'lucide-react';
import { INITIAL_MEMBERS } from '../data/seedData';
import { simulateRotationTimeline } from '../utils/choreEngine';

interface LandingPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onEnterWorkspace: () => void;
  onSignInGoogle: () => void;
  authLoading: boolean;
}

const PREVIEW_CHORES = [
  { id: 'p1', title: 'Take out trash', roomId: 'kitchen' as const },
  { id: 'p2', title: 'Wash the dishes', roomId: 'kitchen' as const },
  { id: 'p3', title: 'Vacuum the living room', roomId: 'living' as const },
  { id: 'p4', title: 'Clean the bathroom', roomId: 'bathroom' as const },
];

const LIVING_SPACES: Array<{ label: string; copy: string }> = [
  {
    label: 'Apartment roommates',
    copy: 'Split kitchen, trash, and bathroom duties fairly across 2 to 6 roommates—no sticky notes required.',
  },
  {
    label: 'Dormitories',
    copy: 'Coordinate shared lounge, sink, and hall-bath cycles with automatic Monday handoffs every semester.',
  },
  {
    label: 'Families',
    copy: 'Give everyone a transparent weekly checklist with tamper-proof timestamps and friendly streak points.',
  },
  {
    label: 'Boarding houses',
    copy: 'Track room occupancy in 3D and rotate common-area maintenance across tenants without micromanaging.',
  },
  {
    label: 'Shared flats',
    copy: 'Combine recurring schedules, priority deadline alerts, and fairness analytics in one calm workspace.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  isDark,
  onToggleTheme,
  onEnterWorkspace,
  onSignInGoogle,
  authLoading,
}) => {
  const [previewWeek, setPreviewWeek] = useState(1);
  const [previewDone, setPreviewDone] = useState<Record<string, boolean>>({
    p1: true,
    p2: true,
    p3: false,
    p4: false,
  });
  const [timelineWeek, setTimelineWeek] = useState(1);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const [selectedSpaceIdx, setSelectedSpaceIdx] = useState(0);

  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setInterval(() => {
      setTimelineWeek((w) => (w >= 8 ? 1 : w + 1));
    }, 1100);
    return () => window.clearInterval(timer);
  }, [autoPlaying]);

  const heroSim = useMemo(
    () => simulateRotationTimeline(PREVIEW_CHORES, INITIAL_MEMBERS, ((previewWeek - 1) % 8) + 1),
    [previewWeek],
  );
  const nextHeroSim = useMemo(
    () => simulateRotationTimeline(PREVIEW_CHORES, INITIAL_MEMBERS, (previewWeek % 8) + 1),
    [previewWeek],
  );
  const timelineSim = useMemo(
    () => simulateRotationTimeline(PREVIEW_CHORES, INITIAL_MEMBERS, timelineWeek),
    [timelineWeek],
  );

  const doneCount = Object.values(previewDone).filter(Boolean).length;

  const handleNextMondayPreview = () => {
    setPreviewWeek((w) => w + 1);
    setPreviewDone({ p1: false, p2: false, p3: false, p4: false });
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-950/95 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 font-display"
          >
            <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Check className="w-4 h-4 stroke-[3]" />
            </span>
            HouseholdChores
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#interactive-timeline" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Rotation
            </a>
            <a href="#features" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#spaces" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Spaces
            </a>
          </nav>

          <button
            type="button"
            onClick={onEnterWorkspace}
            className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Enter Workspace
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Hero Split */}
        <section className="py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1] [text-wrap:balance]">
              Who&apos;s doing what this week?
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Keep roommates and families on the same page without nagging. Set recurring chores once,
              watch rooms and occupancy live in 3D, let assignments rotate every Monday, and track fairness with clear analytics.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onEnterWorkspace}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                Open Live Workspace
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {authLoading ? 'Signing in...' : 'Sign in with Google'}
              </button>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center gap-1.5 px-3.5 py-3 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-colors cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{isDark ? 'Light' : 'Dark'}</span>
              </button>
            </div>

            <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 pt-2">
              <li className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                Mon–Sun weekly cycles
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                3D room occupancy &amp; progress
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                Priority deadline push alerts
              </li>
            </ul>
          </div>

          {/* Interactive Week Preview Card (Signature Reference Element) */}
          <div className="lg:col-span-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5 shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Week {previewWeek} · {previewWeek === 1 ? 'This week' : 'Preview cycle'}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    Mon – Sun · {doneCount}/{PREVIEW_CHORES.length} done
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleNextMondayPreview}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Next Monday
                </button>
              </div>

              {/* Progress bar */}
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${(doneCount / PREVIEW_CHORES.length) * 100}%` }}
                />
              </div>

              {/* Checkable preview items */}
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {heroSim.assignments.map((item, idx) => {
                  const isDone = Boolean(previewDone[item.choreId]);
                  const nextMember = nextHeroSim.assignments[idx]?.member;
                  return (
                    <li key={item.choreId} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-full text-white text-sm font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: item.member.color }}
                        >
                          {item.member.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate ${
                              isDone
                                ? 'line-through text-slate-400 dark:text-slate-500'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {item.member.name} · Next Mon: {nextMember?.name ?? 'Ana'}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDone((prev) => ({ ...prev, [item.choreId]: !prev[item.choreId] }))
                        }
                        aria-label={`Toggle ${item.title}`}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          isDone
                            ? 'bg-blue-600 text-white'
                            : 'border border-slate-300 dark:border-slate-700 text-transparent hover:border-blue-500'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </li>
                  );
                })}
              </ul>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                Check off a task or click <strong className="text-slate-700 dark:text-slate-200">Next Monday</strong> to preview the handoff.
              </p>
            </div>
          </div>
        </section>

        {/* Three Steps */}
        <section id="how-it-works" className="py-16 border-t border-slate-200 dark:border-slate-800">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Fair chores in three steps
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
              Set up your household once and let the weekly Monday schedule run on its own.
            </p>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '1',
                title: 'Create your household',
                body: 'Name your space and list everyone who lives there—including roommates or family members without login accounts.',
              },
              {
                num: '2',
                title: 'Define chores & order',
                body: 'Add recurring tasks by room with priority deadlines, then set the exact Monday rotation order.',
              },
              {
                num: '3',
                title: 'Track in 3D, rotate & review',
                body: 'Watch room completion and occupancy live in 3D, earn leaderboard streaks, and review fairness analytics.',
              },
            ].map((step) => (
              <li
                key={step.num}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3"
              >
                <span className="inline-flex w-7 h-7 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold font-mono text-slate-800 dark:text-slate-200">
                  {step.num}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{step.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Interactive 8-Week Rotation Timeline */}
        <section id="interactive-timeline" className="py-16 border-t border-slate-200 dark:border-slate-800">
          <div className="text-center max-w-xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              See how rotation balances out over time
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
              Scrub through eight weeks or press auto-play to watch every task hand off evenly across the household.
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  Week {timelineWeek}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Monday rotation cycle</p>
              </div>
              <button
                type="button"
                onClick={() => setAutoPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                {autoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {autoPlaying ? 'Pause' : 'Auto-play'}
              </button>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">Wk 1</span>
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={timelineWeek}
                onChange={(e) => {
                  setAutoPlaying(false);
                  setTimelineWeek(Number(e.target.value));
                }}
                aria-label="Scrub through weeks 1 to 8"
                className="w-full accent-blue-600 cursor-pointer"
              />
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">Wk 8</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {timelineSim.assignments.map((item) => (
                <div
                  key={item.choreId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2.5"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {item.title}
                  </p>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.member.color }}
                    >
                      {item.member.name.slice(0, 1)}
                    </span>
                    <strong className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.member.name}
                    </strong>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300 tabular-nums">
                <span className="text-slate-500 dark:text-slate-400">
                  Completed share after {timelineWeek} {timelineWeek === 1 ? 'week' : 'weeks'}:
                </span>
                {timelineSim.cumulativeShare.map((entry) => (
                  <span key={entry.member.id} className="font-mono font-medium">
                    {entry.member.name} {entry.count}
                  </span>
                ))}
              </div>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {timelineSim.isEvenlySplit ? 'Evenly split' : 'Balancing'}
              </span>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section id="features" className="py-16 border-t border-slate-200 dark:border-slate-800">
          <div className="text-center max-w-xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
              Built for transparency, not micromanagement
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
              Focused tools that settle shared-living chores—now enhanced with 3D spatial tracking, leaderboards, and smart alerts.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Box,
                title: '3D interactive apartment',
                body: 'Inspect every room in Three.js with real-time roommate occupancy figures and floating completion beacons.',
              },
              {
                icon: RotateCw,
                title: 'Automatic Monday rotation',
                body: 'Every recurring chore advances to the next active roommate and wraps cleanly back to #1.',
              },
              {
                icon: Columns3,
                title: 'Table, board & weekly archives',
                body: 'Switch between compact tables, Kanban boards, and read-only historical logs with tamper-proof timestamps.',
              },
              {
                icon: Trophy,
                title: 'Roommate leaderboard & streaks',
                body: 'Reward consistency with points, on-time completion percentages, and consecutive streak tracking.',
              },
              {
                icon: Bell,
                title: 'Priority push reminders',
                body: 'Customize browser push and in-app alerts separately for High, Medium, and Low priority deadlines.',
              },
              {
                icon: BarChart3,
                title: 'Detailed fairness analytics',
                body: 'Visualize 8-week productivity trends, day-of-week rhythm, member equity share, and room cleanliness.',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3"
                >
                  <Icon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{feat.body}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Living Spaces Selector */}
        <section id="spaces" className="py-12 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-2">
              Fits how you live:
            </span>
            {LIVING_SPACES.map((space, idx) => (
              <button
                key={space.label}
                type="button"
                onClick={() => setSelectedSpaceIdx(idx)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  selectedSpaceIdx === idx
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {space.label}
              </button>
            ))}
          </div>
          <p className="text-center text-sm text-slate-600 dark:text-slate-400 max-w-xl mx-auto">
            {LIVING_SPACES[selectedSpaceIdx].copy}
          </p>
        </section>

        {/* Bottom CTA */}
        <section className="py-14 border-t border-slate-200 dark:border-slate-800 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
            End the chore guesswork this Monday
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            Launch your household workspace now or sign in with Google to sync chores and 3D room occupancy in real time.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onEnterWorkspace}
              className="px-5 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors cursor-pointer"
            >
              Open Live Workspace
            </button>
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div>
            <strong className="text-slate-900 dark:text-white font-semibold">HouseholdChores</strong> · Weekly chore rotation &amp; 3D room tracker
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={onEnterWorkspace} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Live Workspace
            </button>
            <button type="button" onClick={onSignInGoogle} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Google Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
