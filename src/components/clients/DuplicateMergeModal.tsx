import React, { useState } from 'react';
import { X, GitMerge, AlertTriangle } from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface DuplicateMergeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMerged: () => void;
}

export const DuplicateMergeModal: React.FC<DuplicateMergeModalProps> = ({
  isOpen,
  onClose,
  onMerged,
}) => {
  const { addToast } = useNotification();
  const clients = db.getClients();

  const [primaryId, setPrimaryId] = useState('');
  const [duplicateId, setDuplicateId] = useState('');

  if (!isOpen) return null;

  const handleMerge = () => {
    if (!primaryId || !duplicateId) {
      addToast('Please select both primary and duplicate client records.', 'error');
      return;
    }
    if (primaryId === duplicateId) {
      addToast('Primary and duplicate cannot be the same record.', 'error');
      return;
    }

    const primaryClient = clients.find((c) => c.id === primaryId);
    const duplicateClient = clients.find((c) => c.id === duplicateId);

    const success = db.mergeClients(primaryId, duplicateId);
    if (success) {
      addToast(
        `Merged duplicate ${duplicateClient?.client_ref} into primary record ${primaryClient?.client_ref}. Applications, documents, and invoices re-linked.`,
        'success'
      );
      onMerged();
      onClose();
    } else {
      addToast('Failed to merge records.', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400">
              <GitMerge size={16} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Controlled Duplicate Client Merge
              </h2>
              <p className="text-[11px] text-slate-500">
                Consolidate case records, documents, tasks and billing history
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={16} />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 mb-4 text-[11px] text-red-800 dark:text-red-300 leading-relaxed flex items-start gap-2">
          <AlertTriangle size={15} className="text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
          <span>
            <strong>Irreversible Merge:</strong> All visa applications, documents, tasks, and payment invoices from the duplicate client will be permanently migrated to the primary record.
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Primary Client (Retain this record) *
            </label>
            <select
              value={primaryId}
              onChange={(e) => setPrimaryId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
            >
              <option value="">Select primary client...</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name} ({c.client_ref} — {c.phone})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Duplicate Client (Merge & Retire) *
            </label>
            <select
              value={duplicateId}
              onChange={(e) => setDuplicateId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
            >
              <option value="">Select duplicate client...</option>
              {clients
                .filter((c) => c.id !== primaryId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.client_ref} — {c.phone})
                  </option>
                ))}
            </select>
          </div>
        </div>

        <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
          >
            Cancel
          </button>
          <button
            onClick={handleMerge}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5 transition-colors shadow-xs"
          >
            <GitMerge size={14} />
            <span>Confirm & Merge Records</span>
          </button>
        </div>
      </div>
    </div>
  );
};
