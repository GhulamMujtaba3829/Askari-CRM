import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ApplicationRecord,
  ClientRecord,
  DailyEodReportRecord,
  InquiryRecord,
  PaymentRecord,
  TaskRecord,
} from '../types/crm';
import { formatCurrency, formatDate, formatDateTime } from './date-utils';
import { db } from './database-adapter';

interface DailySummaryPayload {
  date: string;
  inquiries: InquiryRecord[];
  referenceInquiries: InquiryRecord[];
  clients: ClientRecord[];
  applications: ApplicationRecord[];
  submittedCases: ApplicationRecord[];
  approvedCases: ApplicationRecord[];
  tasksCompleted: TaskRecord[];
  tasksPending: TaskRecord[];
  payments: PaymentRecord[];
  revenueCollectedPkr: number;
  invoicedTodayPkr: number;
}

export interface DailyCeoPdfOptions {
  reportDate: string;
  reportRef: string;
  preparedBy: string;
  submittedTo: string;
  status: string;
  submittedAt?: string;
  keyHighlights: string;
  challengesOrPending: string;
  nextDayPlan: string;
  summary: DailySummaryPayload;
  existingReport?: DailyEodReportRecord | null;
}

const ASKARI_LOGO_PATH = '/assets/aistudio/askari_logo_cropped.png';
const NAVY: [number, number, number] = [11, 22, 112];
const CRIMSON: [number, number, number] = [220, 38, 38];
const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_600: [number, number, number] = [71, 85, 105];
const SLATE_400: [number, number, number] = [148, 163, 184];
const BORDER_LIGHT: [number, number, number] = [226, 232, 240];
const BG_SOFT: [number, number, number] = [248, 250, 252];

interface LoadedLogo {
  dataUrl: string;
  aspectRatio: number;
}

async function loadLogoAsDataUrl(src: string): Promise<LoadedLogo | null> {
  if (typeof window === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2000);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 300;
        canvas.height = img.naturalHeight || 100;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        const dataUrl = canvas.toDataURL('image/png');
        resolve({
          dataUrl,
          aspectRatio: canvas.width / Math.max(1, canvas.height),
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function getLastAutoTableY(doc: jsPDF, fallbackY: number): number {
  const internalDoc = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  return internalDoc.lastAutoTable?.finalY ?? fallbackY;
}

function applyPageFooters(doc: jsPDF, companyName: string, preparedBy: string) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedStr = formatDateTime(new Date().toISOString());

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 14, pageWidth - 14, pageHeight - 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...NAVY);
    doc.text(`${companyName}`, 14, pageHeight - 9);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_600);
    doc.text(
      `Prepared by ${preparedBy} · Generated ${generatedStr}`,
      pageWidth / 2,
      pageHeight - 9,
      { align: 'center' }
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_600);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 14, pageHeight - 9, {
      align: 'right',
    });
  }
}

export async function generateDailyCeoPdf(options: DailyCeoPdfOptions): Promise<string> {
  const settings = db.getSettings();
  const companyName = settings.company_name || 'Askari Travels & Tours';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const logo = await loadLogoAsDataUrl(ASKARI_LOGO_PATH);

  // Top Dual-Tone Brand Accent Bar
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth * 0.72, 4, 'F');
  doc.setFillColor(...CRIMSON);
  doc.rect(pageWidth * 0.72, 0, pageWidth * 0.28, 4, 'F');

  let y = 11;

  // Letterhead Header
  if (logo) {
    const logoH = 13;
    const logoW = Math.min(48, logoH * logo.aspectRatio);
    doc.addImage(logo.dataUrl, 'PNG', margin, y, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...NAVY);
    doc.text(companyName.toUpperCase(), margin, y + 6);
  }

  // Right-side Report Reference Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...CRIMSON);
  doc.text('EXECUTIVE DAY-END BRIEFING', pageWidth - margin, y + 2, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...SLATE_900);
  doc.text(options.reportRef, pageWidth - margin, y + 7.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_600);
  doc.text(
    options.submittedAt ? `Submitted: ${formatDateTime(options.submittedAt)}` : `Status: ${options.status}`,
    pageWidth - margin,
    y + 12,
    { align: 'right' }
  );

  y += 18;

  // Report Title Block
  doc.setFillColor(...BG_SOFT);
  doc.setDrawColor(...BORDER_LIGHT);
  doc.roundedRect(margin, y, contentWidth, 21, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text(`Daily Operations Report — ${formatDate(options.reportDate)}`, margin + 4, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_600);
  doc.text(
    `Prepared By: ${options.preparedBy}    |    Addressed To: ${options.submittedTo}`,
    margin + 4,
    y + 13
  );
  doc.setFontSize(7.5);
  doc.setTextColor(...SLATE_400);
  doc.text(
    `${companyName} · ${settings.phone || ''} · ${settings.contact_email || ''}`,
    margin + 4,
    y + 18
  );

  y += 26;

  // 6 KPI Cards Row (3x2 grid for clean A4 spacing)
  const kpiItems = [
    {
      label: 'CALLS & QUERIES',
      value: String(options.summary.inquiries.length),
      sub: 'Logged on date',
      accent: SLATE_900,
    },
    {
      label: 'CARE OF / REFS',
      value: String(options.summary.referenceInquiries.length),
      sub: 'Referred inquiries',
      accent: NAVY,
    },
    {
      label: 'NEW CLIENTS',
      value: String(options.summary.clients.length),
      sub: 'Registered profiles',
      accent: SLATE_900,
    },
    {
      label: 'CASES WORKED',
      value: String(options.summary.applications.length),
      sub: `${options.summary.submittedCases.length} sub · ${options.summary.approvedCases.length} app`,
      accent: NAVY,
    },
    {
      label: 'TASKS DONE',
      value: String(options.summary.tasksCompleted.length),
      sub: `${options.summary.tasksPending.length} pending`,
      accent: SLATE_900,
    },
    {
      label: 'PKR COLLECTED',
      value: formatCurrency(options.summary.revenueCollectedPkr),
      sub: `Billed: ${formatCurrency(options.summary.invoicedTodayPkr)}`,
      accent: CRIMSON,
    },
  ];

  const gap = 3;
  const cardW = (contentWidth - gap * 2) / 3;
  const cardH = 17;

  kpiItems.forEach((kpi, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = margin + col * (cardW + gap);
    const cy = y + row * (cardH + gap);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...BORDER_LIGHT);
    doc.roundedRect(cx, cy, cardW, cardH, 2, 2, 'FD');

    // Left color accent strip
    doc.setFillColor(...kpi.accent);
    doc.rect(cx, cy, 1.5, cardH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...SLATE_600);
    doc.text(kpi.label, cx + 4, cy + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...kpi.accent);
    doc.text(kpi.value, cx + 4, cy + 11.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...SLATE_400);
    doc.text(kpi.sub, cx + 4, cy + 15);
  });

  y += cardH * 2 + gap + 6;

  // Helper to draw a section title
  const drawSectionHeader = (title: string, rightNote?: string) => {
    if (y > pageHeight - 36) {
      doc.addPage();
      y = 16;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...NAVY);
    doc.text(title, margin, y);
    if (rightNote) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...CRIMSON);
      doc.text(rightNote, pageWidth - margin, y, { align: 'right' });
    }
    doc.setDrawColor(...BORDER_LIGHT);
    doc.line(margin, y + 1.5, pageWidth - margin, y + 1.5);
    y += 4;
  };

  // Section 1: Daily Calls & Inquiries
  drawSectionHeader(
    `1. DAILY CALLS & INQUIRIES (${options.summary.inquiries.length})`,
    `${options.summary.referenceInquiries.length} Care Of / Ref`
  );

  if (options.summary.inquiries.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_400);
    doc.text(`No inquiries or calls logged for ${formatDate(options.reportDate)}.`, margin, y + 4);
    y += 10;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Ref', 'Caller & Phone', 'Channel / C/O', 'Destination & Service', 'Status', 'Query Details']],
      body: options.summary.inquiries.map((inq) => [
        inq.inquiry_ref,
        `${inq.caller_name}\n${inq.phone}`,
        inq.care_of_reference ? `${inq.channel}\nC/O: ${inq.care_of_reference}` : `${inq.channel}\nDirect`,
        `${inq.destination_interest}\n${inq.service_type}`,
        inq.status,
        inq.query_details || '-',
      ]),
      styles: { fontSize: 7.8, cellPadding: 2.4, textColor: SLATE_900, valign: 'top' },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
      alternateRowStyles: { fillColor: BG_SOFT },
      columnStyles: {
        0: { cellWidth: 23, fontStyle: 'bold' },
        1: { cellWidth: 32 },
        2: { cellWidth: 28 },
        3: { cellWidth: 30 },
        4: { cellWidth: 18, fontStyle: 'bold' },
        5: { cellWidth: 'auto' },
      },
    });
    y = getLastAutoTableY(doc, y) + 7;
  }

  // Section 2: Visa Case Activity
  drawSectionHeader(
    `2. VISA CASE ACTIVITY (${options.summary.applications.length})`,
    `${options.summary.clients.length} New Client(s)`
  );

  if (options.summary.applications.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_400);
    doc.text(`No visa case updates recorded for ${formatDate(options.reportDate)}.`, margin, y + 4);
    y += 10;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Case Ref', 'Client Dossier', 'Destination & Category', 'Care Of / Ref', 'Stage', 'Outcome']],
      body: options.summary.applications.map((app) => {
        const client = db.getClientById(app.client_id);
        return [
          app.application_ref,
          client?.full_name || 'Client',
          `${app.destination_country}\n${app.visa_category}`,
          app.care_of_reference || client?.care_of_reference || 'Direct',
          app.current_stage,
          app.decision_outcome || 'Pending',
        ];
      }),
      styles: { fontSize: 7.8, cellPadding: 2.4, textColor: SLATE_900, valign: 'top' },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
      alternateRowStyles: { fillColor: BG_SOFT },
      columnStyles: {
        0: { cellWidth: 27, fontStyle: 'bold' },
        1: { cellWidth: 34 },
        2: { cellWidth: 36 },
        3: { cellWidth: 30 },
        4: { cellWidth: 32, fontStyle: 'bold' },
        5: { cellWidth: 23 },
      },
    });
    y = getLastAutoTableY(doc, y) + 7;
  }

  // Section 3: Payments & Collections
  drawSectionHeader(
    `3. PAYMENTS & COLLECTIONS (${options.summary.payments.length})`,
    formatCurrency(options.summary.revenueCollectedPkr)
  );

  if (options.summary.payments.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_400);
    doc.text(`No PKR payments recorded for ${formatDate(options.reportDate)}.`, margin, y + 4);
    y += 10;
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Client', 'Payment Method', 'Transaction Ref', 'Date', 'Amount (PKR)']],
      body: options.summary.payments.map((p) => {
        const client = db.getClientById(p.client_id);
        return [
          client?.full_name || 'Client',
          p.payment_method,
          p.transaction_ref || '-',
          formatDate(p.payment_date || p.created_at),
          formatCurrency(p.amount),
        ];
      }),
      styles: { fontSize: 8, cellPadding: 2.4, textColor: SLATE_900 },
      headStyles: { fillColor: CRIMSON, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.8 },
      alternateRowStyles: { fillColor: BG_SOFT },
      columnStyles: {
        4: { halign: 'right', fontStyle: 'bold' },
      },
    });
    y = getLastAutoTableY(doc, y) + 7;
  }

  // Section 4: Day-End Remarks & Next-Day Plan
  drawSectionHeader('4. DAY-END REMARKS & NEXT-DAY ACTION PLAN');

  const remarks = [
    {
      title: 'Key Highlights Today',
      text: options.keyHighlights.trim() || 'All daily operations logged and monitored.',
    },
    {
      title: 'Pending / Needs CEO Attention',
      text: options.challengesOrPending.trim() || 'None reported.',
    },
    {
      title: "Tomorrow's Priority Plan",
      text: options.nextDayPlan.trim() || 'Follow up on active inquiries and scheduled submissions.',
    },
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Executive Section', 'Notes & Action Plan']],
    body: remarks.map((r) => [r.title, r.text]),
    styles: { fontSize: 8.2, cellPadding: 3, textColor: SLATE_900, valign: 'top' },
    headStyles: { fillColor: SLATE_900, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.8 },
    alternateRowStyles: { fillColor: BG_SOFT },
    columnStyles: {
      0: { cellWidth: 48, fontStyle: 'bold', textColor: NAVY },
      1: { cellWidth: 'auto' },
    },
  });

  applyPageFooters(doc, companyName, options.preparedBy);

  const fileName = `Askari_Daily_CEO_Report_${options.reportDate}.pdf`;
  doc.save(fileName);
  return fileName;
}

export async function generateAnalyticsPdf(
  reportType: 'pipeline' | 'destinations' | 'financial',
  preparedBy: string
): Promise<string> {
  const settings = db.getSettings();
  const companyName = settings.company_name || 'Askari Travels & Tours';
  const applications = db.getApplications();
  const invoices = db.getInvoices();

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const logo = await loadLogoAsDataUrl(ASKARI_LOGO_PATH);

  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth * 0.72, 4, 'F');
  doc.setFillColor(...CRIMSON);
  doc.rect(pageWidth * 0.72, 0, pageWidth * 0.28, 4, 'F');

  let y = 11;
  if (logo) {
    const logoH = 12;
    const logoW = Math.min(44, logoH * logo.aspectRatio);
    doc.addImage(logo.dataUrl, 'PNG', margin, y, logoW, logoH);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(...NAVY);
    doc.text(companyName.toUpperCase(), margin, y + 6);
  }

  const titleMap = {
    pipeline: 'Visa Pipeline Operations Report',
    destinations: 'Destination Performance Analytics',
    financial: 'Financial Accounts & Receivables Ledger',
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...SLATE_900);
  doc.text(titleMap[reportType], pageWidth - margin, y + 5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_600);
  doc.text(`Generated: ${formatDate(new Date().toISOString())}`, pageWidth - margin, y + 10, {
    align: 'right',
  });

  y += 18;

  if (reportType === 'pipeline') {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Case Ref', 'Client', 'Destination', 'Category', 'Stage', 'Outcome', 'Target Date']],
      body:
        applications.length === 0
          ? [['—', 'No visa cases recorded yet.', '', '', '', '', '']]
          : applications.map((a) => [
              a.application_ref,
              db.getClientById(a.client_id)?.full_name || 'N/A',
              a.destination_country,
              a.visa_category,
              a.current_stage,
              a.decision_outcome || 'Pending',
              formatDate(a.target_submission_date),
            ]),
      styles: { fontSize: 7.8, cellPadding: 2.3, textColor: SLATE_900 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: BG_SOFT },
    });
  } else if (reportType === 'destinations') {
    const dests = Array.from(new Set(applications.map((a) => a.destination_country)));
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Destination Country', 'Total Cases', 'Approved', 'Refused', 'Active Pipeline', 'Approval Rate']],
      body:
        dests.length === 0
          ? [['No destination data recorded yet.', '0', '0', '0', '0', '0%']]
          : dests.map((d) => {
              const cases = applications.filter((a) => a.destination_country === d);
              const approved = cases.filter((a) => a.decision_outcome === 'Approved').length;
              const refused = cases.filter((a) => a.decision_outcome === 'Refused').length;
              const active = cases.filter(
                (a) => !['Approved', 'Refused', 'Withdrawn', 'Closed'].includes(a.current_stage)
              ).length;
              const rate = cases.length > 0 ? `${Math.round((approved / cases.length) * 100)}%` : '0%';
              return [d, String(cases.length), String(approved), String(refused), String(active), rate];
            }),
      styles: { fontSize: 8.2, cellPadding: 2.5, textColor: SLATE_900 },
      headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: BG_SOFT },
    });
  } else {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Invoice Ref', 'Client', 'Billed Amount', 'Paid Realized', 'Outstanding', 'Status']],
      body:
        invoices.length === 0
          ? [['—', 'No invoices recorded yet.', '', '', '', '']]
          : invoices.map((i) => [
              i.invoice_ref,
              db.getClientById(i.client_id)?.full_name || 'N/A',
              formatCurrency(i.total_amount),
              formatCurrency(i.paid_amount),
              formatCurrency(Math.max(0, i.total_amount - i.paid_amount)),
              i.status,
            ]),
      styles: { fontSize: 8, cellPadding: 2.5, textColor: SLATE_900 },
      headStyles: { fillColor: CRIMSON, textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: BG_SOFT },
    });
  }

  applyPageFooters(doc, companyName, preparedBy);
  const dateTag = new Date().toISOString().split('T')[0];
  const fileName = `Askari_${reportType}_report_${dateTag}.pdf`;
  doc.save(fileName);
  return fileName;
}
