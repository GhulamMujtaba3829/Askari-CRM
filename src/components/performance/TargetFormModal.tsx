import React, { useState, useEffect } from 'react';
import { X, Target, Check } from 'lucide-react';
import {
  PerformanceTargetRecord,
  TargetMetricType,
  TargetPeriodType,
} from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { useNotification } from '../../context/NotificationContext';

interface TargetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetToEdit?: PerformanceTargetRecord | null;
  onSaved: () => void;
}

const METRIC_UNITS: Record<TargetMetricType, PerformanceTargetRecord['unit']> = {
  'Revenue Collected': 'PKR',
  'Visas Approved': 'Cases',
  'Cases Submitted': 'Cases',
  'New Clients Registered': 'Clients',
  'Consultations Completed': 'Sessions',
  'Custom Metric': 'Count',
};

export const TargetFormModal: React.FC<TargetFormModalProps> = ({
  isOpen,
  onClose,
  targetToEdit,
  onSaved,
}) => {
  const { addToast } = useNotification();
  const todayStr = new Date().toISOString().split('T')[0];

  const [title, setTitle] = useState('');
  const [metricType, setMetricType] = useState<TargetMetricType>('Revenue Collected');
  const [periodType, setPeriodType] = useState<TargetPeriodType>('Monthly');
  const [periodLabel, setPeriodLabel] = useState('December 2026');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState('2026-12-31');
  const [targetValue, setTargetValue] = useState<number>(2500000);
  const [achievedValue, setAchievedValue] = useState<number>(0);
  const [autoTrack, setAutoTrack] = useState<boolean>(true);
  const [unit, setUnit] = useState<PerformanceTargetRecord['unit']>('PKR');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (targetToEdit) {
      setTitle(targetToEdit.title);
      setMetricType(targetToEdit.metric_type);
      setPeriodType(targetToEdit.period_type);
      setPeriodLabel(targetToEdit.period_label);
      setStartDate(targetToEdit.start_date);
      setEndDate(targetToEdit.end_date);
      setTargetValue(targetToEdit.target_value);
      setAchievedValue(targetToEdit.achieved_value);
      setAutoTrack(targetToEdit.auto_track);
      setUnit(targetToEdit.unit);
      setNotes(targetToEdit.notes || '');
    } else {
      const today = new Date();
      const todayDate = today.toISOString().split('T')[0];
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];
      const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(today);

      setTitle('');
      setMetricType('Revenue Collected');
      setPeriodType('Monthly');
      setPeriodLabel(monthLabel);
      setStartDate(todayDate);
      setEndDate(lastDay >= todayDate ? lastDay : todayDate);
      setTargetValue(2500000);
      setAchievedValue(0);
      setAutoTrack(true);
      setUnit('PKR');
      setNotes('');
    }
  }, [targetToEdit, isOpen]);

  if (!isOpen) return null;

  const handleMetricChange = (nextMetric: TargetMetricType) => {
    setMetricType(nextMetric);
    const nextUnit = METRIC_UNITS[nextMetric];
    setUnit(nextUnit);
    if (!targetToEdit) {
      setTargetValue(nextUnit === 'PKR' ? 2500000 : 10);
    }
    if (nextMetric === 'Custom Metric') {
      setAutoTrack(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || targetValue <= 0 || !startDate || !endDate) {
      addToast('Please fill in title, date window, and a valid target goal.', 'error');
      return;
    }

    const payload = {
      title: title.trim(),
      metric_type: metricType,
      period_type: periodType,
      period_label: periodLabel.trim() || `${startDate} to ${endDate}`,
      start_date: startDate,
      end_date: endDate,
      target_value: Number(targetValue),
      achieved_value: Number(achievedValue),
      auto_track: metricType === 'Custom Metric' ? false : autoTrack,
      unit,
      notes: notes.trim(),
    };

    if (targetToEdit) {
      db.updateTarget(targetToEdit.id, payload);
      addToast(`Target "${payload.title}" updated.`, 'success');
    } else {
      db.createTarget(payload);
      addToast(`Target "${payload.title}" added to performance tracker.`, 'success');
    }

    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 z-50 text-xs max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0b1670] dark:text-blue-400">
              <Target size={17} />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                {targetToEdit ? 'Edit Performance Target' : 'Set New Performance Target'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Track monthly or quarterly goals automatically from CRM data or manually
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Target Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Visa Approvals Goal"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Performance Metric *
              </label>
              <select
                value={metricType}
                onChange={(e) => handleMetricChange(e.target.value as TargetMetricType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              >
                <option value="Revenue Collected">Revenue Collected</option>
                <option value="Visas Approved">Visas Approved</option>
                <option value="Cases Submitted">Cases Submitted</option>
                <option value="New Clients Registered">New Clients Registered</option>
                <option value="Consultations Completed">Consultations Completed</option>
                <option value="Custom Metric">Custom Metric (Manual)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Period Cycle
              </label>
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as TargetPeriodType)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              >
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Annual">Annual</option>
                <option value="Custom Range">Custom Range</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Period Label
              </label>
              <input
                type="text"
                value={periodLabel}
                onChange={(e) => setPeriodLabel(e.target.value)}
                placeholder="e.g. Dec 2026"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                required
                min={!targetToEdit ? todayStr : undefined}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                End Date *
              </label>
              <input
                type="date"
                required
                min={startDate || todayStr}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Target Goal ({unit}) *
              </label>
              <input
                type="number"
                required
                min={1}
                value={targetValue}
                onChange={(e) => setTargetValue(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-[#0b1670]"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Unit Label
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as PerformanceTargetRecord['unit'])}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
              >
                <option value="PKR">PKR (Pakistani Rupee)</option>
                <option value="USD">USD (Currency)</option>
                <option value="Cases">Cases</option>
                <option value="Clients">Clients</option>
                <option value="Sessions">Sessions</option>
                <option value="Count">Count</option>
              </select>
            </div>
          </div>

          {metricType !== 'Custom Metric' && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 cursor-pointer">
              <input
                type="checkbox"
                checked={autoTrack}
                onChange={(e) => setAutoTrack(e.target.checked)}
                className="mt-0.5 accent-[#0b1670]"
              />
              <div>
                <span className="font-bold text-slate-900 dark:text-white block">
                  Auto-sync progress from live CRM records
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Automatically calculates achieved progress from verified payments, applications, clients, or appointments within this date range.
                </span>
              </div>
            </label>
          )}

          {(!autoTrack || metricType === 'Custom Metric') && (
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Achieved Value ({unit})
              </label>
              <input
                type="number"
                min={0}
                value={achievedValue}
                onChange={(e) => setAchievedValue(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white tabular-nums focus:outline-none focus:border-[#0b1670]"
              />
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Target Notes &amp; Strategy
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key milestones or notes for hitting this target..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0b1670] hover:bg-[#132294] font-bold text-white flex items-center gap-1.5 shadow-xs"
            >
              <Check size={14} />
              <span>{targetToEdit ? 'Save Target' : 'Create Target'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
