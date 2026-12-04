import React from 'react';
import { db } from '../../lib/database-adapter';
import { formatRelativeTime } from '../../lib/date-utils';
import { NavTab } from '../layout/Sidebar';
import { Activity, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ActivityFeedProps {
  onNavigateTab: (tab: NavTab) => void;
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({ onNavigateTab }) => {
  const { isViewer } = useAuth();
  const auditLogs = db.getAuditLogs().slice(0, 7);

  const getActionBadgeColor = (action: string) => {
    if (action.includes('CREATED') || action.includes('BOOTSTRAP')) return 'text-[#0b1670] dark:text-blue-400';
    if (action.includes('STAGE_CHANGED')) return 'text-blue-600 dark:text-blue-400';
    if (action.includes('PAYMENT')) return 'text-red-600 dark:text-red-400';
    if (action.includes('DOCUMENT')) return 'text-slate-700 dark:text-slate-300';
    if (action.includes('DELETED')) return 'text-red-600 dark:text-red-400';
    return 'text-slate-400';
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
            <Activity size={16} />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
              Live Operational Activity Feed
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Verified chronological operational events & updates
            </p>
          </div>
        </div>
        {!isViewer && (
          <button
            onClick={() => onNavigateTab('audit')}
            className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
          >
            <span>Complete Audit Log</span>
            <ArrowRight size={12} />
          </button>
        )}
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {auditLogs.length === 0 ? (
          <div className="text-center py-6 text-xs text-slate-400">
            No operational activity recorded yet.
          </div>
        ) : (
          auditLogs.map((log) => {
            const colorClass = getActionBadgeColor(log.action);
            return (
              <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`font-mono text-[10px] font-semibold ${colorClass}`}>
                      {log.action}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {log.actor_name}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {log.metadata
                      ? Object.entries(log.metadata)
                          .map(([k, v]) => `${k.replace('_', ' ')}: ${String(v)}`)
                          .join(' | ')
                      : log.resource_type}
                  </div>
                </div>
                <div className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                  {formatRelativeTime(log.created_at)}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
