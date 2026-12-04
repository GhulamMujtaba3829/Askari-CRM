import React, { useState, useEffect, useMemo } from 'react';
import {
  FileCheck2,
  Calendar,
  Copy,
  Printer,
  Download,
  Send,
  Trash2,
  PhoneCall,
  UserCheck,
  Users,
  Briefcase,
  CheckCircle2,
  DollarSign,
  Eye,
  FileDown,
} from 'lucide-react';
import { DailyEodReportRecord } from '../../types/crm';
import { db } from '../../lib/database-adapter';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/date-utils';
import { exportToCsv, downloadTextFile } from '../../lib/export-utils';
import { generateDailyCeoPdf } from '../../lib/pdf-report';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const DailyCeoReportView: React.FC = () => {
  const { currentUser, isViewer } = useAuth();
  const { addToast } = useNotification();
  const todayStr = new Date().toISOString().split('T')[0];

  const [reportDate, setReportDate] = useState(todayStr);
  const [submittedTo, setSubmittedTo] = useState('Chief Executive Officer (CEO) — Askari Travels & Tours');
  const [keyHighlights, setKeyHighlights] = useState('');
  const [challengesOrPending, setChallengesOrPending] = useState('');
  const [nextDayPlan, setNextDayPlan] = useState('');
  const [deletingReport, setDeletingReport] = useState<DailyEodReportRecord | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const summary = db.getDailySummaryForDate(reportDate);
  const savedReports = db.getDailyReports();
  const existingReportForDate = useMemo(
    () => savedReports.find((r) => r.report_date === reportDate) || null,
    [savedReports, reportDate]
  );

  useEffect(() => {
    if (existingReportForDate) {
      setSubmittedTo(existingReportForDate.submitted_to);
      setKeyHighlights(existingReportForDate.key_highlights);
      setChallengesOrPending(existingReportForDate.challenges_or_pending);
      setNextDayPlan(existingReportForDate.next_day_plan);
    } else {
      setSubmittedTo('Chief Executive Officer (CEO) — Askari Travels & Tours');
      setKeyHighlights('');
      setChallengesOrPending('');
      setNextDayPlan('');
    }
  }, [existingReportForDate, reportDate]);

  const buildPlainTextBriefing = () => {
    const lines: string[] = [
      `ASKARI TRAVELS & TOURS — DAILY EOD OPERATIONS REPORT`,
      `Date: ${formatDate(reportDate)} (${reportDate})`,
      `Prepared By: ${currentUser.full_name}`,
      `Submitted To: ${submittedTo}`,
      `Status: ${existingReportForDate?.ceo_submission_status || 'Ready for Submission'}`,
      ``,
      `1. DAILY SUMMARY AT A GLANCE`,
      `- Calls & Inquiries Received: ${summary.inquiries.length} (${summary.referenceInquiries.length} via Care Of / Reference)`,
      `- New Clients Registered: ${summary.clients.length}`,
      `- Visa Cases Handled Today: ${summary.applications.length} (Submitted: ${summary.submittedCases.length} | Approved: ${summary.approvedCases.length})`,
      `- Tasks Completed: ${summary.tasksCompleted.length} | Pending Follow-Ups: ${summary.tasksPending.length}`,
      `- Appointments Today: ${summary.appointments.length}`,
      `- Revenue Collected Today: ${formatCurrency(summary.revenueCollectedPkr)}`,
      `- Invoices Raised Today: ${formatCurrency(summary.invoicedTodayPkr)}`,
    ];

    if (summary.inquiries.length > 0) {
      lines.push('', '2. CALLS & INQUIRIES LOG');
      summary.inquiries.forEach((inq, idx) => {
        const refTag = inq.care_of_reference ? ` [C/O: ${inq.care_of_reference}]` : ' [Direct]';
        lines.push(
          `${idx + 1}. ${inq.caller_name} (${inq.phone}) — ${inq.destination_interest} / ${inq.service_type}${refTag} — Status: ${inq.status} | Note: ${inq.query_details}`
        );
      });
    }

    if (summary.applications.length > 0) {
      lines.push('', '3. VISA CASE UPDATES');
      summary.applications.forEach((app, idx) => {
        const client = db.getClientById(app.client_id);
        const refTag = app.care_of_reference ? ` [C/O: ${app.care_of_reference}]` : '';
        lines.push(
          `${idx + 1}. ${app.application_ref} (${client?.full_name || 'Client'}) — ${app.destination_country} (${app.visa_category}) — Stage: ${app.current_stage}${refTag}`
        );
      });
    }

    if (summary.payments.length > 0) {
      lines.push('', '4. PAYMENTS RECEIVED (PKR)');
      summary.payments.forEach((p, idx) => {
        const client = db.getClientById(p.client_id);
        lines.push(
          `${idx + 1}. ${client?.full_name || 'Client'} — ${formatCurrency(p.amount)} (${p.payment_method}${p.transaction_ref ? ` · ${p.transaction_ref}` : ''})`
        );
      });
    }

    lines.push(
      '',
      `5. EXECUTIVE NOTES & NEXT-DAY PLAN`,
      `Key Highlights: ${keyHighlights.trim() || 'All daily operations logged and monitored.'}`,
      `Pending / CEO Attention: ${challengesOrPending.trim() || 'None reported.'}`,
      `Tomorrow's Plan: ${nextDayPlan.trim() || 'Follow up on active inquiries and scheduled submissions.'}`
    );

    return lines.join('\n');
  };

  const handleCopyBriefing = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextBriefing());
      addToast('Daily CEO report copied to clipboard! Ready to paste in WhatsApp or Email.', 'success');
    } catch {
      addToast('Unable to access clipboard automatically.', 'error');
    }
  };

  const handleDownloadTextReport = (targetDate = reportDate) => {
    if (targetDate === reportDate) {
      downloadTextFile(
        `Askari_Daily_CEO_Report_${reportDate}.txt`,
        buildPlainTextBriefing(),
        `Daily CEO Briefing (${reportDate})`
      );
      addToast(`Daily report downloaded for ${formatDate(reportDate)}.`, 'success');
      return;
    }

    const rep = savedReports.find((r) => r.report_date === targetDate);
    const daySum = db.getDailySummaryForDate(targetDate);
    const lines = [
      `ASKARI TRAVELS & TOURS — DAILY EOD OPERATIONS REPORT`,
      `Date: ${formatDate(targetDate)} (${targetDate})`,
      `Prepared By: ${rep?.submitted_by || 'Ghulam Mujtaba'}`,
      `Submitted To: ${rep?.submitted_to || 'Chief Executive Officer (CEO)'}`,
      `Status: ${rep?.ceo_submission_status || 'Snapshot'}`,
      ``,
      `1. DAILY SUMMARY AT A GLANCE`,
      `- Calls & Inquiries Received: ${daySum.inquiries.length} (${daySum.referenceInquiries.length} via Care Of / Reference)`,
      `- New Clients Registered: ${daySum.clients.length}`,
      `- Visa Cases Handled: ${daySum.applications.length} (Submitted: ${daySum.submittedCases.length} | Approved: ${daySum.approvedCases.length})`,
      `- Tasks Completed: ${daySum.tasksCompleted.length} | Pending Follow-Ups: ${daySum.tasksPending.length}`,
      `- Appointments: ${daySum.appointments.length}`,
      `- Revenue Collected: ${formatCurrency(daySum.revenueCollectedPkr)}`,
      `- Invoices Raised: ${formatCurrency(daySum.invoicedTodayPkr)}`,
      ``,
      `2. EXECUTIVE NOTES`,
      `Key Highlights: ${rep?.key_highlights || 'All daily operations logged and monitored.'}`,
      `Pending / CEO Attention: ${rep?.challenges_or_pending || 'None reported.'}`,
      `Tomorrow's Plan: ${rep?.next_day_plan || 'Follow up on active inquiries and scheduled submissions.'}`,
    ];
    downloadTextFile(
      `Askari_Daily_CEO_Report_${targetDate}.txt`,
      lines.join('\n'),
      `Daily CEO Briefing (${targetDate})`
    );
    addToast(`Daily report downloaded for ${formatDate(targetDate)}.`, 'success');
  };

  const handleSaveOrSubmit = (status: 'Draft' | 'Submitted to CEO') => {
    if (isViewer) return;
    const saved = db.saveDailyReport({
      id: existingReportForDate?.id,
      report_date: reportDate,
      submitted_by: currentUser.full_name,
      submitted_to: submittedTo.trim() || 'CEO — Askari Travels & Tours',
      total_inquiries: summary.inquiries.length,
      reference_inquiries: summary.referenceInquiries.length,
      new_clients: summary.clients.length,
      cases_handled: summary.applications.length,
      visas_submitted: summary.submittedCases.length,
      visas_approved: summary.approvedCases.length,
      tasks_completed: summary.tasksCompleted.length,
      pending_followups: summary.tasksPending.length,
      appointments_count: summary.appointments.length,
      revenue_collected_pkr: summary.revenueCollectedPkr,
      invoiced_today_pkr: summary.invoicedTodayPkr,
      key_highlights: keyHighlights.trim(),
      challenges_or_pending: challengesOrPending.trim(),
      next_day_plan: nextDayPlan.trim(),
      ceo_submission_status: status,
    });

    addToast(
      status === 'Submitted to CEO'
        ? `Daily EOD Report (${saved.report_ref}) marked as Submitted to CEO!`
        : `Daily EOD Report (${saved.report_ref}) saved as draft.`,
      'success'
    );
  };

  const handleExportCsv = () => {
    const rows: Record<string, unknown>[] = [
      {
        Section: 'Day Summary',
        Reference: existingReportForDate?.report_ref || `EOD-${reportDate.replace(/-/g, '')}`,
        Date: reportDate,
        'Calls & Inquiries': summary.inquiries.length,
        'Care Of / Reference Cases': summary.referenceInquiries.length,
        'New Clients': summary.clients.length,
        'Cases Handled': summary.applications.length,
        'Visas Submitted': summary.submittedCases.length,
        'Visas Approved': summary.approvedCases.length,
        'Tasks Completed': summary.tasksCompleted.length,
        'Pending Follow-Ups': summary.tasksPending.length,
        Appointments: summary.appointments.length,
        'Revenue Collected': formatCurrency(summary.revenueCollectedPkr),
        'Invoiced Today': formatCurrency(summary.invoicedTodayPkr),
        Highlights: keyHighlights || '-',
        'Challenges / Pending': challengesOrPending || '-',
        'Next Day Plan': nextDayPlan || '-',
      },
      ...summary.inquiries.map((inq) => ({
        Section: 'Inquiry / Call',
        Reference: inq.inquiry_ref,
        Date: inq.inquiry_date,
        'Calls & Inquiries': `${inq.caller_name} (${inq.phone})`,
        'Care Of / Reference Cases': inq.care_of_reference || 'Direct',
        'New Clients': inq.channel,
        'Cases Handled': `${inq.destination_interest} · ${inq.service_type}`,
        'Visas Submitted': inq.status,
        'Visas Approved': '',
        'Tasks Completed': '',
        'Pending Follow-Ups': inq.follow_up_date || '',
        Appointments: '',
        'Revenue Collected': inq.quoted_amount ? formatCurrency(inq.quoted_amount) : '',
        'Invoiced Today': '',
        Highlights: inq.query_details,
        'Challenges / Pending': '',
        'Next Day Plan': '',
      })),
    ];
    if (exportToCsv(`ceo_daily_eod_report_${reportDate}`, rows, `CEO Daily EOD Report (${reportDate})`)) {
      addToast(`Daily CEO CSV exported for ${formatDate(reportDate)}.`, 'success');
    }
  };

  const handleDownloadPdf = async (targetDate = reportDate) => {
    if (isGeneratingPdf) return;
    setIsGeneratingPdf(true);
    try {
      const isCurrent = targetDate === reportDate;
      const rep = savedReports.find((r) => r.report_date === targetDate) || null;
      const daySummary = isCurrent ? summary : db.getDailySummaryForDate(targetDate);

      const fileName = await generateDailyCeoPdf({
        reportDate: targetDate,
        reportRef: rep?.report_ref || `EOD-${targetDate.replace(/-/g, '')}`,
        preparedBy:
          rep?.submitted_by || (isViewer ? 'Ghulam Mujtaba' : currentUser.full_name),
        submittedTo: isCurrent
          ? submittedTo.trim() || 'Chief Executive Officer (CEO) — Askari Travels & Tours'
          : rep?.submitted_to || 'Chief Executive Officer (CEO) — Askari Travels & Tours',
        status: rep?.ceo_submission_status || 'Ready for Submission',
        submittedAt: rep?.submitted_at,
        keyHighlights: isCurrent ? keyHighlights : rep?.key_highlights || '',
        challengesOrPending: isCurrent ? challengesOrPending : rep?.challenges_or_pending || '',
        nextDayPlan: isCurrent ? nextDayPlan : rep?.next_day_plan || '',
        summary: daySummary,
        existingReport: rep,
      });

      addToast(`Printable PDF report downloaded: ${fileName}`, 'success');
    } catch (err) {
      console.error('PDF generation failed:', err);
      addToast('Could not generate PDF report. Please try again.', 'error');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintSheet = () => {
    try {
      const isEmbedded = window.self !== window.top;
      window.print();
      if (isEmbedded) {
        addToast(
          'If your browser blocks Print inside preview mode, use "Download PDF" for a ready-to-print A4 document.',
          'info'
        );
      }
    } catch {
      addToast('Direct print was blocked by browser preview. Downloading PDF instead...', 'info');
      void handleDownloadPdf(reportDate);
    }
  };

  const handleConfirmDelete = () => {
    if (isViewer || !deletingReport) return;
    db.deleteDailyReport(deletingReport.id);
    addToast(`Daily report ${deletingReport.report_ref} deleted.`, 'info');
    setDeletingReport(null);
  };

  return (
    <div className="space-y-6">
      {/* 1. Top Control Bar (Date Selection + CEO Export/Submit Actions) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#0b1670] text-white shrink-0">
            <FileCheck2 size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Daily End-of-Day (EOD) CEO Report
              </h3>
              {existingReportForDate && (
                <span
                  className={`text-[11px] font-bold ${
                    existingReportForDate.ceo_submission_status === 'Submitted to CEO'
                      ? 'text-[#0b1670] dark:text-blue-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  · {existingReportForDate.ceo_submission_status}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete single-page summary of inquiries, Care Of references, cases, tasks &amp; PKR revenue for CEO review
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs">
            <Calendar size={13} className="text-red-600" />
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value || todayStr)}
              className="bg-transparent text-slate-800 dark:text-white font-semibold focus:outline-none"
            />
          </div>

          <button
            onClick={handleCopyBriefing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0b1670] text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 transition-colors whitespace-nowrap"
          >
            <Copy size={13} />
            <span>Copy Summary</span>
          </button>

          <button
            type="button"
            onClick={() => void handleDownloadPdf(reportDate)}
            disabled={isGeneratingPdf}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0b1670] hover:bg-[#132294] disabled:opacity-60 text-white text-xs font-bold shadow-xs transition-colors whitespace-nowrap"
          >
            <FileDown size={13} />
            <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadTextReport(reportDate)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <Download size={13} />
            <span>TXT</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
          >
            <Download size={13} />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintSheet}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap"
            title="Print formatted report sheet"
          >
            <Printer size={13} />
            <span>Print</span>
          </button>

          {!isViewer && (
            <button
              type="button"
              onClick={() => handleSaveOrSubmit('Submitted to CEO')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-sm shadow-red-600/20 transition-colors whitespace-nowrap"
            >
              <Send size={13} />
              <span>Submit to CEO</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Executive Daily Summary Sheet */}
      <div className="p-5 sm:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-6">
        {/* Report Letterhead */}
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">
              Askari Travels &amp; Tours · Executive Day-End Briefing
            </div>
            <h2 className="text-xl font-black text-[#0b1670] dark:text-white tracking-tight mt-0.5">
              Daily Operations Report — {formatDate(reportDate)}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
              <span>
                Prepared by:{' '}
                <strong className="text-slate-800 dark:text-slate-200">
                  {existingReportForDate?.submitted_by || (isViewer ? 'Ghulam Mujtaba' : currentUser.full_name)}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>Addressed to: <strong className="text-slate-800 dark:text-slate-200">{submittedTo}</strong></span>
            </div>
          </div>

          <div className="text-left sm:text-right text-xs">
            <div className="font-mono font-bold text-slate-800 dark:text-slate-200">
              {existingReportForDate?.report_ref || `EOD-${reportDate.replace(/-/g, '')}`}
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              {existingReportForDate?.submitted_at
                ? `Submitted ${formatDateTime(existingReportForDate.submitted_at)}`
                : 'Live Auto-Aggregated Working'}
            </div>
          </div>
        </div>

        {/* 6 At-a-Glance Metrics for CEO */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>Calls &amp; Queries</span>
              <PhoneCall size={13} className="text-red-600" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {summary.inquiries.length}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Received on date</div>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#0b1670] dark:text-blue-300 mb-1">
              <span>Care Of / Refs</span>
              <UserCheck size={13} className="text-[#0b1670] dark:text-blue-400" />
            </div>
            <div className="text-xl font-black text-[#0b1670] dark:text-blue-400 tabular-nums">
              {summary.referenceInquiries.length}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Referred inquiries</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>New Clients</span>
              <Users size={13} className="text-red-600" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {summary.clients.length}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">Registered profiles</div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>Cases Worked</span>
              <Briefcase size={13} className="text-[#0b1670] dark:text-blue-400" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {summary.applications.length}
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
              {summary.submittedCases.length} sub · {summary.approvedCases.length} app
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-1">
              <span>Tasks Done</span>
              <CheckCircle2 size={13} className="text-[#0b1670] dark:text-blue-400" />
            </div>
            <div className="text-xl font-black text-slate-900 dark:text-white tabular-nums">
              {summary.tasksCompleted.length}
            </div>
            <div className="text-[10px] text-red-600 dark:text-red-400 mt-0.5 tabular-nums">
              {summary.tasksPending.length} pending
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/80 dark:border-red-900/50">
            <div className="flex items-center justify-between text-[11px] font-bold text-red-700 dark:text-red-300 mb-1">
              <span>PKR Collected</span>
              <DollarSign size={13} className="text-red-600" />
            </div>
            <div className="text-lg font-black text-red-600 dark:text-red-400 tabular-nums truncate">
              {formatCurrency(summary.revenueCollectedPkr)}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              Billed: {formatCurrency(summary.invoicedTodayPkr)}
            </div>
          </div>
        </div>

        {/* Detailed Breakdown Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* A. Daily Calls & Inquiries Summary */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                1. Daily Calls &amp; Inquiries ({summary.inquiries.length})
              </h4>
              <span className="text-[11px] font-semibold text-[#0b1670] dark:text-blue-400">
                {summary.referenceInquiries.length} Care Of / Ref
              </span>
            </div>

            {summary.inquiries.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No inquiries or calls logged for {formatDate(reportDate)}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.inquiries.map((inq) => (
                  <div key={inq.id} className="py-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {inq.caller_name}{' '}
                        <span className="font-mono font-normal text-slate-500">({inq.phone})</span>
                      </div>
                      <span className="text-[11px] font-semibold text-red-600 dark:text-red-400 shrink-0">
                        {inq.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                      <span>{inq.channel}</span>
                      <span>·</span>
                      <span>{inq.destination_interest} ({inq.service_type})</span>
                      {inq.care_of_reference && (
                        <>
                          <span>·</span>
                          <span className="font-bold text-[#0b1670] dark:text-blue-400">
                            C/O: {inq.care_of_reference}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300">
                      {inq.query_details}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* B. Cases, Payments & Tasks Summary */}
          <div className="space-y-4">
            {/* Case Work */}
            <div className="space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                  2. Visa Case Activity ({summary.applications.length})
                </h4>
                <span className="text-[11px] text-slate-400">
                  {summary.clients.length} new clients
                </span>
              </div>
              {summary.applications.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No visa case updates recorded for this date.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {summary.applications.map((app) => {
                    const client = db.getClientById(app.client_id);
                    return (
                      <div key={app.id} className="py-2 text-xs flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {app.application_ref} — {client?.full_name || 'Client'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {app.destination_country} · {app.visa_category}
                            {app.care_of_reference ? ` · C/O: ${app.care_of_reference}` : ''}
                          </div>
                        </div>
                        <span className="text-[11px] font-bold text-[#0b1670] dark:text-blue-400 shrink-0">
                          {app.current_stage}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Payments Today */}
            <div className="space-y-2">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                  3. Payments &amp; Collections ({summary.payments.length})
                </h4>
                <span className="text-[11px] font-bold text-[#0b1670] dark:text-blue-400 tabular-nums">
                  {formatCurrency(summary.revenueCollectedPkr)}
                </span>
              </div>
              {summary.payments.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No PKR payments recorded for {formatDate(reportDate)}.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {summary.payments.map((p) => {
                    const client = db.getClientById(p.client_id);
                    return (
                      <div key={p.id} className="py-2 text-xs flex items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {client?.full_name || 'Client'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.payment_method} {p.transaction_ref ? `· ${p.transaction_ref}` : ''}
                          </div>
                        </div>
                        <span className="font-black text-[#0b1670] dark:text-blue-400 tabular-nums">
                          {formatCurrency(p.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3. Manager Remarks & Tomorrow Plan for CEO */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                4. Day-End Remarks &amp; Next-Day Action Plan for CEO
              </h4>
              <p className="text-[11px] text-slate-500">
                {isViewer
                  ? 'Read-only executive highlights, pending notes, and tomorrow’s priorities'
                  : 'Add key highlights, pending approvals, or tomorrow’s priorities before submitting'}
              </p>
            </div>
            {!isViewer && (
              <div className="w-full sm:w-80">
                <input
                  type="text"
                  value={submittedTo}
                  onChange={(e) => setSubmittedTo(e.target.value)}
                  placeholder="Recipient (e.g. CEO — Askari Travels & Tours)"
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-white focus:outline-none focus:border-[#0b1670]"
                />
              </div>
            )}
          </div>

          {isViewer ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-700 dark:text-slate-300">Key Highlights Today</div>
                <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {keyHighlights.trim() || 'No highlights recorded for this date.'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-700 dark:text-slate-300">Pending / Needs CEO Attention</div>
                <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {challengesOrPending.trim() || 'None reported.'}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-1">
                <div className="font-bold text-slate-700 dark:text-slate-300">Tomorrow&apos;s Priority Plan</div>
                <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                  {nextDayPlan.trim() || 'No next-day plan recorded yet.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Key Highlights Today
                  </label>
                  <textarea
                    rows={3}
                    value={keyHighlights}
                    onChange={(e) => setKeyHighlights(e.target.value)}
                    placeholder="Summarize major calls, Care Of cases received, submissions, or client confirmations..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Pending / Needs CEO Attention
                  </label>
                  <textarea
                    rows={3}
                    value={challengesOrPending}
                    onChange={(e) => setChallengesOrPending(e.target.value)}
                    placeholder="Mention any urgent approvals, pending payments, or visa bottlenecks..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-red-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tomorrow&apos;s Priority Plan
                  </label>
                  <textarea
                    rows={3}
                    value={nextDayPlan}
                    onChange={(e) => setNextDayPlan(e.target.value)}
                    placeholder="Outline follow-up calls, embassy appointments, and submission targets for tomorrow..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-[#0b1670]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => handleSaveOrSubmit('Draft')}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveOrSubmit('Submitted to CEO')}
                  className="px-4 py-2 rounded-xl bg-[#0b1670] hover:bg-[#132294] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                >
                  <Send size={13} />
                  <span>Save &amp; Mark Submitted to CEO</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 4. Saved / Submitted CEO Reports Archive */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden print:hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              Submitted Daily CEO Reports History
            </h3>
            <p className="text-[11px] text-slate-500">
              Archive of saved and submitted day-end reports
            </p>
          </div>
          <span className="text-[11px] text-slate-400 tabular-nums">
            {savedReports.length} saved reports
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/40 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-4">Report Ref &amp; Date</th>
                <th className="py-2.5 px-4">Inquiries (C/O)</th>
                <th className="py-2.5 px-4">Cases &amp; Clients</th>
                <th className="py-2.5 px-4">Revenue (PKR)</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {savedReports.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No CEO daily reports saved or submitted yet. Click &ldquo;Save &amp; Mark Submitted to CEO&rdquo; above to log today&apos;s report.
                  </td>
                </tr>
              ) : (
                savedReports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">{rep.report_ref}</div>
                      <div className="text-[11px] text-slate-500">{formatDate(rep.report_date)}</div>
                    </td>
                    <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-200">
                      {rep.total_inquiries} calls ({rep.reference_inquiries} C/O)
                    </td>
                    <td className="py-2.5 px-4 tabular-nums text-slate-700 dark:text-slate-200">
                      {rep.cases_handled} cases · {rep.new_clients} clients
                    </td>
                    <td className="py-2.5 px-4 font-bold text-[#0b1670] dark:text-blue-400 tabular-nums">
                      {formatCurrency(rep.revenue_collected_pkr)}
                    </td>
                    <td className="py-2.5 px-4">
                      <span
                        className={`font-bold ${
                          rep.ceo_submission_status === 'Submitted to CEO'
                            ? 'text-[#0b1670] dark:text-blue-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {rep.ceo_submission_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setReportDate(rep.report_date)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0b1670] dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Load report for this date"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDownloadPdf(rep.report_date)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Download Printable PDF"
                        >
                          <FileDown size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadTextReport(rep.report_date)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#0b1670] dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Download TXT report"
                        >
                          <Download size={14} />
                        </button>
                        {!isViewer && (
                          <button
                            onClick={() => setDeletingReport(rep)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Delete saved report"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Saved Report Modal (Owner only) */}
      {!isViewer && deletingReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setDeletingReport(null)} />
          <div className="relative w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 text-xs space-y-3">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Delete Daily Report</h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Delete saved CEO report <strong>{deletingReport.report_ref}</strong> ({formatDate(deletingReport.report_date)})?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeletingReport(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
