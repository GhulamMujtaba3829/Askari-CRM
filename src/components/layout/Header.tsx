import React, { useState } from 'react';
import {
  Menu,
  Search,
  Bell,
  Database,
  Plus,
  LogOut,
  Clock,
  KeyRound,
  Sun,
  Moon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';
import { db } from '../../lib/database-adapter';
import { NavTab } from './Sidebar';

interface HeaderProps {
  activeTab: NavTab;
  onOpenSearch: () => void;
  onOpenNewInquiry: () => void;
  onOpenNewClient: () => void;
  onOpenNewApplication: () => void;
  onOpenDueAlerts: () => void;
  onOpenChangePassword: () => void;
  setMobileOpen: (open: boolean) => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onOpenSearch,
  onOpenNewInquiry,
  onOpenNewClient,
  onOpenNewApplication,
  onOpenDueAlerts,
  onOpenChangePassword,
  setMobileOpen,
  onOpenSettings,
}) => {
  const { currentUser, logout, isViewer } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotification();
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);

  const syncStatus = db.getSyncStatus();
  const isSupabaseConnected = syncStatus.configured && syncStatus.tableReady && !syncStatus.error;
  const isSupabasePendingSetup = syncStatus.configured && !isSupabaseConnected;

  const now = new Date();
  const tasksWithReminders = db.getTasks().filter(
    (t) => t.status !== 'Completed' && (new Date(t.due_date) < now || t.priority === 'Urgent')
  );

  const tabTitles: Record<NavTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Executive Overview',
      subtitle: isViewer
        ? 'Read-only live dashboard, KPIs, target progress & pipeline graphs'
        : 'Real-time KPIs, target records, task reminders & pipeline graphs',
    },
    performance: { title: 'Performance & Targets', subtitle: 'Personal performance metrics, monthly/quarterly target goals & achievement tracking' },
    inquiries: { title: 'Daily Inquiries & Calls', subtitle: 'Daily phone calls, WhatsApp queries, walk-ins & Care Of / Reference leads' },
    clients: { title: 'Client Registry', subtitle: 'Manage client profiles, contacts, Care Of references & full records' },
    applications: { title: 'Visa Applications', subtitle: 'End-to-end case workflows, tracking codes & embassy outcomes' },
    tasks: { title: 'Tasks & Deadlines', subtitle: 'Scheduled reminders, client follow-ups & deadline alerts' },
    documents: { title: 'Document Vault', subtitle: 'Document metadata, compliance checklists & verification tracking' },
    appointments: { title: 'Consultation Calendar', subtitle: 'Client interviews, pre-biometrics sessions & meeting schedules' },
    daily_report: {
      title: 'Daily CEO Report (EOD)',
      subtitle: isViewer
        ? 'View & download day-end operational and PKR revenue briefing'
        : 'Complete day-end operational & PKR revenue briefing for CEO submission',
    },
    reports: { title: 'Reports & Analytics', subtitle: 'Daily CEO EOD report, visa pipelines, destination stats & CSV exports' },
    finance: { title: 'Finance & Billing Ledger', subtitle: 'Invoices, fee receipts, partial payments & outstanding balances' },
    notifications: { title: 'Notifications', subtitle: 'Important case alerts, task reminders & activity updates' },
    audit: { title: 'Activity & Audit Logs', subtitle: 'Chronological event history across all operations' },
    settings: { title: 'System Configuration', subtitle: 'Portal details, password security, categories & Supabase setup' },
  };

  const currentTabInfo = tabTitles[activeTab] || { title: 'Dashboard', subtitle: '' };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between transition-colors print:hidden">
      {/* Left title & mobile trigger */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setMobileOpen(true)}
          className="p-2 -ml-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
            {currentTabInfo.title}
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block truncate max-w-md">
            {currentTabInfo.subtitle}
          </p>
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {isViewer && (
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] font-bold text-[#0b1670] dark:text-blue-300">
            Read-Only Mode
          </span>
        )}

        {/* Clickable Due Alerts Button (Owner only) */}
        {!isViewer && (
          <button
            type="button"
            onClick={onOpenDueAlerts}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
              tasksWithReminders.length > 0
                ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800 hover:bg-red-100 dark:hover:bg-red-900/50'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
            title="View due alerts and urgent tasks"
          >
            <Clock size={13} className={tasksWithReminders.length > 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-400'} />
            <span className="tabular-nums">{tasksWithReminders.length} Due Alerts</span>
          </button>
        )}

        {/* Working Theme Toggle Button in Header */}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} />}
        </button>

        {/* Storage status button (Owner only) */}
        {!isViewer && (
          <button
            onClick={onOpenSettings}
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors ${
              isSupabaseConnected
                ? 'bg-blue-50 dark:bg-blue-950/40 text-[#0b1670] dark:text-blue-300 border-blue-200 dark:border-blue-800'
                : isSupabasePendingSetup
                ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
            title={
              isSupabaseConnected
                ? 'Live Supabase cloud sync active'
                : isSupabasePendingSetup
                ? syncStatus.error || 'Supabase table setup required'
                : 'Configure Supabase & System Settings'
            }
          >
            <Database
              size={12}
              className={
                isSupabaseConnected
                  ? 'text-[#0b1670] dark:text-blue-400'
                  : isSupabasePendingSetup
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500'
              }
            />
            <span>
              {isSupabaseConnected
                ? 'Supabase Live'
                : isSupabasePendingSetup
                ? 'Sync Setup Needed'
                : 'Local Store'}
            </span>
          </button>
        )}

        {/* Global Search trigger (Owner only) */}
        {!isViewer && (
          <button
            onClick={onOpenSearch}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 transition-colors"
          >
            <Search size={14} />
            <span className="hidden md:inline font-medium">Search...</span>
            <kbd className="hidden md:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 rounded border border-slate-300 dark:border-slate-700 text-slate-400">
              ⌘K
            </kbd>
          </button>
        )}

        {/* Quick Add Menu (Owner only) */}
        {!isViewer && (
          <div className="relative">
            <button
              onClick={() => setShowPlusMenu(!showPlusMenu)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm shadow-red-600/20"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">New</span>
            </button>

            {showPlusMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowPlusMenu(false)} />
                <div className="absolute right-0 mt-2 w-52 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 py-1.5 z-50 text-xs">
                  <button
                    onClick={() => {
                      setShowPlusMenu(false);
                      onOpenNewInquiry();
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-red-50 dark:hover:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2"
                  >
                    <span>+ Log Call / Inquiry</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowPlusMenu(false);
                      onOpenNewClient();
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-red-50 dark:hover:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2"
                  >
                    <span>+ New Client Record</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowPlusMenu(false);
                      onOpenNewApplication();
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-red-50 dark:hover:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2"
                  >
                    <span>+ New Visa Case</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Notifications Dropdown (Owner only) */}
        {!isViewer && (
          <div className="relative">
            <button
              onClick={() => setShowNotifMenu(!showNotifMenu)}
              className="relative p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Notifications"
              aria-label="View notifications"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600 ring-2 ring-white dark:ring-slate-900" />
              )}
            </button>

            {showNotifMenu && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowNotifMenu(false)} />
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-3 z-50">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                      Notifications ({unreadCount} unread)
                    </span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllAsRead}
                        className="text-[11px] font-semibold text-red-600 dark:text-red-400 hover:underline"
                      >
                        Mark all as read
                      </button>
                    )}
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-400">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => markAsRead(n.id)}
                          className={`p-2.5 rounded-xl text-xs cursor-pointer transition-colors ${
                            n.is_read
                              ? 'bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400'
                              : 'bg-red-50/60 dark:bg-red-950/30 text-slate-900 dark:text-white font-medium border border-red-200 dark:border-red-900/50'
                          }`}
                        >
                          <div className="font-bold">{n.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {n.message}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="flex items-center gap-2 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div
              className={`w-7 h-7 rounded-lg text-white font-bold text-xs flex items-center justify-center shadow-xs ${
                isViewer ? 'bg-[#0b1670]' : 'bg-red-600'
              }`}
            >
              {currentUser.full_name.charAt(0)}
            </div>
            <div className="text-left hidden lg:block pr-1">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-tight">
                {currentUser.full_name.split(' ')[0]}
              </div>
              <div
                className={`text-[10px] font-semibold ${
                  isViewer ? 'text-[#0b1670] dark:text-blue-400' : 'text-red-600 dark:text-red-400'
                }`}
              >
                {isViewer ? 'Read-Only' : 'Owner'}
              </div>
            </div>
          </button>

          {showProfileMenu && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowProfileMenu(false)} />
              <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-2 z-50 text-xs space-y-1">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="font-bold text-slate-900 dark:text-white text-xs">
                    {currentUser.full_name}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono truncate">
                    {currentUser.email}
                  </div>
                </div>

                {!isViewer && (
                  <button
                    onClick={() => {
                      setShowProfileMenu(false);
                      onOpenChangePassword();
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold flex items-center gap-2"
                  >
                    <KeyRound size={14} className="text-red-600" />
                    <span>Change Password</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    setShowProfileMenu(false);
                    logout();
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-bold flex items-center gap-2"
                >
                  <LogOut size={14} />
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
