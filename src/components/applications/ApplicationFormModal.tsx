import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { ApplicationRecord, VisaCategory, CaseStage, ClientPriority, PaymentStatus } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface ApplicationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  appToEdit?: ApplicationRecord | null;
  defaultClientId?: string;
  onSaved: (app: ApplicationRecord) => void;
}

export const ApplicationFormModal: React.FC<ApplicationFormModalProps> = ({
  isOpen,
  onClose,
  appToEdit,
  defaultClientId,
  onSaved,
}) => {
  const { addToast } = useNotification();
  const clients = db.getClients();
  const settings = db.getSettings();

  const [useQuickClient, setUseQuickClient] = useState(false);
  const [quickClientName, setQuickClientName] = useState('');
  const [quickClientPhone, setQuickClientPhone] = useState('');

  const [formData, setFormData] = useState({
    client_id: defaultClientId || (clients[0]?.id || ''),
    destination_country: settings.configured_destinations[0] || 'United Kingdom',
    visa_category: 'Visit / Tourist' as VisaCategory,
    care_of_reference: '',
    current_stage: 'New Lead' as CaseStage,
    priority: 'Normal' as ClientPriority,
    target_submission_date: '',
    appointment_date: '',
    submission_date: '',
    tracking_reference: '',
    decision_outcome: 'Pending' as 'Pending' | 'Approved' | 'Refused' | 'Withdrawn' | 'Closed',
    refusal_reason: '',
    next_action: '',
    next_follow_up_date: '',
    internal_notes: '',
    payment_status: 'Pending' as PaymentStatus,
  });

  const todayStr = new Date().toISOString().split('T')[0];

  useEffect(() => {
    if (!isOpen) return;
    const latestClients = db.getClients();
    const latestSettings = db.getSettings();

    if (appToEdit) {
      setUseQuickClient(false);
      setQuickClientName('');
      setQuickClientPhone('');
      setFormData({
        client_id: appToEdit.client_id,
        destination_country: appToEdit.destination_country,
        visa_category: appToEdit.visa_category,
        care_of_reference: appToEdit.care_of_reference || '',
        current_stage: appToEdit.current_stage,
        priority: appToEdit.priority,
        target_submission_date: appToEdit.target_submission_date || '',
        appointment_date: appToEdit.appointment_date || '',
        submission_date: appToEdit.submission_date || '',
        tracking_reference: appToEdit.tracking_reference || '',
        decision_outcome: appToEdit.decision_outcome || 'Pending',
        refusal_reason: appToEdit.refusal_reason || '',
        next_action: appToEdit.next_action || '',
        next_follow_up_date: appToEdit.next_follow_up_date || '',
        internal_notes: appToEdit.internal_notes || '',
        payment_status: appToEdit.payment_status,
      });
    } else {
      const targetDefault = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const initialClientId = defaultClientId || (latestClients[0]?.id || '');
      const initialClient = latestClients.find((c) => c.id === initialClientId);
      setUseQuickClient(latestClients.length === 0);
      setQuickClientName('');
      setQuickClientPhone('');
      setFormData({
        client_id: initialClientId,
        destination_country: latestSettings.configured_destinations[0] || 'United Kingdom',
        visa_category: 'Visit / Tourist',
        care_of_reference: initialClient?.care_of_reference || '',
        current_stage: 'New Lead',
        priority: 'Normal',
        target_submission_date: targetDefault,
        appointment_date: '',
        submission_date: '',
        tracking_reference: '',
        decision_outcome: 'Pending',
        refusal_reason: '',
        next_action: 'Initial documentation assessment',
        next_follow_up_date: '',
        internal_notes: '',
        payment_status: 'Pending',
      });
    }
  }, [appToEdit, defaultClientId, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let resolvedClientId = formData.client_id;

    if (!appToEdit && useQuickClient) {
      if (!quickClientName.trim()) {
        addToast('Please enter a client name for this case.', 'error');
        return;
      }
      const createdClient = db.createClient({
        full_name: quickClientName.trim(),
        email: `${quickClientName.trim().toLowerCase().replace(/[^a-z0-9]/g, '.') || 'client'}@client.local`,
        phone: quickClientPhone.trim() || '+92 300 0000000',
        country_of_residence: 'Pakistan',
        nationality: 'Pakistani',
        preferred_language: 'English',
        lead_source: formData.care_of_reference?.trim()
          ? `Care Of / Ref: ${formData.care_of_reference.trim()}`
          : 'Direct',
        care_of_reference: formData.care_of_reference?.trim() || undefined,
        priority: formData.priority,
        status: 'In Consultation',
      });
      resolvedClientId = createdClient.id;
    } else if (!resolvedClientId) {
      addToast('Please select a client for this case.', 'error');
      return;
    }

    const payload = { ...formData, client_id: resolvedClientId };

    if (appToEdit) {
      const updated = db.updateApplication(appToEdit.id, payload);
      if (updated) {
        addToast(`Visa application ${updated.application_ref} updated.`);
        onSaved(updated);
        onClose();
      }
    } else {
      const created = db.createApplication(payload);
      addToast(`New visa case initiated: ${created.application_ref}`, 'success');
      onSaved(created);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden z-50">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {appToEdit ? `Edit Case: ${appToEdit.application_ref}` : 'Initiate New Visa Case'}
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto max-h-[80vh] space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-medium text-slate-700 dark:text-slate-300">
                  Client Dossier *
                </label>
                {!appToEdit && clients.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setUseQuickClient((prev) => !prev)}
                    className="text-[11px] font-bold text-[#0b1670] dark:text-blue-400 hover:underline"
                  >
                    {useQuickClient ? 'Select Existing Client' : '+ Quick New Client'}
                  </button>
                )}
              </div>
              {!appToEdit && useQuickClient ? (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={quickClientName}
                    onChange={(e) => setQuickClientName(e.target.value)}
                    placeholder="Client full name *"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  />
                  <input
                    type="text"
                    value={quickClientPhone}
                    onChange={(e) => setQuickClientPhone(e.target.value)}
                    placeholder="Phone (+92...)"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  />
                </div>
              ) : (
                <select
                  required
                  value={formData.client_id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    if (!appToEdit) {
                      const prevClient = clients.find((c) => c.id === formData.client_id);
                      const nextClient = clients.find((c) => c.id === nextId);
                      const shouldReplaceRef =
                        !formData.care_of_reference ||
                        formData.care_of_reference === (prevClient?.care_of_reference || '');
                      setFormData({
                        ...formData,
                        client_id: nextId,
                        care_of_reference: shouldReplaceRef
                          ? nextClient?.care_of_reference || ''
                          : formData.care_of_reference,
                      });
                    } else {
                      setFormData({ ...formData, client_id: nextId });
                    }
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                >
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.full_name} ({c.client_ref} — {c.country_of_residence})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Destination Country *
              </label>
              <select
                required
                value={formData.destination_country}
                onChange={(e) => setFormData({ ...formData, destination_country: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                {settings.configured_destinations.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Visa Category *
              </label>
              <select
                required
                value={formData.visa_category}
                onChange={(e) => setFormData({ ...formData, visa_category: e.target.value as VisaCategory })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                {settings.configured_categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Processing Stage
              </label>
              <select
                value={formData.current_stage}
                onChange={(e) => setFormData({ ...formData, current_stage: e.target.value as CaseStage })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                <option value="New Lead">New Lead</option>
                <option value="Initial Assessment">Initial Assessment</option>
                <option value="Consultation">Consultation</option>
                <option value="Documents Pending">Documents Pending</option>
                <option value="Documents Under Review">Documents Under Review</option>
                <option value="Application Preparation">Application Preparation</option>
                <option value="Ready for Submission">Ready for Submission</option>
                <option value="Submitted">Submitted</option>
                <option value="Awaiting Decision">Awaiting Decision</option>
                <option value="Approved">Approved</option>
                <option value="Refused">Refused</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Priority Level
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value as ClientPriority })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Target Submission Date
              </label>
              <input
                type="date"
                min={!appToEdit ? todayStr : undefined}
                value={formData.target_submission_date}
                onChange={(e) => setFormData({ ...formData, target_submission_date: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Tracking Reference (VFS/TLS/Embassy)
              </label>
              <input
                type="text"
                value={formData.tracking_reference}
                onChange={(e) => setFormData({ ...formData, tracking_reference: e.target.value })}
                placeholder="e.g. GWF082910482"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-[#0b1670] dark:text-blue-400 mb-1">
                Care Of / Reference By (Optional)
              </label>
              <input
                type="text"
                value={formData.care_of_reference}
                onChange={(e) => setFormData({ ...formData, care_of_reference: e.target.value })}
                placeholder="e.g. C/O Haji Tariq Mahmood"
                className="w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Next Action Plan
            </label>
            <input
              type="text"
              value={formData.next_action}
              onChange={(e) => setFormData({ ...formData, next_action: e.target.value })}
              placeholder="e.g. Request bank balance confirmation letter and employer NOC"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Internal Case Notes
            </label>
            <textarea
              rows={3}
              value={formData.internal_notes}
              onChange={(e) => setFormData({ ...formData, internal_notes: e.target.value })}
              placeholder="Special instructions, visa history, sponsor details..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5 transition-colors"
            >
              <Check size={14} />
              <span>{appToEdit ? 'Save Changes' : 'Create Case'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
