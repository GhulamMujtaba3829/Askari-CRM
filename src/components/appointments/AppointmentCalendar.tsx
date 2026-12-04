import React, { useState } from 'react';
import { Plus, Clock, Video, MapPin, Check, X, Phone, Edit, Trash2, CheckCircle2 } from 'lucide-react';
import { AppointmentRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDateTime } from '../../lib/date-utils';
import { useNotification } from '../../context/NotificationContext';

function toLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const AppointmentCalendar: React.FC = () => {
  const { addToast } = useNotification();
  const appointments = db.getAppointments();
  const clients = db.getClients();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingApt, setEditingApt] = useState<AppointmentRecord | null>(null);
  const [deletingApt, setDeletingApt] = useState<AppointmentRecord | null>(null);

  const [title, setTitle] = useState('');
  const [clientId, setClientId] = useState(clients[0]?.id || '');
  const [scheduledAt, setScheduledAt] = useState('');
  const [duration, setDuration] = useState(45);
  const [mode, setMode] = useState<'In-Person' | 'Video Call' | 'Phone Call'>('Video Call');
  const [status, setStatus] = useState<AppointmentRecord['status']>('Scheduled');
  const [meetingLink, setMeetingLink] = useState('https://meet.google.com/vis-cons-2026');
  const [location, setLocation] = useState('Executive Room 3B, Head Office');
  const [notes, setNotes] = useState('');

  const minDateTimeLocal = `${new Date().toISOString().split('T')[0]}T00:00`;

  const openNewModal = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(11, 0, 0, 0);

    setEditingApt(null);
    setTitle('');
    setClientId(clients[0]?.id || '');
    setScheduledAt(toLocalDateTimeInput(tomorrow.toISOString()));
    setDuration(45);
    setMode('Video Call');
    setStatus('Scheduled');
    setMeetingLink('https://meet.google.com/vis-cons-2026');
    setLocation('Executive Room 3B, Head Office');
    setNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (apt: AppointmentRecord) => {
    setEditingApt(apt);
    setTitle(apt.title);
    setClientId(apt.client_id);
    setScheduledAt(toLocalDateTimeInput(apt.scheduled_at));
    setDuration(apt.duration_minutes);
    setMode(apt.meeting_mode);
    setStatus(apt.status);
    setMeetingLink(apt.meeting_link || 'https://meet.google.com/vis-cons-2026');
    setLocation(apt.location || 'Executive Room 3B, Head Office');
    setNotes(apt.notes || '');
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !scheduledAt || !clientId) {
      addToast('Please fill required meeting fields.', 'error');
      return;
    }

    if (editingApt) {
      db.updateAppointment(editingApt.id, {
        title: title.trim(),
        client_id: clientId,
        scheduled_at: new Date(scheduledAt).toISOString(),
        duration_minutes: Number(duration),
        meeting_mode: mode,
        status,
        meeting_link: mode === 'Video Call' ? meetingLink : undefined,
        location: mode === 'In-Person' ? location : undefined,
        notes,
      });
      addToast(`Appointment "${title.trim()}" updated.`, 'success');
      setIsModalOpen(false);
      setEditingApt(null);
      return;
    }

    const created = db.createAppointment({
      title: title.trim(),
      client_id: clientId,
      staff_id: db.getCurrentUserId(),
      scheduled_at: new Date(scheduledAt).toISOString(),
      duration_minutes: Number(duration),
      meeting_mode: mode,
      meeting_link: mode === 'Video Call' ? meetingLink : undefined,
      location: mode === 'In-Person' ? location : undefined,
      status: 'Scheduled',
      notes,
    });

    addToast(`Consultation session scheduled: ${created.title}`, 'success');
    setIsModalOpen(false);
    setTitle('');
  };

  const handleConfirmDelete = () => {
    if (!deletingApt) return;
    db.deleteAppointment(deletingApt.id);
    addToast(`Appointment "${deletingApt.title}" deleted.`, 'info');
    setDeletingApt(null);
  };

  return (
    <div className="space-y-4">
      {/* Action Header */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Client Consultations &amp; Interview Sessions
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pre-biometrics briefings, mock embassy interviews &amp; visa assessments
          </p>
        </div>

        <button
          onClick={openNewModal}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors shadow-sm shadow-red-600/20"
        >
          <Plus size={14} />
          <span>Book Consultation</span>
        </button>
      </div>

      {/* Appointment Grid */}
      {appointments.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400">
          No appointments scheduled yet. Click "Book Consultation" to add one.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {appointments.map((apt) => {
            const client = db.getClientById(apt.client_id);

            return (
              <div
                key={apt.id}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                      {apt.title}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${
                        apt.status === 'Completed'
                          ? 'bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-300'
                          : apt.status === 'Cancelled'
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {apt.status}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                      <Clock size={13} className="text-red-600 shrink-0" />
                      <span>{formatDateTime(apt.scheduled_at)} ({apt.duration_minutes} mins)</span>
                    </div>

                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      {apt.meeting_mode === 'Video Call' ? (
                        <Video size={13} className="text-blue-500 shrink-0" />
                      ) : apt.meeting_mode === 'In-Person' ? (
                        <MapPin size={13} className="text-[#0b1670] dark:text-blue-400 shrink-0" />
                      ) : (
                        <Phone size={13} className="text-red-500 shrink-0" />
                      )}
                      <span>{apt.meeting_mode}</span>
                    </div>

                    {apt.meeting_link && (
                      <div className="text-[11px] text-red-600 dark:text-red-400 truncate font-mono">
                        {apt.meeting_link}
                      </div>
                    )}

                    {apt.location && (
                      <div className="text-[11px] text-slate-500 truncate">
                        {apt.location}
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                      Client: <strong className="text-slate-800 dark:text-slate-200">{client ? client.full_name : 'N/A'}</strong>
                    </div>
                  </div>
                </div>

                {apt.notes && (
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/40 text-[11px] text-slate-500">
                    {apt.notes}
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  {apt.status !== 'Completed' ? (
                    <button
                      onClick={() => {
                        db.updateAppointment(apt.id, { status: 'Completed' });
                        addToast(`Marked "${apt.title}" as completed.`, 'success');
                      }}
                      className="text-[11px] font-semibold text-[#0b1670] dark:text-blue-400 hover:text-blue-700 flex items-center gap-1"
                    >
                      <CheckCircle2 size={13} />
                      <span>Mark Done</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#0b1670] dark:text-blue-400 font-semibold">Completed</span>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(apt)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit appointment"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      onClick={() => setDeletingApt(apt)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Delete appointment"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingApt(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Appointment</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete scheduled session <strong>{deletingApt.title}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingApt(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={() => setIsModalOpen(false)} />
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {editingApt ? 'Edit Consultation Appointment' : 'Book Consultation Appointment'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Session Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Canada SDS Visa Pre-Biometrics Briefing"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Client Dossier *</label>
                  <select
                    required
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  >
                    {clients.length === 0 ? (
                      <option value="">No registered clients available — register a client first</option>
                    ) : (
                      clients.map((c) => (
                        <option key={c.id} value={c.id}>{c.full_name}</option>
                      ))
                    )}
                  </select>
                </div>

                {editingApt && (
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as AppointmentRecord['status'])}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                    >
                      <option value="Scheduled">Scheduled</option>
                      <option value="Completed">Completed</option>
                      <option value="Rescheduled">Rescheduled</option>
                      <option value="Cancelled">Cancelled</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Date &amp; Time *</label>
                  <input
                    type="datetime-local"
                    required
                    min={!editingApt ? minDateTimeLocal : undefined}
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Duration (Min)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Meeting Mode</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as typeof mode)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  >
                    <option value="Video Call">Video Call</option>
                    <option value="In-Person">In-Person</option>
                    <option value="Phone Call">Phone Call</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {mode === 'In-Person' ? 'Office Location' : 'Meeting Link'}
                  </label>
                  <input
                    type="text"
                    value={mode === 'In-Person' ? location : meetingLink}
                    onChange={(e) => mode === 'In-Person' ? setLocation(e.target.value) : setMeetingLink(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">Agenda &amp; Instructions</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Key items to review..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5"
                >
                  <Check size={14} />
                  <span>{editingApt ? 'Save Changes' : 'Confirm Booking'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
