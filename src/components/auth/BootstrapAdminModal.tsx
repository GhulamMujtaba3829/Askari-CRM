import React, { useState } from 'react';
import { ShieldCheck, Lock, Mail, User, Check } from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface BootstrapAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompleted: () => void;
}

export const BootstrapAdminModal: React.FC<BootstrapAdminModalProps> = ({
  isOpen,
  onClose,
  onCompleted,
}) => {
  const { addToast } = useNotification();
  const [adminName, setAdminName] = useState('Ghulam Mujtaba');
  const [adminEmail, setAdminEmail] = useState('mujtabaqureshi3829@gmail.com');
  const [password, setPassword] = useState('14112001');
  const [confirmPassword, setConfirmPassword] = useState('14112001');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmail.trim() || !adminName.trim()) {
      addToast('Please enter administrator name and email.', 'error');
      return;
    }
    if (password && password !== confirmPassword) {
      addToast('Passwords do not match.', 'error');
      return;
    }

    db.updateSettings({ is_bootstrap_completed: true });
    db.logAudit({
      action: 'MASTER_ADMIN_BOOTSTRAPPED',
      resource_type: 'SYSTEM',
      resource_id: 'primary',
      metadata: { admin_name: adminName, admin_email: adminEmail },
    });

    addToast('Master Administrator initialized securely!', 'success');
    onCompleted();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md" />

      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 z-50 text-xs">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center font-bold">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Master Admin Account Setup
            </h3>
            <p className="text-[11px] text-slate-500">
              One-time initial ownership provisioning
            </p>
          </div>
        </div>

        <p className="text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">
          Initialize the primary owner account for <strong>Operations Portal</strong>. This account holds full administrative control and security settings.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Owner Legal Name
            </label>
            <input
              type="text"
              required
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Designated Owner Email
            </label>
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Initial Master Password
            </label>
            <input
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Confirm Password
            </label>
            <input
              type="password"
              placeholder="••••••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white flex items-center justify-center gap-1.5 transition-colors shadow-md shadow-red-600/20"
            >
              <Check size={16} />
              <span>Complete Master Admin Bootstrap</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
