import React, { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Clock,
  FolderOpen,
  Layers,
  Edit,
  Trash2,
} from 'lucide-react';
import { ApplicationRecord, CaseStage } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDate, formatDateTime } from '../../lib/date-utils';
import { useNotification } from '../../context/NotificationContext';
import { ApplicationTimeline } from './ApplicationTimeline';

interface ApplicationDetailModalProps {
  application: ApplicationRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (app: ApplicationRecord) => void;
  onOpenClient: (clientId: string) => void;
}

const LIFECYCLE_STAGES: CaseStage[] = [
  'New Lead',
  'Initial Assessment',
  'Consultation',
  'Documents Pending',
  'Documents Under Review',
  'Application Preparation',
  'Ready for Submission',
  'Submitted',
  'Awaiting Decision',
  'Approved',
  'Refused',
  'Withdrawn',
  'Closed',
];

export const ApplicationDetailModal: React.FC<ApplicationDetailModalProps> = ({
  application,
  isOpen,
  onClose,
  onEdit,
  onOpenClient,
}) => {
  const { addToast } = useNotification();
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'documents'>('overview');
  const [isChangingStage, setIsChangingStage] = useState(false);
  const [newStage, setNewStage] = useState<CaseStage>('Consultation');
  const [stageNote, setStageNote] = useState('');
  const [confirmDeleteCase, setConfirmDeleteCase] = useState(false);

  useEffect(() => {
    setActiveTab('overview');
    setIsChangingStage(false);
    setStageNote('');
    setConfirmDeleteCase(false);
  }, [isOpen, application?.id]);

  if (!isOpen || !application) return null;

  const client = db.getClientById(application.client_id);
  const timeline = db.getTimeline(application.id);
  const documents = db.getDocuments().filter((d) => d.application_id === application.id || d.client_id === application.client_id);

  const handleStageChangeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newStage === application.current_stage) {
      setIsChangingStage(false);
      return;
    }

    const updated = db.updateApplicationStage(application.id, newStage, stageNote);
    if (updated) {
      addToast(`Case stage updated to ${newStage}`, 'success');
      setIsChangingStage(false);
      setStageNote('');
    }
  };

  const handleDeleteCase = () => {
    db.deleteApplication(application.id);
    addToast(`Visa case "${application.application_ref}" deleted.`, 'info');
    setConfirmDeleteCase(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden z-50">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between bg-slate-50/50 dark:bg-slate-950/30">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 flex items-center justify-center font-bold text-lg shrink-0">
              <FileText size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  {application.application_ref}
                </h2>
                <span className="text-xs px-2 py-0.5 rounded font-bold bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200/70 dark:border-red-900/50">
                  {application.current_stage}
                </span>
                <span className={`text-[11px] font-semibold ${
                  application.priority === 'Urgent' ? 'text-red-600' : 'text-slate-400'
                }`}>
                  · {application.priority} Priority
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {application.destination_country} — {application.visa_category} · Client:{' '}
                <button
                  onClick={() => {
                    onClose();
                    onOpenClient(application.client_id);
                  }}
                  className="font-semibold text-red-600 dark:text-red-400 hover:underline"
                >
                  {client?.full_name || 'Client Record'}
                </button>
                {(application.care_of_reference || client?.care_of_reference) && (
                  <span className="ml-2 font-bold text-[#0b1670] dark:text-blue-400">
                    · C/O: {application.care_of_reference || client?.care_of_reference}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onEdit(application)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Edit size={13} />
              <span>Edit Case</span>
            </button>
            <button
              onClick={() => setConfirmDeleteCase(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
              title="Delete visa case"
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
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-5 gap-4 bg-slate-50 dark:bg-slate-950/20 text-xs">
          {[
            { id: 'overview', label: 'Case Dossier', icon: Layers },
            { id: 'timeline', label: `Milestones & Timeline (${timeline.length})`, icon: Clock },
            { id: 'documents', label: `Supporting Docs (${documents.length})`, icon: FolderOpen },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`py-3 flex items-center gap-1.5 font-medium border-b-2 transition-colors ${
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

        {/* Body content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Advance Stage Control */}
              <div className="p-4 rounded-xl bg-red-50/70 dark:bg-red-950/20 border border-red-200/80 dark:border-red-900/40 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-red-800 dark:text-red-300 block">
                      Lifecycle Progression
                    </span>
                    <span className="text-[11px] text-red-700 dark:text-red-400">
                      Current Stage: <strong>{application.current_stage}</strong>
                    </span>
                  </div>

                  {!isChangingStage ? (
                    <button
                      onClick={() => {
                        setNewStage(application.current_stage);
                        setIsChangingStage(true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 font-bold text-white transition-colors"
                    >
                      Advance / Change Stage
                    </button>
                  ) : (
                    <button
                      onClick={() => setIsChangingStage(false)}
                      className="px-3 py-1.5 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-medium"
                    >
                      Cancel
                    </button>
                  )}
                </div>

                {isChangingStage && (
                  <form onSubmit={handleStageChangeSubmit} className="mt-4 pt-3 border-t border-red-200/60 dark:border-red-900/40 space-y-3">
                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Select Next Stage *
                      </label>
                      <select
                        value={newStage}
                        onChange={(e) => setNewStage(e.target.value as CaseStage)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                      >
                        {LIFECYCLE_STAGES.map((stg) => (
                          <option key={stg} value={stg}>{stg}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Stage Transition Note
                      </label>
                      <textarea
                        rows={2}
                        value={stageNote}
                        onChange={(e) => setStageNote(e.target.value)}
                        placeholder="e.g. Visa interview cleared, embassy issued passport dispatch notice..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 font-bold text-white transition-colors"
                      >
                        Confirm Stage Transition
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Case Details Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
                  <h3 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-2">
                    Key Submission Dates
                  </h3>
                  <div>
                    <span className="text-slate-400">Target Submission:</span>
                    <span className="ml-2 font-medium text-slate-900 dark:text-white">{formatDate(application.target_submission_date)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Appointment Date:</span>
                    <span className="ml-2 font-medium text-slate-900 dark:text-white">{formatDateTime(application.appointment_date)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Official Submission Date:</span>
                    <span className="ml-2 font-medium text-slate-900 dark:text-white">{formatDate(application.submission_date)}</span>
                  </div>
                  <div>
                    <span className="text-slate-400">Tracking Reference:</span>
                    <span className="ml-2 font-mono font-bold text-red-600 dark:text-red-400">{application.tracking_reference || 'Pending'}</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 space-y-2">
                  <h3 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px] mb-2">
                    Embassy Decision &amp; Outcome
                  </h3>
                  <div>
                    <span className="text-slate-400">Decision Outcome:</span>
                    <span className={`ml-2 font-bold ${
                      application.decision_outcome === 'Approved'
                        ? 'text-[#0b1670] dark:text-blue-400'
                        : application.decision_outcome === 'Refused'
                        ? 'text-red-600'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}>
                      {application.decision_outcome || 'Pending'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Decision Date:</span>
                    <span className="ml-2 font-medium text-slate-900 dark:text-white">{formatDate(application.decision_date)}</span>
                  </div>
                  {application.refusal_reason && (
                    <div className="p-2 rounded bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-300">
                      <strong>Refusal Ground:</strong> {application.refusal_reason}
                    </div>
                  )}
                  <div>
                    <span className="text-slate-400">Fee Payment Status:</span>
                    <span className="ml-2 font-semibold text-slate-800 dark:text-slate-200">{application.payment_status}</span>
                  </div>
                </div>
              </div>

              {/* Next Action Plan */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-xs space-y-2">
                <span className="font-bold text-slate-400 uppercase text-[10px] block">Immediate Next Operational Action</span>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {application.next_action || 'No next action logged.'}
                </p>
                {application.next_follow_up_date && (
                  <div className="text-[11px] text-red-600 dark:text-red-400">
                    Next follow-up deadline: {formatDateTime(application.next_follow_up_date)}
                  </div>
                )}
              </div>

              {/* Case Notes */}
              {application.internal_notes && (
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-xs">
                  <span className="font-bold text-slate-400 uppercase text-[10px] block mb-1">Processing Notes</span>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                    {application.internal_notes}
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'timeline' && (
            <ApplicationTimeline events={timeline} />
          )}

          {activeTab === 'documents' && (
            <div className="space-y-3">
              {documents.length === 0 ? (
                <div className="text-center py-8 text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No documents linked to this case.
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
                          {doc.category} · Status: <span className="font-semibold text-[#0b1670] dark:text-blue-400">{doc.status}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        Uploaded {formatDate(doc.created_at)}
                      </span>
                      <button
                        onClick={() => {
                          db.deleteDocument(doc.id);
                          addToast(`Document "${doc.name}" deleted.`, 'info');
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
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
        </div>
      </div>

      {/* Confirm Delete Case Modal */}
      {confirmDeleteCase && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setConfirmDeleteCase(false)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-10 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Visa Case</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete case <strong>{application.application_ref}</strong>? Its milestone timeline will be permanently removed.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmDeleteCase(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteCase}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete Case
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
