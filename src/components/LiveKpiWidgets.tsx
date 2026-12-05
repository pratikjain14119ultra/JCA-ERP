import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  TrendingUp,
  Clock,
  Percent,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Wallet,
  Send,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency, isOverdue } from '../utils/formatters';

interface LiveKpiWidgetsProps {
  bills: Bill[];
  onNavigateTab: (tab: any) => void;
  onSelectBill?: (bill: Bill) => void;
  onOpenBulkWhatsApp?: () => void;
  onFilterPendingOnly?: () => void;
}

export const LiveKpiWidgets: React.FC<LiveKpiWidgetsProps> = ({
  bills,
  onNavigateTab,
  onSelectBill,
  onOpenBulkWhatsApp,
  onFilterPendingOnly,
}) => {
  // Real-time calculation from bills state
  const metrics = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    const curMonthStart = new Date(curYear, curMonth, 1, 0, 0, 0, 0);
    const curMonthEnd = new Date(curYear, curMonth + 1, 0, 23, 59, 59, 999);
    const prevMonthStart = new Date(curYear, curMonth - 1, 1, 0, 0, 0, 0);
    const prevMonthEnd = new Date(curYear, curMonth, 0, 23, 59, 59, 999);

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    const curMonthName = monthNames[curMonth];
    const prevMonthName = monthNames[(curMonth + 11) % 12];

    let curMonthRevenue = 0;
    let prevMonthRevenue = 0;
    let curMonthBilledCount = 0;
    let curMonthPaidAmount = 0;
    let curMonthCost = 0;
    let curMonthProfit = 0;

    let totalBilled = 0;
    let totalPaid = 0;
    let totalPendingCollections = 0;
    let pendingBillsCount = 0;
    let overdueBillsCount = 0;
    let overdueAmount = 0;

    let aggregateSale = 0;
    let aggregateCost = 0;
    let aggregateProfit = 0;

    bills.forEach((b) => {
      const saleVal = Number(b.totalSaleAmount || b.subtotalSale || 0);
      const paidVal = Number(b.customerPaidAmount || 0);
      const balanceVal = Number(b.customerBalanceDue || 0);
      
      // Cost & Profit computation
      let costVal = Number(b.totalCostAmount || 0);
      let profitVal = b.netProfit !== undefined ? Number(b.netProfit) : saleVal - costVal;
      if (costVal === 0 && b.subtotalSale) {
        costVal = Math.max(0, saleVal - profitVal);
      }

      totalBilled += saleVal;
      totalPaid += paidVal;
      aggregateSale += saleVal;
      aggregateCost += costVal;
      aggregateProfit += profitVal;

      if (balanceVal > 0) {
        totalPendingCollections += balanceVal;
        pendingBillsCount += 1;
        if (isOverdue(b.dueDate, balanceVal)) {
          overdueBillsCount += 1;
          overdueAmount += balanceVal;
        }
      }

      // Monthly calculations based on bill.date
      if (b.date) {
        const d = new Date(b.date);
        if (!isNaN(d.getTime())) {
          if (d >= curMonthStart && d <= curMonthEnd) {
            curMonthRevenue += saleVal;
            curMonthBilledCount += 1;
            curMonthPaidAmount += paidVal;
            curMonthCost += costVal;
            curMonthProfit += profitVal;
          } else if (d >= prevMonthStart && d <= prevMonthEnd) {
            prevMonthRevenue += saleVal;
          }
        }
      }
    });

    // Month-over-Month Revenue Growth
    let momGrowthPct = 0;
    let isMomUp = true;
    if (prevMonthRevenue === 0) {
      momGrowthPct = curMonthRevenue > 0 ? 100 : 0;
      isMomUp = true;
    } else {
      const diff = curMonthRevenue - prevMonthRevenue;
      momGrowthPct = Math.round((diff / prevMonthRevenue) * 1000) / 10;
      isMomUp = momGrowthPct >= 0;
    }

    // Revenue Monthly Target (Adaptive benchmark: ₹5,00,000 or 1.25x prev month)
    const revenueTarget = Math.max(500000, Math.round(prevMonthRevenue * 1.25));
    const revenueProgressPct = Math.min(100, Math.round((curMonthRevenue / revenueTarget) * 100));

    // Collection Recovery Rate (%)
    const recoveryRatePct = totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 100;

    // Overall & Monthly Margin
    const overallMarginPct = aggregateSale > 0 ? Math.round((aggregateProfit / aggregateSale) * 1000) / 10 : 0;
    const curMonthMarginPct = curMonthRevenue > 0 ? Math.round((curMonthProfit / curMonthRevenue) * 1000) / 10 : 0;

    // Margin Benchmark Status (Target is ≥ 18%)
    const marginTarget = 18.0;
    const isMarginHealthy = overallMarginPct >= marginTarget;
    const marginProgressPct = Math.min(100, Math.round((overallMarginPct / 25) * 100));

    return {
      curMonthName,
      prevMonthName,
      curMonthRevenue,
      prevMonthRevenue,
      curMonthBilledCount,
      curMonthPaidAmount,
      momGrowthPct,
      isMomUp,
      revenueTarget,
      revenueProgressPct,
      totalPendingCollections,
      pendingBillsCount,
      overdueBillsCount,
      overdueAmount,
      recoveryRatePct,
      overallMarginPct,
      curMonthMarginPct,
      aggregateProfit,
      isMarginHealthy,
      marginTarget,
      marginProgressPct,
    };
  }, [bills]);

  return (
    <section aria-label="Live KPI Widgets" className="space-y-3">
      {/* Header Bar */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F4EFE6] text-amber-950 text-[11px] font-black border border-[#E0D7C8] shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
            </span>
            <span className="tracking-wider uppercase text-[10px]">Live KPI Pulse</span>
          </div>
          <span className="text-xs font-bold text-slate-600">
            Real-time financial telemetry from {bills.length} active invoices
          </span>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{metrics.curMonthName} {new Date().getFullYear()}</span>
          <span aria-hidden="true">·</span>
          <span>Professional Ivory Palette</span>
        </div>
      </div>

      {/* Modern High-Contrast 3-Widget Grid (Professional Ivory Theme) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* =================================================================== */}
        {/* WIDGET 1: MONTHLY REVENUE (Warm Ivory with Rose / Coral Accents)   */}
        {/* =================================================================== */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05, ease: 'easeOut' }}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent('nlq_apply_filters', {
                detail: {
                  datePreset: 'this_month',
                },
              })
            );
            onNavigateTab('bills');
          }}
          className="group relative bg-[#FAF6F0] rounded-2xl p-5 border border-[#E5DFD5] hover:border-rose-400 shadow-sm transition-all cursor-pointer overflow-hidden flex flex-col justify-between"
          title="Click to drill into this month's invoices in Bills & Costing"
        >
          {/* Subtle Ambient Radial Warm Glow */}
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-44 h-44 bg-rose-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-rose-500/10 transition-all" />

          <div>
            {/* Header: Label, Icon & Progress Ring */}
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 border border-rose-200 flex items-center justify-center font-black">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[11px] font-black uppercase tracking-widest text-rose-800">
                    Monthly Revenue
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium">
                    {metrics.curMonthName} Invoiced Volume
                  </p>
                </div>
              </div>

              {/* Progress Ring */}
              <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-[#E7E0D3]"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-rose-600 transition-all duration-1000 ease-out"
                    strokeDasharray={`${metrics.revenueProgressPct}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute text-[9px] font-black text-rose-700">
                  {metrics.revenueProgressPct}%
                </span>
              </div>
            </div>

            {/* High Contrast Ivory Value */}
            <div className="mt-3">
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight flex items-baseline gap-1">
                <span>{formatCurrency(metrics.curMonthRevenue)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                <span>{metrics.curMonthBilledCount} bills this month</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 font-bold">
                  {formatCurrency(metrics.curMonthPaidAmount)} collected
                </span>
              </div>
            </div>
          </div>

          {/* Bottom Insights & Drilldown Bar */}
          <div className="mt-5 pt-3 border-t border-[#E8E1D5] flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md text-[11px] font-black ${
                  metrics.isMomUp
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-100 text-rose-800 border border-rose-200'
                }`}
              >
                {metrics.isMomUp ? (
                  <ArrowUpRight className="w-3 h-3 text-emerald-700" />
                ) : (
                  <ArrowDownRight className="w-3 h-3 text-rose-700" />
                )}
                <span>
                  {metrics.momGrowthPct >= 0 ? `+${metrics.momGrowthPct}%` : `${metrics.momGrowthPct}%`}
                </span>
              </span>
              <span className="text-[11px] text-slate-500">vs {metrics.prevMonthName}</span>
            </div>

            <span className="text-[11px] font-bold text-rose-700 group-hover:text-rose-800 transition-colors flex items-center gap-1">
              <span>View Invoices</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </span>
          </div>
        </motion.div>

        {/* =================================================================== */}
        {/* WIDGET 2: PENDING COLLECTIONS (Warm Ivory with Amber Accents)       */}
        {/* =================================================================== */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.12, ease: 'easeOut' }}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          onClick={() => {
            if (onFilterPendingOnly) {
              onFilterPendingOnly();
            } else {
              onNavigateTab('followups');
            }
          }}
          className="group relative bg-[#FAF6F0] rounded-2xl p-5 border border-[#E5DFD5] hover:border-amber-400 shadow-sm transition-all cursor-pointer overflow-hidden flex flex-col justify-between"
          title="Click to view all unpaid client balances in Follow-Up Hub"
        >
          {/* Subtle Ambient Radial Warm Glow */}
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-44 h-44 bg-amber-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-amber-500/10 transition-all" />

          <div>
            {/* Header: Label, Icon & Recovery Ring */}
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center font-black">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[11px] font-black uppercase tracking-widest text-amber-800">
                    Pending Collections
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Outstanding Client Receivables
                  </p>
                </div>
              </div>

              {/* Circular Recovery Ring */}
              <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-[#E7E0D3]"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-amber-600 transition-all duration-1000 ease-out"
                    strokeDasharray={`${metrics.recoveryRatePct}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute text-[9px] font-black text-amber-800">
                  {metrics.recoveryRatePct}%
                </span>
              </div>
            </div>

            {/* High Contrast Ivory Value */}
            <div className="mt-3">
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight flex items-baseline gap-1">
                <span>{formatCurrency(metrics.totalPendingCollections)}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                <span>{metrics.pendingBillsCount} pending invoices</span>
                {metrics.overdueBillsCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-700 font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-rose-600 inline" />
                      {metrics.overdueBillsCount} Overdue ({formatCurrency(metrics.overdueAmount)})
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Insights & Quick WhatsApp Action */}
          <div className="mt-5 pt-3 border-t border-[#E8E1D5] flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                {metrics.recoveryRatePct}% Recovery Rate
              </span>
            </div>

            <div className="flex items-center gap-2">
              {onOpenBulkWhatsApp && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenBulkWhatsApp();
                  }}
                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-lg text-[11px] transition-all flex items-center gap-1 cursor-pointer shadow-2xs"
                  title="Send bulk WhatsApp payment reminders"
                >
                  <Send className="w-3 h-3" />
                  <span>Remind</span>
                </button>
              )}
              <span className="text-[11px] font-bold text-amber-800 group-hover:text-amber-900 transition-colors flex items-center gap-1">
                <span>Follow-Up Hub</span>
                <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
              </span>
            </div>
          </div>
        </motion.div>

        {/* =================================================================== */}
        {/* WIDGET 3: PROFIT MARGIN (Warm Ivory with Emerald / Mint Accents)    */}
        {/* =================================================================== */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.19, ease: 'easeOut' }}
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          onClick={() => {
            onNavigateTab('bills');
          }}
          className="group relative bg-[#FAF6F0] rounded-2xl p-5 border border-[#E5DFD5] hover:border-emerald-400 shadow-sm transition-all cursor-pointer overflow-hidden flex flex-col justify-between"
          title="Click to review profitability and margin audit in Bills Register"
        >
          {/* Subtle Ambient Radial Warm Glow */}
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-44 h-44 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-emerald-500/10 transition-all" />

          <div>
            {/* Header: Label, Icon & Target Gauge */}
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center justify-center font-black">
                  <Percent className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[11px] font-black uppercase tracking-widest text-emerald-800">
                    Profit Margin
                  </h3>
                  <p className="text-[10px] text-slate-500 font-medium">
                    Aggregate Net Line Profitability
                  </p>
                </div>
              </div>

              {/* Progress Ring */}
              <div className="relative w-11 h-11 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-[#E7E0D3]"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className="text-emerald-600 transition-all duration-1000 ease-out"
                    strokeDasharray={`${metrics.marginProgressPct}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <span className="absolute text-[9px] font-black text-emerald-800">
                  {metrics.overallMarginPct.toFixed(0)}%
                </span>
              </div>
            </div>

            {/* High Contrast Ivory Value */}
            <div className="mt-3">
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight flex items-baseline gap-1.5">
                <span>{metrics.overallMarginPct.toFixed(1)}%</span>
                <span className="text-sm font-semibold text-slate-500">overall</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                <span className="text-emerald-800 font-bold">
                  {formatCurrency(metrics.aggregateProfit)} Total Profit
                </span>
                <span aria-hidden="true">·</span>
                <span>{metrics.curMonthMarginPct.toFixed(1)}% this month</span>
              </div>
            </div>
          </div>

          {/* Bottom Insights & Benchmark Status Bar */}
          <div className="mt-5 pt-3 border-t border-[#E8E1D5] flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-black ${
                  metrics.isMarginHealthy
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-100 text-amber-900 border border-amber-200'
                }`}
              >
                {metrics.isMarginHealthy ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                ) : (
                  <AlertTriangle className="w-3 h-3 text-amber-700" />
                )}
                <span>
                  {metrics.isMarginHealthy ? 'Target ≥18% Met' : `Below 18% Target (${metrics.overallMarginPct.toFixed(1)}%)`}
                </span>
              </span>
            </div>

            <span className="text-[11px] font-bold text-emerald-700 group-hover:text-emerald-800 transition-colors flex items-center gap-1">
              <span>Costing Audit</span>
              <ArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
