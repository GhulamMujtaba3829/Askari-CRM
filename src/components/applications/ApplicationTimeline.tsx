import React from 'react';
import { TimelineEvent } from '../../types/crm';
import { formatDateTime } from '../../lib/date-utils';
import { CheckCircle2, Clock, ArrowRight } from 'lucide-react';

interface ApplicationTimelineProps {
  events: TimelineEvent[];
}

export const ApplicationTimeline: React.FC<ApplicationTimelineProps> = ({ events }) => {
  if (events.length === 0) {
    return (
      <div className="py-6 text-center text-xs text-slate-400">
        No case progression milestones recorded yet.
      </div>
    );
  }

  return (
    <div className="relative pl-6 space-y-5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
      {events.map((evt, idx) => (
        <div key={evt.id} className="relative group">
          {/* Node marker */}
          <div className="absolute -left-6 top-1 w-4 h-4 rounded-full bg-amber-500 border-2 border-white dark:border-slate-900 flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                {evt.from_stage && (
                  <>
                    <span className="text-slate-500 font-normal">{evt.from_stage}</span>
                    <ArrowRight size={12} className="text-slate-400" />
                  </>
                )}
                <span className="text-amber-600 dark:text-amber-400">{evt.to_stage}</span>
              </div>
              <span className="text-[10px] text-slate-400 whitespace-nowrap">
                {formatDateTime(evt.created_at)}
              </span>
            </div>

            {evt.note && (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {evt.note}
              </p>
            )}

            <div className="mt-2 text-[10px] text-slate-400 flex items-center gap-1">
              <span>Updated by:</span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {evt.changer_name || 'System Operator'}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
