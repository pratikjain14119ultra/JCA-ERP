import React, { useState, useEffect, useMemo } from 'react';
import {
  FileCheck2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Search,
  Download,
  RefreshCw,
  X,
  ArrowRight,
  ShieldAlert,
  ShieldCheck,
  Check,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  FileSpreadsheet,
} from 'lucide-react';
import { Bill } from '../types';
import {
  generateDetailedMigrationAudit,
  DetailedMigrationAuditReport,
  DetailedMigrationAuditRecord,
  AuditStatus,
  saveBillsAtomic,
} from '../utils/database';
import { formatCurrency } from '../utils/formatters';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  onSelectBill?: (bill: Bill) => void;
  onReconcileSuccess?: () => void;
  onNotify?: (msg: string) => void;
}

export const DataMigrationReportModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bills,
  onSelectBill,
  onReconcileSuccess,
  onNotify,
}) => {
  const [report, setReport] = useState<DetailedMigrationAuditReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AuditStatus>('all');
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);
  const [resolvedMap, setResolvedMap] = useState<Record<string, boolean>>({});

  const loadAudit = async () => {
    setIsLoading(true);
    try {
      const data = await generateDetailedMigrationAudit(bills);
      setReport(data);
    } catch (err) {
      console.error('Failed to generate migration audit:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadAudit();
    }
  }, [isOpen, bills]);

  // Filtered records
  const filteredRecords = useMemo(() => {
    if (!report) return [];
    return report.records.filter((rec) => {
      const isResolved = resolvedMap[rec.billId];
      const effectiveStatus = isResolved ? 'verified' : rec.status;

      // Status filter
      if (statusFilter !== 'all' && effectiveStatus !== statusFilter) {
        return false;
      }

      // Search query filter
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesBillNum = rec.billNumber.toLowerCase().includes(query);
        const matchesCustomer = rec.customerName.toLowerCase().includes(query);
        const matchesManufacturer = rec.manufacturerName.toLowerCase().includes(query);
        const matchesCategory = rec.category.toLowerCase().includes(query);
        const matchesReason = rec.discrepancyReasons.some((r) => r.toLowerCase().includes(query));
        return matchesBillNum || matchesCustomer || matchesManufacturer || matchesCategory || matchesReason;
      }

      return true;
    });
  }, [report, statusFilter, searchTerm, resolvedMap]);

  // Trigger automated re-sync reconciliation for all records
  const handleReconcileAll = async () => {
    setIsReconciling(true);
    try {
      const res = await saveBillsAtomic(bills);
      if (res.success) {
        if (onNotify) {
          onNotify(`Reconciled and synced ${res.billsCount} bills and ${res.itemsCount} items to SQLite.`);
        }
        await loadAudit();
        if (onReconcileSuccess) onReconcileSuccess();
      } else {
        if (onNotify) {
          onNotify(`Reconciliation warning: ${res.error || 'Check database connection'}`);
        }
      }
    } catch (err: any) {
      if (onNotify) onNotify(`Reconciliation failed: ${err.message}`);
    } finally {
      setIsReconciling(false);
    }
  };

  // Reconcile individual bill
  const handleReconcileIndividual = async (billId: string) => {
    const targetBill = bills.find((b) => b.id === billId);
    if (!targetBill) return;

    setIsReconciling(true);
    try {
      await saveBillsAtomic([targetBill]);
      setResolvedMap((prev) => ({ ...prev, [billId]: true }));
      if (onNotify) onNotify(`Bill #${targetBill.billNumber} reconciled successfully.`);
      await loadAudit();
    } catch (err: any) {
      if (onNotify) onNotify(`Failed to reconcile bill: ${err.message}`);
    } finally {
      setIsReconciling(false);
    }
  };

  // Mark manual item verified
  const handleMarkResolved = (billId: string) => {
    setResolvedMap((prev) => ({ ...prev, [billId]: true }));
    if (onNotify) onNotify('Entry marked as manually reconciled.');
  };

  // Export audit report as CSV
  const handleExportCSV = () => {
    if (!report) return;

    const headers = [
      'Bill Number',
      'Date',
      'Customer',
      'Manufacturer',
      'Category',
      'Status',
      'JSON Sale (INR)',
      'SQLite Sale (INR)',
      'JSON Cost (INR)',
      'SQLite Cost (INR)',
      'JSON Items',
      'SQLite Items',
      'Net Profit (INR)',
      'Discrepancy Notes',
      'Recommended Action',
    ];

    const rows = report.records.map((r) => [
      `"${r.billNumber}"`,
      `"${r.date}"`,
      `"${r.customerName.replace(/"/g, '""')}"`,
      `"${r.manufacturerName.replace(/"/g, '""')}"`,
      `"${r.category}"`,
      `"${resolvedMap[r.billId] ? 'verified' : r.status}"`,
      r.jsonSale,
      r.sqliteSale,
      r.jsonCost,
      r.sqliteCost,
      r.jsonItemCount,
      r.sqliteItemCount,
      r.jsonNetProfit,
      `"${r.discrepancyReasons.join('; ').replace(/"/g, '""')}"`,
      `"${(r.reconciliationAction || 'None').replace(/"/g, '""')}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `jainam_migration_audit_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (onNotify) onNotify('Detailed CSV audit report downloaded.');
  };

  // Export audit report as JSON
  const handleExportJSON = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jainam_migration_audit_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    if (onNotify) onNotify('JSON audit log exported.');
  };

  if (!isOpen) return null;

  return (
    <div
      id="data-migration-report-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-6xl max-h-[92vh] flex flex-col bg-[#FAF8F5] rounded-2xl shadow-2xl border border-[#DFD8CC] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#DFD8CC] bg-[#FAF7F2] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-700 flex items-center justify-center border border-amber-500/20">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-bold text-stone-900">
                  Data Migration & Reconciliation Audit Log
                </h2>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                  JSON ➔ SQLite
                </span>
              </div>
              <p className="text-xs text-stone-600">
                Line-by-line verification report between primary JSON persistence and new relational SQLite tables.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              id="refresh-audit-btn"
              onClick={loadAudit}
              disabled={isLoading}
              className="p-2 text-stone-500 hover:text-stone-800 hover:bg-stone-200/60 rounded-lg transition-colors cursor-pointer border border-[#DFD8CC]"
              title="Refresh Audit Data"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              id="close-migration-report-btn"
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-lg transition-colors cursor-pointer border border-[#DFD8CC]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Audit Metrics Banner */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 p-4 bg-[#F5F2EB] border-b border-[#DFD8CC] text-xs">
          <div className="p-3 bg-white rounded-xl border border-[#DFD8CC] shadow-2xs">
            <span className="text-stone-500 font-medium block">Total Audited</span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold text-stone-900">
                {report?.totalAudited || bills.length}
              </span>
              <span className="text-xs text-stone-400">Invoices</span>
            </div>
          </div>

          <div className="p-3 bg-white rounded-xl border border-[#DFD8CC] shadow-2xs">
            <span className="text-emerald-700 font-medium block flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> 100% Verified
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold text-emerald-700">
                {report?.verifiedCount || 0}
              </span>
              <span className="text-xs text-emerald-700/70">
                {report?.totalAudited ? Math.round(((report.verifiedCount) / report.totalAudited) * 100) : 100}%
              </span>
            </div>
          </div>

          <div className="p-3 bg-white rounded-xl border border-[#DFD8CC] shadow-2xs">
            <span className="text-amber-700 font-medium block flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" /> Needs Review
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold text-amber-700">
                {report?.reconciliationRequiredCount || 0}
              </span>
              <span className="text-xs text-amber-700/70">Party / Math</span>
            </div>
          </div>

          <div className="p-3 bg-white rounded-xl border border-[#DFD8CC] shadow-2xs">
            <span className="text-rose-700 font-medium block flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5" /> Discrepancies
            </span>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-xl font-bold text-rose-700">
                {(report?.discrepancyCount || 0) + (report?.missingCount || 0)}
              </span>
              <span className="text-xs text-rose-700/70">Values / Missing</span>
            </div>
          </div>

          <div className="p-3 bg-white rounded-xl border border-[#DFD8CC] shadow-2xs col-span-2 md:col-span-1">
            <span className="text-stone-500 font-medium block">Financial Balance</span>
            <div className="mt-1 flex items-center gap-1.5">
              {report?.overallFinancialMatch ? (
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-rose-600" />
              )}
              <span className="font-semibold text-stone-800">
                {report?.overallFinancialMatch ? 'Zero-Loss Match' : 'Reconciliation Alert'}
              </span>
            </div>
          </div>
        </div>

        {/* Filter and Action Bar */}
        <div className="p-4 border-b border-[#DFD8CC] flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[240px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                id="audit-search-input"
                type="text"
                placeholder="Search bill #, party, discrepancy reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-[#DFD8CC] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/30 text-stone-800 shadow-2xs"
              />
            </div>

            <div className="flex items-center space-x-1 text-xs border border-[#DFD8CC] rounded-lg p-0.5 bg-[#EFECE6]">
              <button
                id="filter-all-btn"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                All ({report?.totalAudited || 0})
              </button>
              <button
                id="filter-review-btn"
                onClick={() => setStatusFilter('reconciliation_required')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  statusFilter === 'reconciliation_required'
                    ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 shadow-xs'
                    : 'text-amber-600 hover:text-amber-800 dark:text-amber-400'
                }`}
              >
                Needs Review ({report?.reconciliationRequiredCount || 0})
              </button>
              <button
                id="filter-discrepancy-btn"
                onClick={() => setStatusFilter('discrepancy')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  statusFilter === 'discrepancy'
                    ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-900 dark:text-rose-200 shadow-xs'
                    : 'text-rose-600 hover:text-rose-800 dark:text-rose-400'
                }`}
              >
                Discrepancies ({report?.discrepancyCount || 0})
              </button>
              <button
                id="filter-verified-btn"
                onClick={() => setStatusFilter('verified')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  statusFilter === 'verified'
                    ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 shadow-xs'
                    : 'text-emerald-600 hover:text-emerald-800 dark:text-emerald-400'
                }`}
              >
                Verified ({report?.verifiedCount || 0})
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <button
              id="export-csv-audit-btn"
              onClick={handleExportCSV}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export CSV</span>
            </button>
            <button
              id="export-json-audit-btn"
              onClick={handleExportJSON}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg border border-slate-300 dark:border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-blue-600" />
              <span>Export JSON</span>
            </button>
            <button
              id="reconcile-all-btn"
              onClick={handleReconcileAll}
              disabled={isReconciling}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 active:bg-amber-800 rounded-lg shadow-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isReconciling ? 'animate-spin' : ''}`} />
              <span>{isReconciling ? 'Reconciling...' : 'Auto-Reconcile All'}</span>
            </button>
          </div>
        </div>

        {/* Audit Log Table View */}
        <div className="flex-1 overflow-y-auto min-h-[300px]">
          {isLoading ? (
            <div className="py-20 text-center space-y-3">
              <RefreshCw className="w-8 h-8 mx-auto text-amber-500 animate-spin" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Auditing JSON files against SQLite relational tables...
              </p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No matching reconciliation issues found!
              </p>
              <p className="text-xs text-slate-500">
                All records matching the current filter have zero discrepancies between JSON and SQLite.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#FAF7F2] sticky top-0 z-10 border-b border-[#DFD8CC] text-stone-700 font-semibold uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-3">Bill / Date</th>
                  <th className="py-2.5 px-3">Customer & Supplier</th>
                  <th className="py-2.5 px-3">JSON vs SQLite Sale</th>
                  <th className="py-2.5 px-3">JSON vs SQLite Cost</th>
                  <th className="py-2.5 px-3">Items</th>
                  <th className="py-2.5 px-3">Reconciliation Audit Note</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {filteredRecords.map((rec) => {
                  const isResolved = resolvedMap[rec.billId];
                  const effectiveStatus = isResolved ? 'verified' : rec.status;
                  const isExpanded = expandedBillId === rec.billId;

                  return (
                    <React.Fragment key={rec.billId}>
                      <tr
                        className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                          effectiveStatus === 'discrepancy'
                            ? 'bg-rose-50/30 dark:bg-rose-950/10'
                            : effectiveStatus === 'reconciliation_required'
                            ? 'bg-amber-50/30 dark:bg-amber-950/10'
                            : ''
                        }`}
                      >
                        {/* Status */}
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          {effectiveStatus === 'verified' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Verified
                            </span>
                          )}
                          {effectiveStatus === 'reconciliation_required' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800 animate-pulse">
                              <AlertTriangle className="w-3 h-3 text-amber-600" /> Manual Review
                            </span>
                          )}
                          {effectiveStatus === 'discrepancy' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                              <XCircle className="w-3 h-3 text-rose-600" /> Discrepancy
                            </span>
                          )}
                          {effectiveStatus === 'missing' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                              <HelpCircle className="w-3 h-3 text-slate-500" /> Missing in DB
                            </span>
                          )}
                        </td>

                        {/* Bill Number & Date */}
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            #{rec.billNumber}
                          </div>
                          <div className="text-[11px] text-slate-400">{rec.date || 'N/A'}</div>
                        </td>

                        {/* Customer & Supplier */}
                        <td className="py-2.5 px-3 max-w-[200px] truncate">
                          <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {rec.customerName}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {rec.manufacturerName} • {rec.category}
                          </div>
                        </td>

                        {/* JSON vs SQLite Sale */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {formatCurrency(rec.jsonSale)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              Math.abs(rec.jsonSale - rec.sqliteSale) > 0.05
                                ? 'text-rose-600 font-semibold'
                                : 'text-slate-400'
                            }`}
                          >
                            SQL: {formatCurrency(rec.sqliteSale)}
                          </div>
                        </td>

                        {/* JSON vs SQLite Cost */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {formatCurrency(rec.jsonCost)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              Math.abs(rec.jsonCost - rec.sqliteCost) > 0.05
                                ? 'text-rose-600 font-semibold'
                                : 'text-slate-400'
                            }`}
                          >
                            SQL: {formatCurrency(rec.sqliteCost)}
                          </div>
                        </td>

                        {/* Items */}
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                              rec.jsonItemCount === rec.sqliteItemCount
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 font-bold'
                            }`}
                          >
                            {rec.jsonItemCount} / {rec.sqliteItemCount}
                          </span>
                        </td>

                        {/* Reconciliation Audit Note */}
                        <td className="py-2.5 px-3">
                          {rec.discrepancyReasons.length > 0 ? (
                            <div className="space-y-0.5">
                              {rec.discrepancyReasons.slice(0, 1).map((r, i) => (
                                <p key={i} className="text-amber-800 dark:text-amber-300 text-[11px] leading-tight">
                                  • {r}
                                </p>
                              ))}
                              {rec.discrepancyReasons.length > 1 && (
                                <span className="text-[10px] text-slate-400 font-medium">
                                  +{rec.discrepancyReasons.length - 1} more issues
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400 text-[11px] flex items-center gap-1">
                              <Check className="w-3 h-3" /> Exact 100% hash match
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end space-x-1.5">
                            {effectiveStatus !== 'verified' && (
                              <button
                                onClick={() => handleReconcileIndividual(rec.billId)}
                                disabled={isReconciling}
                                className="px-2 py-1 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 rounded text-[11px] font-medium transition-colors"
                                title="Auto-Sync and Reconcile this entry"
                              >
                                Re-Sync
                              </button>
                            )}

                            {effectiveStatus === 'reconciliation_required' && !isResolved && (
                              <button
                                onClick={() => handleMarkResolved(rec.billId)}
                                className="px-2 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded text-[11px] font-medium transition-colors"
                                title="Mark as reviewed and resolved"
                              >
                                Resolve
                              </button>
                            )}

                            {onSelectBill && (
                              <button
                                onClick={() => {
                                  const target = bills.find((b) => b.id === rec.billId);
                                  if (target) {
                                    onSelectBill(target);
                                    onClose();
                                  }
                                }}
                                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                title="Inspect Invoice Details"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              onClick={() => setExpandedBillId(isExpanded ? null : rec.billId)}
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                              title={isExpanded ? 'Collapse breakdown' : 'View full audit audit trail'}
                            >
                              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Breakdown Drawer */}
                      {isExpanded && (
                        <tr className="bg-[#FAF7F2] border-b border-[#DFD8CC]">
                          <td colSpan={8} className="p-4 space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-[#DFD8CC] text-xs">
                              <div>
                                <span className="text-stone-400 font-medium">Customer Ledger Math</span>
                                <p className="font-semibold text-stone-800 mt-0.5">
                                  Balance Due: {formatCurrency(rec.customerBalanceDue)}
                                </p>
                                <p className="text-stone-500 text-[11px]">
                                  Net Calculated Margin: {formatCurrency(rec.jsonNetProfit)}
                                </p>
                              </div>

                              <div>
                                <span className="text-stone-400 font-medium">Audit Reasons Flagged</span>
                                {rec.discrepancyReasons.length > 0 ? (
                                  <ul className="list-disc list-inside text-amber-800 text-[11px] mt-0.5 space-y-0.5">
                                    {rec.discrepancyReasons.map((reason, idx) => (
                                      <li key={idx}>{reason}</li>
                                    ))}
                                  </ul>
                                ) : (
                                  <p className="text-emerald-700 text-[11px] mt-0.5 font-medium">
                                    All tables and financial tallies are in 100% agreement.
                                  </p>
                                )}
                              </div>

                              <div>
                                <span className="text-stone-400 font-medium">Manual Reconciliation Guide</span>
                                <p className="text-stone-700 text-[11px] mt-0.5 font-medium">
                                  {rec.reconciliationAction ||
                                    'No manual reconciliation needed. Record is synchronized in SQLite.'}
                                </p>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#DFD8CC] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <div>
            Showing <strong className="text-stone-800">{filteredRecords.length}</strong> of{' '}
            <strong className="text-stone-800">{report?.totalAudited || bills.length}</strong> audited records
          </div>

          <div className="flex items-center space-x-2">
            <button
              id="done-migration-report-btn"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-bold text-stone-800 bg-white hover:bg-stone-100 border border-[#DFD8CC] rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              Close Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
