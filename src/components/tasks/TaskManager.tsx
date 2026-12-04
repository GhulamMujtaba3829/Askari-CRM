import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Edit,
  Bell,
  BellRing,
} from 'lucide-react';
import { TaskRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDateTime } from '../../lib/date-utils';
import { useNotification } from '../../context/NotificationContext';
import { TaskFormModal } from './TaskFormModal';

export const TaskManager: React.FC = () => {
  const { addToast } = useNotification();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<TaskRecord | null>(null);
  const [completingTask, setCompletingTask] = useState<TaskRecord | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState('');
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);

  const tasks = db.getTasks();
  const now = new Date();

  // Active task reminders (due in < 24h or overdue)
  const activeReminders = useMemo(() => {
    return tasks.filter((t) => {
      if (t.status === 'Completed' || t.reminder_dismissed) return false;
      const due = new Date(t.due_date).getTime();
      const diffMs = due - now.getTime();
      return diffMs < 24 * 60 * 60 * 1000;
    });
  }, [tasks, now]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const client = t.client_id ? db.getClientById(t.client_id) : undefined;
      const clientName = client ? client.full_name.toLowerCase() : '';

      const matchesSearch =
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        (t.description && t.description.toLowerCase().includes(search.toLowerCase())) ||
        clientName.includes(search.toLowerCase());

      const isOverdue = t.status !== 'Completed' && new Date(t.due_date) < now;

      let matchesStatus = true;
      if (statusFilter === 'Overdue') {
        matchesStatus = isOverdue;
      } else if (statusFilter !== 'all') {
        matchesStatus = t.status === statusFilter;
      }

      return matchesSearch && matchesStatus;
    });
  }, [tasks, search, statusFilter, now]);

  const handleCompleteTask = () => {
    if (!completingTask) return;
    const updated = db.updateTaskStatus(completingTask.id, 'Completed', outcomeNotes);
    if (updated) {
      addToast('Task marked completed with outcome logged.', 'success');
      setCompletingTask(null);
      setOutcomeNotes('');
    }
  };

  const handleDeleteTask = (id: string) => {
    const success = db.deleteTask(id);
    if (success) {
      addToast('Task deleted successfully.', 'info');
      setDeletingTaskId(null);
    }
  };

  const handleDismissReminder = (id: string) => {
    db.dismissTaskReminder(id);
    addToast('Reminder acknowledged & dismissed.', 'info');
  };

  return (
    <div className="space-y-4">
      {/* Active Task Reminders Banner */}
      {activeReminders.length > 0 && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-red-800 dark:text-red-200">
              <BellRing size={16} className="text-red-600 dark:text-red-400" />
              <span>Active Task Reminders &amp; Deadlines ({activeReminders.length})</span>
            </div>
            <span className="text-[11px] text-red-600 dark:text-red-400 font-semibold">Immediate attention needed</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
            {activeReminders.slice(0, 4).map((rem) => {
              const isOverdue = new Date(rem.due_date) < now;
              return (
                <div
                  key={rem.id}
                  className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-red-100 dark:border-red-900/50 flex items-center justify-between text-xs gap-2"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{rem.title}</div>
                    <div className="text-[10px] text-red-600 dark:text-red-400 font-semibold">
                      {isOverdue ? 'Overdue Deadline' : 'Approaching'}: {formatDateTime(rem.due_date)}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDismissReminder(rem.id)}
                    className="p-1 rounded-lg text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 text-[10px] border border-slate-200 dark:border-slate-700 px-2 font-medium shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Top Filter and Actions */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, follow-up actions, instructions..."
              className="w-full pl-10 pr-3.5 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setTaskToEdit(null);
                setIsFormOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm shadow-red-600/20"
            >
              <Plus size={14} />
              <span>Schedule Task</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mr-1">
            <Filter size={13} />
            <span className="text-[11px] font-bold uppercase tracking-wider">Filters:</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Task Statuses</option>
            <option value="Pending">Pending</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Overdue">Overdue Items</option>
          </select>

          <div className="ml-auto text-[11px] text-slate-400 font-medium tabular-nums">
            {filteredTasks.length} scheduled tasks
          </div>
        </div>
      </div>

      {/* Task List Cards */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400 text-xs">
            No tasks found matching criteria.
          </div>
        ) : (
          filteredTasks.map((task) => {
            const client = task.client_id ? db.getClientById(task.client_id) : undefined;
            const isOverdue = task.status !== 'Completed' && new Date(task.due_date) < now;

            return (
              <div
                key={task.id}
                className={`p-4 sm:p-5 rounded-2xl border transition-all bg-white dark:bg-slate-900 ${
                  isOverdue
                    ? 'border-red-300 dark:border-red-800 bg-red-50/30 dark:bg-red-950/20'
                    : task.status === 'Completed'
                    ? 'border-slate-200 dark:border-slate-800 opacity-80'
                    : 'border-slate-200/90 dark:border-slate-800 shadow-xs'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs font-bold ${task.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {task.title}
                      </span>
                      {isOverdue && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-red-600 text-white flex items-center gap-1">
                          <AlertTriangle size={11} /> Overdue
                        </span>
                      )}
                      <span className={`text-[11px] font-bold ${
                        task.priority === 'Urgent'
                          ? 'text-red-600'
                          : task.priority === 'High'
                          ? 'text-orange-600'
                          : 'text-slate-500'
                      }`}>
                        · {task.priority} Priority
                      </span>
                      {task.reminder_minutes && (
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Bell size={11} /> Reminder: {task.reminder_minutes}m before
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {task.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1">
                      {client && (
                        <span>Client: <strong className="text-slate-800 dark:text-slate-200">{client.full_name}</strong></span>
                      )}
                      <span>Deadline: <strong className={isOverdue ? 'text-red-600 font-bold' : 'text-slate-700 dark:text-slate-300'}>{formatDateTime(task.due_date)}</strong></span>
                    </div>

                    {task.outcome_notes && (
                      <div className="mt-2 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs text-[#0b1670] dark:text-blue-300">
                        <strong>Outcome Recorded:</strong> {task.outcome_notes}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {task.status !== 'Completed' ? (
                      <button
                        onClick={() => setCompletingTask(task)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0b1670] hover:bg-[#132294] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs"
                      >
                        <CheckCircle2 size={13} />
                        <span>Complete</span>
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-[#0b1670] dark:text-blue-400 flex items-center gap-1 mr-1">
                        <CheckCircle2 size={14} /> Completed
                      </span>
                    )}

                    <button
                      onClick={() => {
                        setTaskToEdit(task);
                        setIsFormOpen(true);
                      }}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Edit task"
                    >
                      <Edit size={15} />
                    </button>

                    <button
                      onClick={() => setDeletingTaskId(task.id)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      title="Delete task"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingTaskId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingTaskId(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Confirm Delete Task</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to permanently delete this task?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingTaskId(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDeleteTask(deletingTaskId)}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Outcome Logging Modal */}
      {completingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={() => setCompletingTask(null)} />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-1">
              Record Follow-up Outcome
            </h3>
            <p className="text-slate-500 mb-3">
              Task: "{completingTask.title}". Record call findings, client decision, or next milestones.
            </p>

            <textarea
              rows={3}
              value={outcomeNotes}
              onChange={(e) => setOutcomeNotes(e.target.value)}
              placeholder="e.g. Spoke with client, confirmed wire transfer, booked appointment slot..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white mb-4 focus:outline-none focus:border-red-600"
            />

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setCompletingTask(null)}
                className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleCompleteTask}
                className="px-4 py-2 rounded-xl bg-[#0b1670] hover:bg-[#132294] font-bold text-white"
              >
                Save &amp; Mark Done
              </button>
            </div>
          </div>
        </div>
      )}

      <TaskFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setTaskToEdit(null);
        }}
        taskToEdit={taskToEdit}
        onSaved={() => {}}
      />
    </div>
  );
};
