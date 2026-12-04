import React, { useState, useEffect } from 'react';
import { X, Check } from 'lucide-react';
import { ClientRecord, ClientPriority, ClientStatus } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface ClientFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientToEdit?: ClientRecord | null;
  onSaved: (client: ClientRecord) => void;
}

export const ClientFormModal: React.FC<ClientFormModalProps> = ({
  isOpen,
  onClose,
  clientToEdit,
  onSaved,
}) => {
  const { addToast } = useNotification();

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    country_of_residence: 'Pakistan',
    city: '',
    nationality: 'Pakistani',
    preferred_language: 'English',
    date_of_birth: '',
    passport_number: '',
    passport_expiry: '',
    lead_source: 'Direct Inquiry',
    care_of_reference: '',
    priority: 'Normal' as ClientPriority,
    status: 'New Lead' as ClientStatus,
    internal_remarks: '',
  });

  useEffect(() => {
    if (clientToEdit) {
      setFormData({
        full_name: clientToEdit.full_name,
        email: clientToEdit.email,
        phone: clientToEdit.phone,
        country_of_residence: clientToEdit.country_of_residence,
        city: clientToEdit.city || '',
        nationality: clientToEdit.nationality,
        preferred_language: clientToEdit.preferred_language || 'English',
        date_of_birth: clientToEdit.date_of_birth || '',
        passport_number: clientToEdit.passport_number || '',
        passport_expiry: clientToEdit.passport_expiry || '',
        lead_source: clientToEdit.lead_source,
        care_of_reference: clientToEdit.care_of_reference || '',
        priority: clientToEdit.priority,
        status: clientToEdit.status,
        internal_remarks: clientToEdit.internal_remarks || '',
      });
    } else {
      setFormData({
        full_name: '',
        email: '',
        phone: '',
        country_of_residence: 'Pakistan',
        city: '',
        nationality: 'Pakistani',
        preferred_language: 'English',
        date_of_birth: '',
        passport_number: '',
        passport_expiry: '',
        lead_source: 'Direct Inquiry',
        care_of_reference: '',
        priority: 'Normal',
        status: 'New Lead',
        internal_remarks: '',
      });
    }
  }, [clientToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.full_name.trim() || !formData.email.trim() || !formData.phone.trim()) {
      addToast('Please enter legal name, email, and phone number.', 'error');
      return;
    }

    if (clientToEdit) {
      const updated = db.updateClient(clientToEdit.id, formData);
      if (updated) {
        addToast(`Client profile for ${updated.full_name} updated successfully.`);
        onSaved(updated);
        onClose();
      }
    } else {
      const created = db.createClient(formData);
      addToast(`Client record created: ${created.client_ref}`);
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
            {clientToEdit ? 'Edit Client Record' : 'Register New Client'}
          </h2>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto max-h-[80vh] space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Full Legal Name *
              </label>
              <input
                type="text"
                required
                value={formData.full_name}
                onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                placeholder="e.g. Dr. Hamza Farooq"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="client@example.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Phone Number (with Country Code) *
              </label>
              <input
                type="text"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+92 300 1234567"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Country of Residence
              </label>
              <input
                type="text"
                value={formData.country_of_residence}
                onChange={(e) => setFormData({ ...formData, country_of_residence: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                City
              </label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                placeholder="e.g. Lahore, Dubai, London"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Nationality
              </label>
              <input
                type="text"
                value={formData.nationality}
                onChange={(e) => setFormData({ ...formData, nationality: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Passport Number
              </label>
              <input
                type="text"
                value={formData.passport_number}
                onChange={(e) => setFormData({ ...formData, passport_number: e.target.value })}
                placeholder="Optional at initial inquiry"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Passport Expiry Date
              </label>
              <input
                type="date"
                value={formData.passport_expiry}
                onChange={(e) => setFormData({ ...formData, passport_expiry: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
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
                Client Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as ClientStatus })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                <option value="New Lead">New Lead</option>
                <option value="In Consultation">In Consultation</option>
                <option value="Active Processing">Active Processing</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Inquiry / Lead Source
              </label>
              <select
                value={formData.lead_source}
                onChange={(e) => setFormData({ ...formData, lead_source: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                <option value="Direct Inquiry">Direct Inquiry</option>
                <option value="Phone Call">Phone Call</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Walk-In">Walk-In</option>
                <option value="Reference / Care Of">Reference / Care Of</option>
                <option value="Social Media">Social Media</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-[#0b1670] dark:text-blue-400 mb-1">
                Care Of / Reference By (Optional)
              </label>
              <input
                type="text"
                value={formData.care_of_reference}
                onChange={(e) => setFormData({ ...formData, care_of_reference: e.target.value })}
                placeholder="e.g. C/O Haji Tariq Mahmood (Friend / Agent)"
                className="w-full px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Internal Remarks &amp; Eligibility Notes
            </label>
            <textarea
              rows={3}
              value={formData.internal_remarks}
              onChange={(e) => setFormData({ ...formData, internal_remarks: e.target.value })}
              placeholder="Record initial discussions, target countries, qualifications..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5 transition-colors"
            >
              <Check size={14} />
              <span>{clientToEdit ? 'Save Changes' : 'Register Client'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
