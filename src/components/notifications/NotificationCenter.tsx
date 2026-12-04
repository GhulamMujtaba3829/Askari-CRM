import React from 'react';
import { Check } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { formatDateTime } from '../../lib/date-utils';
import { NavTab } from '../layout/Sidebar';

interface NotificationCenterProps {
  onNavigateTab: (tab: NavTab) => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({ onNavigateTab }) => {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotification();

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Operational Notification Log ({unreadCount} unread)
          </h3>
          <p className="text-xs text-slate-500">
            Case milestones, impending task deadlines, and administrative alerts
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300"
          >
            <Check size={14} />
            <span>Mark All as Read</span>
          </button>
        )}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center text-xs text-slate-400">
            No system notifications recorded.
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                markAsRead(n.id);
                if (n.link) onNavigateTab(n.link as NavTab);
              }}
              className={`p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors text-xs ${
                n.is_read
                  ? 'bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-50/50 dark:hover:bg-slate-800/20'
                  : 'bg-red-500/5 hover:bg-red-500/10 font-medium text-slate-900 dark:text-white'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.is_read && (
                    <span className="w-2 h-2 rounded-full bg-red-600 shrink-0" />
                  )}
                  <span className="font-bold">{n.title}</span>
                  <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    {n.notification_type}
                  </span>
                </div>
                <p className="text-slate-500 dark:text-slate-400 leading-relaxed text-[11px]">
                  {n.message}
                </p>
              </div>

              <div className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                {formatDateTime(n.created_at)}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
