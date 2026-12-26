import React, { useState, useEffect, useMemo } from 'react';
import { AnimatePresence } from 'motion/react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate, isOverdue, getDaysOverdue } from '../utils/formatters';
import {
  Search,
  Plus,
  QrCode,
  Building2,
  Eye,
  Trash2,
  FileSpreadsheet,
  ArrowRight,
  TrendingUp,
  Printer,
  Copy,
  Pencil,
  CheckCircle2,
  Download,
  X,
  CheckSquare,
  AlertTriangle,
  Info,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  Calendar,
  Filter,
  RotateCcw,
  IndianRupee,
  Users,
  Clock,
  SlidersHorizontal,
  Scale,
  ListPlus,
  Camera,
  Tag,
  Sparkles,
  Crown,
  Zap,
  Percent,
  ArrowUpDown,
  Layers,
  Mail,
} from 'lucide-react';
import { exportBillsToExcel, exportBillsToCSV } from '../utils/excelParser';
import { generateBillInvoicePdf, generateConsolidatedBillsPdf } from '../utils/pdfGenerator';
import { PrintPreviewModal } from './A5PrintInvoiceModal';
import { EmailInvoiceModal } from './EmailInvoiceModal';
import { SingleOverdueReminderModal } from './SingleOverdueReminderModal';
import { BulkActionConfirmationModal } from './BulkActionConfirmationModal';
import { CompareBillsModal } from './CompareBillsModal';
import { BulkPrintQueueModal } from './BulkPrintQueueModal';
import { SingleBatchPrintModal } from './SingleBatchPrintModal';
import { AdvancedSearchModal } from './AdvancedSearchModal';
import { usePrintSettings } from '../hooks/usePrintSettings';
import { BillsSummaryCards } from './bills/BillsSummaryCards';
import { BillsFilterBar } from './bills/BillsFilterBar';
import { BillsTable } from './bills/BillsTable';
import { ActiveSeriesTracker } from './bills/ActiveSeriesTracker';
import { TransportCopyModal } from './TransportCopyModal';

interface Props {
  bills: Bill[];
  parties?: Party[];
  isNonGstUnlocked?: boolean;
  globalSearchQuery?: string;
  onClearGlobalSearch?: () => void;
  onSelectBill: (bill: Bill) => void;
  onNewBill: () => void;
  onEditBill?: (bill: Bill) => void;
  onDuplicateBill?: (bill: Bill) => void;
  onDeleteBill: (billId: string) => void;
  onBulkMarkAsPaid?: (billIds: string[]) => void;
  onBulkDeleteBills?: (billIds: string[]) => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onOpenRecentActions?: () => void;
  onAddCustomerPayment?: (billId: string, payment: any) => void;
  onNotify?: (msg: string) => void;
}

export const BillsList: React.FC<Props> = ({
  bills,
  parties = [],
  isNonGstUnlocked = false,
  globalSearchQuery = '',
  onClearGlobalSearch,
  onSelectBill,
  onNewBill,
  onEditBill,
  onDuplicateBill,
  onDeleteBill,
  onBulkMarkAsPaid,
  onBulkDeleteBills,
  onOpenBulkWhatsApp,
  onOpenRecentActions,
  onAddCustomerPayment,
  onNotify,
}) => {
  const [highValueThreshold, setHighValueThreshold] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('jp_high_value_threshold');
      return saved ? Number(saved) : 100000;
    } catch {
      return 100000;
    }
  });
  const [searchQuery, setSearchQuery] = useState<string>(() => {
    return localStorage.getItem('jp_bills_search_query') || globalSearchQuery || '';
  });

  useEffect(() => {
    if (globalSearchQuery !== undefined && globalSearchQuery !== '') {
      setSearchQuery(globalSearchQuery);
    }
  }, [globalSearchQuery]);

  useEffect(() => {
    localStorage.setItem('jp_bills_search_query', searchQuery);
  }, [searchQuery]);

  const [customerFilter, setCustomerFilter] = useState<string>(() => {
    return localStorage.getItem('jp_bills_customer_filter') || 'all';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_customer_filter', customerFilter);
  }, [customerFilter]);

  const [manufacturerFilter, setManufacturerFilter] = useState<string>(() => {
    return localStorage.getItem('jp_bills_mfg_filter') || 'all';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_mfg_filter', manufacturerFilter);
  }, [manufacturerFilter]);

  const [partyNameFilter, setPartyNameFilter] = useState<string>(() => {
    return localStorage.getItem('jp_bills_party_filter') || 'all';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_party_filter', partyNameFilter);
  }, [partyNameFilter]);

  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>(() => {
    return localStorage.getItem('jp_bills_payment_status_filter') || 'all';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_payment_status_filter', paymentStatusFilter);
  }, [paymentStatusFilter]);

  const [orderStatusFilter, setOrderStatusFilter] = useState<string>(() => {
    return localStorage.getItem('jp_bills_order_status_filter') || 'all';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_order_status_filter', orderStatusFilter);
  }, [orderStatusFilter]);

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [taxFilter, setTaxFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');

  const [profitMarginFilter, setProfitMarginFilter] = useState<string>(() => {
    return localStorage.getItem('jp_bills_profit_margin_filter') || 'all';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_profit_margin_filter', profitMarginFilter);
  }, [profitMarginFilter]);

  const [sortBy, setSortBy] = useState<string>(() => {
    return localStorage.getItem('jp_bills_sort_by') || 'date_desc';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_sort_by', sortBy);
  }, [sortBy]);

  const [isQuickPayMode, setIsQuickPayMode] = useState<boolean>(() => {
    return localStorage.getItem('jp_bills_quick_pay_mode') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_quick_pay_mode', String(isQuickPayMode));
  }, [isQuickPayMode]);

  const [startDate, setStartDate] = useState<string>(() => {
    return localStorage.getItem('jp_bills_start_date') || '';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_start_date', startDate);
  }, [startDate]);

  const [endDate, setEndDate] = useState<string>(() => {
    return localStorage.getItem('jp_bills_end_date') || '';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_end_date', endDate);
  }, [endDate]);

  const [activeDatePreset, setActiveDatePreset] = useState<string>(() => {
    return localStorage.getItem('jp_bills_date_preset') || 'all';
  });

  useEffect(() => {
    localStorage.setItem('jp_bills_date_preset', activeDatePreset);
  }, [activeDatePreset]);
  const { paperSize: globalPrintPaperSize } = usePrintSettings();
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [selectedBillForPrint, setSelectedBillForPrint] = useState<Bill | null>(null);
  const [selectedBillForEmail, setSelectedBillForEmail] = useState<Bill | null>(null);
  const [selectedBillForTransportCopy, setSelectedBillForTransportCopy] = useState<Bill | null>(null);
  const [isBulkPrintQueueOpen, setIsBulkPrintQueueOpen] = useState<boolean>(false);
  const [isSingleBatchPrintOpen, setIsSingleBatchPrintOpen] = useState<boolean>(false);
  const [selectedBillForReminder, setSelectedBillForReminder] = useState<Bill | null>(null);
  const [pendingBulkAction, setPendingBulkAction] = useState<'delete_bills' | 'mark_bills_paid' | null>(null);
  const [showStatusLegend, setShowStatusLegend] = useState<boolean>(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(true);

  // Compare Bills & Advanced Search Modal States
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);
  const [showAdvancedSearchModal, setShowAdvancedSearchModal] = useState<boolean>(false);

  // Aging Report States
  const [agingBucketFilter, setAgingBucketFilter] = useState<'all' | '0_30' | '31_60' | '61_90' | '90_plus'>('all');
  const [showAgingReport, setShowAgingReport] = useState<boolean>(false);
  const [agingBasis, setAgingBasis] = useState<'invoice_date' | 'due_date'>('invoice_date');
  const [agingCustomerQuery, setAgingCustomerQuery] = useState<string>('');

  const availableLocations = Array.from(
    new Set([
      ...bills.map((b) => b.customerCity).filter(Boolean),
      'Valsad', 'Vyara', 'Chikhli', 'Navsari', 'Silvassa', 'Bilimora', 'Buhari', 'Kamrej'
    ])
  ) as string[];

  const availableCustomers = Array.from(
    new Set(bills.map((b) => b.customerName).filter(Boolean))
  ).sort() as string[];

  const availableManufacturers = Array.from(
    new Set(bills.map((b) => b.manufacturerName).filter(Boolean))
  ).sort() as string[];

  const availableAllParties = Array.from(
    new Set([
      ...bills.map((b) => b.customerName).filter(Boolean),
      ...bills.map((b) => b.manufacturerName).filter(Boolean),
    ])
  ).sort() as string[];

  const applyDatePreset = (preset: 'all' | 'today' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_fy') => {
    setActiveDatePreset(preset);
    const now = new Date();
    const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
    const formatYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    if (preset === 'today') {
      const todayStr = formatYMD(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
      return;
    }
    if (preset === 'this_week') {
      const dayOfWeek = now.getDay();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
      setStartDate(formatYMD(startOfWeek));
      setEndDate(formatYMD(now));
      return;
    }
    if (preset === 'last_week') {
      const dayOfWeek = now.getDay();
      const startOfThisWeek = new Date(now);
      startOfThisWeek.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));

      const startOfLastWeek = new Date(startOfThisWeek);
      startOfLastWeek.setDate(startOfThisWeek.getDate() - 7);

      const endOfLastWeek = new Date(startOfThisWeek);
      endOfLastWeek.setDate(startOfThisWeek.getDate() - 1);

      setStartDate(formatYMD(startOfLastWeek));
      setEndDate(formatYMD(endOfLastWeek));
      return;
    }
    if (preset === 'this_month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStartDate(formatYMD(startOfMonth));
      setEndDate(formatYMD(endOfMonth));
      return;
    }
    if (preset === 'last_month') {
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(formatYMD(startOfLastMonth));
      setEndDate(formatYMD(endOfLastMonth));
      return;
    }
    if (preset === 'this_fy') {
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      let fyStartYear = currentYear;
      let fyEndYear = currentYear + 1;
      if (currentMonth < 3) {
        fyStartYear = currentYear - 1;
        fyEndYear = currentYear;
      }
      setStartDate(`${fyStartYear}-04-01`);
      setEndDate(`${fyEndYear}-03-31`);
      return;
    }
  };

  // Listen for Natural Language Query (NLQ) global filter dispatches
  useEffect(() => {
    const handleNlqFilters = (e: Event) => {
      const customEv = e as CustomEvent<{ datePreset?: any; paymentStatus?: any }>;
      if (customEv.detail) {
        if (customEv.detail.datePreset) {
          applyDatePreset(customEv.detail.datePreset);
        }
        if (customEv.detail.paymentStatus) {
          setPaymentStatusFilter(customEv.detail.paymentStatus);
        }
      }
    };
    window.addEventListener('nlq_apply_filters', handleNlqFilters);
    return () => window.removeEventListener('nlq_apply_filters', handleNlqFilters);
  }, []);

  const handleClearAllFilters = () => {
    setSearchQuery('');
    setCustomerFilter('all');
    setManufacturerFilter('all');
    setPartyNameFilter('all');
    setPaymentStatusFilter('all');
    setOrderStatusFilter('all');
    setStatusFilter('all');
    setTaxFilter('all');
    setLocationFilter('all');
    setStartDate('');
    setEndDate('');
    setActiveDatePreset('all');
    setAgingBucketFilter('all');
    setAgingCustomerQuery('');
    setProfitMarginFilter('all');
    setSortBy('date_desc');

    localStorage.removeItem('jp_bills_search_query');
    localStorage.removeItem('jp_bills_customer_filter');
    localStorage.removeItem('jp_bills_mfg_filter');
    localStorage.removeItem('jp_bills_party_filter');
    localStorage.removeItem('jp_bills_payment_status_filter');
    localStorage.removeItem('jp_bills_order_status_filter');
    localStorage.removeItem('jp_bills_profit_margin_filter');
    localStorage.removeItem('jp_bills_sort_by');
    localStorage.removeItem('jp_bills_start_date');
    localStorage.removeItem('jp_bills_end_date');
    localStorage.removeItem('jp_bills_date_preset');

    if (onClearGlobalSearch) {
      onClearGlobalSearch();
    }
  };

  // Compute Aging Report Data (0-30, 31-60, 61-90, 90+ Days)
  const agingData = React.useMemo(() => {
    const openBills = bills.filter((b) => (b.customerBalanceDue || 0) > 0);
    const totalOutstanding = openBills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

    const buckets = {
      '0_30': { key: '0_30', label: '0 – 30 Days', range: 'Current / Fresh', count: 0, amount: 0, color: 'emerald' },
      '31_60': { key: '31_60', label: '31 – 60 Days', range: 'Moderate Aging', count: 0, amount: 0, color: 'amber' },
      '61_90': { key: '61_90', label: '61 – 90 Days', range: 'High Priority', count: 0, amount: 0, color: 'orange' },
      '90_plus': { key: '90_plus', label: '90+ Days', range: 'Critical Overdue', count: 0, amount: 0, color: 'rose' },
    };

    const customerMap = new Map<
      string,
      {
        customerName: string;
        city?: string;
        b0_30: number;
        b31_60: number;
        b61_90: number;
        b90_plus: number;
        totalDue: number;
        billCount: number;
      }
    >();

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    openBills.forEach((bill) => {
      const due = bill.customerBalanceDue || 0;
      const refDateStr =
        agingBasis === 'due_date'
          ? bill.dueDate || bill.date || bill.billDate
          : bill.date || bill.billDate || bill.dueDate;
      let days = 0;
      if (refDateStr) {
        const d = new Date(refDateStr);
        if (!isNaN(d.getTime())) {
          days = Math.max(0, Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
        }
      }

      let bKey: '0_30' | '31_60' | '61_90' | '90_plus' = '0_30';
      if (days <= 30) bKey = '0_30';
      else if (days <= 60) bKey = '31_60';
      else if (days <= 90) bKey = '61_90';
      else bKey = '90_plus';

      buckets[bKey].count += 1;
      buckets[bKey].amount += due;

      const custName = bill.customerName || 'Unknown Customer';
      if (!customerMap.has(custName)) {
        customerMap.set(custName, {
          customerName: custName,
          city: bill.customerCity,
          b0_30: 0,
          b31_60: 0,
          b61_90: 0,
          b90_plus: 0,
          totalDue: 0,
          billCount: 0,
        });
      }
      const cData = customerMap.get(custName)!;
      if (bKey === '0_30') cData.b0_30 += due;
      if (bKey === '31_60') cData.b31_60 += due;
      if (bKey === '61_90') cData.b61_90 += due;
      if (bKey === '90_plus') cData.b90_plus += due;
      cData.totalDue += due;
      cData.billCount += 1;
    });

    const customerList = Array.from(customerMap.values()).sort((a, b) => b.totalDue - a.totalDue);

    return {
      totalOutstanding,
      openBillsCount: openBills.length,
      buckets,
      customerList,
    };
  }, [bills, agingBasis]);

  const filteredBills = bills.filter((bill) => {
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !query ||
      bill.billNumber.toLowerCase().includes(query) ||
      (bill.masterRefNo || '').toLowerCase().includes(query) ||
      bill.customerName.toLowerCase().includes(query) ||
      (bill.customerCity || '').toLowerCase().includes(query) ||
      (bill.customerGstin || '').toLowerCase().includes(query) ||
      bill.manufacturerName.toLowerCase().includes(query) ||
      (bill.manufacturerShortName || '').toLowerCase().includes(query) ||
      (bill.transportName || '').toLowerCase().includes(query) ||
      (bill.lrNumber || '').toLowerCase().includes(query) ||
      (bill.category || '').toLowerCase().includes(query) ||
      bill.items.some((i) => i.description.toLowerCase().includes(query));

    const matchesCustomer =
      customerFilter === 'all'
        ? true
        : bill.customerName.toLowerCase() === customerFilter.toLowerCase();

    const matchesManufacturer =
      manufacturerFilter === 'all'
        ? true
        : bill.manufacturerName.toLowerCase() === manufacturerFilter.toLowerCase();

    const matchesPartyName =
      partyNameFilter === 'all'
        ? true
        : bill.customerName.toLowerCase() === partyNameFilter.toLowerCase() ||
          bill.manufacturerName.toLowerCase() === partyNameFilter.toLowerCase();

    // Date Range Match
    const billDateStr = bill.billDate ? bill.billDate.split('T')[0] : '';
    const matchesStartDate = !startDate || (billDateStr && billDateStr >= startDate);
    const matchesEndDate = !endDate || (billDateStr && billDateStr <= endDate);
    const matchesDateRange = matchesStartDate && matchesEndDate;

    // Payment Status Filter (Paid/Unpaid/Partial/Overdue/Payment Due)
    const matchesPaymentStatus = (() => {
      if (paymentStatusFilter === 'all') return true;
      if (paymentStatusFilter === 'payment_due') {
        return (bill.customerBalanceDue || 0) > 0;
      }
      if (paymentStatusFilter === 'fully_paid') {
        return bill.customerPaymentStatus === 'fully_paid' || bill.customerBalanceDue <= 0;
      }
      if (paymentStatusFilter === 'partially_paid') {
        return (
          bill.customerPaymentStatus === 'partially_paid' ||
          (bill.customerPaidAmount > 0 && bill.customerBalanceDue > 0)
        );
      }
      if (paymentStatusFilter === 'unpaid') {
        return (
          bill.customerPaymentStatus === 'unpaid' ||
          (bill.customerPaidAmount === 0 && bill.customerBalanceDue > 0)
        );
      }
      if (paymentStatusFilter === 'overdue') {
        return (
          isOverdue(bill.dueDate, bill.customerBalanceDue) ||
          bill.customerPaymentStatus === 'overdue'
        );
      }
      if (paymentStatusFilter === 'due_soon') {
        if ((bill.customerBalanceDue || 0) <= 0 || isOverdue(bill.dueDate, bill.customerBalanceDue)) return false;
        if (!bill.dueDate) return false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const due = new Date(bill.dueDate);
        due.setHours(0, 0, 0, 0);
        const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return diffDays >= 0 && diffDays <= 3;
      }
      return true;
    })();

    // Aging Bucket Filter Match
    const matchesAgingBucket = (() => {
      if (agingBucketFilter === 'all') return true;
      if ((bill.customerBalanceDue || 0) <= 0) return false;

      const refDateStr =
        agingBasis === 'due_date'
          ? bill.dueDate || bill.date || bill.billDate
          : bill.date || bill.billDate || bill.dueDate;
      if (!refDateStr) return false;
      const refDate = new Date(refDateStr);
      if (isNaN(refDate.getTime())) return false;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const diffTime = today.getTime() - refDate.getTime();
      const days = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

      if (agingBucketFilter === '0_30') return days <= 30;
      if (agingBucketFilter === '31_60') return days >= 31 && days <= 60;
      if (agingBucketFilter === '61_90') return days >= 61 && days <= 90;
      if (agingBucketFilter === '90_plus') return days > 90;
      return true;
    })();

    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'overdue'
        ? isOverdue(bill.dueDate, bill.customerBalanceDue) || bill.customerPaymentStatus === 'overdue'
        : statusFilter === 'pending'
        ? bill.orderStatus === 'pending' || bill.orderStatus === 'in_production'
        : statusFilter === 'unpaid'
        ? bill.customerPaymentStatus === 'unpaid' || bill.customerBalanceDue > 0
        : statusFilter === 'completed'
        ? bill.orderStatus === 'completed' || bill.customerPaymentStatus === 'fully_paid'
        : true;

    const matchesOrderStatus = (() => {
      if (orderStatusFilter === 'all') return true;
      if (orderStatusFilter === 'pending_or_in_production') {
        return bill.orderStatus === 'pending' || bill.orderStatus === 'in_production' || !bill.orderStatus;
      }
      if (orderStatusFilter === 'pending') {
        return bill.orderStatus === 'pending' || !bill.orderStatus;
      }
      return bill.orderStatus === orderStatusFilter;
    })();

    const matchesTax =
      taxFilter === 'all'
        ? true
        : taxFilter === 'gst'
        ? bill.customerTaxType === 'gst'
        : taxFilter === 'non_gst'
        ? bill.customerTaxType === 'non_gst'
        : taxFilter === 'qr'
        ? bill.manufacturerTaxType === 'non_gst'
        : true;

    const matchesLocation =
      locationFilter === 'all'
        ? true
        : (bill.customerCity || '').toLowerCase() === locationFilter.toLowerCase();

    // Profit Margin Percentage Filter
    const matchesProfitMargin = (() => {
      if (profitMarginFilter === 'all') return true;
      const margin = bill.profitMarginPercent !== undefined ? bill.profitMarginPercent : (
        bill.totalSaleAmount > 0 ? ((bill.netProfit || 0) / bill.totalSaleAmount) * 100 : 0
      );
      if (profitMarginFilter === 'loss') return margin < 0;
      if (profitMarginFilter === 'low_margin') return margin < 8;
      if (profitMarginFilter === 'below_target') return margin < 15;
      if (profitMarginFilter === 'healthy') return margin >= 15 && margin <= 25;
      if (profitMarginFilter === 'high_margin') return margin > 25;
      return true;
    })();

    return (
      matchesSearch &&
      matchesCustomer &&
      matchesManufacturer &&
      matchesPartyName &&
      matchesDateRange &&
      matchesPaymentStatus &&
      matchesAgingBucket &&
      matchesStatus &&
      matchesOrderStatus &&
      matchesTax &&
      matchesLocation &&
      matchesProfitMargin
    );
  }).sort((a, b) => {
    if (sortBy === 'margin_asc') {
      const mA = a.profitMarginPercent ?? (a.totalSaleAmount > 0 ? ((a.netProfit || 0) / a.totalSaleAmount) * 100 : 0);
      const mB = b.profitMarginPercent ?? (b.totalSaleAmount > 0 ? ((b.netProfit || 0) / b.totalSaleAmount) * 100 : 0);
      return mA - mB;
    }
    if (sortBy === 'margin_desc') {
      const mA = a.profitMarginPercent ?? (a.totalSaleAmount > 0 ? ((a.netProfit || 0) / a.totalSaleAmount) * 100 : 0);
      const mB = b.profitMarginPercent ?? (b.totalSaleAmount > 0 ? ((b.netProfit || 0) / b.totalSaleAmount) * 100 : 0);
      return mB - mA;
    }
    if (sortBy === 'profit_asc') {
      return (a.netProfit || 0) - (b.netProfit || 0);
    }
    if (sortBy === 'profit_desc') {
      return (b.netProfit || 0) - (a.netProfit || 0);
    }
    if (sortBy === 'amount_desc') {
      return (b.totalSaleAmount || 0) - (a.totalSaleAmount || 0);
    }
    if (sortBy === 'amount_asc') {
      return (a.totalSaleAmount || 0) - (b.totalSaleAmount || 0);
    }
    if (sortBy === 'date_asc') {
      return new Date(a.date || a.billDate).getTime() - new Date(b.date || b.billDate).getTime();
    }
    // default date_desc
    return new Date(b.date || b.billDate).getTime() - new Date(a.date || a.billDate).getTime();
  });

  // Filtered Ledger Summary Totals
  const totalFilteredAmount = filteredBills.reduce((acc, b) => acc + (b.totalSaleAmount || 0), 0);
  const totalFilteredPaid = filteredBills.reduce((acc, b) => acc + (b.customerPaidAmount || 0), 0);
  const totalFilteredDue = filteredBills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

  // Quick Payment Due totals across all bills
  const paymentDueBills = bills.filter((b) => (b.customerBalanceDue || 0) > 0);
  const paymentDueCount = paymentDueBills.length;
  const paymentDueTotal = paymentDueBills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

  const activeFiltersCount =
    (searchQuery ? 1 : 0) +
    (customerFilter !== 'all' ? 1 : 0) +
    (manufacturerFilter !== 'all' ? 1 : 0) +
    (partyNameFilter !== 'all' ? 1 : 0) +
    (paymentStatusFilter !== 'all' ? 1 : 0) +
    (orderStatusFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (taxFilter !== 'all' ? 1 : 0) +
    (locationFilter !== 'all' ? 1 : 0) +
    (profitMarginFilter !== 'all' ? 1 : 0) +
    (sortBy !== 'date_desc' ? 1 : 0) +
    (startDate || endDate ? 1 : 0);

  const isAllSelected =
    filteredBills.length > 0 &&
    filteredBills.every((b) => selectedBillIds.includes(b.id));

  const isSomeSelected = selectedBillIds.length > 0;

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedBillIds([]);
    } else {
      setSelectedBillIds(filteredBills.map((b) => b.id));
    }
  };

  // Global overdue & approaching due calculations across entire bill collection
  const overdueBillsList = useMemo(() => {
    return bills.filter(
      (b) =>
        (b.customerBalanceDue || 0) > 0 &&
        (isOverdue(b.dueDate, b.customerBalanceDue) || b.customerPaymentStatus === 'overdue')
    );
  }, [bills]);

  const totalOverdueAmount = useMemo(() => {
    return overdueBillsList.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);
  }, [overdueBillsList]);

  const approachingDueBillsList = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return bills.filter((b) => {
      if ((b.customerBalanceDue || 0) <= 0 || isOverdue(b.dueDate, b.customerBalanceDue)) return false;
      if (!b.dueDate) return false;
      const due = new Date(b.dueDate);
      due.setHours(0, 0, 0, 0);
      const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      return diffDays >= 0 && diffDays <= 3;
    });
  }, [bills]);

  const totalApproachingDueAmount = useMemo(() => {
    return approachingDueBillsList.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);
  }, [approachingDueBillsList]);

  const overdueBillsInView = useMemo(() => {
    return filteredBills.filter((b) => {
      const isUnpaidOrPartially =
        b.customerPaymentStatus === 'unpaid' ||
        b.customerPaymentStatus === 'partially_paid' ||
        b.customerPaymentStatus === 'overdue' ||
        (b.customerBalanceDue || 0) > 0;
      return isUnpaidOrPartially && isOverdue(b.dueDate, b.customerBalanceDue);
    });
  }, [filteredBills]);

  const handleSelectAllOverdue = () => {
    const overdueIds = overdueBillsInView.map((b) => b.id);
    setSelectedBillIds(overdueIds);
  };

  const toggleSelectBill = (id: string) => {
    setSelectedBillIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkMarkAsPaid = () => {
    if (selectedBillIds.length === 0) return;
    setPendingBulkAction('mark_bills_paid');
  };

  const handleBulkQuickPay = () => {
    if (selectedBillIds.length === 0) return;
    const targetBills = bills.filter((b) => selectedBillIds.includes(b.id) && (b.customerBalanceDue || 0) > 0);
    if (targetBills.length === 0) {
      onNotify?.('⚡ All selected bills are already fully settled!');
      return;
    }

    if (onBulkMarkAsPaid) {
      onBulkMarkAsPaid(selectedBillIds);
    } else {
      selectedBillIds.forEach((id) => {
        const target = bills.find((b) => b.id === id);
        if (target) {
          target.customerPaymentStatus = 'fully_paid';
          target.customerPaidAmount = target.totalSaleAmount;
          target.customerBalanceDue = 0;
        }
      });
    }

    const totalSettledAmt = targetBills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);
    onNotify?.(`⚡ Quick Pay: 1-Click marked ${targetBills.length} selected bill(s) as Fully Paid (Total: ${formatCurrency(totalSettledAmt)})!`);
    setSelectedBillIds([]);
  };

  const handleBulkDelete = () => {
    if (selectedBillIds.length === 0) return;
    setPendingBulkAction('delete_bills');
  };

  const handleConfirmBulkAction = () => {
    if (!pendingBulkAction || selectedBillIds.length === 0) return;

    if (pendingBulkAction === 'mark_bills_paid') {
      if (onBulkMarkAsPaid) {
        onBulkMarkAsPaid(selectedBillIds);
      } else {
        selectedBillIds.forEach((id) => {
          const target = bills.find((b) => b.id === id);
          if (target) {
            target.customerPaymentStatus = 'fully_paid';
            target.customerPaidAmount = target.totalSaleAmount;
            target.customerBalanceDue = 0;
          }
        });
      }
    } else if (pendingBulkAction === 'delete_bills') {
      if (onBulkDeleteBills) {
        onBulkDeleteBills(selectedBillIds);
      } else {
        selectedBillIds.forEach((id) => onDeleteBill(id));
      }
    }

    setSelectedBillIds([]);
    setPendingBulkAction(null);
  };

  const handleBulkExportCSV = () => {
    if (selectedBillIds.length === 0) return;
    const selectedBills = bills.filter((b) => selectedBillIds.includes(b.id));
    exportBillsToCSV(
      selectedBills,
      `Jainam_ERP_Selected_Bills_${new Date().toISOString().split('T')[0]}.csv`
    );
  };

  const handleBulkPdfExport = () => {
    const targetBills =
      selectedBillIds.length > 0
        ? bills.filter((b) => selectedBillIds.includes(b.id))
        : filteredBills;

    if (targetBills.length === 0) return;

    const reportTitle =
      selectedBillIds.length > 0
        ? `Consolidated PDF Export (${targetBills.length} Selected Invoices)`
        : `Consolidated Filtered Invoices Report (${targetBills.length} Bills)`;

    generateConsolidatedBillsPdf(targetBills, reportTitle);
    onNotify?.(`Generated consolidated PDF report containing ${targetBills.length} invoice(s)!`);
  };

  const handleQuickPay = (bill: Bill) => {
    if (bill.customerBalanceDue <= 0) {
      onNotify?.(`Bill #${bill.billNumber} is already fully settled!`);
      return;
    }

    const payAmount = bill.customerBalanceDue;
    if (onAddCustomerPayment) {
      onAddCustomerPayment(bill.id, {
        date: new Date().toISOString().split('T')[0],
        amount: payAmount,
        paymentMode: 'cash',
        referenceNo: `QUICKPAY-${Math.floor(1000 + Math.random() * 9000)}`,
        notes: 'Quick Pay instant 1-click settlement',
      });
      onNotify?.(`⚡ Quick Pay: Bill #${bill.billNumber} (${bill.customerName}) settled in full with ${formatCurrency(payAmount)}!`);
    } else if (onBulkMarkAsPaid) {
      onBulkMarkAsPaid([bill.id]);
      onNotify?.(`⚡ Quick Pay: Bill #${bill.billNumber} marked as Fully Paid!`);
    }
  };

  return (
    <div className="space-y-4 pb-12">
      {/* FILTERED BILLS SUMMARY STATS BAR */}
      <BillsSummaryCards
        bills={bills}
        filteredBills={filteredBills}
        totalFilteredAmount={totalFilteredAmount}
        totalFilteredDue={totalFilteredDue}
        totalFilteredPaid={totalFilteredPaid}
      />

      {/* LIVE 3-SERIES NUMBERING TRACKER */}
      <ActiveSeriesTracker bills={bills} />

      {/* Header Controls */}
      <div className="flex flex-col gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Real-time Search Input & Advanced Filter Pop-over Button */}
          <div className="flex items-center gap-2 flex-1 max-w-xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search customer name, manufacturer name, bill #, transporter, or item..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium text-slate-900 placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
                  title="Clear search query"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              onClick={() => setShowAdvancedSearchModal(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer shadow-xs whitespace-nowrap border ${
                activeFiltersCount > 0
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm ring-2 ring-indigo-300'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200/90'
              }`}
              title="Open Advanced Search & Filters Pop-over (Status & Date Range)"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Advanced Search</span>
              {activeFiltersCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white text-indigo-700 font-black">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setShowAgingReport(!showAgingReport)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black rounded-xl transition-all cursor-pointer shadow-xs ${
                showAgingReport || agingBucketFilter !== 'all'
                  ? 'bg-amber-600 text-white border border-amber-500 shadow-sm'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/90'
              }`}
              title="Open Accounts Receivable Aging Report (0-30, 31-60, 61-90, 90+ days)"
            >
              <Clock className="w-4 h-4 text-amber-700 font-bold" />
              <span>Aging Report</span>
              {agingData.totalOutstanding > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-200/90 text-amber-950 font-black">
                  {formatCurrency(agingData.totalOutstanding)}
                </span>
              )}
            </button>

            {onOpenBulkWhatsApp && (
              <button
                onClick={() => onOpenBulkWhatsApp()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors shadow-xs cursor-pointer"
                title="Launch Bulk WhatsApp Payment Reminders Tool"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Bulk WhatsApp</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 bg-purple-50 border border-purple-200/90 px-2.5 py-1.5 rounded-xl text-xs shadow-2xs">
              <Crown className="w-3.5 h-3.5 text-purple-700 shrink-0" />
              <span className="font-extrabold text-purple-950 text-[11px] shrink-0">High-Value &ge;</span>
              <select
                value={highValueThreshold}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setHighValueThreshold(val);
                  localStorage.setItem('jp_high_value_threshold', val.toString());
                  onNotify?.(`High-Value badge threshold updated to ${formatCurrency(val)}`);
                }}
                className="font-black text-purple-900 bg-white border border-purple-300 rounded-lg px-2 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 cursor-pointer"
                title="Bills with total sale amount equal or greater than this user-defined threshold display a High-Value priority badge"
              >
                <option value={50000}>₹50,000</option>
                <option value={100000}>₹1,00,000 (Default)</option>
                <option value={200000}>₹2,00,000</option>
                <option value={500000}>₹5,00,000</option>
                <option value={1000000}>₹10,00,000</option>
              </select>
            </div>

            {/* Quick Pay Mode Toggle */}
            <button
              type="button"
              onClick={() => setIsQuickPayMode(!isQuickPayMode)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black rounded-xl transition-all cursor-pointer shadow-xs border active:scale-95 ${
                isQuickPayMode
                  ? 'bg-gradient-to-r from-amber-500 to-emerald-500 text-slate-950 border-amber-300 ring-2 ring-amber-400/50 shadow-md animate-pulse'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
              }`}
              title="Quick Pay Mode: Enables 1-click bulk and inline mark-as-paid settlement for multiple selected bills"
            >
              <Zap className={`w-4 h-4 ${isQuickPayMode ? 'text-slate-950 fill-slate-950' : 'text-amber-600'}`} />
              <span>Quick Pay {isQuickPayMode ? 'ON' : 'Mode'}</span>
            </button>

            <button
              onClick={() => setShowCompareModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-extrabold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title="Compare two bills side-by-side to highlight rates, quantities, and totals variance"
            >
              <Scale className="w-4 h-4 text-indigo-600" />
              <span>Compare Bills</span>
              {selectedBillIds.length === 2 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-indigo-600 text-white font-black animate-pulse">
                  2 Selected
                </span>
              )}
            </button>

            <button
              onClick={handleBulkPdfExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all cursor-pointer shadow-xs border border-indigo-500"
              title="Generates a single, consolidated PDF containing current view filtered bills or selected bills"
            >
              <Download className="w-4 h-4 text-indigo-200" />
              <span>Bulk PDF Export</span>
            </button>

            <button
              onClick={() => exportBillsToExcel(filteredBills)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>

            <button
              type="button"
              id="bills-list-auto-extract-btn"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('open_bill_extractor', { detail: { docType: 'sales_bill' } }));
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title="Automate Bill Extraction: Upload Photo / PDF to extract data automatically"
            >
              <Sparkles className="w-4 h-4 text-indigo-600 animate-pulse" />
              <span>Auto-Extract (AI)</span>
            </button>

            <button
              type="button"
              id="bills-list-bulk-queue-btn"
              onClick={() => {
                window.dispatchEvent(new CustomEvent('open_bulk_queue_wizard'));
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-black bg-stone-900 hover:bg-stone-800 text-stone-100 rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 border border-stone-800"
              title="Enterprise 100+ Bulk Document Queue & Assisted Entry Wizard: Drag-and-drop 100+ files with side-by-side verification and memory safeguards"
            >
              <Layers className="w-4 h-4 text-amber-400" />
              <span>Bulk Queue Wizard (100+)</span>
            </button>

            <button
              onClick={onNewBill}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ New Bill</span>
            </button>
          </div>
        </div>

        {/* Quick Pay Mode Active Banner */}
        {isQuickPayMode && (
          <div className="bg-[#FAF8F5] text-stone-800 p-3 px-4 rounded-2xl shadow-md border border-amber-300 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-amber-100 text-amber-800 rounded-xl shrink-0 font-black shadow-2xs border border-amber-200">
                <Zap className="w-4 h-4 fill-amber-700 animate-bounce" />
              </div>
              <div>
                <span className="font-black text-stone-900 text-sm block">
                  ⚡ 1-Click Quick Pay Mode Active
                </span>
                <span className="text-stone-600 text-[11px]">
                  Select any bills with checkboxes and click &apos;Quick Pay Selected&apos; below, or click any row&apos;s Quick Pay button to settle immediately.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {selectedBillIds.length > 0 ? (
                <button
                  type="button"
                  onClick={handleBulkQuickPay}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-md active:scale-95"
                >
                  <Zap className="w-4 h-4 text-white fill-white animate-pulse" />
                  <span>1-Click Pay ({selectedBillIds.length} Selected)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const dueIds = filteredBills.filter((b) => (b.customerBalanceDue || 0) > 0).map((b) => b.id);
                    setSelectedBillIds(dueIds);
                  }}
                  className="px-3 py-1.5 bg-stone-800 hover:bg-stone-900 text-[#FAF8F5] rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95"
                >
                  <span>Select All Unsettled ({filteredBills.filter((b) => (b.customerBalanceDue || 0) > 0).length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsQuickPayMode(false)}
                className="px-2.5 py-1.5 bg-stone-200 hover:bg-stone-300 text-stone-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Exit Quick Pay
              </button>
            </div>
          </div>
        )}

        {/* Quick Filter Toolbar Container */}
        <BillsFilterBar
          activeDatePreset={activeDatePreset}
          activeFiltersCount={activeFiltersCount}
          agingBucketFilter={agingBucketFilter}
          agingData={agingData}
          applyDatePreset={applyDatePreset}
          approachingDueBillsList={approachingDueBillsList}
          availableAllParties={availableAllParties}
          availableCustomers={availableCustomers}
          availableLocations={availableLocations}
          availableManufacturers={availableManufacturers}
          bills={bills}
          customerFilter={customerFilter}
          endDate={endDate}
          filteredBills={filteredBills}
          handleClearAllFilters={handleClearAllFilters}
          isNonGstUnlocked={isNonGstUnlocked}
          locationFilter={locationFilter}
          manufacturerFilter={manufacturerFilter}
          orderStatusFilter={orderStatusFilter}
          overdueBillsList={overdueBillsList}
          partyNameFilter={partyNameFilter}
          paymentDueCount={paymentDueCount}
          paymentDueTotal={paymentDueTotal}
          paymentStatusFilter={paymentStatusFilter}
          profitMarginFilter={profitMarginFilter}
          searchQuery={searchQuery}
          setActiveDatePreset={setActiveDatePreset}
          setAgingBucketFilter={setAgingBucketFilter}
          setCustomerFilter={setCustomerFilter}
          setEndDate={setEndDate}
          setLocationFilter={setLocationFilter}
          setManufacturerFilter={setManufacturerFilter}
          setOrderStatusFilter={setOrderStatusFilter}
          setPartyNameFilter={setPartyNameFilter}
          setPaymentStatusFilter={setPaymentStatusFilter}
          setProfitMarginFilter={setProfitMarginFilter}
          setSearchQuery={setSearchQuery}
          setShowAgingReport={setShowAgingReport}
          setShowStatusLegend={setShowStatusLegend}
          setSortBy={setSortBy}
          setStartDate={setStartDate}
          setTaxFilter={setTaxFilter}
          showStatusLegend={showStatusLegend}
          sortBy={sortBy}
          startDate={startDate}
          taxFilter={taxFilter}
          totalFilteredAmount={totalFilteredAmount}
          totalFilteredDue={totalFilteredDue}
          totalFilteredPaid={totalFilteredPaid}
        />
      </div>

      {/* FULL ACCOUNTS RECEIVABLE AGING REPORT DASHBOARD PANEL */}
      {(showAgingReport || agingBucketFilter !== 'all') && (
        <div className="bg-[#FAF8F5] text-stone-800 rounded-2xl p-5 border border-[#DFD8CC] shadow-xs space-y-5 animate-in fade-in duration-200">
          {/* Header & Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E5DFD5]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-100 text-amber-800 border border-amber-200 rounded-xl shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-black text-stone-900 flex items-center gap-2">
                    <span>Accounts Receivable Aging Report</span>
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold border border-amber-300">
                    {agingData.openBillsCount} Open Bills • Total Outstanding: {formatCurrency(agingData.totalOutstanding)}
                  </span>
                </div>
                <p className="text-xs text-stone-600 mt-0.5">
                  Categorizes outstanding customer balances into 0-30, 31-60, 61-90, and 90+ day time buckets to identify overdue accounts.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {/* Aging Basis Switcher */}
              <div className="flex items-center bg-[#F5F2EB] p-1 rounded-xl border border-[#DFD8CC] text-xs font-bold">
                <span className="px-2 text-stone-500 text-[10px] font-black uppercase">Age From:</span>
                <button
                  type="button"
                  onClick={() => setAgingBasis('invoice_date')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer text-[11px] font-extrabold ${
                    agingBasis === 'invoice_date'
                      ? 'bg-amber-700 text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Invoice Date
                </button>
                <button
                  type="button"
                  onClick={() => setAgingBasis('due_date')}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer text-[11px] font-extrabold ${
                    agingBasis === 'due_date'
                      ? 'bg-amber-700 text-white shadow-2xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Due Date
                </button>
              </div>

              {agingBucketFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setAgingBucketFilter('all')}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Show All Buckets</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowAgingReport(false);
                  setAgingBucketFilter('all');
                }}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                title="Close Aging Report"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* 4 Bucket Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* Bucket 0-30 */}
            {(() => {
              const b = agingData.buckets['0_30'];
              const pct = agingData.totalOutstanding > 0 ? (b.amount / agingData.totalOutstanding) * 100 : 0;
              const isActive = agingBucketFilter === '0_30';
              return (
                <div
                  onClick={() => setAgingBucketFilter(isActive ? 'all' : '0_30')}
                  className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group ${
                    isActive
                      ? 'bg-emerald-950/90 border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 hover:border-emerald-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      🟢 0 – 30 Days
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">Current</span>
                  </div>

                  <div className="mt-2.5">
                    <div className="text-xl font-black text-white">
                      {formatCurrency(b.amount)}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300 mt-1">
                      <span>{b.count} Bill{b.count !== 1 ? 's' : ''}</span>
                      <span className="font-extrabold text-emerald-400">{pct.toFixed(1)}% of total</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-700/60 h-1.5 rounded-full mt-2.5 overflow-hidden">
                    <div className="bg-emerald-400 h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }}></div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-emerald-300 group-hover:text-emerald-200">
                    <span>{isActive ? '✓ Filtering 0-30 Days' : 'Click to filter list'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })()}

            {/* Bucket 31-60 */}
            {(() => {
              const b = agingData.buckets['31_60'];
              const pct = agingData.totalOutstanding > 0 ? (b.amount / agingData.totalOutstanding) * 100 : 0;
              const isActive = agingBucketFilter === '31_60';
              return (
                <div
                  onClick={() => setAgingBucketFilter(isActive ? 'all' : '31_60')}
                  className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group ${
                    isActive
                      ? 'bg-amber-950/90 border-amber-400 ring-2 ring-amber-400/50 shadow-lg'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 hover:border-amber-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      🟡 31 – 60 Days
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">Aging</span>
                  </div>

                  <div className="mt-2.5">
                    <div className="text-xl font-black text-white">
                      {formatCurrency(b.amount)}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300 mt-1">
                      <span>{b.count} Bill{b.count !== 1 ? 's' : ''}</span>
                      <span className="font-extrabold text-amber-400">{pct.toFixed(1)}% of total</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-700/60 h-1.5 rounded-full mt-2.5 overflow-hidden">
                    <div className="bg-amber-400 h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }}></div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-amber-300 group-hover:text-amber-200">
                    <span>{isActive ? '✓ Filtering 31-60 Days' : 'Click to filter list'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })()}

            {/* Bucket 61-90 */}
            {(() => {
              const b = agingData.buckets['61_90'];
              const pct = agingData.totalOutstanding > 0 ? (b.amount / agingData.totalOutstanding) * 100 : 0;
              const isActive = agingBucketFilter === '61_90';
              return (
                <div
                  onClick={() => setAgingBucketFilter(isActive ? 'all' : '61_90')}
                  className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group ${
                    isActive
                      ? 'bg-orange-950/90 border-orange-400 ring-2 ring-orange-400/50 shadow-lg'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 hover:border-orange-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-500/20 text-orange-300 border border-orange-500/30">
                      🟠 61 – 90 Days
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">High Risk</span>
                  </div>

                  <div className="mt-2.5">
                    <div className="text-xl font-black text-white">
                      {formatCurrency(b.amount)}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300 mt-1">
                      <span>{b.count} Bill{b.count !== 1 ? 's' : ''}</span>
                      <span className="font-extrabold text-orange-400">{pct.toFixed(1)}% of total</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-700/60 h-1.5 rounded-full mt-2.5 overflow-hidden">
                    <div className="bg-orange-400 h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }}></div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-orange-300 group-hover:text-orange-200">
                    <span>{isActive ? '✓ Filtering 61-90 Days' : 'Click to filter list'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })()}

            {/* Bucket 90+ */}
            {(() => {
              const b = agingData.buckets['90_plus'];
              const pct = agingData.totalOutstanding > 0 ? (b.amount / agingData.totalOutstanding) * 100 : 0;
              const isActive = agingBucketFilter === '90_plus';
              return (
                <div
                  onClick={() => setAgingBucketFilter(isActive ? 'all' : '90_plus')}
                  className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group ${
                    isActive
                      ? 'bg-rose-950/90 border-rose-400 ring-2 ring-rose-400/50 shadow-lg'
                      : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700/80 hover:border-rose-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-rose-400" />
                      <span>90+ Days</span>
                    </span>
                    <span className="text-[11px] font-bold text-rose-400">Critical</span>
                  </div>

                  <div className="mt-2.5">
                    <div className="text-xl font-black text-white">
                      {formatCurrency(b.amount)}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-300 mt-1">
                      <span>{b.count} Bill{b.count !== 1 ? 's' : ''}</span>
                      <span className="font-extrabold text-rose-400">{pct.toFixed(1)}% of total</span>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-700/60 h-1.5 rounded-full mt-2.5 overflow-hidden">
                    <div className="bg-rose-500 h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, pct)}%` }}></div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-rose-300 group-hover:text-rose-200">
                    <span>{isActive ? '✓ Filtering 90+ Days' : 'Click to filter list'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Customer Breakdown Table */}
          {agingData.customerList.length > 0 && (
            <div className="bg-[#FAF7F2] p-4 rounded-xl border border-[#DFD8CC] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-700" />
                  <h4 className="text-xs font-black uppercase tracking-wider text-stone-800">
                    Party-Wise Outstanding Aging ({agingData.customerList.length} Customers)
                  </h4>
                </div>

                <div className="relative max-w-xs w-full">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    placeholder="Search party name..."
                    value={agingCustomerQuery}
                    onChange={(e) => setAgingCustomerQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#DFD8CC] rounded-lg text-stone-800 placeholder:text-stone-400 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-stone-700">
                  <thead className="bg-[#F5F2EB] text-stone-600 uppercase text-[10px] font-bold border-b border-[#DFD8CC]">
                    <tr>
                      <th className="py-2.5 px-3">Customer / Party Name</th>
                      <th className="py-2.5 px-3 text-right text-emerald-700">0–30 Days</th>
                      <th className="py-2.5 px-3 text-right text-amber-700">31–60 Days</th>
                      <th className="py-2.5 px-3 text-right text-orange-700">61–90 Days</th>
                      <th className="py-2.5 px-3 text-right text-rose-700">90+ Days</th>
                      <th className="py-2.5 px-3 text-right font-black text-stone-900">Total Outstanding</th>
                      <th className="py-2.5 px-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5DFD5]">
                    {agingData.customerList
                      .filter((c) => !agingCustomerQuery || c.customerName.toLowerCase().includes(agingCustomerQuery.toLowerCase()))
                      .map((c) => (
                        <tr key={c.customerName} className="hover:bg-[#F5F2EB]/60 transition-colors">
                          <td className="py-2.5 px-3 font-extrabold text-stone-900">
                            <div>{c.customerName}</div>
                            {c.city && <span className="text-[10px] font-semibold text-stone-500">📍 {c.city}</span>}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                            {c.b0_30 > 0 ? formatCurrency(c.b0_30) : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-amber-700">
                            {c.b31_60 > 0 ? formatCurrency(c.b31_60) : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-orange-700">
                            {c.b61_90 > 0 ? formatCurrency(c.b61_90) : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-black text-rose-700">
                            {c.b90_plus > 0 ? formatCurrency(c.b90_plus) : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-stone-900">
                            {formatCurrency(c.totalDue)}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                setCustomerFilter(c.customerName);
                              }}
                              className="px-2.5 py-1 text-[11px] font-extrabold bg-stone-800 hover:bg-stone-900 text-[#FAF8F5] rounded-lg transition-colors cursor-pointer"
                              title={`Filter bills for ${c.customerName}`}
                            >
                              View Bills
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* PERSISTENT / TOGGLEABLE STATUS LEGEND PANEL */}
      {showStatusLegend && (
        <div className="bg-[#FAF8F5] text-stone-800 rounded-2xl p-4 border border-[#DFD8CC] shadow-xs space-y-3 animate-fade-in">
          <div className="flex items-center justify-between pb-2 border-b border-[#E5DFD5]">
            <div className="flex items-center gap-2">
              <div className="p-1 bg-amber-100 text-amber-800 rounded-lg border border-amber-200">
                <Info className="w-4 h-4" />
              </div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-stone-900">
                Status Legend & Color Indicator Guide
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setShowStatusLegend(false)}
              className="text-xs font-bold text-stone-500 hover:text-stone-900 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Hide Legend</span>
            </button>
          </div>

          {/* Quick Badges Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="flex items-center gap-2 bg-[#F5F2EB] p-2 rounded-xl border border-[#DFD8CC]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
              <div>
                <span className="font-extrabold text-emerald-800 block text-xs">Fully Paid</span>
                <span className="text-[10px] text-stone-500">Balance due = ₹0</span>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-[#F5F2EB] p-2 rounded-xl border border-[#DFD8CC]">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
              <div>
                <span className="font-extrabold text-amber-800 block text-xs">Partially Paid</span>
                <span className="text-[10px] text-stone-500">Partial deposit collected</span>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-[#F5F2EB] p-2 rounded-xl border border-[#DFD8CC]">
              <span className="w-2.5 h-2.5 rounded-full bg-stone-400 shrink-0"></span>
              <div>
                <span className="font-extrabold text-stone-700 block text-xs">Unpaid</span>
                <span className="text-[10px] text-stone-500">No payment received yet</span>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-[#F5F2EB] p-2 rounded-xl border border-[#DFD8CC]">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0"></span>
              <div>
                <span className="font-extrabold text-rose-700 block text-xs">Overdue</span>
                <span className="text-[10px] text-stone-500">Due date passed</span>
              </div>
            </div>
          </div>

          {/* Detailed Explanations */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-[11px] text-stone-600 border-t border-[#E5DFD5]">
            {/* Customer Receivables */}
            <div className="bg-[#FAF7F2] p-2.5 rounded-xl border border-[#DFD8CC] space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                💳 Customer Payment Status
              </span>
              <ul className="space-y-1 text-stone-600 leading-snug">
                <li><strong className="text-emerald-700">Fully Paid:</strong> Complete sale amount collected.</li>
                <li><strong className="text-amber-700">Partially Paid:</strong> Part payment received; remaining balance pending.</li>
                <li><strong className="text-stone-700">Unpaid:</strong> Bill generated, zero payment received.</li>
                <li><strong className="text-rose-700">Overdue:</strong> Payment deadline exceeded with balance due.</li>
              </ul>
            </div>

            {/* Order Statuses */}
            <div className="bg-[#FAF7F2] p-2.5 rounded-xl border border-[#DFD8CC] space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                📦 Order Lifecycle
              </span>
              <ul className="space-y-1 text-stone-600 leading-snug">
                <li><strong className="text-amber-700">Pending:</strong> Order queued; design artwork pending confirmation.</li>
                <li><strong className="text-stone-800">In Production:</strong> Factory manufacturing / printing active.</li>
                <li><strong className="text-blue-700">Delivered:</strong> Goods dispatched / delivered to customer.</li>
                <li><strong className="text-emerald-700">Completed:</strong> Order fulfilled and fully settled.</li>
              </ul>
            </div>

            {/* Settlement Routing */}
            <div className="bg-[#FAF7F2] p-2.5 rounded-xl border border-[#DFD8CC] space-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 block">
                🏛️ Costing & Tax Badges
              </span>
              <ul className="space-y-1 text-stone-600 leading-snug">
                <li><strong className="text-emerald-700">GST Bank Account:</strong> Official tax bill routed via corporate bank account.</li>
                <li><strong className="text-amber-800">Direct QR / Cash:</strong> Manufacturer job settled directly via UPI QR or cash.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Real-time Filter Results Summary Bar */}
      {(searchQuery ||
        customerFilter !== 'all' ||
        manufacturerFilter !== 'all' ||
        locationFilter !== 'all' ||
        statusFilter !== 'all' ||
        taxFilter !== 'all') && (
        <div className="px-4 py-2 bg-indigo-50/70 border border-indigo-200/80 rounded-xl text-xs font-bold text-indigo-900 flex items-center justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2 py-0.5 bg-indigo-600 text-white rounded-md text-[11px] font-extrabold">
              {filteredBills.length} of {bills.length} Bills
            </span>
            {searchQuery && (
              <span className="text-slate-600">
                Matching &quot;<strong className="text-indigo-900">{searchQuery}</strong>&quot;
              </span>
            )}
            {customerFilter !== 'all' && (
              <span className="text-slate-600">
                Customer: <strong className="text-indigo-900">{customerFilter}</strong>
              </span>
            )}
            {manufacturerFilter !== 'all' && (
              <span className="text-slate-600">
                Manufacturer: <strong className="text-indigo-900">{manufacturerFilter}</strong>
              </span>
            )}
          </div>
          <span className="text-[11px] text-indigo-700 font-semibold">
            Filtered Total Value: {formatCurrency(filteredBills.reduce((acc, b) => acc + b.totalSaleAmount, 0))}
          </span>
        </div>
      )}

      {/* Bulk Action Sticky Banner */}
      {selectedBillIds.length > 0 && (
        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 px-5 rounded-2xl shadow-md border border-[#DFD8CC] flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-center gap-3">
            <span
              className="px-2.5 py-1 rounded-lg text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1.5"
              title={`Active selection count and total aggregated sales value for bulk operations (${selectedBillIds.length} invoice(s) selected)`}
            >
              <CheckSquare className="w-4 h-4 text-amber-700" />
              <span>Bulk Actions: {selectedBillIds.length} Bill{selectedBillIds.length > 1 ? 's' : ''} Selected</span>
            </span>
            <span className="text-xs text-stone-600 hidden md:inline">
              Selected Value:{' '}
              <strong className="text-emerald-700 font-bold">
                {formatCurrency(
                  bills
                    .filter((b) => selectedBillIds.includes(b.id))
                    .reduce((sum, b) => sum + b.totalSaleAmount, 0)
                )}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleSelectAllOverdue}
              disabled={overdueBillsInView.length === 0}
              className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs border ${
                overdueBillsInView.length > 0
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400/30 active:scale-95'
                  : 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed opacity-60'
              }`}
              title="Select all bills where status is unpaid or partially_paid and due date is in the past"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-200" />
              <span>Select All Overdue ({overdueBillsInView.length})</span>
            </button>

            {/* Sequential Bulk Print Queue */}
            <button
              onClick={() => setIsBulkPrintQueueOpen(true)}
              className="px-3.5 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs hover:shadow-md active:scale-95 border border-amber-600/30"
              title={`Sequential Print Queue: Generates and prints ${selectedBillIds.length} selected invoice(s) sequentially in ${globalPrintPaperSize} paper format`}
            >
              <Printer className="w-3.5 h-3.5 text-amber-200 animate-pulse" />
              <span>Bulk Print ({selectedBillIds.length})</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] bg-amber-900/60 text-amber-100 font-mono border border-amber-400/40 font-extrabold uppercase">
                {globalPrintPaperSize}
              </span>
            </button>

            {/* Single Document Batch Print */}
            <button
              onClick={() => setIsSingleBatchPrintOpen(true)}
              className="px-3.5 py-1.5 bg-stone-800 hover:bg-stone-900 text-[#FAF8F5] rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs hover:shadow-md active:scale-95 border border-stone-700"
              title={`Print Selected: Generates a single print-friendly document containing all ${selectedBillIds.length} selected bills for continuous batch printing`}
            >
              <Layers className="w-3.5 h-3.5 text-amber-300" />
              <span>Print Selected ({selectedBillIds.length})</span>
            </button>

            {/* Quick Pay 1-Click Button */}
            <button
              onClick={handleBulkQuickPay}
              className="px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-emerald-600 hover:from-amber-400 hover:to-emerald-500 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-sm hover:shadow-md active:scale-95 border border-amber-300/30"
              title="1-Click Quick Pay: Instantly marks all selected bills as Fully Paid and clears remaining balance due"
            >
              <Zap className="w-3.5 h-3.5 text-amber-200 fill-amber-200 animate-bounce" />
              <span>Quick Pay Selected ({selectedBillIds.length})</span>
            </button>

            <button
              onClick={() => setShowCompareModal(true)}
              className={`px-3 py-1.5 text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs rounded-xl ${
                selectedBillIds.length === 2
                  ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white shadow-md ring-2 ring-indigo-300/40 animate-pulse'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
              title="Side-by-Side Audit: Compares itemized rates, quantities, tax preferences, and payment balances between selected bills"
            >
              <Scale className="w-3.5 h-3.5 text-indigo-200" />
              <span>Compare {selectedBillIds.length === 2 ? 'Selected (2)' : 'Bills'}</span>
            </button>

            {onOpenBulkWhatsApp && (
              <button
                onClick={() => onOpenBulkWhatsApp(selectedBillIds)}
                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                title="Batch Messaging: Generates pre-filled WhatsApp payment reminder links with outstanding balances for selected bills"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Bulk WhatsApp Reminders ({selectedBillIds.length})</span>
              </button>
            )}

            <button
              onClick={handleBulkMarkAsPaid}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              title="Marks all selected bills as fully paid and updates payment history with zero remaining balance"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark as Paid</span>
            </button>

            <button
              onClick={handleBulkPdfExport}
              className="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs border border-indigo-500"
              title="Generates a single, consolidated PDF containing all selected bills with invoice summaries and table items"
            >
              <Download className="w-3.5 h-3.5 text-indigo-200" />
              <span>Bulk PDF Export ({selectedBillIds.length})</span>
            </button>

            <button
              onClick={handleBulkExportCSV}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              title="Downloads detailed CSV spreadsheet export containing itemized data, party details, and settlement status for selected bills"
            >
              <Download className="w-3.5 h-3.5 text-indigo-200" />
              <span>Export CSV</span>
            </button>

            <button
              onClick={handleBulkDelete}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
              title="Permanently removes selected bills and their associated payment records from the system after confirmation"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Selected</span>
            </button>

            <button
              onClick={() => setSelectedBillIds([])}
              className="p-1.5 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
              title="Deselect all bills and dismiss bulk action menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Bills Table */}
      <BillsTable
        agingBasis={agingBasis}
        approachingDueBillsList={approachingDueBillsList}
        filteredBills={filteredBills}
        handleQuickPay={handleQuickPay}
        handleSelectAllOverdue={handleSelectAllOverdue}
        highValueThreshold={highValueThreshold}
        isAllSelected={isAllSelected}
        isSomeSelected={isSomeSelected}
        onDeleteBill={onDeleteBill}
        onDuplicateBill={onDuplicateBill}
        onEditBill={onEditBill}
        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
        onOpenRecentActions={onOpenRecentActions}
        onOpenTransportCopy={setSelectedBillForTransportCopy}
        onSelectBill={onSelectBill}
        overdueBillsInView={overdueBillsInView}
        overdueBillsList={overdueBillsList}
        selectedBillIds={selectedBillIds}
        setPaymentStatusFilter={setPaymentStatusFilter}
        setSelectedBillForEmail={setSelectedBillForEmail}
        setSelectedBillForPrint={setSelectedBillForPrint}
        setSelectedBillForReminder={setSelectedBillForReminder}
        setSelectedBillIds={setSelectedBillIds}
        toggleSelectAll={toggleSelectAll}
        toggleSelectBill={toggleSelectBill}
        totalApproachingDueAmount={totalApproachingDueAmount}
        totalOverdueAmount={totalOverdueAmount}
      />

      {selectedBillForTransportCopy && (
        <TransportCopyModal
          bill={selectedBillForTransportCopy}
          onClose={() => setSelectedBillForTransportCopy(null)}
        />
      )}

      <AnimatePresence>
        {selectedBillForPrint && (
          <PrintPreviewModal
            bill={selectedBillForPrint}
            onClose={() => setSelectedBillForPrint(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedBillForEmail && (
          <EmailInvoiceModal
            isOpen={!!selectedBillForEmail}
            onClose={() => setSelectedBillForEmail(null)}
            bill={selectedBillForEmail}
            party={
              parties.find(
                (p) =>
                  p.id === selectedBillForEmail.customerId ||
                  p.name.toLowerCase() === selectedBillForEmail.customerName.toLowerCase()
              ) || undefined
            }
            onEmailSent={(recipient, method) => {
              onNotify?.(`Tax invoice #${selectedBillForEmail.billNumber} dispatched to ${recipient} via ${method}`);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedBillForReminder && (
          <SingleOverdueReminderModal
            isOpen={!!selectedBillForReminder}
            onClose={() => setSelectedBillForReminder(null)}
            bill={selectedBillForReminder}
            party={
              parties.find(
                (p) =>
                  p.id === selectedBillForReminder.customerId ||
                  p.name.toLowerCase() === selectedBillForReminder.customerName.toLowerCase()
              ) || null
            }
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pendingBulkAction && (
          <BulkActionConfirmationModal
            isOpen={!!pendingBulkAction}
            onClose={() => setPendingBulkAction(null)}
            actionType={pendingBulkAction}
            title={
              pendingBulkAction === 'delete_bills'
                ? `Confirm Bulk Deletion (${selectedBillIds.length} Bills)`
                : `Confirm Bulk Mark as Paid (${selectedBillIds.length} Bills)`
            }
            items={selectedBillIds.map((id) => {
              const b = bills.find((item) => item.id === id);
              return {
                id: id,
                label: b?.billNumber || id,
                date: b?.billDate,
                partyName: b?.customerName,
                amount: b?.totalSaleAmount || 0,
                balanceDue: b?.customerBalanceDue || 0,
                status: b?.customerPaymentStatus,
              };
            })}
            onConfirm={handleConfirmBulkAction}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showCompareModal && (
          <CompareBillsModal
            isOpen={showCompareModal}
            onClose={() => setShowCompareModal(false)}
            bills={bills}
            initialBill1Id={selectedBillIds[0]}
            initialBill2Id={selectedBillIds[1]}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBulkPrintQueueOpen && (
          <BulkPrintQueueModal
            isOpen={isBulkPrintQueueOpen}
            selectedBillIds={selectedBillIds}
            bills={bills}
            onClose={() => setIsBulkPrintQueueOpen(false)}
            onClearSelection={() => setSelectedBillIds([])}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isSingleBatchPrintOpen && (
          <SingleBatchPrintModal
            isOpen={isSingleBatchPrintOpen}
            selectedBillIds={selectedBillIds}
            bills={bills}
            onClose={() => setIsSingleBatchPrintOpen(false)}
            onClearSelection={() => setSelectedBillIds([])}
          />
        )}
      </AnimatePresence>

      <AdvancedSearchModal
        isOpen={showAdvancedSearchModal}
        onClose={() => setShowAdvancedSearchModal(false)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        paymentStatusFilter={paymentStatusFilter}
        setPaymentStatusFilter={setPaymentStatusFilter}
        orderStatusFilter={orderStatusFilter}
        setOrderStatusFilter={setOrderStatusFilter}
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        activeDatePreset={activeDatePreset}
        applyDatePreset={applyDatePreset}
        customerFilter={customerFilter}
        setCustomerFilter={setCustomerFilter}
        partyNameFilter={partyNameFilter}
        setPartyNameFilter={setPartyNameFilter}
        taxFilter={taxFilter}
        setTaxFilter={setTaxFilter}
        locationFilter={locationFilter}
        setLocationFilter={setLocationFilter}
        availableCustomers={availableCustomers}
        availableParties={availableAllParties}
        availableLocations={availableLocations}
        onResetFilters={handleClearAllFilters}
        activeFiltersCount={activeFiltersCount}
      />
    </div>
  );
};
