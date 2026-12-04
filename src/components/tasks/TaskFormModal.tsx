import React, { useState, useEffect } from 'react';
import { X, Check, Bell } from 'lucide-react';
import { TaskRecord, ClientPriority, TaskStatus } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface TaskFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskToEdit?: TaskRecord | null;
  onSaved: (task: TaskRecord) => void;
}

function toLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const TaskFormModal: React.FC<TaskFormModalProps> = ({
  isOpen,
  onClose,
  taskToEdit,
  onSaved,
}) => {
  const { addToast } = useNotification();
  const clients = db.getClients();
  const applications = db.getApplications();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [clientId, setClientId] = useState('');
  const [applicationId, setApplicationId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<ClientPriority>('Normal');
  const [status, setStatus] = useState<TaskStatus>('Pending');
  const [reminderMinutes, setReminderMinutes] = useState<number>(60);

  const minDateTimeLocal = `${new Date().toISOString().split('T')[0]}T00:00`;

  useEffect(() => {
    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setDescription(taskToEdit.description || '');
      setClientId(taskToEdit.client_id || '');
      setApplicationId(taskToEdit.application_id || '');
      setDueDate(toLocalDateTimeInput(taskToEdit.due_date));
      setPriority(taskToEdit.priority);
      setStatus(taskToEdit.status);
      setReminderMinutes(taskToEdit.reminder_minutes || 60);
    } else {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(10, 0, 0, 0);

      setTitle('');
      setDescription('');
      setClientId('');
      setApplicationId('');
      setDueDate(toLocalDateTimeInput(tomorrow.toISOString()));
      setPriority('Normal');
      setStatus('Pending');
      setReminderMinutes(60);
    }
  }, [taskToEdit, isOpen]);

  if (!isOpen) return null;

  const clientApps = applications.filter((a) => a.client_id === clientId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !dueDate) {
      addToast('Please enter task title and due date.', 'error');
      return;
    }

    if (taskToEdit) {
      const updated = db.updateTask(taskToEdit.id, {
        title: title.trim(),
        description: description.trim() || undefined,
        client_id: clientId || undefined,
        application_id: applicationId || undefined,
        due_date: new Date(dueDate).toISOString(),
        priority,
        status,
        reminder_minutes: reminderMinutes,
      });
      if (updated) {
        addToast(`Task updated: ${updated.title}`, 'success');
        onSaved(updated);
        onClose();
      }
      return;
    }

    const created = db.createTask({
      title: title.trim(),
      description: description.trim() || undefined,
      client_id: clientId || undefined,
      application_id: applicationId || undefined,
      assigned_to: db.getCurrentUserId(),
      due_date: new Date(dueDate).toISOString(),
      priority,
      status: 'Pending',
      reminder_minutes: reminderMinutes,
      reminder_dismissed: false,
    });

    addToast(`Task & reminder scheduled: ${created.title}`, 'success');
    onSaved(created);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <Bell size={16} />
            </div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {taskToEdit ? 'Edit Task & Reminder' : 'Schedule Task & Set Reminder'}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Task Action Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Call client to verify bank statement translation..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Instructions &amp; Context
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed action points..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Linked Client (Optional)
              </label>
              <select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setApplicationId('');
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                <option value="">None</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.full_name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Linked Visa Case
              </label>
              <select
                value={applicationId}
                onChange={(e) => setApplicationId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                <option value="">None</option>
                {clientApps.map((a) => (
                  <option key={a.id} value={a.id}>{a.application_ref} ({a.destination_country})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ClientPriority)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            {taskToEdit && (
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            )}

            <div className={taskToEdit ? '' : 'sm:col-span-2'}>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Due Date &amp; Time *
              </label>
              <input
                type="datetime-local"
                required
                min={!taskToEdit ? minDateTimeLocal : undefined}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Task Reminder Trigger
            </label>
            <select
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            >
              <option value={15}>15 minutes before deadline</option>
              <option value={30}>30 minutes before deadline</option>
              <option value={60}>1 hour before deadline</option>
              <option value={120}>2 hours before deadline</option>
              <option value={1440}>1 day (24 hours) before deadline</option>
            </select>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5 transition-all shadow-sm shadow-red-600/20"
            >
              <Check size={14} />
              <span>{taskToEdit ? 'Save Task' : 'Schedule Task'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
