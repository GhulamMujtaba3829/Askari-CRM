import React, { useState } from 'react';
import { db } from '../../lib/database-adapter';
import { formatCurrency } from '../../lib/date-utils';
import { NavTab } from '../layout/Sidebar';
import { Globe, BookOpen, Layers, DollarSign, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ChartsSectionProps {
  onNavigateTab: (tab: NavTab) => void;
  onFilterDestination?: (dest: string) => void;
}

function extractYearMonth(dateValue?: string | null): string {
  if (!dateValue) return '';
  const trimmed = dateValue.trim();
  const directMatch = /^(\d{4}-\d{2})/.exec(trimmed);
  if (directMatch) return directMatch[1];
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
}

export const ChartsSection: React.FC<ChartsSectionProps> = ({
  onNavigateTab,
  onFilterDestination,
}) => {
  const { isViewer } = useAuth();
  const [trendMode, setTrendMode] = useState<'forecast' | 'intake'>('forecast');

  const applications = db.getApplications();
  const inquiries = db.getInquiries();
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

  // 3. Stage Pipeline Funnel (includes every CaseStage)
  const stages: { label: string; count: number; color: string }[] = [
    {
      label: 'New / Assess',
      count: applications.filter((a) => ['New Lead', 'Initial Assessment'].includes(a.current_stage)).length,
      color: 'bg-slate-400',
    },
    {
      label: 'Consultation',
      count: applications.filter((a) => a.current_stage === 'Consultation').length,
      color: 'bg-red-400',
    },
    {
      label: 'Docs Review',
      count: applications.filter((a) => ['Documents Pending', 'Documents Under Review'].includes(a.current_stage)).length,
      color: 'bg-red-500',
    },
    {
      label: 'Preparation',
      count: applications.filter((a) => ['Application Preparation', 'Ready for Submission'].includes(a.current_stage)).length,
      color: 'bg-red-700',
    },
    {
      label: 'Submitted / Pending',
      count: applications.filter((a) => ['Submitted', 'Awaiting Decision'].includes(a.current_stage)).length,
      color: 'bg-blue-600',
    },
    {
      label: 'Decided / Closed',
      count: applications.filter((a) => ['Approved', 'Refused', 'Withdrawn', 'Closed'].includes(a.current_stage)).length,
      color: 'bg-[#0b1670]',
    },
  ];

  // 4. Case Pipeline Forecast (Next 6M) & Monthly Intake + Inquiries (Last 6M)
  const baseDate = new Date();
  const monthlyData = Array.from({ length: 6 }, (_, idx) => {
    const offset = trendMode === 'forecast' ? idx : idx - 5;
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + offset, 1);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(d);

    if (trendMode === 'forecast') {
      const cases = applications.filter((a) => {
        const refDate =
          a.target_submission_date || a.appointment_date || a.submission_date || a.created_at;
        return extractYearMonth(refDate) === ym;
      }).length;
      return { month: label, ym, cases, inquiriesCount: 0, total: cases };
    }

    const cases = applications.filter((a) => extractYearMonth(a.created_at) === ym).length;
    const inquiriesCount = inquiries.filter(
      (i) => extractYearMonth(i.inquiry_date || i.created_at) === ym
    ).length;
    return { month: label, ym, cases, inquiriesCount, total: cases + inquiriesCount };
  });

  const forecastWindowSum = applications.filter((a) => {
    const refDate = a.target_submission_date || a.appointment_date || a.submission_date || a.created_at;
    const ym = extractYearMonth(refDate);
    return Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth() + idx, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }).includes(ym);
  }).length;
  const outsideForecastCount = Math.max(0, applications.length - forecastWindowSum);

  const primarySeriesMax = Math.max(
    ...monthlyData.map((d) => (trendMode === 'forecast' ? d.cases : Math.max(d.cases, d.inquiriesCount))),
    2
  );
  const maxMonthlyCases = Math.ceil(primarySeriesMax / 2) * 2;
  const midMonthlyCases = Math.round(maxMonthlyCases / 2);

  // Align SVG line points and HTML bars/dots to the exact center of each of the 6 grid columns
  const chartPoints = monthlyData.map((d, idx) => {
    const xPct = ((idx + 0.5) / monthlyData.length) * 100;
    const yPct = (d.cases / maxMonthlyCases) * 100;
    const inqYPct = (d.inquiriesCount / maxMonthlyCases) * 100;
    const x = (idx + 0.5) * 100;
    const y = Number((100 - yPct).toFixed(2));
    const inqY = Number((100 - inqYPct).toFixed(2));
    return { x, y, inqY, xPct, yPct, inqYPct, ...d };
  });

  const polylinePoints = chartPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const polygonPoints = `${chartPoints[0].x},100 ${polylinePoints} ${chartPoints[chartPoints.length - 1].x},100`;
  const inqPolylinePoints = chartPoints.map((p) => `${p.x},${p.inqY}`).join(' ');

  // 5. Financial breakdown
  const totalBilled = invoices.reduce((sum, i) => sum + Number(i.total_amount), 0);
  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const totalOutstanding = Math.max(0, totalBilled - totalPaid);
  const collectionRate = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. Case Pipeline Forecast & Monthly Intake Trend (Reactive Bars + Line) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
        <div className="flex flex-wrap items-start justify-between mb-4 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 shrink-0">
              <TrendingUp size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider truncate">
                {trendMode === 'forecast'
                  ? 'Upcoming Case Pipeline Forecast'
                  : 'Monthly Case & Inquiry Activity'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {trendMode === 'forecast'
                  ? 'Scheduled submissions & active intake (next 6 months)'
                  : 'New cases & logged calls/queries (last 6 months)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setTrendMode('forecast')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  trendMode === 'forecast'
                    ? 'bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Forecast
              </button>
              <button
                type="button"
                onClick={() => setTrendMode('intake')}
                className={`px-2 py-1 rounded-md transition-colors ${
                  trendMode === 'intake'
                    ? 'bg-white dark:bg-slate-900 text-[#0b1670] dark:text-blue-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Intake
              </button>
            </div>

            {!isViewer ? (
              <button
                type="button"
                onClick={() => onNavigateTab('applications')}
                className="text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline tabular-nums"
              >
                {applications.length} Total Cases
              </button>
            ) : (
              <span className="text-[11px] font-bold text-red-600 dark:text-red-400 tabular-nums">
                {applications.length} Total Cases
              </span>
            )}
          </div>
        </div>

        {/* Chart Area + Axes */}
        <div className="w-full pt-3">
          <div className="flex items-stretch gap-2">
            {/* Y-Axis Scale */}
            <div className="w-6 h-36 flex flex-col justify-between text-right text-[10px] font-semibold text-slate-400 tabular-nums select-none leading-none">
              <span>{maxMonthlyCases}</span>
              <span>{midMonthlyCases}</span>
              <span>0</span>
            </div>

            {/* Plot Box */}
            <div className="relative flex-1 h-36">
              {/* Grid lines */}
              <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                <div className="w-full border-t border-dashed border-slate-200/80 dark:border-slate-800" />
                <div className="w-full border-t border-dashed border-slate-200/80 dark:border-slate-800" />
                <div className="w-full border-t border-slate-200 dark:border-slate-700" />
              </div>

              {/* Dynamic Column Bars per Month */}
              <div className="absolute inset-0 grid grid-cols-6 items-end pointer-events-none px-1">
                {chartPoints.map((pt) => (
                  <div key={`bar-${pt.ym}`} className="h-full flex items-end justify-center gap-1">
                    <div
                      className="w-5 sm:w-7 rounded-t-md bg-red-500/15 dark:bg-red-500/20 border-x border-t border-red-300/60 dark:border-red-700/40 transition-all duration-500"
                      style={{ height: `${pt.cases > 0 ? Math.max(6, pt.yPct) : 0}%` }}
                    />
                    {trendMode === 'intake' && (
                      <div
                        className="w-3.5 sm:w-5 rounded-t-md bg-[#0b1670]/15 dark:bg-blue-500/20 border-x border-t border-[#0b1670]/30 dark:border-blue-600/40 transition-all duration-500"
                        style={{ height: `${pt.inquiriesCount > 0 ? Math.max(6, pt.inqYPct) : 0}%` }}
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Area & Stroke SVG */}
              <svg
                className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
                viewBox="0 0 600 100"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="redGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#dc2626" stopOpacity="0.20" />
                    <stop offset="100%" stopColor="#dc2626" stopOpacity="0.0" />
                  </linearGradient>
                </defs>
                <polygon fill="url(#redGradient)" points={polygonPoints} />
                {trendMode === 'intake' && (
                  <polyline
                    fill="none"
                    stroke="#0b1670"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    vectorEffect="non-scaling-stroke"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={inqPolylinePoints}
                  />
                )}
                <polyline
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
              </svg>

              {/* Circular Data Points & Tooltips */}
              {chartPoints.map((pt) => (
                <React.Fragment key={pt.ym}>
                  {trendMode === 'intake' && pt.inquiriesCount > 0 && (
                    <div
                      style={{ left: `${pt.xPct}%`, bottom: `${pt.inqYPct}%` }}
                      className="absolute -translate-x-1/2 translate-y-1/2 group z-10"
                    >
                      <div className="w-2.5 h-2.5 rounded-full border-2 border-[#0b1670] bg-[#0b1670] dark:border-blue-400 dark:bg-blue-400" />
                    </div>
                  )}
                  <div
                    style={{ left: `${pt.xPct}%`, bottom: `${pt.yPct}%` }}
                    className="absolute -translate-x-1/2 translate-y-1/2 group z-20"
                  >
                    <div
                      className={`w-3 h-3 rounded-full border-2 border-red-600 transition-transform group-hover:scale-125 ${
                        pt.cases > 0
                          ? 'bg-red-600 ring-2 ring-red-100 dark:ring-red-950/60'
                          : 'bg-white dark:bg-slate-900'
                      }`}
                    />
                    <div
                      className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-1.5 py-0.5 rounded bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-bold whitespace-nowrap shadow-xs pointer-events-none transition-opacity tabular-nums ${
                        pt.cases > 0 || (trendMode === 'intake' && pt.inquiriesCount > 0)
                          ? 'opacity-95'
                          : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {trendMode === 'forecast'
                        ? `${pt.month}: ${pt.cases}`
                        : `${pt.cases}C · ${pt.inquiriesCount}Q`}
                    </div>
                  </div>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* X-Axis Month Labels (centered under each column) */}
          <div className="pl-8 mt-2.5 grid grid-cols-6 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {monthlyData.map((d) => (
              <span key={d.ym} className="text-center">
                {d.month}
              </span>
            ))}
          </div>

          {/* Legend / Out-of-window notice */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400">
                <span className="w-2 h-2 rounded-full bg-red-600" />
                Visa Cases
              </span>
              {trendMode === 'intake' && (
                <span className="inline-flex items-center gap-1 font-semibold text-[#0b1670] dark:text-blue-400">
                  <span className="w-2 h-2 rounded-full bg-[#0b1670] dark:bg-blue-400" />
                  Daily Inquiries
                </span>
              )}
            </div>
            {trendMode === 'forecast' && outsideForecastCount > 0 && (
              <button
                type="button"
                onClick={() => setTrendMode('intake')}
                className="text-[10px] font-bold text-[#0b1670] dark:text-blue-400 hover:underline"
              >
                +{outsideForecastCount} case(s) outside 6M window · View Intake
              </button>
            )}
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
                  Fee Realization &amp; Collections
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
              style={{ width: `${Math.min(100, collectionRate)}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
