import { db } from './database-adapter';

export function exportToCsv(filename: string, rows: Record<string, unknown>[], reportTitle: string): void {
  if (!rows || rows.length === 0) {
    alert('No records available to export.');
    return;
  }

  const headers = Object.keys(rows[0]);
  const csvRows: string[] = [];

  // Header row
  csvRows.push(headers.map((h) => `"${h.replace(/"/g, '""')}"`).join(','));

  // Data rows
  for (const row of rows) {
    const values = headers.map((header) => {
      const val = row[header];
      if (val === null || val === undefined) return '""';
      const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    });
    csvRows.push(values.join(','));
  }

  const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvRows.join('\n'));
  const link = document.createElement('a');
  link.setAttribute('href', csvContent);
  link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Log audit event for compliance
  db.logAudit({
    action: 'REPORT_EXPORTED_CSV',
    resource_type: 'REPORT',
    metadata: {
      report_title: reportTitle,
      records_count: rows.length,
      filename,
    },
  });
}

export function downloadTextFile(filename: string, content: string, reportTitle: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  db.logAudit({
    action: 'REPORT_DOWNLOADED_TXT',
    resource_type: 'REPORT',
    metadata: {
      report_title: reportTitle,
      filename,
    },
  });
}
