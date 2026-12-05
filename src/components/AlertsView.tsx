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
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Push Notifications &amp; Priority Alerts
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Customize deadline reminders for each chore priority and send live push alerts across your household.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onSendTestAlert('high')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            Send Test Alert
          </button>
          <button
            type="button"
            onClick={onRequestBrowserPush}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5" />
            {pushPermission === 'granted' ? 'Browser Push Active' : 'Enable Browser Push'}
          </button>
        </div>
      </div>

      {/* Browser Push & Quiet Hours Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Web Push Delivery
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
              className="w-4 h-4 accent-blue-600"
            />
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Push</span>
          </label>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Moon className="w-5 h-5 text-slate-600 dark:text-slate-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Night Quiet Hours (10 PM – 7 AM)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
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
              className="w-4 h-4 accent-blue-600"
            />
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Quiet</span>
          </label>
        </div>
      </div>

      {/* Customizable Priority Alert Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Customizable Alerts by Task Priority
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Set custom deadline lead times and delivery channels for High, Medium, and Low priority chores.
          </p>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {(['high', 'medium', 'low'] as PriorityLevel[]).map((prio) => {
            const rule = alertSettings.rules[prio];
            const meta = PRIORITY_META[prio];
            return (
              <div
                key={prio}
                className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <input
                      id={`enable-${prio}`}
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) => updatePriorityRule(prio, { enabled: e.target.checked })}
                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                    />
                    <label
                      htmlFor={`enable-${prio}`}
                      className={`text-sm font-bold cursor-pointer ${meta.colorClass}`}
                    >
                      {meta.label}
                    </label>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 pl-6">{meta.desc}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pl-6 lg:pl-0">
                  <div className="flex items-center gap-2">
                    <label htmlFor={`lead-${prio}`} className="text-xs text-slate-500 dark:text-slate-400">
                      Remind:
                    </label>
                    <select
                      id={`lead-${prio}`}
                      disabled={!rule.enabled}
                      value={rule.leadMinutes}
                      onChange={(e) =>
                        updatePriorityRule(prio, { leadMinutes: Number(e.target.value) })
                      }
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                    >
                      {LEAD_OPTIONS.map((opt) => (
                        <option key={opt.minutes} value={opt.minutes}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <label htmlFor={`channel-${prio}`} className="text-xs text-slate-500 dark:text-slate-400">
                      Channel:
                    </label>
                    <select
                      id={`channel-${prio}`}
                      disabled={!rule.enabled}
                      value={rule.channel}
                      onChange={(e) =>
                        updatePriorityRule(prio, { channel: e.target.value as AlertChannel })
                      }
                      className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 disabled:opacity-50"
                    >
                      <option value="push_and_app">Push + In-App</option>
                      <option value="app_only">In-App Only</option>
                      <option value="muted">Muted</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSendTestAlert(prio)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Upcoming Deadline Queue
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {upcomingAlerts.length} active
            </span>
          </div>

          {upcomingAlerts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              All chores are well ahead of your configured reminder thresholds.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {upcomingAlerts.map((item) => {
                const assignee = memberMap.get(item.chore.assigneeId);
                return (
                  <li key={item.chore.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.chore.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span
                          className={
                            item.isOverdue
                              ? 'text-red-600 dark:text-red-400 font-semibold'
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
                        className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        Ping
                      </button>
                      <button
                        type="button"
                        onClick={() => onCompleteChore(item.chore.id)}
                        aria-label={`Complete ${item.chore.title}`}
                        className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Recent Alerts Feed
            </h3>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
            >
              Mark all read
            </button>
          </div>

          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No notifications yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[340px] overflow-y-auto">
              {notifications.map((n) => (
                <li
                  key={n.id}
                  className={`py-3 space-y-1 ${n.read ? 'opacity-70' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {n.title}
                    </p>
                    <span className={`text-[11px] capitalize ${PRIORITY_META[n.priority].colorClass}`}>
                      {n.priority}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
