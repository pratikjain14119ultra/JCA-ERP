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
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Stat 1: Filtered Invoices Count */}
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
              Filtered Invoices
            </span>
            <div className="text-lg font-black text-slate-900 mt-0.5">
              {filteredBills.length}{' '}
              <span className="text-xs font-bold text-slate-400">/ {bills.length}</span>
            </div>
          </div>
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 2: Total Value */}
        <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl border border-[#E5DFD5] shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 block">
              Total Value
            </span>
            <div className="text-base sm:text-lg font-black text-stone-900 mt-0.5 truncate">
              {formatCurrency(totalFilteredAmount)}
            </div>
          </div>
          <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl border border-amber-200 shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 3: Total Balance Due */}
        <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl border border-rose-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700 block">
              Total Balance Due
            </span>
            <div className="text-base sm:text-lg font-black text-rose-700 mt-0.5 truncate">
              {formatCurrency(totalFilteredDue)}
            </div>
          </div>
          <div className="p-2.5 bg-rose-100 text-rose-700 rounded-xl border border-rose-200 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 4: Total Received */}
        <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl border border-emerald-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
              Total Received
            </span>
            <div className="text-base sm:text-lg font-black text-emerald-800 mt-0.5 truncate">
              {formatCurrency(totalFilteredPaid)}
            </div>
          </div>
          <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-xl border border-emerald-200 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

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
        <div className="pt-3 border-t border-[#E5DFD5] space-y-3">
          <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl shadow-xs border border-[#E5DFD5] space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#E5DFD5]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-100 text-amber-800 rounded-lg border border-amber-200">
                  <Zap className="w-4 h-4 text-amber-700 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-extrabold text-xs text-stone-900 uppercase tracking-wider flex items-center gap-2">
                    <span>Quick Filter Toolbar</span>
                    <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      Workload Management
                    </span>
                  </h3>
                  <p className="text-[10px] text-stone-500">
                    Filter invoices instantly by status or time period to streamline payment collection and dispatch
                  </p>
                </div>
              </div>

              {(paymentStatusFilter !== 'all' || activeDatePreset !== 'all' || startDate !== '' || endDate !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setPaymentStatusFilter('all');
                    applyDatePreset('all');
                    setOrderStatusFilter('all');
                    setAgingBucketFilter('all');
                  }}
                  className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-rose-700 text-[11px] font-bold rounded-lg border border-[#DFD8CC] transition-all cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3 h-3 text-rose-600" />
                  <span>Clear Quick Filters</span>
                </button>
              )}
            </div>

            {/* Status Quick Filters Row */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500 block">
                Filter by Payment Status
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('all')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'all'
                      ? 'bg-stone-800 text-[#FAF8F5] border-stone-800 shadow-2xs font-extrabold'
                      : 'bg-white text-stone-700 border-[#DFD8CC] hover:bg-[#F5F2EB]'
                  }`}
                >
                  <span>All Bills</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-stone-200 text-stone-800 font-black">
                    {bills.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('unpaid')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'unpaid'
                      ? 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-400/40'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <span>🚨 Unpaid</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-200 text-rose-900 font-black">
                    {bills.filter((b) => b.customerPaymentStatus === 'unpaid' || ((b.customerPaidAmount || 0) === 0 && (b.customerBalanceDue || 0) > 0)).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter(paymentStatusFilter === 'overdue' ? 'all' : 'overdue')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'overdue'
                      ? 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-400/40 font-black'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>⏰ Overdue</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-200 text-rose-900 font-black">
                    {overdueBillsList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter(paymentStatusFilter === 'due_soon' ? 'all' : 'due_soon')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'due_soon'
                      ? 'bg-amber-600 text-white border-amber-500 shadow-md ring-2 ring-amber-300/40 font-black'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>⏳ Due in 3 Days</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-200 text-amber-900 font-black">
                    {approachingDueBillsList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('payment_due')}
                  className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'payment_due'
                      ? 'bg-amber-600 text-white border-amber-500 shadow-md ring-2 ring-amber-300/40 font-black'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>⏳ Payment Due</span>
                  <span className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
                    paymentStatusFilter === 'payment_due' ? 'bg-amber-800 text-amber-100' : 'bg-amber-200 text-amber-900'
                  }`}>
                    {paymentDueCount} ({formatCurrency(paymentDueTotal)})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('partially_paid')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'partially_paid'
                      ? 'bg-orange-600 text-white border-orange-500 shadow-md ring-2 ring-orange-400/40'
                      : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
                  }`}
                >
                  <span>🌗 Partially Paid</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('fully_paid')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'fully_paid'
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-md ring-2 ring-emerald-400/40'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <span>✅ Fully Paid</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-200 text-emerald-900 font-black">
                    {bills.filter((b) => b.customerPaymentStatus === 'fully_paid' || (b.customerBalanceDue || 0) <= 0).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setOrderStatusFilter(orderStatusFilter === 'pending_or_in_production' ? 'all' : 'pending_or_in_production')}
                  className={`px-3.5 py-1.5 text-xs font-black rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    orderStatusFilter === 'pending_or_in_production'
                      ? 'bg-stone-800 text-[#FAF8F5] border-stone-800 shadow-md'
                      : 'bg-stone-50 text-stone-700 border-[#DFD8CC] hover:bg-[#F5F2EB]'
                  }`}
                  title="Filter bills with pending or in_production status for active production prioritization"
                >
                  <span>⚙️ Active Orders</span>
                  <span className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
                    orderStatusFilter === 'pending_or_in_production' ? 'bg-stone-900 text-amber-200' : 'bg-stone-200 text-stone-800'
                  }`}>
                    {bills.filter((b) => b.orderStatus === 'pending' || b.orderStatus === 'in_production' || !b.orderStatus).length}
                  </span>
                </button>
              </div>
            </div>

            {/* Date Range Quick Filters Row */}
            <div className="space-y-1.5 pt-2 border-t border-[#E5DFD5]">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500 block">
                Filter by Date Range
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none flex-wrap sm:flex-nowrap">
                <div className="flex items-center bg-[#F5F2EB] border border-[#DFD8CC] p-1 rounded-xl gap-1 text-xs font-bold shrink-0">
                  <span className="px-2 text-stone-700 flex items-center gap-1 text-[11px]">
                    <Calendar className="w-3.5 h-3.5 text-amber-700" />
                    Quick Date:
                  </span>
                  {[
                    { id: 'all', label: 'All Time' },
                    { id: 'today', label: 'Today' },
                    { id: 'this_week', label: 'This Week' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'last_month', label: 'Last Month' },
                    { id: 'this_fy', label: 'This FY' },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyDatePreset(preset.id as any)}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer font-extrabold text-[11px] ${
                        activeDatePreset === preset.id
                          ? 'bg-amber-700 text-white shadow-xs'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Custom Date Bounds */}
                <div className="flex items-center gap-1.5 bg-[#F5F2EB] border border-[#DFD8CC] px-3 py-1 rounded-xl text-xs shrink-0">
                  <span className="text-[10px] font-bold text-stone-500 uppercase">From</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActiveDatePreset('custom');
                    }}
                    className="bg-transparent text-stone-800 font-bold focus:outline-none cursor-pointer text-xs"
                  />
                  <span className="text-[10px] font-bold text-stone-500 uppercase">To</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActiveDatePreset('custom');
                    }}
                    className="bg-transparent text-stone-800 font-bold focus:outline-none cursor-pointer text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Aging Bucket Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none pt-2 border-t border-slate-100">
            <span className="text-[11px] font-black text-slate-500 flex items-center gap-1 shrink-0">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              Aging Bucket:
            </span>
            <button
              type="button"
              onClick={() => setAgingBucketFilter('all')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === 'all'
                  ? 'bg-stone-800 text-stone-100 border-stone-800 shadow-2xs'
                  : 'bg-[#FAF7F2] text-stone-700 border-[#DFD8CC] hover:bg-stone-200'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('0_30');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '0_30'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs font-black'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              🟢 0–30 Days ({agingData.buckets['0_30'].count})
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('31_60');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '31_60'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs font-black'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              🟡 31–60 Days ({agingData.buckets['31_60'].count})
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('61_90');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '61_90'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-2xs font-black'
                  : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
              }`}
            >
              🟠 61–90 Days ({agingData.buckets['61_90'].count})
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('90_plus');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '90_plus'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-2xs font-black'
                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
              }`}
            >
              🔴 90+ Days ({agingData.buckets['90_plus'].count})
            </button>

            {/* Quick Profit Margin Performance Pills */}
            <span className="text-[11px] font-black text-slate-500 flex items-center gap-1 shrink-0 ml-2 pl-2 border-l border-slate-200">
              <Percent className="w-3.5 h-3.5 text-amber-600" />
              Margin Health:
            </span>
            <button
              type="button"
              onClick={() => setProfitMarginFilter(profitMarginFilter === 'below_target' ? 'all' : 'below_target')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                profitMarginFilter === 'below_target'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs font-black'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
              }`}
              title="Filter low performing orders with profit margin under 15%"
            >
              <span>⚠️ Low Margin &lt;15%</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-900/20">
                {bills.filter((b) => (b.profitMarginPercent || 0) < 15).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setProfitMarginFilter(profitMarginFilter === 'loss' ? 'all' : 'loss')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                profitMarginFilter === 'loss'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-2xs font-black'
                  : 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
              }`}
              title="Filter loss-making orders with negative profit margin"
            >
              <span>🔻 Loss &lt;0%</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-rose-900/20">
                {bills.filter((b) => (b.profitMarginPercent || 0) < 0).length}
              </span>
            </button>
          </div>

          {/* Main Filter Controls Row */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Quick Date Presets */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-0.5 text-[11px] font-bold">
              <span className="px-2 text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                Date:
              </span>
              {[
                { id: 'all', label: 'All' },
                { id: 'today', label: 'Today' },
                { id: 'this_week', label: 'This Week' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'this_fy', label: 'This FY' },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyDatePreset(preset.id as any)}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer font-extrabold ${
                    activeDatePreset === preset.id
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Custom Date Inputs */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-xl text-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setActiveDatePreset('custom');
                }}
                className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
              />
              <span className="text-[10px] font-bold text-slate-400 uppercase">To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setActiveDatePreset('custom');
                }}
                className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
              />
            </div>

            {/* Payment Status Multi-Filter */}
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                paymentStatusFilter !== 'all'
                  ? 'bg-amber-600 text-white border border-amber-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">💳 All Payment Statuses</option>
              <option value="payment_due">⚠️ Payment Due (Balance &gt; ₹0)</option>
              <option value="overdue">⏰ Overdue Receivables ({overdueBillsList.length})</option>
              <option value="due_soon">⏳ Due in 3 Days ({approachingDueBillsList.length})</option>
              <option value="unpaid">🚨 Unpaid Bills</option>
              <option value="partially_paid">⏳ Partially Paid</option>
              <option value="fully_paid">✅ Fully Paid (₹0 Due)</option>
            </select>

            {/* Order Production & Delivery Status Filter */}
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                orderStatusFilter !== 'all'
                  ? 'bg-blue-600 text-white border border-blue-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
              title="Filter by order status (e.g. pending, dispatched, delivered)"
            >
              <option value="all">📦 All Order Statuses</option>
              <option value="pending_or_in_production">🏭 Pending & In Production ({bills.filter((b) => b.orderStatus === 'pending' || b.orderStatus === 'in_production' || !b.orderStatus).length})</option>
              <option value="pending">⏳ Pending ({bills.filter((b) => b.orderStatus === 'pending' || !b.orderStatus).length})</option>
              <option value="in_production">⚙️ In Production ({bills.filter((b) => b.orderStatus === 'in_production').length})</option>
              <option value="dispatched">🚚 Dispatched ({bills.filter((b) => b.orderStatus === 'dispatched').length})</option>
              <option value="delivered">📫 Delivered ({bills.filter((b) => b.orderStatus === 'delivered').length})</option>
              <option value="completed">✅ Completed ({bills.filter((b) => b.orderStatus === 'completed').length})</option>
              <option value="cancelled">❌ Cancelled ({bills.filter((b) => b.orderStatus === 'cancelled').length})</option>
            </select>

            {/* Unified Party Filter */}
            <select
              value={partyNameFilter}
              onChange={(e) => setPartyNameFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                partyNameFilter !== 'all'
                  ? 'bg-purple-600 text-white border border-purple-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">🏢 All Parties ({availableAllParties.length})</option>
              {availableAllParties.map((p) => (
                <option key={p} value={p}>
                  🏢 {p}
                </option>
              ))}
            </select>

            {/* Customer Filter */}
            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                customerFilter !== 'all'
                  ? 'bg-indigo-600 text-white border border-indigo-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">👤 Customer: All ({availableCustomers.length})</option>
              {availableCustomers.map((cust) => (
                <option key={cust} value={cust}>
                  👤 {cust}
                </option>
              ))}
            </select>

            {/* Manufacturer Filter */}
            <select
              value={manufacturerFilter}
              onChange={(e) => setManufacturerFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                manufacturerFilter !== 'all'
                  ? 'bg-rose-600 text-white border border-rose-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">🏭 Mfg: All ({availableManufacturers.length})</option>
              {availableManufacturers.map((mfg) => (
                <option key={mfg} value={mfg}>
                  🏭 {mfg}
                </option>
              ))}
            </select>

            {/* Location Filter */}
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 font-medium cursor-pointer hover:bg-slate-100"
            >
              <option value="all">📍 All Cities</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  📍 {loc}
                </option>
              ))}
            </select>

            {/* Tax Type Filter */}
            <select
              value={taxFilter}
              onChange={(e) => setTaxFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 font-medium cursor-pointer hover:bg-slate-100"
            >
              <option value="all">📄 All Tax Types</option>
              <option value="gst">Customer GST Bills</option>
              {isNonGstUnlocked && (
                <option value="non_gst">Customer Non-GST Bills</option>
              )}
              <option value="qr">Manufacturer Direct QR / Cash</option>
            </select>

            {/* Profit Margin % Filter */}
            <select
              value={profitMarginFilter}
              onChange={(e) => setProfitMarginFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 font-bold cursor-pointer transition-colors ${
                profitMarginFilter !== 'all'
                  ? 'bg-amber-600 text-white border border-amber-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
              title="Filter invoices by profit margin percentage to identify low-performing orders"
            >
              <option value="all">📊 Margin: All</option>
              <option value="loss">🔻 Loss / Negative (&lt; 0%)</option>
              <option value="low_margin">⚠️ Critical Low (&lt; 8%)</option>
              <option value="below_target">⚠️ Below Target (&lt; 15%)</option>
              <option value="healthy">🟢 Healthy (15% – 25%)</option>
              <option value="high_margin">💎 High Margin (&gt; 25%)</option>
            </select>

            {/* Sort Invoices Selector */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                sortBy !== 'date_desc'
                  ? 'bg-indigo-700 text-white border border-indigo-700 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
              title="Sort invoices by date, profit margin percentage, profit amount, or sale amount"
            >
              <option value="date_desc">📅 Date: Newest First</option>
              <option value="date_asc">📅 Date: Oldest First</option>
              <option value="margin_asc">📉 Margin %: Lowest First (Low-Performing)</option>
              <option value="margin_desc">📈 Margin %: Highest First (Top Drivers)</option>
              <option value="profit_asc">📉 Net Profit: Lowest First</option>
              <option value="profit_desc">📈 Net Profit: Highest First</option>
              <option value="amount_desc">💰 Amount: High to Low</option>
              <option value="amount_asc">💰 Amount: Low to High</option>
            </select>

            {/* Status Legend Toggle Button */}
            <button
              type="button"
              onClick={() => setShowStatusLegend(!showStatusLegend)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border ${
                showStatusLegend
                  ? 'bg-slate-800 text-white border-slate-700 shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
              }`}
              title="Toggle Status Legend & Color Indicator Panel"
            >
              <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
              <span>Status Legend</span>
              {showStatusLegend ? (
                <ChevronUp className="w-3.5 h-3.5 opacity-70" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              )}
            </button>

            {/* Clear All Filters Button */}
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="px-3 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer flex items-center gap-1 border border-rose-200 ml-auto"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Filters ({activeFiltersCount})</span>
              </button>
            )}
          </div>

          {/* Active Filter Tags */}
          {activeFiltersCount > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[11px]">
              <span className="font-extrabold text-slate-400 uppercase tracking-wider text-[10px]">
                Active Filters:
              </span>

              {searchQuery && (
                <span className="px-2.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-300 rounded-lg font-bold flex items-center gap-1">
                  Search: "{searchQuery}"
                  <button onClick={() => setSearchQuery('')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {(startDate || endDate) && (
                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-lg font-bold flex items-center gap-1">
                  Date: {startDate || 'Start'} ➔ {endDate || 'Today'}
                  <button onClick={() => applyDatePreset('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {paymentStatusFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg font-bold flex items-center gap-1">
                  Status: {paymentStatusFilter.replace('_', ' ').toUpperCase()}
                  <button onClick={() => setPaymentStatusFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {partyNameFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-purple-100 text-purple-900 border border-purple-300 rounded-lg font-bold flex items-center gap-1">
                  Party: {partyNameFilter}
                  <button onClick={() => setPartyNameFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {customerFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-lg font-bold flex items-center gap-1">
                  Customer: {customerFilter}
                  <button onClick={() => setCustomerFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {manufacturerFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-rose-100 text-rose-900 border border-rose-300 rounded-lg font-bold flex items-center gap-1">
                  Mfg: {manufacturerFilter}
                  <button onClick={() => setManufacturerFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {locationFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-300 rounded-lg font-bold flex items-center gap-1">
                  City: {locationFilter}
                  <button onClick={() => setLocationFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {profitMarginFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-bold flex items-center gap-1">
                  Margin: {profitMarginFilter.replace('_', ' ').toUpperCase()}
                  <button onClick={() => setProfitMarginFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {sortBy !== 'date_desc' && (
                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-lg font-bold flex items-center gap-1">
                  Sort: {sortBy.replace('_', ' ').toUpperCase()}
                  <button onClick={() => setSortBy('date_desc')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Filtered Summary Metrics Strip */}
          <div className="bg-[#FAF8F5] text-stone-800 p-3 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs border border-[#E5DFD5]">
            <div className="flex items-center gap-2 font-black">
              <SlidersHorizontal className="w-4 h-4 text-amber-700" />
              <span>
                Filtered Set ({filteredBills.length} of {bills.length} Bills)
              </span>
            </div>

            <div className="flex items-center gap-4 flex-wrap text-xs">
              <div>
                <span className="text-[10px] text-stone-500 block font-semibold uppercase">Total Sale Value</span>
                <span className="font-extrabold text-stone-900">{formatCurrency(totalFilteredAmount)}</span>
              </div>

              <div>
                <span className="text-[10px] text-stone-500 block font-semibold uppercase">Total Received</span>
                <span className="font-extrabold text-emerald-700">{formatCurrency(totalFilteredPaid)}</span>
              </div>

              <div>
                <span className="text-[10px] text-stone-500 block font-semibold uppercase">Outstanding Due</span>
                <span className="font-extrabold text-rose-700">{formatCurrency(totalFilteredDue)}</span>
              </div>
            </div>
          </div>
        </div>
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
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Quick Selection Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/80 border-b border-slate-200/80 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-extrabold text-slate-700 flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
              <span>Selection Tools:</span>
            </span>
            <button
              type="button"
              onClick={toggleSelectAll}
              className="px-2.5 py-1 text-[11px] font-extrabold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/90 rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="Toggle select all visible bills"
            >
              {isAllSelected ? 'Deselect All' : `Select All (${filteredBills.length})`}
            </button>
            <button
              type="button"
              onClick={handleSelectAllOverdue}
              disabled={overdueBillsInView.length === 0}
              className={`px-2.5 py-1 text-[11px] font-black rounded-lg transition-all border flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                overdueBillsInView.length > 0
                  ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 active:scale-95'
                  : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
              }`}
              title="Automatically selects all bills where status is unpaid or partially_paid and due date is in the past"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-200" />
              <span>Select All Overdue</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-950/40 text-rose-100 border border-rose-400/30">
                {overdueBillsInView.length}
              </span>
            </button>
            {onOpenRecentActions && (
              <button
                type="button"
                onClick={onOpenRecentActions}
                className="px-2.5 py-1 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                title="View Recent Actions & Revert Last 3 Bulk Operations"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                <span>Recent Actions (Undo)</span>
              </button>
            )}
          </div>
          {/* Visual Due Date Warning Alert Ribbon */}
          {(overdueBillsList.length > 0 || approachingDueBillsList.length > 0) && (
            <div className="bg-[#FAF8F5] text-stone-900 rounded-xl p-3.5 border border-rose-300 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-rose-100 text-rose-700 rounded-xl border border-rose-200 shrink-0">
                  <AlertTriangle className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-sm text-stone-900 flex items-center gap-1.5">
                      Critical Due Date Attention Required
                    </span>
                    {overdueBillsList.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white border border-rose-400/40">
                        {overdueBillsList.length} Overdue ({formatCurrency(totalOverdueAmount)})
                      </span>
                    )}
                    {approachingDueBillsList.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                        {approachingDueBillsList.length} Due Soon ({formatCurrency(totalApproachingDueAmount)})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 mt-0.5">
                    {overdueBillsList.length > 0
                      ? `${overdueBillsList.length} customer invoice(s) have passed their due dates. Follow up via WhatsApp or record incoming payments.`
                      : `${approachingDueBillsList.length} invoice(s) are due within the next 3 days.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {overdueBillsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPaymentStatusFilter('overdue')}
                    className="px-3 py-1.5 text-xs font-black bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>View {overdueBillsList.length} Overdue</span>
                  </button>
                )}
                {approachingDueBillsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPaymentStatusFilter('due_soon')}
                    className="px-3 py-1.5 text-xs font-black bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>View {approachingDueBillsList.length} Due Soon</span>
                  </button>
                )}
                {onOpenBulkWhatsApp && overdueBillsList.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenBulkWhatsApp}
                    className="px-3 py-1.5 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5 border border-emerald-400/40"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Send Bulk WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {selectedBillIds.length > 0 && (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-extrabold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200/60">
                {selectedBillIds.length} of {filteredBills.length} Selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedBillIds([])}
                className="text-slate-500 hover:text-slate-700 font-bold underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="py-3.5 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(input) => {
                      if (input) {
                        input.indeterminate = isSomeSelected && !isAllSelected;
                      }
                    }}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                    title="Select / Deselect All Visible Bills"
                  />
                </th>
                <th className="py-3.5 px-4">Bill No & Date</th>
                <th className="py-3.5 px-4">Customer Sale</th>
                <th className="py-3.5 px-4">Item Details (Unit Conv)</th>
                <th className="py-3.5 px-4">Manufacturer Costing</th>
                <th className="py-3.5 px-4">Profit & Margin</th>
                <th className="py-3.5 px-4 text-center">Order Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    No matching bills found. Create a new bill or clear search filters.
                  </td>
                </tr>
              ) : (
                filteredBills.map((bill) => {
                  const firstItem = bill.items[0];
                  const isDirectQr = bill.manufacturerTaxType === 'non_gst';
                  const isSelected = selectedBillIds.includes(bill.id);
                  const billIsOverdue = isOverdue(bill.dueDate, bill.customerBalanceDue);
                  const daysLate = billIsOverdue ? getDaysOverdue(bill.dueDate) : 0;

                  // Approaching due check (within 3 days)
                  const daysUntilDue = (() => {
                    if (!bill.dueDate || (bill.customerBalanceDue || 0) <= 0 || billIsOverdue) return null;
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const due = new Date(bill.dueDate);
                    due.setHours(0, 0, 0, 0);
                    const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                    return diffDays >= 0 && diffDays <= 3 ? diffDays : null;
                  })();
                  const billIsApproachingDue = daysUntilDue !== null;

                  return (
                    <tr
                      key={bill.id}
                      className={`transition-colors group ${
                        isSelected
                          ? 'bg-indigo-50/70 border-l-4 border-indigo-600'
                          : billIsOverdue
                          ? 'bg-rose-50/40 hover:bg-rose-100/50 border-l-4 border-rose-600'
                          : billIsApproachingDue
                          ? 'bg-amber-50/40 hover:bg-amber-100/50 border-l-4 border-amber-500'
                          : 'hover:bg-indigo-50/30'
                      }`}
                    >
                      {/* Selection Checkbox */}
                      <td className="py-3.5 px-3 w-10 text-center align-top">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectBill(bill.id)}
                          className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer mt-1"
                        />
                      </td>

                      {/* Bill No & Date */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors">
                            {bill.billNumber}
                          </span>
                          {bill.isHistorical && (
                            <span
                              className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200"
                              title="Historical Backfill (Before Go-Live Date) — excluded from live balances & stock"
                            >
                              Historical
                            </span>
                          )}
                          {bill.totalSaleAmount >= highValueThreshold && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-amber-300 border border-purple-400/50 shadow-2xs cursor-help"
                              title={`High-Value Account (Total ${formatCurrency(bill.totalSaleAmount)} >= threshold ${formatCurrency(highValueThreshold)})`}
                            >
                              <Crown className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                              <span>High-Value</span>
                            </span>
                          )}
                          {bill.attachments && bill.attachments.length > 0 && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200"
                              title={`${bill.attachments.length} scanned document/receipt attachment(s)`}
                            >
                              <Camera className="w-3 h-3 text-emerald-600" />
                              <span>{bill.attachments.length}</span>
                            </span>
                          )}
                          {billIsOverdue && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white shadow-2xs animate-pulse">
                              <AlertTriangle className="w-3 h-3" /> Overdue
                            </span>
                          )}
                          {billIsApproachingDue && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 border border-amber-400 shadow-2xs">
                              <Clock className="w-3 h-3 text-slate-950" /> {daysUntilDue === 0 ? 'Due Today' : `Due in ${daysUntilDue}d`}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Date: {formatDate(bill.date)}
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            billIsOverdue
                              ? 'text-rose-700 font-black'
                              : billIsApproachingDue
                              ? 'text-amber-800 font-black'
                              : 'text-slate-400'
                          }`}
                        >
                          Due: {formatDate(bill.dueDate)}
                          {billIsOverdue && daysLate > 0 && (
                            <span className="ml-1 text-[10px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded border border-rose-300">
                              ({daysLate}d late)
                            </span>
                          )}
                          {billIsApproachingDue && (
                            <span className="ml-1 text-[10px] font-black text-amber-900 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-300">
                              ({daysUntilDue === 0 ? 'Today' : `in ${daysUntilDue}d`})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer Sale */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900">{bill.customerName}</span>
                          {bill.customerCity && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-1.5 py-0.5 rounded-md">
                              📍 {bill.customerCity}
                            </span>
                          )}
                          {bill.transportName && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 px-1.5 py-0.5 rounded-md" title={`LR: ${bill.lrNumber || 'N/A'}`}>
                              🚚 {bill.transportName}
                            </span>
                          )}
                          {bill.category && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black bg-purple-50 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md shadow-2xs" title={`Product Category Tag: ${bill.category}`}>
                              <Tag className="w-3 h-3 text-purple-600" />
                              <span>{bill.category}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-0.5">
                          Total: {formatCurrency(bill.totalSaleAmount)}
                          <span className="text-[10px] text-slate-400 ml-1">
                            ({bill.customerTaxType === 'gst' ? 'GST 18%' : 'Non-GST'})
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          {billIsOverdue ? (
                            <div className="flex flex-col gap-1 items-start">
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-rose-600 text-white shadow-2xs inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> OVERDUE ({daysLate}d)
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedBillForReminder(bill)}
                                className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer hover:scale-[1.02] active:scale-95 border border-emerald-500"
                                title="Recommended Action: Send personalized WhatsApp reminder with pre-filled outstanding balance details"
                              >
                                <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
                                <MessageSquare className="w-3 h-3 text-white" />
                                <span>Recommended Action</span>
                              </button>
                            </div>
                          ) : (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                bill.customerPaymentStatus === 'fully_paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : bill.customerPaymentStatus === 'overdue'
                                  ? 'bg-rose-100 text-rose-800'
                                  : bill.customerPaymentStatus === 'partially_paid'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {bill.customerPaymentStatus.replace('_', ' ').toUpperCase()}
                            </span>
                          )}
                          {bill.customerBalanceDue > 0 && (() => {
                            const refDateStr = agingBasis === 'due_date' ? (bill.dueDate || bill.date || bill.billDate) : (bill.date || bill.billDate || bill.dueDate);
                            let days = 0;
                            if (refDateStr) {
                              const d = new Date(refDateStr);
                              if (!isNaN(d.getTime())) {
                                const today = new Date();
                                today.setHours(0, 0, 0, 0);
                                days = Math.max(0, Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
                              }
                            }
                            let badgeStyle = 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold';
                            let tagText = '0-30d';
                            if (days > 90) {
                              badgeStyle = 'bg-rose-100 text-rose-900 border-rose-300 font-black';
                              tagText = '90+d';
                            } else if (days > 60) {
                              badgeStyle = 'bg-orange-100 text-orange-900 border-orange-300 font-extrabold';
                              tagText = '61-90d';
                            } else if (days > 30) {
                              badgeStyle = 'bg-amber-100 text-amber-900 border-amber-300 font-bold';
                              tagText = '31-60d';
                            }

                            return (
                              <span className="inline-flex items-center gap-1.5">
                                <span className="text-[10px] text-rose-600 font-extrabold">
                                  Due: {formatCurrency(bill.customerBalanceDue)}
                                </span>
                                <span className={`text-[9px] px-1.5 py-0.2 rounded border ${badgeStyle}`} title={`Outstanding Age: ${days} days`}>
                                  ⏳ {tagText} ({days}d)
                                </span>
                              </span>
                            );
                          })()}
                        </div>
                      </td>

                      {/* Item details & Unit Conversion */}
                      <td className="py-3.5 px-4 align-top max-w-xs">
                        {firstItem ? (
                          <div>
                            <div className="font-semibold text-slate-800 line-clamp-1">
                              {firstItem.description}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                              <span>Bought: {firstItem.buyQty} {firstItem.buyUnit}</span>
                              <ArrowRight className="w-3 h-3 text-slate-400" />
                              <span>Sold: {firstItem.sellQty} {firstItem.sellUnit}</span>
                            </div>
                            <div className="text-[10px] text-indigo-600 font-medium mt-0.5">
                              Buy @ {formatCurrency(firstItem.buyRate)}/{firstItem.buyUnit} | Sell @ {formatCurrency(firstItem.sellRate)}/{firstItem.sellUnit}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Manufacturer Costing */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-medium text-slate-800">{bill.manufacturerName}</div>
                        <div className="text-xs font-semibold text-slate-800 mt-0.5">
                          Cost: {formatCurrency(bill.totalCostAmount)}
                        </div>
                        <div className="mt-1 flex items-center gap-1">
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
                          {bill.manufacturerBalanceDue > 0 && (
                            <span className="text-[10px] text-purple-700 font-semibold">
                              Payable: {formatCurrency(bill.manufacturerBalanceDue)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Profit & Margin */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-extrabold text-emerald-700 text-sm flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>{formatCurrency(bill.netProfit)}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className={`text-[10px] font-black px-1.5 py-0.2 rounded ${
                              bill.profitMarginPercent >= 15
                                ? 'bg-emerald-100 text-emerald-900'
                                : bill.profitMarginPercent >= 8
                                ? 'bg-indigo-100 text-indigo-900'
                                : bill.profitMarginPercent > 0
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-100 text-rose-900'
                            }`}
                          >
                            {bill.profitMarginPercent}% Margin
                          </span>
                        </div>
                      </td>

                      {/* Order Status */}
                      <td className="py-3.5 px-4 align-top text-center">
                        <span
                          className={`text-[10px] px-2.5 py-1 rounded-full font-extrabold uppercase ${
                            bill.orderStatus === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : bill.orderStatus === 'in_production'
                              ? 'bg-indigo-100 text-indigo-800'
                              : bill.orderStatus === 'delivered'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {bill.orderStatus.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          {bill.customerBalanceDue > 0 && (
                            <button
                              onClick={() => handleQuickPay(bill)}
                              className="px-2.5 py-1.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1 active:scale-95 border border-emerald-500 shrink-0"
                              title={`Quick Pay: Instantly log full customer payment of ${formatCurrency(bill.customerBalanceDue)} for Bill #${bill.billNumber}`}
                            >
                              <Zap className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                              <span>Quick Pay</span>
                            </button>
                          )}
                          {billIsOverdue ? (
                            <button
                              onClick={() => setSelectedBillForReminder(bill)}
                              className="px-2.5 py-1.5 text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 border border-emerald-500 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 font-black text-xs shadow-md shrink-0 hover:scale-[1.02] active:scale-95 group"
                              title="Recommended Action: Send personalized WhatsApp message pre-filled with outstanding balance details"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse shrink-0" />
                              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                              <span className="whitespace-nowrap">Recommended Action</span>
                            </button>
                          ) : bill.customerBalanceDue > 0 ? (
                            <button
                              onClick={() => setSelectedBillForReminder(bill)}
                              className="p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs"
                              title="Draft WhatsApp Payment Reminder"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="hidden xl:inline">Reminder</span>
                            </button>
                          ) : null}
                          {onEditBill && (
                            <button
                              onClick={() => onEditBill(bill)}
                              className="p-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs shadow-2xs"
                              title="Edit Bill (Date, Number, Items, Prices, Quantities, Costing)"
                            >
                              <Pencil className="w-3.5 h-3.5 text-amber-600" />
                              <span>Edit</span>
                            </button>
                          )}
                          {onDuplicateBill && (
                            <button
                              onClick={() => onDuplicateBill(bill)}
                              className="p-1.5 text-purple-700 hover:bg-purple-100 rounded-lg transition-colors cursor-pointer"
                              title="Duplicate / Reorder Bill (One-Click)"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => onSelectBill(bill)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => generateBillInvoicePdf(bill)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Download Tax Invoice PDF"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setSelectedBillForPrint(bill)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Print Invoice Preview"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setSelectedBillForEmail(bill)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title={
                              bill.customerEmail
                                ? `Email Tax Invoice PDF to ${bill.customerEmail}`
                                : 'Email Tax Invoice PDF to Customer'
                            }
                          >
                            <Mail className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => toggleSelectBill(bill.id)}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-sky-600 text-white shadow-xs ring-2 ring-sky-300/50'
                                : 'text-sky-600 hover:bg-sky-50'
                            }`}
                            title={isSelected ? 'In Print Queue (Click to remove)' : 'Add to Sequential Print Queue'}
                          >
                            <ListPlus className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Are you sure you want to delete bill ${bill.billNumber}?`)) {
                                onDeleteBill(bill.id);
                              }
                            }}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete Bill"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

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
