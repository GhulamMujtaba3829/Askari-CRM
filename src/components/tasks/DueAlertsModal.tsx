import React from 'react';
import { Clock, CheckCircle2, Calendar, User, X, ArrowRight, Trash2 } from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';
import { formatDate } from '../../lib/date-utils';

interface DueAlertsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGoToTasks: () => void;
}

export const DueAlertsModal: React.FC<DueAlertsModalProps> = ({
  isOpen,
  onClose,
  onGoToTasks,
}) => {
  const { addToast } = useNotification();
  if (!isOpen) return null;

  const now = new Date();
  const tasks = db.getTasks().filter((t) => t.status !== 'Completed');
  const clients = db.getClients();

  const overdueTasks = tasks.filter((t) => new Date(t.due_date) < now);
  const urgentTasks = tasks.filter((t) => t.priority === 'Urgent' && new Date(t.due_date) >= now);
  const dueTodayTasks = tasks.filter(
    (t) =>
      t.due_date.startsWith(now.toISOString().split('T')[0]) &&
      new Date(t.due_date) >= now &&
      t.priority !== 'Urgent'
  );

  const allAlertTasks = [...overdueTasks, ...urgentTasks, ...dueTodayTasks];

  const handleComplete = (taskId: string, title: string) => {
    db.updateTaskStatus(taskId, 'Completed', 'Completed from Due Alerts');
    addToast(`Task marked completed: ${title}`, 'success');
  };

  const handleDelete = (taskId: string, title: string) => {
    db.deleteTask(taskId);
    addToast(`Task deleted: ${title}`, 'info');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 z-50 text-xs max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center font-bold">
              <Clock size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  Active Due Alerts &amp; Reminders
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white tabular-nums">
                  {allAlertTasks.length} Alerts
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Tasks requiring immediate follow-up, submission, or verification
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Task List */}
        <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
          {allAlertTasks.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <CheckCircle2 size={36} className="mx-auto text-[#0b1670] dark:text-blue-400 mb-2 opacity-80" />
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                All caught up! No overdue tasks or critical alerts.
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                Your follow-up timeline is completely on schedule.
              </p>
            </div>
          ) : (
            allAlertTasks.map((t) => {
              const isOverdue = new Date(t.due_date) < now;
              const client = clients.find((c) => c.id === t.client_id);
              return (
                <div
                  key={t.id}
                  className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                    isOverdue
                      ? 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-900/50'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          isOverdue
                            ? 'bg-red-600 text-white'
                            : t.priority === 'Urgent'
                            ? 'bg-red-500 text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {isOverdue ? 'Overdue Alert' : t.priority}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white text-xs truncate">
                        {t.title}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                      {client && (
                        <span className="flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                          <User size={12} className="text-red-500" />
                          <span>{client.full_name}</span>
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Calendar size={12} />
                        <span>Due: {formatDate(t.due_date)}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      onClick={() => handleComplete(t.id, t.title)}
                      className="px-3 py-1.5 rounded-xl bg-[#0b1670] hover:bg-[#132294] text-white font-bold text-xs flex items-center gap-1 shadow-xs transition-all"
                      title="Mark task as finished"
                    >
                      <CheckCircle2 size={13} />
                      <span>Complete</span>
                    </button>
                    <button
                      onClick={() => handleDelete(t.id, t.title)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      title="Delete task"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <button
            onClick={() => {
              onClose();
              onGoToTasks();
            }}
            className="flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700 transition-colors"
          >
            <span>Open Tasks &amp; Reminders Manager</span>
            <ArrowRight size={14} />
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold text-slate-700 dark:text-slate-300 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
