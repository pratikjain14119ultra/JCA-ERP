import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  TrendingUp,
  Wallet,
  Building2,
  Users,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  QrCode,
  MessageSquare,
  Clock,
  Send,
  Eye,
  X,
  Search,
  Filter,
  IndianRupee,
  ArrowRightLeft,
  Sparkles,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate, getDaysOverdue } from '../utils/formatters';

interface Props {
  bills: Bill[];
  parties: Party[];
  onNavigateTab?: (tab: string) => void;
  onOpenPaymentQR?: () => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onSelectBill?: (bill: Bill) => void;
}

export const CashFlowSnapshotWidget: React.FC<Props> = ({
  bills,
  parties,
  onNavigateTab,
  onOpenPaymentQR,
  onOpenBulkWhatsApp,
  onSelectBill,
}) => {
  const [detailModalMode, setDetailModalMode] = useState<'none' | 'receivables' | 'payables'>('none');
  const [modalSearch, setModalSearch] = useState('');

  // 1. Receivables Calculation (Customer Balance Due)
  const pendingReceivablesBills = useMemo(() => {
    return bills.filter((b) => (b.customerBalanceDue || 0) > 0);
  }, [bills]);

  const totalReceivables = useMemo(() => {
    return pendingReceivablesBills.reduce((sum, b) => sum + (b.customerBalanceDue || 0), 0);
  }, [pendingReceivablesBills]);

  const overdueReceivablesBills = useMemo(() => {
    return pendingReceivablesBills.filter((b) => getDaysOverdue(b.dueDate) > 0);
  }, [pendingReceivablesBills]);

  const totalOverdueReceivables = useMemo(() => {
    return overdueReceivablesBills.reduce((sum, b) => sum + (b.customerBalanceDue || 0), 0);
  }, [overdueReceivablesBills]);

  // Top Customer Accounts by Pending Receivables
  const topCustomerAccounts = useMemo(() => {
    const customerMap: Record<
      string,
      {
        name: string;
        city: string;
        billCount: number;
        totalBalance: number;
        billIds: string[];
      }
    > = {};

    pendingReceivablesBills.forEach((b) => {
      const key = b.customerName.toLowerCase().trim();
      if (!customerMap[key]) {
        const p = parties.find(
          (party) => party.id === b.customerId || party.name.toLowerCase() === key
        );
        customerMap[key] = {
          name: b.customerName,
          city: b.customerCity || p?.city || 'Local',
          billCount: 0,
          totalBalance: 0,
          billIds: [],
        };
      }
      customerMap[key].billCount += 1;
      customerMap[key].totalBalance += b.customerBalanceDue || 0;
      customerMap[key].billIds.push(b.id);
    });

    return Object.values(customerMap)
      .sort((a, b) => b.totalBalance - a.totalBalance)
      .slice(0, 4);
  }, [pendingReceivablesBills, parties]);

  // 2. Payables Calculation (Manufacturer Balance Due)
  const pendingPayablesBills = useMemo(() => {
    return bills.filter((b) => (b.manufacturerBalanceDue || 0) > 0);
  }, [bills]);

  const totalPayables = useMemo(() => {
    return pendingPayablesBills.reduce((sum, b) => sum + (b.manufacturerBalanceDue || 0), 0);
  }, [pendingPayablesBills]);

  const gstPayables = useMemo(() => {
    return pendingPayablesBills
      .filter((b) => b.manufacturerTaxType === 'gst')
      .reduce((sum, b) => sum + (b.manufacturerBalanceDue || 0), 0);
  }, [pendingPayablesBills]);

  const directQrPayables = useMemo(() => {
    return pendingPayablesBills
      .filter((b) => b.manufacturerTaxType === 'non_gst')
      .reduce((sum, b) => sum + (b.manufacturerBalanceDue || 0), 0);
  }, [pendingPayablesBills]);

  // Top Manufacturer Accounts by Pending Payables
  const topManufacturerAccounts = useMemo(() => {
    const mfgMap: Record<
      string,
      {
        name: string;
        taxType: string;
        billCount: number;
        totalBalance: number;
        billIds: string[];
      }
    > = {};

    pendingPayablesBills.forEach((b) => {
      const key = b.manufacturerName.toLowerCase().trim();
      if (!mfgMap[key]) {
        mfgMap[key] = {
          name: b.manufacturerName,
          taxType: b.manufacturerTaxType || 'non_gst',
          billCount: 0,
          totalBalance: 0,
          billIds: [],
        };
      }
      mfgMap[key].billCount += 1;
      mfgMap[key].totalBalance += b.manufacturerBalanceDue || 0;
      mfgMap[key].billIds.push(b.id);
    });

    return Object.values(mfgMap)
      .sort((a, b) => b.totalBalance - a.totalBalance)
      .slice(0, 4);
  }, [pendingPayablesBills]);

  // 3. Net Cash Flow Position Calculation
  const netPosition = totalReceivables - totalPayables;
  const totalVolume = totalReceivables + totalPayables;
  const receivablesRatio = totalVolume > 0 ? (totalReceivables / totalVolume) * 100 : 50;
  const payablesRatio = totalVolume > 0 ? (totalPayables / totalVolume) * 100 : 50;

  // Modal filtered bills
  const modalBills = useMemo(() => {
    const list = detailModalMode === 'receivables' ? pendingReceivablesBills : pendingPayablesBills;
    const q = modalSearch.toLowerCase().trim();
    if (!q) return list;
    return list.filter(
      (b) =>
        b.customerName.toLowerCase().includes(q) ||
        b.manufacturerName.toLowerCase().includes(q) ||
        b.billNumber.toLowerCase().includes(q) ||
        (b.customerCity || '').toLowerCase().includes(q)
    );
  }, [detailModalMode, pendingReceivablesBills, pendingPayablesBills, modalSearch]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
      {/* Header & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-tr from-indigo-600 via-slate-800 to-indigo-900 text-white rounded-2xl shadow-sm">
            <ArrowRightLeft className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                Cash Flow Snapshot
              </h3>
              <span className="px-2.5 py-0.5 text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200/80 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-indigo-500" />
                Live Balance Tracker
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Side-by-side comparison of Pending Client Receivables (Inflow) vs. Manufacturer Payables (Outflow)
            </p>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onOpenBulkWhatsApp && (
            <button
              onClick={() => onOpenBulkWhatsApp()}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
              title="Open Bulk WhatsApp Payment Reminders"
            >
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>Bulk Reminders</span>
            </button>
          )}

          {onOpenPaymentQR && (
            <button
              onClick={onOpenPaymentQR}
              className="px-3 py-1.5 bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
              title="Scan & Pay Manufacturer QR"
            >
              <QrCode className="w-3.5 h-3.5 text-purple-600" />
              <span>Settle Payables</span>
            </button>
          )}
        </div>
      </div>

      {/* Net Position Summary Banner */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: 0.05, ease: 'easeOut' }}
        className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-md border border-slate-800 relative overflow-hidden"
      >
        {/* Background Subtle Gradient Glow */}
        <div className="absolute top-0 right-0 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Net Pending Liquidity Position
              </span>
              <span
                className={`px-2.5 py-0.5 text-[10px] font-black rounded-full uppercase tracking-wider ${
                  netPosition > 0
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : netPosition < 0
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {netPosition > 0 ? '🟢 Net Cash Surplus' : netPosition < 0 ? '🔴 Net Cash Deficit' : '⚖️ Balanced'}
              </span>
            </div>

            <div className="flex items-baseline gap-3">
              <span
                className={`text-2xl sm:text-3xl font-black tracking-tight ${
                  netPosition >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {netPosition < 0 ? `- ${formatCurrency(Math.abs(netPosition))}` : `+ ${formatCurrency(netPosition)}`}
              </span>
              <span className="text-xs text-slate-300">
                {netPosition >= 0
                  ? 'Receivables exceed payables (healthy inflow buffer)'
                  : 'Payables exceed receivables (requires active collections)'}
              </span>
            </div>
          </div>

          <div className="w-full md:w-64 space-y-1.5 shrink-0 bg-slate-800/80 p-3 rounded-xl border border-slate-700/80">
            <div className="flex justify-between text-[11px] font-bold">
              <span className="text-emerald-400 flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5" /> Receivables ({receivablesRatio.toFixed(0)}%)
              </span>
              <span className="text-rose-400 flex items-center gap-1">
                Payables ({payablesRatio.toFixed(0)}%) <ArrowDownRight className="w-3.5 h-3.5" />
              </span>
            </div>

            {/* Split Bar */}
            <div className="h-2.5 w-full bg-slate-700 rounded-full overflow-hidden flex">
              <div
                style={{ width: `${receivablesRatio}%` }}
                className="bg-emerald-500 h-full transition-all duration-500"
                title={`Receivables: ${formatCurrency(totalReceivables)}`}
              ></div>
              <div
                style={{ width: `${payablesRatio}%` }}
                className="bg-rose-500 h-full transition-all duration-500"
                title={`Payables: ${formatCurrency(totalPayables)}`}
              ></div>
            </div>

            <div className="flex justify-between text-[10px] text-slate-400 font-mono">
              <span>{formatCurrency(totalReceivables)}</span>
              <span>{formatCurrency(totalPayables)}</span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Side-by-Side Comparison Columns */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* COLUMN 1: PENDING RECEIVABLES (INFLOW) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12, ease: 'easeOut' }}
          className="bg-emerald-50/40 border border-emerald-200 rounded-2xl p-5 space-y-4 flex flex-col justify-between hover:border-emerald-300 transition-all shadow-2xs"
        >
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-emerald-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-2xs">
                  <ArrowUpRight className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-emerald-950 uppercase tracking-wide">
                    Total Pending Receivables
                  </h4>
                  <p className="text-[11px] text-emerald-800 font-medium">Customer Outstanding Payments</p>
                </div>
              </div>

              <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-black rounded-xl">
                {pendingReceivablesBills.length} Invoices
              </span>
            </div>

            {/* Total Big Amount Display */}
            <div>
              <div className="text-2xl sm:text-3xl font-black text-emerald-950">
                {formatCurrency(totalReceivables)}
              </div>
              {overdueReceivablesBills.length > 0 && (
                <div className="flex items-center gap-1.5 mt-1 text-xs text-rose-700 font-bold bg-rose-50 border border-rose-200/80 px-2.5 py-1 rounded-lg w-fit">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>
                    {formatCurrency(totalOverdueReceivables)} Overdue ({overdueReceivablesBills.length} Bills)
                  </span>
                </div>
              )}
            </div>

            {/* Key Metrics Breakdown Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-emerald-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 font-bold block uppercase">Pending Bills Count</span>
                <span className="font-extrabold text-slate-900 text-sm">{pendingReceivablesBills.length} Bills</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-emerald-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 font-bold block uppercase">Avg Balance / Bill</span>
                <span className="font-extrabold text-slate-900 text-sm">
                  {formatCurrency(
                    pendingReceivablesBills.length > 0 ? totalReceivables / pendingReceivablesBills.length : 0
                  )}
                </span>
              </div>
            </div>

            {/* Top Pending Customer Accounts */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-emerald-900">
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-emerald-700" /> Top Pending Customers:
                </span>
                <button
                  type="button"
                  onClick={() => setDetailModalMode('receivables')}
                  className="text-[11px] text-emerald-700 hover:text-emerald-950 underline font-bold cursor-pointer"
                >
                  View All ({pendingReceivablesBills.length})
                </button>
              </div>

              {topCustomerAccounts.length === 0 ? (
                <div className="p-3 bg-white/80 rounded-xl text-center text-xs text-slate-500 border border-emerald-100">
                  🎉 No customer receivables pending! All paid up.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {topCustomerAccounts.map((cust, idx) => (
                    <div
                      key={cust.name}
                      onClick={() => {
                        if (onOpenBulkWhatsApp) {
                          onOpenBulkWhatsApp(cust.billIds);
                        }
                      }}
                      className="bg-white hover:bg-emerald-50/80 p-2.5 rounded-xl border border-emerald-100/90 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer group shadow-2xs"
                      title="Click to launch WhatsApp reminder for this customer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <div>
                          <span className="font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors">
                            {cust.name}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            📍 {cust.city} • {cust.billCount} Bill{cust.billCount > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-black text-emerald-800 block">{formatCurrency(cust.totalBalance)}</span>
                        <span className="text-[10px] text-emerald-600 font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-end gap-0.5">
                          Remind <Send className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-3 border-t border-emerald-200/80 flex items-center gap-2">
            {onOpenBulkWhatsApp && (
              <button
                type="button"
                onClick={() => onOpenBulkWhatsApp()}
                className="w-full px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Send Bulk WhatsApp Reminders</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (onNavigateTab) onNavigateTab('followups');
              }}
              className="px-3 py-2 bg-white hover:bg-emerald-100/60 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0"
              title="Open Follow Up Hub"
            >
              <span>Follow Ups</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>

        {/* COLUMN 2: PENDING PAYABLES (OUTFLOW) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2, ease: 'easeOut' }}
          className="bg-rose-50/40 border border-rose-200 rounded-2xl p-5 space-y-4 flex flex-col justify-between hover:border-rose-300 transition-all shadow-2xs"
        >
          <div className="space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-rose-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-rose-600 text-white rounded-xl shadow-2xs">
                  <ArrowDownRight className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-rose-950 uppercase tracking-wide">
                    Total Pending Payables
                  </h4>
                  <p className="text-[11px] text-rose-800 font-medium">Manufacturer Costings Outflow</p>
                </div>
              </div>

              <span className="px-2.5 py-1 bg-rose-100 text-rose-900 border border-rose-200 text-xs font-black rounded-xl">
                {pendingPayablesBills.length} Bills
              </span>
            </div>

            {/* Total Big Amount Display */}
            <div>
              <div className="text-2xl sm:text-3xl font-black text-rose-950">
                {formatCurrency(totalPayables)}
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs font-bold flex-wrap">
                <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-emerald-600" /> GST Bank: {formatCurrency(gstPayables)}
                </span>
                <span className="px-2.5 py-0.5 bg-purple-50 text-purple-800 border border-purple-200 rounded-lg flex items-center gap-1">
                  <QrCode className="w-3 h-3 text-purple-600" /> Non-GST QR: {formatCurrency(directQrPayables)}
                </span>
              </div>
            </div>

            {/* Key Metrics Breakdown Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-rose-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 font-bold block uppercase">Supplier POs Count</span>
                <span className="font-extrabold text-slate-900 text-sm">{pendingPayablesBills.length} POs</span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-rose-100 shadow-2xs">
                <span className="text-[10px] text-slate-500 font-bold block uppercase">Avg Payable / PO</span>
                <span className="font-extrabold text-slate-900 text-sm">
                  {formatCurrency(
                    pendingPayablesBills.length > 0 ? totalPayables / pendingPayablesBills.length : 0
                  )}
                </span>
              </div>
            </div>

            {/* Top Pending Manufacturer Accounts */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-extrabold text-rose-950">
                <span className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-rose-700" /> Top Manufacturer Payables:
                </span>
                <button
                  type="button"
                  onClick={() => setDetailModalMode('payables')}
                  className="text-[11px] text-rose-700 hover:text-rose-950 underline font-bold cursor-pointer"
                >
                  View All ({pendingPayablesBills.length})
                </button>
              </div>

              {topManufacturerAccounts.length === 0 ? (
                <div className="p-3 bg-white/80 rounded-xl text-center text-xs text-slate-500 border border-rose-100">
                  🎉 No manufacturer payables pending! All settled.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {topManufacturerAccounts.map((mfg, idx) => (
                    <div
                      key={mfg.name}
                      onClick={() => {
                        if (onOpenPaymentQR) onOpenPaymentQR();
                      }}
                      className="bg-white hover:bg-rose-50/80 p-2.5 rounded-xl border border-rose-100/90 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer group shadow-2xs"
                      title="Click to open Payment QR code for instant settlement"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black flex items-center justify-center shrink-0">
                          #{idx + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-slate-900 group-hover:text-rose-700 transition-colors">
                              {mfg.name}
                            </span>
                            <span
                              className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded border ${
                                mfg.taxType === 'gst'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-purple-50 text-purple-700 border-purple-200'
                              }`}
                            >
                              {mfg.taxType === 'gst' ? 'GST' : 'Non-GST'}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-500 block">
                            {mfg.billCount} Unsettled PO{mfg.billCount > 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="font-black text-rose-800 block">{formatCurrency(mfg.totalBalance)}</span>
                        <span className="text-[10px] text-purple-700 font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-end gap-0.5">
                          Pay QR <QrCode className="w-2.5 h-2.5" />
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-3 border-t border-rose-200/80 flex items-center gap-2">
            {onOpenPaymentQR && (
              <button
                type="button"
                onClick={onOpenPaymentQR}
                className="w-full px-3 py-2 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-extrabold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Scan & Pay via UPI QR</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (onNavigateTab) onNavigateTab('bills');
              }}
              className="px-3 py-2 bg-white hover:bg-rose-100/60 text-rose-900 border border-rose-200 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0"
              title="Manage All Bills"
            >
              <span>View Bills</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </motion.div>
      </div>

      {/* QUICK DETAIL MODAL FOR RECEIVABLES / PAYABLES */}
      {detailModalMode !== 'none' && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setDetailModalMode('none');
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-xs p-3 sm:p-5"
        >
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-5 text-slate-800 border border-slate-200 relative animate-fade-in max-h-[85vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div
                  className={`p-2.5 rounded-xl text-white ${
                    detailModalMode === 'receivables' ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                >
                  {detailModalMode === 'receivables' ? (
                    <ArrowUpRight className="w-5 h-5" />
                  ) : (
                    <ArrowDownRight className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {detailModalMode === 'receivables'
                      ? 'All Pending Receivables (Client Invoices)'
                      : 'All Pending Payables (Manufacturer Bills)'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Total Amount:{' '}
                    <strong className={detailModalMode === 'receivables' ? 'text-emerald-700' : 'text-rose-700'}>
                      {formatCurrency(detailModalMode === 'receivables' ? totalReceivables : totalPayables)}
                    </strong>{' '}
                    • {modalBills.length} Bills
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDetailModalMode('none')}
                className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search Input */}
            <div className="my-3 relative">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by party name, bill #, or city..."
                value={modalSearch}
                onChange={(e) => setModalSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>

            {/* Bills List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {modalBills.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No matching pending bills found.
                </div>
              ) : (
                modalBills.map((b) => {
                  const overdue = getDaysOverdue(b.dueDate);
                  const amount = detailModalMode === 'receivables' ? b.customerBalanceDue : b.manufacturerBalanceDue;

                  return (
                    <div
                      key={b.id}
                      onClick={() => {
                        if (onSelectBill) {
                          onSelectBill(b);
                          setDetailModalMode('none');
                        }
                      }}
                      className="p-3 bg-slate-50 hover:bg-white hover:shadow-xs rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs transition-all cursor-pointer"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-900">
                            {detailModalMode === 'receivables' ? b.customerName : b.manufacturerName}
                          </span>
                          <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded text-[10px] font-bold">
                            Bill #{b.billNumber}
                          </span>
                          {b.customerCity && (
                            <span className="text-[11px] text-slate-500">📍 {b.customerCity}</span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          Date: {formatDate(b.date)} • Due: {formatDate(b.dueDate)}
                        </p>
                      </div>

                      <div className="text-right">
                        <span
                          className={`font-black block text-sm ${
                            detailModalMode === 'receivables' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {formatCurrency(amount)}
                        </span>
                        {overdue > 0 && (
                          <span className="text-[10px] text-rose-600 font-bold">
                            🔴 {overdue} days overdue
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 mt-3 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailModalMode('none')}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
