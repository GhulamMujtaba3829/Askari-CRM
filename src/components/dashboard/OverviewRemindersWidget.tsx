import React, { useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Trash2,
  ArrowRight,
  UserPlus,
  FilePlus,
  CheckSquare,
  X,
  AlertTriangle,
  PhoneCall,
  FileCheck2,
} from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { formatDateTime } from '../../lib/date-utils';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { NavTab } from '../layout/Sidebar';

interface OverviewRemindersWidgetProps {
  onNavigateTab: (tab: NavTab) => void;
  onOpenNewInquiry: () => void;
  onOpenNewClient: () => void;
  onOpenNewApplication: () => void;
  onScheduleTask: () => void;
}

export const OverviewRemindersWidget: React.FC<OverviewRemindersWidgetProps> = ({
  onNavigateTab,
  onOpenNewInquiry,
  onOpenNewClient,
  onOpenNewApplication,
  onScheduleTask,
}) => {
  const { currentUser, isViewer } = useAuth();
  const { addToast } = useNotification();
  const [taskToDelete, setTaskToDelete] = useState<{ id: string; title: string } | null>(null);

  const tasks = db.getTasks();
  const now = new Date();

  // Tasks due in < 48 hours or overdue
  const urgentTasks = tasks.filter((t) => {
    if (t.status === 'Completed' || t.reminder_dismissed) return false;
    const due = new Date(t.due_date).getTime();
    const diff = due - now.getTime();
    return diff < 48 * 60 * 60 * 1000;
  });

  const handleComplete = (id: string, title: string) => {
    if (isViewer) return;
    db.updateTaskStatus(id, 'Completed', 'Completed via Overview Dashboard');
    addToast(`Task "${title}" marked as completed.`, 'success');
  };

  const confirmDeleteTask = () => {
    if (isViewer || !taskToDelete) return;
    db.deleteTask(taskToDelete.id);
    addToast(`Task "${taskToDelete.title}" deleted successfully.`, 'info');
    setTaskToDelete(null);
  };

  const todayStr = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(now);

  return (
    <div className="space-y-4 font-sans">
      {/* Executive Welcome & Quick Action Bar */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">
              {todayStr}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-[11px] font-semibold text-slate-500">
              {isViewer ? 'Read-Only Executive View' : 'Live Operations'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mt-1">
            Welcome back, {currentUser.full_name}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isViewer
              ? 'View live KPIs, target records, pipeline analytics, and download Daily CEO Reports'
              : 'Personal Operations Portal · Client Cases, Follow-ups & Revenue Summary'}
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          {!isViewer && (
            <>
              <button
                onClick={onOpenNewInquiry}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#0b1670] hover:bg-[#132294] text-white font-bold text-xs shadow-sm transition-all whitespace-nowrap"
              >
                <PhoneCall size={14} />
                <span>Log Inquiry</span>
              </button>

              <button
                onClick={onOpenNewClient}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-md shadow-red-600/20 transition-all hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap"
              >
                <UserPlus size={14} />
                <span>Register Client</span>
              </button>

              <button
                onClick={onOpenNewApplication}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-red-300 text-slate-800 dark:text-slate-200 font-bold text-xs hover:bg-red-50/50 dark:hover:bg-red-950/30 transition-all whitespace-nowrap"
              >
                <FilePlus size={14} />
                <span>New Visa Case</span>
              </button>

              <button
                onClick={onScheduleTask}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-red-300 text-slate-800 dark:text-slate-200 font-bold text-xs hover:bg-red-50/50 dark:hover:bg-red-950/30 transition-all whitespace-nowrap"
              >
                <CheckSquare size={14} />
                <span>Add Task</span>
              </button>
            </>
          )}

          <button
            onClick={() => onNavigateTab('daily_report')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
              isViewer
                ? 'bg-[#0b1670] hover:bg-[#132294] text-white shadow-sm'
                : 'border border-blue-200 dark:border-blue-800 text-[#0b1670] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40'
            }`}
          >
            <FileCheck2 size={14} />
            <span>{isViewer ? 'View & Download Daily Report' : 'Daily CEO Report'}</span>
          </button>
        </div>
      </div>

      {/* Task Reminders & Deadlines Box */}
      {urgentTasks.length > 0 && (
        <div className="p-4 sm:p-5 rounded-3xl bg-red-50/80 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-xs font-bold text-red-900 dark:text-red-200">
              <span className="p-1.5 rounded-lg bg-red-600 text-white">
                <BellRing size={14} />
              </span>
              <span>Task Reminders & Priority Deadlines ({urgentTasks.length} Pending)</span>
            </div>
            {!isViewer && (
              <button
                onClick={() => onNavigateTab('tasks')}
                className="text-xs font-bold text-red-600 hover:text-red-700 dark:text-red-400 flex items-center gap-1"
              >
                <span>View All Tasks</span>
                <ArrowRight size={13} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {urgentTasks.slice(0, 3).map((task) => {
              const isOverdue = new Date(task.due_date) < now;
              const client = task.client_id ? db.getClientById(task.client_id) : undefined;

              return (
                <div
                  key={task.id}
                  className="p-3 rounded-2xl bg-white dark:bg-slate-900 border border-red-100 dark:border-red-900/40 shadow-xs flex flex-col justify-between text-xs space-y-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                          isOverdue
                            ? 'bg-red-600 text-white'
                            : 'bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/50 dark:text-red-300 dark:border-red-900/50'
                        }`}
                      >
                        {isOverdue ? 'Overdue Deadline' : 'Approaching'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium tabular-nums">
                        {formatDateTime(task.due_date)}
                      </span>
                    </div>

                    <h4 className="font-bold text-slate-900 dark:text-white line-clamp-1">
                      {task.title}
                    </h4>
                    {client && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Client: {client.full_name}
                      </p>
                    )}
                  </div>

                  {!isViewer && (
                    <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <button
                        onClick={() => handleComplete(task.id, task.title)}
                        className="px-2.5 py-1 rounded-lg bg-[#0b1670] hover:bg-[#132294] text-white font-semibold text-[11px] flex items-center gap-1 shadow-xs"
                        title="Mark as completed"
                      >
                        <CheckCircle2 size={12} />
                        <span>Complete</span>
                      </button>
                      <button
                        onClick={() => setTaskToDelete({ id: task.id, title: task.title })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        title="Delete task"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Delete Task Confirmation Modal (Owner only) */}
      {!isViewer && taskToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={() => setTaskToDelete(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600">
                  <AlertTriangle size={18} />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Delete Task</h3>
              </div>
              <button
                onClick={() => setTaskToDelete(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Permanently delete task <strong className="text-slate-900 dark:text-white">{taskToDelete.title}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setTaskToDelete(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={confirmDeleteTask}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs"
              >
                Delete Task
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
