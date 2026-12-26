import React, { useState, useMemo, useRef } from 'react';
import { Bill, Party, OrderStatus, InventoryItem, RecurringBill, Expense } from '../types';
import { formatCurrency, formatDate, getDaysOverdue, isOverdue, isNonGstVaultBill } from '../utils/formatters';
import { computeProfitAndMargin } from '../utils/billingMath';
import {
  Plus,
  Upload,
  FileBarChart2,
  ArrowUpRight,
  Search,
  Lock,
  Unlock,
  AlertTriangle,
  Building2,
  Scale,
  CheckSquare,
  MessageSquare,
  Repeat,
  Package,
  ChevronRight,
  FileText,
  ReceiptIndianRupee,
  Wallet,
} from 'lucide-react';

interface Props {
  bills: Bill[];
  parties: Party[];
  inventory?: InventoryItem[];
  expenses?: Expense[];
  isLoading?: boolean;
  onUpdateInventoryThreshold?: (itemId: string, newThreshold: number) => void;
  onSelectBill: (bill: Bill) => void;
  onNavigateTab: (tab: any) => void;
  onNewBill: () => void;
  onOpenUploadHelp: () => void;
  onUpdateOrderStatus?: (billId: string, status: OrderStatus) => void;
  onOpenCalculator?: () => void;
  onOpenAIAssistant?: () => void;
  onOpenGSTChecker?: () => void;
  onOpenPaymentQR?: () => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onGenerateBillsFromTemplates?: (templates: RecurringBill[]) => void;
  onOpenBackupSettings?: () => void;
  onOpenMigrateModal?: () => void;
  recurringBills?: RecurringBill[];
  pendingFollowupsCount?: number;
  onAddParty?: (party: Party) => void;
  onOpenSmartImporter?: (files?: File[], docType?: 'sales_bill' | 'purchase_bill') => void;
  onOpenReportsCenter?: () => void;
  isNonGstUnlocked?: boolean;
  onOpenNonGstVault?: () => void;
}

type SeriesFilter = 'all' | 'gst' | 'non_gst';

export const Dashboard: React.FC<Props> = ({
  bills,
  parties,
  inventory = [],
  expenses = [],
  onSelectBill,
  onNavigateTab,
  onNewBill,
  onOpenCalculator,
  onOpenGSTChecker,
  onOpenBulkWhatsApp,
  onGenerateBillsFromTemplates,
  recurringBills = [],
  pendingFollowupsCount = 0,
  onOpenSmartImporter,
  onOpenReportsCenter,
  isNonGstUnlocked = false,
  onOpenNonGstVault,
}) => {
  const [seriesFilter, setSeriesFilter] = useState<SeriesFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isVaultBill = isNonGstVaultBill;

  const filteredBills = useMemo(() => {
    return bills.filter((b) => {
      if (seriesFilter === 'gst' && isVaultBill(b)) return false;
      if (seriesFilter === 'non_gst' && !isVaultBill(b)) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (b.billNumber || '').toLowerCase().includes(q) ||
        (b.customerName || '').toLowerCase().includes(q) ||
        (b.manufacturerName || '').toLowerCase().includes(q) ||
        (b.items || []).some((it) => (it.description || '').toLowerCase().includes(q))
      );
    });
  }, [bills, seriesFilter, searchQuery]);

  const metrics = useMemo(() => {
    let totalSales = 0;
    let totalCost = 0;
    let taxableSales = 0;
    let taxableCost = 0;
    let totalReceivables = 0;
    let totalPayables = 0;
    let overdueCount = 0;
    let overdueAmount = 0;
    let gstBillsCount = 0;
    let vaultBillsCount = 0;

    for (const b of filteredBills) {
      if (isVaultBill(b)) {
        vaultBillsCount += 1;
      } else {
        gstBillsCount += 1;
      }
      // Historical backfill bills do not affect live financial KPIs or party dues
      if (b.isHistorical) continue;

      const profitStats = computeProfitAndMargin(b);
      totalSales += Number(b.totalSaleAmount || 0);
      totalCost += Number(b.totalCostAmount || 0);
      taxableSales += profitStats.taxableSale;
      taxableCost += profitStats.taxableCost;
      const recv = Number(b.customerBalanceDue || 0);
      const pay = Number(b.manufacturerBalanceDue || 0);
      totalReceivables += recv;
      totalPayables += pay;

      if (recv > 0 && isOverdue(b.dueDate, recv)) {
        overdueCount += 1;
        overdueAmount += recv;
      }
    }

    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    // Strict SSOT: Gross Margin = Pre-GST Taxable Sale - Pre-GST Taxable Cost (never distorted by GST/ITC)
    const grossMargin = taxableSales - taxableCost;
    const netProfit = grossMargin - totalExpenses;
    const marginPercent = taxableSales > 0 ? (grossMargin / taxableSales) * 100 : 0;

    return {
      totalSales,
      totalCost,
      totalReceivables,
      totalPayables,
      overdueCount,
      overdueAmount,
      totalExpenses,
      grossMargin,
      netProfit,
      marginPercent,
      gstBillsCount,
      vaultBillsCount,
    };
  }, [filteredBills, expenses]);

  const overdueBills = useMemo(() => {
    return filteredBills
      .filter((b) => !b.isHistorical && (b.customerBalanceDue || 0) > 0 && isOverdue(b.dueDate, b.customerBalanceDue))
      .sort((a, b) => getDaysOverdue(b.dueDate) - getDaysOverdue(a.dueDate))
      .slice(0, 5);
  }, [filteredBills]);

  const lowStockItems = useMemo(() => {
    return inventory
      .filter(
        (item) =>
          item.minAlertThreshold !== undefined &&
          item.minAlertThreshold !== null &&
          Number(item.minAlertThreshold) > 0 &&
          item.currentStockBuyUnit <= item.minAlertThreshold
      )
      .slice(0, 4);
  }, [inventory]);

  const dueRecurringTemplates = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return recurringBills.filter((rb) => rb.status === 'active' && rb.nextDueDate <= today);
  }, [recurringBills]);

  const recentBills = useMemo(() => {
    return [...filteredBills]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 12);
  }, [filteredBills]);

  const handleFilesSelected = (filesList: FileList | null) => {
    if (!filesList || filesList.length === 0) return;
    const files = Array.from(filesList);
    if (onOpenSmartImporter) {
      onOpenSmartImporter(files, 'sales_bill');
    } else {
      window.dispatchEvent(new CustomEvent('open_bill_extractor', { detail: { docType: 'sales_bill' } }));
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFiles(false);
    handleFilesSelected(e.dataTransfer.files);
  };

  const formatPaymentStatus = (status?: string, balanceDue?: number, totalSale?: number) => {
    if (status === 'fully_paid' || status === 'paid' || ((totalSale || 0) > 0 && (balanceDue ?? 0) <= 0)) {
      return { label: 'Paid', cls: 'text-emerald-700' };
    }
    if (status === 'partially_paid' || status === 'partial') {
      return { label: 'Partial', cls: 'text-amber-700' };
    }
    return { label: 'Unpaid', cls: 'text-rose-700' };
  };

  const customerCount = useMemo(
    () => parties.filter((p) => p.type === 'customer' || p.type === 'both').length,
    [parties]
  );
  const supplierCount = useMemo(
    () => parties.filter((p) => p.type === 'manufacturer' || p.type === 'both').length,
    [parties]
  );

  return (
    <div className="space-y-4 pb-12">
      {/* Compact Summary & Quick Actions Bar (title lives in top Navbar) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-3.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700">{bills.length} invoices recorded</span>
          <span aria-hidden="true">·</span>
          <span>{customerCount} customers</span>
          <span aria-hidden="true">·</span>
          <span>{supplierCount} suppliers</span>
          <span aria-hidden="true">·</span>
          <span>{isNonGstUnlocked ? 'Series 1 GST + Series 2 Vault active' : 'Series 1 GST Ledger active'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenNonGstVault && (
            <button
              type="button"
              onClick={onOpenNonGstVault}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isNonGstUnlocked ? (
                <Unlock className="w-3.5 h-3.5 text-[#C87D4B]" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{isNonGstUnlocked ? 'Vault Unlocked' : 'Unlock Vault'}</span>
            </button>
          )}

          {onOpenReportsCenter && (
            <button
              type="button"
              onClick={onOpenReportsCenter}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileBarChart2 className="w-3.5 h-3.5 text-slate-600" />
              <span>Reports Center</span>
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              onOpenSmartImporter
                ? onOpenSmartImporter(undefined, 'sales_bill')
                : window.dispatchEvent(new CustomEvent('open_bill_extractor', { detail: { docType: 'sales_bill' } }))
            }
            className="inline-flex items-center gap-2 rounded-lg border border-[#C87D4B]/40 bg-[#C87D4B]/10 px-3.5 py-2 text-xs font-medium text-[#9A582D] hover:bg-[#C87D4B]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Smart Invoice Scan</span>
          </button>

          <button
            type="button"
            onClick={onNewBill}
            className="inline-flex items-center gap-2 rounded-lg bg-[#243333] px-4 py-2 text-xs font-medium text-white hover:bg-[#1A2626] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Invoice</span>
          </button>
        </div>
      </div>

      {/* Series Segmented Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
          <button
            type="button"
            onClick={() => setSeriesFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              seriesFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {isNonGstUnlocked ? 'Master View (All)' : 'Active Ledger'}
          </button>
          <button
            type="button"
            onClick={() => setSeriesFilter('gst')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              seriesFilter === 'gst'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Series 1 GST ({metrics.gstBillsCount})
          </button>
          {isNonGstUnlocked && (
            <button
              type="button"
              onClick={() => setSeriesFilter('non_gst')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                seriesFilter === 'non_gst'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Series 2 Vault ({metrics.vaultBillsCount})
            </button>
          )}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter invoice #, party, or item..."
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#243333] focus:outline-none"
          />
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Billed Sales</span>
            <ReceiptIndianRupee className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
            {formatCurrency(metrics.totalSales)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            <span>{filteredBills.length} bills</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('bills')}
              className="text-slate-700 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
            >
              View register
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Customer Receivables</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
            {formatCurrency(metrics.totalReceivables)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {metrics.overdueCount > 0 ? (
              <span className="text-rose-700 font-medium tabular-nums">
                {metrics.overdueCount} overdue ({formatCurrency(metrics.overdueAmount)})
              </span>
            ) : (
              <span className="text-emerald-700">No overdue receivables</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Factory Payables</span>
            <Building2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums">
            {formatCurrency(metrics.totalPayables)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            <span className="font-mono tabular-nums">Cost: {formatCurrency(metrics.totalCost)}</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigateTab('manufacturer-ledgers')}
              className="text-slate-700 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
            >
              Payables
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Gross Margin</span>
            <ArrowUpRight className="w-4 h-4 text-slate-400" />
          </div>
          <div
            className={`mt-2.5 text-2xl font-semibold tracking-tight font-mono tabular-nums ${
              metrics.grossMargin >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatCurrency(metrics.grossMargin)}
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 font-mono tabular-nums">
            <span>{metrics.marginPercent.toFixed(1)}% margin</span>
            <span aria-hidden="true">·</span>
            <span>Exp {formatCurrency(metrics.totalExpenses)}</span>
          </div>
        </div>
      </div>

      {/* Smart Invoice Drag-and-Drop Bar */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFiles(true);
        }}
        onDragLeave={() => setIsDraggingFiles(false)}
        onDrop={handleDrop}
        className={`rounded-xl border border-dashed transition-colors p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 ${
          isDraggingFiles
            ? 'border-[#C87D4B] bg-[#C87D4B]/5'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-[#243333] flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Drop Sales or Purchase Invoices for Instant Verification
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Supports single or 100+ bulk PDF, JPG, PNG, CSV, and Excel files with automatic GST vs. Non-GST sorting and duplicate detection.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg bg-[#243333] text-white text-xs font-medium hover:bg-[#1A2626] transition-colors whitespace-nowrap cursor-pointer"
          >
            Select Files
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('bank-importer')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            Bank Statement Sync
          </button>
        </div>
      </div>

      {/* Main 2-Column Operational Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns: Recent Invoices & Orders Table */}
        <div className="xl:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Recent Invoices & Dual-Costing</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any invoice to inspect line items, payments, or print tax formats
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('bills')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap cursor-pointer"
            >
              <span>All invoices</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentBills.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <FileText className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="mt-3 text-sm font-medium text-slate-900">No invoices recorded yet</p>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                Create your first dual-costing invoice manually or upload existing PDF/Excel bills with Smart Invoice Scan.
              </p>
              <div className="mt-5 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onNewBill}
                  className="px-4 py-2 rounded-lg bg-[#243333] text-white text-xs font-medium hover:bg-[#1A2626] transition-colors cursor-pointer"
                >
                  Create First Invoice
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenSmartImporter
                      ? onOpenSmartImporter(undefined, 'sales_bill')
                      : window.dispatchEvent(new CustomEvent('open_bill_extractor', { detail: { docType: 'sales_bill' } }))
                  }
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Import Existing Bills
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 pl-5 pr-3">Invoice</th>
                    <th className="py-2.5 px-3">Customer / Supplier</th>
                    <th className="py-2.5 px-3 text-right">Sale</th>
                    <th className="py-2.5 px-3 text-right">Margin</th>
                    <th className="py-2.5 px-3 text-right">Balance</th>
                    <th className="py-2.5 pl-3 pr-5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentBills.map((bill) => {
                    const paymentMeta = formatPaymentStatus(
                      bill.customerPaymentStatus,
                      bill.customerBalanceDue,
                      bill.totalSaleAmount
                    );
                    const overdueDays =
                      !bill.isHistorical && (bill.customerBalanceDue || 0) > 0 && isOverdue(bill.dueDate, bill.customerBalanceDue)
                        ? getDaysOverdue(bill.dueDate)
                        : 0;
                    const vaultFlag = isVaultBill(bill);
                    const margin = computeProfitAndMargin(bill).netProfit;

                    return (
                      <tr
                        key={bill.id}
                        onClick={() => onSelectBill(bill)}
                        className="hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                          <div className="font-mono font-medium text-slate-900">
                            {bill.billNumber || 'Draft'}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {formatDate(bill.date)}
                            {vaultFlag ? ' · Vault' : ' · GST'}
                            {bill.isHistorical ? ' · Historical' : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 max-w-[220px]">
                          <div className="font-medium text-slate-900 truncate">
                            {bill.customerName || '—'}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {bill.manufacturerName || 'Direct stock'}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatCurrency(bill.totalSaleAmount || 0)}
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                            margin >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatCurrency(margin)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatCurrency(bill.isHistorical ? 0 : (bill.customerBalanceDue || 0))}
                        </td>
                        <td className="py-3 pl-3 pr-5 text-right whitespace-nowrap">
                          {bill.isHistorical ? (
                            <span className="font-medium text-slate-500">Historical</span>
                          ) : (
                            <span className={`font-medium ${overdueDays > 0 ? 'text-rose-700' : paymentMeta.cls}`}>
                              {overdueDays > 0 ? `${overdueDays}d overdue` : paymentMeta.label}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Actionable Alerts & Quick Modules */}
        <div className="space-y-5">
          {/* Overdue Collections */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <h2 className="text-sm font-semibold text-slate-900">Overdue Receivables</h2>
              </div>
              {overdueBills.length > 0 && onOpenBulkWhatsApp && (
                <button
                  type="button"
                  onClick={() => onOpenBulkWhatsApp(overdueBills.map((b) => b.id))}
                  className="text-xs font-medium text-[#9A582D] hover:text-[#7A4420] cursor-pointer"
                >
                  Send reminders
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {overdueBills.length === 0 ? (
                <div className="px-5 py-6 text-xs text-slate-500">
                  All customer invoices are currently within payment terms.
                </div>
              ) : (
                overdueBills.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBill(b)}
                    className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="text-xs font-medium text-slate-900 truncate">{b.customerName}</div>
                      <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {b.billNumber} · {getDaysOverdue(b.dueDate)}d overdue
                      </div>
                    </div>
                    <div className="text-xs font-semibold font-mono tabular-nums text-rose-700 shrink-0">
                      {formatCurrency(b.customerBalanceDue || 0)}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Operational Triggers: Recurring & Low Stock */}
          {(dueRecurringTemplates.length > 0 || lowStockItems.length > 0 || pendingFollowupsCount > 0) && (
            <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              {dueRecurringTemplates.length > 0 && (
                <div className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-slate-900">
                      {dueRecurringTemplates.length} recurring contract(s) due
                    </div>
                    <div className="text-[11px] text-slate-500">Ready for one-click bill generation</div>
                  </div>
                  {onGenerateBillsFromTemplates && (
                    <button
                      type="button"
                      onClick={() => onGenerateBillsFromTemplates(dueRecurringTemplates)}
                      className="px-3 py-1.5 rounded-lg bg-[#243333] text-white text-xs font-medium hover:bg-[#1A2626] whitespace-nowrap cursor-pointer"
                    >
                      Generate
                    </button>
                  )}
                </div>
              )}

              {lowStockItems.length > 0 && (
                <div className="px-5 py-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-900">
                      Low Stock Alert ({lowStockItems.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('inventory')}
                      className="text-xs text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                    >
                      Inventory
                    </button>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {lowStockItems.map((item) => (
                      <div key={item.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-600 truncate pr-2">{item.name}</span>
                        <span className="font-mono tabular-nums text-amber-700 shrink-0">
                          {item.currentStockBuyUnit} {item.buyUnit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {pendingFollowupsCount > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('followups')}
                  className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-slate-900">
                      {pendingFollowupsCount} pending order follow-up(s)
                    </div>
                    <div className="text-[11px] text-slate-500">Review scheduled calls and dispatch checks</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </button>
              )}
            </div>
          )}

          {/* Quick Workflows */}
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">Quick Workflows</h2>
            </div>
            <div className="divide-y divide-slate-100">
              <button
                type="button"
                onClick={() => onNavigateTab('client-ledgers')}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                  <ReceiptIndianRupee className="w-4 h-4 text-slate-400" />
                  Customer Ledgers & Receipts
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('bank-importer')}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                  <Building2 className="w-4 h-4 text-slate-400" />
                  Bank Statement Auto-Reconciliation
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {onOpenReportsCenter && (
                <button
                  type="button"
                  onClick={onOpenReportsCenter}
                  className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                    <FileBarChart2 className="w-4 h-4 text-slate-400" />
                    Generate PDF / Excel Reports
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}

              {onOpenCalculator && (
                <button
                  type="button"
                  onClick={onOpenCalculator}
                  className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                    <Scale className="w-4 h-4 text-slate-400" />
                    Cost & Margin Calculator
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}

              {onOpenGSTChecker && (
                <button
                  type="button"
                  onClick={onOpenGSTChecker}
                  className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                    <CheckSquare className="w-4 h-4 text-slate-400" />
                    GSTIN Verification Lookup
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onNavigateTab('inventory')}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                  <Package className="w-4 h-4 text-slate-400" />
                  Inventory & Stock Ledger
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('recurring')}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                  <Repeat className="w-4 h-4 text-slate-400" />
                  Recurring Supply Contracts
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {onOpenBulkWhatsApp && (
                <button
                  type="button"
                  onClick={() => onOpenBulkWhatsApp()}
                  className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
                    <MessageSquare className="w-4 h-4 text-slate-400" />
                    WhatsApp Payment Reminders
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
