import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Phone,
  FileText,
  FolderOpen,
  CheckSquare,
  DollarSign,
  Clock,
  Shield,
  Edit,
  Plus,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { ClientRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDate, formatCurrency } from '../../lib/date-utils';
import { useNotification } from '../../context/NotificationContext';

interface ClientDetailModalProps {
  client: ClientRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (client: ClientRecord) => void;
  onNewApplication: (clientId: string) => void;
}

type ConfirmDeleteTarget =
  | { type: 'client'; id: string; label: string }
  | { type: 'application'; id: string; label: string }
  | { type: 'document'; id: string; label: string }
  | { type: 'task'; id: string; label: string }
  | { type: 'invoice'; id: string; label: string }
  | null;

export const ClientDetailModal: React.FC<ClientDetailModalProps> = ({
  client,
  isOpen,
  onClose,
  onEdit,
  onNewApplication,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'applications' | 'documents' | 'tasks' | 'finance' | 'notes'>('overview');
  const [confirmTarget, setConfirmTarget] = useState<ConfirmDeleteTarget>(null);
  const { addToast } = useNotification();

  useEffect(() => {
    setActiveTab('overview');
    setConfirmTarget(null);
  }, [isOpen, client?.id]);

  if (!isOpen || !client) return null;

  const applications = db.getApplications().filter((a) => a.client_id === client.id);
  const documents = db.getDocuments().filter((d) => d.client_id === client.id);
  const tasks = db.getTasks().filter((t) => t.client_id === client.id);
  const invoices = db.getInvoices().filter((i) => i.client_id === client.id);
  const payments = db.getPayments().filter((p) => p.client_id === client.id);

  const totalBilled = invoices.reduce((sum, i) => sum + Number(i.total_amount), 0);
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const outstanding = Math.max(0, totalBilled - totalPaid);

  const handleConfirmDelete = () => {
    if (!confirmTarget) return;
    if (confirmTarget.type === 'client') {
      db.deleteClient(confirmTarget.id);
      addToast(`Client "${confirmTarget.label}" deleted.`, 'info');
      setConfirmTarget(null);
      onClose();
    } else if (confirmTarget.type === 'application') {
      db.deleteApplication(confirmTarget.id);
      addToast(`Visa case "${confirmTarget.label}" deleted.`, 'info');
      setConfirmTarget(null);
    } else if (confirmTarget.type === 'document') {
      db.deleteDocument(confirmTarget.id);
      addToast(`Document "${confirmTarget.label}" deleted.`, 'info');
      setConfirmTarget(null);
    } else if (confirmTarget.type === 'task') {
      db.deleteTask(confirmTarget.id);
      addToast(`Task "${confirmTarget.label}" deleted.`, 'info');
      setConfirmTarget(null);
    } else if (confirmTarget.type === 'invoice') {
      db.deleteInvoice(confirmTarget.id);
      addToast(`Invoice "${confirmTarget.label}" deleted.`, 'info');
      setConfirmTarget(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden z-50">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between bg-slate-50/50 dark:bg-slate-950/30">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-red-600 text-white font-bold text-lg flex items-center justify-center shrink-0 shadow-md">
              {client.full_name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {client.full_name}
                </h2>
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {client.client_ref}
                </span>
                <span className={`text-[11px] font-semibold ${
                  client.priority === 'Urgent'
                    ? 'text-red-600'
                    : client.priority === 'High'
                    ? 'text-orange-500'
                    : 'text-slate-400'
                }`}>
                  · {client.priority} Priority
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {client.nationality} citizen · Residing in {client.city ? `${client.city}, ` : ''}{client.country_of_residence}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onEdit(client)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Edit size={13} />
              <span>Edit Profile</span>
            </button>
            <button
              onClick={() => setConfirmTarget({ type: 'client', id: client.id, label: client.full_name })}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
              title="Delete client record"
            >
              <Trash2 size={13} />
              <span className="hidden sm:inline">Delete</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tab navigation */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-5 gap-4 overflow-x-auto bg-slate-50 dark:bg-slate-950/20 text-xs">
          {[
            { id: 'overview', label: 'Profile Overview', icon: User },
            { id: 'applications', label: `Applications (${applications.length})`, icon: FileText },
            { id: 'documents', label: `Documents (${documents.length})`, icon: FolderOpen },
            { id: 'tasks', label: `Tasks (${tasks.length})`, icon: CheckSquare },
            { id: 'finance', label: `Finance & Invoices (${invoices.length})`, icon: DollarSign },
            { id: 'notes', label: 'Remarks & Notes', icon: Clock },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`py-3 flex items-center gap-1.5 font-medium border-b-2 transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'border-red-600 text-red-600 dark:text-red-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <tab.icon size={14} />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Tab content body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Contact Information */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Phone size={14} className="text-red-600" /> Contact Credentials
                </h3>
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-slate-400">Phone Number:</span>
                    <span className="ml-2 font-mono font-medium text-slate-900 dark:text-slate-100">{client.phone}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Email Address:</span>
                    <span className="ml-2 font-medium text-slate-900 dark:text-slate-100">{client.email}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Preferred Language:</span>
                    <span className="ml-2 text-slate-900 dark:text-slate-100">{client.preferred_language || 'English'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Source:</span>
                    <span className="ml-2 text-slate-900 dark:text-slate-100">{client.lead_source}</span>
                  </div>
                  {client.care_of_reference && (
                    <div>
                      <span className="text-slate-400">Care Of / Reference:</span>
                      <span className="ml-2 font-bold text-[#0b1670] dark:text-blue-400">
                        {client.care_of_reference}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Passport & Identity Information */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Shield size={14} className="text-red-600" /> Travel Identification
                </h3>
                <div className="space-y-2 text-xs">
                  <div>
                    <span className="text-slate-400">Passport Number:</span>
                    <span className="ml-2 font-mono font-bold text-slate-900 dark:text-slate-100">
                      {client.passport_number || 'Pending Submission'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Passport Expiry:</span>
                    <span className="ml-2 text-slate-900 dark:text-slate-100">{formatDate(client.passport_expiry)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Date of Birth:</span>
                    <span className="ml-2 text-slate-900 dark:text-slate-100">{formatDate(client.date_of_birth)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Client Status:</span>
                    <span className="ml-2 font-semibold text-red-600 dark:text-red-400">{client.status}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'applications' && (
            <div className="space-y-3">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Visa Applications ({applications.length})
                </span>
                <button
                  onClick={() => onNewApplication(client.id)}
                  className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  <Plus size={13} />
                  <span>Create Case</span>
                </button>
              </div>

              {applications.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No active visa cases for this client yet.
                </div>
              ) : (
                applications.map((app) => (
                  <div
                    key={app.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-xs text-slate-900 dark:text-white">
                        {app.application_ref} — {app.destination_country} ({app.visa_category})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Stage: <span className="font-medium text-red-600 dark:text-red-400">{app.current_stage}</span> · Tracking: {app.tracking_reference || 'N/A'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right text-xs">
                        <div className="font-medium text-slate-700 dark:text-slate-300">
                          {app.decision_outcome}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Target: {formatDate(app.target_submission_date)}
                        </div>
                      </div>
                      <button
                        onClick={() => setConfirmTarget({ type: 'application', id: app.id, label: app.application_ref })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        title="Delete visa case"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'documents' && (
            <div className="space-y-3">
              {documents.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No documents on file for this client.
                </div>
              ) : (
                documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between text-xs gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FolderOpen size={16} className="text-red-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">{doc.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {doc.category} · Status: <span className="font-medium text-[#0b1670] dark:text-blue-400">{doc.status}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        Uploaded {formatDate(doc.created_at)}
                      </span>
                      <button
                        onClick={() => setConfirmTarget({ type: 'document', id: doc.id, label: doc.name })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                        title="Delete document"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'tasks' && (
            <div className="space-y-3">
              {tasks.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No tasks or scheduled follow-ups for this client.
                </div>
              ) : (
                tasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex items-center justify-between text-xs gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`font-semibold text-slate-900 dark:text-white ${task.status === 'Completed' ? 'line-through text-slate-400' : ''}`}>
                          {task.title}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          task.priority === 'Urgent' ? 'bg-red-50 dark:bg-red-950/40 text-red-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                        }`}>
                          {task.priority}
                        </span>
                      </div>
                      {task.description && (
                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{task.description}</div>
                      )}
                      <div className="text-[10px] text-slate-400 mt-1">
                        Deadline: {formatDate(task.due_date)} · Status: <span className="font-semibold text-slate-700 dark:text-slate-300">{task.status}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {task.status !== 'Completed' && (
                        <button
                          onClick={() => {
                            db.updateTaskStatus(task.id, 'Completed', 'Completed via client profile');
                            addToast('Task marked as completed.', 'success');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#0b1670] text-white font-semibold text-[11px] flex items-center gap-1 hover:bg-[#132294]"
                          title="Complete task"
                        >
                          <CheckCircle2 size={12} />
                          <span>Complete</span>
                        </button>
                      )}
                      <button
                        onClick={() => setConfirmTarget({ type: 'task', id: task.id, label: task.title })}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                        title="Delete task"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'finance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Total Billed</span>
                  <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums">{formatCurrency(totalBilled)}</div>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                  <span className="text-[10px] uppercase font-bold text-[#0b1670] dark:text-blue-300">Total Paid</span>
                  <div className="text-base font-bold text-[#0b1670] dark:text-blue-400 tabular-nums">{formatCurrency(totalPaid)}</div>
                </div>
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20">
                  <span className="text-[10px] uppercase font-bold text-red-700 dark:text-red-400">Outstanding</span>
                  <div className="text-base font-bold text-red-600 dark:text-red-400 tabular-nums">{formatCurrency(outstanding)}</div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Invoices &amp; Receipts</span>
                {invoices.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    No invoices issued for this client.
                  </div>
                ) : (
                  invoices.map((inv) => (
                    <div key={inv.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex justify-between items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-slate-900 dark:text-white truncate">{inv.invoice_ref} — {inv.description}</div>
                        <div className="text-[11px] text-slate-500">Due: {formatDate(inv.due_date)} · Status: {inv.status}</div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(inv.total_amount)}
                        </div>
                        <button
                          onClick={() => setConfirmTarget({ type: 'invoice', id: inv.id, label: inv.invoice_ref })}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Delete invoice"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-xs">
              <span className="font-bold text-slate-400 uppercase text-[10px] block mb-2">Internal Client Remarks</span>
              <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {client.internal_remarks || 'No internal remarks recorded yet.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Confirm Delete Sub-Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setConfirmTarget(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-10 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Confirm Deletion</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Are you sure you want to delete <strong>{confirmTarget.label}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmTarget(null)}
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
    </div>
  );
};
