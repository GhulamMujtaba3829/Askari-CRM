import React, { useState, useEffect } from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { Sidebar, NavTab } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';

// Landing & Auth
import { WelcomePage } from './components/landing/WelcomePage';
import { LoginPage } from './components/auth/LoginPage';
import { ChangePasswordModal } from './components/auth/ChangePasswordModal';

// Views
import { OverviewRemindersWidget } from './components/dashboard/OverviewRemindersWidget';
import { OverviewTargetsWidget } from './components/dashboard/OverviewTargetsWidget';
import { KpiGrid } from './components/dashboard/KpiGrid';
import { ChartsSection } from './components/dashboard/ChartsSection';
import { ActivityFeed } from './components/dashboard/ActivityFeed';
import { PerformanceTargetsView } from './components/performance/PerformanceTargetsView';
import { InquiriesView } from './components/inquiries/InquiriesView';
import { InquiryFormModal } from './components/inquiries/InquiryFormModal';
import { ClientList } from './components/clients/ClientList';
import { ClientFormModal } from './components/clients/ClientFormModal';
import { ClientDetailModal } from './components/clients/ClientDetailModal';
import { ApplicationList } from './components/applications/ApplicationList';
import { ApplicationFormModal } from './components/applications/ApplicationFormModal';
import { DocumentManager } from './components/documents/DocumentManager';
import { TaskManager } from './components/tasks/TaskManager';
import { TaskFormModal } from './components/tasks/TaskFormModal';
import { DueAlertsModal } from './components/tasks/DueAlertsModal';
import { AppointmentCalendar } from './components/appointments/AppointmentCalendar';
import { DailyCeoReportView } from './components/reports/DailyCeoReportView';
import { ReportsCenter } from './components/reports/ReportsCenter';
import { FinanceLedger } from './components/finance/FinanceLedger';
import { NotificationCenter } from './components/notifications/NotificationCenter';
import { AuditLogViewer } from './components/audit/AuditLogViewer';
import { SettingsView } from './components/settings/SettingsView';
import { db } from './lib/database-adapter';
import { ClientRecord } from './types/crm';
import { AlertTriangle, Database } from 'lucide-react';

const MainPortal: React.FC = () => {
  const { isAuthenticated, isViewer } = useAuth();
  const [authView, setAuthView] = useState<'welcome' | 'login'>('welcome');

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Global modals
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNewInquiryOpen, setIsNewInquiryOpen] = useState(false);
  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [editingClientGlobal, setEditingClientGlobal] = useState<ClientRecord | null>(null);
  const [isNewAppOpen, setIsNewAppOpen] = useState(false);
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [isDueAlertsOpen, setIsDueAlertsOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [selectedClientIdForApp, setSelectedClientIdForApp] = useState<string | undefined>(undefined);
  const [viewingClientId, setViewingClientId] = useState<string | null>(null);

  const [filterDestination, setFilterDestination] = useState<string | undefined>(undefined);
  const [, setSyncTick] = useState(0);

  useEffect(() => {
    const unsub = db.subscribe(() => setSyncTick((t) => t + 1));
    return unsub;
  }, []);

  useEffect(() => {
    if (isViewer && activeTab !== 'overview' && activeTab !== 'daily_report') {
      setActiveTab('overview');
    }
  }, [isViewer, activeTab]);

  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if (isViewer) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [isViewer]);

  const handleNavigateTab = (tab: NavTab) => {
    if (isViewer && tab !== 'overview' && tab !== 'daily_report') {
      return;
    }
    if (tab !== 'applications') {
      setFilterDestination(undefined);
    }
    setActiveTab(tab);
  };

  const settings = db.getSettings();
  const syncStatus = db.getSyncStatus();

  if (!isAuthenticated) {
    if (authView === 'login') {
      return <LoginPage onBackToWelcome={() => setAuthView('welcome')} />;
    }
    return <WelcomePage onGoToLogin={() => setAuthView('login')} />;
  }

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors">
      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleNavigateTab}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ease-in-out print:pl-0 ${
          collapsed ? 'lg:pl-20' : 'lg:pl-68'
        }`}
      >
        {/* Sticky Header */}
        <Header
          activeTab={activeTab}
          onOpenSearch={() => !isViewer && setIsSearchOpen(true)}
          onOpenNewInquiry={() => !isViewer && setIsNewInquiryOpen(true)}
          onOpenNewClient={() => {
            if (isViewer) return;
            setEditingClientGlobal(null);
            setIsNewClientOpen(true);
          }}
          onOpenNewApplication={() => {
            if (isViewer) return;
            setSelectedClientIdForApp(undefined);
            setIsNewAppOpen(true);
          }}
          onOpenDueAlerts={() => !isViewer && setIsDueAlertsOpen(true)}
          onOpenChangePassword={() => !isViewer && setIsChangePasswordOpen(true)}
          setMobileOpen={setMobileOpen}
          onOpenSettings={() => handleNavigateTab('settings')}
        />

        {/* Dynamic Page Views */}
        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto space-y-6 print:p-0 print:max-w-none">
          {!isViewer && syncStatus.configured && !syncStatus.syncing && (!syncStatus.tableReady || syncStatus.error) && activeTab !== 'settings' && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200 print:hidden">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Supabase Cloud Sync Setup Incomplete</div>
                  <div className="text-[11px] opacity-90 mt-0.5">
                    {syncStatus.error || 'Run the Supabase SQL Setup Script in Supabase SQL Editor so data syncs across all browsers.'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleNavigateTab('settings')}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5 shrink-0 self-start sm:self-center"
              >
                <Database size={14} />
                <span>Fix in Settings</span>
              </button>
            </div>
          )}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <OverviewRemindersWidget
                onNavigateTab={handleNavigateTab}
                onOpenNewInquiry={() => !isViewer && setIsNewInquiryOpen(true)}
                onOpenNewClient={() => {
                  if (isViewer) return;
                  setEditingClientGlobal(null);
                  setIsNewClientOpen(true);
                }}
                onOpenNewApplication={() => {
                  if (isViewer) return;
                  setSelectedClientIdForApp(undefined);
                  setIsNewAppOpen(true);
                }}
                onScheduleTask={() => !isViewer && setIsNewTaskOpen(true)}
              />
              <OverviewTargetsWidget onNavigateTab={handleNavigateTab} />
              <KpiGrid onNavigateTab={handleNavigateTab} />
              <ChartsSection
                onNavigateTab={handleNavigateTab}
                onFilterDestination={(dest) => {
                  if (isViewer) return;
                  setFilterDestination(dest);
                  setActiveTab('applications');
                }}
              />
              <ActivityFeed onNavigateTab={handleNavigateTab} />
            </div>
          )}

          {!isViewer && activeTab === 'performance' && <PerformanceTargetsView />}

          {!isViewer && activeTab === 'inquiries' && (
            <InquiriesView onConvertedToClient={() => setActiveTab('clients')} />
          )}

          {!isViewer && activeTab === 'clients' && (
            <ClientList
              onOpenNewApplication={(clientId) => {
                setSelectedClientIdForApp(clientId);
                setIsNewAppOpen(true);
              }}
            />
          )}

          {!isViewer && activeTab === 'applications' && (
            <ApplicationList
              initialDestinationFilter={filterDestination}
              onOpenClientDossier={(cId) => setViewingClientId(cId)}
            />
          )}

          {!isViewer && activeTab === 'tasks' && <TaskManager />}

          {!isViewer && activeTab === 'documents' && <DocumentManager />}

          {!isViewer && activeTab === 'appointments' && <AppointmentCalendar />}

          {activeTab === 'daily_report' && <DailyCeoReportView />}

          {!isViewer && activeTab === 'reports' && <ReportsCenter />}

          {!isViewer && activeTab === 'finance' && <FinanceLedger />}

          {!isViewer && activeTab === 'notifications' && (
            <NotificationCenter onNavigateTab={handleNavigateTab} />
          )}

          {!isViewer && activeTab === 'audit' && <AuditLogViewer />}

          {!isViewer && activeTab === 'settings' && (
            <SettingsView onOpenChangePassword={() => setIsChangePasswordOpen(true)} />
          )}
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 py-4 px-6 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-800 dark:text-slate-200">
              {settings.company_name}
            </span>
            <span>·</span>
            <span>
              {isViewer
                ? 'Executive Read-Only Dashboard & Daily Report Portal'
                : 'Personal Performance & Case Operations CRM'}
            </span>
          </div>
          <div className="font-bold text-red-600 dark:text-red-400">
            Prepared by Ghulam Mujtaba
          </div>
        </footer>
      </div>

      {/* Global Modals (Owner only) */}
      {!isViewer && (
        <>
          <GlobalSearchModal
            isOpen={isSearchOpen}
            onClose={() => setIsSearchOpen(false)}
            onNavigateTab={handleNavigateTab}
            onSelectClient={(cId) => setViewingClientId(cId)}
          />

          <ClientFormModal
            isOpen={isNewClientOpen}
            onClose={() => {
              setIsNewClientOpen(false);
              setEditingClientGlobal(null);
            }}
            clientToEdit={editingClientGlobal}
            onSaved={() => {}}
          />

          <ApplicationFormModal
            isOpen={isNewAppOpen}
            onClose={() => {
              setIsNewAppOpen(false);
              setSelectedClientIdForApp(undefined);
            }}
            defaultClientId={selectedClientIdForApp}
            onSaved={() => {}}
          />

          <ClientDetailModal
            client={viewingClientId ? db.getClientById(viewingClientId) || null : null}
            isOpen={Boolean(viewingClientId)}
            onClose={() => setViewingClientId(null)}
            onEdit={(c) => {
              setViewingClientId(null);
              setEditingClientGlobal(c);
              setIsNewClientOpen(true);
            }}
            onNewApplication={(cId) => {
              setViewingClientId(null);
              setSelectedClientIdForApp(cId);
              setIsNewAppOpen(true);
            }}
          />

          <TaskFormModal
            isOpen={isNewTaskOpen}
            onClose={() => setIsNewTaskOpen(false)}
            onSaved={() => {}}
          />

          <DueAlertsModal
            isOpen={isDueAlertsOpen}
            onClose={() => setIsDueAlertsOpen(false)}
            onGoToTasks={() => handleNavigateTab('tasks')}
          />

          <ChangePasswordModal
            isOpen={isChangePasswordOpen}
            onClose={() => setIsChangePasswordOpen(false)}
          />

          <InquiryFormModal
            isOpen={isNewInquiryOpen}
            onClose={() => setIsNewInquiryOpen(false)}
          />
        </>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <MainPortal />
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
