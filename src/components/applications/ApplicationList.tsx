import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  Plus,
  Download,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ApplicationRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDate } from '../../lib/date-utils';
import { exportToCsv } from '../../lib/export-utils';
import { useNotification } from '../../context/NotificationContext';
import { ApplicationDetailModal } from './ApplicationDetailModal';
import { ApplicationFormModal } from './ApplicationFormModal';

interface ApplicationListProps {
  initialDestinationFilter?: string;
  onOpenClientDossier?: (clientId: string) => void;
}

export const ApplicationList: React.FC<ApplicationListProps> = ({
  initialDestinationFilter,
  onOpenClientDossier,
}) => {
  const { addToast } = useNotification();
  const [search, setSearch] = useState('');
  const [destinationFilter, setDestinationFilter] = useState<string>(initialDestinationFilter || 'all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  useEffect(() => {
    setDestinationFilter(initialDestinationFilter || 'all');
    setCurrentPage(1);
  }, [initialDestinationFilter]);

  const [selectedApp, setSelectedApp] = useState<ApplicationRecord | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [appToEdit, setAppToEdit] = useState<ApplicationRecord | null>(null);
  const [deletingApp, setDeletingApp] = useState<ApplicationRecord | null>(null);

  const applications = db.getApplications();
  const settings = db.getSettings();

  const filteredApps = useMemo(() => {
    return applications.filter((app) => {
      const client = db.getClientById(app.client_id);
      const clientName = client ? client.full_name.toLowerCase() : '';

      const matchesSearch =
        app.application_ref.toLowerCase().includes(search.toLowerCase()) ||
        app.destination_country.toLowerCase().includes(search.toLowerCase()) ||
        app.visa_category.toLowerCase().includes(search.toLowerCase()) ||
        (app.tracking_reference && app.tracking_reference.toLowerCase().includes(search.toLowerCase())) ||
        (app.care_of_reference && app.care_of_reference.toLowerCase().includes(search.toLowerCase())) ||
        (client?.care_of_reference && client.care_of_reference.toLowerCase().includes(search.toLowerCase())) ||
        clientName.includes(search.toLowerCase());

      const matchesDest = destinationFilter === 'all' || app.destination_country === destinationFilter;
      const matchesCat = categoryFilter === 'all' || app.visa_category === categoryFilter;
      const matchesStage = stageFilter === 'all' || app.current_stage === stageFilter;

      return matchesSearch && matchesDest && matchesCat && matchesStage;
    });
  }, [applications, search, destinationFilter, categoryFilter, stageFilter]);

  const totalPages = Math.ceil(filteredApps.length / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedApps = filteredApps.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleExport = () => {
    const rows = filteredApps.map((a) => {
      const client = db.getClientById(a.client_id);
      return {
        'Application Ref': a.application_ref,
        'Client Name': client ? client.full_name : 'N/A',
        'Care Of / Reference': a.care_of_reference || client?.care_of_reference || 'Direct',
        Destination: a.destination_country,
        Category: a.visa_category,
        Stage: a.current_stage,
        Priority: a.priority,
        'Tracking Reference': a.tracking_reference || 'N/A',
        'Target Date': formatDate(a.target_submission_date),
        Outcome: a.decision_outcome,
        Payment: a.payment_status,
      };
    });
    const exported = exportToCsv('visa_cases_pipeline_export', rows, 'Visa Cases Pipeline Report');
    if (!exported) {
      addToast('No visa cases available to export.', 'info');
    } else {
      addToast(`Exported ${rows.length} visa case(s) to CSV.`, 'success');
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingApp) return;
    const ok = db.deleteApplication(deletingApp.id);
    if (ok) {
      addToast(`Visa case "${deletingApp.application_ref}" deleted.`, 'info');
      if (selectedApp?.id === deletingApp.id) {
        setIsDetailOpen(false);
        setSelectedApp(null);
      }
      setDeletingApp(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Filter and Action Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search by case ref, client name, destination, or tracking code..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              onClick={() => {
                setAppToEdit(null);
                setIsFormOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm shadow-red-600/20"
            >
              <Plus size={14} />
              <span>Create Case</span>
            </button>
          </div>
        </div>

        {/* Filter dropdowns */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mr-1">
            <Filter size={13} />
            <span className="text-[11px] font-semibold uppercase">Filters:</span>
          </div>

          <select
            value={destinationFilter}
            onChange={(e) => {
              setDestinationFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Destinations</option>
            {settings.configured_destinations.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Categories</option>
            {settings.configured_categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={stageFilter}
            onChange={(e) => {
              setStageFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Stages</option>
            <option value="New Lead">New Lead</option>
            <option value="Initial Assessment">Initial Assessment</option>
            <option value="Consultation">Consultation</option>
            <option value="Documents Under Review">Documents Under Review</option>
            <option value="Application Preparation">Application Preparation</option>
            <option value="Ready for Submission">Ready for Submission</option>
            <option value="Submitted">Submitted</option>
            <option value="Awaiting Decision">Awaiting Decision</option>
            <option value="Approved">Approved</option>
            <option value="Refused">Refused</option>
          </select>

          <div className="ml-auto text-[11px] text-slate-400 tabular-nums">
            {filteredApps.length} cases in pipeline
          </div>
        </div>
      </div>

      {/* Applications Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Case Reference</th>
                <th className="py-3 px-4">Client Dossier</th>
                <th className="py-3 px-4">Destination &amp; Category</th>
                <th className="py-3 px-4">Current Stage</th>
                <th className="py-3 px-4">Tracking &amp; Dates</th>
                <th className="py-3 px-4">Outcome</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedApps.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No visa applications match your criteria.
                  </td>
                </tr>
              ) : (
                paginatedApps.map((app) => {
                  const client = db.getClientById(app.client_id);
                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-white font-mono">
                          {app.application_ref}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Priority: {app.priority}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          onClick={() => {
                            if (onOpenClientDossier) onOpenClientDossier(app.client_id);
                          }}
                          className="font-semibold text-slate-900 dark:text-slate-100 hover:text-red-600 dark:hover:text-red-400 text-left"
                        >
                          {client ? client.full_name : 'Unknown Client'}
                        </button>
                        <div className="text-[11px] text-slate-400 font-mono">
                          {client ? client.client_ref : ''}
                        </div>
                        {(app.care_of_reference || client?.care_of_reference) && (
                          <div className="text-[11px] font-bold text-[#0b1670] dark:text-blue-400 mt-0.5">
                            C/O: {app.care_of_reference || client?.care_of_reference}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">
                          {app.destination_country}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {app.visa_category}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-xs font-bold text-red-600 dark:text-red-400">
                          {app.current_stage}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          {app.tracking_reference || 'No tracking ID'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Target: {formatDate(app.target_submission_date)}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-bold ${
                            app.decision_outcome === 'Approved'
                              ? 'text-[#0b1670] dark:text-blue-400'
                              : app.decision_outcome === 'Refused'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {app.decision_outcome || 'Pending'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => {
                              setSelectedApp(app);
                              setIsDetailOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="View case dossier & milestones"
                          >
                            <Eye size={15} />
                          </button>

                          <button
                            onClick={() => {
                              setAppToEdit(app);
                              setIsFormOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Edit application details"
                          >
                            <Edit size={15} />
                          </button>

                          <button
                            onClick={() => setDeletingApp(app)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            title="Delete visa case"
                          >
                            <Trash2 size={15} />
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

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <div>Page {safePage} of {totalPages}</div>
            <div className="flex items-center gap-1">
              <button
                disabled={safePage === 1}
                onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                disabled={safePage === totalPages}
                onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deletingApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingApp(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Visa Case</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete case <strong>{deletingApp.application_ref}</strong> ({deletingApp.destination_country})? Its stage timeline will be removed.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingApp(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete Case
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <ApplicationDetailModal
        application={selectedApp ? db.getApplicationById(selectedApp.id) || null : null}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        onEdit={(a) => {
          setIsDetailOpen(false);
          setAppToEdit(a);
          setIsFormOpen(true);
        }}
        onOpenClient={(clientId) => {
          setIsDetailOpen(false);
          if (onOpenClientDossier) onOpenClientDossier(clientId);
        }}
      />

      <ApplicationFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setAppToEdit(null);
        }}
        appToEdit={appToEdit}
        onSaved={(savedApp) => {
          if (selectedApp && selectedApp.id === savedApp.id) {
            setSelectedApp(savedApp);
          }
        }}
      />
    </div>
  );
};
