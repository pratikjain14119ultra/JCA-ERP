import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Filter,
  Download,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Info,
  Clock,
  User,
  CheckCircle2,
  ExternalLink,
  X,
  Eye,
  FileSpreadsheet,
} from 'lucide-react';
import { getAuditLogs, clearAuditLogs, AuditLogEntry, AuditActionType } from '../utils/auditLogger';

interface AdminActivityLogProps {
  onRequireAdminLock: (actionTitle: string, onAuthorized: () => void) => void;
  showNotice?: (msg: string) => void;
}

export const AdminActivityLog: React.FC<AdminActivityLogProps> = ({
  onRequireAdminLock,
  showNotice,
}) => {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [inspectLog, setInspectLog] = useState<AuditLogEntry | null>(null);

  const refreshLogs = () => {
    setLogs(getAuditLogs());
  };

  useEffect(() => {
    refreshLogs();
    const handleLogAdded = () => refreshLogs();
    window.addEventListener('audit_log_added', handleLogAdded);
    return () => window.removeEventListener('audit_log_added', handleLogAdded);
  }, []);

  const handleClearLogsWithLock = () => {
    onRequireAdminLock('Clear Immutable Audit Trail Logs', () => {
      clearAuditLogs('Super Admin (Authorized)');
      refreshLogs();
      if (showNotice) showNotice('All historical audit logs cleared securely.');
    });
  };

  const handleExportCSV = () => {
    if (logs.length === 0) return;
    const headers = ['ID', 'Timestamp', 'Action', 'EntityType', 'EntityID', 'Description', 'PerformedBy', 'Severity'];
    const rows = logs.map((l) => [
      l.id,
      `"${l.timestamp}"`,
      `"${l.action}"`,
      `"${l.entityType}"`,
      `"${l.entityId || ''}"`,
      `"${l.description.replace(/"/g, '""')}"`,
      `"${l.performedBy}"`,
      `"${l.severity}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `jainam_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (showNotice) showNotice('Exported audit logs to CSV successfully.');
  };

  const handleExportJSON = () => {
    if (logs.length === 0) return;
    const blob = new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jainam_audit_logs_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    if (showNotice) showNotice('Exported audit logs to JSON snapshot.');
  };

  // Filtered Logs
  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      !searchQuery.trim() ||
      log.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.action.toLowerCase().includes(searchQuery.toLowerCase()) ||
      log.performedBy.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (log.entityId && log.entityId.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesSeverity = selectedSeverity === 'all' || log.severity === selectedSeverity;

    let matchesCategory = true;
    if (selectedCategory === 'deletions') {
      matchesCategory = log.action.includes('DELETE') || log.action.includes('PURGE') || log.action.includes('RESET');
    } else if (selectedCategory === 'bulk') {
      matchesCategory = log.action.includes('BULK');
    } else if (selectedCategory === 'restores') {
      matchesCategory = log.action.includes('RESTORE') || log.action.includes('BACKUP');
    } else if (selectedCategory === 'security') {
      matchesCategory = log.action.includes('VAULT') || log.action.includes('PIN') || log.action.includes('LOCK');
    } else if (selectedCategory === 'ai_rbac') {
      matchesCategory = log.action.includes('AI_WORKER') || log.action.includes('ROLE');
    }

    return matchesSearch && matchesSeverity && matchesCategory;
  });

  return (
    <div className="space-y-4 font-sans">
      {/* Top Banner */}
      <div className="p-4 bg-gradient-to-r from-purple-900 to-indigo-950 text-white rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-md border border-purple-800/60">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-purple-500/20 text-purple-300 rounded-xl border border-purple-400/30 shrink-0">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <h4 className="font-extrabold text-sm text-white flex items-center gap-2">
              <span>System Activity Log & Audit Trail</span>
              <span className="text-[10px] bg-purple-500/30 text-purple-200 border border-purple-400/40 px-2 py-0.5 rounded-full font-mono">
                {logs.length} Total Events
              </span>
            </h4>
            <p className="text-xs text-purple-200/80 mt-0.5">
              Tamper-evident record of deletions, bulk edits, database restorations, PIN unlocks & AI worker actions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/20 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Download CSV report"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/20 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Download JSON snapshot"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>Export JSON</span>
          </button>

          <button
            type="button"
            onClick={handleClearLogsWithLock}
            className="px-3 py-1.5 bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-extrabold rounded-xl flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer border border-rose-400/50"
            title="Clear all logs with Secondary Admin Lock PIN"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Purge Logs (PIN)</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by action, description, entity ID, or user..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
          />
        </div>

        {/* Category Pill Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {[
            { id: 'all', label: 'All Events' },
            { id: 'deletions', label: 'Deletions & Resets' },
            { id: 'bulk', label: 'Bulk Edits' },
            { id: 'restores', label: 'Restorations' },
            { id: 'security', label: 'Security & PIN' },
            { id: 'ai_rbac', label: 'AI & Roles' },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-purple-600 text-white shadow-2xs'
                  : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Severity Filter */}
        <select
          value={selectedSeverity}
          onChange={(e) => setSelectedSeverity(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical Only</option>
          <option value="warning">Warnings Only</option>
          <option value="info">Info Only</option>
        </select>
      </div>

      {/* Logs Table */}
      <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
        <div className="overflow-x-auto max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200 sticky top-0 z-10">
              <tr>
                <th className="p-3">Timestamp</th>
                <th className="p-3">Action Type</th>
                <th className="p-3">Target Entity</th>
                <th className="p-3">Event Description</th>
                <th className="p-3">Actor / User</th>
                <th className="p-3 text-center">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400 italic">
                    No activity logs found matching the selected filters.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isCritical = log.severity === 'critical';
                  const isWarning = log.severity === 'warning';

                  return (
                    <tr
                      key={log.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        isCritical ? 'bg-rose-50/30' : isWarning ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      {/* Timestamp */}
                      <td className="p-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {new Date(log.timestamp).toLocaleString('en-IN', {
                              dateStyle: 'short',
                              timeStyle: 'medium',
                            })}
                          </span>
                        </div>
                      </td>

                      {/* Action Badge */}
                      <td className="p-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-extrabold rounded-md border inline-flex items-center gap-1 ${
                            isCritical
                              ? 'bg-rose-100 text-rose-800 border-rose-300'
                              : isWarning
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : log.action.includes('CREATE')
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-purple-50 text-purple-800 border-purple-200'
                          }`}
                        >
                          {isCritical && <AlertTriangle className="w-2.5 h-2.5 text-rose-600" />}
                          {log.action}
                        </span>
                      </td>

                      {/* Entity */}
                      <td className="p-3 font-bold text-slate-800 whitespace-nowrap">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] border border-slate-200">
                          {log.entityType}
                          {log.entityId ? `: ${log.entityId}` : ''}
                        </span>
                      </td>

                      {/* Description */}
                      <td className="p-3 text-slate-800 max-w-xs md:max-w-md">
                        <span className="line-clamp-2 leading-relaxed">{log.description}</span>
                      </td>

                      {/* Performed By */}
                      <td className="p-3 font-bold text-slate-700 text-[11px] whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-400" />
                          <span>{log.performedBy}</span>
                        </div>
                      </td>

                      {/* Inspect */}
                      <td className="p-3 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspectLog(log)}
                          className="p-1.5 bg-slate-100 hover:bg-purple-100 text-slate-600 hover:text-purple-700 rounded-lg transition-colors cursor-pointer"
                          title="Inspect raw audit metadata"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inspect Log Modal */}
      {inspectLog && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF8F5] rounded-2xl max-w-lg w-full shadow-2xl border border-[#DFD8CC] overflow-hidden font-sans">
            <div className="p-4 bg-[#FAF7F2] border-b border-[#DFD8CC] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-amber-700" />
                <h4 className="font-extrabold text-sm text-stone-900">Audit Event Details</h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-white rounded-xl border border-[#DFD8CC] shadow-2xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400">Event ID</span>
                  <p className="font-mono font-bold text-stone-800">{inspectLog.id}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400">Timestamp</span>
                  <p className="font-mono text-stone-800">{new Date(inspectLog.timestamp).toISOString()}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400">Action</span>
                  <p className="font-bold text-amber-800">{inspectLog.action}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400">Actor</span>
                  <p className="font-bold text-stone-800">{inspectLog.performedBy}</p>
                </div>
              </div>

              <div>
                <span className="text-[10px] uppercase font-bold text-stone-400">Full Description</span>
                <p className="p-3 bg-white rounded-xl border border-[#DFD8CC] text-stone-800 font-medium mt-1 leading-relaxed shadow-2xs">
                  {inspectLog.description}
                </p>
              </div>

              {inspectLog.metadata && (
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-400">Attached Metadata Payload</span>
                  <pre className="p-3 bg-white text-stone-800 rounded-xl font-mono text-[11px] overflow-x-auto max-h-40 mt-1 border border-[#DFD8CC] shadow-2xs">
                    {JSON.stringify(inspectLog.metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>

            <div className="p-3 bg-[#FAF7F2] border-t border-[#DFD8CC] flex justify-end">
              <button
                type="button"
                onClick={() => setInspectLog(null)}
                className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold rounded-xl text-xs cursor-pointer border border-stone-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
