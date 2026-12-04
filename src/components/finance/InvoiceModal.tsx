import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { InvoiceRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface InvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (invoice: InvoiceRecord) => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const { addToast } = useNotification();
  const clients = db.getClients();
  const applications = db.getApplications();

  const todayStr = new Date().toISOString().split('T')[0];
  const getDefaultDueStr = () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [clientId, setClientId] = useState(clients[0]?.id || '');
  const [applicationId, setApplicationId] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState(150000);
  const [dueDate, setDueDate] = useState(getDefaultDueStr);

  useEffect(() => {
    if (!isOpen) return;
    const latestClients = db.getClients();
    setClientId((prev) =>
      latestClients.some((c) => c.id === prev) ? prev : latestClients[0]?.id || ''
    );
    setApplicationId('');
    setDescription('');
    setAmount(150000);
    setDueDate(getDefaultDueStr());
  }, [isOpen]);

  if (!isOpen) return null;

  const clientApps = applications.filter((a) => a.client_id === clientId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId || !description.trim() || !amount || !dueDate) {
      addToast('Please select a client and fill all invoice billing fields.', 'error');
      return;
    }

    const created = db.createInvoice({
      client_id: clientId,
      application_id: applicationId || undefined,
      description: description.trim(),
      total_amount: Number(amount),
      currency: 'PKR',
      status: 'Pending',
      due_date: dueDate,
    });

    addToast(`Invoice generated: ${created.invoice_ref}`, 'success');
    onSaved(created);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            Generate Client Fee Invoice
          </h3>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Client *
            </label>
            <select
              required
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setApplicationId('');
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              {clients.length === 0 ? (
                <option value="">No registered clients available — register a client first</option>
              ) : (
                clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.full_name} ({c.client_ref})</option>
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
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="">General Retainer / Assessment</option>
              {clientApps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.application_ref} — {a.destination_country} ({a.visa_category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Invoice Item Description *
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Legal Retainer & Embassy Submission Service Fee"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Billed Amount (PKR) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Payment Due Date *
              </label>
              <input
                type="date"
                required
                min={todayStr}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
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
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5"
            >
              <Check size={14} />
              <span>Issue Invoice</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
