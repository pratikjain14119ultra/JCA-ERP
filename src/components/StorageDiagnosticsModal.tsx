import React, { useState, useEffect } from 'react';
import {
  Database,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  RefreshCw,
  X,
  CheckCircle2,
  Wrench,
  FileCode,
  HardDrive,
} from 'lucide-react';
import {
  runStorageDiagnostics,
  repairStorageData,
  runTableLogAudit,
  DiagnosticResult,
  TableAuditReport,
  TableAuditEntry,
  KeyStat,
  formatBytes,
} from '../utils/storageDiagnostics';

interface StorageDiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

export const StorageDiagnosticsModal: React.FC<StorageDiagnosticsModalProps> = ({
  isOpen,
  onClose,
  onNotify,
}) => {
  const [report, setReport] = useState<DiagnosticResult | null>(null);
  const [tableAudit, setTableAudit] = useState<TableAuditReport | null>(null);
  const [isRepairing, setIsRepairing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'issues' | 'tables' | 'keys'>('tables');

  const refreshDiagnostics = () => {
    const res = runStorageDiagnostics();
    const tAudit = runTableLogAudit();
    setReport(res);
    setTableAudit(tAudit);
  };

  useEffect(() => {
    if (isOpen) {
      refreshDiagnostics();
    }
  }, [isOpen]);

  const handleAutoRepair = () => {
    setIsRepairing(true);
    setTimeout(() => {
      const { fixedKeys, issuesResolved } = repairStorageData();
      refreshDiagnostics();
      setIsRepairing(false);
      const msg = `Auto-repair complete! Restored ${fixedKeys.length} keys (${issuesResolved} issues resolved).`;
      if (onNotify) onNotify(msg);
    }, 500);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-xs font-sans animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30">
              <Database className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-white tracking-tight flex items-center gap-2">
                <span>LocalStorage Diagnostics & Schema Validator</span>
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Scans local database keys & checks integrity against TypeScript interface contracts
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {report && (
            <>
              {/* Overview Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Status</span>
                  <span
                    className={`text-sm font-extrabold mt-1 flex items-center gap-1 ${
                      report.isValid ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {report.isValid ? (
                      <>
                        <ShieldCheck className="w-4 h-4" /> Healthy
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-4 h-4" /> Issues Found
                      </>
                    )}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Keys Examined</span>
                  <span className="text-sm font-extrabold text-slate-800 mt-1 flex items-center gap-1">
                    <HardDrive className="w-4 h-4 text-indigo-600" />
                    {report.totalKeysExamined} Keys
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Errors</span>
                  <span
                    className={`text-sm font-extrabold mt-1 ${
                      report.errorCount > 0 ? 'text-rose-600' : 'text-slate-700'
                    }`}
                  >
                    {report.errorCount}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex flex-col">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Warnings</span>
                  <span
                    className={`text-sm font-extrabold mt-1 ${
                      report.warningCount > 0 ? 'text-amber-600' : 'text-slate-700'
                    }`}
                  >
                    {report.warningCount}
                  </span>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex border-b border-slate-200 text-xs font-bold text-slate-600 space-x-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('tables')}
                  className={`pb-2 transition-colors border-b-2 cursor-pointer ${
                    activeTab === 'tables'
                      ? 'border-indigo-600 text-indigo-600 font-extrabold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Table Schema Audit ({tableAudit?.totalTables || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('issues')}
                  className={`pb-2 transition-colors border-b-2 cursor-pointer ${
                    activeTab === 'issues'
                      ? 'border-indigo-600 text-indigo-600 font-extrabold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Diagnostic Issues ({report.issues.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('keys')}
                  className={`pb-2 transition-colors border-b-2 cursor-pointer ${
                    activeTab === 'keys'
                      ? 'border-indigo-600 text-indigo-600 font-extrabold'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Storage Keys Registry ({Object.keys(report.keyStats).length})
                </button>
              </div>

              {/* TAB: Table Schema Audit */}
              {activeTab === 'tables' && tableAudit && (
                <div className="space-y-3">
                  {tableAudit.isolatedFailedTable ? (
                    <div className="p-3 bg-rose-50 border border-rose-300 rounded-xl flex items-start gap-2.5 text-xs text-rose-950">
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-extrabold text-sm block">Isolated Table Failure Detected</span>
                        <p className="text-slate-700 mt-0.5">
                          Validation failure isolated to table: <strong className="font-mono text-rose-700">{tableAudit.isolatedFailedTable}</strong> ({tableAudit.tables[tableAudit.isolatedFailedTable]?.tableName}).
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-900">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="font-bold">
                        All {tableAudit.healthyTables} tables passed schema integrity checks without errors.
                      </span>
                    </div>
                  )}

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {Object.values(tableAudit.tables).map((t: TableAuditEntry) => {
                      const isFailed = t.status === 'anomaly_detected' || t.status === 'corrupted';
                      return (
                        <div
                          key={t.tableKey}
                          className={`p-3 rounded-xl border text-xs transition-all ${
                            isFailed
                              ? 'bg-rose-50/80 border-rose-300 ring-1 ring-rose-300'
                              : 'bg-slate-50 border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {isFailed ? (
                                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              )}
                              <span className="font-extrabold text-slate-900">{t.tableName}</span>
                              <span className="font-mono text-[10px] text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                                {t.tableKey}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold text-slate-600">
                                {t.rowCount} {t.rowCount === 1 ? 'row' : 'rows'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                  isFailed
                                    ? 'bg-rose-100 text-rose-800'
                                    : t.status === 'empty'
                                    ? 'bg-slate-200 text-slate-700'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {t.status === 'anomaly_detected'
                                  ? `${t.errorCount} Errors`
                                  : t.status === 'empty'
                                  ? 'Uninitialized'
                                  : 'Healthy'}
                              </span>
                            </div>
                          </div>

                          {/* Audit Logs list */}
                          <div className="mt-2 pt-2 border-t border-slate-200/80 font-mono text-[10px] text-slate-600 space-y-1">
                            {t.auditLogs.map((logLine, lIdx) => (
                              <div
                                key={lIdx}
                                className={logLine.includes('[CRITICAL') || logLine.includes('[Audit FAILED') ? 'text-rose-600 font-bold' : ''}
                              >
                                • {logLine}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 1: Diagnostic Issues */}
              {activeTab === 'issues' && (
                <div className="space-y-2">
                  {report.issues.length === 0 ? (
                    <div className="p-8 text-center bg-emerald-50/50 rounded-xl border border-emerald-200 text-emerald-900 space-y-2">
                      <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                      <h4 className="font-extrabold text-sm">All Storage Data Validated Clean!</h4>
                      <p className="text-xs text-emerald-700 max-w-md mx-auto">
                        No syntax corruption, missing required interfaces, or malformed data records were detected in your browser storage.
                      </p>
                    </div>
                  ) : (
                    report.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                          issue.severity === 'error'
                            ? 'bg-rose-50 border-rose-200 text-rose-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        {issue.severity === 'error' ? (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-[11px] px-1.5 py-0.5 bg-white/80 rounded border border-slate-300">
                              {issue.key}
                            </span>
                            <span className="uppercase text-[9px] font-black tracking-wider px-1.5 py-0.5 rounded bg-slate-900/10">
                              {issue.type}
                            </span>
                          </div>
                          <p className="mt-1 text-slate-800 font-medium">{issue.message}</p>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 2: Keys Registry */}
              {activeTab === 'keys' && (
                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {Object.entries(report.keyStats).map(([key, stat]: [string, KeyStat]) => (
                    <div
                      key={key}
                      className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileCode className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="font-mono font-bold text-slate-800 truncate">{key}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 text-slate-600">
                        {stat.itemCount !== undefined && (
                          <span className="text-[11px] bg-slate-200/80 px-2 py-0.5 rounded-full font-bold">
                            {stat.itemCount} items
                          </span>
                        )}
                        <span className="font-mono text-[11px]">{formatBytes(stat.sizeBytes)}</span>
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            stat.status === 'ok'
                              ? 'bg-emerald-500'
                              : stat.status === 'warning'
                              ? 'bg-amber-500'
                              : stat.status === 'error'
                              ? 'bg-rose-500'
                              : 'bg-slate-300'
                          }`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={refreshDiagnostics}
            className="px-3.5 py-2 text-xs font-bold bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl cursor-pointer flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Re-Scan</span>
          </button>

          <div className="flex items-center gap-2">
            {report && !report.isValid && (
              <button
                type="button"
                onClick={handleAutoRepair}
                disabled={isRepairing}
                className="px-4 py-2 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl cursor-pointer flex items-center gap-1.5 shadow-xs disabled:opacity-50"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>{isRepairing ? 'Repairing...' : 'Auto-Repair Corrupt Keys'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 rounded-xl"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
