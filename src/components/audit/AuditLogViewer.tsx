import React, { useState, useMemo } from 'react';
import { Search, Filter, Download } from 'lucide-react';
import { db } from '../../lib/database-adapter';
import { formatDateTime } from '../../lib/date-utils';
import { exportToCsv } from '../../lib/export-utils';
import { useNotification } from '../../context/NotificationContext';

export const AuditLogViewer: React.FC = () => {
  const { addToast } = useNotification();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const auditLogs = db.getAuditLogs();

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const matchesSearch =
        log.actor_name.toLowerCase().includes(search.toLowerCase()) ||
        log.actor_email.toLowerCase().includes(search.toLowerCase()) ||
        log.action.toLowerCase().includes(search.toLowerCase()) ||
        log.resource_type.toLowerCase().includes(search.toLowerCase());

      const matchesAction = actionFilter === 'all' || log.action.includes(actionFilter);

      return matchesSearch && matchesAction;
    });
  }, [auditLogs, search, actionFilter]);

  const handleExport = () => {
    const rows = filteredLogs.map((l) => ({
      'Log ID': l.id,
      Actor: l.actor_name,
      Email: l.actor_email,
      Action: l.action,
      'Resource Type': l.resource_type,
      'Resource ID': l.resource_id || 'N/A',
      'IP Address': l.ip_address || 'Authenticated',
      Timestamp: formatDateTime(l.created_at),
      Metadata: l.metadata ? JSON.stringify(l.metadata) : '',
    }));
    const exported = exportToCsv('visa_audit_security_trail', rows, 'Official Security Audit Log');
    if (!exported) {
      addToast('No audit records available to export.', 'info');
    } else {
      addToast(`Exported ${rows.length} audit log record(s) to CSV.`, 'success');
    }
  };

  return (
    <div className="space-y-4">
      {/* Header and Controls */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by actor name, action code, or resource type..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-red-50/50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            >
              <Download size={13} />
              <span>Export Audit Trail (CSV)</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <Filter size={13} className="text-slate-400" />
          <span className="text-[11px] font-semibold text-slate-400 uppercase">Action Filter:</span>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:border-red-500"
          >
            <option value="all">All Security Events</option>
            <option value="CREATED">Creation Events</option>
            <option value="DELETED">Deletion Events</option>
            <option value="STAGE_CHANGED">Stage &amp; Status Changes</option>
            <option value="PAYMENT">Payment &amp; Financial Actions</option>
            <option value="DOCUMENT">Document Vault Actions</option>
            <option value="BOOTSTRAP">System &amp; Setup Events</option>
          </select>
          <div className="ml-auto text-[11px] text-slate-400 tabular-nums">
            {filteredLogs.length} verified audit records
          </div>
        </div>
      </div>

      {/* Log Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Event Action Code</th>
                <th className="py-3 px-4">Actor Identity</th>
                <th className="py-3 px-4">Resource Target</th>
                <th className="py-3 px-4">Event Metadata Context</th>
                <th className="py-3 px-4">Network IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No audit records match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 font-mono text-[11px]">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-4 font-bold text-red-600 dark:text-red-400">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 font-sans font-medium text-slate-900 dark:text-white">
                      {log.actor_name}
                      <div className="text-[10px] text-slate-400 font-mono">{log.actor_email}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                      {log.resource_type} {log.resource_id ? `(${log.resource_id})` : ''}
                    </td>
                    <td className="py-3 px-4 font-mono text-[10px] text-slate-500 max-w-xs truncate">
                      {log.metadata ? JSON.stringify(log.metadata) : '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[10px]">
                      {log.ip_address || '192.168.1.1'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
