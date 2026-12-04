import React, { useState, useEffect } from 'react';
import { X, Upload, Check } from 'lucide-react';
import { DocumentRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploaded: (doc: DocumentRecord) => void;
}

const CATEGORIES = [
  'Passport',
  'Identity documents',
  'Bank statements',
  'Employment documents',
  'Educational documents',
  'Invitation letters',
  'Travel history',
  'Application forms',
  'Supporting evidence',
  'Refusal letters',
];

export const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({
  isOpen,
  onClose,
  onUploaded,
}) => {
  const { addToast } = useNotification();
  const clients = db.getClients();
  const applications = db.getApplications();

  const [clientId, setClientId] = useState(clients[0]?.id || '');
  const [applicationId, setApplicationId] = useState('');
  const [docName, setDocName] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [expiryDate, setExpiryDate] = useState('');
  const [fileSize] = useState(1024 * 1024 * 2.4);

  useEffect(() => {
    if (!isOpen) return;
    const latestClients = db.getClients();
    setClientId((prev) =>
      latestClients.some((c) => c.id === prev) ? prev : latestClients[0]?.id || ''
    );
    setApplicationId('');
    setDocName('');
    setExpiryDate('');
  }, [isOpen]);

  if (!isOpen) return null;

  const clientApps = applications.filter((a) => a.client_id === clientId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim() || !clientId) {
      addToast('Please enter document name and select a client.', 'error');
      return;
    }

    const created = db.createDocument({
      client_id: clientId,
      application_id: applicationId || undefined,
      name: docName.endsWith('.pdf') ? docName : `${docName}.pdf`,
      category,
      storage_path: `clients/${clientId}/${docName.replace(/\s+/g, '_')}.pdf`,
      file_size: fileSize,
      file_type: 'application/pdf',
      status: 'Uploaded',
      expiry_date: expiryDate || undefined,
    });

    addToast(`Document uploaded: ${created.name}`, 'success');
    onUploaded(created);
    setDocName('');
    setExpiryDate('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Upload &amp; Categorize Document
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Client Dossier *
            </label>
            <select
              required
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setApplicationId('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            >
              {clients.length === 0 ? (
                <option value="">No registered clients available — register a client first</option>
              ) : (
                clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.full_name} ({c.client_ref})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Associated Visa Case (Optional)
            </label>
            <select
              value={applicationId}
              onChange={(e) => setApplicationId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            >
              <option value="">General Client Document</option>
              {clientApps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.application_ref} — {a.destination_country} ({a.visa_category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Document Title / File Name *
            </label>
            <input
              type="text"
              required
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              placeholder="e.g. Bank_Statement_Jul_Dec_2026.pdf"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Document Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Expiry Date (If Applicable)
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>
          </div>

          <div className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-center">
            <Upload size={20} className="mx-auto text-red-600 mb-1" />
            <span className="text-[11px] text-slate-500">
              Document Vault Metadata · PDF, JPG, PNG supported
            </span>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5 transition-colors"
            >
              <Check size={14} />
              <span>Upload Document</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
