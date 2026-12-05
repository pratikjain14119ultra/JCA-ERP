import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
} from 'recharts';
import { Bill, Party, OrderStatus, InventoryItem, RecurringBill, Expense } from '../types';
import { formatCurrency, formatDate, getDaysOverdue, isOverdue } from '../utils/formatters';
import {
  Clock,
  AlertTriangle,
  Wallet,
  Factory,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  TrendingUp,
  FileSpreadsheet,
  CheckCircle2,
  QrCode,
  Building2,
  Plus,
  FolderOpen,
  FileCode,
  Copy,
  Check,
  MessageSquare,
  Tag,
  Search,
  Printer,
  Sparkles,
  Layers,
  Send,
  PackageCheck,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Bell,
  MapPin,
  Calendar,
  CreditCard,
  Database,
  ReceiptIndianRupee,
  Repeat,
  PieChart as PieChartIcon,
  Filter,
  X,
  Crown,
  Zap,
  Download,
  LayoutGrid,
  Users,
  Package,
  ShieldCheck,
} from 'lucide-react';

import { LdMarketCostChart } from './LdMarketCostChart';
import { KeyMetricsSection } from './KeyMetricsSection';
import { QuickActionsPanel } from './QuickActionsPanel';
import { QuickStickyNotes } from './QuickStickyNotes';
import { DailyToDoWidget } from './DailyToDoWidget';
import { DailySalesTrendChart } from './DailySalesTrendChart';
import { NetProfitTrendChart } from './NetProfitTrendChart';
import { ProfitMarginTrendChart } from './ProfitMarginTrendChart';
import { FyRevenueVsCostBarChart } from './FyRevenueVsCostBarChart';
import { MonthlyRevenueTrendChart } from './MonthlyRevenueTrendChart';
import { MonthlySalesAnalysisChart } from './MonthlySalesAnalysisChart';
import { MonthlyProfitTrendLineChart } from './MonthlyProfitTrendLineChart';
import { MonthlyRevenueProfitTrendChart } from './MonthlyRevenueProfitTrendChart';
import { SalesTrendProjectionWidget } from './SalesTrendProjectionWidget';
import { FinancialInsightsChart } from './FinancialInsightsChart';
import { WeeklyProductionLoadChart } from './WeeklyProductionLoadChart';
import { PaymentCalendarView } from './PaymentCalendarView';
import { TaskOverviewCard } from './TaskOverviewCard';
import { CashFlowSnapshotWidget } from './CashFlowSnapshotWidget';
import { DailyPettyCashWidget } from './DailyPettyCashWidget';
import { RecentActivityWidget } from './RecentActivityWidget';
import { FyProfitSummaryPanel } from './FyProfitSummaryPanel';
import { CostingDashboardWidget } from './CostingDashboardWidget';
import { SmartSuggestionsWidget } from './SmartSuggestionsWidget';
import { ProTipsWidget } from './ProTipsWidget';
import { LowStockAlertWidget } from './LowStockAlertWidget';
import { UpcomingDueDatesIndicator } from './UpcomingDueDatesIndicator';
import { OrderTimelineWidget } from './OrderTimelineWidget';
import { DashboardFloatingQuickActions } from './DashboardFloatingQuickActions';
import { QuickAddPartyModal } from './QuickAddPartyModal';
import { OutstandingBillsAgingCard } from './OutstandingBillsAgingCard';
import { PredictiveCashFlowVisualizer } from './PredictiveCashFlowVisualizer';
import { DebtAgingReportWidget } from './DebtAgingReportWidget';
import { LiquidCashWidget } from './LiquidCashWidget';
import { WeeklySalesVsExpensesChart } from './WeeklySalesVsExpensesChart';
import { DashboardWidgetLayoutManager, WidgetId } from './DashboardWidgetLayoutManager';
import { QuickPartySearchModal } from './QuickPartySearchModal';
import { QuickCashExpenseModal } from './QuickCashExpenseModal';
import { SingleOverdueReminderModal } from './SingleOverdueReminderModal';
import { downloadSystemBackupJson, getBackupSnapshots } from '../utils/dbEngine';
import { getAutoSnapshots } from '../utils/snapshotManager';
import { hasSavedQueueSession } from '../utils/DocumentBatchManager';
import { notifyInvoicePrint } from './ChangesSavedToast';
import { generateDashboardSummaryPdf } from '../utils/pdfGenerator';
import { exportMonthlySalesAccountingCSV } from '../utils/excelParser';
import { PrintPreviewOverlay } from './PrintPreviewOverlay';
import { LiveKpiWidgets } from './LiveKpiWidgets';
import { BigTechCockpitLaunchpad } from './BigTechCockpitLaunchpad';
import {
  getAutomatedOverdueRemindersEnabled,
  setAutomatedOverdueRemindersEnabled,
} from '../utils/reminderStorage';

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
}

const CustomDonutTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-[#FAF8F5] text-stone-900 p-2.5 rounded-xl shadow-xl border border-[#DFD8CC] text-xs z-50 transition-all duration-150">
        <div className="flex items-center justify-between gap-3 mb-1.5 pb-1 border-b border-[#E5DFD5]">
          <p className="font-bold flex items-center gap-1.5" style={{ color: data.color }}>
            <span className="w-2.5 h-2.5 rounded-full shrink-0 shadow-xs" style={{ backgroundColor: data.color }}></span>
            <span>{data.name}</span>
          </p>
          <span className="font-black text-[10px] text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300">
            {data.value}% Share
          </span>
        </div>
        <div className="space-y-0.5 text-[11px]">
          <p className="text-stone-600 flex items-center justify-between gap-4">
            <span>Total Value:</span>
            <span className="font-black text-stone-900">{formatCurrency(data.amount)}</span>
          </p>
          <p className="text-[10px] text-stone-400 pt-1 italic border-t border-[#E5DFD5] mt-1">
            💡 Click segment to filter dashboard
          </p>
        </div>
      </div>
    );
  }
  return null;
};

const KeyMetricsSkeleton = () => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="bg-white rounded-xl p-4.5 border border-[#E6E1DA] shadow-2xs flex flex-col justify-between animate-pulse min-h-[138px]"
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="h-3.5 bg-slate-200 rounded-md w-28"></div>
              <div className="w-8 h-8 bg-slate-100 rounded-xl border border-slate-200/60"></div>
            </div>
            <div className="h-8 bg-slate-200 rounded-lg w-36 my-1"></div>
          </div>
          <div className="mt-4 pt-2.5 border-t border-[#F2ECE3] flex items-center justify-between">
            <div className="h-3 bg-slate-200 rounded-md w-24"></div>
            <div className="h-5 bg-slate-200 rounded-md w-16"></div>
          </div>
        </div>
      ))}
      {/* 5th Skeleton for Donut Chart Card */}
      <div className="bg-white rounded-xl p-4 border border-[#E6E1DA] shadow-2xs flex flex-col justify-between animate-pulse min-h-[138px]">
        <div>
          <div className="flex items-center justify-between gap-1 mb-2">
            <div className="h-3.5 bg-slate-200 rounded-md w-24"></div>
            <div className="h-5 bg-slate-200 rounded-lg w-16"></div>
          </div>
          <div className="flex items-center justify-between gap-2 my-1">
            <div className="w-16 h-16 bg-slate-200 rounded-full shrink-0 border-4 border-slate-100 flex items-center justify-center">
              <div className="w-8 h-8 bg-white rounded-full"></div>
            </div>
            <div className="flex-1 space-y-2 pl-1">
              <div className="h-2.5 bg-slate-200 rounded w-full"></div>
              <div className="h-2.5 bg-slate-200 rounded w-4/5"></div>
              <div className="h-2.5 bg-slate-200 rounded w-3/4"></div>
              <div className="h-2.5 bg-slate-200 rounded w-2/3"></div>
            </div>
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-[#F2ECE3] flex items-center justify-between">
          <div className="h-3 bg-slate-200 rounded-md w-20"></div>
          <div className="h-5 bg-slate-200 rounded-md w-16"></div>
        </div>
      </div>
    </div>
  );
};

export const Dashboard: React.FC<Props> = ({
  bills,
  parties,
  inventory = [],
  expenses = [],
  isLoading = false,
  onUpdateInventoryThreshold,
  onSelectBill,
  onNavigateTab,
  onNewBill,
  onOpenUploadHelp,
  onUpdateOrderStatus,
  onOpenCalculator,
  onOpenAIAssistant,
  onOpenGSTChecker,
  onOpenPaymentQR,
  onOpenBulkWhatsApp,
  onGenerateBillsFromTemplates,
  onOpenBackupSettings,
  onOpenMigrateModal,
  recurringBills = [],
  pendingFollowupsCount = 0,
  onAddParty,
}) => {
  const [activeDashboardTab, setActiveDashboardTab] = useState<'overview' | 'receivables' | 'inventory' | 'operations' | 'timeline'>('overview');
  const [dashboardPrintBill, setDashboardPrintBill] = useState<Bill | null>(null);
  const [showPartySearchModal, setShowPartySearchModal] = useState(false);
  const [showCashExpenseModal, setShowCashExpenseModal] = useState(false);
  const [showAddPartyModal, setShowAddPartyModal] = useState(false);
  const [copiedPathId, setCopiedPathId] = useState<string | null>(null);
  const [orderFilter, setOrderFilter] = useState<'all' | 'pending' | 'in_production' | 'delivered'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [showBatchReminderModal, setShowBatchReminderModal] = useState(false);
  const [paymentsViewMode, setPaymentsViewMode] = useState<'list' | 'calendar'>('list');
  const [isBackupAlertDismissed, setIsBackupAlertDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem('jainam_backup_banner_dismissed') === 'true';
  });
  const [isProfitAlertDismissed, setIsProfitAlertDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return sessionStorage.getItem('jainam_profit_alert_dismissed') === 'true';
  });
  const [backupSuccessMessage, setBackupSuccessMessage] = useState<string | null>(null);
  const [hasPendingQueue, setHasPendingQueue] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return hasSavedQueueSession();
  });

  useEffect(() => {
    const checkQueue = () => setHasPendingQueue(hasSavedQueueSession());
    checkQueue();
    window.addEventListener('storage', checkQueue);
    return () => window.removeEventListener('storage', checkQueue);
  }, []);

  const [selectedPaymentMode, setSelectedPaymentMode] = useState<string | null>(null);
  const [paymentTimeframe, setPaymentTimeframe] = useState<'all' | '30days' | 'quarter' | 'year'>('all');
  const [compareWithPrevious, setCompareWithPrevious] = useState<boolean>(false);
  const [showOnlyPending, setShowOnlyPending] = useState<boolean>(false);
  const [isCalculating, setIsCalculating] = useState(false);

  // Single Overdue & Pending Payment Reminder Modal state
  const [selectedBillForReminder, setSelectedBillForReminder] = useState<Bill | null>(null);

  // Pending Payments Widget Filter States
  const [pendingPaymentsSearch, setPendingPaymentsSearch] = useState('');
  const [pendingPaymentsFilter, setPendingPaymentsFilter] = useState<'all' | 'overdue' | 'due_soon' | 'high_value'>('all');

  // Toast notification system state for pending orders older than 7 days
  const [isPendingToastDismissed, setIsPendingToastDismissed] = useState<boolean>(false);
  const [isPendingToastExpanded, setIsPendingToastExpanded] = useState<boolean>(false);

  // Automated Overdue Payment Reminders Setting & Scheduled Task Engine State
  const [autoOverdueRemindersEnabled, setAutoOverdueRemindersEnabledState] = useState<boolean>(() =>
    getAutomatedOverdueRemindersEnabled()
  );
  const [lastOverdueTaskRunTime, setLastOverdueTaskRunTime] = useState<string | null>(null);
  const [overdueTaskScanNotice, setOverdueTaskScanNotice] = useState<string | null>(null);

  // Sync state with storage and custom event listeners
  useEffect(() => {
    const handleStorage = () => {
      setAutoOverdueRemindersEnabledState(getAutomatedOverdueRemindersEnabled());
    };
    window.addEventListener('storage', handleStorage);
    window.addEventListener('overdue-reminder-settings-changed', handleStorage as EventListener);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('overdue-reminder-settings-changed', handleStorage as EventListener);
    };
  }, []);

  // Trigger quick shimmer skeleton transition when timeframe, compare mode or location changes
  useEffect(() => {
    setIsCalculating(true);
    const timer = setTimeout(() => setIsCalculating(false), 200);
    return () => clearTimeout(timer);
  }, [paymentTimeframe, compareWithPrevious, selectedLocation]);

  // Check last backup timestamp
  const getLastBackupTimestamp = () => {
    if (typeof window === 'undefined') return null;
    const manualTs = localStorage.getItem('jainam_last_manual_backup_timestamp');
    if (manualTs) {
      const d = new Date(manualTs);
      if (!isNaN(d.getTime())) return d;
    }

    const snapshots = getBackupSnapshots();
    if (snapshots && snapshots.length > 0 && snapshots[0].timestamp) {
      const d = new Date(snapshots[0].timestamp);
      if (!isNaN(d.getTime())) return d;
    }

    const autoSnaps = getAutoSnapshots();
    if (autoSnaps && autoSnaps.length > 0 && autoSnaps[0].timestamp) {
      const d = new Date(autoSnaps[0].timestamp);
      if (!isNaN(d.getTime())) return d;
    }

    return null;
  };

  const lastBackupDate = getLastBackupTimestamp();
  const daysSinceBackup = lastBackupDate
    ? Math.floor((Date.now() - lastBackupDate.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const showBackupBanner =
    !isBackupAlertDismissed &&
    (daysSinceBackup === null || daysSinceBackup >= 7);

  const handlePerformQuickBackup = () => {
    const fullData = {
      bills,
      parties,
      inventory,
      recurringBills,
      exportDate: new Date().toISOString(),
      appName: 'Jainam ERP (by JCA Services)',
    };
    downloadSystemBackupJson(fullData);
    localStorage.setItem('jainam_last_manual_backup_timestamp', new Date().toISOString());
    setBackupSuccessMessage('Encrypted system JSON backup downloaded successfully & snapshot archived!');
    setTimeout(() => setBackupSuccessMessage(null), 6000);
  };

  const handleDismissBackupBanner = () => {
    setIsBackupAlertDismissed(true);
    sessionStorage.setItem('jainam_backup_banner_dismissed', 'true');
  };

  // Helper date generators
  const getTodayStr = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const getThirtyDaysAgoStr = () => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const [startDate, setStartDate] = useState<string>(getThirtyDaysAgoStr());
  const [endDate, setEndDate] = useState<string>(getTodayStr());
  const [activeDatePreset, setActiveDatePreset] = useState<'7' | '14' | '30' | 'month' | 'all' | 'custom'>('30');

  const highValueThreshold = useMemo(() => {
    try {
      const saved = localStorage.getItem('jp_high_value_threshold');
      return saved ? Number(saved) : 100000;
    } catch {
      return 100000;
    }
  }, []);

  // Available Locations / Cities list
  const availableLocations = Array.from(
    new Set([
      ...parties.map((p) => p.city).filter(Boolean),
      ...bills.map((b) => b.customerCity).filter(Boolean),
      'Valsad', 'Vyara', 'Chikhli', 'Navsari', 'Silvassa', 'Bilimora', 'Buhari', 'Kamrej'
    ])
  ) as string[];

  // Helper to resolve customer city for a bill
  const getBillCustomerCity = (b: Bill) => {
    if (b.customerCity) return b.customerCity;
    const p = parties.find(
      (party) => party.id === b.customerId || party.name.toLowerCase() === b.customerName.toLowerCase()
    );
    return p?.city || '';
  };

  // Filter bills according to selected Location
  const locationFilteredBills = bills.filter((b) => {
    if (selectedLocation === 'all') return true;
    const city = getBillCustomerCity(b);
    return city.toLowerCase() === selectedLocation.toLowerCase();
  });

  // Filter bills according to Date Range (and Location)
  const dateAndLocationFilteredBills = locationFilteredBills.filter((b) => {
    if (!b.date) return false;
    const bDate = b.date.slice(0, 10);
    if (startDate && bDate < startDate) return false;
    if (endDate && bDate > endDate) return false;
    return true;
  });

  // KPI Metrics computed for Date Range
  const rangeRevenue = dateAndLocationFilteredBills.reduce((sum, b) => sum + (b.totalSaleAmount || 0), 0);
  const rangeProfit = dateAndLocationFilteredBills.reduce((sum, b) => sum + (b.netProfit || 0), 0);
  const rangeCollected = dateAndLocationFilteredBills.reduce((sum, b) => sum + (b.customerPaidAmount || 0), 0);
  const rangeOutstanding = dateAndLocationFilteredBills.reduce((sum, b) => sum + (b.customerBalanceDue || 0), 0);

  // Overdue bills count & low stock count for workspace launcher
  const overdueBillsCount = useMemo(() => {
    return locationFilteredBills.filter((b) => b.customerBalanceDue > 0 && isOverdue(b.dueDate, b.customerBalanceDue)).length;
  }, [locationFilteredBills]);

  const lowStockItemsCount = useMemo(() => {
    return (inventory || []).filter(
      (i) =>
        (i.minAlertThreshold !== undefined && i.minAlertThreshold !== null && Number(i.minAlertThreshold) > 0 && i.currentStockBuyUnit <= i.minAlertThreshold) ||
        (i.stockQty <= (i.reorderThreshold || 10))
    ).length;
  }, [inventory]);

  // Generate Executive Dashboard PDF Report (Outstanding Bills, Revenue vs Cost, Tax Liability)
  const handleGenerateDashboardPdf = () => {
    const exportBills = dateAndLocationFilteredBills.length > 0 ? dateAndLocationFilteredBills : locationFilteredBills;
    generateDashboardSummaryPdf({
      bills: exportBills,
      parties,
      locationLabel: selectedLocation === 'all' ? 'All Factory Locations' : `${selectedLocation} Plant`,
      startDate,
      endDate,
    });
    notifyInvoicePrint(undefined, 'Executive Dashboard PDF Report generated & downloaded');
  };

  // 1. Pending Client Orders (Location Filtered)
  const pendingClientOrders = locationFilteredBills.filter(
    (b) => b.orderStatus === 'pending' || b.orderStatus === 'in_production'
  );
  const totalPendingClientOrdersVal = pendingClientOrders.reduce(
    (sum, b) => sum + b.totalSaleAmount,
    0
  );

  // Compute pending orders older than 7 days (orderStatus is 'pending' or 'in_production' & age >= 7 days)
  const stalePendingOrders = useMemo(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    return locationFilteredBills
      .filter((b) => b.orderStatus === 'pending' || b.orderStatus === 'in_production')
      .map((b) => {
        let ageInDays = 0;
        if (b.date) {
          const d = new Date(b.date);
          if (!isNaN(d.getTime())) {
            d.setHours(0, 0, 0, 0);
            const diffMs = now.getTime() - d.getTime();
            ageInDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
          }
        }
        return { bill: b, ageInDays };
      })
      .filter((item) => item.ageInDays >= 7)
      .sort((a, b) => b.ageInDays - a.ageInDays);
  }, [locationFilteredBills]);

  const staleOrdersTotalVal = useMemo(() => {
    return stalePendingOrders.reduce((sum, item) => sum + (item.bill.totalSaleAmount || 0), 0);
  }, [stalePendingOrders]);

  // 2. Outstanding Balance & Overdue Amounts from Clients for Location
  const overdueClientBills = locationFilteredBills.filter(
    (b) => b.customerPaymentStatus === 'overdue' || (b.customerBalanceDue > 0 && getDaysOverdue(b.dueDate) > 0)
  );
  const totalOverdueClientAmount = overdueClientBills.reduce(
    (sum, b) => sum + (b.customerBalanceDue > 0 ? b.customerBalanceDue : 0),
    0
  );
  const totalCustomerReceivables = locationFilteredBills.reduce(
    (sum, b) => sum + (b.customerBalanceDue > 0 ? b.customerBalanceDue : 0),
    0
  );
  const overdueCustomersCount = new Set(overdueClientBills.map((b) => b.customerName.toLowerCase().trim())).size;

  // 3. Pending Amounts Payable to Manufacturers (Location Filtered)
  const pendingMfgBills = locationFilteredBills.filter((b) => b.manufacturerBalanceDue > 0);
  const totalPendingMfgPayable = locationFilteredBills.reduce(
    (sum, b) => sum + b.manufacturerBalanceDue,
    0
  );

  // Split payable into GST (Bank) vs Non-GST (Direct QR)
  const gstBankPayable = pendingMfgBills
    .filter((b) => b.manufacturerTaxType === 'gst')
    .reduce((sum, b) => sum + b.manufacturerBalanceDue, 0);

  const directQrPayable = pendingMfgBills
    .filter((b) => b.manufacturerTaxType === 'non_gst')
    .reduce((sum, b) => sum + b.manufacturerBalanceDue, 0);

  // Scheduled Task Effect: Triggered when 'Automated Overdue Payment Reminders' setting is active
  useEffect(() => {
    if (!autoOverdueRemindersEnabled) {
      setOverdueTaskScanNotice(null);
      return;
    }

    const runScheduledTask = () => {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setLastOverdueTaskRunTime(nowStr);
      if (overdueClientBills.length > 0) {
        setOverdueTaskScanNotice(
          `⚡ Scheduled Task Active (${nowStr}): Automatically highlighting ${overdueClientBills.length} unpaid bill(s) past due date!`
        );
      } else {
        setOverdueTaskScanNotice(
          `✅ Scheduled Task Active (${nowStr}): Scan complete — All customer receivables are current!`
        );
      }
    };

    runScheduledTask();
    const interval = setInterval(runScheduledTask, 30000);
    return () => clearInterval(interval);
  }, [autoOverdueRemindersEnabled, overdueClientBills.length]);

  const handleToggleAutoOverdueReminders = (enabled: boolean) => {
    setAutoOverdueRemindersEnabledState(enabled);
    setAutomatedOverdueRemindersEnabled(enabled);
    if (enabled) {
      notifyInvoicePrint(
        undefined,
        `Automated Overdue Reminders ENABLED — Scheduled task activated for ${overdueClientBills.length} overdue bills`
      );
    } else {
      notifyInvoicePrint(undefined, `Automated Overdue Payment Reminders PAUSED`);
    }
  };

  // 4. Pending Orders Placed with Manufacturers (Location Filtered)
  const pendingMfgOrders = locationFilteredBills.filter(
    (b) => b.orderStatus === 'in_production' || b.orderStatus === 'pending'
  );
  const totalPendingMfgOrdersVal = pendingMfgOrders.reduce(
    (sum, b) => sum + b.totalCostAmount,
    0
  );

  // Profit Summary (Location Filtered)
  const totalProfit = locationFilteredBills.reduce((sum, b) => sum + b.netProfit, 0);
  const totalRevenue = locationFilteredBills.reduce((sum, b) => sum + b.subtotalSale, 0);

  // Current Month Profitability Margin Metrics for Threshold Alert Banner
  const currentMonthMarginMetrics = useMemo(() => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    let mBills = locationFilteredBills.filter((b) => {
      if (!b.date) return false;
      const d = new Date(b.date);
      return !isNaN(d.getTime()) && d.getFullYear() === currentYear && d.getMonth() === currentMonth;
    });

    let timeLabel = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    if (mBills.length === 0) {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      mBills = locationFilteredBills.filter((b) => {
        if (!b.date) return false;
        const d = new Date(b.date);
        return !isNaN(d.getTime()) && d >= thirtyDaysAgo;
      });
      timeLabel = 'Last 30 Days';
    }

    const revenue = mBills.reduce((sum, b) => sum + (b.totalSaleAmount || b.subtotalSale || 0), 0);
    const profit = mBills.reduce((sum, b) => sum + (b.netProfit || 0), 0);
    const marginPct = revenue > 0 ? (profit / revenue) * 100 : 0;

    return {
      hasBills: mBills.length > 0,
      billCount: mBills.length,
      revenue,
      profit,
      marginPct,
      timeLabel,
      isLowMargin: mBills.length > 0 && revenue > 0 && marginPct < 15,
    };
  }, [locationFilteredBills]);

  // Payment mode percentage distribution calculation for Mini Donut Chart
  const paymentModeDistribution = useMemo(() => {
    let bankAmount = 0;
    let qrAmount = 0;
    let cashAmount = 0;
    let chequeAmount = 0;

    const now = new Date();
    let cutoffTime: number | null = null;
    if (paymentTimeframe === '30days') {
      cutoffTime = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    } else if (paymentTimeframe === 'quarter') {
      cutoffTime = now.getTime() - 90 * 24 * 60 * 60 * 1000;
    } else if (paymentTimeframe === 'year') {
      cutoffTime = new Date(now.getFullYear(), 0, 1).getTime();
    }

    const isDateInRange = (dateStr?: string) => {
      if (!dateStr || cutoffTime === null) return true;
      const t = new Date(dateStr).getTime();
      if (isNaN(t)) return true;
      return t >= cutoffTime;
    };

    locationFilteredBills.forEach((b) => {
      if (b.customerPayments && b.customerPayments.length > 0) {
        b.customerPayments.forEach((p) => {
          if (!isDateInRange(p.date)) return;
          const mode = p.mode;
          if (mode === 'qr_code') qrAmount += p.amount || 0;
          else if (mode === 'cash') cashAmount += p.amount || 0;
          else if (mode === 'cheque') chequeAmount += p.amount || 0;
          else bankAmount += p.amount || 0;
        });
      } else if (b.customerPaidAmount > 0) {
        if (isDateInRange(b.date)) {
          if (b.customerTaxType === 'gst') {
            bankAmount += b.customerPaidAmount;
          } else {
            qrAmount += b.customerPaidAmount;
          }
        }
      }
    });

    const grandTotal = bankAmount + qrAmount + cashAmount + chequeAmount;

    if (grandTotal === 0) {
      return {
        total: 0,
        isSample: true,
        data: [
          { name: 'Bank Transfer', value: 50, amount: 0, color: '#2563EB', badgeBg: 'bg-blue-50 text-blue-700 border-blue-100' },
          { name: 'UPI / QR Code', value: 30, amount: 0, color: '#059669', badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-100' },
          { name: 'Cash', value: 15, amount: 0, color: '#D97706', badgeBg: 'bg-amber-50 text-amber-700 border-amber-100' },
          { name: 'Cheque', value: 5, amount: 0, color: '#7C3AED', badgeBg: 'bg-purple-50 text-purple-700 border-purple-100' },
        ],
      };
    }

    const data = [
      {
        name: 'Bank Transfer',
        amount: bankAmount,
        value: Math.round((bankAmount / grandTotal) * 100),
        color: '#2563EB',
        badgeBg: 'bg-blue-50 text-blue-700 border-blue-100',
      },
      {
        name: 'UPI / QR Code',
        amount: qrAmount,
        value: Math.round((qrAmount / grandTotal) * 100),
        color: '#059669',
        badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-100',
      },
      {
        name: 'Cash',
        amount: cashAmount,
        value: Math.round((cashAmount / grandTotal) * 100),
        color: '#D97706',
        badgeBg: 'bg-amber-50 text-amber-700 border-amber-100',
      },
      {
        name: 'Cheque',
        amount: chequeAmount,
        value: Math.round((chequeAmount / grandTotal) * 100),
        color: '#7C3AED',
        badgeBg: 'bg-purple-50 text-purple-700 border-purple-100',
      },
    ].filter((item) => item.amount > 0 || grandTotal === 0);

    return {
      total: grandTotal,
      isSample: false,
      data,
    };
  }, [locationFilteredBills, paymentTimeframe]);

  // Mode-specific filtering helpers for Key Metrics grid
  const isBillMatchingMode = useMemo(() => {
    return (b: Bill, mode: string) => {
      if (b.customerPayments && b.customerPayments.length > 0) {
        return b.customerPayments.some((p) => {
          if (mode === 'Bank Transfer') return p.mode === 'bank_transfer' || (p.mode as string) === 'bank' || (p.mode as string) === 'online';
          if (mode === 'UPI / QR Code') return p.mode === 'qr_code';
          if (mode === 'Cash') return p.mode === 'cash';
          if (mode === 'Cheque') return p.mode === 'cheque';
          return false;
        });
      }
      if (mode === 'Bank Transfer') return b.customerTaxType === 'gst';
      if (mode === 'UPI / QR Code') return b.customerTaxType === 'non_gst';
      return false;
    };
  }, []);

  const getBillModeCollection = useMemo(() => {
    return (b: Bill, mode: string) => {
      const now = new Date();
      let cutoffTime: number | null = null;
      if (paymentTimeframe === '30days') {
        cutoffTime = now.getTime() - 30 * 24 * 60 * 60 * 1000;
      } else if (paymentTimeframe === 'quarter') {
        cutoffTime = now.getTime() - 90 * 24 * 60 * 60 * 1000;
      } else if (paymentTimeframe === 'year') {
        cutoffTime = new Date(now.getFullYear(), 0, 1).getTime();
      }

      const isDateInRange = (dateStr?: string) => {
        if (!dateStr || cutoffTime === null) return true;
        const t = new Date(dateStr).getTime();
        if (isNaN(t)) return true;
        return t >= cutoffTime;
      };

      if (b.customerPayments && b.customerPayments.length > 0) {
        return b.customerPayments.reduce((sum, p) => {
          if (!isDateInRange(p.date)) return sum;
          let matches = false;
          if (mode === 'Bank Transfer' && (p.mode === 'bank_transfer' || (p.mode as string) === 'bank' || (p.mode as string) === 'online')) matches = true;
          if (mode === 'UPI / QR Code' && p.mode === 'qr_code') matches = true;
          if (mode === 'Cash' && p.mode === 'cash') matches = true;
          if (mode === 'Cheque' && p.mode === 'cheque') matches = true;
          return matches ? sum + (p.amount || 0) : sum;
        }, 0);
      }
      if (!isDateInRange(b.date)) return 0;
      if (mode === 'Bank Transfer' && b.customerTaxType === 'gst') return b.customerPaidAmount || 0;
      if (mode === 'UPI / QR Code' && b.customerTaxType === 'non_gst') return b.customerPaidAmount || 0;
      return 0;
    };
  }, [paymentTimeframe]);

  // Compute metrics filtered by selected payment mode
  const displayRevenue = useMemo(() => {
    if (!selectedPaymentMode) return totalRevenue;
    const modeCollected = locationFilteredBills.reduce(
      (sum, b) => sum + getBillModeCollection(b, selectedPaymentMode),
      0
    );
    if (modeCollected > 0) return modeCollected;
    const matchedBills = locationFilteredBills.filter((b) => isBillMatchingMode(b, selectedPaymentMode));
    if (matchedBills.length > 0) {
      return matchedBills.reduce((sum, b) => sum + b.totalSaleAmount, 0);
    }
    return 0;
  }, [selectedPaymentMode, totalRevenue, locationFilteredBills, getBillModeCollection, isBillMatchingMode]);

  const displayOverdueBills = useMemo(() => {
    if (!selectedPaymentMode) return overdueClientBills;
    return overdueClientBills.filter((b) => isBillMatchingMode(b, selectedPaymentMode));
  }, [selectedPaymentMode, overdueClientBills, isBillMatchingMode]);

  const displayOverdueAmount = useMemo(() => {
    if (!selectedPaymentMode) return totalOverdueClientAmount;
    return displayOverdueBills.reduce(
      (sum, b) => sum + (b.customerBalanceDue > 0 ? b.customerBalanceDue : 0),
      0
    );
  }, [selectedPaymentMode, totalOverdueClientAmount, displayOverdueBills]);

  const displayExpenses = useMemo(() => {
    if (!selectedPaymentMode) return totalRevenue - totalProfit;
    const modeBills = locationFilteredBills.filter((b) => isBillMatchingMode(b, selectedPaymentMode));
    if (modeBills.length === 0) return 0;
    return modeBills.reduce(
      (sum, b) => sum + (b.totalCostAmount || Math.max(0, b.subtotalSale - b.netProfit)),
      0
    );
  }, [selectedPaymentMode, totalRevenue, totalProfit, locationFilteredBills, isBillMatchingMode]);

  const displayActiveRecurringCount = useMemo(() => {
    const activeRecurring = recurringBills.filter((r) => r.status === 'active' || r.status === undefined);
    if (!selectedPaymentMode) return activeRecurring.length;
    return activeRecurring.filter((r) => {
      if (selectedPaymentMode === 'Bank Transfer') return r.taxType === 'gst';
      if (selectedPaymentMode === 'UPI / QR Code') return r.taxType === 'non_gst';
      return true;
    }).length;
  }, [selectedPaymentMode, recurringBills]);

  // Helper for computing metric values in a given date range [startMs, endMs]
  const computeMetricsForRange = useMemo(() => {
    return (startMs: number | null, endMs: number | null) => {
      const isInRange = (dateStr?: string) => {
        if (!dateStr || startMs === null || endMs === null) return true;
        const t = new Date(dateStr).getTime();
        if (isNaN(t)) return true;
        return t >= startMs && t <= endMs;
      };

      // 1. Revenue
      let revenue = 0;
      locationFilteredBills.forEach((b) => {
        if (b.customerPayments && b.customerPayments.length > 0) {
          b.customerPayments.forEach((p) => {
            if (!isInRange(p.date)) return;
            if (selectedPaymentMode) {
              let matches = false;
              if (selectedPaymentMode === 'Bank Transfer' && (p.mode === 'bank_transfer' || (p.mode as string) === 'bank' || (p.mode as string) === 'online')) matches = true;
              if (selectedPaymentMode === 'UPI / QR Code' && p.mode === 'qr_code') matches = true;
              if (selectedPaymentMode === 'Cash' && p.mode === 'cash') matches = true;
              if (selectedPaymentMode === 'Cheque' && p.mode === 'cheque') matches = true;
              if (matches) revenue += p.amount || 0;
            } else {
              revenue += p.amount || 0;
            }
          });
        } else if (b.customerPaidAmount > 0) {
          if (isInRange(b.date)) {
            if (selectedPaymentMode) {
              if (selectedPaymentMode === 'Bank Transfer' && b.customerTaxType === 'gst') revenue += b.customerPaidAmount;
              if (selectedPaymentMode === 'UPI / QR Code' && b.customerTaxType === 'non_gst') revenue += b.customerPaidAmount;
            } else {
              revenue += b.customerPaidAmount;
            }
          }
        } else if (!selectedPaymentMode && isInRange(b.date)) {
          revenue += b.subtotalSale || 0;
        }
      });

      // 2. Overdue Receivables
      const overdueBills = overdueClientBills.filter((b) => {
        if (!isInRange(b.dueDate || b.date)) return false;
        if (!selectedPaymentMode) return true;
        if (selectedPaymentMode === 'Bank Transfer') return b.customerTaxType === 'gst';
        if (selectedPaymentMode === 'UPI / QR Code') return b.customerTaxType === 'non_gst';
        return true;
      });
      const overdueAmount = overdueBills.reduce(
        (sum, b) => sum + (b.customerBalanceDue > 0 ? b.customerBalanceDue : 0),
        0
      );

      // 3. Expenses
      const matchingBillsForExpenses = locationFilteredBills.filter((b) => {
        if (!isInRange(b.date)) return false;
        if (!selectedPaymentMode) return true;
        if (selectedPaymentMode === 'Bank Transfer') return b.customerTaxType === 'gst';
        if (selectedPaymentMode === 'UPI / QR Code') return b.customerTaxType === 'non_gst';
        return true;
      });
      const expenses = matchingBillsForExpenses.reduce(
        (sum, b) => sum + (b.totalCostAmount || Math.max(0, (b.subtotalSale || 0) - (b.netProfit || 0))),
        0
      );

      // 4. Recurring Contracts
      const activeRecurring = recurringBills.filter((r) => r.status === 'active' || r.status === undefined);
      const filteredRecurring = activeRecurring.filter((r) => {
        if (!isInRange(r.startDate || r.createdAt)) return false;
        if (!selectedPaymentMode) return true;
        if (selectedPaymentMode === 'Bank Transfer') return r.taxType === 'gst';
        if (selectedPaymentMode === 'UPI / QR Code') return r.taxType === 'non_gst';
        return true;
      });

      return {
        revenue,
        overdueAmount,
        overdueCount: overdueBills.length,
        expenses,
        recurringCount: filteredRecurring.length,
      };
    };
  }, [locationFilteredBills, overdueClientBills, recurringBills, selectedPaymentMode]);

  const periodRanges = useMemo(() => {
    const now = new Date().getTime();
    const dayMs = 24 * 60 * 60 * 1000;

    let curStart: number | null = null;
    let curEnd: number | null = now;
    let prevStart: number | null = null;
    let prevEnd: number | null = null;
    let label = 'vs prev period';

    if (paymentTimeframe === '30days') {
      curStart = now - 30 * dayMs;
      curEnd = now;
      prevStart = now - 60 * dayMs;
      prevEnd = now - 30 * dayMs;
      label = 'vs prev 30d';
    } else if (paymentTimeframe === 'quarter') {
      curStart = now - 90 * dayMs;
      curEnd = now;
      prevStart = now - 180 * dayMs;
      prevEnd = now - 90 * dayMs;
      label = 'vs prev quarter';
    } else if (paymentTimeframe === 'year') {
      const startOfYear = new Date(new Date().getFullYear(), 0, 1).getTime();
      const elapsed = now - startOfYear;
      curStart = startOfYear;
      curEnd = now;
      prevStart = startOfYear - elapsed;
      prevEnd = startOfYear;
      label = 'vs prev year';
    } else {
      // 'all'
      curStart = now - 30 * dayMs;
      curEnd = now;
      prevStart = now - 60 * dayMs;
      prevEnd = now - 30 * dayMs;
      label = 'vs prev 30d';
    }

    return { curStart, curEnd, prevStart, prevEnd, label };
  }, [paymentTimeframe]);

  const currentPeriodMetrics = useMemo(() => {
    if (paymentTimeframe === 'all' && !compareWithPrevious) {
      return null;
    }
    return computeMetricsForRange(periodRanges.curStart, periodRanges.curEnd);
  }, [computeMetricsForRange, periodRanges, paymentTimeframe, compareWithPrevious]);

  const previousPeriodMetrics = useMemo(() => {
    return computeMetricsForRange(periodRanges.prevStart, periodRanges.prevEnd);
  }, [computeMetricsForRange, periodRanges]);

  const metricVariances = useMemo(() => {
    const calcVar = (cur: number, prev: number) => {
      if (prev === 0) {
        if (cur === 0) return { pct: 0, text: '0%', isUp: true, isZero: true };
        return { pct: 100, text: '+100%', isUp: true, isZero: false };
      }
      const diff = cur - prev;
      const pct = Math.round((diff / prev) * 1000) / 10;
      return {
        pct,
        text: pct > 0 ? `+${pct}%` : `${pct}%`,
        isUp: pct >= 0,
        isZero: pct === 0,
      };
    };

    const cur = currentPeriodMetrics;
    const prev = previousPeriodMetrics;

    const revCur = cur ? cur.revenue : displayRevenue;
    const revPrev = prev.revenue;
    const revVar = calcVar(revCur, revPrev);

    const ovCur = cur ? cur.overdueAmount : displayOverdueAmount;
    const ovPrev = prev.overdueAmount;
    const ovVar = calcVar(ovCur, ovPrev);

    const expCur = cur ? cur.expenses : displayExpenses;
    const expPrev = prev.expenses;
    const expVar = calcVar(expCur, expPrev);

    const recCur = cur ? cur.recurringCount : displayActiveRecurringCount;
    const recPrev = prev.recurringCount;
    const recVar = calcVar(recCur, recPrev);

    return {
      label: periodRanges.label,
      revenue: revVar,
      overdue: ovVar,
      expenses: expVar,
      recurring: recVar,
    };
  }, [currentPeriodMetrics, previousPeriodMetrics, displayRevenue, displayOverdueAmount, displayExpenses, displayActiveRecurringCount, periodRanges]);

  // Monthly Growth Trend Indicator (Current Month Total Bill Value vs Previous Month)
  const monthlyGrowthMetrics = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    const curMonthStart = new Date(curYear, curMonth, 1, 0, 0, 0, 0);
    const curMonthEnd = new Date(curYear, curMonth + 1, 0, 23, 59, 59, 999);

    const prevMonthStart = new Date(curYear, curMonth - 1, 1, 0, 0, 0, 0);
    const prevMonthEnd = new Date(curYear, curMonth, 0, 23, 59, 59, 999);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const curMonthName = monthNames[curMonth];
    const prevMonthName = monthNames[(curMonth + 11) % 12];

    let curMonthTotal = 0;
    let prevMonthTotal = 0;

    locationFilteredBills.forEach((b) => {
      if (!b.date) return;
      const d = new Date(b.date);
      if (isNaN(d.getTime())) return;

      const val = b.totalSaleAmount || 0;
      if (d >= curMonthStart && d <= curMonthEnd) {
        curMonthTotal += val;
      } else if (d >= prevMonthStart && d <= prevMonthEnd) {
        prevMonthTotal += val;
      }
    });

    let pct = 0;
    let isUp = true;
    let text = '0%';

    if (prevMonthTotal === 0) {
      if (curMonthTotal > 0) {
        pct = 100;
        text = '+100%';
        isUp = true;
      } else {
        pct = 0;
        text = '0%';
        isUp = true;
      }
    } else {
      const diff = curMonthTotal - prevMonthTotal;
      pct = Math.round((diff / prevMonthTotal) * 1000) / 10;
      isUp = pct >= 0;
      text = pct > 0 ? `+${pct}%` : `${pct}%`;
    }

    return {
      curMonthName,
      prevMonthName,
      curMonthTotal,
      prevMonthTotal,
      pct,
      isUp,
      text,
    };
  }, [locationFilteredBills]);

  // 5. Upcoming Payments (dueDate within next 3 days, sorted by proximity to current date)
  const todayObj = new Date();
  todayObj.setHours(0, 0, 0, 0);

  const upcomingPayments = locationFilteredBills
    .filter((b) => {
      if (!b.dueDate) return false;
      const due = new Date(b.dueDate);
      if (isNaN(due.getTime())) return false;
      due.setHours(0, 0, 0, 0);

      const diffTime = due.getTime() - todayObj.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      // Include bills due within next 3 days (0 = today, 1 = tomorrow, 2 = 2 days, 3 = 3 days)
      const isWithin3Days = diffDays >= 0 && diffDays <= 3;
      const hasPendingBalance = (b.customerBalanceDue ?? 0) > 0 || (b.manufacturerBalanceDue ?? 0) > 0;

      return isWithin3Days && hasPendingBalance;
    })
    .map((b) => {
      const due = new Date(b.dueDate);
      due.setHours(0, 0, 0, 0);
      const diffDays = Math.round((due.getTime() - todayObj.getTime()) / (1000 * 60 * 60 * 24));
      return { bill: b, diffDays };
    })
    .sort((a, b) => a.diffDays - b.diffDays);

  // 6. Overdue Payment Reminders (>7 Days Overdue)
  const overdue7DaysReminders = locationFilteredBills
    .filter((b) => {
      const pendingAmount = b.customerBalanceDue ?? 0;
      if (pendingAmount <= 0) return false;

      let due: Date | null = null;
      if (b.dueDate) {
        due = new Date(b.dueDate);
      } else if (b.date) {
        due = new Date(b.date);
        due.setDate(due.getDate() + 15);
      }

      if (!due || isNaN(due.getTime())) return false;
      due.setHours(0, 0, 0, 0);

      const overdueDays = Math.floor((todayObj.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
      return overdueDays > 7;
    })
    .map((b) => {
      let due = new Date(b.dueDate || b.date);
      if (!b.dueDate) due.setDate(due.getDate() + 15);
      due.setHours(0, 0, 0, 0);
      const overdueDays = Math.floor((todayObj.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
      return { bill: b, overdueDays };
    })
    .sort((a, b) => b.overdueDays - a.overdueDays);

  // 7. Recent Invoices & Transactions Activity Feed
  const recentBills = [...locationFilteredBills]
    .sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : new Date(a.date).getTime();
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : new Date(b.date).getTime();
      return timeB - timeA;
    })
    .slice(0, 6);

  // Filtered Orders for the Design & Pending Orders Tracker
  const filteredOrders = locationFilteredBills.filter((b) => {
    const matchesFilter =
      orderFilter === 'all'
        ? b.orderStatus === 'pending' || b.orderStatus === 'in_production'
        : b.orderStatus === orderFilter;

    const query = orderSearch.toLowerCase();
    const itemDesc = b.items[0]?.description || '';
    const bagSize = b.items[0]?.bagSize || '';
    const dye = b.dyeCode || b.items[0]?.dyeCode || '';
    const ref = b.masterRefNo || b.billNumber || '';

    const matchesSearch =
      b.customerName.toLowerCase().includes(query) ||
      b.manufacturerName.toLowerCase().includes(query) ||
      itemDesc.toLowerCase().includes(query) ||
      bagSize.toLowerCase().includes(query) ||
      dye.toLowerCase().includes(query) ||
      ref.toLowerCase().includes(query);

    return matchesFilter && matchesSearch;
  });

  const handleCopyCdrPath = (path: string, id: string) => {
    navigator.clipboard.writeText(path);
    setCopiedPathId(id);
    setTimeout(() => setCopiedPathId(null), 2000);
  };

  const handleSendWhatsAppUpdate = (bill: Bill) => {
    const custParty = parties.find((p) => p.id === bill.customerId);
    const phone = custParty?.phone?.replace(/[^0-9]/g, '') || '919000000000';
    const item = bill.items[0];
    const bagSize = item?.bagSize || 'Standard';
    const gauge = item?.micronGauge ? `${item.micronGauge} Gauge` : '';
    const statusText =
      bill.orderStatus === 'pending'
        ? 'Order Received & Design Under Approval'
        : bill.orderStatus === 'in_production'
        ? 'In Factory Production / Printing'
        : 'Dispatched & Out for Delivery';

    const companyName = localStorage.getItem('jainam_company_header_title') || 'Jainam ERP';
    const msg = `*${companyName} Order Status Update* 📦\n\nDear *${bill.customerName}*,\nYour order *${bill.masterRefNo || bill.billNumber}* status has been updated:\n\n` +
      `▪ *Item:* ${item?.description || 'Poly Bags'}\n` +
      `▪ *Qty:* ${item?.sellQty || 0} ${item?.sellUnit || 'Pcs'}\n` +
      `▪ *Size/Gauge:* ${bagSize} ${gauge}\n` +
      `▪ *Current Status:* *${statusText}*\n\n` +
      `Thank you for choosing ${companyName}! For any queries, call us anytime.`;

    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleSendPaymentReminder = (bill: Bill, overdueDays?: number) => {
    const custParty = parties.find((p) => p.id === bill.customerId);
    const rawPhone = custParty?.phone?.replace(/[^0-9]/g, '') || '919000000000';
    const phone = rawPhone.length === 10 ? '91' + rawPhone : rawPhone;
    const balance = bill.customerBalanceDue || 0;
    const overdueStr = overdueDays && overdueDays > 0 ? ` (${overdueDays} days overdue)` : '';
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    let bankLine = '';
    try {
      const savedBank = JSON.parse(localStorage.getItem('jpack_company_bank_details') || '{}');
      if (savedBank?.upiId) bankLine = `*UPI ID:* ${savedBank.upiId}\n\n`;
    } catch {
      // ignore
    }

    const msg = `*PAYMENT REMINDER - ${companyName}* 🔔\n\n` +
      `Dear *${bill.customerName}*,\n\n` +
      `This is a payment reminder regarding your pending invoice *${bill.masterRefNo || bill.billNumber}*${overdueStr}.\n\n` +
      `▪ *Bill Date:* ${formatDate(bill.date)}\n` +
      `▪ *Due Date:* ${formatDate(bill.dueDate)}\n` +
      `▪ *Invoice Amount:* ${formatCurrency(bill.totalSaleAmount)}\n` +
      `▪ *Outstanding Balance Due:* *${formatCurrency(balance)}*\n\n` +
      `Kindly clear the pending balance via UPI or Bank Transfer.\n` +
      bankLine +
      `Thank you for your cooperation!\n${companyName} Team`;

    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Resume Saved Bulk Document Queue Banner */}
      {hasPendingQueue && (
        <div className="bg-[#FAF8F5] border border-amber-300 rounded-2xl p-4 text-stone-900 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100 text-amber-900 rounded-xl border border-amber-200 shrink-0">
              <Layers className="w-5 h-5 text-amber-800" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-[11px] uppercase tracking-wider text-amber-900 bg-amber-100 px-2 py-0.5 rounded border border-amber-200">
                  Pending Session
                </span>
                <span className="text-xs font-bold text-stone-900">Bulk Document Queue Progress Saved</span>
              </div>
              <p className="text-xs text-stone-600 mt-0.5">
                You have an unfinished high-volume batch of invoices ready for step-by-step verification.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('open_bulk_queue_wizard'))}
              className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-stone-100 text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>Resume Reviewing Bills</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHasPendingQueue(false)}
              className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 7-Day Backup Auto-Suggestion Banner */}
      {showBackupBanner && (
        <div className="bg-[#FAF5EA] border border-amber-200/90 rounded-xl p-4 sm:p-5 text-slate-800 shadow-2xs relative overflow-hidden transition-all">
          <div className="absolute top-0 left-0 w-2 h-full bg-amber-500"></div>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pl-2">
            <div className="flex items-start gap-3.5">
              <div className="p-3 bg-amber-100 text-amber-700 rounded-xl border border-amber-200 shrink-0 mt-0.5">
                <AlertTriangle className="w-6 h-6 text-amber-700" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold uppercase tracking-wider border border-amber-200">
                    System Safeguard • Auto-Suggestion
                  </span>
                  <span className="text-xs font-semibold text-amber-800">
                    {daysSinceBackup === null
                      ? 'No Backup Record Found'
                      : `Last Backup: ${daysSinceBackup} day${daysSinceBackup === 1 ? '' : 's'} ago`}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 mt-1">
                  ⚠️ System Backup Recommended: No backup performed in the last {daysSinceBackup ?? 7}+ days!
                </h3>
                <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
                  Protect your active client ledgers, GST invoices, and inventory records against browser clearing or hardware failure. Create a 1-click encrypted JSON snapshot backup now.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 justify-end">
              <button
                onClick={handlePerformQuickBackup}
                className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-amber-700 hover:bg-amber-800 active:scale-95 text-white font-bold text-xs rounded-xl shadow-2xs transition-all cursor-pointer"
              >
                <Database className="w-4 h-4" />
                <span>Create 1-Click Backup Now</span>
              </button>
              {onOpenBackupSettings && (
                <button
                  onClick={onOpenBackupSettings}
                  className="px-3.5 py-2.5 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-xl border border-slate-300 transition-all cursor-pointer"
                >
                  Manage Backups
                </button>
              )}
              <button
                onClick={handleDismissBackupBanner}
                title="Dismiss notification"
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Backup Toast Notification */}
      {backupSuccessMessage && (
        <div className="bg-emerald-600 text-white p-4 rounded-xl shadow-md flex items-center justify-between gap-3 text-xs font-bold border border-emerald-500">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-100 shrink-0" />
            <span>{backupSuccessMessage}</span>
          </div>
          <button
            onClick={() => setBackupSuccessMessage(null)}
            className="p-1 text-emerald-100 hover:text-white hover:bg-emerald-700 rounded-lg transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Profitability Threshold Alert Banner */}
      {!isProfitAlertDismissed && currentMonthMarginMetrics.isLowMargin && (
        <div className="bg-gradient-to-r from-rose-50 via-amber-50/80 to-rose-50 border border-rose-200 rounded-xl p-4 sm:p-5 text-slate-800 shadow-2xs relative overflow-hidden transition-all animate-in fade-in duration-200">
          <div className="absolute top-0 left-0 w-2 h-full bg-rose-500"></div>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pl-2">
            <div className="flex items-start gap-3.5">
              <div className="p-3 bg-rose-100 text-rose-700 rounded-xl border border-rose-200 shrink-0 mt-0.5">
                <AlertTriangle className="w-6 h-6 text-rose-600" />
              </div>
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-900 flex-wrap">
                  <span className="font-extrabold flex items-center gap-1.5 uppercase tracking-wide text-rose-800 text-[11px]">
                    <TrendingUp className="w-3.5 h-3.5 text-rose-600 rotate-180" />
                    Profitability Threshold Alert
                  </span>
                  <span aria-hidden="true" className="text-rose-400 font-bold">·</span>
                  <span className="font-bold">{currentMonthMarginMetrics.timeLabel} Margin: {currentMonthMarginMetrics.marginPct.toFixed(1)}%</span>
                  <span aria-hidden="true" className="text-rose-400 font-bold">·</span>
                  <span className="text-slate-600">Target Threshold: ≥ 15.0%</span>
                </div>
                <h3 className="text-base font-black text-slate-900 mt-1.5 flex items-center gap-2">
                  <span>Aggregate Profit Margin Below 15% Target</span>
                </h3>
                <p className="text-xs text-slate-700 mt-1 max-w-3xl leading-relaxed">
                  Your aggregate profit margin for <strong>{currentMonthMarginMetrics.timeLabel}</strong> is currently{' '}
                  <strong className="text-rose-700 font-extrabold">{currentMonthMarginMetrics.marginPct.toFixed(1)}%</strong>{' '}
                  (Net Profit: <strong className="text-emerald-800">{formatCurrency(currentMonthMarginMetrics.profit)}</strong> on{' '}
                  <strong className="text-slate-900">{formatCurrency(currentMonthMarginMetrics.revenue)}</strong> revenue across {currentMonthMarginMetrics.billCount} bills).
                  We recommend reviewing 'High-Cost' items or 'Low-Margin' customers in the Inventory Manager or Client Ledgers.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 justify-end flex-wrap sm:flex-nowrap">
              <button
                type="button"
                onClick={() => onNavigateTab('inventory')}
                className="flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
              >
                <PackageCheck className="w-4 h-4" />
                <span>Review High-Cost Items</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('client-ledgers')}
                className="px-3.5 py-2.5 bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs rounded-xl border border-rose-300 transition-all cursor-pointer hover:border-rose-400"
              >
                Review Low-Margin Customers
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsProfitAlertDismissed(true);
                  sessionStorage.setItem('jainam_profit_alert_dismissed', 'true');
                }}
                title="Dismiss recommendation banner"
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KEY METRICS HIGHLIGHT SECTION: Total Sales, Total Profit, Pending Collections with % Growth */}
      <KeyMetricsSection
        bills={locationFilteredBills}
        onNavigateTab={onNavigateTab}
        onSelectBill={onSelectBill}
        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
        onFilterPendingOnly={() => {
          setShowOnlyPending(true);
          const elem = document.getElementById('outstanding-bills-aging-section');
          if (elem) {
            elem.scrollIntoView({ behavior: 'smooth' });
          }
        }}
      />

      {/* Apple Health-Styled Live KPI Widgets: Monthly Revenue, Pending Collections, Profit Margin */}
      <LiveKpiWidgets
        bills={bills}
        onNavigateTab={onNavigateTab}
        onSelectBill={onSelectBill}
        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
        onFilterPendingOnly={() => {
          setShowOnlyPending(true);
          const elem = document.getElementById('outstanding-bills-aging-section');
          if (elem) {
            elem.scrollIntoView({ behavior: 'smooth' });
          }
        }}
      />

      {/* Tier 1 Cockpit: Morning Briefing & 1-Click Workspace Launchpad */}
      <BigTechCockpitLaunchpad
        bills={bills}
        parties={parties}
        inventory={inventory}
        expenses={expenses}
        recurringBills={recurringBills}
        upcomingPayments={upcomingPayments}
        overdue7DaysReminders={overdue7DaysReminders}
        onNavigateTab={onNavigateTab}
        onNewBill={onNewBill}
        onNewPurchase={onNewBill}
        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
        onSelectBill={onSelectBill}
      />

      {/* NEW 4-COLUMN KEY METRICS SECTION */}
      <section className="space-y-3">
        <div className="flex items-center justify-between pb-1 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-600" />
              Key Metrics Overview
            </h2>
            {selectedPaymentMode && (
              <div className="flex items-center gap-1.5 bg-blue-50 text-blue-800 border border-blue-200 px-2.5 py-0.5 rounded-full text-[11px] font-bold animate-in fade-in">
                <span>Filtered by <strong className="text-blue-900">{selectedPaymentMode}</strong></span>
                <button
                  onClick={() => setSelectedPaymentMode(null)}
                  className="p-0.5 hover:bg-blue-200 rounded-full transition-colors cursor-pointer text-blue-700 hover:text-blue-900"
                  title="Clear Filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Show Only Pending Toggle */}
            <button
              type="button"
              onClick={() => {
                const nextVal = !showOnlyPending;
                setShowOnlyPending(nextVal);
                if (nextVal) {
                  const elem = document.getElementById('outstanding-bills-aging-section');
                  if (elem) {
                    elem.scrollIntoView({ behavior: 'smooth' });
                  }
                }
              }}
              className={`text-[11px] font-extrabold px-3 py-1 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer border ${
                showOnlyPending
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs ring-2 ring-amber-500/20'
                  : 'bg-white text-slate-700 border-[#E5DFD5] hover:bg-amber-50 hover:text-amber-800'
              }`}
              title="Isolate list to show only pending bills requiring active collection efforts"
            >
              <Clock className={`w-3.5 h-3.5 ${showOnlyPending ? 'text-white' : 'text-amber-600'}`} />
              <span>Show Only Pending</span>
              {showOnlyPending && <span className="w-2 h-2 rounded-full bg-white animate-pulse" />}
            </button>

            {/* Timeframe & Compare Prev Controls */}
            <div className="flex items-center gap-1 bg-[#FAF6F0] p-1 rounded-xl border border-[#E5DFD5] shadow-2xs">
              <select
                value={paymentTimeframe}
                onChange={(e) => setPaymentTimeframe(e.target.value as any)}
                className="text-[11px] font-extrabold text-slate-700 bg-transparent px-1.5 py-0.5 outline-none cursor-pointer"
                title="Filter metrics timeframe"
              >
                <option value="all">All Time</option>
                <option value="30days">Last 30 Days</option>
                <option value="quarter">Last Quarter</option>
                <option value="year">This Year</option>
              </select>

              <button
                type="button"
                onClick={() => setCompareWithPrevious(!compareWithPrevious)}
                className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer ${
                  compareWithPrevious
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 border border-[#E5DFD5] hover:bg-slate-50'
                }`}
                title="Toggle comparison with previous timeframe period"
              >
                {compareWithPrevious ? <ArrowUpRight className="w-3.5 h-3.5 text-white" /> : <ArrowUpRight className="w-3.5 h-3.5 text-blue-600" />}
                <span>Compare Prev</span>
              </button>
            </div>

            {/* Download Report Button */}
            <button
              type="button"
              onClick={() => {
                exportMonthlySalesAccountingCSV(
                  locationFilteredBills,
                  paymentTimeframe === 'all' ? 'All_Time' : paymentTimeframe === '30days' ? 'Last_30_Days' : paymentTimeframe === 'quarter' ? 'Last_Quarter' : new Date().getFullYear()
                );
                notifyInvoicePrint(
                  'Sales Accounting Report CSV',
                  `Exported monthly sales accounting data (${locationFilteredBills.length} records) for accounting audit`
                );
              }}
              className="text-[11px] font-black px-3 py-1 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer border border-emerald-500"
              title="Download detailed monthly sales, revenue & profit data as CSV for accounting purposes"
            >
              <Download className="w-3.5 h-3.5 text-white" />
              <span>Download Report (CSV)</span>
            </button>

            {/* Monthly Growth Trend Indicator */}
            <div
              className={`text-[11px] font-extrabold px-3 py-1 rounded-xl transition-all flex items-center gap-1.5 border shadow-2xs ${
                monthlyGrowthMetrics.isUp
                  ? 'bg-emerald-50/90 text-emerald-900 border-emerald-200/90'
                  : 'bg-rose-50/90 text-rose-900 border-rose-200/90'
              }`}
              title={`Monthly Total Bill Value: ${monthlyGrowthMetrics.curMonthName} (${formatCurrency(monthlyGrowthMetrics.curMonthTotal)}) vs ${monthlyGrowthMetrics.prevMonthName} (${formatCurrency(monthlyGrowthMetrics.prevMonthTotal)})`}
            >
              <TrendingUp className={`w-3.5 h-3.5 ${monthlyGrowthMetrics.isUp ? 'text-emerald-600' : 'text-rose-600'}`} />
              <span className="text-slate-600 font-bold hidden sm:inline">Monthly Growth:</span>
              <span className={`inline-flex items-center gap-0.5 font-black ${monthlyGrowthMetrics.isUp ? 'text-emerald-700' : 'text-rose-700'}`}>
                {monthlyGrowthMetrics.isUp ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                {monthlyGrowthMetrics.text}
              </span>
              <span className="text-[10px] font-medium text-slate-500 hidden md:inline">
                ({monthlyGrowthMetrics.curMonthName} vs {monthlyGrowthMetrics.prevMonthName})
              </span>
            </div>

            <span className="text-[10px] font-extrabold text-slate-600 bg-[#FAF6F0] px-2.5 py-1 rounded-full border border-[#E5DFD5]">
              {selectedPaymentMode ? `Mode: ${selectedPaymentMode}` : 'Real-Time Financial Indicators'}
            </span>
          </div>
        </div>

        {isLoading || isCalculating ? (
          <KeyMetricsSkeleton />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {/* Card 1: Total Revenue */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.05, ease: 'easeOut' }}
              whileHover={{ y: -4, boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)" }}
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('nlq_apply_filters', {
                    detail: {
                      paymentStatus: 'all',
                      datePreset: paymentTimeframe === '30days' ? 'last_month' : paymentTimeframe === 'quarter' ? 'this_fy' : 'all',
                    },
                  })
                );
                onNavigateTab('bills');
              }}
              title="Click to drill down into Bills List with date filters pre-applied"
              className={`bg-white rounded-xl p-4.5 border transition-all shadow-2xs flex flex-col justify-between cursor-pointer hover:border-emerald-400 group ${
                selectedPaymentMode ? 'border-blue-300 ring-2 ring-blue-500/10' : 'border-[#E6E1DA]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider group-hover:text-emerald-700 transition-colors">
                    {selectedPaymentMode ? `${selectedPaymentMode} Revenue` : 'Total Revenue'}
                  </span>
                  <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100 group-hover:bg-emerald-600 group-hover:text-white transition-all">
                    <Wallet className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 tracking-tight">
                  {formatCurrency(displayRevenue)}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#F2ECE3] flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-500 group-hover:text-emerald-800 transition-colors flex items-center gap-1">
                  <span>Drill into Bills</span>
                  <ArrowRight className="w-3 h-3 text-emerald-600 group-hover:translate-x-0.5 transition-transform" />
                </span>
                {compareWithPrevious ? (
                  <span className={`font-bold px-2 py-0.5 rounded-md flex items-center gap-0.5 border ${
                    metricVariances.revenue.isUp
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                      : 'text-rose-700 bg-rose-50 border-rose-100'
                  }`}>
                    {metricVariances.revenue.isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {metricVariances.revenue.text} {metricVariances.label}
                  </span>
                ) : (
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-0.5 border border-emerald-100">
                    <ArrowUpRight className="w-3 h-3" /> {selectedPaymentMode ? 'Filtered' : '+12.5% YoY'}
                  </span>
                )}
              </div>
            </motion.div>

            {/* Card 2: Outstanding Receivables */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.12, ease: 'easeOut' }}
              whileHover={{ y: -4, boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)" }}
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('nlq_apply_filters', {
                    detail: {
                      paymentStatus: 'unpaid',
                    },
                  })
                );
                onNavigateTab('bills');
              }}
              title="Click to drill down into Unpaid / Overdue Bills in Bills List"
              className={`bg-white rounded-xl p-4.5 border transition-all shadow-2xs flex flex-col justify-between cursor-pointer hover:border-amber-400 group ${
                showOnlyPending
                  ? 'border-amber-400 ring-2 ring-amber-500/25 bg-gradient-to-b from-amber-50/40 to-white shadow-md'
                  : selectedPaymentMode ? 'border-amber-300 ring-2 ring-amber-500/10' : 'border-[#E6E1DA]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 group-hover:text-amber-800 transition-colors">
                    Outstanding Receivables
                    {showOnlyPending && (
                      <span className="px-1.5 py-0.5 text-[9px] font-black bg-amber-500 text-white rounded-md uppercase">
                        Pending Only
                      </span>
                    )}
                  </span>
                  <div className={`p-2 rounded-xl border transition-colors ${showOnlyPending ? 'bg-amber-500 text-white border-amber-600' : 'bg-amber-50 text-amber-700 border-amber-100 group-hover:bg-amber-500 group-hover:text-white'}`}>
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 tracking-tight">
                  {formatCurrency(displayOverdueAmount)}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#F2ECE3] flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-500 group-hover:text-amber-900 transition-colors flex items-center gap-1">
                  <span>View {displayOverdueBills.length} Unpaid</span>
                  <ArrowRight className="w-3 h-3 text-amber-600 group-hover:translate-x-0.5 transition-transform" />
                </span>
                {compareWithPrevious ? (
                  <span className={`font-bold px-2 py-0.5 rounded-md flex items-center gap-0.5 border ${
                    metricVariances.overdue.pct <= 0
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                      : 'text-amber-700 bg-amber-50 border-amber-100'
                  }`}>
                    {metricVariances.overdue.pct <= 0 ? <ArrowDownRight className="w-3 h-3" /> : <ArrowUpRight className="w-3 h-3" />}
                    {metricVariances.overdue.text} {metricVariances.label}
                  </span>
                ) : (
                  <span className={`font-bold px-2 py-0.5 rounded-md border ${showOnlyPending ? 'bg-amber-600 text-white border-amber-700' : 'text-amber-700 bg-amber-50 border-amber-100'}`}>
                    {showOnlyPending ? 'Active Filter' : 'Collection Due'}
                  </span>
                )}
              </div>
            </motion.div>

            {/* Card 3: Total Expenses */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.19, ease: 'easeOut' }}
              whileHover={{ y: -4, boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)" }}
              onClick={() => {
                onNavigateTab('expenses-ca');
              }}
              title="Click to drill down into Expense & CA Hub"
              className={`bg-white rounded-xl p-4.5 border transition-all shadow-2xs flex flex-col justify-between cursor-pointer hover:border-rose-400 group ${
                selectedPaymentMode ? 'border-rose-300 ring-2 ring-rose-500/10' : 'border-[#E6E1DA]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider group-hover:text-rose-700 transition-colors">
                    Total Expenses
                  </span>
                  <div className="p-2 bg-rose-50 text-rose-700 rounded-xl border border-rose-100 group-hover:bg-rose-600 group-hover:text-white transition-all">
                    <ReceiptIndianRupee className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 tracking-tight">
                  {formatCurrency(displayExpenses, { symbol: '₹' })}
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#F2ECE3] flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-500 group-hover:text-rose-800 transition-colors flex items-center gap-1">
                  <span>Drill into Expenses</span>
                  <ArrowRight className="w-3 h-3 text-rose-600 group-hover:translate-x-0.5 transition-transform" />
                </span>
                {compareWithPrevious ? (
                  <span className={`font-bold px-2 py-0.5 rounded-md flex items-center gap-0.5 border ${
                    metricVariances.expenses.pct <= 0
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                      : 'text-rose-700 bg-rose-50 border-rose-100'
                  }`}>
                    {metricVariances.expenses.pct <= 0 ? <ArrowDownRight className="w-3 h-3 text-emerald-600" /> : <ArrowUpRight className="w-3 h-3 text-rose-600" />}
                    {metricVariances.expenses.text} {metricVariances.label}
                  </span>
                ) : (
                  <span className="font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                    {selectedPaymentMode ? 'Filtered Cost' : '-3.1% Cost Control'}
                  </span>
                )}
              </div>
            </motion.div>

            {/* Card 4: Active Recurring Contracts */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.26, ease: 'easeOut' }}
              whileHover={{ y: -4, boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)" }}
              onClick={() => {
                onNavigateTab('recurring');
              }}
              title="Click to drill down into Recurring Contracts"
              className={`bg-white rounded-xl p-4.5 border transition-all shadow-2xs flex flex-col justify-between cursor-pointer hover:border-blue-400 group ${
                selectedPaymentMode ? 'border-blue-300 ring-2 ring-blue-500/10' : 'border-[#E6E1DA]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider group-hover:text-blue-700 transition-colors">
                    Active Recurring Contracts
                  </span>
                  <div className="p-2 bg-blue-50 text-blue-700 rounded-xl border border-blue-100 group-hover:bg-blue-600 group-hover:text-white transition-all">
                    <Repeat className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black text-slate-900 tracking-tight">
                  {displayActiveRecurringCount} <span className="text-sm font-bold text-slate-500">Contracts</span>
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[#F2ECE3] flex items-center justify-between text-[11px]">
                <span className="font-bold text-slate-500 group-hover:text-blue-800 transition-colors flex items-center gap-1">
                  <span>Drill into Contracts</span>
                  <ArrowRight className="w-3 h-3 text-blue-600 group-hover:translate-x-0.5 transition-transform" />
                </span>
                {compareWithPrevious ? (
                  <span className={`font-bold px-2 py-0.5 rounded-md flex items-center gap-0.5 border ${
                    metricVariances.recurring.isUp
                      ? 'text-emerald-700 bg-emerald-50 border-emerald-100'
                      : 'text-rose-700 bg-rose-50 border-rose-100'
                  }`}>
                    {metricVariances.recurring.isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {metricVariances.recurring.text} {metricVariances.label}
                  </span>
                ) : (
                  <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 flex items-center gap-0.5">
                    <ArrowUpRight className="w-3 h-3" /> Active
                  </span>
                )}
              </div>
            </motion.div>

            {/* Card 5: Payment Modes Distribution (Mini Donut Chart) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.33, ease: 'easeOut' }}
              whileHover={{ y: -4, boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.08), 0 8px 10px -6px rgba(0, 0, 0, 0.04)" }}
              className={`bg-white rounded-xl p-4 border transition-all shadow-2xs flex flex-col justify-between ${
                selectedPaymentMode ? 'border-blue-400 ring-2 ring-blue-500/20 shadow-md' : 'border-[#E6E1DA]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1.5 flex-wrap">
                  <span className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <PieChartIcon className="w-3.5 h-3.5 text-blue-600" />
                    Payment Modes
                  </span>
                  <div className="flex items-center gap-1">
                    <select
                      value={paymentTimeframe}
                      onChange={(e) => setPaymentTimeframe(e.target.value as any)}
                      onClick={(e) => e.stopPropagation()}
                      className="text-[10px] font-bold text-slate-700 bg-[#FAF6F0] hover:bg-[#F2ECE3] border border-[#E5DFD5] rounded-lg px-1.5 py-0.5 outline-none cursor-pointer transition-colors shadow-2xs"
                      title="Filter distribution by timeframe"
                    >
                      <option value="all">All Time</option>
                      <option value="30days">Last 30 Days</option>
                      <option value="quarter">Last Quarter</option>
                      <option value="year">This Year</option>
                    </select>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCompareWithPrevious(!compareWithPrevious);
                      }}
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-lg border transition-all cursor-pointer ${
                        compareWithPrevious
                          ? 'bg-blue-600 text-white border-blue-700 shadow-2xs'
                          : 'bg-[#FAF6F0] text-slate-600 border-[#E5DFD5] hover:bg-[#F2ECE3]'
                      }`}
                      title="Toggle comparison with previous timeframe period"
                    >
                      Compare
                    </button>

                    {selectedPaymentMode ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedPaymentMode(null);
                        }}
                        className="text-[10px] font-extrabold text-blue-700 bg-blue-100 hover:bg-blue-200 px-1.5 py-0.5 rounded-md border border-blue-300 flex items-center gap-0.5 transition-colors cursor-pointer"
                        title="Reset Filter"
                      >
                        Reset <X className="w-3 h-3" />
                      </button>
                    ) : (
                      <span className="text-[10px] font-extrabold text-slate-600 bg-[#FAF6F0] px-1.5 py-0.5 rounded-md border border-[#E5DFD5]">
                        {paymentModeDistribution.isSample ? 'Distribution' : formatCurrency(paymentModeDistribution.total)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Mini Donut Chart & Legend */}
                <div className="flex items-center justify-between gap-1 my-1">
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.5, ease: 'easeOut', delay: 0.1 }}
                    className="w-20 h-20 shrink-0 relative"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsPieChart>
                        <Pie
                          data={paymentModeDistribution.data}
                          cx="50%"
                          cy="50%"
                          innerRadius={20}
                          outerRadius={36}
                          paddingAngle={3}
                          dataKey="value"
                          isAnimationActive={true}
                          animationBegin={100}
                          animationDuration={800}
                          animationEasing="ease-out"
                          onClick={(entry: any) => {
                            if (entry && entry.name) {
                              setSelectedPaymentMode((prev) => (prev === entry.name ? null : entry.name));
                            }
                          }}
                        >
                          {paymentModeDistribution.data.map((entry, index) => {
                            const isSelected = selectedPaymentMode === entry.name;
                            const isDimmed = selectedPaymentMode !== null && !isSelected;
                            return (
                              <Cell
                                key={`cell-${index}`}
                                fill={entry.color}
                                stroke={isSelected ? '#0F172A' : '#ffffff'}
                                strokeWidth={isSelected ? 3 : 1.5}
                                opacity={isDimmed ? 0.35 : 1}
                                className="cursor-pointer transition-all duration-200 hover:opacity-80"
                              />
                            );
                          })}
                        </Pie>
                        <RechartsTooltip content={<CustomDonutTooltip />} />
                      </RechartsPieChart>
                    </ResponsiveContainer>
                  </motion.div>

                  <div className="flex-1 space-y-1 pl-1">
                    {paymentModeDistribution.data.slice(0, 4).map((item) => {
                      const isSelected = selectedPaymentMode === item.name;
                      return (
                        <button
                          key={item.name}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPaymentMode((prev) => (prev === item.name ? null : item.name));
                          }}
                          className={`w-full flex items-center justify-between text-[10px] px-1.5 py-0.5 rounded transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-blue-100/90 text-blue-900 border border-blue-300 font-extrabold shadow-2xs'
                              : selectedPaymentMode !== null
                              ? 'opacity-50 hover:opacity-100 hover:bg-slate-100 text-slate-600'
                              : 'hover:bg-slate-100 text-slate-700 font-medium'
                          }`}
                          title={`Click to filter Key Metrics by ${item.name}`}
                        >
                          <div className="flex items-center gap-1 truncate max-w-[80px]">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }}></span>
                            <span className="truncate">{item.name.split(' ')[0]}</span>
                          </div>
                          <span className={`font-bold px-1.5 py-0.2 rounded border ${item.badgeBg}`}>
                            {item.value}%
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-[#F2ECE3] flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-500">
                  {selectedPaymentMode ? `Filtering: ${selectedPaymentMode}` : 'Click segment to filter'}
                </span>
                <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100 flex items-center gap-0.5">
                  <QrCode className="w-3 h-3 text-blue-600" /> Real-Time
                </span>
              </div>
            </motion.div>
          </div>
        )}

        {/* QUICK ACTIONS HORIZONTAL TOOLBAR BELOW KEY METRICS */}
        <div className="bg-[#FAF7F2] border border-[#E6E1DA] rounded-xl p-3.5 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 text-amber-800 rounded-lg border border-amber-200/80 shrink-0">
              <Sparkles className="w-4 h-4 text-amber-600" />
            </div>
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Quick Actions
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Instant shortcuts for billing, expense tracking & recurring contracts
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onNewBill}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-extrabold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Quick Bill</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCashExpenseModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-extrabold text-amber-900 bg-amber-50 hover:bg-amber-100 active:scale-98 border border-amber-300/80 rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <Wallet className="w-4 h-4 text-amber-600" />
              <span>Log Cash Expense</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPartySearchModal(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-extrabold text-indigo-900 bg-indigo-50 hover:bg-indigo-100 active:scale-98 border border-indigo-300/80 rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-indigo-600" />
              <span>Quick Party Search</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('expenses')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-[#F3EFE8] active:scale-98 border border-[#DFD8CC] rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <ReceiptIndianRupee className="w-4 h-4 text-rose-600" />
              <span>Record Expense</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('recurring')}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-[#F3EFE8] active:scale-98 border border-[#DFD8CC] rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <Repeat className="w-4 h-4 text-blue-600" />
              <span>Generate Recurring</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateDashboardPdf}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-white bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 active:scale-98 rounded-xl shadow-xs transition-all cursor-pointer"
              title="Generate comprehensive PDF report summarizing Outstanding Bills, Revenue vs Cost chart, and Tax Liability data"
            >
              <Printer className="w-4 h-4 text-emerald-100" />
              <span>Generate PDF Report</span>
            </button>
          </div>
        </div>
      </section>

      {/* Informational Banner on Excel / Screenshot Upload */}
      <div className="bg-white rounded-xl p-5 text-slate-900 shadow-2xs border border-[#E6E1DA] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold border border-blue-200/80">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel Sheet & Screenshot Analysis Ready</span>
          </div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
            Automated Excel Billing & Ledger Management
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
            Have existing Excel bill files or screenshots? Drop them directly into our Excel Importer tool below or chat with AI Copilot.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenUploadHelp}
            className="px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all shadow-2xs cursor-pointer"
          >
            How to Upload?
          </button>
          <button
            onClick={() => onNavigateTab('importer')}
            className="px-3.5 py-2 text-xs font-semibold bg-[#F3EFE8] hover:bg-[#EAE4DA] text-slate-800 border border-[#DDD6C9] rounded-xl transition-all cursor-pointer"
          >
            Drop Excel File
          </button>
        </div>
      </div>

      {/* Location / City Filter Bar */}
      <div className="bg-white text-slate-900 p-4.5 rounded-xl shadow-2xs border border-[#E6E1DA] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-xl text-blue-600">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-extrabold tracking-wider uppercase text-slate-800">
                City / Location Filter
              </h2>
              {selectedLocation !== 'all' && (
                <span className="px-2 py-0.5 text-[10px] font-extrabold bg-blue-600 text-white rounded-full uppercase tracking-wider">
                  Active: {selectedLocation}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedLocation === 'all'
                ? 'Filter outstanding, pending orders, and accounts by city (e.g., Valsad)'
                : `Showing all accounts, outstanding balances, and pending orders specifically for ${selectedLocation}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="bg-[#FAF8F5] text-slate-800 font-bold text-xs border border-[#DFD8CC] rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer w-full sm:w-auto"
          >
            <option value="all">🌐 All Locations (Show Everything)</option>
            {availableLocations.map((loc) => (
              <option key={loc} value={loc}>
                📍 {loc} Accounts & Bills
              </option>
            ))}
          </select>
          {selectedLocation !== 'all' && (
            <button
              onClick={() => setSelectedLocation('all')}
              className="text-xs text-blue-600 hover:text-blue-800 font-bold underline px-2 cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Analytics & Sales Date Range Picker Control Bar */}
      <div className="bg-white rounded-xl p-4.5 border border-slate-200/90 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl border border-blue-100">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-900">
                  Dashboard Analytics Date Range Picker
                </h2>
                <span className="px-2.5 py-0.5 text-[10px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200/60 rounded-full flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-blue-500" />
                  {dateAndLocationFilteredBills.length} Bills in Selected Range
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Select custom start and end dates to dynamically update sales trend charts and financial KPIs
              </p>
            </div>
          </div>

          {/* Presets */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto self-start lg:self-auto">
            {[
              { id: '7', label: 'Last 7 Days' },
              { id: '14', label: 'Last 14 Days' },
              { id: '30', label: 'Last 30 Days' },
              { id: 'month', label: 'This Month' },
              { id: 'all', label: 'All Time' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActiveDatePreset(p.id as any);
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const endStr = getTodayStr();
                  let startD = new Date(today);

                  if (p.id === '7') startD.setDate(today.getDate() - 6);
                  else if (p.id === '14') startD.setDate(today.getDate() - 13);
                  else if (p.id === '30') startD.setDate(today.getDate() - 29);
                  else if (p.id === 'month') startD = new Date(today.getFullYear(), today.getMonth(), 1);
                  else if (p.id === 'all') {
                    if (bills.length > 0) {
                      const sorted = [...bills].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
                      if (sorted[0]?.date) startD = new Date(sorted[0].date);
                    } else startD.setDate(today.getDate() - 29);
                  }

                  const startStr = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}-${String(startD.getDate()).padStart(2, '0')}`;
                  setStartDate(startStr);
                  setEndDate(endStr);
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  activeDatePreset === p.id
                    ? 'bg-white text-blue-700 shadow-2xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Inputs & Selected Metrics Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-600">Start Date:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setActiveDatePreset('custom');
              }}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
            <span className="font-bold text-slate-400">to</span>
            <span className="font-bold text-slate-600">End Date:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setActiveDatePreset('custom');
              }}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-3 text-slate-600 text-xs flex-wrap">
            <div className="bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-100 font-medium">
              Sales Revenue: <span className="font-black text-emerald-700">{formatCurrency(rangeRevenue)}</span>
            </div>
            <div className="bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100 font-medium">
              Net Profit: <span className="font-black text-blue-700">{formatCurrency(rangeProfit)}</span>
            </div>
            <button
              type="button"
              onClick={handleGenerateDashboardPdf}
              className="px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-extrabold rounded-xl transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer border border-amber-600"
              title="Download Executive PDF Summary Report"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400" />
              <span>PDF Summary Report</span>
            </button>
          </div>
        </div>
      </div>

      {/* EXECUTIVE WORKSPACE NAVIGATION TABS */}
      <div className="bg-[#FAF7F2] rounded-xl p-2 text-slate-800 shadow-2xs border border-[#E2DDD3] flex items-center justify-between gap-2 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveDashboardTab('overview')}
            className={`px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeDashboardTab === 'overview'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#EAE3D8]'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-blue-400" />
            <span>📊 Financial & Executive Overview</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab('receivables')}
            className={`px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeDashboardTab === 'receivables'
                ? 'bg-amber-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#EAE3D8]'
            }`}
          >
            <Wallet className="w-4 h-4 text-amber-300" />
            <span>💳 Receivables & Follow-ups</span>
            {overdueClientBills.length > 0 && (
              <span className="px-2 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800 font-extrabold">
                {overdueClientBills.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab('inventory')}
            className={`px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeDashboardTab === 'inventory'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#EAE3D8]'
            }`}
          >
            <PackageCheck className="w-4 h-4 text-teal-300" />
            <span>📦 Stock & Market Rates</span>
            {inventory.filter((i) => i.stockQty <= (i.reorderThreshold || 10)).length > 0 && (
              <span className="px-2 py-0.2 rounded-full text-[10px] bg-rose-600 text-white font-extrabold">
                {inventory.filter((i) => i.stockQty <= (i.reorderThreshold || 10)).length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab('operations')}
            className={`px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeDashboardTab === 'operations'
                ? 'bg-purple-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#EAE3D8]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 text-purple-300" />
            <span>📝 Tasks & Operations</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDashboardTab('timeline')}
            className={`px-4 py-2.5 rounded-xl font-extrabold text-xs transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              activeDashboardTab === 'timeline'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-[#EAE3D8]'
            }`}
          >
            <Clock className="w-4 h-4 text-indigo-300" />
            <span>⏱️ Delivery & Order Timeline</span>
          </button>
        </div>

        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 pr-2 shrink-0">
          <Sparkles className="w-4 h-4 text-[#C87D4B] shrink-0" />
          <span className="font-semibold text-[11px]">Jainam ERP • By JCA Services</span>
        </div>
      </div>

      {/* TAB 1: EXECUTIVE OVERVIEW */}
      {activeDashboardTab === 'overview' && (
        <div className="space-y-8">
          {/* Upcoming Bill Due Dates Notification Banner */}
          <UpcomingDueDatesIndicator bills={locationFilteredBills} onNavigateTab={onNavigateTab} />

          {/* DEDICATED FEATURE FAMILY WORKSPACES LAUNCHPAD */}
          <section className="space-y-3">
            <div className="flex items-center justify-between pb-1 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-indigo-600" />
                  <span>Feature Family Workspaces</span>
                </h2>
                <span className="text-xs text-slate-400 font-medium hidden sm:inline">
                  · Dedicated full-screen workspaces for focused operations
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {/* Workspace 1: Sales & Revenue */}
              <div
                onClick={() => onNavigateTab('bills')}
                className="bg-white rounded-xl p-4 border border-slate-200/90 hover:border-indigo-400 shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black tracking-wider text-indigo-600 uppercase">
                      Revenue Engine
                    </span>
                    <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <ReceiptIndianRupee className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors">
                    Invoices & Delivery Challans
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>{bills.length} Invoices</span>
                    <span aria-hidden="true">·</span>
                    <span className={overdueBillsCount > 0 ? 'text-rose-600 font-bold' : ''}>
                      {overdueBillsCount} Overdue
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>A4/A5 Print</span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-indigo-600 group-hover:text-indigo-800">
                  <span>Open Billing Register</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Workspace 2: CRM & Ledgers */}
              <div
                onClick={() => onNavigateTab('client-ledgers')}
                className="bg-white rounded-xl p-4 border border-slate-200/90 hover:border-amber-400 shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black tracking-wider text-amber-700 uppercase">
                      CRM & Accounts
                    </span>
                    <div className="p-2 bg-amber-50 text-amber-700 rounded-lg group-hover:bg-amber-600 group-hover:text-white transition-colors">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-amber-700 transition-colors">
                    Customer & Supplier Ledgers
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>{parties.filter((p) => p.type === 'customer').length} Clients</span>
                    <span aria-hidden="true">·</span>
                    <span>{parties.filter((p) => p.type === 'manufacturer').length} Suppliers</span>
                    <span aria-hidden="true">·</span>
                    <span>Statements</span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-amber-700 group-hover:text-amber-900">
                  <span>Open Ledgers & Statements</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Workspace 3: Collections & WhatsApp Engine */}
              <div
                onClick={() => onNavigateTab('followups')}
                className="bg-white rounded-xl p-4 border border-slate-200/90 hover:border-emerald-400 shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black tracking-wider text-emerald-700 uppercase">
                      Collections Engine
                    </span>
                    <div className="p-2 bg-emerald-50 text-emerald-700 rounded-lg group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-emerald-700 transition-colors">
                    Follow-Up Hub & WhatsApp Queue
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span className="text-emerald-700 font-bold">{pendingFollowupsCount || 0} Follow-ups</span>
                    <span aria-hidden="true">·</span>
                    <span>1-Click WhatsApp</span>
                    <span aria-hidden="true">·</span>
                    <span>Scheduled Queue</span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-emerald-700 group-hover:text-emerald-900">
                  <span>Open Follow-Up Engine</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Workspace 4: Treasury & Banking */}
              <div
                onClick={() => onNavigateTab('bank-reconciliation')}
                className="bg-white rounded-xl p-4 border border-slate-200/90 hover:border-blue-400 shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black tracking-wider text-blue-700 uppercase">
                      Treasury & Banking
                    </span>
                    <div className="p-2 bg-blue-50 text-blue-700 rounded-lg group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <Building2 className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-blue-700 transition-colors">
                    Bank Reconciliation & CA Expenses
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>PDF/CSV Importer</span>
                    <span aria-hidden="true">·</span>
                    <span>Smart Rules</span>
                    <span aria-hidden="true">·</span>
                    <span>Petty Cash</span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-blue-700 group-hover:text-blue-900">
                  <span>Open Treasury & Banking</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Workspace 5: Inventory & Artworks */}
              <div
                onClick={() => onNavigateTab('inventory')}
                className="bg-white rounded-xl p-4 border border-slate-200/90 hover:border-teal-400 shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black tracking-wider text-teal-700 uppercase">
                      Manufacturing
                    </span>
                    <div className="p-2 bg-teal-50 text-teal-700 rounded-lg group-hover:bg-teal-600 group-hover:text-white transition-colors">
                      <Package className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-teal-700 transition-colors">
                    Stock Inventory & Cylinder Dyes
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>{inventory.length} Tracked Items</span>
                    <span aria-hidden="true">·</span>
                    <span className={lowStockItemsCount > 0 ? 'text-amber-600 font-bold' : ''}>
                      {lowStockItemsCount} Low Stock
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Artwork CDR</span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-teal-700 group-hover:text-teal-900">
                  <span>Open Inventory & Factory</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>

              {/* Workspace 6: Administration & Security */}
              <div
                onClick={() => onNavigateTab('sqlite-costing')}
                className="bg-white rounded-xl p-4 border border-slate-200/90 hover:border-purple-400 shadow-2xs hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-black tracking-wider text-purple-700 uppercase">
                      Governance & Safety
                    </span>
                    <div className="p-2 bg-purple-50 text-purple-700 rounded-lg group-hover:bg-purple-600 group-hover:text-white transition-colors">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 group-hover:text-purple-700 transition-colors">
                    Admin Hub, RBAC & SQLite Costing
                  </h3>
                  <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                    <span>Role Matrices</span>
                    <span aria-hidden="true">·</span>
                    <span>Audit Trail</span>
                    <span aria-hidden="true">·</span>
                    <span>1-Click Snapshots</span>
                  </div>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-purple-700 group-hover:text-purple-900">
                  <span>Open Platform & Database</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          </section>

          {/* DRAGGABLE & CUSTOMIZABLE WIDGETS MANAGER */}
          <DashboardWidgetLayoutManager
            renderWidget={(widgetId: WidgetId) => {
              switch (widgetId) {
                case 'quick_actions':
                  return (
                    <div className="p-3.5 bg-[#FAF7F2]">
                      <QuickActionsPanel
                        onNavigateTab={onNavigateTab}
                        onNewBill={onNewBill}
                        onOpenCalculator={onOpenCalculator}
                        onOpenAIAssistant={onOpenAIAssistant}
                        onOpenGSTChecker={onOpenGSTChecker}
                        onOpenPaymentQR={onOpenPaymentQR}
                        onOpenPartySearch={() => setShowPartySearchModal(true)}
                        onOpenCashExpense={() => setShowCashExpenseModal(true)}
                        onGenerateBillsFromTemplates={onGenerateBillsFromTemplates}
                        recurringBills={recurringBills}
                        pendingFollowupsCount={pendingFollowupsCount}
                      />
                    </div>
                  );

                case 'monthly_revenue_profit_trend':
                  return (
                    <div id="monthly-revenue-profit-trend-section">
                      <MonthlyRevenueProfitTrendChart
                        bills={locationFilteredBills}
                        expenses={expenses}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                      />
                    </div>
                  );

                case 'weekly_sales_expenses':
                  return (
                    <div id="weekly-sales-expenses-section">
                      <WeeklySalesVsExpensesChart
                        bills={locationFilteredBills}
                        expenses={expenses}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                        onNewBill={onNewBill}
                      />
                    </div>
                  );

                case 'liquid_cash':
                  return (
                    <div id="liquid-cash-widget-section">
                      <LiquidCashWidget
                        bills={locationFilteredBills}
                        parties={parties}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                      />
                    </div>
                  );

                case 'sales_trend_projection':
                  return (
                    <div id="sales-trend-projection-section">
                      <SalesTrendProjectionWidget
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                      />
                    </div>
                  );

                case 'monthly_profit_trend':
                  return (
                    <div id="monthly-profit-trend-section">
                      <MonthlyProfitTrendLineChart
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                      />
                    </div>
                  );

                case 'net_profit_trend':
                  return (
                    <div id="net-profit-trend-section">
                      <NetProfitTrendChart
                        bills={bills}
                        startDate={startDate}
                        endDate={endDate}
                        onDateChange={(start, end) => {
                          setStartDate(start);
                          setEndDate(end);
                          setActiveDatePreset('custom');
                        }}
                        onNavigateTab={onNavigateTab}
                      />
                    </div>
                  );

                case 'monthly_sales_analysis':
                  return (
                    <div id="monthly-sales-analysis-section">
                      <MonthlySalesAnalysisChart
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                      />
                    </div>
                  );

                case 'outstanding_bills':
                  return (
                    <div id="outstanding-bills-aging-section">
                      <OutstandingBillsAgingCard
                        bills={locationFilteredBills}
                        parties={parties}
                        onNavigateTab={onNavigateTab}
                        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
                        onSelectBill={onSelectBill}
                        showOnlyPending={showOnlyPending}
                        onToggleShowOnlyPending={(val) => setShowOnlyPending(val)}
                      />
                    </div>
                  );

                case 'debt_aging_report':
                  return (
                    <div id="debt-aging-report-section">
                      <DebtAgingReportWidget
                        bills={locationFilteredBills}
                        parties={parties}
                        onNavigateTab={onNavigateTab}
                        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
                        onSelectBill={onSelectBill}
                      />
                    </div>
                  );

                case 'predictive_cash_flow':
                  return (
                    <div id="predictive-cash-flow-section">
                      <PredictiveCashFlowVisualizer
                        bills={locationFilteredBills}
                        parties={parties}
                        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
                        onSelectBill={onSelectBill}
                      />
                    </div>
                  );

                case 'revenue_trends':
                  return (
                    <div className="space-y-5 p-3">
                      <MonthlyRevenueProfitTrendChart
                        bills={locationFilteredBills}
                        expenses={expenses}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                      />
                      <WeeklySalesVsExpensesChart
                        bills={locationFilteredBills}
                        expenses={expenses}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                        onNewBill={onNewBill}
                      />
                      <MonthlySalesAnalysisChart
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                        onSelectBill={onSelectBill}
                      />
                      <NetProfitTrendChart
                        bills={bills}
                        startDate={startDate}
                        endDate={endDate}
                        onDateChange={(start, end) => {
                          setStartDate(start);
                          setEndDate(end);
                          setActiveDatePreset('custom');
                        }}
                        onNavigateTab={onNavigateTab}
                      />
                      <DailySalesTrendChart
                        bills={dateAndLocationFilteredBills}
                        startDate={startDate}
                        endDate={endDate}
                        onDateChange={(start, end) => {
                          setStartDate(start);
                          setEndDate(end);
                          setActiveDatePreset('custom');
                        }}
                      />
                      <FyRevenueVsCostBarChart
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                      />
                      <ProfitMarginTrendChart
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                      />
                      <MonthlyRevenueTrendChart
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                      />
                      <FinancialInsightsChart bills={bills} parties={parties} onOpenCalculator={onOpenCalculator} />
                      <WeeklyProductionLoadChart
                        bills={locationFilteredBills}
                        onSelectBill={onSelectBill}
                        onNavigateTab={onNavigateTab}
                      />
                    </div>
                  );

                case 'cash_flow':
                  return (
                    <CashFlowSnapshotWidget
                      bills={locationFilteredBills}
                      parties={parties}
                      onNavigateTab={onNavigateTab}
                      onOpenPaymentQR={onOpenPaymentQR}
                      onOpenBulkWhatsApp={onOpenBulkWhatsApp}
                      onSelectBill={onSelectBill}
                    />
                  );

                case 'profit_summary':
                  return (
                    <div className="space-y-4 p-3">
                      <div className="bg-white rounded-xl p-4 border border-slate-200/80 flex items-center justify-between flex-wrap gap-4 shadow-xs">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                            <TrendingUp className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Overall Bill Profit Margin</span>
                            <div className="text-lg font-bold text-slate-900 flex items-center gap-2">
                              <span>{formatCurrency(totalProfit)}</span>
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                {totalRevenue > 0 ? `${((totalProfit / totalRevenue) * 100).toFixed(1)}% Avg Margin` : '0%'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            onClick={onNewBill}
                            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors shadow-2xs cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Create New Bill & Costing</span>
                          </button>
                          <button
                            onClick={() => onNavigateTab('bills')}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl transition-colors cursor-pointer"
                          >
                            <span>View All Bills</span>
                            <ArrowUpRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <FyProfitSummaryPanel
                        bills={locationFilteredBills}
                        onNavigateTab={onNavigateTab}
                        onNewBill={onNewBill}
                      />
                    </div>
                  );

                case 'task_overview':
                  return (
                    <div className="space-y-4 p-3">
                      {/* 4 Key Metric Cards Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Card 1: Pending Orders from Clients */}
                        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                Pending Client Orders
                              </span>
                              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                                <Clock className="w-5 h-5" />
                              </div>
                            </div>
                            <div className="mt-3">
                              <div className="text-2xl font-extrabold text-slate-900">
                                {pendingClientOrders.length} <span className="text-sm font-medium text-slate-500">Orders</span>
                              </div>
                              <div className="text-xs font-bold text-blue-700 mt-1">
                                Value: {formatCurrency(totalPendingClientOrdersVal)}
                              </div>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100">
                            Accepted orders awaiting completion
                          </p>
                        </div>

                        {/* Card 2: Pending Payments (Past Due Date) */}
                        <div className="bg-white rounded-2xl p-5 border border-amber-200/80 bg-gradient-to-b from-amber-50/30 to-white shadow-2xs flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider">
                                Pending Payments (Overdue)
                              </span>
                              <div className="p-2.5 bg-amber-100 text-amber-700 rounded-xl">
                                <AlertTriangle className="w-5 h-5" />
                              </div>
                            </div>
                            <div className="mt-3">
                              <div className="text-2xl font-extrabold text-amber-950">
                                {formatCurrency(totalOverdueClientAmount)}
                              </div>
                              <div className="text-xs font-bold text-amber-800 mt-1">
                                {overdueClientBills.length} Bill(s) • {overdueCustomersCount} Customer(s)
                              </div>
                            </div>
                          </div>
                          <p className="text-[11px] text-amber-700 mt-3 pt-2 border-t border-amber-100/60">
                            Total due from bills past due date
                          </p>
                        </div>

                        {/* Card 3: Pending Amounts Payable to Manufacturers */}
                        <div className="bg-white rounded-2xl p-5 border border-rose-200/80 bg-gradient-to-b from-rose-50/20 to-white shadow-2xs flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider">
                                Payable to Manufacturers
                              </span>
                              <div className="p-2.5 bg-rose-100 text-rose-700 rounded-xl">
                                <Wallet className="w-5 h-5" />
                              </div>
                            </div>
                            <div className="mt-3">
                              <div className="text-2xl font-extrabold text-slate-900">
                                {formatCurrency(totalPendingMfgPayable)}
                              </div>
                              <div className="flex items-center gap-3 text-[11px] font-semibold mt-1.5">
                                <span className="text-emerald-700 flex items-center gap-1">
                                  <Building2 className="w-3 h-3" /> GST: {formatCurrency(gstBankPayable)}
                                </span>
                                <span className="text-purple-700 flex items-center gap-1">
                                  <QrCode className="w-3 h-3" /> QR: {formatCurrency(directQrPayable)}
                                </span>
                              </div>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100">
                            Unsettled manufacturer costings
                          </p>
                        </div>

                        {/* Card 4: Pending Orders Placed with Manufacturers */}
                        <div className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-2xs flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                Mfg Orders in Production
                              </span>
                              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                                <Factory className="w-5 h-5" />
                              </div>
                            </div>
                            <div className="mt-3">
                              <div className="text-2xl font-extrabold text-slate-900">
                                {pendingMfgOrders.length} <span className="text-sm font-medium text-slate-500">POs</span>
                              </div>
                              <div className="text-xs font-bold text-blue-700 mt-1">
                                Cost: {formatCurrency(totalPendingMfgOrdersVal)}
                              </div>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-3 pt-2 border-t border-slate-100">
                            Active production given to factories
                          </p>
                        </div>
                      </div>

                      {/* PENDING PAYMENTS (OVERDUE) SUMMARY CALLOUT BOX */}
                      <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-rose-500/10 border-2 border-amber-300/80 rounded-2xl p-5 shadow-2xs space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="p-3 bg-amber-600 text-white rounded-xl shadow-2xs shrink-0">
                              <AlertTriangle className="w-6 h-6" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-base font-black text-slate-900 tracking-tight">
                                  Pending Payments Summary (Past Due Date)
                                </h3>
                                <span className="px-2.5 py-0.5 text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 rounded-full">
                                  {overdueClientBills.length} Invoices Overdue
                                </span>
                              </div>
                              <p className="text-xs text-slate-600 mt-0.5">
                                Calculated sum of total amount due from all customers specifically for bills that have crossed their due date ({overdueCustomersCount} customer accounts)
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {onOpenBulkWhatsApp && overdueClientBills.length > 0 && (
                              <button
                                type="button"
                                onClick={() => onOpenBulkWhatsApp(overdueClientBills.map((b) => b.id))}
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
                              >
                                <MessageSquare className="w-4 h-4" />
                                <span>WhatsApp Overdue Reminders</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setActiveDashboardTab('receivables')}
                              className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 text-xs font-extrabold rounded-xl transition-all border border-slate-300 shadow-2xs cursor-pointer flex items-center gap-1.5"
                            >
                              <span>View Receivables Tab</span>
                              <ArrowUpRight className="w-4 h-4 text-amber-600" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-amber-200/60 text-xs">
                          <div className="bg-white/90 p-3 rounded-xl border border-amber-200/70 space-y-0.5">
                            <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
                              Total Amount Due (Overdue Bills)
                            </span>
                            <span className="text-xl font-extrabold text-amber-950 block">
                              {formatCurrency(totalOverdueClientAmount)}
                            </span>
                            <span className="text-[10px] text-amber-700 font-medium">
                              Strictly for invoices past due date
                            </span>
                          </div>

                          <div className="bg-white/90 p-3 rounded-xl border border-amber-200/70 space-y-0.5">
                            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                              Total Customer Receivables
                            </span>
                            <span className="text-xl font-extrabold text-slate-900 block">
                              {formatCurrency(totalCustomerReceivables)}
                            </span>
                            <span className="text-[10px] text-slate-500 font-medium">
                              All unpaid customer balances
                            </span>
                          </div>

                          <div className="bg-white/90 p-3 rounded-xl border border-amber-200/70 space-y-0.5">
                            <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wider block">
                              Overdue Ratio
                            </span>
                            <span className="text-xl font-extrabold text-rose-700 block">
                              {totalCustomerReceivables > 0
                                ? `${((totalOverdueClientAmount / totalCustomerReceivables) * 100).toFixed(1)}%`
                                : '0%'}
                            </span>
                            <span className="text-[10px] text-slate-500 font-medium">
                              Percentage of total receivables overdue
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );

                case 'pro_tips':
                  return (
                    <ProTipsWidget
                      bills={locationFilteredBills}
                      parties={parties}
                      inventory={inventory}
                      onNavigateTab={onNavigateTab}
                      onOpenBulkWhatsApp={onOpenBulkWhatsApp}
                      onOpenGSTChecker={onOpenGSTChecker}
                      onOpenPaymentQR={onOpenPaymentQR}
                      onOpenBackupSettings={onOpenBackupSettings}
                    />
                  );

                case 'petty_cash':
                  return <DailyPettyCashWidget />;

                case 'recent_activity':
                  return <RecentActivityWidget />;

                default:
                  return null;
              }
            }}
          />

          {/* SECTION 3: RECENT ACTIVITY & LIVE TRANSACTIONS */}
          <section id="recent-activity-section" className="space-y-4 pt-2">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-purple-50 text-purple-600 rounded-xl border border-purple-100">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black uppercase tracking-wider text-slate-900">
                    Recent Activity & Live Transactions
                  </h2>
                  <p className="text-xs text-slate-500">
                    Real-time feed of recent billing records, client transactions, and smart assistant alerts
                  </p>
                </div>
              </div>

              <button
                onClick={() => onNavigateTab('bills')}
                className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <span>View All Invoices ({locationFilteredBills.length})</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Real-time SQLite Relational Costing & Profit Margin Trends Widget */}
            <CostingDashboardWidget
              onOpenSqliteHub={() => onNavigateTab('sqlite-costing')}
              onOpenMigrateModal={onOpenMigrateModal}
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Recent Invoices & Bills Activity Feed */}
              <div className="lg:col-span-2 bg-white rounded-xl p-5 border border-slate-200/80 shadow-sm space-y-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                      <ReceiptIndianRupee className="w-4 h-4 text-blue-600" />
                      Latest Invoices Created & Updated
                    </h3>
                    <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                      Last {recentBills.length} Bills
                    </span>
                  </div>

                  {recentBills.length === 0 ? (
                    <div className="py-10 text-center space-y-2">
                      <FolderOpen className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-600">No Recent Invoices Found</p>
                      <button
                        onClick={onNewBill}
                        className="px-3.5 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-xl cursor-pointer"
                      >
                        Create First Invoice
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {recentBills.map((b) => {
                        const isOverdue = b.customerPaymentStatus === 'overdue' || (b.customerBalanceDue > 0 && getDaysOverdue(b.dueDate) > 0);
                        const isPaid = b.customerPaymentStatus === 'paid' || b.customerBalanceDue <= 0;
                        const isPartial = !isPaid && b.customerPaidAmount > 0;

                        return (
                          <div
                            key={b.id}
                            onClick={() => onSelectBill(b)}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 p-2 rounded-xl transition-all cursor-pointer group"
                          >
                            <div className="flex items-center gap-3">
                              <div className={`p-2.5 rounded-xl text-xs font-extrabold shrink-0 ${
                                isPaid
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                                  : isOverdue
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200/60'
                                  : isPartial
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200/60'
                              }`}>
                                {b.billNo || 'BILL'}
                              </div>

                              <div>
                                <div className="text-xs font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors flex items-center gap-1.5 flex-wrap">
                                  <span>{b.customerName || 'Standard Client'}</span>
                                  {b.totalSaleAmount >= highValueThreshold && (
                                    <span
                                      className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-amber-300 border border-purple-400/50 shadow-2xs"
                                      title={`High-Value Account (Bill Total ${formatCurrency(b.totalSaleAmount)} >= threshold ${formatCurrency(highValueThreshold)})`}
                                    >
                                      <Crown className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                                      <span>High-Value</span>
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                  <span>{formatDate(b.date)}</span>
                                  {b.city && <span>• 📍 {b.city}</span>}
                                  <span>• {b.items?.length || 0} Item(s)</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-4 self-end sm:self-auto">
                              <div className="text-right">
                                <div className="text-xs font-black text-slate-900">
                                  {formatCurrency(b.totalSaleAmount)}
                                </div>
                                <div className="text-[10px] font-bold mt-0.5">
                                  {isPaid ? (
                                    <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full font-extrabold">
                                      Fully Paid
                                    </span>
                                  ) : isOverdue ? (
                                    <span className="text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full font-extrabold">
                                      Due: {formatCurrency(b.customerBalanceDue)}
                                    </span>
                                  ) : (
                                    <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full font-extrabold">
                                      Bal: {formatCurrency(b.customerBalanceDue)}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDashboardPrintBill(b);
                                }}
                                className="p-1.5 bg-slate-100 hover:bg-emerald-600 hover:text-white text-slate-600 text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                                title="Dedicated Print Preview: Toggle A4/A5 & send to printer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectBill(b);
                                }}
                                className="px-2.5 py-1.5 bg-slate-100 group-hover:bg-blue-600 group-hover:text-white text-slate-700 text-xs font-bold rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <span>Details</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>💡 Tip: Click any row to view tax breakdown or print A4/A5 invoice</span>
                  <button
                    onClick={() => onNavigateTab('bills')}
                    className="font-bold text-blue-600 hover:text-blue-800 underline cursor-pointer"
                  >
                    View Complete Bills Register →
                  </button>
                </div>
              </div>

              {/* Right Col: AI Suggestions & Quick Sticky Notes */}
              <div className="space-y-4 flex flex-col justify-between">
                <SmartSuggestionsWidget
                  bills={locationFilteredBills}
                  parties={parties}
                  onSelectBill={onSelectBill}
                  onOpenBulkWhatsApp={onOpenBulkWhatsApp}
                  onNavigateTab={onNavigateTab}
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: RECEIVABLES & FOLLOW-UPS */}
      {activeDashboardTab === 'receivables' && (
        <div className="space-y-6">
          {/* OUTSTANDING BILLS AGING ANALYSIS CARD */}
          <OutstandingBillsAgingCard
            bills={locationFilteredBills}
            parties={parties}
            onNavigateTab={onNavigateTab}
            onOpenBulkWhatsApp={onOpenBulkWhatsApp}
            onSelectBill={onSelectBill}
            showOnlyPending={showOnlyPending}
            onToggleShowOnlyPending={(val) => setShowOnlyPending(val)}
          />

          {/* UPCOMING PAYMENTS PANEL (DUE WITHIN NEXT 3 DAYS) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-amber-500 to-orange-600 text-white rounded-xl shadow-xs">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
                  Upcoming Payments
                </h3>
                <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 text-xs font-bold rounded-full border border-amber-200">
                  {upcomingPayments.length} Due (Next 3 Days)
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Bills with due dates approaching within the next 3 days, sorted by proximity to today
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start sm:self-auto">
            {/* View Mode Toggle: List vs Calendar */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setPaymentsViewMode('list')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  paymentsViewMode === 'list'
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                List View
              </button>
              <button
                type="button"
                onClick={() => setPaymentsViewMode('calendar')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  paymentsViewMode === 'calendar'
                    ? 'bg-white text-indigo-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Calendar View
              </button>
            </div>

            <button
              onClick={onNewBill}
              className="px-3.5 py-1.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white text-xs font-extrabold rounded-xl shadow-xs hover:shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Invoice</span>
            </button>

            <button
              onClick={() => onNavigateTab('bills')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 cursor-pointer px-2 py-1.5 rounded-lg hover:bg-indigo-50"
            >
              <span>Manage All Bills</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {paymentsViewMode === 'calendar' ? (
          <PaymentCalendarView bills={bills} onSelectBill={onSelectBill} onNewBill={onNewBill} />
        ) : upcomingPayments.length === 0 ? (
          <div className="py-8 text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200/80 space-y-3">
            <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto opacity-80" />
            <p className="text-xs font-bold text-slate-700">No Upcoming Payments Due in Next 3 Days</p>
            <p className="text-[11px] text-slate-400 max-w-md mx-auto">
              All client receivables and manufacturer payables with upcoming due dates are up to date.
            </p>
            <button
              onClick={onNewBill}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Invoice for Client</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {upcomingPayments.map(({ bill, diffDays }) => {
              const daysLabel =
                diffDays === 0
                  ? 'Due Today'
                  : diffDays === 1
                  ? 'Due Tomorrow'
                  : `Due in ${diffDays} Days`;

              const badgeColor =
                diffDays === 0
                  ? 'bg-rose-100 text-rose-800 border-rose-200 ring-1 ring-rose-300'
                  : diffDays === 1
                  ? 'bg-amber-100 text-amber-900 border-amber-200'
                  : 'bg-indigo-50 text-indigo-800 border-indigo-200';

              return (
                <div
                  key={bill.id}
                  className="bg-white rounded-xl border border-slate-200/90 hover:border-amber-300 hover:shadow-md transition-all p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4
                          onClick={() => onSelectBill(bill)}
                          className="font-extrabold text-slate-900 text-sm hover:text-indigo-600 transition-colors cursor-pointer"
                        >
                          {bill.customerName}
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Ref: <span className="font-semibold text-slate-700">{bill.masterRefNo || bill.billNumber}</span> • Bill #{bill.billNumber}
                        </p>
                      </div>

                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border shrink-0 ${badgeColor}`}>
                        {daysLabel}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/70 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>Due Date:</span>
                        <span className="font-bold text-slate-800">{formatDate(bill.dueDate)}</span>
                      </div>

                      {bill.customerBalanceDue > 0 && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600 font-medium">Client Receivable:</span>
                          <span className="font-extrabold text-amber-900">
                            {formatCurrency(bill.customerBalanceDue)}
                          </span>
                        </div>
                      )}

                      {bill.manufacturerBalanceDue > 0 && (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-600 font-medium">Mfg Payable:</span>
                          <span className="font-extrabold text-rose-700">
                            {formatCurrency(bill.manufacturerBalanceDue)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSendWhatsAppUpdate(bill)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                        title="Send payment reminder via WhatsApp"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>

                      <button
                        onClick={onNewBill}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 hover:text-indigo-600 bg-slate-100 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                        title={`Create new invoice for ${bill.customerName}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>New Invoice</span>
                      </button>
                    </div>

                    <button
                      onClick={() => onSelectBill(bill)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      <span>View Details</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* PENDING PAYMENTS DASHBOARD WIDGET */}
      <div className="bg-white rounded-2xl border border-amber-200/90 shadow-sm p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-amber-600 to-orange-600 text-white rounded-xl shadow-xs">
              <ReceiptIndianRupee className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
                  Pending Payments & Receivables
                </h3>
                <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 text-xs font-bold rounded-full border border-amber-200">
                  {locationFilteredBills.filter((b) => (b.customerBalanceDue || 0) > 0).length} Pending Bills
                </span>
                <span className="px-2.5 py-0.5 bg-rose-100 text-rose-900 text-xs font-bold rounded-full border border-rose-200">
                  {locationFilteredBills.filter((b) => (b.customerBalanceDue || 0) > 0 && isOverdue(b.dueDate, b.customerBalanceDue)).length} Overdue
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Monitor all customer outstanding balances and trigger pre-composed follow-up reminders instantly
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <button
              onClick={() => handleToggleAutoOverdueReminders(!autoOverdueRemindersEnabled)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl transition-all shadow-2xs cursor-pointer border ${
                autoOverdueRemindersEnabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                  : 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700'
              }`}
              title="Toggle Automated Overdue Payment Reminders scheduled task"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{autoOverdueRemindersEnabled ? 'Overdue Task: ON' : 'Turn ON Reminders'}</span>
            </button>

            {overdue7DaysReminders.length > 0 && (
              <button
                onClick={() => setShowBatchReminderModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-all shadow-xs cursor-pointer border border-rose-500"
                title="Trigger automated WhatsApp reminders for all overdue bills"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Batch Reminders ({overdue7DaysReminders.length})</span>
              </button>
            )}
            <button
              onClick={() => onNavigateTab('bills')}
              className="text-xs font-bold text-slate-600 hover:text-slate-800 transition-colors flex items-center gap-1 cursor-pointer"
            >
              <span>View All Bills</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Pending Payments Widget Filter Toolbar & Search */}
        {(() => {
          const allPending = locationFilteredBills.filter((b) => (b.customerBalanceDue || 0) > 0);
          const totalPendingSum = allPending.reduce((sum, b) => sum + (b.customerBalanceDue || 0), 0);

          const displayedPending = allPending.filter((b) => {
            if (pendingPaymentsSearch.trim()) {
              const q = pendingPaymentsSearch.toLowerCase().trim();
              const matchName = b.customerName?.toLowerCase().includes(q);
              const matchRef = (b.masterRefNo || b.billNumber || '').toLowerCase().includes(q);
              const matchCity = b.customerCity?.toLowerCase().includes(q);
              if (!matchName && !matchRef && !matchCity) return false;
            }

            if (pendingPaymentsFilter === 'overdue') {
              return isOverdue(b.dueDate, b.customerBalanceDue);
            }
            if (pendingPaymentsFilter === 'due_soon') {
              const days = getDaysOverdue(b.dueDate);
              return days >= -7 && days <= 0;
            }
            if (pendingPaymentsFilter === 'high_value') {
              return (b.customerBalanceDue || 0) >= 100000;
            }
            return true;
          });

          return (
            <div className="space-y-4">
              {/* Filter Controls Row */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
                  <button
                    type="button"
                    onClick={() => setPendingPaymentsFilter('all')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                      pendingPaymentsFilter === 'all'
                        ? 'bg-stone-800 text-stone-100 border-stone-800 font-extrabold shadow-2xs'
                        : 'bg-white text-stone-700 border-[#DFD8CC] hover:bg-stone-100'
                    }`}
                  >
                    All Pending ({allPending.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingPaymentsFilter('overdue')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                      pendingPaymentsFilter === 'overdue'
                        ? 'bg-rose-600 text-white border-rose-600 font-extrabold shadow-2xs'
                        : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    🚨 Overdue ({allPending.filter((b) => isOverdue(b.dueDate, b.customerBalanceDue)).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingPaymentsFilter('due_soon')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                      pendingPaymentsFilter === 'due_soon'
                        ? 'bg-amber-600 text-white border-amber-600 font-extrabold shadow-2xs'
                        : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    ⏳ Due Soon ({allPending.filter((b) => getDaysOverdue(b.dueDate) >= -7 && getDaysOverdue(b.dueDate) <= 0).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingPaymentsFilter('high_value')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                      pendingPaymentsFilter === 'high_value'
                        ? 'bg-indigo-600 text-white border-indigo-600 font-extrabold shadow-2xs'
                        : 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100'
                    }`}
                  >
                    💎 High Value ≥ ₹1L ({allPending.filter((b) => (b.customerBalanceDue || 0) >= 100000).length})
                  </button>
                </div>

                <div className="relative min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search pending party or bill..."
                    value={pendingPaymentsSearch}
                    onChange={(e) => setPendingPaymentsSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                  />
                  {pendingPaymentsSearch && (
                    <button
                      onClick={() => setPendingPaymentsSearch('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Outstanding Total Summary Bar */}
              <div className="bg-[#FAF7F2] text-stone-800 p-3 rounded-xl flex items-center justify-between flex-wrap gap-2 text-xs border border-[#DFD8CC]">
                <span className="font-bold text-stone-600">Total Outstanding Pending Receivables:</span>
                <span className="font-black text-amber-800 text-sm">{formatCurrency(totalPendingSum)}</span>
              </div>

              {displayedPending.length === 0 ? (
                <div className="py-8 text-center bg-slate-50/70 rounded-xl border border-dashed border-slate-200 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto opacity-80" />
                  <p className="text-xs font-bold text-slate-700">No Pending Payments Matching Selected Filter</p>
                  <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                    Try clearing search query or switching tabs.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[500px] overflow-y-auto pr-1">
                  {displayedPending.map((bill) => {
                    const custParty = parties.find((p) => p.id === bill.customerId);
                    const daysOver = getDaysOverdue(bill.dueDate);
                    const isBillOverdue = daysOver > 0;
                    const isHighVal = (bill.customerBalanceDue || 0) >= 100000;

                    return (
                      <div
                        key={bill.id}
                        className={`bg-white rounded-xl border transition-all p-4 space-y-3 flex flex-col justify-between hover:shadow-md ${
                          isBillOverdue
                            ? 'border-rose-200/90 hover:border-rose-400 bg-rose-50/10'
                            : 'border-slate-200/90 hover:border-amber-300'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4
                                onClick={() => onSelectBill(bill)}
                                className="font-extrabold text-slate-900 text-sm hover:text-indigo-600 transition-colors cursor-pointer flex items-center gap-1.5"
                              >
                                <span>{bill.customerName}</span>
                                {isHighVal && (
                                  <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                                    High Value
                                  </span>
                                )}
                              </h4>
                              <p className="text-[11px] text-slate-500">
                                Ref: <span className="font-semibold text-slate-700">{bill.masterRefNo || bill.billNumber}</span> • {bill.customerCity || 'City N/A'}
                              </p>
                            </div>

                            {isBillOverdue ? (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300 shrink-0">
                                {daysOver}d Overdue
                              </span>
                            ) : daysOver >= -7 ? (
                              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                                Due in {Math.abs(daysOver)}d
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 shrink-0">
                                Pending
                              </span>
                            )}
                          </div>

                          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 space-y-1 text-xs">
                            <div className="flex items-center justify-between text-[11px] text-slate-600">
                              <span>Due Date:</span>
                              <span className={`font-bold ${isBillOverdue ? 'text-rose-900' : 'text-slate-800'}`}>
                                {formatDate(bill.dueDate)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-600 font-medium">Pending Balance:</span>
                              <span className="font-black text-rose-700">
                                {formatCurrency(bill.customerBalanceDue)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-200/60 pt-1 mt-1">
                              <span>Invoice Total:</span>
                              <span>{formatCurrency(bill.totalSaleAmount)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedBillForReminder(bill)}
                            className="inline-flex items-center gap-1.5 text-[11px] font-black text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 flex-1 justify-center"
                            title="Auto-compose professional follow-up email/WhatsApp message using pre-defined templates"
                          >
                            <Send className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                            <span>Auto-Send Reminder</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onSelectBill(bill)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer shrink-0"
                          >
                            <span>Details</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* VERTICAL ORDER DELIVERY & PRODUCTION TIMELINE WIDGET */}
      <OrderTimelineWidget
        bills={locationFilteredBills}
        onSelectBill={onSelectBill}
        onUpdateOrderStatus={onUpdateOrderStatus}
        onNavigateTab={onNavigateTab}
        onNewBill={onNewBill}
      />

      {/* MAIN NEW FEATURE: PENDING ORDERS WITH DESIGN & ARTWORK SPECS TRACKER */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-tr from-indigo-600 to-purple-600 text-white rounded-xl shadow-md">
              <FolderOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">
                  Pending Orders with Design & Artwork Specs
                </h3>
                <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 text-[11px] font-bold rounded-full">
                  {filteredOrders.length} Active
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage live customer orders, Bag Sizes, Micron Gauge specs, Stereo Dye Codes & CDR paths directly
              </p>
            </div>
          </div>

          {/* Quick Filters & Search */}
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative w-full sm:w-60">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search size, dye, client..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 w-full sm:w-auto">
              <button
                onClick={() => setOrderFilter('all')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  orderFilter === 'all'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Pending
              </button>
              <button
                onClick={() => setOrderFilter('pending')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  orderFilter === 'pending'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Approval
              </button>
              <button
                onClick={() => setOrderFilter('in_production')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                  orderFilter === 'in_production'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                In Factory
              </button>
            </div>
          </div>
        </div>

        {/* Orders Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredOrders.length === 0 ? (
            <div className="col-span-full py-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
              <PackageCheck className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-600">No pending orders matching criteria</p>
              <p className="text-[11px] text-slate-400">All design orders are delivered or no active production found.</p>
            </div>
          ) : (
            filteredOrders.map((bill) => {
              const item = bill.items[0];
              const bagSize = item?.bagSize || '16x24x300';
              const gauge = item?.micronGauge || '235';
              const matType = item?.materialType || 'HM';
              const dyeCode = bill.dyeCode || item?.dyeCode || 'P-1';
              const cdrPath = `E:\\J Pack\\Artworks\\${bill.customerName.split(' ')[0]}\\${bill.customerName.split(' ')[0]}_${bagSize.replace(/x/g, '_')}_Design.cdr`;

              return (
                <div
                  key={bill.id}
                  className="bg-white rounded-2xl border border-slate-200/90 hover:border-indigo-300 shadow-xs hover:shadow-md transition-all p-5 space-y-4 flex flex-col justify-between"
                >
                  {/* Top Bar: Customer & Ref # */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900 text-sm">{bill.customerName}</span>
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200">
                          {bill.masterRefNo || bill.billNumber}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Order Date: {formatDate(bill.date)} • Bill #{bill.billNumber}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                          bill.orderStatus === 'pending'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : bill.orderStatus === 'in_production'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        <Clock className="w-3 h-3" />
                        {bill.orderStatus === 'pending'
                          ? 'Design Approval'
                          : bill.orderStatus === 'in_production'
                          ? 'In Production'
                          : 'Delivered'}
                      </span>
                    </div>
                  </div>

                  {/* Material & Artwork Specs Highlight Grid */}
                  <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 truncate">{item?.description || 'Printed Poly Bags'}</span>
                      <span className="font-extrabold text-indigo-900 shrink-0">
                        {item?.sellQty || 0} {item?.sellUnit || 'Pcs'}
                      </span>
                    </div>

                    {/* Specs Pill Badges */}
                    <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                      <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">Size</span>
                        <span className="font-extrabold text-slate-900">{bagSize}</span>
                      </div>
                      <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">Gauge</span>
                        <span className="font-extrabold text-slate-900">{gauge} G</span>
                      </div>
                      <div className="bg-white p-1.5 rounded-lg border border-slate-200">
                        <span className="text-[9px] font-bold text-slate-400 uppercase block">Material</span>
                        <span className="font-extrabold text-slate-900">{matType}</span>
                      </div>
                      <div className="bg-amber-50 p-1.5 rounded-lg border border-amber-200 text-amber-900">
                        <span className="text-[9px] font-bold text-amber-700 uppercase block">Dye Code</span>
                        <span className="font-extrabold">{dyeCode}</span>
                      </div>
                    </div>

                    {/* CorelDRAW Path & Copy */}
                    <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-slate-600 truncate font-mono text-[10px]">
                        <FileCode className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        <span className="truncate">{cdrPath}</span>
                      </div>
                      <button
                        onClick={() => handleCopyCdrPath(cdrPath, bill.id)}
                        className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded transition-colors shrink-0 cursor-pointer"
                        title="Copy local CDR folder path"
                      >
                        {copiedPathId === bill.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Path</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Order Status Control & Factory Info */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="text-xs text-slate-600 font-semibold flex items-center gap-1.5">
                      <Factory className="w-4 h-4 text-slate-400" />
                      <span>{bill.manufacturerName}</span>
                    </div>

                    {/* Status Changer Toggle */}
                    {onUpdateOrderStatus && (
                      <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-[10px] font-bold">
                        <button
                          onClick={() => onUpdateOrderStatus(bill.id, 'pending')}
                          className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                            bill.orderStatus === 'pending'
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Pending
                        </button>
                        <button
                          onClick={() => onUpdateOrderStatus(bill.id, 'in_production')}
                          className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                            bill.orderStatus === 'in_production'
                              ? 'bg-blue-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          In Factory
                        </button>
                        <button
                          onClick={() => onUpdateOrderStatus(bill.id, 'delivered')}
                          className={`px-2 py-1 rounded transition-colors cursor-pointer ${
                            bill.orderStatus === 'delivered'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          Dispatched
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Footer Actions Bar */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <button
                      onClick={() => handleSendWhatsAppUpdate(bill)}
                      className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-800 font-bold bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>WhatsApp Status</span>
                    </button>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => onNavigateTab('artworks')}
                        className="text-slate-500 hover:text-indigo-600 font-bold transition-colors cursor-pointer text-[11px]"
                      >
                        Artwork Folder
                      </button>
                      <button
                        onClick={() => onSelectBill(bill)}
                        className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-bold cursor-pointer"
                      >
                        <span>Bill Details</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Grid: 2 Columns for Overdues & Payables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 1: Overdue Amounts & Client Receivables */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-slate-900 text-base">Overdue Client Receivables</h3>
              </div>
              <button
                onClick={() => onNavigateTab('client-ledgers')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
              >
                Go to Client Ledgers →
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {overdueClientBills.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2 opacity-60" />
                  <span>No overdue client bills! All payments are up to date.</span>
                </div>
              ) : (
                overdueClientBills.map((bill) => {
                  const daysOverdue = getDaysOverdue(bill.dueDate);
                  return (
                    <div
                      key={bill.id}
                      onClick={() => onSelectBill(bill)}
                      className="p-3.5 bg-slate-50 hover:bg-indigo-50/50 rounded-xl border border-slate-200/60 transition-all cursor-pointer flex items-center justify-between gap-3 group"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{bill.customerName}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                            {daysOverdue > 0 ? `${daysOverdue} days overdue` : 'Due Today'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                          <span>Bill: {bill.billNumber}</span>
                          <span>Due Date: {formatDate(bill.dueDate)}</span>
                        </div>
                      </div>
                      <div className="text-right flex flex-col items-end gap-1 shrink-0">
                        <div className="text-sm font-extrabold text-amber-900">
                          {formatCurrency(bill.customerBalanceDue)}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSendPaymentReminder(bill, daysOverdue);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-black text-white bg-emerald-600 hover:bg-emerald-700 border border-emerald-500 rounded-lg transition-all cursor-pointer shadow-2xs hover:scale-105 active:scale-95"
                          title="Recommended Action: Send pre-filled WhatsApp message with outstanding balance details"
                        >
                          <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
                          <MessageSquare className="w-3 h-3" />
                          <span>Recommended Action</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Manufacturer Payables Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Factory className="w-5 h-5 text-rose-600" />
                <h3 className="font-bold text-slate-900 text-base">Payable to Manufacturers</h3>
              </div>
              <button
                onClick={() => onNavigateTab('manufacturer-ledgers')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition-colors"
              >
                Go to Mfg Ledgers →
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {pendingMfgBills.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2 opacity-60" />
                  <span>All manufacturer accounts are fully settled!</span>
                </div>
              ) : (
                pendingMfgBills.map((bill) => {
                  const isDirectQr = bill.manufacturerTaxType === 'non_gst';
                  return (
                    <div
                      key={bill.id}
                      onClick={() => onSelectBill(bill)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isDirectQr
                          ? 'bg-purple-50/40 border-purple-200/80 hover:bg-purple-50'
                          : 'bg-emerald-50/40 border-emerald-200/80 hover:bg-emerald-50'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{bill.manufacturerName}</span>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                              isDirectQr
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {isDirectQr ? (
                              <>
                                <QrCode className="w-3 h-3" /> Direct QR / Cash
                              </>
                            ) : (
                              <>
                                <Building2 className="w-3 h-3" /> GST Bank Account
                              </>
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Bill #{bill.billNumber} • Cost: {formatCurrency(bill.totalCostAmount)}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-xs text-slate-500 font-medium">Balance Payable</div>
                        <div className="text-sm font-extrabold text-rose-700">
                          {formatCurrency(bill.manufacturerBalanceDue)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
        </div>
      )}

      {/* TAB 3: STOCK & MARKET RATES */}
      {activeDashboardTab === 'inventory' && (
        <div className="space-y-6">
          {/* Low Stock Inventory Alert Card */}
          <LowStockAlertWidget
            inventory={inventory}
            onNavigateTab={onNavigateTab}
            onUpdateInventoryThreshold={onUpdateInventoryThreshold}
          />

          {/* Raw Material (LD/HM/PP) 30-Day Cost Fluctuation Recharts Tracker */}
          <LdMarketCostChart onOpenCalculator={onOpenCalculator} />
        </div>
      )}

      {/* TAB 4: TASKS, OPERATIONS & TEMPLATES */}
      {activeDashboardTab === 'operations' && (
        <div className="space-y-6">
          {/* Task Overview Progress Summary Card */}
          <TaskOverviewCard
            bills={locationFilteredBills}
            onNavigateTab={onNavigateTab}
            onScrollToWidget={() => {
              const el = document.getElementById('daily-todo-widget-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
          />

          {/* Daily To-Do & Urgent Reminders Widget */}
          <div id="daily-todo-widget-section">
            <DailyToDoWidget
              bills={locationFilteredBills}
              parties={parties}
              onSelectBill={onSelectBill}
              onNavigateTab={onNavigateTab}
            />
          </div>

          {/* Quick Sticky Notes & Short-Term Reminders Widget */}
          <QuickStickyNotes />
        </div>
      )}

      {/* TAB 5: DEDICATED ORDER DELIVERY & PRODUCTION TIMELINE */}
      {activeDashboardTab === 'timeline' && (
        <div className="space-y-6">
          <OrderTimelineWidget
            bills={locationFilteredBills}
            onSelectBill={onSelectBill}
            onUpdateOrderStatus={onUpdateOrderStatus}
            onNavigateTab={onNavigateTab}
            onNewBill={onNewBill}
          />
        </div>
      )}

      {/* Batch WhatsApp Reminders Modal */}
      {showBatchReminderModal && (
        <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-[#FAF8F5] rounded-2xl max-w-2xl w-full p-6 space-y-5 border border-[#DFD8CC] shadow-2xl max-h-[90vh] flex flex-col justify-between">
            <div className="flex items-center justify-between pb-3 border-b border-[#DFD8CC]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-600 text-white rounded-xl">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Send Overdue Payment Reminders ({overdue7DaysReminders.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Automated one-click WhatsApp reminder launcher for bills overdue by &gt; 7 days
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowBatchReminderModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1 max-h-[50vh]">
              {overdue7DaysReminders.map(({ bill, overdueDays }, idx) => {
                const custParty = parties.find((p) => p.id === bill.customerId);
                const phone = custParty?.phone || 'Not configured';

                return (
                  <div
                    key={bill.id}
                    className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-800 font-bold text-[10px] flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <span className="font-extrabold text-slate-900 text-sm">{bill.customerName}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">
                          {overdueDays}d Overdue
                        </span>
                      </div>
                      <p className="text-slate-500 text-[11px] pl-7">
                        Ref: <strong className="text-slate-700">{bill.masterRefNo || bill.billNumber}</strong> • Phone: {phone} • Due: {formatDate(bill.dueDate)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="font-black text-rose-700 text-sm">
                        {formatCurrency(bill.customerBalanceDue)}
                      </span>
                      <button
                        onClick={() => handleSendPaymentReminder(bill, overdueDays)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs inline-flex items-center gap-1 transition-all cursor-pointer shadow-2xs"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Send WhatsApp</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                Tip: Click WhatsApp button for each client to open WhatsApp with pre-filled payment request details.
              </p>
              <button
                onClick={() => setShowBatchReminderModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PENDING ORDERS > 7 DAYS FLOATING TOAST NOTIFICATION SYSTEM */}
      {stalePendingOrders.length > 0 && (
        <>
          {!isPendingToastDismissed ? (
            <motion.div
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
              className="fixed bottom-5 right-5 z-50 max-w-md w-[calc(100vw-2.5rem)] sm:w-[420px] bg-[#FAF8F5] text-stone-900 rounded-2xl p-4 border border-amber-300 shadow-2xl space-y-3"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-2 border-b border-[#E5DFD5] pb-2.5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-amber-100 text-amber-800 rounded-xl font-black shrink-0 animate-pulse border border-amber-200">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-black uppercase tracking-wider text-amber-800">
                        Pending Orders Alert
                      </h4>
                      <span className="px-2 py-0.2 text-[10px] font-black bg-amber-100 text-amber-900 rounded-full border border-amber-300">
                        {stalePendingOrders.length} Orders &gt; 7 Days
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 font-medium mt-0.5">
                      Production/Delivery delayed beyond 7 days threshold
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsPendingToastExpanded(!isPendingToastExpanded)}
                    className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title={isPendingToastExpanded ? 'Collapse list' : 'Expand list'}
                  >
                    {isPendingToastExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPendingToastDismissed(true)}
                    className="p-1 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title="Dismiss alert toast"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Message Summary */}
              <div className="text-xs text-slate-200 space-y-1">
                <p>
                  <span className="font-bold text-amber-300">{stalePendingOrders.length} order(s)</span> worth{' '}
                  <span className="font-bold text-emerald-400">{formatCurrency(staleOrdersTotalVal)}</span> have been waiting in pending/factory status for over 7 days.
                </p>
              </div>

              {/* Expanded List Preview */}
              {isPendingToastExpanded && (
                <div className="max-h-56 overflow-y-auto space-y-2 pr-1 pt-1 scrollbar-thin scrollbar-thumb-slate-700">
                  {stalePendingOrders.map(({ bill, ageInDays }) => (
                    <div
                      key={bill.id}
                      onClick={() => onSelectBill(bill)}
                      className="p-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 hover:border-amber-500/50 transition-all cursor-pointer flex items-center justify-between gap-2 group"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs text-white truncate group-hover:text-amber-300 transition-colors">
                            {bill.customerName}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-950 text-amber-300 border border-amber-800/80 shrink-0">
                            {ageInDays}d Old
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono">
                          Ref: {bill.masterRefNo || bill.billNumber} • Date: {formatDate(bill.date)}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-xs font-black text-amber-400 block">
                          {formatCurrency(bill.totalSaleAmount)}
                        </span>
                        <span className="text-[9px] uppercase font-extrabold px-1.5 py-0.2 rounded bg-slate-700 text-slate-300">
                          {bill.orderStatus.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs">
                <button
                  type="button"
                  onClick={() => setIsPendingToastExpanded(!isPendingToastExpanded)}
                  className="text-[11px] font-extrabold text-amber-400 hover:text-amber-300 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <span>{isPendingToastExpanded ? 'Hide Details' : `Show ${stalePendingOrders.length} Delayed Orders`}</span>
                  {isPendingToastExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveDashboardTab('timeline');
                    setOrderFilter('pending');
                  }}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <span>View Delivery Timeline</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          ) : (
            /* Dismissed Floating Quick Pill / Bell Trigger */
            <motion.button
              type="button"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              onClick={() => setIsPendingToastDismissed(false)}
              className="fixed bottom-20 right-6 z-40 px-3.5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-black text-xs rounded-2xl shadow-2xl border-2 border-amber-400 transition-all flex items-center gap-2 cursor-pointer group hover:scale-105 active:scale-95"
              title="Re-open pending orders delay notification"
            >
              <div className="relative">
                <Bell className="w-4 h-4 animate-bounce text-white" />
                <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-600 animate-ping"></span>
              </div>
              <span>{stalePendingOrders.length} Orders &gt; 7d Pending</span>
            </motion.button>
          )}
        </>
      )}

      {/* Floating Quick Actions Speed-Dial Menu */}
      <DashboardFloatingQuickActions
        onNewBill={onNewBill}
        onNewSale={onNewBill}
        onAddExpense={() => setShowCashExpenseModal(true)}
        onCreateParty={() => setShowAddPartyModal(true)}
        onOpenCreateParty={() => setShowAddPartyModal(true)}
        onNewPurchase={() => {
          window.dispatchEvent(new CustomEvent('open_bill_extractor', { detail: { docType: 'purchase_bill' } }));
        }}
        onGenerateReport={handleGenerateDashboardPdf}
        onNavigateTab={onNavigateTab}
        onOpenCalculator={onOpenCalculator}
        onOpenGSTChecker={onOpenGSTChecker}
        onOpenPartySearch={() => setShowPartySearchModal(true)}
        onOpenCashExpense={() => setShowCashExpenseModal(true)}
        onGenerateDashboardPdf={handleGenerateDashboardPdf}
      />

      {/* Quick Add Party Modal */}
      <QuickAddPartyModal
        isOpen={showAddPartyModal}
        onClose={() => setShowAddPartyModal(false)}
        onAddParty={(newParty) => {
          if (onAddParty) {
            onAddParty(newParty);
          }
        }}
        onStartSaleWithParty={(party) => {
          onNewBill();
        }}
      />

      {/* Quick Party Search Modal */}
      <QuickPartySearchModal
        isOpen={showPartySearchModal}
        onClose={() => setShowPartySearchModal(false)}
        parties={parties}
        bills={bills}
        onNavigateTab={onNavigateTab}
        onNewBill={onNewBill}
      />

      {/* Quick Cash Expense Logger Modal */}
      <QuickCashExpenseModal
        isOpen={showCashExpenseModal}
        onClose={() => setShowCashExpenseModal(false)}
      />

      {/* Single Overdue & Pending Payment Reminder Modal */}
      <SingleOverdueReminderModal
        isOpen={Boolean(selectedBillForReminder)}
        onClose={() => setSelectedBillForReminder(null)}
        bill={selectedBillForReminder}
        party={parties.find((p) => p.id === selectedBillForReminder?.customerId)}
      />

      {/* Dedicated Print Preview Overlay */}
      <AnimatePresence>
        {dashboardPrintBill && (
          <PrintPreviewOverlay
            bill={dashboardPrintBill}
            onClose={() => setDashboardPrintBill(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
