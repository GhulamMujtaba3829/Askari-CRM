import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  Download,
  Trash2,
  FileText,
  Shield,
} from 'lucide-react';
import { DocumentRecord, DocumentStatus } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDate } from '../../lib/date-utils';
import { useNotification } from '../../context/NotificationContext';
import { DocumentUploadModal } from './DocumentUploadModal';

export const DocumentManager: React.FC = () => {
  const { addToast } = useNotification();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [reviewingDoc, setReviewingDoc] = useState<DocumentRecord | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<DocumentRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const documents = db.getDocuments();

  const filteredDocs = useMemo(() => {
    return documents.filter((doc) => {
      const client = db.getClientById(doc.client_id);
      const clientName = client ? client.full_name.toLowerCase() : '';

      const matchesSearch =
        doc.name.toLowerCase().includes(search.toLowerCase()) ||
        doc.category.toLowerCase().includes(search.toLowerCase()) ||
        clientName.includes(search.toLowerCase());

      const matchesCategory = categoryFilter === 'all' || doc.category === categoryFilter;
      const matchesStatus = statusFilter === 'all' || doc.status === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [documents, search, categoryFilter, statusFilter]);

  const handleUpdateStatus = (id: string, status: DocumentStatus, reason?: string) => {
    const updated = db.updateDocumentStatus(id, status, reason);
    if (updated) {
      addToast(`Document marked as ${status}.`, 'info');
      setReviewingDoc(null);
      setRejectionReason('');
    }
  };

  const handleDownload = (doc: DocumentRecord) => {
    addToast(`Preparing ${doc.name} download...`, 'info');
    db.logAudit({
      action: 'DOCUMENT_DOWNLOADED',
      resource_type: 'DOCUMENT',
      resource_id: doc.id,
      metadata: { doc_name: doc.name },
    });
  };

  const handleConfirmDelete = () => {
    if (!deletingDoc) return;
    db.deleteDocument(deletingDoc.id);
    addToast(`Document "${deletingDoc.name}" deleted.`, 'info');
    setDeletingDoc(null);
  };

  return (
    <div className="space-y-4">
      {/* Filter and Action bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by file name, category, or client name..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsUploadOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors shadow-sm shadow-red-600/20"
            >
              <Plus size={14} />
              <span>Upload Document</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mr-1">
            <Filter size={13} />
            <span className="text-[11px] font-semibold uppercase">Filters:</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Review Statuses</option>
            <option value="Uploaded">Uploaded</option>
            <option value="Under Review">Under Review</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Document Categories</option>
            <option value="Passport">Passport</option>
            <option value="Bank statements">Bank statements</option>
            <option value="Employment documents">Employment documents</option>
            <option value="Educational documents">Educational documents</option>
            <option value="Application forms">Application forms</option>
          </select>

          <div className="ml-auto text-[11px] text-slate-400 tabular-nums">
            {filteredDocs.length} files in vault
          </div>
        </div>
      </div>

      {/* Document Records Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Document File</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Client Dossier</th>
                <th className="py-3 px-4">Expiry Date</th>
                <th className="py-3 px-4">Review Status</th>
                <th className="py-3 px-4">Uploaded Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDocs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No documents found matching the selected filters.
                  </td>
                </tr>
              ) : (
                filteredDocs.map((doc) => {
                  const client = db.getClientById(doc.client_id);
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 shrink-0">
                            <FileText size={16} />
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {doc.name}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {(doc.file_size / (1024 * 1024)).toFixed(1)} MB · PDF
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-800 dark:text-slate-200">
                          {doc.category}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {client ? client.full_name : 'Unknown'}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {client ? client.client_ref : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                        {formatDate(doc.expiry_date)}
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            doc.status === 'Accepted'
                              ? 'text-[#0b1670] dark:text-blue-400'
                              : doc.status === 'Rejected'
                              ? 'text-red-600 dark:text-red-400'
                              : doc.status === 'Under Review'
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {doc.status}
                        </span>
                        {doc.rejection_reason && (
                          <div className="text-[10px] text-red-500 truncate max-w-xs mt-0.5">
                            Reason: {doc.rejection_reason}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 text-slate-400 text-[11px]">
                        {formatDate(doc.created_at)}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleDownload(doc)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Download file"
                          >
                            <Download size={14} />
                          </button>

                          <button
                            onClick={() => setReviewingDoc(doc)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Review compliance & verify"
                          >
                            <Shield size={14} />
                          </button>

                          <button
                            onClick={() => setDeletingDoc(doc)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Delete document"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {deletingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingDoc(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Document</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Permanently remove <strong>{deletingDoc.name}</strong> from the document vault?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingDoc(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewingDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={() => setReviewingDoc(null)} />
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl p-5 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
              Compliance Review: {reviewingDoc.name}
            </h3>
            <p className="text-slate-500 mb-4">
              Verify document authenticity, readability, and expiration status before acceptance.
            </p>

            <div className="space-y-3 mb-5">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rejection Reason (If rejecting document)
                </label>
                <input
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g. Incomplete statement pages, blurry scan, expired passport..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => handleUpdateStatus(reviewingDoc.id, 'Rejected', rejectionReason || 'Failed verification checklist')}
                className="px-3 py-2 rounded-lg bg-red-500/15 text-red-700 dark:text-red-400 hover:bg-red-500/25 font-semibold"
              >
                Mark Rejected
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => handleUpdateStatus(reviewingDoc.id, 'Under Review')}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Under Review
                </button>
                <button
                  onClick={() => handleUpdateStatus(reviewingDoc.id, 'Accepted')}
                  className="px-3 py-2 rounded-lg bg-[#0b1670] hover:bg-[#132294] font-bold text-white"
                >
                  Accept Document
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DocumentUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploaded={() => {}}
      />
    </div>
  );
};
