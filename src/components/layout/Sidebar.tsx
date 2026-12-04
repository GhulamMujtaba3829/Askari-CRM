import React from 'react';
import {
  LayoutDashboard,
  Target,
  Users,
  FileText,
  CheckSquare,
  FolderOpen,
  Calendar,
  BarChart3,
  DollarSign,
  Bell,
  ShieldCheck,
  Settings,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  LogOut,
  PhoneCall,
  FileCheck2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useNotification } from '../../context/NotificationContext';

const ASKARI_LOGO_URL = '/assets/aistudio/askari_logo_cropped.png';

export type NavTab =
  | 'overview'
  | 'performance'
  | 'inquiries'
  | 'clients'
  | 'applications'
  | 'tasks'
  | 'documents'
  | 'appointments'
  | 'daily_report'
  | 'reports'
  | 'finance'
  | 'notifications'
  | 'audit'
  | 'settings';

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
}) => {
  const { currentUser, logout, isViewer } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { unreadCount } = useNotification();

  const allNavItems = [
    { id: 'overview' as NavTab, label: 'Overview', icon: LayoutDashboard },
    { id: 'performance' as NavTab, label: 'Performance & Targets', icon: Target },
    { id: 'inquiries' as NavTab, label: 'Daily Inquiries & Calls', icon: PhoneCall },
    { id: 'clients' as NavTab, label: 'Clients', icon: Users },
    { id: 'applications' as NavTab, label: 'Visa Cases', icon: FileText },
    { id: 'tasks' as NavTab, label: 'Tasks & Reminders', icon: CheckSquare },
    { id: 'documents' as NavTab, label: 'Document Vault', icon: FolderOpen },
    { id: 'appointments' as NavTab, label: 'Appointments', icon: Calendar },
    { id: 'daily_report' as NavTab, label: 'Daily CEO Report', icon: FileCheck2 },
    { id: 'reports' as NavTab, label: 'Reports & Exports', icon: BarChart3 },
    { id: 'finance' as NavTab, label: 'Finance & Billing', icon: DollarSign },
    { id: 'notifications' as NavTab, label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'audit' as NavTab, label: 'Audit Logs', icon: ShieldCheck },
    { id: 'settings' as NavTab, label: 'Settings', icon: Settings },
  ];

  const navItems = isViewer
    ? allNavItems.filter((item) => item.id === 'overview' || item.id === 'daily_report')
    : allNavItems;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-40 lg:hidden print:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 flex flex-col transition-all duration-300 ease-in-out border-r print:hidden
          bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-200 dark:border-slate-800
          ${collapsed ? 'w-20' : 'w-68'}
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Brand Header with Askari Travels & Tours Logo */}
        <div className="h-[72px] flex items-center justify-between px-3 border-b border-slate-100 dark:border-slate-800 gap-2">
          <div className="flex items-center min-w-0 flex-1">
            {!collapsed ? (
              <div className="bg-white rounded-xl px-2.5 py-1.5 border border-slate-100 dark:border-transparent max-w-full">
                <img
                  src={ASKARI_LOGO_URL}
                  alt="Askari Travels & Tours"
                  referrerPolicy="no-referrer"
                  className="h-10 w-auto max-w-full object-contain block"
                />
              </div>
            ) : (
              <div className="w-10 text-center font-black text-xs tracking-wider">
                <span className="text-[#0b1670] dark:text-blue-400">A</span>
                <span className="text-red-600">TT</span>
              </div>
            )}
          </div>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>

        {/* Navigation items */}
        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileOpen(false);
                }}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-red-50 dark:bg-red-600/15 text-red-600 dark:text-red-400 border border-red-200/80 dark:border-red-600/30 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60'
                }`}
              >
                <Icon size={17} className={isActive ? 'text-red-600 dark:text-red-400 shrink-0' : 'text-slate-400 shrink-0'} />
                {!collapsed && (
                  <span className="flex-1 text-left truncate">{item.label}</span>
                )}
                {!collapsed && item.badge && item.badge > 0 ? (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-red-600 text-white tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* User Card, Theme Toggle, & Logout */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
          <div className="flex items-center justify-between mb-2 gap-1">
            <button
              onClick={toggleTheme}
              className="flex items-center gap-1.5 p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 text-xs flex-1 justify-center transition-colors"
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              {!collapsed && (
                <span className="text-[11px] font-medium">{theme === 'dark' ? 'Light' : 'Dark'}</span>
              )}
            </button>

            <button
              onClick={logout}
              className="flex items-center gap-1.5 p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs flex-1 justify-center transition-colors"
              title="Sign out of portal"
            >
              <LogOut size={14} />
              {!collapsed && <span className="text-[11px] font-medium">Log out</span>}
            </button>
          </div>

          {!collapsed && (
            <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                {currentUser.full_name}
              </div>
              <div className="text-[10px] text-[#0b1670] dark:text-blue-400 font-semibold truncate">
                {isViewer ? 'Read-Only' : 'Owner'} · {currentUser.email}
              </div>
              <div className="mt-2 text-[10px] text-slate-400 text-center font-semibold tracking-tight">
                Prepared by Ghulam Mujtaba
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
