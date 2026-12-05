import React, { useMemo } from 'react';
import {
  Bell,
  BellRing,
  Check,
  Clock,
  Moon,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  AlertChannel,
  AlertSettings,
  ChoreItem,
  LiveNotification,
  PriorityLevel,
  Roommate,
} from '../types/chore';
import { ROOM_MAP } from '../data/seedData';
import { evaluateDeadlineAlerts } from '../utils/choreEngine';

interface AlertsViewProps {
  chores: ChoreItem[];
  members: Roommate[];
  alertSettings: AlertSettings;
  notifications: LiveNotification[];
  pushPermission: NotificationPermission | 'unsupported';
  onRequestBrowserPush: () => void;
  onUpdateAlertSettings: (next: AlertSettings) => void;
  onSendTestAlert: (priority: PriorityLevel) => void;
  onMarkAllRead: () => void;
  onCompleteChore: (choreId: string) => void;
  onRemindChore: (chore: ChoreItem) => void;
}

const LEAD_OPTIONS = [
  { minutes: 15, label: '15 minutes before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 360, label: '6 hours before' },
  { minutes: 1440, label: '24 hours before' },
  { minutes: 2880, label: '48 hours before' },
];

const PRIORITY_META: Record<PriorityLevel, { label: string; desc: string; colorClass: string }> = {
  high: {
    label: 'High priority',
    desc: 'Trash, dishes, bathroom deep clean, and urgent shared hygiene.',
    colorClass: 'text-red-600 dark:text-red-400',
  },
  medium: {
    label: 'Medium priority',
    desc: 'Vacuuming, laundry towels, dining table, and fridge checks.',
    colorClass: 'text-amber-600 dark:text-amber-400',
  },
  low: {
    label: 'Low priority',
    desc: 'Plant care, supply restocking, and routine upkeep.',
    colorClass: 'text-slate-600 dark:text-slate-400',
  },
};

export const AlertsView: React.FC<AlertsViewProps> = ({
  chores,
  members,
  alertSettings,
  notifications,
  pushPermission,
  onRequestBrowserPush,
  onUpdateAlertSettings,
  onSendTestAlert,
  onMarkAllRead,
  onCompleteChore,
  onRemindChore,
}) => {
  const upcomingAlerts = useMemo(
    () => evaluateDeadlineAlerts(chores, alertSettings),
    [chores, alertSettings],
  );

  const memberMap = useMemo(() => {
    const map = new Map<string, Roommate>();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const updatePriorityRule = (
    priority: PriorityLevel,
    patch: Partial<{ enabled: boolean; leadMinutes: number; channel: AlertChannel }>,
  ) => {
    onUpdateAlertSettings({
      ...alertSettings,
      rules: {
        ...alertSettings.rules,
        [priority]: {
          ...alertSettings.rules[priority],
          ...patch,
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Header & Push Permission Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-white">
            Push Notifications &amp; Priority Alerts
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Customize deadline reminders for each chore priority and send live push alerts across your household.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSendTestAlert('high')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full border border-zinc-200 dark:border-white/[0.12] bg-white dark:bg-white/[0.04] text-zinc-800 dark:text-zinc-100 hover:border-zinc-400 dark:hover:border-white/[0.24] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Send Test Alert
          </button>
          <button
            type="button"
            onClick={onRequestBrowserPush}
            className="ms-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-full transition-all whitespace-nowrap cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5" />
            {pushPermission === 'granted' ? 'Browser Push Active' : 'Enable Browser Push'}
          </button>
        </div>
      </div>

      {/* Browser Push & Quiet Hours Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-zinc-950 dark:text-white">
                Web Push Delivery
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                {pushPermission === 'granted'
                  ? 'Browser notifications are authorized and active for upcoming deadlines.'
                  : pushPermission === 'denied'
                    ? 'Browser push is blocked in site settings. In-app live alerts remain active.'
                    : 'Allow browser push notifications to get reminded even when this tab is in the background.'}
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 shrink-0 cursor-pointer">
            <input
              type="checkbox"
              checked={alertSettings.browserPushEnabled}
              onChange={(e) => {
                if (e.target.checked && pushPermission !== 'granted') {
                  onRequestBrowserPush();
                } else {
                  onUpdateAlertSettings({
                    ...alertSettings,
                    browserPushEnabled: e.target.checked,
                  });
                }
              }}
              className="w-4 h-4 accent-indigo-500"
            />
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Push</span>
          </label>
        </div>

        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Moon className="w-5 h-5 text-zinc-600 dark:text-zinc-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-zinc-950 dark:text-white">
                Night Quiet Hours (10 PM – 7 AM)
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Silences Low and Medium priority push pings overnight while keeping overdue alerts in your feed.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 shrink-0 cursor-pointer">
            <input
              type="checkbox"
              checked={alertSettings.quietHoursEnabled}
              onChange={(e) =>
                onUpdateAlertSettings({
                  ...alertSettings,
                  quietHoursEnabled: e.target.checked,
                })
              }
              className="w-4 h-4 accent-indigo-500"
            />
            <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Quiet</span>
          </label>
        </div>
      </div>

      {/* Customizable Priority Alert Matrix */}
      <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200/80 dark:border-white/[0.08]">
          <h3 className="text-sm font-bold text-zinc-950 dark:text-white">
            Customizable Alerts by Task Priority
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Set custom deadline lead times and delivery channels for High, Medium, and Low priority chores.
          </p>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
          {(['high', 'medium', 'low'] as PriorityLevel[]).map((prio) => {
            const rule = alertSettings.rules[prio];
            const meta = PRIORITY_META[prio];
            return (
              <div
                key={prio}
                className="p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <input
                      id={`enable-${prio}`}
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => updatePriorityRule(prio, { enabled: e.target.checked })}
                      className="w-4 h-4 accent-indigo-500 cursor-pointer"
                    />
                    <label
                      htmlFor={`enable-${prio}`}
                      className={`text-sm font-bold cursor-pointer ${meta.colorClass}`}
                    >
                      {meta.label}
                    </label>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 pl-6">{meta.desc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pl-6 lg:pl-0">
                  <div className="flex items-center gap-2">
                    <label htmlFor={`lead-${prio}`} className="text-xs text-zinc-500 dark:text-zinc-400">
                      Remind:
                    </label>
                    <select
                      id={`lead-${prio}`}
                      disabled={!rule.enabled}
                      value={rule.leadMinutes}
                      onChange={(e) =>
                        updatePriorityRule(prio, { leadMinutes: Number(e.target.value) })
                      }
                      className="px-3 py-1.5 text-xs rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
                    >
                      {LEAD_OPTIONS.map((opt) => (
                        <option key={opt.minutes} value={opt.minutes} className="bg-white dark:bg-zinc-950">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor={`channel-${prio}`} className="text-xs text-zinc-500 dark:text-zinc-400">
                      Channel:
                    </label>
                    <select
                      id={`channel-${prio}`}
                      disabled={!rule.enabled}
                      value={rule.channel}
                      onChange={(e) =>
                        updatePriorityRule(prio, { channel: e.target.value as AlertChannel })
                      }
                      className="px-3 py-1.5 text-xs rounded-full border border-zinc-200 dark:border-white/[0.1] bg-zinc-50 dark:bg-white/[0.04] text-zinc-900 dark:text-zinc-100 disabled:opacity-50"
                    >
                      <option value="push_and_app" className="bg-white dark:bg-zinc-950">Push + In-App</option>
                      <option value="app_only" className="bg-white dark:bg-zinc-950">In-App Only</option>
                      <option value="muted" className="bg-white dark:bg-zinc-950">Muted</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSendTestAlert(prio)}
                    className="px-3 py-1.5 text-xs font-medium rounded-full border border-zinc-200 dark:border-white/[0.12] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/[0.08] cursor-pointer whitespace-nowrap"
                  >
                    Test {prio}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upcoming Deadline Queue & Live Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Triggered Deadlines */}
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-white/[0.06]">
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Upcoming Deadline Queue
            </h3>
            <span className="text-xs font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
              {upcomingAlerts.length} active
            </span>
          </div>

          {upcomingAlerts.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 py-8 text-center">
              All chores are well ahead of your configured reminder thresholds.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-white/[0.06]">
              {upcomingAlerts.map((item) => {
                const assignee = memberMap.get(item.chore.assigneeId);
                return (
                  <li key={item.chore.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100 truncate">
                        {item.chore.title}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        <span
                          className={
                            item.isOverdue
                              ? 'text-rose-600 dark:text-rose-400 font-semibold'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {item.urgencyLabel}
                        </span>{' '}
                        · {assignee?.name ?? 'Roommate'} · {ROOM_MAP[item.chore.roomId].name} · {item.chore.priority}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRemindChore(item.chore)}
                        className="px-3 py-1.5 text-xs font-medium rounded-full border border-zinc-200 dark:border-white/[0.12] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.08] cursor-pointer"
                      >
                        Ping
                      </button>
                      <button
                        type="button"
                        onClick={() => onCompleteChore(item.chore.id)}
                        aria-label={`Complete ${item.chore.title}`}
                        className="p-2 rounded-full bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Live Notification Feed */}
        <div className="bg-white dark:bg-[#111116] border border-zinc-200/90 dark:border-white/[0.08] rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100 dark:border-white/[0.06]">
            <h3 className="text-sm font-bold text-zinc-950 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              Recent Alerts Feed
            </h3>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Mark all read
            </button>
          </div>

          {notifications.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 py-8 text-center">
              No notifications yet.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100 dark:divide-white/[0.06] max-h-[340px] overflow-y-auto">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`py-3 space-y-1 ${n.read ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                      {n.title}
                    </p>
                    <span className={`text-[11px] capitalize ${PRIORITY_META[n.priority].colorClass}`}>
                      {n.priority}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
