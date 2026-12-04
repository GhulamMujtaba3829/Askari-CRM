import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { PaymentRecord, InvoiceRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatCurrency } from '../../lib/date-utils';
import { useNotification } from '../../context/NotificationContext';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceToPay?: InvoiceRecord | null;
  onSaved: (payment: PaymentRecord) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  isOpen,
  onClose,
  invoiceToPay,
  onSaved,
}) => {
  const { addToast } = useNotification();
  const invoices = db.getInvoices().filter((i) => i.status !== 'Paid');

  const [selectedInvoiceId, setSelectedInvoiceId] = useState(invoiceToPay?.id || invoices[0]?.id || '');
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentRecord['payment_method']>('Bank Transfer');
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');

  const targetInvoice = invoiceToPay || invoices.find((i) => i.id === selectedInvoiceId);
  const outstanding = targetInvoice ? Math.max(0, targetInvoice.total_amount - targetInvoice.paid_amount) : 0;

  React.useEffect(() => {
    if (targetInvoice) {
      setAmount(targetInvoice.total_amount - targetInvoice.paid_amount);
    }
  }, [selectedInvoiceId, invoiceToPay]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetInvoice || amount <= 0) {
      addToast('Please enter a valid payment collection amount.', 'error');
      return;
    }

    const created = db.recordPayment({
      invoice_id: targetInvoice.id,
      client_id: targetInvoice.client_id,
      amount: Number(amount),
      payment_method: paymentMethod,
      transaction_ref: transactionRef,
      payment_date: new Date().toISOString(),
      notes,
    });

    addToast(`Payment of ${formatCurrency(amount)} recorded successfully!`, 'success');
    onSaved(created);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Record Fee Payment Receipt
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!invoiceToPay && (
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Outstanding Invoice *
              </label>
              <select
                value={selectedInvoiceId}
                onChange={(e) => setSelectedInvoiceId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.invoice_ref} — {inv.description} (Due: {formatCurrency(inv.total_amount - inv.paid_amount)})
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetInvoice && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-[11px] text-red-800 dark:text-red-300">
              <div>Invoice: <strong>{targetInvoice.invoice_ref}</strong></div>
              <div>Remaining Balance: <strong>{formatCurrency(outstanding)}</strong></div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Amount (PKR) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={outstanding || 100000000}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Method *
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentRecord['payment_method'])}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Bank Transfer">Bank Wire / Swift</option>
                <option value="Credit Card">Credit Card Terminal</option>
                <option value="Online Gateway">Online Gateway (Stripe)</option>
                <option value="Cash">Cash at Reception</option>
                <option value="Cheque">Banker Cheque</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Transaction / Bank Reference Code
            </label>
            <input
              type="text"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              placeholder="e.g. HBL-FT-9812401, STRIPE-TX-883"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Internal Receipt Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. First installment received for university visa filing..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#0b1670] hover:bg-[#132294] font-bold text-white flex items-center gap-1.5"
            >
              <Check size={14} />
              <span>Record Payment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
