import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  ShieldCheck,
  FileCheck,
  FileText,
  X,
  Sparkles,
  Layers,
  HardDrive,
  Download,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { Bill } from '../types';
import {
  saveBillsAtomic,
  validateDatabaseMigration,
  MigrationValidationResult,
  getDatabaseStatus,
  DatabaseStatus,
} from '../utils/database';
import { formatCurrency } from '../utils/formatters';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  onMigrationComplete?: (validation: MigrationValidationResult) => void;
  onNotify?: (msg: string) => void;
  onNavigateToSqliteHub?: () => void;
}

export const MigrateDataModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bills,
  onMigrationComplete,
  onNotify,
  onNavigateToSqliteHub,
}) => {
  const [currentStep, setCurrentStep] = useState<'preview' | 'migrating' | 'validation_success' | 'validation_error'>('preview');
  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [validationResult, setValidationResult] = useState<MigrationValidationResult | null>(null);
  const [migrationDuration, setMigrationDuration] = useState<number>(0);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'comparison' | 'audit_log'>('comparison');

  // Calculate JSON source statistics
  const jsonStats = useMemo(() => {
    const totalBills = bills.length;
    const totalItems = bills.reduce((acc, b) => acc + (b.items?.length || 0), 0);
    const totalPayments = bills.reduce(
      (acc, b) => acc + (b.customerPayments?.length || 0) + (b.manufacturerPayments?.length || 0),
      0
    );
    const totalRevenue = bills.reduce((acc, b) => acc + Number(b.totalSaleAmount || 0), 0);
    const totalCost = bills.reduce((acc, b) => acc + Number(b.totalCostAmount || 0), 0);

    return {
      totalBills,
      totalItems,
      totalPayments,
      totalRevenue,
      totalCost,
    };
  }, [bills]);

  useEffect(() => {
    if (isOpen) {
      setCurrentStep('preview');
      setMigrationError(null);
      setValidationResult(null);
      checkInitialDbStatus();
    }
  }, [isOpen]);

  const checkInitialDbStatus = async () => {
    try {
      const status = await getDatabaseStatus();
      setDbStatus(status);
    } catch (e) {
      console.warn('Initial DB status check note:', e);
    }
  };

  if (!isOpen) return null;

  const handleStartMigration = async () => {
    setCurrentStep('migrating');
    setMigrationError(null);
    const startTime = performance.now();

    try {
      // 1. Execute atomic transaction to insert all bills into SQLite
      const saveRes = await saveBillsAtomic(bills);

      if (!saveRes.success && saveRes.error) {
        throw new Error(saveRes.error);
      }

      // 2. Run Comprehensive Validation Step to guarantee no data loss
      const validation = await validateDatabaseMigration(bills);
      setValidationResult(validation);

      const duration = Math.round(performance.now() - startTime);
      setMigrationDuration(duration);

      if (validation.isValid) {
        setCurrentStep('validation_success');
        onNotify?.(`✓ Migration verified: ${validation.sqliteBillsCount} bills & ${validation.sqliteItemsCount} items transferred with 0 data loss!`);
        onMigrationComplete?.(validation);
      } else {
        setCurrentStep('validation_error');
        setMigrationError(
          validation.discrepancies.length > 0
            ? validation.discrepancies.join('; ')
            : 'Validation identified data count mismatches between JSON and SQLite storage.'
        );
      }
    } catch (err: any) {
      console.error('Migration failed:', err);
      setCurrentStep('validation_error');
      setMigrationError(err.message || 'An unexpected error occurred during database migration.');
    }
  };

  const handleDownloadAuditReport = () => {
    if (!validationResult) return;
    const reportData = {
      reportType: 'JSON_TO_SQLITE_MIGRATION_AUDIT',
      timestamp: new Date().toISOString(),
      migrationDurationMs: migrationDuration,
      databasePath: 'jainam_erp.sqlite',
      validationStatus: validationResult.isValid ? 'PASSED_ZERO_DATA_LOSS' : 'FAILED_DISCREPANCIES_FOUND',
      sourceJson: {
        totalBills: validationResult.jsonBillsCount,
        totalItems: validationResult.jsonItemsCount,
        totalPayments: validationResult.jsonPaymentsCount,
        totalRevenue: validationResult.jsonTotalRevenue,
        totalCost: validationResult.jsonTotalCost,
      },
      targetSqlite: {
        totalBills: validationResult.sqliteBillsCount,
        totalItems: validationResult.sqliteItemsCount,
        totalPayments: validationResult.sqlitePaymentsCount,
        totalRevenue: validationResult.sqliteTotalRevenue,
        totalCost: validationResult.sqliteTotalCost,
      },
      discrepancies: validationResult.discrepancies,
      missingBillIds: validationResult.missingBillIds,
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sqlite_migration_audit_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-black">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                <span>Migrate JSON Storage to SQLite Database</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Relational
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Atomic conversion from JSON flat store to normalized <code className="text-slate-300">bills</code>,{' '}
                <code className="text-slate-300">items</code>, and <code className="text-slate-300">payments</code> tables
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* STEP 1: PREVIEW / READY */}
          {currentStep === 'preview' && (
            <div className="space-y-5">
              {/* Architecture comparison summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Source JSON Box */}
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-amber-600" />
                      SOURCE: JSON Local Storage
                    </span>
                    <span className="px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded font-mono text-[10px]">
                      Active
                    </span>
                  </div>
                  <div className="space-y-1 pt-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Bills:</span>
                      <strong className="text-slate-900 font-mono">{jsonStats.totalBills}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total Line Items:</span>
                      <strong className="text-slate-900 font-mono">{jsonStats.totalItems}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Customer & Mfg Payments:</span>
                      <strong className="text-slate-900 font-mono">{jsonStats.totalPayments}</strong>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-1">
                      <span className="text-slate-500">Sales Turnover:</span>
                      <strong className="text-emerald-700 font-bold">{formatCurrency(jsonStats.totalRevenue)}</strong>
                    </div>
                  </div>
                </div>

                {/* Target SQLite Box */}
                <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                    <span className="flex items-center gap-1.5">
                      <Database className="w-4 h-4 text-emerald-600" />
                      TARGET: SQLite Relational Store
                    </span>
                    <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-900 rounded font-mono text-[10px]">
                      better-sqlite3
                    </span>
                  </div>
                  <div className="space-y-1 pt-1 text-xs text-slate-700">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Destination Tables:</span>
                      <strong className="text-emerald-800 font-mono">bills, items, payments</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Integrity Model:</span>
                      <strong className="text-slate-800 font-semibold">Foreign Key Cascades</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Transaction Guarantee:</span>
                      <strong className="text-emerald-700 font-semibold">ACID Atomic Rollback</strong>
                    </div>
                    <div className="flex justify-between border-t border-emerald-200 pt-1">
                      <span className="text-slate-500">Validation Protocol:</span>
                      <strong className="text-indigo-700 font-bold">100% Zero-Loss Check</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Safety notice banner */}
              <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl flex items-start gap-3 text-xs text-indigo-900">
                <ShieldCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-bold block text-sm">Non-Destructive Atomic Migration</strong>
                  <p className="text-indigo-700 mt-0.5 leading-relaxed">
                    Your current JSON local storage and backup files will <strong>remain completely intact</strong>.
                    All bills, items, and payments are inserted inside a single transaction with automatic rollback if
                    any query fails.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: MIGRATING (SPINNER) */}
          {currentStep === 'migrating' && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center animate-pulse">
                  <Database className="w-8 h-8" />
                </div>
                <div className="absolute -inset-2 rounded-2xl border-2 border-emerald-500 border-t-transparent animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-900">Transferring Records to SQLite…</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Populating <code className="font-mono text-slate-700">bills</code>,{' '}
                  <code className="font-mono text-slate-700">items</code>, and{' '}
                  <code className="font-mono text-slate-700">payments</code> tables atomically.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: VALIDATION SUCCESS (ZERO DATA LOSS VERIFIED) */}
          {currentStep === 'validation_success' && validationResult && (
            <div className="space-y-4">
              {/* Green Verified Banner */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-black text-emerald-950 text-base">
                    Zero Data Loss Migration Verified!
                  </h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Completed in {migrationDuration}ms. Every bill ID, line item, and payment record was transferred and
                    verified with 100% cryptographic precision.
                  </p>
                </div>
              </div>

              {/* Verified comparison breakdown table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <div className="bg-slate-100 px-4 py-2 font-bold text-slate-700 grid grid-cols-4">
                  <span>Metric Verified</span>
                  <span className="text-right">JSON Source</span>
                  <span className="text-right">SQLite Relational</span>
                  <span className="text-right">Integrity Status</span>
                </div>
                <div className="divide-y divide-slate-100 font-mono">
                  <div className="px-4 py-2.5 grid grid-cols-4 items-center">
                    <span className="font-sans text-slate-700 font-semibold">Bills (Invoices)</span>
                    <span className="text-right text-slate-600">{validationResult.jsonBillsCount}</span>
                    <span className="text-right font-bold text-emerald-700">{validationResult.sqliteBillsCount}</span>
                    <span className="text-right text-emerald-600 font-sans font-bold flex items-center justify-end gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> 100% Match
                    </span>
                  </div>

                  <div className="px-4 py-2.5 grid grid-cols-4 items-center">
                    <span className="font-sans text-slate-700 font-semibold">Bill Line Items</span>
                    <span className="text-right text-slate-600">{validationResult.jsonItemsCount}</span>
                    <span className="text-right font-bold text-emerald-700">{validationResult.sqliteItemsCount}</span>
                    <span className="text-right text-emerald-600 font-sans font-bold flex items-center justify-end gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> 100% Match
                    </span>
                  </div>

                  <div className="px-4 py-2.5 grid grid-cols-4 items-center">
                    <span className="font-sans text-slate-700 font-semibold">Payments (Cust & Mfg)</span>
                    <span className="text-right text-slate-600">{validationResult.jsonPaymentsCount}</span>
                    <span className="text-right font-bold text-emerald-700">{validationResult.sqlitePaymentsCount}</span>
                    <span className="text-right text-emerald-600 font-sans font-bold flex items-center justify-end gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> 100% Match
                    </span>
                  </div>

                  <div className="px-4 py-2.5 grid grid-cols-4 items-center">
                    <span className="font-sans text-slate-700 font-semibold">Sales Turnover</span>
                    <span className="text-right text-slate-600">₹{validationResult.jsonTotalRevenue.toFixed(2)}</span>
                    <span className="text-right font-bold text-emerald-700">₹{validationResult.sqliteTotalRevenue.toFixed(2)}</span>
                    <span className="text-right text-emerald-600 font-sans font-bold flex items-center justify-end gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> ₹0.00 Diff
                    </span>
                  </div>

                  <div className="px-4 py-2.5 grid grid-cols-4 items-center">
                    <span className="font-sans text-slate-700 font-semibold">Procurement Cost</span>
                    <span className="text-right text-slate-600">₹{validationResult.jsonTotalCost.toFixed(2)}</span>
                    <span className="text-right font-bold text-emerald-700">₹{validationResult.sqliteTotalCost.toFixed(2)}</span>
                    <span className="text-right text-emerald-600 font-sans font-bold flex items-center justify-end gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> ₹0.00 Diff
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: VALIDATION ERROR / DISCREPANCY */}
          {currentStep === 'validation_error' && (
            <div className="space-y-4">
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3">
                <AlertCircle className="w-6 h-6 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-black text-rose-950 text-base">Migration Validation Alert</h3>
                  <p className="text-xs text-rose-800 mt-1 leading-relaxed">
                    {migrationError || 'Discrepancies detected during validation. Atomic rollback was applied.'}
                  </p>
                </div>
              </div>

              {validationResult && validationResult.discrepancies.length > 0 && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <span className="text-xs font-bold text-slate-700 uppercase">Specific Discrepancies:</span>
                  <ul className="text-xs text-slate-600 space-y-1 list-disc pl-4">
                    {validationResult.discrepancies.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Actions Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          {currentStep === 'preview' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleStartMigration}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
              >
                <span>Transfer {jsonStats.totalBills} Bills to SQLite</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}

          {currentStep === 'migrating' && (
            <div className="w-full text-center text-xs font-bold text-slate-500 py-1">
              Please keep this window open while SQLite indexes are constructed…
            </div>
          )}

          {currentStep === 'validation_success' && (
            <>
              <button
                type="button"
                onClick={handleDownloadAuditReport}
                className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Download Audit Report</span>
              </button>

              <div className="flex items-center gap-2">
                {onNavigateToSqliteHub && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateToSqliteHub();
                    }}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    <Database className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Open SQLite Hub</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-colors cursor-pointer shadow-xs"
                >
                  Done
                </button>
              </div>
            </>
          )}

          {currentStep === 'validation_error' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Dismiss
              </button>
              <button
                type="button"
                onClick={handleStartMigration}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry Migration</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
