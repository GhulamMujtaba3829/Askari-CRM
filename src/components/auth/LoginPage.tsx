import React, { useState } from 'react';
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { db } from '../../lib/database-adapter';

const ASKARI_LOGO_URL = '/assets/aistudio/askari_logo_cropped.png';

interface LoginPageProps {
  onBackToWelcome: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onBackToWelcome }) => {
  const { login, profiles } = useAuth();
  const ownerProfile = profiles.find((p) => p.role === 'master_admin');
  const viewerProfile = profiles.find((p) => p.role === 'viewer');

  const [email, setEmail] = useState(ownerProfile?.email || 'mujtabaqureshi3829@gmail.com');
  const [password, setPassword] = useState(ownerProfile?.password === '14112001' ? '14112001' : '');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isForgotPasswordOpen, setIsForgotPasswordOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const res = login(email, password);
    if (!res.success) {
      setErrorMsg(res.error || 'Invalid credentials.');
    }
  };

  const handleFillOwner = () => {
    setEmail(ownerProfile?.email || 'mujtabaqureshi3829@gmail.com');
    setPassword(ownerProfile?.password === '14112001' ? '14112001' : '');
    setErrorMsg('');
  };

  const handleFillViewer = () => {
    if (!viewerProfile) return;
    setEmail(viewerProfile.email);
    setPassword(viewerProfile.password === 'askari2026' ? 'askari2026' : '');
    setErrorMsg('');
  };

  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail) return;
    setResetSent(true);
    db.logAudit({
      action: 'PASSWORD_RESET_REQUESTED',
      resource_type: 'AUTH',
      metadata: { email: resetEmail },
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 font-sans transition-colors">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <div>
          <button
            onClick={onBackToWelcome}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-red-600 mb-5 transition-colors group px-3 py-1.5 rounded-full hover:bg-white dark:hover:bg-slate-900 border border-transparent hover:border-slate-200 dark:hover:border-slate-800"
          >
            <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Welcome</span>
          </button>
        </div>

        <div className="inline-block bg-white rounded-2xl px-4 py-2.5 border border-slate-200/80 shadow-xs mb-3">
          <img
            src={ASKARI_LOGO_URL}
            alt="Askari Travels & Tours"
            referrerPolicy="no-referrer"
            className="h-14 sm:h-16 w-auto object-contain mx-auto block"
          />
        </div>

        <h2 className="text-xl font-black text-[#0b1670] dark:text-white tracking-tight">
          Personal Performance &amp; Operations CRM
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Sign in as Owner for full control, or Read-Only Viewer for Dashboard &amp; Daily Report access
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-slate-900 py-8 px-6 sm:px-10 rounded-3xl shadow-xl shadow-slate-200/60 dark:shadow-black/40 border border-slate-200 dark:border-slate-800 space-y-5">
          {/* Quick-fill Account Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <button
              type="button"
              onClick={handleFillOwner}
              className={`p-3 rounded-2xl border text-left transition-all ${
                email.trim().toLowerCase() === (ownerProfile?.email || '').toLowerCase()
                  ? 'bg-red-50/70 dark:bg-red-950/30 border-red-300 dark:border-red-800'
                  : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-red-300'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-bold text-red-700 dark:text-red-400 text-[11px]">
                  Owner Login
                </span>
                <Sparkles size={12} className="text-red-600 shrink-0" />
              </div>
              <span className="text-[10px] text-slate-600 dark:text-slate-300 truncate block font-mono mt-0.5">
                {ownerProfile?.email || 'mujtabaqureshi3829@gmail.com'}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Full edit access</span>
            </button>

            {viewerProfile && viewerProfile.is_active && (
              <button
                type="button"
                onClick={handleFillViewer}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  email.trim().toLowerCase() === viewerProfile.email.toLowerCase()
                    ? 'bg-blue-50/80 dark:bg-blue-950/30 border-[#0b1670] dark:border-blue-600'
                    : 'bg-slate-50/80 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-[#0b1670]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-[#0b1670] dark:text-blue-300 text-[11px]">
                    Viewer Login
                  </span>
                  <Eye size={12} className="text-[#0b1670] dark:text-blue-400 shrink-0" />
                </div>
                <span className="text-[10px] text-slate-600 dark:text-slate-300 truncate block font-mono mt-0.5">
                  {viewerProfile.email}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Dashboard &amp; Report only</span>
              </button>
            )}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
              <span className="font-medium">{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="mujtabaqureshi3829@gmail.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium placeholder-slate-400 focus:outline-none focus:border-[#0b1670] focus:ring-2 focus:ring-[#0b1670]/10 transition-all shadow-xs"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setIsForgotPasswordOpen(true)}
                  className="text-[11px] font-semibold text-red-600 hover:text-red-700 dark:text-red-400"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-medium placeholder-slate-400 focus:outline-none focus:border-[#0b1670] focus:ring-2 focus:ring-[#0b1670]/10 transition-all shadow-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-red-600/20 flex items-center justify-center gap-2 hover:-translate-y-0.5 active:translate-y-0"
            >
              <ShieldCheck size={16} />
              <span>Sign In to Portal</span>
            </button>
          </form>
        </div>

        <div className="mt-6 text-center text-xs text-slate-400 font-medium">
          Prepared by Ghulam Mujtaba
        </div>
      </div>

      {/* Forgot Password Modal */}
      {isForgotPasswordOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setIsForgotPasswordOpen(false)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">Reset Password</h3>
            <p className="text-slate-500 dark:text-slate-400 mb-4">
              Enter your registered email to receive a password recovery link.
            </p>

            {resetSent ? (
              <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 text-[#0b1670] dark:text-blue-300 space-y-3">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 size={16} className="text-[#0b1670] dark:text-blue-400" />
                  <span>Recovery Dispatched</span>
                </div>
                <p className="text-[11px]">
                  Password reset link sent to {resetEmail}. If this account is active, please check your inbox.
                </p>
                <button
                  onClick={() => {
                    setIsForgotPasswordOpen(false);
                    setResetSent(false);
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#0b1670] hover:bg-[#132294] text-white font-bold"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                <input
                  type="email"
                  required
                  placeholder="mujtabaqureshi3829@gmail.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-red-600"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsForgotPasswordOpen(false)}
                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
                  >
                    Send Recovery Email
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
