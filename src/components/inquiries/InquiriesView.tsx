import React, { useState, useMemo } from 'react';
import {
  PhoneCall,
  Plus,
  Search,
  Edit,
  Trash2,
  UserCheck,
  UserPlus,
  Download,
  Clock,
  CheckCircle2,
  Phone,
  Calendar,
} from 'lucide-react';
import { InquiryRecord, InquiryChannel, InquiryStatus } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatDate, formatCurrency } from '../../lib/date-utils';
import { exportToCsv } from '../../lib/export-utils';
import { useNotification } from '../../context/NotificationContext';
import { InquiryFormModal } from './InquiryFormModal';

interface InquiriesViewProps {
  onConvertedToClient?: () => void;
}

export const InquiriesView: React.FC<InquiriesViewProps> = ({ onConvertedToClient }) => {
  const { addToast } = useNotification();
  const todayStr = new Date().toISOString().split('T')[0];

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [onlyReference, setOnlyReference] = useState(false);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingInquiry, setEditingInquiry] = useState<InquiryRecord | null>(null);
  const [deletingInquiry, setDeletingInquiry] = useState<InquiryRecord | null>(null);

  const inquiries = db.getInquiries();

  const stats = useMemo(() => {
    const todayInquiries = inquiries.filter((i) => i.inquiry_date === todayStr).length;
    const referenceCases = inquiries.filter((i) => Boolean(i.care_of_reference?.trim())).length;
    const pendingFollowUps = inquiries.filter(
      (i) => i.status === 'New' || i.status === 'Follow-Up' || i.status === 'Quoted'
    ).length;
    return {
      todayInquiries,
      total: inquiries.length,
      referenceCases,
      pendingFollowUps,
    };
  }, [inquiries, todayStr]);

  const filteredInquiries = useMemo(() => {
    return inquiries.filter((i) => {
      const q = search.toLowerCase().trim();
      const matchesSearch =
        !q ||
        i.caller_name.toLowerCase().includes(q) ||
        i.phone.toLowerCase().includes(q) ||
        i.inquiry_ref.toLowerCase().includes(q) ||
        i.destination_interest.toLowerCase().includes(q) ||
        i.service_type.toLowerCase().includes(q) ||
        i.query_details.toLowerCase().includes(q) ||
        (i.care_of_reference && i.care_of_reference.toLowerCase().includes(q));

      const matchesDate =
        dateFilter === 'all' ||
        (dateFilter === 'today' ? i.inquiry_date === todayStr : i.inquiry_date === dateFilter);

      const matchesChannel = channelFilter === 'all' || i.channel === channelFilter;
      const matchesStatus = statusFilter === 'all' || i.status === statusFilter;
      const matchesReference = !onlyReference || Boolean(i.care_of_reference?.trim());

      return matchesSearch && matchesDate && matchesChannel && matchesStatus && matchesReference;
    });
  }, [inquiries, search, dateFilter, channelFilter, statusFilter, onlyReference, todayStr]);

  const handleStatusChange = (inquiry: InquiryRecord, nextStatus: InquiryStatus) => {
    db.updateInquiry(inquiry.id, { status: nextStatus });
    addToast(`${inquiry.inquiry_ref} status updated to ${nextStatus}.`, 'success');
  };

  const handleConvert = (inquiry: InquiryRecord) => {
    const client = db.convertInquiryToClient(inquiry.id);
    if (client) {
      addToast(
        `Converted ${inquiry.caller_name} to Client ${client.client_ref}${
          inquiry.care_of_reference ? ` (C/O: ${inquiry.care_of_reference})` : ''
        }.`,
        'success'
      );
      if (onConvertedToClient) onConvertedToClient();
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingInquiry) return;
    db.deleteInquiry(deletingInquiry.id);
    addToast(`Inquiry "${deletingInquiry.inquiry_ref}" deleted.`, 'info');
    setDeletingInquiry(null);
  };

  const handleExport = () => {
    if (filteredInquiries.length === 0) {
      addToast('No inquiries available to export.', 'info');
      return;
    }
    const rows = filteredInquiries.map((i) => ({
      'Inquiry Ref': i.inquiry_ref,
      Date: i.inquiry_date,
      Time: i.inquiry_time || '',
      'Caller Name': i.caller_name,
      Phone: i.phone,
      Channel: i.channel,
      'Care Of / Reference': i.care_of_reference || 'Direct',
      Destination: i.destination_interest,
      Service: i.service_type,
      'Quoted (PKR)': i.quoted_amount ? formatCurrency(i.quoted_amount) : '',
      'Follow-Up Date': i.follow_up_date || '',
      Status: i.status,
      Details: i.query_details,
    }));
    if (exportToCsv('daily_inquiries_calls_log', rows, 'Daily Inquiries & Care Of Reference Log')) {
      addToast(`Exported ${rows.length} inquiry record(s) to CSV.`, 'success');
    }
  };

  const getStatusClass = (status: InquiryStatus) => {
    switch (status) {
      case 'New':
        return 'text-red-600 dark:text-red-400 font-bold';
      case 'Follow-Up':
        return 'text-amber-600 dark:text-amber-400 font-bold';
      case 'Quoted':
        return 'text-[#0b1670] dark:text-blue-400 font-bold';
      case 'Converted':
        return 'text-[#0b1670] dark:text-blue-300 font-extrabold';
      case 'Closed':
        return 'text-slate-400 dark:text-slate-500 font-semibold';
    }
  };

  const channels: InquiryChannel[] = [
    'Phone Call',
    'WhatsApp',
    'Walk-In',
    'Reference / C/O',
    'Social Media',
    'Email',
  ];

  return (
    <div className="space-y-5">
      {/* 1. Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Today&apos;s Calls &amp; Queries
            </span>
            <div className="p-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600">
              <PhoneCall size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {stats.todayInquiries}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Logged for {formatDate(todayStr)}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Care Of / Reference Cases
            </span>
            <div className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-400">
              <UserCheck size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0b1670] dark:text-blue-400 tabular-nums">
            {stats.referenceCases}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Came via C/O reference</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Active Follow-Ups
            </span>
            <div className="p-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600">
              <Clock size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-red-600 dark:text-red-400 tabular-nums">
            {stats.pendingFollowUps}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Awaiting conversion / response</div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              Total Inquiry Log
            </span>
            <div className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <CheckCircle2 size={14} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {stats.total}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">All recorded queries</div>
        </div>
      </div>

      {/* 2. Search, Filters & Primary Action */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search caller name, phone, Care Of / Reference name, destination, or notes..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
            >
              <Download size={13} />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              onClick={() => {
                setEditingInquiry(null);
                setIsFormOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm shadow-red-600/20 whitespace-nowrap"
            >
              <Plus size={14} />
              <span>Log Call / Inquiry</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              onClick={() => setDateFilter('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                dateFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              All Dates
            </button>
            <button
              onClick={() => setDateFilter('today')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                dateFilter === 'today'
                  ? 'bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Today Only
            </button>
          </div>

          <input
            type="date"
            value={dateFilter !== 'all' && dateFilter !== 'today' ? dateFilter : ''}
            onChange={(e) => setDateFilter(e.target.value || 'all')}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] focus:outline-none focus:border-red-600"
            title="Filter by specific date"
          />

          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] focus:outline-none focus:border-red-600"
          >
            <option value="all">All Channels</option>
            {channels.map((ch) => (
              <option key={ch} value={ch}>{ch}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] focus:outline-none focus:border-red-600"
          >
            <option value="all">All Statuses</option>
            <option value="New">New</option>
            <option value="Follow-Up">Follow-Up</option>
            <option value="Quoted">Quoted</option>
            <option value="Converted">Converted</option>
            <option value="Closed">Closed</option>
          </select>

          <button
            onClick={() => setOnlyReference(!onlyReference)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-bold transition-colors whitespace-nowrap ${
              onlyReference
                ? 'bg-[#0b1670] text-white border-[#0b1670]'
                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#0b1670]'
            }`}
          >
            <UserCheck size={12} />
            <span>Care Of / Reference Only</span>
          </button>

          <div className="ml-auto text-[11px] text-slate-400 tabular-nums">
            Showing {filteredInquiries.length} entries
          </div>
        </div>
      </div>

      {/* 3. Inquiries Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {filteredInquiries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <PhoneCall size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
            <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
              No daily calls or inquiries recorded yet
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Log incoming calls, WhatsApp messages, walk-in queries, and Care Of / Reference cases here so every lead is tracked and included in your Daily CEO Report.
            </p>
            <button
              onClick={() => {
                setEditingInquiry(null);
                setIsFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
            >
              <Plus size={14} />
              <span>Log First Call / Inquiry</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Date &amp; Ref</th>
                  <th className="py-3 px-4">Caller &amp; Contact</th>
                  <th className="py-3 px-4">Care Of / Reference</th>
                  <th className="py-3 px-4">Destination &amp; Query</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredInquiries.map((inq) => (
                  <tr
                    key={inq.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors align-top"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {inq.inquiry_ref}
                      </div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5 tabular-nums">
                        <Calendar size={11} className="text-slate-400" />
                        <span>{formatDate(inq.inquiry_date)}</span>
                        {inq.inquiry_time && <span>· {inq.inquiry_time}</span>}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{inq.channel}</div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{inq.caller_name}</div>
                      <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1 mt-0.5">
                        <Phone size={11} className="text-slate-400" />
                        <span>{inq.phone}</span>
                      </div>
                      {inq.city && (
                        <div className="text-[10px] text-slate-400 mt-0.5">{inq.city}</div>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {inq.care_of_reference ? (
                        <div>
                          <div className="text-xs font-bold text-[#0b1670] dark:text-blue-400 flex items-center gap-1">
                            <UserCheck size={12} className="shrink-0" />
                            <span>C/O: {inq.care_of_reference}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">Referred Case</div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Direct Inquiry</span>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {inq.destination_interest} · {inq.service_type}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {inq.query_details}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400 mt-1 tabular-nums">
                        {inq.quoted_amount && (
                          <span className="font-semibold text-[#0b1670] dark:text-blue-400">
                            Quoted: {formatCurrency(inq.quoted_amount)}
                          </span>
                        )}
                        {inq.follow_up_date && (
                          <span>Follow-up: {formatDate(inq.follow_up_date)}</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <select
                        value={inq.status}
                        onChange={(e) => handleStatusChange(inq, e.target.value as InquiryStatus)}
                        className={`px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] focus:outline-none focus:border-red-600 ${getStatusClass(inq.status)}`}
                      >
                        <option value="New">New</option>
                        <option value="Follow-Up">Follow-Up</option>
                        <option value="Quoted">Quoted</option>
                        <option value="Converted">Converted</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        {inq.status !== 'Converted' && (
                          <button
                            onClick={() => handleConvert(inq)}
                            className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-[11px] font-bold flex items-center gap-1 transition-colors"
                            title="Convert inquiry to registered Client (carries Care Of reference)"
                          >
                            <UserPlus size={12} />
                            <span>To Client</span>
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setEditingInquiry(inq);
                            setIsFormOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0b1670] dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Edit inquiry"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => setDeletingInquiry(inq)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                          title="Delete inquiry"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Inquiry Confirmation Modal */}
      {deletingInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingInquiry(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Inquiry Record</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete inquiry <strong>{deletingInquiry.inquiry_ref}</strong> for{' '}
              <strong>{deletingInquiry.caller_name}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingInquiry(null)}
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

      {/* Create / Edit Inquiry Modal */}
      <InquiryFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingInquiry(null);
        }}
        inquiryToEdit={editingInquiry}
      />
    </div>
  );
};
