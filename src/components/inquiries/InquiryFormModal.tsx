import React, { useState, useEffect } from 'react';
import { X, Check, PhoneCall, UserCheck } from 'lucide-react';
import { InquiryRecord, InquiryChannel, InquiryStatus } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface InquiryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  inquiryToEdit?: InquiryRecord | null;
  onSaved?: (inquiry: InquiryRecord) => void;
}

const CHANNELS: InquiryChannel[] = [
  'Phone Call',
  'WhatsApp',
  'Walk-In',
  'Reference / C/O',
  'Social Media',
  'Email',
];

const STATUSES: InquiryStatus[] = ['New', 'Follow-Up', 'Quoted', 'Converted', 'Closed'];

export const InquiryFormModal: React.FC<InquiryFormModalProps> = ({
  isOpen,
  onClose,
  inquiryToEdit,
  onSaved,
}) => {
  const { addToast } = useNotification();
  const settings = db.getSettings();
  const todayStr = new Date().toISOString().split('T')[0];

  const getCurrentTimeStr = () => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  };

  const [isViaReference, setIsViaReference] = useState(false);
  const [formData, setFormData] = useState({
    inquiry_date: todayStr,
    inquiry_time: getCurrentTimeStr(),
    caller_name: '',
    phone: '',
    email: '',
    city: '',
    channel: 'Phone Call' as InquiryChannel,
    destination_interest: settings.configured_destinations[0] || 'United Kingdom',
    service_type: settings.configured_categories[0] || 'Visit / Tourist',
    care_of_reference: '',
    query_details: '',
    quoted_amount: '',
    follow_up_date: '',
    status: 'New' as InquiryStatus,
  });

  useEffect(() => {
    if (!isOpen) return;
    const currentSettings = db.getSettings();
    const currentDateStr = new Date().toISOString().split('T')[0];

    if (inquiryToEdit) {
      const hasRef = Boolean(inquiryToEdit.care_of_reference?.trim());
      setIsViaReference(hasRef || inquiryToEdit.channel === 'Reference / C/O');
      setFormData({
        inquiry_date: inquiryToEdit.inquiry_date,
        inquiry_time: inquiryToEdit.inquiry_time || '',
        caller_name: inquiryToEdit.caller_name,
        phone: inquiryToEdit.phone,
        email: inquiryToEdit.email || '',
        city: inquiryToEdit.city || '',
        channel: inquiryToEdit.channel,
        destination_interest: inquiryToEdit.destination_interest,
        service_type: inquiryToEdit.service_type,
        care_of_reference: inquiryToEdit.care_of_reference || '',
        query_details: inquiryToEdit.query_details,
        quoted_amount: inquiryToEdit.quoted_amount ? String(inquiryToEdit.quoted_amount) : '',
        follow_up_date: inquiryToEdit.follow_up_date || '',
        status: inquiryToEdit.status,
      });
    } else {
      setIsViaReference(false);
      setFormData({
        inquiry_date: currentDateStr,
        inquiry_time: getCurrentTimeStr(),
        caller_name: '',
        phone: '',
        email: '',
        city: '',
        channel: 'Phone Call',
        destination_interest: currentSettings.configured_destinations[0] || 'United Kingdom',
        service_type: currentSettings.configured_categories[0] || 'Visit / Tourist',
        care_of_reference: '',
        query_details: '',
        quoted_amount: '',
        follow_up_date: '',
        status: 'New',
      });
    }
  }, [inquiryToEdit, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.caller_name.trim() || !formData.phone.trim() || !formData.query_details.trim()) {
      addToast('Please fill in caller name, phone number, and query details.', 'error');
      return;
    }

    if (isViaReference && !formData.care_of_reference.trim()) {
      addToast('Please mention the Care Of / Reference person name.', 'error');
      return;
    }

    const payload = {
      inquiry_date: formData.inquiry_date,
      inquiry_time: formData.inquiry_time || undefined,
      caller_name: formData.caller_name.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim() || undefined,
      city: formData.city.trim() || undefined,
      channel: formData.channel,
      destination_interest: formData.destination_interest.trim() || 'General',
      service_type: formData.service_type.trim() || 'Visa Inquiry',
      care_of_reference: formData.care_of_reference.trim() || undefined,
      query_details: formData.query_details.trim(),
      quoted_amount: formData.quoted_amount ? Number(formData.quoted_amount) : undefined,
      follow_up_date: formData.follow_up_date || undefined,
      status: formData.status,
    };

    if (inquiryToEdit) {
      const updated = db.updateInquiry(inquiryToEdit.id, payload);
      if (updated) {
        addToast(`Inquiry ${updated.inquiry_ref} updated.`, 'success');
        if (onSaved) onSaved(updated);
        onClose();
      }
    } else {
      const created = db.createInquiry(payload);
      addToast(`Daily inquiry logged: ${created.inquiry_ref}`, 'success');
      if (onSaved) onSaved(created);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden z-50">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600">
              <PhoneCall size={16} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {inquiryToEdit ? `Edit Inquiry: ${inquiryToEdit.inquiry_ref}` : 'Log Daily Call / Client Inquiry'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Record daily phone calls, WhatsApp queries, walk-ins &amp; Care Of reference leads
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto max-h-[82vh] space-y-4 text-xs">
          {/* Date, Time & Channel */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Inquiry Date *
              </label>
              <input
                type="date"
                required
                min={!inquiryToEdit ? todayStr : undefined}
                value={formData.inquiry_date}
                onChange={(e) => setFormData({ ...formData, inquiry_date: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Call / Query Time
              </label>
              <input
                type="time"
                value={formData.inquiry_time}
                onChange={(e) => setFormData({ ...formData, inquiry_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Inquiry Channel *
              </label>
              <select
                value={formData.channel}
                onChange={(e) => {
                  const ch = e.target.value as InquiryChannel;
                  setFormData({ ...formData, channel: ch });
                  if (ch === 'Reference / C/O') setIsViaReference(true);
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              >
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Care Of / By Reference Highlight Box */}
          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck size={15} className="text-[#0b1670] dark:text-blue-400 shrink-0" />
                <div>
                  <span className="font-bold text-[#0b1670] dark:text-blue-300 block">
                    Care Of / By Reference (Optional)
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Did this caller or case come through someone&apos;s reference?
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsViaReference(false);
                    setFormData({ ...formData, care_of_reference: '' });
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    !isViaReference
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Direct Inquiry
                </button>
                <button
                  type="button"
                  onClick={() => setIsViaReference(true)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    isViaReference
                      ? 'bg-[#0b1670] text-white'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  Care Of / Reference
                </button>
              </div>
            </div>

            {isViaReference && (
              <div>
                <input
                  type="text"
                  value={formData.care_of_reference}
                  onChange={(e) => setFormData({ ...formData, care_of_reference: e.target.value })}
                  placeholder="Enter Care Of / Reference Name, relation or contact (e.g. C/O Haji Tariq Mahmood — Friend / Sub-Agent)"
                  className="w-full px-3 py-2 rounded-lg border border-blue-300 dark:border-blue-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
                />
              </div>
            )}
          </div>

          {/* Caller Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Caller / Client Name *
              </label>
              <input
                type="text"
                required
                value={formData.caller_name}
                onChange={(e) => setFormData({ ...formData, caller_name: e.target.value })}
                placeholder="Full name of caller or applicant"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Phone / WhatsApp Number *
              </label>
              <input
                type="text"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+92 300 0000000"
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
                placeholder="e.g. Rawalpindi, Lahore, Islamabad"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Email Address (Optional)
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="caller@example.com"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Destination / Route Interest
              </label>
              <input
                type="text"
                list="askari-destinations-list"
                value={formData.destination_interest}
                onChange={(e) => setFormData({ ...formData, destination_interest: e.target.value })}
                placeholder="e.g. United Kingdom, Saudi Arabia / Umrah, UAE"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
              <datalist id="askari-destinations-list">
                {settings.configured_destinations.map((d) => (
                  <option key={d} value={d} />
                ))}
                <option value="Saudi Arabia / Umrah" />
                <option value="Domestic / Air Ticketing" />
              </datalist>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Service / Visa Type
              </label>
              <input
                type="text"
                list="askari-services-list"
                value={formData.service_type}
                onChange={(e) => setFormData({ ...formData, service_type: e.target.value })}
                placeholder="e.g. Visit Visa, Umrah Package, Air Ticket"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
              />
              <datalist id="askari-services-list">
                {settings.configured_categories.map((c) => (
                  <option key={c} value={c} />
                ))}
                <option value="Umrah Package" />
                <option value="Air Ticketing / Flight" />
                <option value="Hotel & Tour Package" />
                <option value="Document Attestation" />
              </datalist>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Quoted Fee / Package (PKR)
              </label>
              <input
                type="number"
                min="0"
                value={formData.quoted_amount}
                onChange={(e) => setFormData({ ...formData, quoted_amount: e.target.value })}
                placeholder="Optional quote in PKR"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600 tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Follow-up Date
                </label>
                <input
                  type="date"
                  min={!inquiryToEdit ? todayStr : undefined}
                  value={formData.follow_up_date}
                  onChange={(e) => setFormData({ ...formData, follow_up_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Inquiry Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value as InquiryStatus })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Call / Query Discussion Details *
            </label>
            <textarea
              rows={3}
              required
              value={formData.query_details}
              onChange={(e) => setFormData({ ...formData, query_details: e.target.value })}
              placeholder="Write down what the caller asked, requirements discussed, travel dates, or next follow-up action..."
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
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <Check size={14} />
              <span>{inquiryToEdit ? 'Save Changes' : 'Log Inquiry'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
