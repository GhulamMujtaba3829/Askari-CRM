import React, { useState } from 'react';
import {
  Database,
  Building,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  KeyRound,
  AlertTriangle,
  X,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { testSupabaseConnection, getSupabaseCredentials } from '../../lib/supabase';
import { useNotification } from '../../context/NotificationContext';

interface SettingsViewProps {
  onOpenChangePassword?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onOpenChangePassword }) => {
  const { addToast } = useNotification();
  const currentSettings = db.getSettings();
  const viewerProfile = db.getProfiles().find((p) => p.role === 'viewer');

  // Read-Only Viewer Account state
  const [viewerName, setViewerName] = useState(viewerProfile?.full_name || 'CEO / Dashboard Viewer');
  const [viewerEmail, setViewerEmail] = useState(viewerProfile?.email || 'viewer@askari.pk');
  const [viewerPassword, setViewerPassword] = useState(viewerProfile?.password || 'askari2026');
  const [viewerActive, setViewerActive] = useState(viewerProfile?.is_active ?? true);
  const [showViewerPassword, setShowViewerPassword] = useState(false);

  // Portal/Business state
  const [companyName, setCompanyName] = useState(currentSettings.company_name);
  const [contactEmail, setContactEmail] = useState(currentSettings.contact_email);
  const [phone, setPhone] = useState(currentSettings.phone);
  const [address, setAddress] = useState(currentSettings.address);
  const [currency, setCurrency] = useState(currentSettings.default_currency);

  // Destinations & Categories
  const [destinations, setDestinations] = useState<string[]>(currentSettings.configured_destinations);
  const [newDest, setNewDest] = useState('');
  const [categories, setCategories] = useState<string[]>(currentSettings.configured_categories);
  const [newCat, setNewCat] = useState('');

  // Reset confirmation modal state
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Supabase connection state
  const creds = getSupabaseCredentials();
  const [supabaseUrl, setSupabaseUrl] = useState(creds.url);
  const [supabaseKey, setSupabaseKey] = useState(creds.anonKey);
  const [isTesting, setIsTesting] = useState(false);
  const [connectionResult, setConnectionResult] = useState<{ success: boolean; message: string } | null>(
    creds.isConfigured ? { success: true, message: 'Connected to live Supabase PostgreSQL instance' } : null
  );

  const handleSaveViewerAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewerEmail.trim() || viewerPassword.trim().length < 4) {
      addToast('Please provide a valid viewer email and a password of at least 4 characters.', 'error');
      return;
    }

    if (viewerProfile) {
      db.updateProfile(viewerProfile.id, {
        full_name: viewerName.trim() || 'CEO / Dashboard Viewer',
        email: viewerEmail.trim().toLowerCase(),
        password: viewerPassword.trim(),
        is_active: viewerActive,
      });
    } else {
      db.createProfile({
        full_name: viewerName.trim() || 'CEO / Dashboard Viewer',
        email: viewerEmail.trim().toLowerCase(),
        password: viewerPassword.trim(),
        role: 'viewer',
        department: 'Executive',
        is_active: viewerActive,
      });
    }

    addToast('Read-Only Dashboard & Report Viewer login updated.', 'success');
  };

  const handleSaveCompany = (e: React.FormEvent) => {
    e.preventDefault();
    db.updateSettings({
      company_name: companyName,
      contact_email: contactEmail,
      phone,
      address,
      default_currency: currency,
    });
    addToast('Portal details and preferences updated successfully.', 'success');
  };

  const handleAddDest = () => {
    if (!newDest.trim() || destinations.includes(newDest.trim())) return;
    const updated = [...destinations, newDest.trim()];
    setDestinations(updated);
    db.updateSettings({ configured_destinations: updated });
    setNewDest('');
    addToast(`Added destination country: ${newDest.trim()}`, 'success');
  };

  const handleRemoveDest = (dest: string) => {
    const updated = destinations.filter((d) => d !== dest);
    setDestinations(updated);
    db.updateSettings({ configured_destinations: updated });
    addToast(`Removed destination: ${dest}`, 'info');
  };

  const handleAddCat = () => {
    if (!newCat.trim() || categories.includes(newCat.trim())) return;
    const updated = [...categories, newCat.trim()];
    setCategories(updated);
    db.updateSettings({ configured_categories: updated });
    setNewCat('');
    addToast(`Added visa category: ${newCat.trim()}`, 'success');
  };

  const handleRemoveCat = (cat: string) => {
    const updated = categories.filter((c) => c !== cat);
    setCategories(updated);
    db.updateSettings({ configured_categories: updated });
    addToast(`Removed visa category: ${cat}`, 'info');
  };

  const handleTestAndSaveSupabase = async () => {
    setIsTesting(true);
    setConnectionResult(null);

    const res = await testSupabaseConnection(supabaseUrl.trim(), supabaseKey.trim());
    setIsTesting(false);

    if (res.success) {
      localStorage.setItem('vcp_supabase_url', supabaseUrl.trim());
      localStorage.setItem('vcp_supabase_key', supabaseKey.trim());
      setConnectionResult({ success: true, message: 'Connection verified! Supabase is fully reachable.' });
      addToast('Supabase configuration saved & verified successfully!', 'success');
    } else {
      setConnectionResult({ success: false, message: res.error || 'Failed to connect to Supabase.' });
      addToast('Connection failed. Please check your Supabase URL and Key.', 'error');
    }
  };

  const confirmResetSeed = () => {
    db.resetToSeed();
    setShowResetConfirm(false);
    addToast('Database cleared and reset to zero.', 'info');
    setTimeout(() => window.location.reload(), 400);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* 1. Security & Password */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
            <KeyRound size={18} />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Account Security & Password
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Update your personal portal sign-in password at any time
            </p>
          </div>
        </div>
        {onOpenChangePassword && (
          <button
            type="button"
            onClick={onOpenChangePassword}
            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold transition-colors shadow-xs"
          >
            Change Password
          </button>
        )}
      </div>

      {/* 1B. Read-Only Dashboard & Report Viewer Login Management */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-400">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Read-Only Dashboard &amp; Daily Report Viewer Login
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Separate view-only login (for CEO or Reviewer) — can view Dashboard &amp; download Daily Reports without editing anything
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setViewerActive(!viewerActive)}
            className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors self-start sm:self-center ${
              viewerActive
                ? 'bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-300 border-blue-200 dark:border-blue-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
            }`}
          >
            {viewerActive ? 'Viewer Login Active' : 'Viewer Login Disabled'}
          </button>
        </div>

        <form onSubmit={handleSaveViewerAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Viewer Display Name
              </label>
              <input
                type="text"
                required
                value={viewerName}
                onChange={(e) => setViewerName(e.target.value)}
                placeholder="CEO / Dashboard Viewer"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Viewer Login Email
              </label>
              <input
                type="email"
                required
                value={viewerEmail}
                onChange={(e) => setViewerEmail(e.target.value)}
                placeholder="viewer@askari.pk"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-[#0b1670]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Viewer Password
              </label>
              <div className="relative">
                <input
                  type={showViewerPassword ? 'text' : 'password'}
                  required
                  value={viewerPassword}
                  onChange={(e) => setViewerPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full pl-3 pr-9 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-[#0b1670]"
                />
                <button
                  type="button"
                  onClick={() => setShowViewerPassword(!showViewerPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showViewerPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Permissions: Overview Dashboard (Read-Only) + Daily CEO Report (View &amp; Download only). Editing, deleting, and Settings are locked.
            </span>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0b1670] hover:bg-[#132294] font-bold text-white transition-colors shadow-xs shrink-0"
            >
              Save Viewer Credentials
            </button>
          </div>
        </form>
      </div>

      {/* 2. Supabase Cloud Database Configuration */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-400">
              <Database size={18} />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                Supabase PostgreSQL & Cloud Sync
              </h3>
              <p className="text-[11px] text-slate-500">
                Optional connection parameters to your Supabase PostgreSQL project
              </p>
            </div>
          </div>
          <span className={`px-2.5 py-1 rounded-full font-bold text-[11px] border ${
            connectionResult?.success
              ? 'bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-300 border-blue-200 dark:border-blue-800'
              : 'bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/50'
          }`}>
            {connectionResult?.success ? 'Supabase Connected' : 'Local Storage Active'}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Supabase Project URL (VITE_SUPABASE_URL)
            </label>
            <input
              type="text"
              value={supabaseUrl}
              onChange={(e) => setSupabaseUrl(e.target.value)}
              placeholder="https://xyzcompany.supabase.co"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Supabase Public Anon Key (VITE_SUPABASE_ANON_KEY)
            </label>
            <input
              type="password"
              value={supabaseKey}
              onChange={(e) => setSupabaseKey(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-none focus:border-red-500"
            />
          </div>

          {connectionResult && (
            <div className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              connectionResult.success
                ? 'bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800 text-[#0b1670] dark:text-blue-300'
                : 'bg-red-500/10 border-red-500/20 text-red-700 dark:text-red-300'
            }`}>
              {connectionResult.success ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{connectionResult.message}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-slate-400">
              Migrations file ready at <code className="text-red-600 dark:text-red-400">/supabase/migrations/20261013000000_init_schema.sql</code>
            </span>
            <button
              onClick={handleTestAndSaveSupabase}
              disabled={isTesting || !supabaseUrl || !supabaseKey}
              className="px-4 py-2 rounded-xl bg-[#0b1670] hover:bg-[#132294] text-white font-bold transition-colors disabled:opacity-50 flex items-center gap-1.5 shadow-xs"
            >
              {isTesting ? <RefreshCw size={14} className="animate-spin" /> : <Database size={14} />}
              <span>{isTesting ? 'Verifying...' : 'Save & Test Supabase'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Portal Profile Details */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4 text-xs">
        <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
            <Building size={18} />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              Portal Profile & Preferences
            </h3>
            <p className="text-[11px] text-slate-500">
              Operations workspace title, contact information, and default invoicing currency
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveCompany} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Portal Title
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Primary Contact Email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Contact Phone
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Default Invoicing Currency
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
              >
                <option value="USD">USD ($) United States Dollar</option>
                <option value="GBP">GBP (£) British Pound</option>
                <option value="EUR">EUR (€) Euro</option>
                <option value="PKR">PKR (₨) Pakistani Rupee</option>
                <option value="AED">AED (د.إ) UAE Dirham</option>
                <option value="CAD">CAD ($) Canadian Dollar</option>
                <option value="AUD">AUD ($) Australian Dollar</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Office Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 font-bold text-white transition-colors shadow-xs"
            >
              Save Portal Profile
            </button>
          </div>
        </form>
      </div>

      {/* 4. Configured Visa Destinations & Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        {/* Destinations */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            Configured Visa Destinations ({destinations.length})
          </h4>
          <div className="flex gap-2">
            <input
              type="text"
              value={newDest}
              onChange={(e) => setNewDest(e.target.value)}
              placeholder="e.g. Netherlands, Japan..."
              className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
            />
            <button
              onClick={handleAddDest}
              className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-2 max-h-40 overflow-y-auto">
            {destinations.map((d) => (
              <span
                key={d}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium flex items-center gap-1.5"
              >
                <span>{d}</span>
                <button
                  onClick={() => handleRemoveDest(d)}
                  className="text-slate-400 hover:text-red-600 font-bold"
                  title={`Delete ${d}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Categories */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
            Configured Visa Categories ({categories.length})
          </h4>
          <div className="flex gap-2">
            <input
              type="text"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="e.g. Digital Nomad, Medical..."
              className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
            />
            <button
              onClick={handleAddCat}
              className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-2 max-h-40 overflow-y-auto">
            {categories.map((c) => (
              <span
                key={c}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium flex items-center gap-1.5"
              >
                <span>{c}</span>
                <button
                  onClick={() => handleRemoveCat(c)}
                  className="text-slate-400 hover:text-red-600 font-bold"
                  title={`Delete ${c}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 5. Portal Maintenance & About */}
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs text-xs space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
              System Maintenance & Ownership
            </h4>
            <p className="text-[11px] text-slate-500">
              Single-User Client & Visa Operations Architecture
            </p>
          </div>
          <button
            onClick={() => setShowResetConfirm(true)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-red-50 hover:border-red-200 hover:text-red-700 dark:hover:bg-red-950/30 flex items-center gap-1.5 transition-colors"
            title="Clear all records and reset workspace to zero"
          >
            <RefreshCw size={13} />
            <span>Reset Local Store</span>
          </button>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-sm font-bold text-red-600 dark:text-red-400">
            Managed by Ghulam Mujtaba
          </div>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed text-[11px]">
            Dedicated single-user operations workspace for managing client profiles, visa applications, document checklists, appointments, reminders, and financial invoices with full edit and delete control.
          </p>
        </div>
      </div>

      {/* Reset Database Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={() => setShowResetConfirm(false)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600">
                  <AlertTriangle size={18} />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Reset Local Store</h3>
              </div>
              <button
                onClick={() => setShowResetConfirm(false)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Clear all clients, cases, invoices, targets, and activity logs to reset the workspace back to zero?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={confirmResetSeed}
                className="px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
