import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  CalendarClock,
  FileDiff,
  FileText,
  Building2,
  Search,
  Plus,
  Link2,
  Unlink,
  Download,
  Printer,
  ArrowUpDown,
  Filter,
  Check,
  X,
  ExternalLink,
  Info,
  RefreshCw,
  UserCheck,
  TrendingUp,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  HelpCircle,
  PieChart as PieChartIcon,
  BarChart3,
  Layers,
} from 'lucide-react';
import { Bill, Party, CustomerPayment } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

export interface BankStatementRow {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'credit' | 'debit';
  referenceNo?: string;
  matchedBillId?: string;
  matchedPartyName?: string;
  forceLinkedBillId?: string;
  forceLinkedBillNumber?: string;
  status?: 'pending' | 'matched' | 'posted';
}

export interface SystemPaymentRecord {
  id: string;
  billId: string;
  billNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  date: string;
  referenceNo?: string;
  mode: string;
  notes?: string;
}

export interface ReconciliationRow {
  id: string;
  status: 'matched' | 'amount_mismatch' | 'date_mismatch' | 'unrecorded_in_system' | 'unmatched_system_payment';
  systemPayment?: SystemPaymentRecord;
  bankRow?: BankStatementRow;
  amountDiff?: number; // bankRow.amount - systemPayment.amount
  dateDiffDays?: number; // bankRow date vs systemPayment date
  discrepancyReason: string;
  isForceLinked?: boolean;
}

interface BankReconciliationReportProps {
  bills: Bill[];
  parties: Party[];
  customBankRows?: BankStatementRow[];
  onAddCustomerPayment?: (billId: string, payment: Omit<CustomerPayment, 'id'>) => void;
}

// Sample initial bank statement rows for demonstration / zero-config experience if no bank statement imported yet
const DEMO_BANK_ROWS: BankStatementRow[] = [
  {
    id: 'demo-bank-1',
    date: '2026-08-01',
    description: 'NEFT CR-N213948123-JAINAM PLASTICS PAYMENT',
    amount: 150000,
    type: 'credit',
    referenceNo: 'N213948123',
    matchedPartyName: 'Jainam Plastics',
  },
  {
    id: 'demo-bank-2',
    date: '2026-08-03',
    description: 'UPI/62183910293/SHREE POLYMERS/REI',
    amount: 48000, // Intentional amount mismatch vs 50,000 system payment
    type: 'credit',
    referenceNo: '62183910293',
    matchedPartyName: 'Shree Polymers',
  },
  {
    id: 'demo-bank-3',
    date: '2026-08-07',
    description: 'IMPS/INB/73910284920/SUPREME PACK',
    amount: 75000,
    type: 'credit',
    referenceNo: '73910284920',
    matchedPartyName: 'Supreme Packaging',
  },
  {
    id: 'demo-bank-4',
    date: '2026-08-08',
    description: 'RTGS CR-R83910294-APEX INDUSTRIES',
    amount: 210000,
    type: 'credit',
    referenceNo: 'R83910294',
    matchedPartyName: 'Apex Industries',
  },
];

export const BankReconciliationReport: React.FC<BankReconciliationReportProps> = ({
  bills,
  parties,
  customBankRows,
  onAddCustomerPayment,
}) => {
  // Local state for active bank rows (combining imported rows or demo rows)
  const [bankRows, setBankRows] = useState<BankStatementRow[]>(() => {
    if (customBankRows && customBankRows.length > 0) {
      return customBankRows;
    }
    // Try reading from localStorage where BankStatementImporter might save parsed transactions
    try {
      const stored = localStorage.getItem('jainam_bank_last_imported_txns');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((t: any) => ({
            id: t.id || `bank-${Math.random()}`,
            date: t.date || new Date().toISOString().split('T')[0],
            description: t.description || 'Bank Transaction',
            amount: Number(t.amount) || 0,
            type: t.type === 'debit' ? 'debit' : 'credit',
            referenceNo: t.referenceNo,
            matchedBillId: t.matchedBillId || t.aiSuggestedBillId,
            matchedPartyName: t.matchedPartyName,
            status: t.status,
          }));
        }
      }
    } catch (e) {
      console.warn('Failed to parse cached bank transactions', e);
    }
    return DEMO_BANK_ROWS;
  });

  // Force-Link Modal State
  const [linkingBankRow, setLinkingBankRow] = useState<BankStatementRow | null>(null);
  const [selectedTargetBillId, setSelectedTargetBillId] = useState<string>('');
  const [forceLinkRefNo, setForceLinkRefNo] = useState<string>('');
  const [forceLinkNotes, setForceLinkNotes] = useState<string>('');
  const [billSearchQuery, setBillSearchQuery] = useState<string>('');

  // Table Filters State
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'discrepancies' | 'matched' | 'unmatched' | 'amount_mismatch' | 'date_mismatch' | 'unrecorded_in_system' | 'unmatched_system_payment'
  >('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Manual Bank Row Entry Modal
  const [isAddBankRowOpen, setIsAddBankRowOpen] = useState(false);
  const [newRowDate, setNewRowDate] = useState(new Date().toISOString().split('T')[0]);
  const [newRowDesc, setNewRowDesc] = useState('');
  const [newRowAmount, setNewRowAmount] = useState<number | ''>('');
  const [newRowRef, setNewRowRef] = useState('');

  // Extract all system customer payments from bills
  const systemPayments: SystemPaymentRecord[] = useMemo(() => {
    const list: SystemPaymentRecord[] = [];
    bills.forEach((b) => {
      (b.customerPayments || []).forEach((p) => {
        list.push({
          id: p.id,
          billId: b.id,
          billNumber: b.billNumber,
          customerId: b.customerId,
          customerName: b.customerName,
          amount: p.amount,
          date: p.date,
          referenceNo: p.referenceNo,
          mode: p.mode,
          notes: p.notes,
        });
      });
    });
    return list;
  }, [bills]);

  // Compute Reconciliation Table Items
  const reconciliationData = useMemo(() => {
    const creditRows = bankRows.filter((r) => r.type === 'credit');
    const usedSystemPaymentIds = new Set<string>();
    const usedBankRowIds = new Set<string>();
    const items: ReconciliationRow[] = [];

    creditRows.forEach((row) => {
      // Check if force linked first
      if (row.forceLinkedBillId) {
        const linkedBill = bills.find((b) => b.id === row.forceLinkedBillId);
        const matchedSysPayment = systemPayments.find(
          (sp) => sp.billId === row.forceLinkedBillId && !usedSystemPaymentIds.has(sp.id)
        );

        if (matchedSysPayment) {
          usedSystemPaymentIds.add(matchedSysPayment.id);
        }
        usedBankRowIds.add(row.id);

        const amountDiff = matchedSysPayment ? row.amount - matchedSysPayment.amount : 0;

        items.push({
          id: `recon-force-${row.id}`,
          status: 'matched',
          bankRow: row,
          systemPayment: matchedSysPayment || {
            id: `sys-linked-${row.id}`,
            billId: linkedBill?.id || row.forceLinkedBillId,
            billNumber: linkedBill?.billNumber || row.forceLinkedBillNumber || 'N/A',
            customerId: linkedBill?.customerId || '',
            customerName: linkedBill?.customerName || 'Force-Linked Customer',
            amount: row.amount,
            date: row.date,
            referenceNo: row.referenceNo,
            mode: 'bank_transfer',
            notes: 'Force-linked manually by user',
          },
          amountDiff,
          discrepancyReason: `Force-Linked manually to Invoice #${linkedBill?.billNumber || row.forceLinkedBillNumber || ''}`,
          isForceLinked: true,
        });
        return;
      }

      // Matching Strategy
      let matchedPay: SystemPaymentRecord | undefined;

      // 1. Reference No / UTR exact match
      if (row.referenceNo && row.referenceNo.trim().length > 2) {
        const cleanRef = row.referenceNo.trim().toLowerCase();
        matchedPay = systemPayments.find(
          (sp) =>
            !usedSystemPaymentIds.has(sp.id) &&
            sp.referenceNo &&
            sp.referenceNo.trim().toLowerCase() === cleanRef
        );
      }

      // 2. Reference in narration
      if (!matchedPay && row.description) {
        const descLower = row.description.toLowerCase();
        matchedPay = systemPayments.find(
          (sp) =>
            !usedSystemPaymentIds.has(sp.id) &&
            sp.referenceNo &&
            sp.referenceNo.trim().length > 2 &&
            descLower.includes(sp.referenceNo.trim().toLowerCase())
        );
      }

      // 3. Matched Bill ID
      if (!matchedPay && row.matchedBillId) {
        matchedPay = systemPayments.find(
          (sp) => !usedSystemPaymentIds.has(sp.id) && sp.billId === row.matchedBillId
        );
      }

      // 4. Customer Name + Exact Amount match
      if (!matchedPay && row.matchedPartyName) {
        const partyLower = row.matchedPartyName.toLowerCase();
        matchedPay = systemPayments.find(
          (sp) =>
            !usedSystemPaymentIds.has(sp.id) &&
            sp.customerName.toLowerCase().includes(partyLower) &&
            Math.abs(sp.amount - row.amount) < 1
        );
      }

      if (matchedPay) {
        usedSystemPaymentIds.add(matchedPay.id);
        usedBankRowIds.add(row.id);

        const amountDiff = row.amount - matchedPay.amount;
        const bDate = new Date(row.date).getTime();
        const sDate = new Date(matchedPay.date).getTime();
        const dateDiffDays =
          isNaN(bDate) || isNaN(sDate)
            ? 0
            : Math.round((bDate - sDate) / (1000 * 60 * 60 * 24));

        const isAmtDiff = Math.abs(amountDiff) >= 0.01;
        const isDateDiff = Math.abs(dateDiffDays) > 2;

        let status: ReconciliationRow['status'] = 'matched';
        let discrepancyReason = '';

        if (!isAmtDiff && !isDateDiff) {
          status = 'matched';
          discrepancyReason = 'Matched — Exact Amount & Date Alignment';
        } else if (isAmtDiff && isDateDiff) {
          status = 'amount_mismatch';
          discrepancyReason = `Amount Discrepancy (${amountDiff > 0 ? '+' : ''}${formatCurrency(amountDiff)}) & Date Offset (${Math.abs(dateDiffDays)} days)`;
        } else if (isAmtDiff) {
          status = 'amount_mismatch';
          discrepancyReason = `Amount Discrepancy: Bank ${formatCurrency(row.amount)} vs System Payment ${formatCurrency(matchedPay.amount)} (Diff: ${
            amountDiff > 0 ? '+' : ''
          }${formatCurrency(amountDiff)})`;
        } else {
          status = 'date_mismatch';
          discrepancyReason = `Date Discrepancy: Bank ${row.date} vs System ${matchedPay.date} (${Math.abs(
            dateDiffDays
          )} day(s) offset)`;
        }

        items.push({
          id: `recon-pair-${row.id}-${matchedPay.id}`,
          status,
          bankRow: row,
          systemPayment: matchedPay,
          amountDiff,
          dateDiffDays,
          discrepancyReason,
        });
      } else {
        // Unrecorded in System
        items.push({
          id: `recon-bank-${row.id}`,
          status: 'unrecorded_in_system',
          bankRow: row,
          discrepancyReason: `Bank deposit of ${formatCurrency(row.amount)} received on ${row.date}, but missing in System Customer Payments.`,
        });
      }
    });

    // System payments missing in bank statement
    systemPayments.forEach((sp) => {
      if (!usedSystemPaymentIds.has(sp.id)) {
        items.push({
          id: `recon-sys-${sp.id}`,
          status: 'unmatched_system_payment',
          systemPayment: sp,
          discrepancyReason: `Customer Payment ${formatCurrency(sp.amount)} recorded on ${sp.date} (#${sp.billNumber}), but not reflected in Bank Statement.`,
        });
      }
    });

    return items;
  }, [bankRows, systemPayments, bills]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const totalSystemPaymentsAmount = systemPayments.reduce((acc, p) => acc + p.amount, 0);
    const creditRows = bankRows.filter((r) => r.type === 'credit');
    const totalBankCreditsAmount = creditRows.reduce((acc, r) => acc + r.amount, 0);

    const matchedCount = reconciliationData.filter((i) => i.status === 'matched').length;
    const amountMismatchCount = reconciliationData.filter((i) => i.status === 'amount_mismatch').length;
    const dateMismatchCount = reconciliationData.filter((i) => i.status === 'date_mismatch').length;
    const unrecordedInSystemCount = reconciliationData.filter((i) => i.status === 'unrecorded_in_system').length;
    const unmatchedSystemPaymentCount = reconciliationData.filter((i) => i.status === 'unmatched_system_payment').length;

    const totalDiscrepancies =
      amountMismatchCount + dateMismatchCount + unrecordedInSystemCount + unmatchedSystemPaymentCount;

    const variance = totalBankCreditsAmount - totalSystemPaymentsAmount;

    return {
      totalSystemPaymentsCount: systemPayments.length,
      totalSystemPaymentsAmount,
      totalBankCreditsCount: creditRows.length,
      totalBankCreditsAmount,
      matchedCount,
      amountMismatchCount,
      dateMismatchCount,
      unrecordedInSystemCount,
      unmatchedSystemPaymentCount,
      totalDiscrepancies,
      variance,
      matchPercentage:
        reconciliationData.length > 0
          ? Math.round((matchedCount / reconciliationData.length) * 100)
          : 100,
    };
  }, [systemPayments, bankRows, reconciliationData]);

  // Chart View State
  const [chartViewMode, setChartViewMode] = useState<'donut' | 'volume'>('donut');

  // Chart Data for Donut Progress Ring
  const chartData = useMemo(() => {
    const total = reconciliationData.length;
    const categories = [
      {
        id: 'matched',
        name: 'Matched & Verified',
        count: metrics.matchedCount,
        color: '#10B981', // emerald-500
        filterKey: 'matched' as const,
      },
      {
        id: 'amount_mismatch',
        name: 'Amount Mismatch',
        count: metrics.amountMismatchCount,
        color: '#F43F5E', // rose-500
        filterKey: 'amount_mismatch' as const,
      },
      {
        id: 'date_mismatch',
        name: 'Date Mismatch',
        count: metrics.dateMismatchCount,
        color: '#F59E0B', // amber-500
        filterKey: 'date_mismatch' as const,
      },
      {
        id: 'unrecorded_in_system',
        name: 'Unrecorded Deposit',
        count: metrics.unrecordedInSystemCount,
        color: '#6366F1', // indigo-500
        filterKey: 'unrecorded_in_system' as const,
      },
      {
        id: 'unmatched_system_payment',
        name: 'Missing in Bank',
        count: metrics.unmatchedSystemPaymentCount,
        color: '#64748B', // slate-500
        filterKey: 'unmatched_system_payment' as const,
      },
    ];

    if (total === 0) {
      return [
        {
          id: 'none',
          name: 'No Data',
          count: 0,
          color: '#334155',
          percentage: 100,
          filterKey: 'all' as const,
        },
      ];
    }

    return categories.map((cat) => ({
      ...cat,
      percentage: Math.round((cat.count / total) * 100),
    }));
  }, [metrics, reconciliationData.length]);

  // Chart Data for Financial Volume Comparison
  const volumeData = useMemo(() => {
    const matchedVal = reconciliationData
      .filter((i) => i.status === 'matched')
      .reduce((acc, i) => acc + (i.bankRow?.amount || i.systemPayment?.amount || 0), 0);

    const unrecordedVal = reconciliationData
      .filter((i) => i.status === 'unrecorded_in_system')
      .reduce((acc, i) => acc + (i.bankRow?.amount || 0), 0);

    const missingBankVal = reconciliationData
      .filter((i) => i.status === 'unmatched_system_payment')
      .reduce((acc, i) => acc + (i.systemPayment?.amount || 0), 0);

    return [
      { name: 'System Receipts', amount: metrics.totalSystemPaymentsAmount, color: '#3B82F6' },
      { name: 'Bank Credits', amount: metrics.totalBankCreditsAmount, color: '#6366F1' },
      { name: 'Matched Value', amount: matchedVal, color: '#10B981' },
      { name: 'Unrecorded', amount: unrecordedVal, color: '#8B5CF6' },
      { name: 'Missing in Bank', amount: missingBankVal, color: '#64748B' },
    ];
  }, [reconciliationData, metrics]);

  // Handle Force Link Confirmation
  const handleConfirmForceLink = () => {
    if (!linkingBankRow || !selectedTargetBillId) return;

    const targetBill = bills.find((b) => b.id === selectedTargetBillId);
    if (!targetBill) return;

    // 1. Post Customer Payment to Bill if handler provided
    if (onAddCustomerPayment) {
      onAddCustomerPayment(targetBill.id, {
        date: linkingBankRow.date,
        amount: linkingBankRow.amount,
        mode: 'bank_transfer',
        referenceNo: forceLinkRefNo.trim() || linkingBankRow.referenceNo || 'FORCE-LINKED',
        notes:
          forceLinkNotes.trim() ||
          `Force-linked from Bank Statement row (${linkingBankRow.description})`,
      });
    }

    // 2. Mark bank row as force-linked
    setBankRows((prev) =>
      prev.map((r) =>
        r.id === linkingBankRow.id
          ? {
              ...r,
              forceLinkedBillId: targetBill.id,
              forceLinkedBillNumber: targetBill.billNumber,
              status: 'posted',
            }
          : r
      )
    );

    // Reset modal
    setLinkingBankRow(null);
    setSelectedTargetBillId('');
    setForceLinkRefNo('');
    setForceLinkNotes('');
    alert(`✅ Successfully force-linked Bank Deposit ${formatCurrency(linkingBankRow.amount)} to Invoice #${targetBill.billNumber}!`);
  };

  // Handle Unlinking
  const handleUnlinkBankRow = (bankRowId: string) => {
    setBankRows((prev) =>
      prev.map((r) =>
        r.id === bankRowId
          ? {
              ...r,
              forceLinkedBillId: undefined,
              forceLinkedBillNumber: undefined,
              status: 'pending',
            }
          : r
      )
    );
  };

  // Add Manual Bank Statement Row
  const handleAddManualBankRow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRowDesc.trim() || newRowAmount === '' || Number(newRowAmount) <= 0) return;

    const created: BankStatementRow = {
      id: `bank-manual-${Date.now()}`,
      date: newRowDate,
      description: newRowDesc.trim(),
      amount: Number(newRowAmount),
      type: 'credit',
      referenceNo: newRowRef.trim() || undefined,
      status: 'pending',
    };

    setBankRows((prev) => [created, ...prev]);
    setIsAddBankRowOpen(false);
    setNewRowDesc('');
    setNewRowAmount('');
    setNewRowRef('');
  };

  // Print Report Handler
  const handlePrintReport = () => {
    window.print();
  };

  // Export to CSV Handler
  const handleExportCsv = () => {
    const headers = ['Status', 'Bank Date', 'Bank Ref/UTR', 'Bank Narration', 'Bank Amount', 'Invoice #', 'Customer Name', 'System Date', 'System Amount', 'Variance'];
    const rows = reconciliationData.map((r) => [
      r.status,
      r.bankRow?.date || '',
      r.bankRow?.referenceNo || '',
      `"${(r.bankRow?.description || '').replace(/"/g, '""')}"`,
      r.bankRow?.amount || '',
      r.systemPayment?.billNumber || '',
      `"${(r.systemPayment?.customerName || '').replace(/"/g, '""')}"`,
      r.systemPayment?.date || '',
      r.systemPayment?.amount || '',
      r.amountDiff || 0,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Bank_Reconciliation_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter pending/unpaid bills for force-linking
  const pendingBillsList = useMemo(() => {
    return bills.filter((b) => {
      const paid = (b.customerPayments || []).reduce((acc, p) => acc + p.amount, 0);
      const pending = b.total - paid;
      return pending > 0;
    });
  }, [bills]);

  return (
    <div className="space-y-6">
      {/* SECTION HEADER & CONTROL BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-emerald-600/30 text-emerald-400 border border-emerald-500/40 shrink-0">
            <Scale className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-white flex items-center gap-2 flex-wrap">
              <span>Bank Reconciliation Report</span>
              <span className="text-xs bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-extrabold px-3 py-0.5 rounded-full">
                Audit & Compliance Hub
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Automated audit trail comparing bank statement credits against system customer invoices, flagging amount mismatches, date offsets, and unlinked deposits.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => setIsAddBankRowOpen(true)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            <span>Add Bank Row</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-700"
          >
            <Download className="w-4 h-4 text-indigo-400" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* KPI METRICS OVERVIEW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-slate-500 font-semibold block text-[11px]">System Customer Payments</span>
          <div className="text-lg font-extrabold text-slate-900 font-mono">
            {formatCurrency(metrics.totalSystemPaymentsAmount)}
          </div>
          <span className="text-[10px] text-slate-500 block">
            {metrics.totalSystemPaymentsCount} payment receipt(s)
          </span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-slate-500 font-semibold block text-[11px]">Bank Statement Deposits</span>
          <div className="text-lg font-extrabold text-indigo-700 font-mono">
            {formatCurrency(metrics.totalBankCreditsAmount)}
          </div>
          <span className="text-[10px] text-slate-500 block">
            {metrics.totalBankCreditsCount} deposit transaction(s)
          </span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-slate-500 font-semibold block text-[11px]">Net Reconciliation Variance</span>
          <div
            className={`text-lg font-extrabold font-mono ${
              Math.abs(metrics.variance) < 0.01 ? 'text-emerald-600' : 'text-amber-600'
            }`}
          >
            {formatCurrency(metrics.variance)}
          </div>
          <span className="text-[10px] text-slate-500 block">
            {metrics.variance >= 0 ? 'Surplus in bank' : 'Deficit in bank'}
          </span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-slate-500 font-semibold block text-[11px]">Reconciliation Accuracy</span>
          <div className="text-lg font-extrabold text-emerald-600 font-mono flex items-center gap-1">
            <span>{metrics.matchPercentage}%</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <span className="text-[10px] text-slate-500 block">
            {metrics.matchedCount} / {reconciliationData.length} records verified
          </span>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-slate-500 font-semibold block text-[11px]">Discrepancies Requiring Review</span>
          <div
            className={`text-lg font-extrabold font-mono ${
              metrics.totalDiscrepancies > 0 ? 'text-amber-600' : 'text-slate-400'
            }`}
          >
            {metrics.totalDiscrepancies} Alert{metrics.totalDiscrepancies === 1 ? '' : 's'}
          </div>
          <span className="text-[10px] text-amber-700 font-medium block">
            {metrics.unrecordedInSystemCount} unrecorded bank deposit(s)
          </span>
        </div>
      </div>

      {/* RECONCILIATION PROGRESS & VISUAL ANALYTICS */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl border border-emerald-100">
              <PieChartIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <span>Reconciliation Match Analytics</span>
                <span className="text-[10px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-full border border-slate-200">
                  {reconciliationData.length} Total Records
                </span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Visual ratio of matched vs. unmatched transactions &amp; financial volume breakdown
              </p>
            </div>
          </div>

          {/* Toggle View Mode Buttons */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartViewMode('donut')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                chartViewMode === 'donut'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5 text-emerald-500" />
              <span>Match Ring (%)</span>
            </button>
            <button
              type="button"
              onClick={() => setChartViewMode('volume')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                chartViewMode === 'volume'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-indigo-500" />
              <span>Volume (₹)</span>
            </button>
          </div>
        </div>

        {chartViewMode === 'donut' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Donut Chart with Progress Ring Overlay */}
            <div className="lg:col-span-5 relative flex items-center justify-center min-h-[220px]">
              <div className="w-full h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <RechartsTooltip
                      content={({ active, payload }: any) => {
                        if (active && payload && payload.length) {
                          const item = payload[0].payload;
                          if (item.id === 'none') return null;
                          return (
                            <div className="bg-slate-900 border border-slate-700 text-white p-3 rounded-xl shadow-2xl text-xs space-y-1">
                              <div className="flex items-center gap-2 font-bold">
                                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: item.color }} />
                                <span>{item.name}</span>
                              </div>
                              <div className="text-slate-300">
                                <span className="font-extrabold text-white">{item.count}</span> transaction(s)
                                <span className="ml-1 text-emerald-400 font-mono font-bold">({item.percentage}%)</span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={3}
                      dataKey="count"
                      strokeWidth={2}
                      stroke="#FFFFFF"
                    >
                      {chartData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.color}
                          className="cursor-pointer transition-opacity hover:opacity-80"
                          onClick={() => {
                            if (entry.filterKey && entry.filterKey !== 'all') {
                              setStatusFilter(entry.filterKey);
                            }
                          }}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Center Donut Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                <span className="text-2xl font-black text-slate-900 font-mono tracking-tight">
                  {metrics.matchPercentage}%
                </span>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Matched
                </span>
              </div>
            </div>

            {/* Interactive Breakdown Legend & Progress Bar */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between text-xs pb-1 border-b border-slate-100">
                <span className="font-extrabold text-slate-700">Transaction Status Breakdown</span>
                <span className="text-[11px] text-slate-400">Click category to filter table</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {chartData
                  .filter((item) => item.id !== 'none')
                  .map((cat) => {
                    const isSelected = statusFilter === cat.filterKey;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setStatusFilter(isSelected ? 'all' : cat.filterKey)}
                        className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-slate-50 border-slate-200/80 hover:bg-slate-100/80 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <span className="font-bold truncate text-[11px]">{cat.name}</span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 ml-2">
                          <span
                            className={`font-mono font-extrabold px-1.5 py-0.5 rounded text-[11px] ${
                              isSelected
                                ? 'bg-slate-800 text-white'
                                : 'bg-white text-slate-800 border border-slate-200'
                            }`}
                          >
                            {cat.count}
                          </span>
                          <span
                            className={`text-[10px] font-semibold ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            ({cat.percentage}%)
                          </span>
                        </div>
                      </button>
                    );
                  })}
              </div>

              {/* Progress Ring Visual Bar */}
              <div className="pt-2">
                <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                  <span>Match Rate Progress</span>
                  <span className="font-mono text-emerald-600">{metrics.matchedCount} of {reconciliationData.length} Verified</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden flex border border-slate-200">
                  {chartData
                    .filter((item) => item.id !== 'none' && item.count > 0)
                    .map((item) => (
                      <div
                        key={item.id}
                        style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                        className="h-full transition-all duration-500"
                        title={`${item.name}: ${item.count} (${item.percentage}%)`}
                      />
                    ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Volume Comparison Bar Chart */
          <div className="space-y-3">
            <div className="flex justify-between text-xs text-slate-500">
              <span className="font-semibold">Financial Volume Comparison (Total INR Value)</span>
              <span>Values in Indian Rupees (₹)</span>
            </div>
            <div className="w-full h-56 pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={volumeData} margin={{ top: 10, right: 10, left: 10, bottom: 25 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#64748B', fontSize: 10, fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(val) => formatCurrency(val, { compact: true })}
                  />
                  <RechartsTooltip
                    content={({ active, payload }: any) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload;
                        return (
                          <div className="bg-slate-900 border border-slate-700 text-white p-3 rounded-xl shadow-2xl text-xs space-y-1">
                            <p className="font-bold text-slate-300">{item.name}</p>
                            <p className="font-extrabold text-white text-sm font-mono">{formatCurrency(item.amount)}</p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                    {volumeData.map((entry, index) => (
                      <Cell key={`bar-cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* DISCREPANCY TYPE QUICK FILTER CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <button
          type="button"
          onClick={() => setStatusFilter('amount_mismatch')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'amount_mismatch'
              ? 'bg-rose-50 border-rose-400 text-rose-900 shadow-xs'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Amount Mismatches</span>
            <AlertOctagon className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-base font-extrabold font-mono text-slate-900 mt-1">
            {metrics.amountMismatchCount}
          </div>
          <span className="text-[10px] text-slate-500 block mt-0.5">Bank deposit != System payment</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('date_mismatch')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'date_mismatch'
              ? 'bg-amber-50 border-amber-400 text-amber-900 shadow-xs'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Date Mismatches</span>
            <CalendarClock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-base font-extrabold font-mono text-slate-900 mt-1">
            {metrics.dateMismatchCount}
          </div>
          <span className="text-[10px] text-slate-500 block mt-0.5">&gt;2 days date offset</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('unrecorded_in_system')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'unrecorded_in_system'
              ? 'bg-indigo-50 border-indigo-400 text-indigo-900 shadow-xs'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Unrecorded in System</span>
            <FileDiff className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-base font-extrabold font-mono text-slate-900 mt-1">
            {metrics.unrecordedInSystemCount}
          </div>
          <span className="text-[10px] text-slate-500 block mt-0.5">Bank credit without invoice link</span>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter('unmatched_system_payment')}
          className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
            statusFilter === 'unmatched_system_payment'
              ? 'bg-slate-100 border-slate-400 text-slate-900 shadow-xs'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Missing in Bank</span>
            <FileText className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-base font-extrabold font-mono text-slate-900 mt-1">
            {metrics.unmatchedSystemPaymentCount}
          </div>
          <span className="text-[10px] text-slate-500 block mt-0.5">Recorded in system, missing in bank</span>
        </button>
      </div>

      {/* FILTER & SEARCH CONTROL TOOLBAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs text-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Items ({reconciliationData.length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('discrepancies')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'discrepancies'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-amber-800 hover:bg-amber-50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Discrepancies ({metrics.totalDiscrepancies})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('matched')}
            className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
              statusFilter === 'matched'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Matched ({metrics.matchedCount})</span>
          </button>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search party, invoice #, ref/UTR..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
          />
        </div>
      </div>

      {/* DETAILED RECONCILIATION COMPARISON TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-md overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-indigo-600" />
            <h3 className="font-extrabold text-slate-900 text-xs uppercase tracking-wider">
              Bank Statement Rows vs System Payments Comparison Ledger
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 font-semibold">
            Showing {
              reconciliationData.filter((item) => {
                if (statusFilter === 'discrepancies') return item.status !== 'matched';
                if (statusFilter === 'matched') return item.status === 'matched';
                if (statusFilter !== 'all') return item.status === statusFilter;
                return true;
              }).length
            } of {reconciliationData.length} records
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-600 font-extrabold uppercase border-b border-slate-200 text-[10px] tracking-wider">
                <th className="p-3.5 pl-4 min-w-[140px]">Status</th>
                <th className="p-3.5 min-w-[240px]">Bank Statement Row</th>
                <th className="p-3.5 min-w-[240px]">System Customer Payment</th>
                <th className="p-3.5 min-w-[130px] text-right">Variance / Offset</th>
                <th className="p-3.5 pr-4 min-w-[170px] text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {reconciliationData
                .filter((item) => {
                  // Filter by status tab
                  if (statusFilter === 'discrepancies') {
                    if (item.status === 'matched') return false;
                  } else if (statusFilter !== 'all') {
                    if (item.status !== statusFilter) return false;
                  }

                  // Search query filter
                  if (searchTerm.trim()) {
                    const q = searchTerm.toLowerCase();
                    const custName = (
                      item.systemPayment?.customerName ||
                      item.bankRow?.matchedPartyName ||
                      ''
                    ).toLowerCase();
                    const billNo = (
                      item.systemPayment?.billNumber ||
                      item.bankRow?.forceLinkedBillNumber ||
                      ''
                    ).toLowerCase();
                    const ref = (
                      item.systemPayment?.referenceNo ||
                      item.bankRow?.referenceNo ||
                      ''
                    ).toLowerCase();
                    const desc = (item.bankRow?.description || '').toLowerCase();

                    return (
                      custName.includes(q) ||
                      billNo.includes(q) ||
                      ref.includes(q) ||
                      desc.includes(q)
                    );
                  }

                  return true;
                })
                .map((item) => {
                  const isMatched = item.status === 'matched';
                  const isAmtMismatch = item.status === 'amount_mismatch';
                  const isDateMismatch = item.status === 'date_mismatch';
                  const isUnrecorded = item.status === 'unrecorded_in_system';
                  const isUnmatchedSys = item.status === 'unmatched_system_payment';

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        item.isForceLinked
                          ? 'bg-indigo-50/30'
                          : isAmtMismatch
                          ? 'bg-rose-50/20'
                          : isUnrecorded
                          ? 'bg-amber-50/20'
                          : ''
                      }`}
                    >
                      {/* STATUS COLUMN */}
                      <td className="p-3.5 pl-4 align-top">
                        <div className="space-y-1">
                          {isMatched && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Matched</span>
                            </span>
                          )}

                          {isAmtMismatch && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">
                              <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
                              <span>Amount Mismatch</span>
                            </span>
                          )}

                          {isDateMismatch && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300">
                              <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                              <span>Date Offset</span>
                            </span>
                          )}

                          {isUnrecorded && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-indigo-100 text-indigo-800 border border-indigo-300">
                              <FileDiff className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Unrecorded in System</span>
                            </span>
                          )}

                          {isUnmatchedSys && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-slate-100 text-slate-700 border border-slate-300">
                              <FileText className="w-3.5 h-3.5 text-slate-500" />
                              <span>Missing in Bank</span>
                            </span>
                          )}

                          {item.isForceLinked && (
                            <span className="block text-[10px] font-bold text-indigo-600 flex items-center gap-1 mt-0.5">
                              <Link2 className="w-3 h-3" />
                              Force-Linked
                            </span>
                          )}

                          <p className="text-[10px] text-slate-500 max-w-[150px] leading-tight pt-0.5">
                            {item.discrepancyReason}
                          </p>
                        </div>
                      </td>

                      {/* BANK STATEMENT ROW COLUMN */}
                      <td className="p-3.5 align-top">
                        {item.bankRow ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-extrabold font-mono text-indigo-700 text-sm">
                                {formatCurrency(item.bankRow.amount)}
                              </span>
                              <span className="text-[10px] bg-slate-100 text-slate-600 font-semibold px-2 py-0.5 rounded">
                                {item.bankRow.date}
                              </span>
                            </div>
                            <p className="text-xs text-slate-800 font-semibold line-clamp-2">
                              {item.bankRow.description}
                            </p>
                            {item.bankRow.referenceNo && (
                              <p className="text-[10px] font-mono text-slate-500">
                                Ref/UTR: <span className="font-bold text-slate-700">{item.bankRow.referenceNo}</span>
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">No corresponding bank transaction</span>
                        )}
                      </td>

                      {/* SYSTEM PAYMENT COLUMN */}
                      <td className="p-3.5 align-top">
                        {item.systemPayment ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="font-extrabold font-mono text-emerald-700 text-sm">
                                {formatCurrency(item.systemPayment.amount)}
                              </span>
                              <span className="text-[10px] bg-emerald-50 text-emerald-800 font-semibold px-2 py-0.5 rounded border border-emerald-200">
                                #{item.systemPayment.billNumber}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-900">
                              {item.systemPayment.customerName}
                            </p>
                            <div className="flex items-center justify-between text-[10px] text-slate-500">
                              <span>Recorded: {item.systemPayment.date}</span>
                              <span>Mode: {item.systemPayment.mode}</span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Unrecorded in System</span>
                        )}
                      </td>

                      {/* VARIANCE / OFFSET COLUMN */}
                      <td className="p-3.5 align-top text-right font-mono">
                        {item.amountDiff !== undefined ? (
                          <div className="space-y-0.5">
                            <span
                              className={`font-extrabold text-xs block ${
                                Math.abs(item.amountDiff) < 0.01
                                  ? 'text-slate-400'
                                  : item.amountDiff > 0
                                  ? 'text-emerald-600'
                                  : 'text-rose-600'
                              }`}
                            >
                              {item.amountDiff > 0 ? '+' : ''}
                              {formatCurrency(item.amountDiff)}
                            </span>
                            {item.dateDiffDays !== undefined && Math.abs(item.dateDiffDays) > 0 && (
                              <span className="text-[10px] text-slate-500 block">
                                {Math.abs(item.dateDiffDays)}d offset
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">—</span>
                        )}
                      </td>

                      {/* ACTIONS COLUMN */}
                      <td className="p-3.5 pr-4 align-top text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          {item.bankRow && !item.isForceLinked && isUnrecorded && (
                            <button
                              type="button"
                              onClick={() => {
                                setLinkingBankRow(item.bankRow!);
                                setForceLinkRefNo(item.bankRow!.referenceNo || '');
                              }}
                              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl text-xs flex items-center gap-1 shadow-sm transition-all cursor-pointer"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              <span>Force-Link to Invoice</span>
                            </button>
                          )}

                          {item.isForceLinked && item.bankRow && (
                            <button
                              type="button"
                              onClick={() => handleUnlinkBankRow(item.bankRow!.id)}
                              className="px-2.5 py-1 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                            >
                              <Unlink className="w-3.5 h-3.5" />
                              <span>Unlink</span>
                            </button>
                          )}

                          {item.systemPayment && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              ID: {item.systemPayment.id.slice(0, 8)}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* FORCE-LINK TO INVOICE MODAL */}
      {linkingBankRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-indigo-500/30 rounded-2xl max-w-2xl w-full p-6 text-white space-y-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150 my-8">
            {/* Modal Title */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-indigo-600/30 text-indigo-400 border border-indigo-500/40">
                  <Link2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    Force-Link Bank Deposit to Pending Invoice
                  </h3>
                  <p className="text-xs text-slate-400">
                    Directly associate this bank deposit with a customer invoice and post the payment into the system.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLinkingBankRow(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Bank Deposit Details */}
            <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-2 text-xs">
              <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider block">
                Bank Deposit Details
              </span>
              <div className="flex items-center justify-between">
                <span className="text-base font-extrabold font-mono text-emerald-400">
                  {formatCurrency(linkingBankRow.amount)}
                </span>
                <span className="text-slate-400 font-semibold">{linkingBankRow.date}</span>
              </div>
              <p className="text-slate-200 font-medium">{linkingBankRow.description}</p>
              {linkingBankRow.referenceNo && (
                <p className="text-slate-400 font-mono text-[11px]">
                  Ref / UTR: <span className="text-indigo-300">{linkingBankRow.referenceNo}</span>
                </p>
              )}
            </div>

            {/* Select Target Pending Invoice */}
            <div className="space-y-2 text-xs">
              <label className="font-extrabold text-slate-200 block">
                Select Pending / Unpaid Invoice to Link:
              </label>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={billSearchQuery}
                  onChange={(e) => setBillSearchQuery(e.target.value)}
                  placeholder="Filter by customer name or bill number..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 border border-slate-800 rounded-xl p-2 bg-slate-950">
                {pendingBillsList
                  .filter((b) => {
                    if (!billSearchQuery.trim()) return true;
                    const q = billSearchQuery.toLowerCase();
                    return (
                      b.customerName.toLowerCase().includes(q) ||
                      b.billNumber.toLowerCase().includes(q)
                    );
                  })
                  .map((bill) => {
                    const paid = (bill.customerPayments || []).reduce(
                      (acc, p) => acc + p.amount,
                      0
                    );
                    const pending = bill.total - paid;
                    const isSelected = selectedTargetBillId === bill.id;

                    return (
                      <div
                        key={bill.id}
                        onClick={() => setSelectedTargetBillId(bill.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                          isSelected
                            ? 'bg-indigo-950/80 border-indigo-500 text-white shadow-md'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-amber-300">
                              #{bill.billNumber}
                            </span>
                            <span className="font-semibold text-white">
                              {bill.customerName}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            Bill Total: {formatCurrency(bill.total)} | Date: {bill.date}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 block">Balance Due</span>
                          <span className="font-mono font-extrabold text-rose-400">
                            {formatCurrency(pending)}
                          </span>
                        </div>
                      </div>
                    );
                  })}

                {pendingBillsList.length === 0 && (
                  <p className="text-center text-slate-500 py-4 text-xs italic">
                    No pending invoices found in the system.
                  </p>
                )}
              </div>
            </div>

            {/* Reference & Notes inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Payment Reference / UTR No:
                </label>
                <input
                  type="text"
                  value={forceLinkRefNo}
                  onChange={(e) => setForceLinkRefNo(e.target.value)}
                  placeholder="e.g. UTR12345678"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">
                  Audit Notes:
                </label>
                <input
                  type="text"
                  value={forceLinkNotes}
                  onChange={(e) => setForceLinkNotes(e.target.value)}
                  placeholder="Optional audit comment..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Modal Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setLinkingBankRow(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={!selectedTargetBillId}
                onClick={handleConfirmForceLink}
                className={`px-5 py-2 font-extrabold rounded-xl text-xs flex items-center gap-2 transition-all cursor-pointer ${
                  selectedTargetBillId
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Link2 className="w-4 h-4" />
                <span>Confirm Link & Post Payment</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANUAL BANK ROW ENTRY MODAL */}
      {isAddBankRowOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddManualBankRow}
            className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 text-white space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-extrabold text-white text-sm flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>Add Bank Statement Deposit Row</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddBankRowOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-300 block mb-1">Transaction Date:</label>
                <input
                  type="date"
                  required
                  value={newRowDate}
                  onChange={(e) => setNewRowDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300 block mb-1">Narration / Description:</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. NEFT CR-N93810293-JAINAM PLASTICS"
                  value={newRowDesc}
                  onChange={(e) => setNewRowDesc(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Amount (₹):</label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 50000"
                    value={newRowAmount}
                    onChange={(e) =>
                      setNewRowAmount(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">Ref / UTR No:</label>
                  <input
                    type="text"
                    placeholder="Optional UTR"
                    value={newRowRef}
                    onChange={(e) => setNewRowRef(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setIsAddBankRowOpen(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl"
              >
                Add Row
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
