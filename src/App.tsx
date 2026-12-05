import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  Bell,
  Box,
  Check,
  CheckSquare,
  LogIn,
  LogOut,
  Moon,
  Sun,
  Trophy,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import {
  addMemberDoc,
  commitMondayRotation,
  completeChoreDocs,
  createChoreDoc,
  deleteChoreDoc,
  ensureUserHousehold,
  savePrivateSettings,
  subscribeHouseholdData,
  updateChoreStatusDoc,
  upsertOccupancyDoc,
} from './services/firestoreService';
import {
  AlertSettings,
  ChoreItem,
  CompletionRecord,
  HouseholdInfo,
  LiveNotification,
  PriorityLevel,
  RecurrenceCadence,
  RoomId,
  RoomOccupancyState,
  Roommate,
} from './types/chore';
import {
  createInitialChores,
  DEFAULT_ALERT_SETTINGS,
  INITIAL_COMPLETIONS,
  INITIAL_HOUSEHOLD,
  INITIAL_MEMBERS,
  INITIAL_NOTIFICATIONS,
  INITIAL_OCCUPANCY,
  INITIAL_WEEKLY_HISTORY,
  ROOM_MAP,
} from './data/seedData';
import {
  advanceMondayRotation,
  evaluateDeadlineAlerts,
  getNextAssigneeId,
} from './utils/choreEngine';
import { LandingPage } from './components/LandingPage';
import { Apartment3DView } from './components/Apartment3DView';
import { ChoresView } from './components/ChoresView';
import { LeaderboardView } from './components/LeaderboardView';
import { AnalyticsView } from './components/AnalyticsView';
import { AlertsView } from './components/AlertsView';

type WorkspaceTab = 'space3d' | 'chores' | 'leaderboard' | 'analytics' | 'alerts';

function getInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem('hc_theme');
    if (saved === 'light') return false;
    return true;
  } catch {
    return true;
  }
}

function shouldAutostartWorkspace(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}

export default function App() {
  const [inWorkspace, setInWorkspace] = useState<boolean>(() => shouldAutostartWorkspace());
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('space3d');
  const [isDark, setIsDark] = useState<boolean>(() => getInitialTheme());

  // Auth & Firestore sync state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudHouseholdId, setCloudHouseholdId] = useState<string | null>(null);

  // Core application state (seeded deterministically; replaced by live Firestore when signed in)
  const [household, setHousehold] = useState<HouseholdInfo>(INITIAL_HOUSEHOLD);
  const [members, setMembers] = useState<Roommate[]>(INITIAL_MEMBERS);
  const [chores, setChores] = useState<ChoreItem[]>(() => createInitialChores());
  const [completions, setCompletions] = useState<CompletionRecord[]>(INITIAL_COMPLETIONS);
  const [occupancy, setOccupancy] = useState<Record<RoomId, RoomOccupancyState>>(INITIAL_OCCUPANCY);
  const [activeMemberId, setActiveMemberId] = useState<string>(INITIAL_MEMBERS[0].id);

  // Alerts, push permission, and toast notifications
  const [alertSettings, setAlertSettings] = useState<AlertSettings>(DEFAULT_ALERT_SETTINGS);
  const [notifications, setNotifications] = useState<LiveNotification[]>(INITIAL_NOTIFICATIONS);
  const [toast, setToast] = useState<{ id: string; title: string; body: string } | null>(null);
  const [pendingModalRoom, setPendingModalRoom] = useState<RoomId | null>(null);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported',
  );

  const toastTimerRef = useRef<number | null>(null);

  // Apply Dark/Light class to <html> and persist
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('hc_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        try {
          const hhId = await ensureUserHousehold(nextUser);
          setCloudHouseholdId(hhId);
          setInWorkspace(true);
        } catch (err) {
          console.error('Household bootstrap error:', err);
          setAuthError('Signed in, but could not sync household rules yet. Using local workspace.');
        }
      } else {
        setCloudHouseholdId(null);
      }
    });
    return unsub;
  }, []);

  // Attach real-time Firestore listeners ONLY when auth is ready & user is signed in
  useEffect(() => {
    if (!authReady || !user || !cloudHouseholdId) return;
    const unsub = subscribeHouseholdData(cloudHouseholdId, {
      onHousehold: (info) => setHousehold(info),
      onMembers: (list) => {
        if (list.length > 0) {
          setMembers(list);
          const matchingMe = list.find((m) => m.uid === user.uid);
          if (matchingMe) setActiveMemberId(matchingMe.id);
        }
      },
      onChores: (list) => setChores(list),
      onCompletions: (logs) => {
        if (logs.length > 0) setCompletions(logs);
      },
      onOccupancy: (occ) => setOccupancy(occ),
    });
    return unsub;
  }, [authReady, user, cloudHouseholdId]);

  const showToast = useCallback((title: string, body: string) => {
    const id = `t-${Date.now()}`;
    setToast({ id, title, body });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const dispatchNotification = useCallback(
    (title: string, body: string, priority: PriorityLevel, choreId?: string, roomId?: RoomId) => {
      const entry: LiveNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        body,
        priority,
        choreId,
        roomId,
        createdAtIso: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [entry, ...prev].slice(0, 40));
      showToast(title, body);

      // Deliver native Browser Web Push Notification when enabled & authorized
      const rule = alertSettings.rules[priority];
      if (
        alertSettings.browserPushEnabled &&
        rule?.enabled &&
        rule.channel === 'push_and_app' &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(title, { body });
        } catch {
          // ignore sandbox notification limitations
        }
      }
    },
    [alertSettings, showToast],
  );

  const handleSignInGoogle = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setInWorkspace(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in was cancelled.';
      setAuthError(msg);
      showToast('Sign-in notice', 'You can continue exploring in Live Workspace mode anytime.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setCloudHouseholdId(null);
      setHousehold(INITIAL_HOUSEHOLD);
      setMembers(INITIAL_MEMBERS);
      setChores(createInitialChores());
      setOccupancy(INITIAL_OCCUPANCY);
      showToast('Signed out', 'Switched back to local demo household.');
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      if (user && user.emailVerified) {
        void savePrivateSettings(user, next ? 'dark' : 'light', alertSettings);
      }
      return next;
    });
  };

  const handleRequestBrowserPush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPermission('unsupported');
      showToast('Browser push unavailable', 'In-app deadline alerts are active.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setPushPermission(perm);
      const granted = perm === 'granted';
      const nextSettings: AlertSettings = { ...alertSettings, browserPushEnabled: granted };
      setAlertSettings(nextSettings);
      if (user && user.emailVerified) {
        void savePrivateSettings(user, isDark ? 'dark' : 'light', nextSettings);
      }
      showToast(
        granted ? 'Browser push enabled' : 'Browser push not granted',
        granted
          ? 'Upcoming chore deadlines will now trigger live push reminders.'
          : 'Live in-app alerts remain active inside HouseholdChores.',
      );
    } catch {
      showToast('Push permission unchanged', 'In-app deadline alerts remain active.');
    }
  };

  const handleUpdateAlertSettings = (next: AlertSettings) => {
    setAlertSettings(next);
    if (user && user.emailVerified) {
      void savePrivateSettings(user, isDark ? 'dark' : 'light', next);
    }
    showToast('Alert preferences updated', 'Priority deadline rules saved.');
  };

  const handleAddChore = (payload: {
    title: string;
    description: string;
    roomId: RoomId;
    priority: PriorityLevel;
    recurrence: RecurrenceCadence;
    points: number;
    assigneeId: string;
    dueAtIso: string;
  }) => {
    const nextAssigneeId = getNextAssigneeId(payload.assigneeId, members);
    const newChore: ChoreItem = {
      id: `chore-${Date.now()}`,
      title: payload.title,
      description: payload.description,
      roomId: payload.roomId,
      priority: payload.priority,
      recurrence: payload.recurrence,
      points: payload.points,
      assigneeId: payload.assigneeId,
      nextAssigneeId,
      status: 'todo',
      dueAtIso: payload.dueAtIso,
      locked: false,
    };

    setChores((prev) => [newChore, ...prev]);
    if (cloudHouseholdId && user) {
      void createChoreDoc(cloudHouseholdId, newChore);
    }
    const assigneeName = members.find((m) => m.id === payload.assigneeId)?.name ?? 'Roommate';
    dispatchNotification(
      'New recurring chore scheduled',
      `${newChore.title} assigned to ${assigneeName} in ${ROOM_MAP[newChore.roomId].name}.`,
      newChore.priority,
      newChore.id,
      newChore.roomId,
    );
  };

  const handleCompleteChore = (choreId: string) => {
    const target = chores.find((c) => c.id === choreId);
    if (!target || target.status === 'completed') return;
    const completer =
      members.find((m) => m.id === target.assigneeId) ??
      members.find((m) => m.id === activeMemberId) ??
      members[0];
    if (!completer) return;

    const completedAtIso = new Date().toISOString();
    const onTime = new Date(completedAtIso).getTime() <= new Date(target.dueAtIso).getTime();

    setChores((prev) =>
      prev.map((c) =>
        c.id === choreId
          ? {
              ...c,
              status: 'completed',
              completedAtIso,
              completedBy: completer.id,
              locked: true,
            }
          : c,
      ),
    );

    setMembers((prev) =>
      prev.map((m) =>
        m.id === completer.id
          ? {
              ...m,
              points: m.points + target.points,
              streak: onTime ? m.streak + 1 : 1,
              completedCount: m.completedCount + 1,
              onTimeCount: m.onTimeCount + (onTime ? 1 : 0),
            }
          : m,
      ),
    );

    const newLog: CompletionRecord = {
      id: `comp-${Date.now()}`,
      choreId: target.id,
      choreTitle: target.title,
      roomId: target.roomId,
      memberId: completer.id,
      memberName: completer.name,
      weekNumber: household.weekNumber,
      pointsAwarded: target.points,
      onTime,
      completedAtIso,
    };
    setCompletions((prev) => [newLog, ...prev]);

    if (cloudHouseholdId && user) {
      void completeChoreDocs(
        cloudHouseholdId,
        target,
        completer,
        household.weekNumber,
        onTime,
        completedAtIso,
      );
    }

    dispatchNotification(
      `${completer.name} completed ${target.title}`,
      `Tamper-proof timestamp locked · +${target.points} pts added to leaderboard.`,
      'low',
      target.id,
      target.roomId,
    );
  };

  const handleUpdateChoreStatus = (choreId: string, status: 'todo' | 'in_progress') => {
    setChores((prev) =>
      prev.map((c) => (c.id === choreId && !c.locked ? { ...c, status } : c)),
    );
    if (cloudHouseholdId && user) {
      void updateChoreStatusDoc(cloudHouseholdId, choreId, status);
    }
  };

  const handleDeleteChore = (choreId: string) => {
    setChores((prev) => prev.filter((c) => c.id !== choreId));
    if (cloudHouseholdId && user) {
      void deleteChoreDoc(cloudHouseholdId, choreId);
    }
    showToast('Chore removed', 'Updated this week’s active rotation.');
  };

  const handleAdvanceMonday = () => {
    const result = advanceMondayRotation(
      chores,
      members,
      household.weekNumber,
      household.cycleStartIso,
    );
    setHousehold((prev) => ({
      ...prev,
      weekNumber: result.nextWeekNumber,
      cycleStartIso: result.nextCycleStartIso,
    }));
    setChores(result.rotatedChores);

    if (cloudHouseholdId && user) {
      void commitMondayRotation(
        cloudHouseholdId,
        result.nextWeekNumber,
        result.nextCycleStartIso,
        result.rotatedChores,
      );
    }

    dispatchNotification(
      `Week ${result.nextWeekNumber} Monday rotation active`,
      `All ${result.rotatedChores.length} recurring chores handed off to the next roommate.`,
      'medium',
    );
  };

  const handleToggleRoomOccupancy = (roomId: RoomId, activityText?: string) => {
    const actor = members.find((m) => m.id === activeMemberId) ?? members[0];
    if (!actor) return;

    const current = occupancy[roomId];
    const leaving = current.occupied && current.occupantId === actor.id;
    const nextState: RoomOccupancyState = leaving
      ? {
          roomId,
          occupied: false,
          occupantId: '',
          occupantName: '',
          occupantColor: '',
          activity: '',
          updatedAtIso: new Date().toISOString(),
        }
      : {
          roomId,
          occupied: true,
          occupantId: actor.id,
          occupantName: actor.name,
          occupantColor: actor.color,
          activity: activityText || `In ${ROOM_MAP[roomId].name}`,
          updatedAtIso: new Date().toISOString(),
        };

    setOccupancy((prev) => ({ ...prev, [roomId]: nextState }));
    if (cloudHouseholdId && user) {
      void upsertOccupancyDoc(cloudHouseholdId, nextState);
    }
    showToast(
      leaving ? `Left ${ROOM_MAP[roomId].name}` : `Checked in to ${ROOM_MAP[roomId].name}`,
      leaving
        ? `${ROOM_MAP[roomId].name} is now marked available in 3D.`
        : `${actor.name} is now visible inside ${ROOM_MAP[roomId].name} on the 3D floor plan.`,
    );
  };

  const handleAddRoommate = (name: string, color: string) => {
    const nextOrder = members.length;
    const newMember: Roommate = {
      id: `mem-${Date.now()}`,
      name,
      role: 'member',
      color,
      rotationOrder: nextOrder,
      points: 0,
      streak: 0,
      completedCount: 0,
      onTimeCount: 0,
      active: true,
    };
    setMembers((prev) => [...prev, newMember]);
    if (cloudHouseholdId && user) {
      void addMemberDoc(cloudHouseholdId, newMember);
    }
    showToast('Roommate added', `${name} joined rotation slot #${nextOrder + 1}.`);
  };

  const unreadAlertsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  const dueAlertCount = useMemo(
    () => evaluateDeadlineAlerts(chores, alertSettings).length,
    [chores, alertSettings],
  );

  if (!inWorkspace) {
    return (
      <LandingPage
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onEnterWorkspace={() => setInWorkspace(true)}
        onSignInGoogle={handleSignInGoogle}
        authLoading={authLoading}
      />
    );
  }

  const navItems: Array<{ id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'space3d', label: '3D Space', icon: Box },
    { id: 'chores', label: 'Chores', icon: CheckSquare },
    { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'alerts', label: 'Alerts', icon: Bell, badge: unreadAlertsCount || dueAlertCount },
  ];

  const activeTabLabel = navItems.find((n) => n.id === activeTab)?.label ?? 'Workspace';

  return (
    <div
      data-testid="workspace-shell"
      data-theme={isDark ? 'dark' : 'light'}
      className="min-h-screen flex bg-[#F7F7F5] dark:bg-[#070709] text-zinc-950 dark:text-zinc-100"
    >
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-zinc-200/85 dark:border-white/[0.08] bg-white dark:bg-[#0C0C10] px-4 py-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <button
              type="button"
              onClick={() => setInWorkspace(false)}
              aria-label="HouseholdChores home"
              className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-zinc-950 dark:text-white font-display cursor-pointer"
            >
              <span className="w-7 h-7 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shrink-0">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
              HouseholdChores
            </button>
          </div>

          <div className="px-2 pb-4 border-b border-zinc-100 dark:border-white/[0.06]">
            <p className="text-xs font-semibold text-zinc-950 dark:text-white truncate">
              {household.name}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono tabular-nums mt-0.5">
              Week {household.weekNumber} · Code {household.inviteCode}
            </p>
          </div>

          <nav aria-label="Workspace sections" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-white dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/80 dark:hover:bg-white/[0.05] hover:text-zinc-950 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="workspace-sidebar-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-white"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-2.5">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`relative z-10 text-[11px] font-mono tabular-nums font-semibold ${
                        active ? 'text-zinc-300 dark:text-zinc-700' : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sidebar Controls: Active Roommate + Firebase Auth + Theme */}
        <div className="space-y-3 pt-4 border-t border-zinc-200/80 dark:border-white/[0.08]">
          <div className="px-1">
            <label htmlFor="active-member-select" className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1.5">
              Acting as roommate
            </label>
            <select
              id="active-member-select"
              value={activeMemberId}
              onChange={(e) => setActiveMemberId(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-medium rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id} className="bg-white dark:bg-zinc-950">
                  {m.name} ({m.role})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-white/[0.22] transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full border border-zinc-200 dark:border-white/[0.1] text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleSignInGoogle}
                className="ms-btn-primary flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-1 truncate">
            {user ? `Cloud sync: ${user.email}` : 'Interactive workspace · Sign in to sync'}
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Context Header (Compact on mobile to obey <= 15% sticky height cap) */}
        <header className="sticky top-0 z-20 h-14 bg-[#F7F7F5]/90 dark:bg-[#070709]/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-white/[0.08] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setInWorkspace(false)}
              aria-label="Back to overview landing page"
              className="lg:hidden w-7 h-7 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-zinc-950 dark:text-white truncate">
                <span className="hidden sm:inline text-zinc-400 dark:text-zinc-500 font-normal">
                  {household.name} /{' '}
                </span>
                {activeTabLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="lg:hidden p-2 rounded-full text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              aria-label="Open alerts and notifications"
              className="relative p-2 rounded-full text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              {unreadAlertsCount > 0 && (
                <span className="absolute top-1 right-1 text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {unreadAlertsCount}
                </span>
              )}
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                setActiveTab('chores');
                setPendingModalRoom('kitchen');
              }}
              className="ms-btn-primary px-4 py-1.5 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer"
            >
              New Chore
            </motion.button>
          </div>
        </header>

        {authError && (
          <div className="mx-4 sm:mx-6 mt-4 px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              aria-label="Dismiss auth message"
              className="p-1 hover:opacity-75 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active View Viewport with Smooth Motion Crossfade */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'space3d' && (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <h1 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
                        3D Household Space &amp; Live Occupancy
                      </h1>
                      <p className="text-sm text-zinc-500 dark:text-zinc-400">
                        Inspect real-time room cleanliness rings, check in as a roommate, and complete room tasks directly.
                      </p>
                    </div>
                    <p className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      Week {household.weekNumber} · {chores.filter((c) => c.status === 'completed').length}/{chores.length} chores complete
                    </p>
                  </div>

                  <Apartment3DView
                    chores={chores}
                    members={members}
                    activeMemberId={activeMemberId}
                    occupancy={occupancy}
                    isDark={isDark}
                    onCompleteChore={handleCompleteChore}
                    onToggleRoomOccupancy={handleToggleRoomOccupancy}
                    onOpenAddChoreForRoom={(roomId) => {
                      setPendingModalRoom(roomId);
                      setActiveTab('chores');
                    }}
                  />
                </div>
              )}

              {activeTab === 'chores' && (
                <ChoresView
                  weekNumber={household.weekNumber}
                  cycleStartIso={household.cycleStartIso}
                  chores={chores}
                  members={members}
                  completions={completions}
                  activeMemberId={activeMemberId}
                  initialModalRoom={pendingModalRoom}
                  onClearInitialModalRoom={() => setPendingModalRoom(null)}
                  onAddChore={handleAddChore}
                  onCompleteChore={handleCompleteChore}
                  onUpdateStatus={handleUpdateChoreStatus}
                  onDeleteChore={handleDeleteChore}
                  onAdvanceMonday={handleAdvanceMonday}
                />
              )}

              {activeTab === 'leaderboard' && (
                <LeaderboardView
                  members={members}
                  activeMemberId={activeMemberId}
                  onSelectActiveMember={(id) => {
                    setActiveMemberId(id);
                    const m = members.find((x) => x.id === id);
                    if (m) showToast('Active roommate switched', `Now acting as ${m.name}.`);
                  }}
                  onAddRoommate={handleAddRoommate}
                />
              )}

              {activeTab === 'analytics' && (
                <AnalyticsView
                  weekNumber={household.weekNumber}
                  chores={chores}
                  members={members}
                  completions={completions}
                  weeklyHistory={INITIAL_WEEKLY_HISTORY}
                  isDark={isDark}
                />
              )}

              {activeTab === 'alerts' && (
                <AlertsView
                  chores={chores}
                  members={members}
                  alertSettings={alertSettings}
                  notifications={notifications}
                  pushPermission={pushPermission}
                  onRequestBrowserPush={handleRequestBrowserPush}
                  onUpdateAlertSettings={handleUpdateAlertSettings}
                  onSendTestAlert={(priority) =>
                    dispatchNotification(
                      `Test ${priority.toUpperCase()} priority alert`,
                      `Reminder channel (${alertSettings.rules[priority].channel}) triggered ${alertSettings.rules[priority].leadMinutes}m threshold test.`,
                      priority,
                    )
                  }
                  onMarkAllRead={() =>
                    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
                  }
                  onCompleteChore={handleCompleteChore}
                  onRemindChore={(chore) => {
                    const assignee = members.find((m) => m.id === chore.assigneeId);
                    dispatchNotification(
                      `Deadline reminder: ${chore.title}`,
                      `Pinged ${assignee?.name ?? 'roommate'} for ${ROOM_MAP[chore.roomId].name} (${chore.priority} priority).`,
                      chore.priority,
                      chore.id,
                      chore.roomId,
                    );
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (56px height; >= 44px tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 dark:bg-[#0C0C10]/95 backdrop-blur-md border-t border-zinc-200/80 dark:border-white/[0.08] grid grid-cols-5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'text-zinc-950 dark:text-white font-semibold'
                  : 'text-zinc-500 dark:text-zinc-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Live Notification Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-18 lg:bottom-6 right-4 sm:right-6 z-50 max-w-sm w-[calc(100vw-2rem)] bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 rounded-2xl px-4 py-3 shadow-2xl border border-white/10 dark:border-zinc-200 flex items-start justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-xs font-bold">{toast.title}</p>
              <p className="text-xs text-zinc-300 dark:text-zinc-600 mt-0.5">{toast.body}</p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss alert toast"
              className="p-1 text-zinc-400 hover:text-white dark:hover:text-zinc-950 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
