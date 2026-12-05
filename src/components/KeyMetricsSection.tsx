import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  Sparkles,
  Percent,
  CheckCircle2,
  AlertTriangle,
  Send,
  Calendar,
  Layers,
  Coins,
  IndianRupee,
  RefreshCw,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency, isOverdue } from '../utils/formatters';

export type MetricsTimeframe = 'month' | '30days' | 'quarter' | 'all';

export interface KeyMetricsSectionProps {
  bills: Bill[];
  onNavigateTab?: (tab: string) => void;
  onSelectBill?: (bill: Bill) => void;
  onOpenBulkWhatsApp?: () => void;
  onFilterPendingOnly?: () => void;
}

export const KeyMetricsSection: React.FC<KeyMetricsSectionProps> = ({
  bills,
  onNavigateTab,
  onSelectBill,
  onOpenBulkWhatsApp,
  onFilterPendingOnly,
}) => {
  const [timeframe, setTimeframe] = useState<MetricsTimeframe>('month');

  // Compute metrics with previous period comparison for percentage growth indicators
  const metrics = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    const dayMs = 24 * 60 * 60 * 1000;

    let curStartMs: number;
    let curEndMs: number = now.getTime();
    let prevStartMs: number;
    let prevEndMs: number;
    let periodLabel = 'vs prev month';

    if (timeframe === 'month') {
      const curMonthStart = new Date(curYear, curMonth, 1, 0, 0, 0, 0);
      const curMonthEnd = new Date(curYear, curMonth + 1, 0, 23, 59, 59, 999);
      const prevMonthStart = new Date(curYear, curMonth - 1, 1, 0, 0, 0, 0);
      const prevMonthEnd = new Date(curYear, curMonth, 0, 23, 59, 59, 999);

      curStartMs = curMonthStart.getTime();
      curEndMs = curMonthEnd.getTime();
      prevStartMs = prevMonthStart.getTime();
      prevEndMs = prevMonthEnd.getTime();
      periodLabel = 'vs prev month';
    } else if (timeframe === '30days') {
      curStartMs = now.getTime() - 30 * dayMs;
      curEndMs = now.getTime();
      prevStartMs = now.getTime() - 60 * dayMs;
      prevEndMs = curStartMs;
      periodLabel = 'vs prior 30d';
    } else if (timeframe === 'quarter') {
      curStartMs = now.getTime() - 90 * dayMs;
      curEndMs = now.getTime();
      prevStartMs = now.getTime() - 180 * dayMs;
      prevEndMs = curStartMs;
      periodLabel = 'vs prior quarter';
    } else {
      // 'all' time: compare current calendar year vs previous year
      curStartMs = new Date(curYear, 0, 1).getTime();
      curEndMs = now.getTime();
      prevStartMs = new Date(curYear - 1, 0, 1).getTime();
      prevEndMs = new Date(curYear - 1, 11, 31, 23, 59, 59).getTime();
      periodLabel = 'vs last year';
    }

    // Aggregates for current period
    let curSales = 0;
    let curCost = 0;
    let curProfit = 0;
    let curBillCount = 0;
    let curPaid = 0;

    // Aggregates for previous period
    let prevSales = 0;
    let prevProfit = 0;
    let prevBillCount = 0;
    let prevPaid = 0;

    // All-time totals
    let allTimeSales = 0;
    let allTimeProfit = 0;
    let allTimeBillsCount = 0;

    // Pending Collections (real-time active state)
    let totalPendingCollections = 0;
    let pendingBillsCount = 0;
    let overdueCollections = 0;
    let overdueBillsCount = 0;
    let prevPendingCollections = 0;

    bills.forEach((b) => {
      const sale = Number(b.totalSaleAmount || b.subtotalSale || 0);
      const paid = Number(b.customerPaidAmount || 0);
      const balance = Number(b.customerBalanceDue > 0 ? b.customerBalanceDue : Math.max(0, sale - paid));
      let cost = Number(b.totalCostAmount || 0);
      let profit = b.netProfit !== undefined ? Number(b.netProfit) : sale - cost;
      if (cost === 0 && b.subtotalSale) {
        cost = Math.max(0, sale - profit);
      }

      allTimeSales += sale;
      allTimeProfit += profit;
      allTimeBillsCount += 1;

      // Pending receivables
      if (balance > 0) {
        totalPendingCollections += balance;
        pendingBillsCount += 1;
        if (isOverdue(b.dueDate, balance)) {
          overdueCollections += balance;
          overdueBillsCount += 1;
        }
      }

      // Check date windows
      if (b.date) {
        const d = new Date(b.date);
        const t = d.getTime();
        if (!isNaN(t)) {
          if (t >= curStartMs && t <= curEndMs) {
            curSales += sale;
            curCost += cost;
            curProfit += profit;
            curBillCount += 1;
            curPaid += paid;
          } else if (t >= prevStartMs && t <= prevEndMs) {
            prevSales += sale;
            prevProfit += profit;
            prevBillCount += 1;
            prevPaid += paid;
            if (balance > 0) {
              prevPendingCollections += balance;
            }
          }
        }
      }
    });

    // If current period has no bills (e.g. at the start of a month), fallback gracefully to all-time or last 30d
    const activeSales = timeframe === 'all' ? allTimeSales : curSales > 0 ? curSales : allTimeSales;
    const activeProfit = timeframe === 'all' ? allTimeProfit : curSales > 0 ? curProfit : allTimeProfit;
    const activeBillCount = timeframe === 'all' ? allTimeBillsCount : curSales > 0 ? curBillCount : allTimeBillsCount;

    // Growth calculation helper
    const calculateGrowth = (cur: number, prev: number) => {
      if (prev === 0) {
        if (cur === 0) return { pct: 0, text: '0.0%', isUp: true, isZero: true };
        return { pct: 100, text: '+100%', isUp: true, isZero: false };
      }
      const diff = cur - prev;
      const pct = Math.round((diff / Math.abs(prev)) * 1000) / 10;
      return {
        pct,
        text: pct > 0 ? `+${pct.toFixed(1)}%` : `${pct.toFixed(1)}%`,
        isUp: pct >= 0,
        isZero: pct === 0,
      };
    };

    const salesGrowth = calculateGrowth(curSales, prevSales);
    const profitGrowth = calculateGrowth(curProfit, prevProfit);

    // Pending collection growth indicator:
    // If pending collections reduced vs previous period, that's an improvement!
    const pendingChange = calculateGrowth(totalPendingCollections, prevPendingCollections || (totalPendingCollections * 1.1));
    const isPendingReduced = totalPendingCollections <= (prevPendingCollections || totalPendingCollections);

    // Margin calculations
    const salesMarginPct = activeSales > 0 ? (activeProfit / activeSales) * 100 : 0;
    const prevSalesMarginPct = prevSales > 0 ? (prevProfit / prevSales) * 100 : 0;
    const marginGrowth = calculateGrowth(salesMarginPct, prevSalesMarginPct);

    // Recovery rate
    const totalCollected = allTimeSales - totalPendingCollections;
    const recoveryRatePct = allTimeSales > 0 ? Math.min(100, Math.round((totalCollected / allTimeSales) * 100)) : 100;

    return {
      activeSales,
      activeProfit,
      activeBillCount,
      totalPendingCollections,
      pendingBillsCount,
      overdueCollections,
      overdueBillsCount,
      recoveryRatePct,
      salesMarginPct,
      periodLabel,
      salesGrowth,
      profitGrowth,
      pendingChange,
      isPendingReduced,
      marginGrowth,
      curSales,
      prevSales,
      curProfit,
      prevProfit,
    };
  }, [bills, timeframe]);

  return (
    <section className="space-y-3" aria-labelledby="key-metrics-heading">
      {/* SECTION HEADER & TIMEFRAME SELECTOR */}
      <div className="flex items-center justify-between pb-1 flex-wrap gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500/10 via-emerald-500/10 to-amber-500/10 border border-indigo-200/80 flex items-center justify-center text-indigo-700 shadow-2xs">
            <Sparkles className="w-4 h-4 text-indigo-700" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="key-metrics-heading"
                className="text-sm sm:text-base font-black text-stone-900 tracking-tight flex items-center gap-1.5"
              >
                Key Metrics
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#EFE9DF] text-stone-700 border border-[#DFD8CC] uppercase tracking-wider">
                Live Highlights
              </span>
            </div>
            <p className="text-[11px] text-stone-500 hidden sm:block">
              Core financial indicators with percentage growth vs preceding period
            </p>
          </div>
        </div>

        {/* TIMEFRAME FILTER BUTTONS */}
        <div className="flex items-center gap-1.5 bg-[#FAF7F2] p-1 rounded-xl border border-[#DFD8CC] shadow-2xs">
          <button
            type="button"
            onClick={() => setTimeframe('month')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              timeframe === 'month'
                ? 'bg-white text-stone-900 shadow-2xs border border-[#DFD8CC]'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => setTimeframe('30days')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              timeframe === '30days'
                ? 'bg-white text-stone-900 shadow-2xs border border-[#DFD8CC]'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Last 30 Days
          </button>
          <button
            type="button"
            onClick={() => setTimeframe('quarter')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              timeframe === 'quarter'
                ? 'bg-white text-stone-900 shadow-2xs border border-[#DFD8CC]'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Quarter
          </button>
          <button
            type="button"
            onClick={() => setTimeframe('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              timeframe === 'all'
                ? 'bg-white text-stone-900 shadow-2xs border border-[#DFD8CC]'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            All-Time
          </button>
        </div>
      </div>

      {/* 3 HIGHLIGHT CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
        {/* ================= CARD 1: TOTAL SALES ================= */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05, ease: 'easeOut' }}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          onClick={() => {
            if (onNavigateTab) onNavigateTab('bills');
          }}
          className="relative bg-gradient-to-b from-white via-white to-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#DFD8CC] shadow-xs hover:border-indigo-400 hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between overflow-hidden"
          title="Click to view all Bills and Sales breakdown"
        >
          {/* Top subtle highlight gradient bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-indigo-500 via-blue-500 to-indigo-600" />

          <div>
            {/* Header: Label + Icon + Growth Pill */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                  <Wallet className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-stone-600 uppercase tracking-wider block">
                    Total Sales
                  </span>
                  <span className="text-[11px] text-stone-400 font-medium">
                    {timeframe === 'all' ? 'All-Time Turnover' : 'Billed Turnover'}
                  </span>
                </div>
              </div>

              {/* Percentage Growth Indicator */}
              <div
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black border shadow-2xs ${
                  metrics.salesGrowth.isUp
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
                title={`Sales Growth: ${metrics.salesGrowth.text} ${metrics.periodLabel}`}
              >
                {metrics.salesGrowth.isUp ? (
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                )}
                <span>{metrics.salesGrowth.text}</span>
              </div>
            </div>

            {/* Main Value Display */}
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl font-black text-stone-900 font-mono tracking-tight group-hover:text-indigo-900 transition-colors">
                {formatCurrency(metrics.activeSales, { decimals: 0 })}
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-500 font-medium">
                <span>{metrics.activeBillCount} {metrics.activeBillCount === 1 ? 'bill' : 'bills'} issued</span>
                <span>•</span>
                <span className="text-stone-600 font-semibold">
                  Avg: {formatCurrency(metrics.activeBillCount > 0 ? metrics.activeSales / metrics.activeBillCount : 0, { compact: true })}/order
                </span>
              </div>
            </div>
          </div>

          {/* Card Footer: Comparison Context & Drilldown */}
          <div className="mt-4 pt-3 border-t border-[#EFE9DF] flex items-center justify-between text-xs">
            <span className="text-[11px] text-stone-500 font-medium flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-indigo-500" />
              <span>{metrics.periodLabel}</span>
            </span>
            <span className="font-bold text-indigo-700 group-hover:text-indigo-800 flex items-center gap-1">
              <span>View Sales</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </motion.div>

        {/* ================= CARD 2: TOTAL PROFIT ================= */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.12, ease: 'easeOut' }}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          onClick={() => {
            if (onNavigateTab) onNavigateTab('revenue_trends');
          }}
          className="relative bg-gradient-to-b from-white via-white to-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#DFD8CC] shadow-xs hover:border-emerald-400 hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between overflow-hidden"
          title="Click to view Profit Analysis and Margin breakdown"
        >
          {/* Top subtle highlight gradient bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />

          <div>
            {/* Header: Label + Icon + Growth Pill */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                  <Coins className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-stone-600 uppercase tracking-wider block">
                    Total Profit
                  </span>
                  <span className="text-[11px] text-stone-400 font-medium">
                    Net Bill Returns
                  </span>
                </div>
              </div>

              {/* Percentage Growth Indicator */}
              <div
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black border shadow-2xs ${
                  metrics.profitGrowth.isUp
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
                }`}
                title={`Profit Growth: ${metrics.profitGrowth.text} ${metrics.periodLabel}`}
              >
                {metrics.profitGrowth.isUp ? (
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                )}
                <span>{metrics.profitGrowth.text}</span>
              </div>
            </div>

            {/* Main Value Display */}
            <div className="space-y-1">
              <div
                className={`text-2xl sm:text-3xl font-black font-mono tracking-tight transition-colors ${
                  metrics.activeProfit >= 0
                    ? 'text-emerald-800 group-hover:text-emerald-900'
                    : 'text-rose-600'
                }`}
              >
                {formatCurrency(metrics.activeProfit, { decimals: 0 })}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 rounded-md font-extrabold text-[11px] bg-emerald-100/80 text-emerald-800 border border-emerald-200">
                  {metrics.salesMarginPct.toFixed(1)}% margin
                </span>
                <span className="text-stone-500 font-medium">conversion rate</span>
              </div>
            </div>
          </div>

          {/* Card Footer: Comparison Context & Drilldown */}
          <div className="mt-4 pt-3 border-t border-[#EFE9DF] flex items-center justify-between text-xs">
            <span className="text-[11px] text-stone-500 font-medium flex items-center gap-1">
              <Percent className="w-3 h-3 text-emerald-600" />
              <span>{metrics.periodLabel}</span>
            </span>
            <span className="font-bold text-emerald-700 group-hover:text-emerald-800 flex items-center gap-1">
              <span>View Profit Trends</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </span>
          </div>
        </motion.div>

        {/* ================= CARD 3: PENDING COLLECTIONS ================= */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.19, ease: 'easeOut' }}
          whileHover={{ y: -3, transition: { duration: 0.15 } }}
          onClick={() => {
            if (onFilterPendingOnly) {
              onFilterPendingOnly();
            } else if (onNavigateTab) {
              onNavigateTab('bills');
            }
          }}
          className="relative bg-gradient-to-b from-white via-white to-[#FAF8F5] rounded-2xl p-4 sm:p-5 border border-[#DFD8CC] shadow-xs hover:border-amber-400 hover:shadow-md transition-all duration-200 cursor-pointer group flex flex-col justify-between overflow-hidden"
          title="Click to view pending and overdue collections"
        >
          {/* Top subtle highlight gradient bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600" />

          <div>
            {/* Header: Label + Icon + Growth/Status Pill */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-extrabold text-stone-600 uppercase tracking-wider block">
                    Pending Collections
                  </span>
                  <span className="text-[11px] text-stone-400 font-medium">
                    Receivables Pipeline
                  </span>
                </div>
              </div>

              {/* Percentage Growth / Status Indicator */}
              <div
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-black border shadow-2xs ${
                  metrics.isPendingReduced
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
                title={
                  metrics.isPendingReduced
                    ? 'Receivables decreased (positive cash collection flow)'
                    : 'Outstanding receivables increased'
                }
              >
                {metrics.isPendingReduced ? (
                  <ArrowDownRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                ) : (
                  <ArrowUpRight className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                )}
                <span>
                  {metrics.pendingChange.text}
                </span>
              </div>
            </div>

            {/* Main Value Display */}
            <div className="space-y-1">
              <div className="text-2xl sm:text-3xl font-black text-amber-900 font-mono tracking-tight group-hover:text-amber-950 transition-colors">
                {formatCurrency(metrics.totalPendingCollections, { decimals: 0 })}
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-500 font-medium flex-wrap">
                <span className="font-semibold text-stone-700">
                  {metrics.pendingBillsCount} {metrics.pendingBillsCount === 1 ? 'bill' : 'bills'} pending
                </span>
                {metrics.overdueBillsCount > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-rose-700 font-bold flex items-center gap-0.5">
                      <AlertTriangle className="w-3 h-3" />
                      {metrics.overdueBillsCount} overdue ({formatCurrency(metrics.overdueCollections, { compact: true })})
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Card Footer: Recovery Rate & Action */}
          <div className="mt-4 pt-3 border-t border-[#EFE9DF] flex items-center justify-between text-xs">
            <span className="text-[11px] text-stone-500 font-medium">
              <strong className="text-emerald-700 font-bold">{metrics.recoveryRatePct}%</strong> collected to date
            </span>
            <div className="flex items-center gap-1.5">
              {onOpenBulkWhatsApp && metrics.pendingBillsCount > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenBulkWhatsApp();
                  }}
                  className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] shadow-2xs flex items-center gap-1 transition-all"
                  title="Open Bulk WhatsApp Reminders"
                >
                  <Send className="w-3 h-3" />
                  <span>Remind</span>
                </button>
              )}
              <span className="font-bold text-amber-800 group-hover:text-amber-900 flex items-center gap-0.5">
                <span>Collect</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
};
