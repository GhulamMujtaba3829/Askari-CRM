import React, { useState, useMemo } from 'react';
import {
  Target,
  Plus,
  Edit,
  Trash2,
  TrendingUp,
  Award,
  CheckCircle2,
  AlertTriangle,
  Search,
  BarChart3,
  RefreshCw,
} from 'lucide-react';
import { PerformanceTargetRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatCurrency, formatDate } from '../../lib/date-utils';
import { useNotification } from '../../context/NotificationContext';
import { TargetFormModal } from './TargetFormModal';

export const PerformanceTargetsView: React.FC = () => {
  const { addToast } = useNotification();
  const [search, setSearch] = useState('');
  const [periodFilter, setPeriodFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<PerformanceTargetRecord | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<PerformanceTargetRecord | null>(null);

  const targets = db.getTargets();
  const applications = db.getApplications();
  const tasks = db.getTasks();
  const appointments = db.getAppointments();
  const payments = db.getPayments();

  const enrichedTargets = useMemo(() => {
    return targets.map((t) => ({
      target: t,
      progress: db.computeTargetProgress(t),
    }));
  }, [targets]);

  const filteredTargets = useMemo(() => {
    return enrichedTargets.filter(({ target, progress }) => {
      const matchesSearch =
        target.title.toLowerCase().includes(search.toLowerCase()) ||
        target.period_label.toLowerCase().includes(search.toLowerCase()) ||
        target.metric_type.toLowerCase().includes(search.toLowerCase());
      const matchesPeriod = periodFilter === 'all' || target.period_type === periodFilter;
      const matchesStatus = statusFilter === 'all' || progress.status === statusFilter;
      return matchesSearch && matchesPeriod && matchesStatus;
    });
  }, [enrichedTargets, search, periodFilter, statusFilter]);

  // Overall personal performance metrics
  const avgAttainment = useMemo(() => {
    if (enrichedTargets.length === 0) return 0;
    const totalPct = enrichedTargets.reduce((sum, item) => sum + Math.min(100, item.progress.percentage), 0);
    return Math.round(totalPct / enrichedTargets.length);
  }, [enrichedTargets]);

  const decidedApps = applications.filter((a) => ['Approved', 'Refused'].includes(a.decision_outcome || ''));
  const approvedApps = applications.filter((a) => a.decision_outcome === 'Approved' || a.current_stage === 'Approved').length;
  const approvalRate = decidedApps.length > 0 ? Math.round((approvedApps / decidedApps.length) * 100) : 0;

  const totalRevenue = payments.reduce((sum, p) => sum + Number(p.amount), 0);
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const taskCompletionRate = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const completedAppointments = appointments.filter((a) => a.status === 'Completed').length;

  const formatMetricValue = (val: number, unit: PerformanceTargetRecord['unit']) => {
    if (unit === 'PKR' || unit === 'USD') return formatCurrency(val, unit);
    return `${val.toLocaleString()} ${unit}`;
  };

  const handleQuickProgressIncrement = (target: PerformanceTargetRecord, delta: number) => {
    const nextVal = Math.max(0, Number(target.achieved_value || 0) + delta);
    db.updateTarget(target.id, { achieved_value: nextVal, auto_track: false });
    addToast(`Updated "${target.title}" progress to ${formatMetricValue(nextVal, target.unit)}.`, 'success');
  };

  const handleConfirmDelete = () => {
    if (!deletingTarget) return;
    db.deleteTarget(deletingTarget.id);
    addToast(`Target "${deletingTarget.title}" deleted.`, 'info');
    setDeletingTarget(null);
  };

  // Destination performance table
  const destStats = useMemo(() => {
    const map: Record<string, { total: number; submitted: number; approved: number; refused: number }> = {};
    applications.forEach((a) => {
      if (!map[a.destination_country]) {
        map[a.destination_country] = { total: 0, submitted: 0, approved: 0, refused: 0 };
      }
      map[a.destination_country].total++;
      if (['Submitted', 'Awaiting Decision', 'Approved', 'Refused'].includes(a.current_stage)) {
        map[a.destination_country].submitted++;
      }
      if (a.decision_outcome === 'Approved' || a.current_stage === 'Approved') {
        map[a.destination_country].approved++;
      }
      if (a.decision_outcome === 'Refused' || a.current_stage === 'Refused') {
        map[a.destination_country].refused++;
      }
    });
    return Object.entries(map).sort((a, b) => b[1].total - a[1].total);
  }, [applications]);

  return (
    <div className="space-y-6">
      {/* 1. Personal Performance Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Overall Target Attainment</span>
            <div className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400">
              <Target size={15} />
            </div>
          </div>
          <div className="text-2xl font-black text-[#0b1670] dark:text-blue-400 tabular-nums">
            {avgAttainment}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Across {targets.length} active goals
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Visa Approval Rate</span>
            <div className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400">
              <Award size={15} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {approvalRate}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {approvedApps} approved of {applications.length} total cases
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Personal Revenue Realized</span>
            <div className="p-1.5 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
              <TrendingUp size={15} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(totalRevenue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            From {payments.length} verified receipts
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Task Execution Score</span>
            <div className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400">
              <CheckCircle2 size={15} />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
            {taskCompletionRate}%
          </div>
          <div className="mt-1 text-[11px] text-slate-400 tabular-nums">
            {completedTasks}/{tasks.length} tasks · {completedAppointments} meetings done
          </div>
        </div>
      </div>

      {/* 2. Target vs Achieved Comparison Visual Graph */}
      {enrichedTargets.length > 0 && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400">
                <BarChart3 size={18} />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                  Target Attainment Comparison
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Live percentage achieved across each personal target milestone
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0b1670] dark:bg-blue-500 inline-block" />
                Achieved
              </span>
              <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                At Risk (&lt;50%)
              </span>
            </div>
          </div>

          <div className="space-y-3.5">
            {enrichedTargets.slice(0, 6).map(({ target, progress }) => {
              const barPct = Math.min(100, progress.percentage);
              const barColor =
                progress.status === 'At Risk'
                  ? 'bg-red-600'
                  : 'bg-[#0b1670] dark:bg-blue-500';
              return (
                <div key={target.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-3">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 dark:text-white truncate block">
                        {target.title}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        {target.period_label} · {target.metric_type}
                      </span>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="font-black text-slate-900 dark:text-white">
                        {formatMetricValue(progress.achieved, target.unit)}
                      </span>
                      <span className="text-slate-400"> / {formatMetricValue(target.target_value, target.unit)}</span>
                      <span
                        className={`ml-2 font-bold ${
                          progress.status === 'At Risk'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-[#0b1670] dark:text-blue-400'
                        }`}
                      >
                        ({progress.percentage}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. Targets Filter & Action Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search performance targets by title, metric, or period..."
              className="w-full pl-10 pr-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#0b1670]"
            />
          </div>

          <button
            onClick={() => {
              setEditingTarget(null);
              setIsFormOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-all shadow-sm shadow-red-600/20 whitespace-nowrap shrink-0"
          >
            <Plus size={14} />
            <span>Add Target Goal</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0b1670]"
          >
            <option value="all">All Periods</option>
            <option value="Monthly">Monthly</option>
            <option value="Quarterly">Quarterly</option>
            <option value="Annual">Annual</option>
            <option value="Custom Range">Custom Range</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#0b1670]"
          >
            <option value="all">All Target Statuses</option>
            <option value="Achieved">Achieved</option>
            <option value="On Track">On Track</option>
            <option value="At Risk">At Risk</option>
          </select>

          <div className="ml-auto text-[11px] text-slate-400 tabular-nums">
            {filteredTargets.length} target records
          </div>
        </div>
      </div>

      {/* 4. Target Records Grid */}
      {filteredTargets.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <Target size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
          <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
            No performance targets match your filter
          </div>
          <p className="text-xs text-slate-500">
            Create a monthly or quarterly target to record and monitor your goals.
          </p>
          <button
            onClick={() => {
              setEditingTarget(null);
              setIsFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
          >
            <Plus size={14} />
            <span>Create First Target</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTargets.map(({ target, progress }) => {
            const barPct = Math.min(100, progress.percentage);
            return (
              <div
                key={target.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#0b1670] dark:text-blue-400">{target.metric_type}</span>
                        <span>·</span>
                        <span>{target.period_type}</span>
                        <span>·</span>
                        <span>{target.period_label}</span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5 truncate">
                        {target.title}
                      </h4>
                    </div>

                    <span
                      className={`text-[11px] font-bold flex items-center gap-1 shrink-0 ${
                        progress.status === 'Achieved'
                          ? 'text-[#0b1670] dark:text-blue-400'
                          : progress.status === 'At Risk'
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-blue-700 dark:text-blue-300'
                      }`}
                    >
                      {progress.status === 'Achieved' ? (
                        <CheckCircle2 size={13} />
                      ) : progress.status === 'At Risk' ? (
                        <AlertTriangle size={13} />
                      ) : (
                        <TrendingUp size={13} />
                      )}
                      <span>{progress.status}</span>
                    </span>
                  </div>

                  {/* Numbers & Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-xs tabular-nums">
                      <div>
                        <span className="text-lg font-black text-slate-900 dark:text-white">
                          {formatMetricValue(progress.achieved, target.unit)}
                        </span>
                        <span className="text-slate-400 ml-1">
                          of {formatMetricValue(target.target_value, target.unit)}
                        </span>
                      </div>
                      <span className="font-extrabold text-[#0b1670] dark:text-blue-400">
                        {progress.percentage}%
                      </span>
                    </div>

                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          progress.status === 'At Risk'
                            ? 'bg-red-600'
                            : 'bg-[#0b1670] dark:bg-blue-500'
                        }`}
                        style={{ width: `${barPct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                      <span>
                        Window: {formatDate(target.start_date)} – {formatDate(target.end_date)}
                      </span>
                      <span className="tabular-nums font-medium">
                        {progress.remaining > 0
                          ? `${formatMetricValue(progress.remaining, target.unit)} remaining`
                          : 'Target met'}
                      </span>
                    </div>
                  </div>

                  {target.notes && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1 border-t border-slate-100 dark:border-slate-800">
                      {target.notes}
                    </p>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <RefreshCw size={11} />
                      {target.auto_track ? 'Auto-synced with CRM' : 'Manual tracking'}
                    </span>
                    {!target.auto_track && (
                      <button
                        onClick={() =>
                          handleQuickProgressIncrement(
                            target,
                            target.unit === 'PKR' ? 50000 : target.unit === 'USD' ? 500 : 1
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-300 font-bold text-[11px] hover:bg-blue-100 dark:hover:bg-blue-900/50"
                      >
                        +{target.unit === 'PKR' ? 'PKR 50,000' : target.unit === 'USD' ? '$500' : '1'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingTarget(target);
                        setIsFormOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-[#0b1670] dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title="Edit target"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      onClick={() => setDeletingTarget(target)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                      title="Delete target"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. Personal Case Conversion Breakdown by Destination */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
            Personal Case Performance by Destination
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums">
            {applications.length} Total Cases
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-4">Destination</th>
                <th className="py-2.5 px-4">Total Cases</th>
                <th className="py-2.5 px-4">Submitted</th>
                <th className="py-2.5 px-4">Approved</th>
                <th className="py-2.5 px-4">Refused</th>
                <th className="py-2.5 px-4">Success Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {destStats.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No cases recorded yet.
                  </td>
                </tr>
              ) : (
                destStats.map(([dest, stat]) => {
                  const decided = stat.approved + stat.refused;
                  const rate = decided > 0 ? Math.round((stat.approved / decided) * 100) : 0;
                  return (
                    <tr key={dest} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white">{dest}</td>
                      <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-200">{stat.total}</td>
                      <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-200">{stat.submitted}</td>
                      <td className="py-2.5 px-4 tabular-nums font-bold text-[#0b1670] dark:text-blue-400">{stat.approved}</td>
                      <td className="py-2.5 px-4 tabular-nums font-bold text-red-600 dark:text-red-400">{stat.refused}</td>
                      <td className="py-2.5 px-4 tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                        {decided > 0 ? `${rate}%` : 'Pending'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Target Confirmation Modal */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingTarget(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Target Record</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete target <strong>{deletingTarget.title}</strong>? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete Target
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Target Modal */}
      <TargetFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTarget(null);
        }}
        targetToEdit={editingTarget}
        onSaved={() => {}}
      />
    </div>
  );
};
