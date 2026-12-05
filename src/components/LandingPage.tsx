import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  Box,
  Check,
  Lock,
  Moon,
  Pause,
  Play,
  RotateCw,
  Sun,
  Trophy,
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

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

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
  const [spot, setSpot] = useState({ x: 50, y: 24, active: false });
  const heroRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!autoPlaying) return;
    const timer = window.setInterval(() => {
      setTimelineWeek((w) => (w >= 8 ? 1 : w + 1));
    }, 1150);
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

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = heroRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setSpot({ x, y, active: true });
  };

  return (
    <div id="top" className="min-h-screen bg-[#F7F7F5] dark:bg-[#070709] text-zinc-950 dark:text-zinc-100">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F7F7F5]/85 dark:bg-[#070709]/85 backdrop-blur-md border-b border-zinc-200/80 dark:border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 font-display"
          >
            <span className="w-7 h-7 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
            HouseholdChores
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-400"
          >
            <a href="#capabilities" className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Capabilities
            </a>
            <a href="#interactive-timeline" className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Rotation
            </a>
            <a href="#how-it-works" className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              How it works
            </a>
            <a href="#spaces" className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Spaces
            </a>
          </nav>

          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onEnterWorkspace}
            className="ms-btn-primary px-4 py-2 text-xs sm:text-sm font-semibold rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            Enter Workspace
          </motion.button>
        </div>
      </header>

      {/* MotionSites Architectural Tile-Wall Hero */}
      <section
        ref={heroRef}
        onPointerMove={handleHeroPointerMove}
        onPointerLeave={() => setSpot((prev) => ({ ...prev, active: false }))}
        className="relative overflow-hidden border-b border-zinc-200/80 dark:border-white/[0.08]"
      >
        {/* Architectural Tile Grid + Top Ambient Beam */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 ms-tile-grid opacity-80" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 ms-hero-beam" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: spot.active ? 1 : 0,
            background: isDark
              ? `radial-gradient(460px circle at ${spot.x}% ${spot.y}%, rgba(129, 140, 248, 0.14), transparent 65%)`
              : `radial-gradient(460px circle at ${spot.x}% ${spot.y}%, rgba(99, 102, 241, 0.09), transparent 65%)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#F7F7F5] dark:from-[#070709] to-transparent"
        />

        <div className="relative max-w-6xl mx-auto px-5 sm:px-8 py-14 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
              Weekly Monday rotation · Real-time 3D apartment · Priority alerts
            </p>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-[-0.035em] text-zinc-950 dark:text-white leading-[1.03] [text-wrap:balance]">
              Who&apos;s doing what this week?
            </h1>

            <p className="text-base sm:text-lg text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
              Keep roommates and families aligned without nagging. Schedule recurring chores once,
              inspect rooms and live occupancy in 3D, let assignments rotate every Monday, and track equity with clear analytics.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.98 }}
                onClick={onEnterWorkspace}
                className="ms-btn-primary group inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer"
              >
                Open Live Workspace
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                disabled={authLoading}
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-zinc-900 dark:text-zinc-100 bg-white/90 dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.12] hover:border-zinc-400 dark:hover:border-white/[0.26] rounded-full transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {authLoading ? 'Signing in...' : 'Sign in with Google'}
              </motion.button>

              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white rounded-full border border-zinc-200 dark:border-white/[0.1] bg-white/80 dark:bg-white/[0.03] transition-colors whitespace-nowrap cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{isDark ? 'Light' : 'Dark'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-zinc-500 dark:text-zinc-400 pt-2">
              <span>Mon–Sun weekly cycles</span>
              <span aria-hidden="true">·</span>
              <span>Tamper-proof timestamps</span>
              <span aria-hidden="true">·</span>
              <span>Firebase real-time sync</span>
            </div>
          </div>

          {/* Interactive Week Preview Deck */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT }}
            className="lg:col-span-6"
          >
            <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.1] rounded-3xl p-6 sm:p-7 space-y-5 shadow-[0_24px_70px_-36px_rgba(0,0,0,0.35)] dark:shadow-[0_28px_80px_-32px_rgba(0,0,0,0.9)]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">
                    Week {previewWeek} · {previewWeek === 1 ? 'This week' : 'Preview cycle'}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
                    Mon – Sun · {doneCount}/{PREVIEW_CHORES.length} completed
                  </p>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={handleNextMondayPreview}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100 bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.12] hover:border-zinc-400 dark:hover:border-white/[0.24] rounded-full transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Next Monday
                </motion.button>
              </div>

              {/* Animated Progress Track */}
              <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-white/[0.07] overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-zinc-950 dark:bg-indigo-400"
                  initial={false}
                  animate={{ width: `${(doneCount / PREVIEW_CHORES.length) * 100}%` }}
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                />
              </div>

              {/* Checkable Preview Rows */}
              <ul className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
                {heroSim.assignments.map((item, idx) => {
                  const isDone = Boolean(previewDone[item.choreId]);
                  const nextMember = nextHeroSim.assignments[idx]?.member;
                  return (
                    <motion.li
                      key={`${previewWeek}-${item.choreId}`}
                      initial={{ opacity: 0.4, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.03, ease: EASE_OUT }}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-full text-white text-sm font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: item.member.color }}
                        >
                          {item.member.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold truncate transition-colors ${
                              isDone
                                ? 'line-through text-zinc-400 dark:text-zinc-500'
                                : 'text-zinc-950 dark:text-zinc-100'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {item.member.name} · Next Mon: {nextMember?.name ?? 'Ana'}
                          </p>
                        </div>
                      </div>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.9 }}
                        onClick={() =>
                          setPreviewDone((prev) => ({ ...prev, [item.choreId]: !prev[item.choreId] }))
                        }
                        aria-label={`Toggle ${item.title}`}
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          isDone
                            ? 'bg-zinc-950 dark:bg-white text-white dark:text-zinc-950'
                            : 'border border-zinc-300 dark:border-white/[0.2] text-transparent hover:border-indigo-400'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                      </motion.button>
                    </motion.li>
                  );
                })}
              </ul>

              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Check off a task or click <strong className="text-zinc-800 dark:text-zinc-200">Next Monday</strong> to preview the automatic handoff.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-5 sm:px-8">
        {/* Asymmetric Showcase Bento Grid (MotionSites Studio Gallery Rhythm) */}
        <section id="capabilities" className="py-18 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-xl">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-zinc-950 dark:text-white [text-wrap:balance]">
                Built for calm clarity, engineered with spatial depth
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 mt-2.5">
                Every shared-living tool unified inside one responsive interface—from real-time 3D room presence to priority push reminders.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnterWorkspace}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Explore interactive studio
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Marquee Card 1: 3D Interactive Apartment */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="lg:col-span-7 bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.18] rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Box className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    Three.js · Live occupancy
                  </span>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  3D interactive apartment floor plan
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-lg">
                  Orbit through five furnished rooms in real time. Completion rings shift color as tasks finish, and roommate avatars check in and out on the floor plan.
                </p>
              </div>

              {/* Architectural Schematic Preview */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 pt-2 border-t border-zinc-100 dark:border-white/[0.06]">
                {[
                  { room: 'Kitchen', pct: '67%', occupant: 'Kira', tone: 'text-indigo-600 dark:text-indigo-400' },
                  { room: 'Living', pct: '50%', occupant: 'Ana', tone: 'text-indigo-600 dark:text-indigo-400' },
                  { room: 'Bathroom', pct: '50%', occupant: 'Vacant', tone: 'text-indigo-600 dark:text-indigo-400' },
                  { room: 'Dining', pct: '0%', occupant: 'Marco', tone: 'text-amber-600 dark:text-amber-400' },
                  { room: 'Laundry', pct: '0%', occupant: 'Overdue', tone: 'text-rose-600 dark:text-rose-400' },
                ].map((r) => (
                  <div
                    key={r.room}
                    className="rounded-2xl bg-zinc-50 dark:bg-white/[0.03] border border-zinc-200/70 dark:border-white/[0.06] p-3"
                  >
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">{r.room}</p>
                    <p className={`text-lg font-mono font-bold tabular-nums mt-1 ${r.tone}`}>{r.pct}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">{r.occupant}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Marquee Card 2: Roommate Leaderboard */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="lg:col-span-5 bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.18] rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-5 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <Trophy className="w-5 h-5 text-amber-500" />
                  <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400">
                    Streaks · Equity
                  </span>
                </div>
                <h3 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-white">
                  Roommate leaderboard
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Reward reliability with verified completion points, on-time percentages, and consecutive weekly streaks.
                </p>
              </div>

              <ul className="divide-y divide-zinc-100 dark:divide-white/[0.06] text-xs">
                {[...INITIAL_MEMBERS]
                  .sort((a, b) => b.points - a.points)
                  .slice(0, 3)
                  .map((m, idx) => (
                    <li key={m.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-zinc-400 w-5">0{idx + 1}</span>
                        <span
                          className="w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: m.color }}
                        >
                          {m.name.slice(0, 1)}
                        </span>
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">{m.name}</span>
                      </div>
                      <span className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                        {m.points} pts · {m.streak}w streak
                      </span>
                    </li>
                  ))}
              </ul>
            </motion.div>

            {/* Secondary Row: 3 Distinct Capability Cards */}
            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="lg:col-span-4 bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.18] rounded-3xl p-6 space-y-3 transition-colors"
            >
              <RotateCw className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Automatic Monday rotation
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Daily, weekly, bi-weekly, and monthly chores hand off cleanly across active roommates and lock completed records with immutable timestamps.
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="lg:col-span-4 bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.18] rounded-3xl p-6 space-y-3 transition-colors"
            >
              <Bell className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Priority push reminders
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Configure separate lead times, quiet hours, and Web Push channels for High, Medium, and Low priority deadlines.
              </p>
            </motion.div>

            <motion.div
              whileHover={{ y: -2 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="lg:col-span-4 bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] hover:border-zinc-300 dark:hover:border-white/[0.18] rounded-3xl p-6 space-y-3 transition-colors"
            >
              <BarChart3 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-bold text-zinc-950 dark:text-white">
                Productivity &amp; fairness analytics
              </h3>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Track weekly completion momentum, Mon–Sun rhythm, member workload equity, and room cleanliness health in one dashboard.
              </p>
            </motion.div>
          </div>
        </section>

        {/* Interactive 8-Week Rotation Stage */}
        <section id="interactive-timeline" className="py-18 border-t border-zinc-200/80 dark:border-white/[0.08]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div className="max-w-xl">
              <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-zinc-950 dark:text-white [text-wrap:balance]">
                See how rotation balances out over time
              </h2>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 mt-2">
                Jump to any cycle or press auto-play to watch every chore hand off evenly across the household.
              </p>
            </div>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setAutoPlaying((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-full border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] text-zinc-900 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-white/[0.24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {autoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoPlaying ? 'Pause simulation' : 'Auto-play 8 weeks'}
            </motion.button>
          </div>

          <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 sm:p-8 space-y-6">
            {/* MotionSites-Style Segmented Pill Rail for Weeks 1..8 */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-zinc-100 dark:bg-white/[0.04] border border-zinc-200/80 dark:border-white/[0.08] overflow-x-auto max-w-full">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((wk) => {
                  const active = timelineWeek === wk;
                  return (
                    <button
                      key={wk}
                      type="button"
                      onClick={() => {
                        setAutoPlaying(false);
                        setTimelineWeek(wk);
                      }}
                      className={`relative px-3.5 py-1.5 rounded-full text-xs font-mono font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'text-white dark:text-zinc-950'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="landing-week-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-white"
                        />
                      )}
                      <span className="relative z-10">W{wk}</span>
                    </button>
                  );
                })}
              </div>

              <p className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                Cycle {timelineWeek} of 8 · Monday 00:00 handoff
              </p>
            </div>

            <div className="flex items-center gap-4">
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 shrink-0">Wk 1</span>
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
                className="w-full accent-indigo-500 cursor-pointer"
              />
              <span className="text-xs font-mono text-zinc-500 dark:text-zinc-400 shrink-0">Wk 8</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {timelineSim.assignments.map((item, idx) => (
                <motion.div
                  key={`${timelineWeek}-${item.choreId}`}
                  initial={{ opacity: 0.45, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: idx * 0.03, ease: EASE_OUT }}
                  className="rounded-2xl border border-zinc-200/80 dark:border-white/[0.07] bg-zinc-50 dark:bg-white/[0.025] p-4 space-y-3"
                >
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {item.title}
                  </p>
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.member.color }}
                    >
                      {item.member.name.slice(0, 1)}
                    </span>
                    <strong className="text-sm font-semibold text-zinc-950 dark:text-white">
                      {item.member.name}
                    </strong>
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-zinc-100 dark:border-white/[0.06] text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-zinc-600 dark:text-zinc-300 tabular-nums">
                <span className="text-zinc-500 dark:text-zinc-400">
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

        {/* Three Editorial Steps */}
        <section id="how-it-works" className="py-18 border-t border-zinc-200/80 dark:border-white/[0.08]">
          <div className="max-w-xl mb-10">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-zinc-950 dark:text-white [text-wrap:balance]">
              Fair chores in three steps
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 mt-2">
              Set up your household once and let the weekly Monday schedule run cleanly on its own.
            </p>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                num: '01.',
                title: 'Create your household',
                body: 'Name your space and add everyone who lives there—including roommates or family members without login accounts.',
              },
              {
                num: '02.',
                title: 'Define chores & order',
                body: 'Add recurring tasks by room with custom priority deadlines, then set the exact Monday rotation sequence.',
              },
              {
                num: '03.',
                title: 'Track in 3D, rotate & review',
                body: 'Watch room completion and occupancy live in 3D, earn leaderboard streaks, and review fairness analytics.',
              },
            ].map((step) => (
              <li
                key={step.num}
                className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 sm:p-7 space-y-3"
              >
                <span className="block text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                  {step.num}
                </span>
                <h3 className="text-lg font-bold tracking-tight text-zinc-950 dark:text-white">{step.title}</h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Living Spaces Selector Rail (MotionSites Category Bar Pattern) */}
        <section id="spaces" className="py-14 border-t border-zinc-200/80 dark:border-white/[0.08]">
          <div className="flex flex-col items-center gap-5">
            <div className="inline-flex flex-wrap items-center justify-center gap-1 p-1.5 rounded-full bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08]">
              {LIVING_SPACES.map((space, idx) => {
                const active = selectedSpaceIdx === idx;
                return (
                  <button
                    key={space.label}
                    type="button"
                    onClick={() => setSelectedSpaceIdx(idx)}
                    className={`relative px-4 py-2 rounded-full text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'text-white dark:text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="space-rail-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-white"
                      />
                    )}
                    <span className="relative z-10">{space.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-center text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-xl">
              {LIVING_SPACES[selectedSpaceIdx].copy}
            </p>
          </div>
        </section>

        {/* Bottom Editorial CTA */}
        <section className="py-16 border-t border-zinc-200/80 dark:border-white/[0.08] text-center space-y-5">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-zinc-950 dark:text-white [text-wrap:balance]">
            End the chore guesswork this Monday
          </h2>
          <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto">
            Launch your interactive workspace now or sign in with Google to sync chores and 3D room occupancy in real time.
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap pt-1">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.98 }}
              onClick={onEnterWorkspace}
              className="ms-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-full transition-all cursor-pointer"
            >
              Open Live Workspace
              <ArrowRight className="w-4 h-4" />
            </motion.button>
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-1.5 px-5 py-3 text-sm font-medium text-zinc-900 dark:text-zinc-100 bg-white dark:bg-white/[0.04] border border-zinc-200 dark:border-white/[0.12] hover:border-zinc-400 dark:hover:border-white/[0.24] rounded-full transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Sign in with Google
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200/80 dark:border-white/[0.08] py-8">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500 dark:text-zinc-400">
          <div>
            <strong className="text-zinc-950 dark:text-white font-semibold">HouseholdChores</strong> · Weekly chore rotation &amp; 3D room tracker
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={onEnterWorkspace} className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer">
              Live Workspace
            </button>
            <button type="button" onClick={onSignInGoogle} className="hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer">
              Google Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
