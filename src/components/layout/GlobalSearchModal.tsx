import React, { useState, useEffect, useMemo } from 'react';
import { Search, X, Users, FileText, CheckSquare, PhoneCall, ArrowRight } from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { NavTab } from './Sidebar';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: NavTab) => void;
  onSelectClient?: (clientId: string) => void;
  onSelectApplication?: (appId: string) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigateTab,
  onSelectClient,
  onSelectApplication,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        // Toggle open if closed
      }
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    if (!query.trim()) return { inquiries: [], clients: [], apps: [], tasks: [], invoices: [] };
    const q = query.toLowerCase().trim();

    const inquiries = db.getInquiries().filter(
      (i) =>
        i.caller_name.toLowerCase().includes(q) ||
        i.phone.toLowerCase().includes(q) ||
        i.inquiry_ref.toLowerCase().includes(q) ||
        i.destination_interest.toLowerCase().includes(q) ||
        (i.care_of_reference && i.care_of_reference.toLowerCase().includes(q))
    ).slice(0, 5);

    const clients = db.getClients().filter(
      (c) =>
        c.full_name.toLowerCase().includes(q) ||
        c.client_ref.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.nationality.toLowerCase().includes(q) ||
        (c.care_of_reference && c.care_of_reference.toLowerCase().includes(q))
    ).slice(0, 5);

    const apps = db.getApplications().filter(
      (a) =>
        a.application_ref.toLowerCase().includes(q) ||
        a.destination_country.toLowerCase().includes(q) ||
        a.visa_category.toLowerCase().includes(q) ||
        a.current_stage.toLowerCase().includes(q) ||
        (a.care_of_reference && a.care_of_reference.toLowerCase().includes(q)) ||
        (a.tracking_reference && a.tracking_reference.toLowerCase().includes(q))
    ).slice(0, 5);

    const tasks = db.getTasks().filter(
      (t) => t.title.toLowerCase().includes(q) || (t.description && t.description.toLowerCase().includes(q))
    ).slice(0, 5);

    const invoices = db.getInvoices().filter(
      (i) => i.invoice_ref.toLowerCase().includes(q) || i.description.toLowerCase().includes(q)
    ).slice(0, 5);

    return { inquiries, clients, apps, tasks, invoices };
  }, [query]);

  if (!isOpen) return null;

  const totalResults =
    results.inquiries.length + results.clients.length + results.apps.length + results.tasks.length + results.invoices.length;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-50">
        {/* Search header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800">
          <Search size={18} className="text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search clients, applications, tracking refs, passport numbers..."
            className="w-full text-sm bg-transparent text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Search results body */}
        <div className="max-h-96 overflow-y-auto p-4 space-y-4">
          {!query.trim() ? (
            <div className="text-center py-10 text-xs text-slate-400">
              Type to search clients by name or phone, applications by destination, or case references.
            </div>
          ) : totalResults === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              No matching records found for "{query}".
            </div>
          ) : (
            <>
              {/* Inquiries Results */}
              {results.inquiries.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <PhoneCall size={12} /> Daily Inquiries ({results.inquiries.length})
                  </div>
                  <div className="space-y-1">
                    {results.inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        onClick={() => {
                          onClose();
                          onNavigateTab('inquiries');
                        }}
                        className="p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-100 dark:border-slate-800/60 cursor-pointer flex items-center justify-between transition-colors"
                      >
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {inq.caller_name} ({inq.inquiry_ref})
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {inq.phone} · {inq.destination_interest}
                            {inq.care_of_reference ? ` · C/O: ${inq.care_of_reference}` : ''}
                          </div>
                        </div>
                        <ArrowRight size={14} className="text-slate-400" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Clients Results */}
              {results.clients.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Users size={12} /> Clients ({results.clients.length})
                  </div>
                  <div className="space-y-1">
                    {results.clients.map((c) => (
                      <div
                        key={c.id}
                        onClick={() => {
                          onClose();
                          onNavigateTab('clients');
                          if (onSelectClient) onSelectClient(c.id);
                        }}
                        className="p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-100 dark:border-slate-800/60 cursor-pointer flex items-center justify-between transition-colors"
                      >
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {c.full_name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {c.client_ref} · {c.phone} · {c.country_of_residence}
                          </div>
                        </div>
                        <ArrowRight size={14} className="text-slate-400" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Applications Results */}
              {results.apps.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <FileText size={12} /> Visa Cases ({results.apps.length})
                  </div>
                  <div className="space-y-1">
                    {results.apps.map((a) => (
                      <div
                        key={a.id}
                        onClick={() => {
                          onClose();
                          onNavigateTab('applications');
                          if (onSelectApplication) onSelectApplication(a.id);
                        }}
                        className="p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-100 dark:border-slate-800/60 cursor-pointer flex items-center justify-between transition-colors"
                      >
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {a.application_ref} — {a.destination_country} ({a.visa_category})
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Stage: {a.current_stage} · Tracking: {a.tracking_reference || 'N/A'}
                          </div>
                        </div>
                        <ArrowRight size={14} className="text-slate-400" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Tasks Results */}
              {results.tasks.length > 0 && (
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <CheckSquare size={12} /> Tasks ({results.tasks.length})
                  </div>
                  <div className="space-y-1">
                    {results.tasks.map((t) => (
                      <div
                        key={t.id}
                        onClick={() => {
                          onClose();
                          onNavigateTab('tasks');
                        }}
                        className="p-2.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-100 dark:border-slate-800/60 cursor-pointer flex items-center justify-between transition-colors"
                      >
                        <div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {t.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Status: {t.status} · Priority: {t.priority}
                          </div>
                        </div>
                        <ArrowRight size={14} className="text-slate-400" />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer info */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
          <span>Search index spans clients, visa cases, and tasks</span>
          <span>Press ESC to close</span>
        </div>
      </div>
    </div>
  );
};
