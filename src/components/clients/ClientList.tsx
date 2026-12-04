import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  GitMerge,
  Download,
  Eye,
  Edit,
  Trash2,
  Phone,
  Mail,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ClientRecord, ClientPriority, ClientStatus } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDate } from '../../lib/date-utils';
import { exportToCsv } from '../../lib/export-utils';
import { useNotification } from '../../context/NotificationContext';
import { ClientDetailModal } from './ClientDetailModal';
import { ClientFormModal } from './ClientFormModal';
import { DuplicateMergeModal } from './DuplicateMergeModal';

interface ClientListProps {
  onOpenNewApplication?: (clientId: string) => void;
  presetStatus?: ClientStatus;
}

export const ClientList: React.FC<ClientListProps> = ({
  onOpenNewApplication,
  presetStatus,
}) => {
  const { addToast } = useNotification();
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>(presetStatus || 'all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 8;

  const [selectedClient, setSelectedClient] = useState<ClientRecord | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [clientToEdit, setClientToEdit] = useState<ClientRecord | null>(null);
  const [isMergeOpen, setIsMergeOpen] = useState(false);
  const [deletingClient, setDeletingClient] = useState<ClientRecord | null>(null);

  const clients = db.getClients();

  const filteredClients = useMemo(() => {
    return clients.filter((c) => {
      const matchesSearch =
        c.full_name.toLowerCase().includes(search.toLowerCase()) ||
        c.client_ref.toLowerCase().includes(search.toLowerCase()) ||
        c.email.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.toLowerCase().includes(search.toLowerCase()) ||
        c.nationality.toLowerCase().includes(search.toLowerCase()) ||
        (c.care_of_reference && c.care_of_reference.toLowerCase().includes(search.toLowerCase()));

      const matchesPriority = priorityFilter === 'all' || c.priority === priorityFilter;
      const matchesStatus = statusFilter === 'all' || c.status === statusFilter;

      return matchesSearch && matchesPriority && matchesStatus;
    });
  }, [clients, search, priorityFilter, statusFilter]);

  const totalPages = Math.ceil(filteredClients.length / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedClients = filteredClients.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleExport = () => {
    const rows = filteredClients.map((c) => ({
      'Client Ref': c.client_ref,
      'Full Legal Name': c.full_name,
      'Email Address': c.email,
      'Phone Number': c.phone,
      'Care Of / Reference': c.care_of_reference || 'Direct',
      'Residence Country': c.country_of_residence,
      City: c.city || '',
      Nationality: c.nationality,
      Priority: c.priority,
      Status: c.status,
      'Registered Date': formatDate(c.created_at),
    }));
    const exported = exportToCsv('visa_clients_export', rows, 'Client Registry Directory');
    if (!exported) {
      addToast('No client records available to export.', 'info');
    } else {
      addToast(`Exported ${rows.length} client record(s) to CSV.`, 'success');
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingClient) return;
    const ok = db.deleteClient(deletingClient.id);
    if (ok) {
      addToast(`Client "${deletingClient.full_name}" and linked records deleted.`, 'info');
      if (selectedClient?.id === deletingClient.id) {
        setIsDetailOpen(false);
        setSelectedClient(null);
      }
      setDeletingClient(null);
    }
  };

  const getPriorityBadgeClass = (p: ClientPriority) => {
    switch (p) {
      case 'Urgent':
        return 'text-red-600 dark:text-red-400 font-bold';
      case 'High':
        return 'text-orange-600 dark:text-orange-400 font-semibold';
      case 'Normal':
        return 'text-slate-600 dark:text-slate-300';
      case 'Low':
        return 'text-slate-400 dark:text-slate-500';
    }
  };

  return (
    <div className="space-y-4">
      {/* Top action & filter bar */}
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
              placeholder="Search by legal name, client ref, email, phone number..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
              title="Export filtered records to CSV"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              onClick={() => setIsMergeOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
              title="Controlled duplicate client merge"
            >
              <GitMerge size={13} />
              <span className="hidden sm:inline">Merge Duplicates</span>
            </button>

            <button
              onClick={() => {
                setClientToEdit(null);
                setIsFormOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm shadow-red-600/20"
            >
              <Plus size={14} />
              <span>Register Client</span>
            </button>
          </div>
        </div>

        {/* Filter selects */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1.5 text-slate-400 mr-1">
            <Filter size={13} />
            <span className="text-[11px] font-semibold uppercase">Filters:</span>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Statuses</option>
            <option value="New Lead">New Lead</option>
            <option value="In Consultation">In Consultation</option>
            <option value="Active Processing">Active Processing</option>
            <option value="Completed">Completed</option>
            <option value="Archived">Archived</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
          >
            <option value="all">All Priorities</option>
            <option value="Urgent">Urgent</option>
            <option value="High">High</option>
            <option value="Normal">Normal</option>
            <option value="Low">Low</option>
          </select>

          <div className="ml-auto text-[11px] text-slate-400 tabular-nums">
            Showing {filteredClients.length} clients
          </div>
        </div>
      </div>

      {/* Clients Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Client Record</th>
                <th className="py-3 px-4">Contact Info</th>
                <th className="py-3 px-4">Origin &amp; Location</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No client records match the selected criteria.
                  </td>
                </tr>
              ) : (
                paginatedClients.map((client) => (
                  <tr
                    key={client.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {client.full_name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                        {client.client_ref}
                      </div>
                      {client.care_of_reference && (
                        <div className="text-[11px] font-bold text-[#0b1670] dark:text-blue-400 mt-0.5">
                          C/O: {client.care_of_reference}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-mono text-[11px]">
                        <Phone size={12} className="text-slate-400 shrink-0" />
                        <span>{client.phone}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-500 text-[11px] mt-0.5">
                        <Mail size={12} className="text-slate-400 shrink-0" />
                        <span className="truncate max-w-[180px]">{client.email}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      <div>{client.nationality}</div>
                      <div className="text-[11px] text-slate-400">
                        {client.city ? `${client.city}, ` : ''}{client.country_of_residence}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className={`text-xs ${getPriorityBadgeClass(client.priority)}`}>
                        {client.priority}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span className="text-xs font-bold text-red-600 dark:text-red-400">
                        {client.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => {
                            setSelectedClient(client);
                            setIsDetailOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="View full client dossier"
                        >
                          <Eye size={15} />
                        </button>

                        <button
                          onClick={() => {
                            setClientToEdit(client);
                            setIsFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Edit client information"
                        >
                          <Edit size={15} />
                        </button>

                        <button
                          onClick={() => setDeletingClient(client)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          title="Delete client"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <div>
              Page {safePage} of {totalPages}
            </div>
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
      {deletingClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingClient(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Client Record</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete <strong>{deletingClient.full_name}</strong> ({deletingClient.client_ref})? All associated visa cases, documents, tasks, appointments, and invoices for this client will also be removed.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingClient(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete Client
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <ClientDetailModal
        client={selectedClient ? db.getClientById(selectedClient.id) || null : null}
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        onEdit={(c) => {
          setIsDetailOpen(false);
          setClientToEdit(c);
          setIsFormOpen(true);
        }}
        onNewApplication={(clientId) => {
          setIsDetailOpen(false);
          if (onOpenNewApplication) onOpenNewApplication(clientId);
        }}
      />

      <ClientFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setClientToEdit(null);
        }}
        clientToEdit={clientToEdit}
        onSaved={(savedClient) => {
          if (selectedClient && selectedClient.id === savedClient.id) {
            setSelectedClient(savedClient);
          }
        }}
      />

      <DuplicateMergeModal
        isOpen={isMergeOpen}
        onClose={() => setIsMergeOpen(false)}
        onMerged={() => {
          setIsDetailOpen(false);
        }}
      />
    </div>
  );
};
