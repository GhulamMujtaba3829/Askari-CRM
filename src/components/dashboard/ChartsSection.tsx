import React from 'react';
import { db } from '../../lib/database-adapter';
import { formatCurrency } from '../../lib/date-utils';
import { NavTab } from '../layout/Sidebar';
import { Globe, BookOpen, Layers, DollarSign, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ChartsSectionProps {
  onNavigateTab: (tab: NavTab) => void;
  onFilterDestination?: (dest: string) => void;
}

export const ChartsSection: React.FC<ChartsSectionProps> = ({
  onNavigateTab,
  onFilterDestination,
}) => {
  const { isViewer } = useAuth();
  const applications = db.getApplications();
  const invoices = db.getInvoices();
  const payments = db.getPayments();

  // 1. Destination breakdown
  const destCounts: Record<string, number> = {};
  applications.forEach((a) => {
    destCounts[a.destination_country] = (destCounts[a.destination_country] || 0) + 1;
  });
  const sortedDests = Object.entries(destCounts).sort((a, b) => b[1] - a[1]);
  const maxDestCount = Math.max(...Object.values(destCounts), 1);

  // 2. Visa Category breakdown
  const categoryCounts: Record<string, number> = {};
  applications.forEach((a) => {
    categoryCounts[a.visa_category] = (categoryCounts[a.visa_category] || 0) + 1;
  });
  const sortedCategories = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]);
  const maxCategoryCount = Math.max(...Object.values(categoryCounts), 1);

  // 3. Stage Pipeline Funnel
  const stages: { label: string; count: number; color: string }[] = [
    { label: 'New Lead', count: applications.filter((a) => a.current_stage === 'New Lead').length, color: 'bg-slate-400' },
    { label: 'Consultation', count: applications.filter((a) => a.current_stage === 'Consultation').length, color: 'bg-red-400' },
    { label: 'Docs Review', count: applications.filter((a) => ['Documents Pending', 'Documents Under Review'].includes(a.current_stage)).length, color: 'bg-red-500' },
    { label: 'Preparation', count: applications.filter((a) => ['Application Preparation', 'Ready for Submission'].includes(a.current_stage)).length, color: 'bg-red-700' },
    { label: 'Submitted', count: applications.filter((a) => a.current_stage === 'Submitted').length, color: 'bg-blue-600' },
    { label: 'Decided', count: applications.filter((a) => ['Approved', 'Refused'].includes(a.current_stage)).length, color: 'bg-[#0b1670]' },
  ];

  // 4. Forward 6-Month Case Schedule & Pipeline Trend (starting from current month)
  const baseDate = new Date();
  const monthlyData = Array.from({ length: 6 }, (_, offset) => {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + offset, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d);
    const cases = applications.filter((a) =>
      (a.target_submission_date || a.submission_date || a.created_at || '').startsWith(ym)
    ).length;
    return { month: label, cases };
  });
  const maxMonthlyCases = Math.max(...monthlyData.map((d) => d.cases), 5);
  const chartPoints = monthlyData.map((d, idx) => {
    const x = Math.round((idx / (monthlyData.length - 1)) * 500);
    const y = Math.round(110 - (d.cases / maxMonthlyCases) * 90);
    return { x, y, ...d };
  });
  const polylinePoints = chartPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const polygonPoints = `0,110 ${polylinePoints} 500,110`;

  // 5. Financial breakdown
  const totalBilled = invoices.reduce((sum, i) => sum + Number(i.total_amount), 0);
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const totalOutstanding = Math.max(0, totalBilled - totalPaid);
  const collectionRate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. Monthly Application Volume Trend (SVG Curve/Area Chart) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <TrendingUp size={18} />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Upcoming Case Pipeline Forecast
              </h3>
              <p className="text-[11px] text-slate-500">
                Active intake &amp; scheduled submissions (6-month outlook)
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-red-600 dark:text-red-400 tabular-nums">
            {applications.length} Total Cases
          </span>
        </div>

        {/* SVG Area / Line Graph */}
        <div className="relative h-44 w-full pt-4">
          <svg className="w-full h-full overflow-visible" viewBox="0 0 500 130" preserveAspectRatio="none">
            <defs>
              <linearGradient id="redGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#dc2626" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#dc2626" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Grid lines */}
            <line x1="0" y1="20" x2="500" y2="20" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="0" y1="65" x2="500" y2="65" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="1" strokeDasharray="3 3" />
            <line x1="0" y1="110" x2="500" y2="110" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="1" />

            {/* Area fill */}
            <polygon fill="url(#redGradient)" points={polygonPoints} />

            {/* Stroke line */}
            <polyline
              fill="none"
              stroke="#dc2626"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />

            {/* Data points */}
            {chartPoints.map((pt, i) => (
              <circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r="4.5"
                className="fill-white dark:fill-slate-900 stroke-red-600 stroke-2"
              />
            ))}
          </svg>

          {/* Month labels */}
          <div className="flex justify-between text-[11px] font-semibold text-slate-400 mt-2 px-1">
            {monthlyData.map((d) => (
              <span key={d.month}>{d.month}</span>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Applications by Destination (Bar Graph) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <Globe size={18} />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Geographic Case Distribution
              </h3>
              <p className="text-[11px] text-slate-500">
                Active destination embassies
              </p>
            </div>
          </div>
          {!isViewer && (
            <button
              onClick={() => onNavigateTab('applications')}
              className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
            >
              View Cases
            </button>
          )}
        </div>

        <div className="space-y-3">
          {sortedDests.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No active cases recorded yet.</div>
          ) : (
            sortedDests.slice(0, 5).map(([dest, count]) => {
              const pct = Math.round((count / maxDestCount) * 100);
              return (
                <div
                  key={dest}
                  onClick={() => {
                    if (isViewer) return;
                    if (onFilterDestination) onFilterDestination(dest);
                    onNavigateTab('applications');
                  }}
                  className={`group p-1.5 rounded-xl transition-colors ${
                    isViewer ? '' : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex justify-between text-xs mb-1 font-semibold">
                    <span className="text-slate-800 dark:text-slate-200 group-hover:text-red-600 transition-colors">
                      {dest}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {count} {count === 1 ? 'case' : 'cases'}
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-600 rounded-full transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Case Lifecycle Pipeline */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <Layers size={18} />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Case Processing Lifecycle Funnel
              </h3>
              <p className="text-[11px] text-slate-500">
                Embassy processing funnel velocity
              </p>
            </div>
          </div>
          {!isViewer && (
            <button
              onClick={() => onNavigateTab('applications')}
              className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
            >
              Manage Pipeline
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {stages.map((s, idx) => (
            <div
              key={idx}
              onClick={() => !isViewer && onNavigateTab('applications')}
              className={`p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 transition-all ${
                isViewer ? '' : 'hover:border-red-300 cursor-pointer'
              }`}
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className={`w-2 h-2 rounded-full ${s.color}`} />
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {s.label}
                </span>
              </div>
              <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
                {s.count}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. Visa Category Distribution Graph */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
              <BookOpen size={18} />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                Visa Category Distribution
              </h3>
              <p className="text-[11px] text-slate-500">
                Work, Study, Visit, and Immigration cases
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-slate-400 tabular-nums">
            {applications.length} Total Cases
          </span>
        </div>

        <div className="space-y-3">
          {sortedCategories.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No categories recorded yet.</div>
          ) : (
            sortedCategories.slice(0, 5).map(([cat, count]) => {
              const pct = Math.round((count / maxCategoryCount) * 100);
              return (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-800 dark:text-slate-200 truncate pr-2">
                      {cat}
                    </span>
                    <span className="text-slate-500 font-mono text-[11px] shrink-0 tabular-nums">
                      {count} ({applications.length > 0 ? Math.round((count / applications.length) * 100) : 0}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-red-500 rounded-full transition-all duration-700"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 5. Financial Health & Billing Realization */}
      <div className="lg:col-span-2 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400">
                <DollarSign size={18} />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                  Fee Realization & Collections
                </h3>
                <p className="text-[11px] text-slate-500">
                  Total billed fee invoices vs collected revenue
                </p>
              </div>
            </div>
            {!isViewer && (
              <button
                onClick={() => onNavigateTab('finance')}
                className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
              >
                Open Ledger
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
              <span className="text-[11px] text-[#0b1670] dark:text-blue-300 font-bold uppercase tracking-wider">
                Collected Revenue
              </span>
              <div className="text-xl font-black text-[#0b1670] dark:text-blue-400 mt-1 tabular-nums">
                {formatCurrency(totalPaid)}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800">
              <span className="text-[11px] text-red-800 dark:text-red-300 font-bold uppercase tracking-wider">
                Outstanding Balance
              </span>
              <div className="text-xl font-black text-red-700 dark:text-red-400 mt-1 tabular-nums">
                {formatCurrency(totalOutstanding)}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5 font-bold">
            <span>Overall Collection Rate</span>
            <span className="text-[#0b1670] dark:text-blue-400 tabular-nums">{collectionRate}%</span>
          </div>
          <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0b1670] dark:bg-blue-500 rounded-full transition-all duration-700"
              style={{ width: `${collectionRate}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
