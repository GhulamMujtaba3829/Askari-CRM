import React, { useState } from 'react';
import {
  DollarSign,
  Plus,
  Download,
  Trash2,
} from 'lucide-react';
import { InvoiceRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/date-utils';
import { exportToCsv } from '../../lib/export-utils';
import { useNotification } from '../../context/NotificationContext';
import { InvoiceModal } from './InvoiceModal';
import { PaymentModal } from './PaymentModal';

type DeleteFinanceTarget =
  | { type: 'invoice'; id: string; label: string }
  | { type: 'payment'; id: string; label: string }
  | null;

export const FinanceLedger: React.FC = () => {
  const { addToast } = useNotification();
  const [activeTab, setActiveTab] = useState<'invoices' | 'payments'>('invoices');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [targetInvoiceForPay, setTargetInvoiceForPay] = useState<InvoiceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteFinanceTarget>(null);

  const invoices = db.getInvoices();
  const payments = db.getPayments();

  const totalInvoiced = invoices.reduce((sum, i) => sum + Number(i.total_amount), 0);
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const totalOutstanding = Math.max(0, totalInvoiced - totalPaid);
  const realizationRate = totalInvoiced > 0 ? Math.round((totalPaid / totalInvoiced) * 100) : 0;

  const filteredInvoices = invoices.filter(
    (i) => statusFilter === 'all' || i.status === statusFilter
  );

  const handleExportInvoices = () => {
    const rows = invoices.map((i) => {
      const client = db.getClientById(i.client_id);
      return {
        'Invoice Ref': i.invoice_ref,
        Client: client ? client.full_name : 'N/A',
        Description: i.description,
        'Total Amount': formatCurrency(i.total_amount),
        'Paid Amount': formatCurrency(i.paid_amount),
        'Outstanding Balance': formatCurrency(Math.max(0, i.total_amount - i.paid_amount)),
        Status: i.status,
        'Due Date': formatDate(i.due_date),
      };
    });
    const exported = exportToCsv('visa_invoices_registry', rows, 'Official Invoicing Ledger');
    if (!exported) {
      addToast('No invoices available to export.', 'info');
    } else {
      addToast(`Exported ${rows.length} invoice(s) to CSV.`, 'success');
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'invoice') {
      db.deleteInvoice(deleteTarget.id);
      addToast(`Invoice "${deleteTarget.label}" deleted.`, 'info');
    } else {
      db.deletePayment(deleteTarget.id);
      addToast(`Payment receipt "${deleteTarget.label}" deleted and invoice balance updated.`, 'info');
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-4">
      {/* Financial Health Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-medium text-slate-500 block">Total Invoiced Billing</span>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {formatCurrency(totalInvoiced)}
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">{invoices.length} invoices issued</span>
        </div>

        <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 shadow-xs">
          <span className="text-[11px] font-medium text-[#0b1670] dark:text-blue-300 block">Verified Collected Funds</span>
          <div className="text-xl font-bold text-[#0b1670] dark:text-blue-400 mt-1 tabular-nums">
            {formatCurrency(totalPaid)}
          </div>
          <span className="text-[10px] text-[#0b1670]/80 dark:text-blue-300/80 mt-0.5 block">{payments.length} verified transactions</span>
        </div>

        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/20 shadow-xs">
          <span className="text-[11px] font-medium text-red-700 dark:text-red-400 block">Outstanding Receivables</span>
          <div className="text-xl font-bold text-red-600 dark:text-red-400 mt-1 tabular-nums">
            {formatCurrency(totalOutstanding)}
          </div>
          <span className="text-[10px] text-red-600/80 mt-0.5 block">Pending collection</span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="text-[11px] font-medium text-slate-500 block">Collection Realization</span>
          <div className="text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {realizationRate}%
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Cashflow yield ratio</span>
        </div>
      </div>

      {/* Action and Tab Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              activeTab === 'invoices'
                ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-800'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Invoices &amp; Receivables ({invoices.length})
          </button>
          <button
            onClick={() => setActiveTab('payments')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              activeTab === 'payments'
                ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200 dark:border-red-800'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Payment Receipts ({payments.length})
          </button>

          {activeTab === 'invoices' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-600"
            >
              <option value="all">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Partial">Partial</option>
              <option value="Pending">Pending</option>
            </select>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportInvoices}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Export Ledger</span>
          </button>

          <button
            onClick={() => {
              setTargetInvoiceForPay(null);
              setIsPaymentModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0b1670] hover:bg-[#132294] text-white transition-colors shadow-xs"
          >
            <DollarSign size={14} />
            <span>Record Payment</span>
          </button>

          <button
            onClick={() => setIsInvoiceModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm shadow-red-600/20"
          >
            <Plus size={14} />
            <span>Issue Invoice</span>
          </button>
        </div>
      </div>

      {/* Main Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        {activeTab === 'invoices' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Invoice Ref</th>
                  <th className="py-3 px-4">Client Dossier</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Total Billed</th>
                  <th className="py-3 px-4">Paid Realized</th>
                  <th className="py-3 px-4">Balance Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-slate-400">
                      No invoices found.
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv) => {
                    const client = db.getClientById(inv.client_id);
                    const balance = Math.max(0, inv.total_amount - inv.paid_amount);

                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                          {inv.invoice_ref}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{client ? client.full_name : 'N/A'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{client ? client.client_ref : ''}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 max-w-xs truncate">
                          {inv.description}
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(inv.total_amount)}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#0b1670] dark:text-blue-400 tabular-nums">
                          {formatCurrency(inv.paid_amount)}
                        </td>
                        <td className="py-3 px-4 font-bold text-red-600 dark:text-red-400 tabular-nums">
                          {formatCurrency(balance)}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-bold ${
                              inv.status === 'Paid'
                                ? 'text-[#0b1670] dark:text-blue-400'
                                : inv.status === 'Partial'
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-500'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {inv.status !== 'Paid' && (
                              <button
                                onClick={() => {
                                  setTargetInvoiceForPay(inv);
                                  setIsPaymentModalOpen(true);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-red-700 dark:text-red-300 font-semibold text-[11px]"
                              >
                                Collect
                              </button>
                            )}
                            <button
                              onClick={() => setDeleteTarget({ type: 'invoice', id: inv.id, label: inv.invoice_ref })}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Delete invoice"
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
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-4">Receipt ID</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Amount Collected</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Transaction Code</th>
                  <th className="py-3 px-4">Date &amp; Time</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-400">
                      No payment receipts recorded yet.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => {
                    const client = db.getClientById(p.client_id);
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono text-slate-500">{p.id}</td>
                        <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                          {client ? client.full_name : 'N/A'}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#0b1670] dark:text-blue-400 tabular-nums">
                          {formatCurrency(p.amount)}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                          {p.payment_method}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                          {p.transaction_ref || 'N/A'}
                        </td>
                        <td className="py-3 px-4 text-slate-400 text-[11px]">
                          {formatDateTime(p.payment_date)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => setDeleteTarget({ type: 'payment', id: p.id, label: `${formatCurrency(p.amount)} (${p.id})` })}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Delete payment receipt"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeleteTarget(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {deleteTarget.type === 'invoice' ? 'Delete Invoice' : 'Delete Payment Receipt'}
            </h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {deleteTarget.type === 'invoice'
                ? `Delete invoice ${deleteTarget.label} and all linked payment receipts?`
                : `Delete payment receipt ${deleteTarget.label}? The parent invoice balance will be recalculated automatically.`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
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

      <InvoiceModal
        isOpen={isInvoiceModalOpen}
        onClose={() => setIsInvoiceModalOpen(false)}
        onSaved={() => {}}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => {
          setIsPaymentModalOpen(false);
          setTargetInvoiceForPay(null);
        }}
        invoiceToPay={targetInvoiceForPay}
        onSaved={() => {}}
      />
    </div>
  );
};
