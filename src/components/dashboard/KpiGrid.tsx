import React from 'react';
import {
  Users,
  FileText,
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  CalendarCheck,
  CreditCard,
  DollarSign,
} from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { formatCurrency } from '../../lib/date-utils';
import { NavTab } from '../layout/Sidebar';
import { useAuth } from '../../context/AuthContext';

interface KpiGridProps {
  onNavigateTab: (tab: NavTab) => void;
}

export const KpiGrid: React.FC<KpiGridProps> = ({ onNavigateTab }) => {
  const { isViewer } = useAuth();
  const kpis = db.getKpis();

  const cards = [
    {
      label: 'Total Clients',
      value: kpis.totalClients,
      icon: Users,
      color: 'text-red-600',
      bgColor: 'bg-red-50 dark:bg-red-950/40',
      tab: 'clients' as NavTab,
      kicker: 'In Client Database',
    },
    {
      label: 'Active Visa Cases',
      value: kpis.activeApplications,
      icon: FileText,
      color: 'text-red-600',
      bgColor: 'bg-red-50 dark:bg-red-950/40',
      tab: 'applications' as NavTab,
      kicker: 'Active Casework',
    },
    {
      label: 'Submitted to Embassy',
      value: kpis.applicationsSubmitted,
      icon: Send,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50 dark:bg-blue-950/40',
      tab: 'applications' as NavTab,
      kicker: 'VFS / TLS Under Review',
    },
    {
      label: 'Visas Approved',
      value: kpis.approvedApplications,
      icon: CheckCircle2,
      color: 'text-[#0b1670] dark:text-blue-400',
      bgColor: 'bg-blue-50 dark:bg-blue-950/40',
      tab: 'applications' as NavTab,
      kicker: 'Successful Decisions',
    },
    {
      label: 'Cases Refused',
      value: kpis.refusedApplications,
      icon: XCircle,
      color: 'text-red-700',
      bgColor: 'bg-red-100 dark:bg-red-950/60',
      tab: 'applications' as NavTab,
      kicker: 'Appeals / Reviews',
    },
    {
      label: 'Pending Documents',
      value: kpis.casesAwaitingDocuments,
      icon: Clock,
      color: 'text-red-600',
      bgColor: 'bg-red-50 dark:bg-red-950/40',
      tab: 'documents' as NavTab,
      kicker: 'Incomplete Checklist',
    },
    {
      label: 'Overdue Follow-ups',
      value: kpis.overdueFollowups,
      icon: AlertTriangle,
      color: 'text-red-600',
      bgColor: 'bg-red-50 dark:bg-red-950/40',
      tab: 'tasks' as NavTab,
      kicker: 'Action Required',
    },
    {
      label: 'Tasks Due Today',
      value: kpis.tasksDueToday,
      icon: CalendarCheck,
      color: 'text-red-600',
      bgColor: 'bg-red-50 dark:bg-red-950/40',
      tab: 'tasks' as NavTab,
      kicker: 'Scheduled Follow-ups',
    },
    {
      label: 'Collected Revenue',
      value: formatCurrency(kpis.totalRecordedRevenue),
      icon: DollarSign,
      color: 'text-[#0b1670] dark:text-blue-400',
      bgColor: 'bg-blue-50 dark:bg-blue-950/40',
      tab: 'finance' as NavTab,
      kicker: 'Verified Funds',
    },
    {
      label: 'Outstanding Balance',
      value: formatCurrency(kpis.totalOutstandingPayments),
      icon: CreditCard,
      color: 'text-red-600',
      bgColor: 'bg-red-50 dark:bg-red-950/40',
      tab: 'finance' as NavTab,
      kicker: 'Pending Collection',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            onClick={() => !isViewer && onNavigateTab(card.tab)}
            className={`group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 transition-all duration-200 ${
              isViewer ? '' : 'hover:border-red-400 dark:hover:border-red-600 hover:shadow-md cursor-pointer'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </span>
              <div className={`p-1.5 rounded-xl ${card.bgColor} ${card.color} shrink-0`}>
                <Icon size={14} />
              </div>
            </div>

            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
              {card.value}
            </div>

            <div className="mt-1 text-[10px] text-slate-400 font-medium truncate">
              {card.kicker}
            </div>
          </div>
        );
      })}
    </div>
  );
};
