import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Clock,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  TrendingDown,
  TrendingUp,
  MessageSquare,
  ArrowUpRight,
  Filter,
  Search,
  ChevronDown,
  ChevronUp,
  Building2,
  Users,
  Factory,
  Calendar,
  FileText,
  IndianRupee,
  Sparkles,
  Share2,
  Copy,
  Check,
  ShieldAlert,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate, getDaysOverdue } from '../utils/formatters';

interface OutstandingBillsAgingCardProps {
  bills: Bill[];
  parties?: Party[];
  onNavigateTab?: (tab: string) => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onSelectBill?: (bill: Bill) => void;
  showOnlyPending?: boolean;
  onToggleShowOnlyPending?: (val: boolean) => void;
}

export type AgingBucketKey = 'all' | 'bucket_0_30' | 'bucket_30_60' | 'bucket_60_plus' | 'credit_exceeded';

export const OutstandingBillsAgingCard: React.FC<OutstandingBillsAgingCardProps> = ({
  bills = [],
  parties = [],
  onNavigateTab,
  onOpenBulkWhatsApp,
  onSelectBill,
  showOnlyPending,
  onToggleShowOnlyPending,
}) => {
  const [partyType, setPartyType] = useState<'customer' | 'manufacturer'>('customer');
  const [selectedBucket, setSelectedBucket] = useState<AgingBucketKey>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [internalPendingOnly, setInternalPendingOnly] = useState(false);

  const isPendingOnly = showOnlyPending !== undefined ? showOnlyPending : internalPendingOnly;

  const handleTogglePendingOnly = () => {
    const nextVal = !isPendingOnly;
    if (onToggleShowOnlyPending) {
      onToggleShowOnlyPending(nextVal);
    } else {
      setInternalPendingOnly(nextVal);
    }
    if (nextVal) {
      setIsExpanded(true);
    }
  };

  // 1. Filter active unpaid bills by party type and pending filter
  const unpaidBills = useMemo(() => {
    return bills.filter((b) => {
      const balance = partyType === 'customer'
        ? (b.customerBalanceDue || 0)
        : (b.manufacturerBalanceDue || 0);
      if (balance <= 0) return false;

      if (isPendingOnly) {
        // Overdue or active unpaid collection balance
        return getDaysOverdue(b.dueDate) > 0 || b.paymentStatus === 'unpaid';
      }
      return true;
    });
  }, [bills, partyType, isPendingOnly]);

  // 2. Compute party-wise total outstanding balance and check against credit limits
  const partyCreditAnalysis = useMemo(() => {
    // Map partyKey (normalized name or ID) -> { partyName, creditLimit, totalOutstanding, exceededBy, isExceeded, billIds }
    const partyStatsMap = new Map<string, {
      partyId?: string;
      partyName: string;
      creditLimit: number;
      totalOutstanding: number;
      exceededBy: number;
      isExceeded: boolean;
      billIds: string[];
    }>();

    unpaidBills.forEach((b) => {
      const name = partyType === 'customer' ? b.customerName : b.manufacturerName;
      const id = partyType === 'customer' ? b.customerId : b.manufacturerId;
      const balance = partyType === 'customer' ? b.customerBalanceDue || 0 : b.manufacturerBalanceDue || 0;

      if (!name) return;
      const normKey = (id || name).trim().toLowerCase();

      let stat = partyStatsMap.get(normKey);
      if (!stat) {
        // Look up party in parties array
        const matchedParty = parties.find((p) => {
          if (p.id && id && p.id === id) return true;
          return p.name.trim().toLowerCase() === name.trim().toLowerCase();
        });

        const creditLimit = matchedParty?.creditLimit !== undefined && matchedParty.creditLimit > 0
          ? matchedParty.creditLimit
          : (partyType === 'customer' && b.customerCreditLimit && b.customerCreditLimit > 0 ? b.customerCreditLimit : 0);

        stat = {
          partyId: id || matchedParty?.id,
          partyName: name,
          creditLimit,
          totalOutstanding: 0,
          exceededBy: 0,
          isExceeded: false,
          billIds: [],
        };
        partyStatsMap.set(normKey, stat);
      }

      stat.totalOutstanding += balance;
      stat.billIds.push(b.id);
    });

    // Determine credit limit breaches
    const exceededParties: {
      partyName: string;
      creditLimit: number;
      totalOutstanding: number;
      exceededBy: number;
      billIds: string[];
    }[] = [];

    const exceededBillIds = new Set<string>();
    let totalExcessAmount = 0;
    let totalExceededOutstanding = 0;

    partyStatsMap.forEach((stat) => {
      if (stat.creditLimit > 0 && stat.totalOutstanding > stat.creditLimit) {
        stat.isExceeded = true;
        stat.exceededBy = stat.totalOutstanding - stat.creditLimit;
        exceededParties.push({
          partyName: stat.partyName,
          creditLimit: stat.creditLimit,
          totalOutstanding: stat.totalOutstanding,
          exceededBy: stat.exceededBy,
          billIds: stat.billIds,
        });
        stat.billIds.forEach((id) => exceededBillIds.add(id));
        totalExcessAmount += stat.exceededBy;
        totalExceededOutstanding += stat.totalOutstanding;
      }
    });

    return {
      partyStatsMap,
      exceededParties,
      exceededBillIds,
      totalExcessAmount,
      totalExceededOutstanding,
    };
  }, [unpaidBills, parties, partyType]);

  // 3. Categorize bills into 0-30, 30-60, 60+ days overdue
  const categorizedData = useMemo(() => {
    const bucket0To30: Bill[] = [];
    const bucket30To60: Bill[] = [];
    const bucket60Plus: Bill[] = [];

    let totalAmount = 0;
    let sum0To30 = 0;
    let sum30To60 = 0;
    let sum60Plus = 0;

    unpaidBills.forEach((b) => {
      const balance = partyType === 'customer' ? b.customerBalanceDue || 0 : b.manufacturerBalanceDue || 0;
      totalAmount += balance;

      const days = getDaysOverdue(b.dueDate);

      if (days > 60) {
        bucket60Plus.push(b);
        sum60Plus += balance;
      } else if (days > 30) {
        bucket30To60.push(b);
        sum30To60 += balance;
      } else {
        // 0 to 30 days overdue
        bucket0To30.push(b);
        sum0To30 += balance;
      }
    });

    return {
      totalAmount,
      totalCount: unpaidBills.length,
      b0_30: {
        bills: bucket0To30,
        amount: sum0To30,
        count: bucket0To30.length,
        pct: totalAmount > 0 ? (sum0To30 / totalAmount) * 100 : 0,
      },
      b30_60: {
        bills: bucket30To60,
        amount: sum30To60,
        count: bucket30To60.length,
        pct: totalAmount > 0 ? (sum30To60 / totalAmount) * 100 : 0,
      },
      b60_plus: {
        bills: bucket60Plus,
        amount: sum60Plus,
        count: bucket60Plus.length,
        pct: totalAmount > 0 ? (sum60Plus / totalAmount) * 100 : 0,
      },
    };
  }, [unpaidBills, partyType]);

  // 4. Filtered bill list for drill-down table
  const displayedBills = useMemo(() => {
    let list: Bill[] = [];

    if (selectedBucket === 'bucket_0_30') {
      list = categorizedData.b0_30.bills;
    } else if (selectedBucket === 'bucket_30_60') {
      list = categorizedData.b30_60.bills;
    } else if (selectedBucket === 'bucket_60_plus') {
      list = categorizedData.b60_plus.bills;
    } else if (selectedBucket === 'credit_exceeded') {
      list = unpaidBills.filter((b) => partyCreditAnalysis.exceededBillIds.has(b.id));
    } else {
      list = unpaidBills;
    }

    const q = searchQuery.trim().toLowerCase();
    if (!q) return list;

    return list.filter((b) => {
      const name = partyType === 'customer' ? b.customerName : b.manufacturerName;
      const number = b.billNumber || '';
      const city = (partyType === 'customer' ? b.customerCity : b.manufacturerCity) || '';
      return (
        name.toLowerCase().includes(q) ||
        number.toLowerCase().includes(q) ||
        city.toLowerCase().includes(q)
      );
    });
  }, [selectedBucket, categorizedData, unpaidBills, partyCreditAnalysis, searchQuery, partyType]);

  const handleCopySummary = () => {
    const typeLabel = partyType === 'customer' ? 'Customer Receivables' : 'Manufacturer Payables';
    const text = `📊 OUTSTANDING BILLS AGING ANALYSIS (${typeLabel})\n` +
      `----------------------------------------\n` +
      `• Total Outstanding: ${formatCurrency(categorizedData.totalAmount)} (${categorizedData.totalCount} Bills)\n` +
      `• 🟢 0-30 Days Overdue: ${formatCurrency(categorizedData.b0_30.amount)} (${categorizedData.b0_30.count} Bills)\n` +
      `• 🟠 30-60 Days Overdue: ${formatCurrency(categorizedData.b30_60.amount)} (${categorizedData.b30_60.count} Bills)\n` +
      `• 🚨 60+ Days Overdue: ${formatCurrency(categorizedData.b60_plus.amount)} (${categorizedData.b60_plus.count} Bills)\n\n` +
      `Generated from Jainam ERP`;

    navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden transition-all space-y-0">
      {/* Top Header & Controls */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30 shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight text-white">
                Outstanding Bills Aging Analysis
              </h2>
              <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 uppercase tracking-wider">
                Cash Flow Recovery
              </span>

              {partyCreditAnalysis.exceededParties.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedBucket('credit_exceeded');
                    setIsExpanded(true);
                  }}
                  className="px-2.5 py-0.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 rounded-full text-[10px] font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-xs animate-pulse"
                  title="Click to view parties exceeding credit limit"
                >
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  <span>{partyCreditAnalysis.exceededParties.length} Parties Over Credit Limit</span>
                </button>
              )}
            </div>
            <p className="text-xs text-slate-300 font-medium mt-0.5">
              Categorized overdue breakdown into 0–30 days, 30–60 days, and 60+ days risk buckets
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Party Type Switcher */}
          <div className="flex items-center p-1 bg-slate-800/90 rounded-xl border border-slate-700/80 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setPartyType('customer');
                setSelectedBucket('all');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                partyType === 'customer'
                  ? 'bg-indigo-600 text-white shadow-2xs font-extrabold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Receivables</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPartyType('manufacturer');
                setSelectedBucket('all');
              }}
              className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                partyType === 'manufacturer'
                  ? 'bg-amber-600 text-white shadow-2xs font-extrabold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Factory className="w-3.5 h-3.5" />
              <span>Payables</span>
            </button>
          </div>

          {/* Show Only Pending Filter Toggle */}
          <button
            type="button"
            onClick={handleTogglePendingOnly}
            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer border ${
              isPendingOnly
                ? 'bg-amber-500 text-white border-amber-400 shadow-xs ring-2 ring-amber-400/30'
                : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
            }`}
            title="Isolate list to view only pending/overdue bills requiring active collection"
          >
            <Clock className={`w-3.5 h-3.5 ${isPendingOnly ? 'text-white' : 'text-amber-400'}`} />
            <span>Show Only Pending</span>
            {isPendingOnly && <span className="w-2 h-2 rounded-full bg-white animate-pulse" />}
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Copy aging report summary"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
            <span>{copiedSummary ? 'Copied' : 'Copy Report'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Body */}
      <div className="p-4 sm:p-5 space-y-5 bg-slate-50/50">
        {/* Active Collection Filter Notification Banner */}
        {isPendingOnly && (
          <div className="p-3.5 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-orange-500/10 border-2 border-amber-300/80 rounded-2xl text-xs text-amber-950 font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-amber-500 text-white rounded-lg shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <span className="font-extrabold text-amber-900">
                  ⚡ Active Collection Isolation Enabled:
                </span>{' '}
                <span className="text-slate-700">
                  Filtered to show {categorizedData.totalCount} bills requiring active collection efforts (Total: {formatCurrency(categorizedData.totalAmount)}).
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTogglePendingOnly}
              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-black transition-colors shrink-0 cursor-pointer"
            >
              Show All Invoices
            </button>
          </div>
        )}

        {/* Total Outstanding Metric & Visual Progress Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-xs font-black uppercase tracking-wider text-slate-500">
                Total Unpaid {partyType === 'customer' ? 'Customer Receivables' : 'Factory Payables'}
              </span>
              <div className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2 mt-0.5 flex-wrap">
                <span>{formatCurrency(categorizedData.totalAmount)}</span>
                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full border border-slate-200">
                  {categorizedData.totalCount} Outstanding Invoices
                </span>

                {partyCreditAnalysis.exceededParties.length > 0 && (
                  <span
                    onClick={() => {
                      setSelectedBucket('credit_exceeded');
                      setIsExpanded(true);
                    }}
                    className="text-xs font-black px-3 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-300/90 flex items-center gap-1.5 cursor-pointer hover:bg-rose-200 transition-colors shadow-2xs"
                    title="Click to view parties exceeding credit limits"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>🚨 {partyCreditAnalysis.exceededParties.length} Credit Limits Breached</span>
                  </span>
                )}
              </div>
            </div>

            {onOpenBulkWhatsApp && partyType === 'customer' && categorizedData.totalCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const overdueIds = unpaidBills.filter((b) => getDaysOverdue(b.dueDate) > 0).map((b) => b.id);
                  onOpenBulkWhatsApp(overdueIds.length > 0 ? overdueIds : unpaidBills.map((b) => b.id));
                }}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5 shrink-0"
              >
                <MessageSquare className="w-4 h-4 text-emerald-100" />
                <span>WhatsApp Payment Reminders</span>
              </button>
            )}
          </div>

          {/* Aging Visual Proportion Bar */}
          {categorizedData.totalAmount > 0 && (
            <div className="space-y-1.5">
              <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden flex border border-slate-200/80 p-0.5">
                <div
                  style={{ width: `${categorizedData.b0_30.pct}%` }}
                  className="bg-amber-400 h-full rounded-l-md transition-all relative group cursor-pointer"
                  title={`0-30 Days: ${formatCurrency(categorizedData.b0_30.amount)} (${categorizedData.b0_30.pct.toFixed(1)}%)`}
                />
                <div
                  style={{ width: `${categorizedData.b30_60.pct}%` }}
                  className="bg-orange-500 h-full transition-all relative group cursor-pointer"
                  title={`30-60 Days: ${formatCurrency(categorizedData.b30_60.amount)} (${categorizedData.b30_60.pct.toFixed(1)}%)`}
                />
                <div
                  style={{ width: `${categorizedData.b60_plus.pct}%` }}
                  className="bg-rose-600 h-full rounded-r-md transition-all relative group cursor-pointer"
                  title={`60+ Days: ${formatCurrency(categorizedData.b60_plus.amount)} (${categorizedData.b60_plus.pct.toFixed(1)}%)`}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-500 flex-wrap gap-2">
                <span className="flex items-center gap-1.5 text-amber-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                  0–30 Days ({categorizedData.b0_30.pct.toFixed(1)}%)
                </span>
                <span className="flex items-center gap-1.5 text-orange-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500 inline-block" />
                  30–60 Days ({categorizedData.b30_60.pct.toFixed(1)}%)
                </span>
                <span className="flex items-center gap-1.5 text-rose-800">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block" />
                  60+ Days ({categorizedData.b60_plus.pct.toFixed(1)}%)
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Credit Limit Breach Warning Banner */}
        {partyCreditAnalysis.exceededParties.length > 0 && (
          <div className="p-4 bg-gradient-to-r from-rose-50 via-amber-50 to-rose-50 border-2 border-rose-300 rounded-2xl text-xs text-rose-950 font-bold flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-rose-100 text-rose-700 rounded-xl shrink-0 mt-0.5 border border-rose-200">
                <ShieldAlert className="w-6 h-6 text-rose-600 animate-bounce" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-black text-sm text-rose-900">
                    Priority Collection Alert: {partyCreditAnalysis.exceededParties.length} Customer{partyCreditAnalysis.exceededParties.length > 1 ? 's' : ''} Exceeded Assigned Credit Limit
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white uppercase tracking-wider">
                    Credit Breach
                  </span>
                </div>
                <p className="text-xs font-semibold text-rose-800 leading-relaxed">
                  The following accounts have breached credit threshold: <span className="font-extrabold text-rose-950">{partyCreditAnalysis.exceededParties.map((p) => p.partyName).join(', ')}</span>.
                  Total outstanding balance is <span className="font-black text-slate-900">{formatCurrency(partyCreditAnalysis.totalExceededOutstanding)}</span>, exceeding assigned credit limits by <span className="font-black text-rose-700">{formatCurrency(partyCreditAnalysis.totalExcessAmount)}</span>.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setSelectedBucket('credit_exceeded');
                  setIsExpanded(true);
                }}
                className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 shadow-2xs"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Filter Breached Invoices ({partyCreditAnalysis.exceededBillIds.size})</span>
              </button>

              {onOpenBulkWhatsApp && partyType === 'customer' && (
                <button
                  type="button"
                  onClick={() => onOpenBulkWhatsApp(Array.from(partyCreditAnalysis.exceededBillIds))}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Send Dues WhatsApp</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* 3 Summary Cards Grid (0-30 days, 30-60 days, 60+ days) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Card 1: 0 - 30 Days Overdue */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.05, ease: 'easeOut' }}
            whileHover={{ y: -3 }}
            onClick={() => {
              setSelectedBucket(selectedBucket === 'bucket_0_30' ? 'all' : 'bucket_0_30');
              setIsExpanded(true);
            }}
            className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group shadow-2xs hover:shadow-md ${
              selectedBucket === 'bucket_0_30'
                ? 'bg-amber-100/90 border-amber-400 ring-2 ring-amber-400/40'
                : 'bg-amber-50/70 hover:bg-amber-50 border-amber-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                  <span className="text-xs font-black uppercase tracking-wider text-amber-900">
                    0 – 30 Days
                  </span>
                </div>
                <span className="text-[10px] text-amber-700 font-bold block">Recent / Due Soon</span>
              </div>
              <span className="text-xs font-extrabold px-2 py-0.5 bg-amber-200/80 text-amber-900 rounded-md border border-amber-300">
                {categorizedData.b0_30.count} Bills
              </span>
            </div>

            <div className="mt-3">
              <div className="text-xl font-black text-amber-950">
                {formatCurrency(categorizedData.b0_30.amount)}
              </div>
              <div className="text-[11px] font-bold text-amber-800 mt-0.5">
                {categorizedData.b0_30.pct.toFixed(1)}% of total outstanding
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-amber-200/60 flex items-center justify-between text-[11px] font-bold text-amber-900">
              <span>Click to view {categorizedData.b0_30.count} bills</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${selectedBucket === 'bucket_0_30' ? 'rotate-180' : ''}`} />
            </div>
          </motion.div>

          {/* Card 2: 30 - 60 Days Overdue */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.12, ease: 'easeOut' }}
            whileHover={{ y: -3 }}
            onClick={() => {
              setSelectedBucket(selectedBucket === 'bucket_30_60' ? 'all' : 'bucket_30_60');
              setIsExpanded(true);
            }}
            className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group shadow-2xs hover:shadow-md ${
              selectedBucket === 'bucket_30_60'
                ? 'bg-orange-100/90 border-orange-400 ring-2 ring-orange-400/40'
                : 'bg-orange-50/70 hover:bg-orange-50 border-orange-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-orange-600" />
                  <span className="text-xs font-black uppercase tracking-wider text-orange-950">
                    30 – 60 Days
                  </span>
                </div>
                <span className="text-[10px] text-orange-800 font-bold block">Moderate Risk / Followup</span>
              </div>
              <span className="text-xs font-extrabold px-2 py-0.5 bg-orange-200/80 text-orange-950 rounded-md border border-orange-300">
                {categorizedData.b30_60.count} Bills
              </span>
            </div>

            <div className="mt-3">
              <div className="text-xl font-black text-orange-950">
                {formatCurrency(categorizedData.b30_60.amount)}
              </div>
              <div className="text-[11px] font-bold text-orange-900 mt-0.5">
                {categorizedData.b30_60.pct.toFixed(1)}% of total outstanding
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-orange-200/60 flex items-center justify-between text-[11px] font-bold text-orange-950">
              <span>Click to view {categorizedData.b30_60.count} bills</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${selectedBucket === 'bucket_30_60' ? 'rotate-180' : ''}`} />
            </div>
          </motion.div>

          {/* Card 3: 60+ Days Overdue */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.19, ease: 'easeOut' }}
            whileHover={{ y: -3 }}
            onClick={() => {
              setSelectedBucket(selectedBucket === 'bucket_60_plus' ? 'all' : 'bucket_60_plus');
              setIsExpanded(true);
            }}
            className={`p-4 rounded-xl border transition-all cursor-pointer relative overflow-hidden group shadow-2xs hover:shadow-md ${
              selectedBucket === 'bucket_60_plus'
                ? 'bg-rose-100/90 border-rose-400 ring-2 ring-rose-400/40'
                : 'bg-rose-50/70 hover:bg-rose-50 border-rose-200'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 animate-bounce" />
                  <span className="text-xs font-black uppercase tracking-wider text-rose-950">
                    60+ Days Overdue
                  </span>
                </div>
                <span className="text-[10px] text-rose-800 font-bold block">Critical / High Risk</span>
              </div>
              <span className="text-xs font-extrabold px-2 py-0.5 bg-rose-200/80 text-rose-950 rounded-md border border-rose-300">
                {categorizedData.b60_plus.count} Bills
              </span>
            </div>

            <div className="mt-3">
              <div className="text-xl font-black text-rose-950">
                {formatCurrency(categorizedData.b60_plus.amount)}
              </div>
              <div className="text-[11px] font-bold text-rose-900 mt-0.5">
                {categorizedData.b60_plus.pct.toFixed(1)}% of total outstanding
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-rose-200/60 flex items-center justify-between text-[11px] font-bold text-rose-950">
              <span>Click to view {categorizedData.b60_plus.count} bills</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${selectedBucket === 'bucket_60_plus' ? 'rotate-180' : ''}`} />
            </div>
          </motion.div>
        </div>

        {/* Dynamic Cash Flow Action Recommendation Banner */}
        {categorizedData.b60_plus.amount > 0 && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <div>
                <span className="font-extrabold block">
                  Action Required: {formatCurrency(categorizedData.b60_plus.amount)} ({categorizedData.b60_plus.pct.toFixed(1)}%) is over 60 days overdue!
                </span>
                <span className="text-[11px] font-normal text-rose-700">
                  Prioritize collection calls and hold new credit dispatches for parties in the 60+ days bucket.
                </span>
              </div>
            </div>

            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('followups')}
                className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-black text-xs transition-colors shrink-0 cursor-pointer flex items-center gap-1 shadow-2xs"
              >
                <span>Open Follow-Up Hub</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Drill-down Toggle Button */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="text-xs font-black text-slate-700 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer"
          >
            <span>{isExpanded ? 'Hide Detailed Invoices List' : 'View Detailed Invoices List by Bucket'}</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
          </button>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab(partyType === 'customer' ? 'client-ledgers' : 'manufacturer-ledgers')}
              className="text-xs font-extrabold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
            >
              <span>View Full Party Ledgers</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Expandable Drill-down Table & Filters */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="space-y-3 pt-2 overflow-hidden"
            >
              {/* Category Filter Pills & Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-1.5 flex-wrap text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setSelectedBucket('all')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      selectedBucket === 'all'
                        ? 'bg-slate-900 text-white font-black'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    All Unpaid ({unpaidBills.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBucket('bucket_0_30')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      selectedBucket === 'bucket_0_30'
                        ? 'bg-amber-600 text-white font-black'
                        : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                    }`}
                  >
                    0–30 Days ({categorizedData.b0_30.count})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBucket('bucket_30_60')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      selectedBucket === 'bucket_30_60'
                        ? 'bg-orange-600 text-white font-black'
                        : 'bg-orange-50 hover:bg-orange-100 text-orange-950 border border-orange-200'
                    }`}
                  >
                    30–60 Days ({categorizedData.b30_60.count})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedBucket('bucket_60_plus')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      selectedBucket === 'bucket_60_plus'
                        ? 'bg-rose-600 text-white font-black'
                        : 'bg-rose-50 hover:bg-rose-100 text-rose-950 border border-rose-200'
                    }`}
                  >
                    60+ Days ({categorizedData.b60_plus.count})
                  </button>

                  {partyCreditAnalysis.exceededBillIds.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedBucket('credit_exceeded')}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                        selectedBucket === 'credit_exceeded'
                          ? 'bg-rose-700 text-white font-black shadow-xs'
                          : 'bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300'
                      }`}
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      <span>Credit Exceeded ({partyCreditAnalysis.exceededBillIds.size})</span>
                    </button>
                  )}
                </div>

                {/* Search */}
                <div className="relative sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search party or bill..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Table of Bills */}
              {displayedBills.length === 0 ? (
                <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-xs font-bold text-slate-500">
                  No outstanding bills found for the selected bucket filter.
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-2xs max-h-80 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100/80 border-b border-slate-200 font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">
                        <th className="p-3">Bill No & Date</th>
                        <th className="p-3">Party Name & Credit Status</th>
                        <th className="p-3">Due Date & Days Late</th>
                        <th className="p-3 text-right">Balance Due</th>
                        <th className="p-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                      {displayedBills.map((b) => {
                        const days = getDaysOverdue(b.dueDate);
                        const partyName = partyType === 'customer' ? b.customerName : b.manufacturerName;
                        const partyId = partyType === 'customer' ? b.customerId : b.manufacturerId;
                        const city = partyType === 'customer' ? b.customerCity : b.manufacturerCity;
                        const balance = partyType === 'customer' ? b.customerBalanceDue || 0 : b.manufacturerBalanceDue || 0;

                        const normKey = (partyId || partyName || '').trim().toLowerCase();
                        const partyStat = partyCreditAnalysis.partyStatsMap.get(normKey);
                        const isCreditBreached = partyStat?.isExceeded || false;

                        let badgeColor = 'bg-amber-100 text-amber-900 border-amber-300';
                        if (days > 60) badgeColor = 'bg-rose-100 text-rose-900 border-rose-300';
                        else if (days > 30) badgeColor = 'bg-orange-100 text-orange-950 border-orange-300';

                        return (
                          <tr
                            key={b.id}
                            className={`transition-colors ${
                              isCreditBreached ? 'bg-rose-50/60 hover:bg-rose-100/60' : 'hover:bg-slate-50/80'
                            }`}
                          >
                            <td className="p-3 font-bold">
                              <span className="font-mono text-slate-900 block">{b.billNumber}</span>
                              <span className="text-[10px] text-slate-400 block">{formatDate(b.date)}</span>
                            </td>

                            <td className="p-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-black text-slate-900">{partyName}</span>
                                {isCreditBreached && partyStat && (
                                  <span
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-600 text-white font-black text-[10px] shadow-2xs"
                                    title={`Assigned Limit: ${formatCurrency(partyStat.creditLimit)} | Total Outstanding: ${formatCurrency(partyStat.totalOutstanding)} (Exceeds by ${formatCurrency(partyStat.exceededBy)})`}
                                  >
                                    <ShieldAlert className="w-3 h-3 text-rose-100 shrink-0" />
                                    <span>Credit Limit Breached (+{formatCurrency(partyStat.exceededBy)})</span>
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5 flex-wrap">
                                {city && <span>{city}</span>}
                                {partyStat && partyStat.creditLimit > 0 && (
                                  <span className={partyStat.isExceeded ? 'font-bold text-rose-700' : 'text-slate-500'}>
                                    Credit Limit: {formatCurrency(partyStat.creditLimit)} | Total Due: {formatCurrency(partyStat.totalOutstanding)}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="p-3">
                              <span className="text-slate-600 block text-[11px]">{formatDate(b.dueDate)}</span>
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-extrabold border ${badgeColor} mt-0.5`}>
                                {days > 0 ? `${days} Days Overdue` : 'Due Today / Current'}
                              </span>
                            </td>

                            <td className="p-3 text-right">
                              <span className="font-black text-slate-900 text-sm block">{formatCurrency(balance)}</span>
                              <span className="text-[10px] text-slate-400">Total: {formatCurrency(partyType === 'customer' ? b.totalSaleAmount : b.totalCostAmount)}</span>
                            </td>

                            <td className="p-3 text-center">
                              <div className="flex items-center justify-center gap-1.5">
                                {onSelectBill && (
                                  <button
                                    type="button"
                                    onClick={() => onSelectBill(b)}
                                    className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md border border-slate-200 transition-colors cursor-pointer"
                                  >
                                    View Bill
                                  </button>
                                )}

                                {onOpenBulkWhatsApp && partyType === 'customer' && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenBulkWhatsApp([b.id])}
                                    className="px-2.5 py-1 text-[11px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-md border border-emerald-200 transition-colors cursor-pointer flex items-center gap-1"
                                    title="Send WhatsApp reminder"
                                  >
                                    <MessageSquare className="w-3 h-3 text-emerald-600" />
                                    <span>Remind</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
