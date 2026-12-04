import React, { useState } from 'react';
import { BarChart3, Download, FileDown, Globe, DollarSign, FileCheck2 } from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { exportToCsv } from '../../lib/export-utils';
import { generateAnalyticsPdf } from '../../lib/pdf-report';
import { formatCurrency, formatDate } from '../../lib/date-utils';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { DailyCeoReportView } from './DailyCeoReportView';

export const ReportsCenter: React.FC = () => {
  const { can, currentUser } = useAuth();
  const { addToast } = useNotification();
  const [selectedReport, setSelectedReport] = useState<'daily' | 'pipeline' | 'destinations' | 'financial'>('daily');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const applications = db.getApplications();
  const invoices = db.getInvoices();

  const handleExportCurrent = () => {
    if (!can('export_reports')) {
      addToast('You do not have permission to export compliance reports.', 'error');
      return;
    }

    if (selectedReport === 'pipeline') {
      const rows = applications.map((a) => {
        const client = db.getClientById(a.client_id);
        return {
          'Application Ref': a.application_ref,
          'Client Name': client ? client.full_name : 'N/A',
          Destination: a.destination_country,
          Category: a.visa_category,
          Stage: a.current_stage,
          Outcome: a.decision_outcome,
          'Target Date': formatDate(a.target_submission_date),
        };
      });
      if (!exportToCsv('visa_pipeline_report', rows, 'Visa Pipeline Operations Audit')) {
        addToast('No visa pipeline records available to export.', 'info');
      } else {
        addToast('Visa pipeline report exported to CSV.', 'success');
      }
    } else if (selectedReport === 'destinations') {
      const destSummary: Record<string, { total: number; approved: number; refused: number }> = {};
      applications.forEach((a) => {
        if (!destSummary[a.destination_country]) {
          destSummary[a.destination_country] = { total: 0, approved: 0, refused: 0 };
        }
        destSummary[a.destination_country].total++;
        if (a.decision_outcome === 'Approved') destSummary[a.destination_country].approved++;
        if (a.decision_outcome === 'Refused') destSummary[a.destination_country].refused++;
      });
      const rows = Object.entries(destSummary).map(([dest, d]) => ({
        Destination: dest,
        'Total Cases': d.total,
        Approved: d.approved,
        Refused: d.refused,
        'Success Rate': d.total > 0 ? `${Math.round((d.approved / d.total) * 100)}%` : '0%',
      }));
      if (!exportToCsv('visa_destination_analytics', rows, 'Destination Performance Analysis')) {
        addToast('No destination analytics available to export.', 'info');
      } else {
        addToast('Destination analytics exported to CSV.', 'success');
      }
    } else if (selectedReport === 'financial') {
      const rows = invoices.map((i) => {
        const client = db.getClientById(i.client_id);
        return {
          'Invoice Ref': i.invoice_ref,
          Client: client ? client.full_name : 'N/A',
          Description: i.description,
          'Billed Amount': formatCurrency(i.total_amount),
          'Paid Amount': formatCurrency(i.paid_amount),
          'Outstanding Balance': formatCurrency(Math.max(0, i.total_amount - i.paid_amount)),
          Status: i.status,
          'Due Date': formatDate(i.due_date),
        };
      });
      if (!exportToCsv('visa_financial_ledger_report', rows, 'Financial Accounts & Billing Audit')) {
        addToast('No financial records available to export.', 'info');
      } else {
        addToast('Financial ledger report exported to CSV.', 'success');
      }
    }
  };

  const handleExportPdf = async () => {
    if (selectedReport === 'daily' || isExportingPdf) return;
    if (!can('export_reports')) {
      addToast('You do not have permission to export compliance reports.', 'error');
      return;
    }
    setIsExportingPdf(true);
    try {
      const fileName = await generateAnalyticsPdf(selectedReport, currentUser.full_name);
      addToast(`Printable PDF downloaded: ${fileName}`, 'success');
    } catch (err) {
      console.error('Analytics PDF export failed:', err);
      addToast('Failed to generate PDF report.', 'error');
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Operational Reporting & Data Export Center
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Generate printable PDF reports, auditable breakdowns, and CSV datasets
          </p>
        </div>

        {selectedReport !== 'daily' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0b1670] hover:bg-[#132294] disabled:opacity-60 text-white transition-colors shadow-xs"
            >
              <FileDown size={14} />
              <span>{isExportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCurrent}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors shadow-xs"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        )}
      </div>

      {/* Report Type Selector Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 print:hidden">
        {[
          { id: 'daily', label: 'Daily CEO Report (EOD)', icon: FileCheck2 },
          { id: 'pipeline', label: 'Pipeline Operations', icon: BarChart3 },
          { id: 'destinations', label: 'Destination Analytics', icon: Globe },
          { id: 'financial', label: 'Financial Realization', icon: DollarSign },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSelectedReport(tab.id as typeof selectedReport)}
            className={`p-3.5 rounded-2xl border text-left text-xs font-bold flex items-center gap-2.5 transition-all ${
              selectedReport === tab.id
                ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 shadow-xs'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <tab.icon size={16} className={selectedReport === tab.id ? 'text-red-600 dark:text-red-400 shrink-0' : 'text-slate-400 shrink-0'} />
            <span className="truncate">{tab.label}</span>
          </button>
        ))}
      </div>

      {selectedReport === 'daily' ? (
        <DailyCeoReportView />
      ) : (
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
            {selectedReport === 'pipeline' && 'Full Visa Pipeline Breakdown'}
            {selectedReport === 'destinations' && 'Country Success & Outcome Distribution'}
            {selectedReport === 'financial' && 'Accounts Ledger & Outstanding Receivables'}
          </span>
          <span className="text-[11px] text-slate-400">
            Real-time database sync
          </span>
        </div>

        <div className="overflow-x-auto">
          {selectedReport === 'pipeline' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/40 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Case Ref</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Destination</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No visa cases recorded yet.
                    </td>
                  </tr>
                ) : (
                  applications.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{a.application_ref}</td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-200">{db.getClientById(a.client_id)?.full_name || 'N/A'}</td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-200">{a.destination_country}</td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{a.visa_category}</td>
                      <td className="py-2.5 px-4 text-red-600 dark:text-red-400 font-semibold">{a.current_stage}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white">{a.decision_outcome}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {selectedReport === 'destinations' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/40 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Country Destination</th>
                  <th className="py-2.5 px-4">Total Cases Processed</th>
                  <th className="py-2.5 px-4">Approved</th>
                  <th className="py-2.5 px-4">Refused</th>
                  <th className="py-2.5 px-4">Active Pipeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No destination analytics available yet.
                    </td>
                  </tr>
                ) : (
                  Array.from(new Set(applications.map((a) => a.destination_country))).map((d) => {
                    const cases = applications.filter((a) => a.destination_country === d);
                    const approved = cases.filter((a) => a.decision_outcome === 'Approved').length;
                    const refused = cases.filter((a) => a.decision_outcome === 'Refused').length;
                    const active = cases.filter((a) => !['Approved', 'Refused', 'Closed'].includes(a.current_stage)).length;
                    return (
                      <tr key={d} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white">{d}</td>
                        <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-200">{cases.length}</td>
                        <td className="py-2.5 px-4 text-[#0b1670] dark:text-blue-400 font-bold tabular-nums">{approved}</td>
                        <td className="py-2.5 px-4 text-red-600 dark:text-red-400 font-bold tabular-nums">{refused}</td>
                        <td className="py-2.5 px-4 font-semibold text-red-600 dark:text-red-400 tabular-nums">{active}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {selectedReport === 'financial' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/40 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Invoice Ref</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Billed Amount</th>
                  <th className="py-2.5 px-4">Paid Realized</th>
                  <th className="py-2.5 px-4">Outstanding Balance</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No invoices or financial records recorded yet.
                    </td>
                  </tr>
                ) : (
                  invoices.map((i) => (
                    <tr key={i.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-white">{i.invoice_ref}</td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-200">{db.getClientById(i.client_id)?.full_name || 'N/A'}</td>
                      <td className="py-2.5 px-4 font-semibold tabular-nums text-slate-900 dark:text-white">{formatCurrency(i.total_amount)}</td>
                      <td className="py-2.5 px-4 text-[#0b1670] dark:text-blue-400 font-bold tabular-nums">{formatCurrency(i.paid_amount)}</td>
                      <td className="py-2.5 px-4 text-red-600 dark:text-red-400 font-bold tabular-nums">{formatCurrency(Math.max(0, i.total_amount - i.paid_amount))}</td>
                      <td className="py-2.5 px-4 text-slate-700 dark:text-slate-200">{i.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
