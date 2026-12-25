import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Search,
  Filter,
  Users,
  MessageSquare,
  Copy,
  Check,
  ArrowUpRight,
  ChevronRight,
  FileText,
  IndianRupee,
  Send,
  ExternalLink,
  Download,
  Share2,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate, getDaysOverdue } from '../utils/formatters';

interface DebtAgingReportWidgetProps {
  bills: Bill[];
  parties?: Party[];
  onNavigateTab?: (tab: string) => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onSelectBill?: (bill: Bill) => void;
  onSelectParty?: (party: Party) => void;
}

export type AgingBucketType = 'all' | '0_30' | '31_60' | '61_90' | '90_plus';

export const DebtAgingReportWidget: React.FC<DebtAgingReportWidgetProps> = ({
  bills = [],
  parties = [],
  onNavigateTab,
  onOpenBulkWhatsApp,
  onSelectBill,
  onSelectParty,
}) => {
  const [selectedBucket, setSelectedBucket] = useState<AgingBucketType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [partyType, setPartyType] = useState<'customer' | 'manufacturer'>('customer');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // 1. Process Overdue Bills & Categorize into Aging Buckets
  const agingAnalysis = useMemo(() => {
    let b0_30Amt = 0;
    let b0_30Count = 0;

    let b31_60Amt = 0;
    let b31_60Count = 0;

    let b61_90Amt = 0;
    let b61_90Count = 0;

    let b90_plusAmt = 0;
    let b90_plusCount = 0;

    let totalOverdueAmt = 0;

    const partyMap = new Map<string, {
      partyId?: string;
      partyName: string;
      city?: string;
      phone?: string;
      totalOverdue: number;
      oldestDaysOverdue: number;
      highestBucket: AgingBucketType;
      bills: Bill[];
    }>();

    bills.forEach((b) => {
      if (b.isHistorical) return;
      const balance = partyType === 'customer'
        ? (b.customerBalanceDue || 0)
        : (b.manufacturerBalanceDue || 0);

      if (balance <= 0) return;

      const daysOverdue = getDaysOverdue(b.dueDate);
      if (daysOverdue <= 0) return; // Only count overdue items

      totalOverdueAmt += balance;

      let bucket: AgingBucketType = '0_30';
      if (daysOverdue <= 30) {
        b0_30Amt += balance;
        b0_30Count += 1;
        bucket = '0_30';
      } else if (daysOverdue <= 60) {
        b31_60Amt += balance;
        b31_60Count += 1;
        bucket = '31_60';
      } else if (daysOverdue <= 90) {
        b61_90Amt += balance;
        b61_90Count += 1;
        bucket = '61_90';
      } else {
        b90_plusAmt += balance;
        b90_plusCount += 1;
        bucket = '90_plus';
      }

      // Group by party
      const pId = partyType === 'customer' ? b.customerId : b.manufacturerId;
      const pName = partyType === 'customer' ? b.customerName : (b.manufacturerName || 'Unknown');
      const key = pId || pName;

      if (!partyMap.has(key)) {
        partyMap.set(key, {
          partyId: pId,
          partyName: pName,
          city: partyType === 'customer' ? b.customerCity : b.manufacturerCity,
          phone: partyType === 'customer' ? b.customerWhatsapp : undefined,
          totalOverdue: 0,
          oldestDaysOverdue: daysOverdue,
          highestBucket: bucket,
          bills: [],
        });
      }

      const pEntry = partyMap.get(key)!;
      pEntry.totalOverdue += balance;
      pEntry.bills.push(b);

      if (daysOverdue > pEntry.oldestDaysOverdue) {
        pEntry.oldestDaysOverdue = daysOverdue;
        pEntry.highestBucket = bucket;
      }
    });

    const partyList = Array.from(partyMap.values()).sort(
      (a, b) => b.totalOverdue - a.totalOverdue
    );

    return {
      b0_30Amt,
      b0_30Count,
      b31_60Amt,
      b31_60Count,
      b61_90Amt,
      b61_90Count,
      b90_plusAmt,
      b90_plusCount,
      totalOverdueAmt,
      partyList,
    };
  }, [bills, partyType]);

  // Filtered party list
  const filteredParties = useMemo(() => {
    return agingAnalysis.partyList.filter((p) => {
      if (selectedBucket === '0_30' && p.highestBucket !== '0_30') return false;
      if (selectedBucket === '31_60' && p.highestBucket !== '31_60' && p.oldestDaysOverdue <= 30) return false;
      if (selectedBucket === '61_90' && p.oldestDaysOverdue <= 60) return false;
      if (selectedBucket === '90_plus' && p.oldestDaysOverdue <= 90) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        p.partyName.toLowerCase().includes(q) ||
        (p.city && p.city.toLowerCase().includes(q)) ||
        (p.phone && p.phone.includes(q))
      );
    });
  }, [agingAnalysis.partyList, selectedBucket, searchQuery]);

  const handleCopyReportSummary = () => {
    const companyTitle = (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP').toUpperCase();
    const text = `*DEBT AGING REPORT - ${companyTitle}*
Party Type: ${partyType.toUpperCase()}
Total Overdue Outstanding: ${formatCurrency(agingAnalysis.totalOverdueAmt)}

*Aging Bucket Breakdown:*
• 0 - 30 Days: ${formatCurrency(agingAnalysis.b0_30Amt)} (${agingAnalysis.b0_30Count} bills)
• 31 - 60 Days: ${formatCurrency(agingAnalysis.b31_60Amt)} (${agingAnalysis.b31_60Count} bills)
• 61 - 90 Days: ${formatCurrency(agingAnalysis.b61_90Amt)} (${agingAnalysis.b61_90Count} bills)
• 90+ Days (High Risk): ${formatCurrency(agingAnalysis.b90_plusAmt)} (${agingAnalysis.b90_plusCount} bills)

*Top High-Risk Accounts:*
${agingAnalysis.partyList
  .slice(0, 5)
  .map(
    (p, i) => `${i + 1}. ${p.partyName} (${p.city || 'N/A'}) - ${formatCurrency(p.totalOverdue)} [Max ${p.oldestDaysOverdue}d overdue]`
  )
  .join('\n')}`;

    navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-rose-500 to-rose-700 text-white rounded-xl shadow-xs">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                Debt Aging & Receivables Risk Report
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-50 text-rose-700 border border-rose-200">
                Risk Management
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Categorizes overdue receivables by age (0-30d, 31-60d, 61-90d, 90+d) to isolate high-risk accounts
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Toggle Customer vs Manufacturer */}
          <div className="inline-flex p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setPartyType('customer')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                partyType === 'customer'
                  ? 'bg-white text-slate-900 shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Clients (Receivables)
            </button>
            <button
              type="button"
              onClick={() => setPartyType('manufacturer')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                partyType === 'manufacturer'
                  ? 'bg-white text-slate-900 shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Suppliers (Payables)
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyReportSummary}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg border border-slate-300 transition-colors text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {copiedSummary ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>Copy Aging Report</span>
          </button>
        </div>
      </div>

      {/* Bucket Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Bucket 1: 0 - 30 Days */}
        <div
          onClick={() => setSelectedBucket(selectedBucket === '0_30' ? 'all' : '0_30')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
            selectedBucket === '0_30'
              ? 'bg-amber-100 border-amber-500 ring-2 ring-amber-400 shadow-sm'
              : 'bg-amber-50/60 border-amber-200/80 hover:bg-amber-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-amber-900 text-[11px] font-bold">
            <span>0 - 30 Days Overdue</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-base font-black text-amber-950">
            {formatCurrency(agingAnalysis.b0_30Amt)}
          </div>
          <div className="text-[10px] font-semibold text-amber-800 flex items-center justify-between">
            <span>{agingAnalysis.b0_30Count} Overdue Bills</span>
            <span>
              {agingAnalysis.totalOverdueAmt > 0
                ? `${Math.round((agingAnalysis.b0_30Amt / agingAnalysis.totalOverdueAmt) * 100)}%`
                : '0%'}
            </span>
          </div>
        </div>

        {/* Bucket 2: 31 - 60 Days */}
        <div
          onClick={() => setSelectedBucket(selectedBucket === '31_60' ? 'all' : '31_60')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
            selectedBucket === '31_60'
              ? 'bg-orange-100 border-orange-500 ring-2 ring-orange-400 shadow-sm'
              : 'bg-orange-50/60 border-orange-200/80 hover:bg-orange-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-orange-900 text-[11px] font-bold">
            <span>31 - 60 Days Overdue</span>
            <AlertTriangle className="w-3.5 h-3.5 text-orange-600" />
          </div>
          <div className="text-base font-black text-orange-950">
            {formatCurrency(agingAnalysis.b31_60Amt)}
          </div>
          <div className="text-[10px] font-semibold text-orange-800 flex items-center justify-between">
            <span>{agingAnalysis.b31_60Count} Overdue Bills</span>
            <span>
              {agingAnalysis.totalOverdueAmt > 0
                ? `${Math.round((agingAnalysis.b31_60Amt / agingAnalysis.totalOverdueAmt) * 100)}%`
                : '0%'}
            </span>
          </div>
        </div>

        {/* Bucket 3: 61 - 90 Days */}
        <div
          onClick={() => setSelectedBucket(selectedBucket === '61_90' ? 'all' : '61_90')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
            selectedBucket === '61_90'
              ? 'bg-rose-100 border-rose-500 ring-2 ring-rose-400 shadow-sm'
              : 'bg-rose-50/60 border-rose-200/80 hover:bg-rose-100/60'
          }`}
        >
          <div className="flex items-center justify-between text-rose-900 text-[11px] font-bold">
            <span>61 - 90 Days (High Risk)</span>
            <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="text-base font-black text-rose-950">
            {formatCurrency(agingAnalysis.b61_90Amt)}
          </div>
          <div className="text-[10px] font-semibold text-rose-800 flex items-center justify-between">
            <span>{agingAnalysis.b61_90Count} Overdue Bills</span>
            <span>
              {agingAnalysis.totalOverdueAmt > 0
                ? `${Math.round((agingAnalysis.b61_90Amt / agingAnalysis.totalOverdueAmt) * 100)}%`
                : '0%'}
            </span>
          </div>
        </div>

        {/* Bucket 4: 90+ Days Critical */}
        <div
          onClick={() => setSelectedBucket(selectedBucket === '90_plus' ? 'all' : '90_plus')}
          className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-1 ${
            selectedBucket === '90_plus'
              ? 'bg-red-200 border-red-600 ring-2 ring-red-500 shadow-sm'
              : 'bg-red-100/70 border-red-300 hover:bg-red-200/70'
          }`}
        >
          <div className="flex items-center justify-between text-red-950 text-[11px] font-bold">
            <span className="flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-red-600" /> 90+ Days (Critical)
            </span>
          </div>
          <div className="text-base font-black text-red-950">
            {formatCurrency(agingAnalysis.b90_plusAmt)}
          </div>
          <div className="text-[10px] font-semibold text-red-900 flex items-center justify-between">
            <span>{agingAnalysis.b90_plusCount} Critical Bills</span>
            <span className="font-extrabold bg-red-200 px-1 py-0.2 rounded">
              {agingAnalysis.totalOverdueAmt > 0
                ? `${Math.round((agingAnalysis.b90_plusAmt / agingAnalysis.totalOverdueAmt) * 100)}%`
                : '0%'}
            </span>
          </div>
        </div>
      </div>

      {/* Proportionate Aging Stacked Bar */}
      {agingAnalysis.totalOverdueAmt > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
            <span>Proportional Debt Distribution ({formatCurrency(agingAnalysis.totalOverdueAmt)} Total)</span>
            <span className="text-slate-500 font-semibold">Click bucket cards above to filter list below</span>
          </div>
          <div className="h-3.5 w-full bg-slate-100 rounded-full overflow-hidden flex shadow-inner border border-slate-200">
            {agingAnalysis.b0_30Amt > 0 && (
              <div
                style={{ width: `${(agingAnalysis.b0_30Amt / agingAnalysis.totalOverdueAmt) * 100}%` }}
                className="bg-amber-400 h-full transition-all"
                title={`0-30d: ${formatCurrency(agingAnalysis.b0_30Amt)}`}
              />
            )}
            {agingAnalysis.b31_60Amt > 0 && (
              <div
                style={{ width: `${(agingAnalysis.b31_60Amt / agingAnalysis.totalOverdueAmt) * 100}%` }}
                className="bg-orange-500 h-full transition-all"
                title={`31-60d: ${formatCurrency(agingAnalysis.b31_60Amt)}`}
              />
            )}
            {agingAnalysis.b61_90Amt > 0 && (
              <div
                style={{ width: `${(agingAnalysis.b61_90Amt / agingAnalysis.totalOverdueAmt) * 100}%` }}
                className="bg-rose-600 h-full transition-all"
                title={`61-90d: ${formatCurrency(agingAnalysis.b61_90Amt)}`}
              />
            )}
            {agingAnalysis.b90_plusAmt > 0 && (
              <div
                style={{ width: `${(agingAnalysis.b90_plusAmt / agingAnalysis.totalOverdueAmt) * 100}%` }}
                className="bg-red-800 h-full transition-all"
                title={`90+d: ${formatCurrency(agingAnalysis.b90_plusAmt)}`}
              />
            )}
          </div>
        </div>
      )}

      {/* High-Risk Accounts Table */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-extrabold text-slate-900">
              High-Risk Receivables Breakdown ({filteredParties.length} Accounts)
            </h4>
            {selectedBucket !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedBucket('all')}
                className="text-[10px] font-bold bg-slate-200 text-slate-800 px-2 py-0.5 rounded-md hover:bg-slate-300 transition-colors"
              >
                Clear Filter ({selectedBucket.replace('_', '-')}) ✕
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search account name, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>

            {onOpenBulkWhatsApp && filteredParties.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const billIds = filteredParties.flatMap((p) => p.bills.map((b) => b.id));
                  onOpenBulkWhatsApp(billIds);
                }}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors flex items-center gap-1 cursor-pointer shrink-0 shadow-2xs"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Bulk WhatsApp</span>
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Account / Party</th>
                <th className="py-2.5 px-3">Highest Aging Bracket</th>
                <th className="py-2.5 px-3">Max Overdue Days</th>
                <th className="py-2.5 px-3">Overdue Bills</th>
                <th className="py-2.5 px-3">Total Overdue Balance</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredParties.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs font-semibold">
                    No overdue accounts matching selected aging filter
                  </td>
                </tr>
              ) : (
                filteredParties.map((p, idx) => {
                  let bucketBadge = 'bg-amber-100 text-amber-900 border-amber-300';
                  let bucketText = '0-30 Days';

                  if (p.oldestDaysOverdue > 90) {
                    bucketBadge = 'bg-red-100 text-red-900 border-red-400 animate-pulse';
                    bucketText = '90+ Days (Critical)';
                  } else if (p.oldestDaysOverdue > 60) {
                    bucketBadge = 'bg-rose-100 text-rose-900 border-rose-300';
                    bucketText = '61-90 Days (High Risk)';
                  } else if (p.oldestDaysOverdue > 30) {
                    bucketBadge = 'bg-orange-100 text-orange-900 border-orange-300';
                    bucketText = '31-60 Days';
                  }

                  return (
                    <tr
                      key={p.partyId || idx}
                      className="hover:bg-slate-50 transition-colors group cursor-pointer"
                    >
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        <div className="font-extrabold text-slate-900 group-hover:text-rose-600 transition-colors">
                          {p.partyName}
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium">
                          {p.city ? `📍 ${p.city}` : ''} {p.phone ? `• 📞 ${p.phone}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border uppercase ${bucketBadge}`}>
                          {bucketText}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-slate-800 whitespace-nowrap">
                        {p.oldestDaysOverdue} Days
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-semibold whitespace-nowrap">
                        {p.bills.length} Invoice{p.bills.length > 1 ? 's' : ''}
                      </td>
                      <td className="py-2.5 px-3 font-black text-rose-600 text-sm whitespace-nowrap">
                        {formatCurrency(p.totalOverdue)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                        {p.phone && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const phone = p.phone!.replace(/\D/g, '');
                              const companyTitle = (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP').toUpperCase();
                              const msg = encodeURIComponent(
                                `DEBT NOTICE - ${companyTitle}\n\nDear ${p.partyName},\nYour account has total overdue balance of ${formatCurrency(
                                  p.totalOverdue
                                )} across ${p.bills.length} invoices. Oldest invoice is overdue by ${
                                  p.oldestDaysOverdue
                                } days.\n\nKindly clear payment at earliest. Thank you.`
                              );
                              window.open(`https://api.whatsapp.com/send?phone=${phone.startsWith('91') ? phone : '91' + phone}&text=${msg}`, '_blank');
                            }}
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg border border-emerald-200 transition-colors inline-flex items-center gap-1 font-bold text-[11px] cursor-pointer"
                            title="Send WhatsApp Notice"
                          >
                            <Send className="w-3 h-3 text-emerald-600" />
                            <span>WhatsApp</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onSelectParty && p.partyId) {
                              const foundParty = parties.find((party) => party.id === p.partyId);
                              if (foundParty) onSelectParty(foundParty);
                            }
                            if (onNavigateTab) {
                              onNavigateTab('client-ledgers');
                            }
                          }}
                          className="px-2.5 py-1 text-slate-700 hover:bg-slate-200 bg-slate-100 rounded-lg border border-slate-300 font-bold text-[11px] cursor-pointer"
                        >
                          Ledger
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
    </div>
  );
};
