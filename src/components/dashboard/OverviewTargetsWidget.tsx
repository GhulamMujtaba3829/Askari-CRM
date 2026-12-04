import React, { useState } from 'react';
import { Target, ArrowRight, Plus, CheckCircle2, AlertTriangle, TrendingUp } from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { formatCurrency } from '../../lib/date-utils';
import { PerformanceTargetRecord } from '../../types/crm';
import { NavTab } from '../layout/Sidebar';
import { TargetFormModal } from '../performance/TargetFormModal';
import { useAuth } from '../../context/AuthContext';

interface OverviewTargetsWidgetProps {
  onNavigateTab: (tab: NavTab) => void;
}

export const OverviewTargetsWidget: React.FC<OverviewTargetsWidgetProps> = ({ onNavigateTab }) => {
  const { isViewer } = useAuth();
  const [isNewTargetOpen, setIsNewTargetOpen] = useState(false);
  const targets = db.getTargets();

  const items = targets.map((t) => ({
    target: t,
    progress: db.computeTargetProgress(t),
  }));

  const overallAttainment =
    items.length > 0
      ? Math.round(items.reduce((sum, x) => sum + Math.min(100, x.progress.percentage), 0) / items.length)
      : 0;

  const formatMetric = (val: number, unit: PerformanceTargetRecord['unit']) => {
    if (unit === 'PKR' || unit === 'USD') return formatCurrency(val, unit);
    return `${val.toLocaleString()} ${unit}`;
  };

  return (
    <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400">
            <Target size={18} />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              Personal Performance &amp; Target Record
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Overall goal attainment: <strong className="text-[#0b1670] dark:text-blue-400 tabular-nums">{overallAttainment}%</strong> across {items.length} active targets
            </p>
          </div>
        </div>

        {!isViewer && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsNewTargetOpen(true)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0b1670] text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors"
            >
              <Plus size={13} />
              <span>Add Target</span>
            </button>
            <button
              onClick={() => onNavigateTab('performance')}
              className="text-xs font-bold text-[#0b1670] dark:text-blue-400 hover:underline flex items-center gap-1 px-2 py-1.5"
            >
              <span>Manage Targets</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          {isViewer
            ? 'No performance targets have been recorded yet.'
            : 'No performance targets added yet. Click “Add Target” to track your revenue, approvals, or case goals.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {items.slice(0, 4).map(({ target, progress }) => {
            const barWidth = Math.min(100, progress.percentage);
            const isAtRisk = progress.status === 'At Risk';
            return (
              <div
                key={target.id}
                onClick={() => !isViewer && onNavigateTab('performance')}
                className={`p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 transition-all space-y-2.5 ${
                  isViewer ? '' : 'hover:border-[#0b1670] dark:hover:border-blue-500 cursor-pointer'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                      {target.period_label}
                    </div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white line-clamp-1">
                      {target.title}
                    </h4>
                  </div>
                  <span
                    className={`shrink-0 ${
                      isAtRisk
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-[#0b1670] dark:text-blue-400'
                    }`}
                    title={progress.status}
                  >
                    {progress.status === 'Achieved' ? (
                      <CheckCircle2 size={14} />
                    ) : isAtRisk ? (
                      <AlertTriangle size={14} />
                    ) : (
                      <TrendingUp size={14} />
                    )}
                  </span>
                </div>

                <div className="flex items-baseline justify-between text-xs tabular-nums">
                  <span className="font-black text-slate-900 dark:text-white">
                    {formatMetric(progress.achieved, target.unit)}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    / {formatMetric(target.target_value, target.unit)}
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isAtRisk ? 'bg-red-600' : 'bg-[#0b1670] dark:bg-blue-500'
                    }`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] font-semibold tabular-nums">
                  <span className={isAtRisk ? 'text-red-600 dark:text-red-400' : 'text-[#0b1670] dark:text-blue-400'}>
                    {progress.percentage}% achieved
                  </span>
                  <span className="text-slate-400">{progress.status}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!isViewer && (
        <TargetFormModal
          isOpen={isNewTargetOpen}
          onClose={() => setIsNewTargetOpen(false)}
          onSaved={() => {}}
        />
      )}
    </div>
  );
};
