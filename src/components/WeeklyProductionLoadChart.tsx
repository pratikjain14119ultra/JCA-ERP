import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  Factory,
  Scale,
  Calendar,
  TrendingUp,
  Layers,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Filter,
  ArrowUpRight,
  PackageCheck,
  Eye,
  Info,
} from 'lucide-react';
import { Bill, OrderStatus } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

interface Props {
  bills: Bill[];
  onSelectBill?: (bill: Bill) => void;
  onNavigateTab?: (tab: string) => void;
}

export type StatusFilterOption = 'all' | 'active_only' | 'in_production_only';
export type WeightUnitOption = 'kg' | 'tonnes';

/** Helper to compute total product weight in Kg for a single bill */
export const getBillTotalKg = (bill: Bill): number => {
  if (!bill.items || bill.items.length === 0) return 0;
  return bill.items.reduce((sum, item) => {
    let kg = 0;
    if (item.buyUnit === 'kg' || (!item.buyUnit && item.buyQty > 0)) {
      kg = item.buyQty || 0;
    } else if (item.sellUnit === 'kg') {
      kg = item.sellQty || 0;
    } else if (item.buyQty > 0) {
      kg = item.buyQty || 0; // standard packaging manufacture buy unit in kg
    } else if (item.sellQty > 0 && item.conversionFactor > 0) {
      kg = item.sellQty / item.conversionFactor;
    }
    return sum + (isNaN(kg) ? 0 : kg);
  }, 0);
};

export const WeeklyProductionLoadChart: React.FC<Props> = ({
  bills,
  onSelectBill,
  onNavigateTab,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>('active_only');
  const [weightUnit, setWeightUnit] = useState<WeightUnitOption>('kg');
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number | null>(0); // Default to Week 1

  // Format Helper for Weight
  const formatWeight = (kg: number) => {
    if (weightUnit === 'tonnes') {
      const tonnes = kg / 1000;
      return `${tonnes.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} T`;
    }
    return `${Math.round(kg).toLocaleString('en-IN')} Kg`;
  };

  // Helper to get start/end date for a week offset
  const getWeekDateRange = (weekOffset: number) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const start = new Date(today);
    start.setDate(today.getDate() + weekOffset * 7);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);

    return {
      startStr: `${start.getDate()} ${start.toLocaleString('default', { month: 'short' })}`,
      endStr: `${end.getDate()} ${end.toLocaleString('default', { month: 'short' })}`,
      fullStart: start,
      fullEnd: end,
    };
  };

  // Build 4-Week Production Data
  const weeklyData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Initialize 4 weeks
    const weeks = [0, 1, 2, 3].map((weekIdx) => {
      const range = getWeekDateRange(weekIdx);
      const weekLabel =
        weekIdx === 0
          ? 'Week 1 (This Week)'
          : weekIdx === 1
          ? 'Week 2 (Next Week)'
          : `Week ${weekIdx + 1}`;

      return {
        weekIdx,
        weekLabel,
        shortLabel: `Wk ${weekIdx + 1}`,
        dateRangeStr: `${range.startStr} - ${range.endStr}`,
        inProductionKg: 0,
        pendingKg: 0,
        dispatchedKg: 0,
        deliveredKg: 0,
        overduePendingKg: 0, // Pending orders past due date included in W1
        totalKg: 0,
        totalSaleValue: 0,
        billsList: [] as { bill: Bill; kg: number; weekOffset: number }[],
      };
    });

    // Process all bills
    bills.forEach((b) => {
      // Calculate bill total kg
      const billKg = getBillTotalKg(b);
      if (billKg <= 0 && (!b.items || b.items.length === 0)) return;

      // Filter based on statusFilter tab
      if (statusFilter === 'active_only' && (b.orderStatus === 'delivered' || b.orderStatus === 'completed' || b.orderStatus === 'cancelled')) {
        return;
      }
      if (statusFilter === 'in_production_only' && b.orderStatus !== 'in_production') {
        return;
      }

      // Determine date for scheduling (dueDate preferred, fallback to date)
      const targetDateStr = b.dueDate || b.date;
      if (!targetDateStr) return;

      const targetDate = new Date(targetDateStr);
      if (isNaN(targetDate.getTime())) return;
      targetDate.setHours(0, 0, 0, 0);

      // Calculate days difference from today
      const diffTime = targetDate.getTime() - today.getTime();
      const diffDays = Math.floor(diffTime / (1000 * 3600 * 24));

      let targetWeekIdx = -1;

      if (diffDays < 0) {
        // Overdue / Past Due
        // If pending or in_production, assign to Week 1 as backlog load
        if (b.orderStatus === 'pending' || b.orderStatus === 'in_production') {
          targetWeekIdx = 0; // Include backlog in current Week 1
        } else {
          // If already delivered or completed in past, skip from 4-week future forecast
          return;
        }
      } else if (diffDays >= 0 && diffDays <= 6) {
        targetWeekIdx = 0;
      } else if (diffDays >= 7 && diffDays <= 13) {
        targetWeekIdx = 1;
      } else if (diffDays >= 14 && diffDays <= 20) {
        targetWeekIdx = 2;
      } else if (diffDays >= 21 && diffDays <= 27) {
        targetWeekIdx = 3;
      } else {
        // Beyond 4 weeks, put in Week 4 or skip
        targetWeekIdx = 3;
      }

      const weekObj = weeks[targetWeekIdx];
      if (!weekObj) return;

      // Accumulate weight into respective order status bucket
      const status = b.orderStatus || 'pending';

      if (diffDays < 0 && (status === 'pending' || status === 'in_production')) {
        weekObj.overduePendingKg += billKg;
      }

      if (status === 'in_production') {
        weekObj.inProductionKg += billKg;
      } else if (status === 'pending') {
        weekObj.pendingKg += billKg;
      } else if (status === 'dispatched') {
        weekObj.dispatchedKg += billKg;
      } else if (status === 'delivered' || status === 'completed') {
        weekObj.deliveredKg += billKg;
      } else {
        weekObj.pendingKg += billKg;
      }

      weekObj.totalKg += billKg;
      weekObj.totalSaleValue += b.totalSaleAmount || 0;
      weekObj.billsList.push({ bill: b, kg: billKg, weekOffset: targetWeekIdx });
    });

    return weeks;
  }, [bills, statusFilter]);

  // Summary Metrics Across All 4 Weeks
  const summaryMetrics = useMemo(() => {
    let grandTotalKg = 0;
    let totalInProductionKg = 0;
    let totalPendingKg = 0;
    let totalDispatchedKg = 0;
    let totalOverdueBacklogKg = 0;
    let totalOrdersCount = 0;
    let peakWeekLabel = 'N/A';
    let maxWeekKg = 0;

    weeklyData.forEach((w) => {
      grandTotalKg += w.totalKg;
      totalInProductionKg += w.inProductionKg;
      totalPendingKg += w.pendingKg;
      totalDispatchedKg += w.dispatchedKg;
      totalOverdueBacklogKg += w.overduePendingKg;
      totalOrdersCount += w.billsList.length;

      if (w.totalKg > maxWeekKg) {
        maxWeekKg = w.totalKg;
        peakWeekLabel = `${w.weekLabel} (${w.dateRangeStr})`;
      }
    });

    const avgWeeklyKg = grandTotalKg / 4;

    return {
      grandTotalKg,
      totalInProductionKg,
      totalPendingKg,
      totalDispatchedKg,
      totalOverdueBacklogKg,
      totalOrdersCount,
      peakWeekLabel,
      maxWeekKg,
      avgWeeklyKg,
    };
  }, [weeklyData]);

  // Selected Week Bills
  const currentWeekObj = selectedWeekIdx !== null ? weeklyData[selectedWeekIdx] : null;

  // Custom Recharts Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900/95 text-white p-3.5 rounded-xl shadow-2xl border border-slate-700 text-xs z-50 min-w-[240px] space-y-2">
          <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
            <div>
              <p className="font-extrabold text-sm text-amber-400">{data.weekLabel}</p>
              <p className="text-[10px] text-slate-400 font-mono">{data.dateRangeStr}</p>
            </div>
            <span className="px-2 py-0.5 bg-slate-800 text-slate-300 font-bold rounded text-[10px] border border-slate-700">
              {data.billsList.length} Order(s)
            </span>
          </div>

          <div className="space-y-1 text-slate-300 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                <span>In Production:</span>
              </span>
              <strong className="text-white">{formatWeight(data.inProductionKg)}</strong>
            </div>

            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                <span>Pending Orders:</span>
              </span>
              <strong className="text-white">{formatWeight(data.pendingKg)}</strong>
            </div>

            {data.overduePendingKg > 0 && (
              <div className="flex items-center justify-between text-rose-300">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                  <span>Overdue Backlog:</span>
                </span>
                <strong className="text-rose-200">{formatWeight(data.overduePendingKg)}</strong>
              </div>
            )}

            {data.dispatchedKg > 0 && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                  <span>Dispatched:</span>
                </span>
                <strong className="text-white">{formatWeight(data.dispatchedKg)}</strong>
              </div>
            )}

            {data.deliveredKg > 0 && (
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span>Delivered / Done:</span>
                </span>
                <strong className="text-white">{formatWeight(data.deliveredKg)}</strong>
              </div>
            )}

            <div className="pt-1.5 border-t border-slate-800 flex items-center justify-between font-black text-white text-xs">
              <span>Total Scheduled Load:</span>
              <span className="text-emerald-400">{formatWeight(data.totalKg)}</span>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 italic pt-1 border-t border-slate-800">
            💡 Click week bar below to expand detailed orders list
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      {/* HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-tr from-indigo-600 via-indigo-700 to-purple-700 text-white rounded-2xl shadow-sm">
            <Factory className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                Weekly Production Load
              </h3>
              <span className="px-2.5 py-0.5 text-xs font-black bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-full flex items-center gap-1">
                <Scale className="w-3 h-3 text-indigo-700" />
                4-Week Forecast
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Visualizing manufacturing volume (Kg) scheduled over the next 4 weeks based on active order statuses
            </p>
          </div>
        </div>

        {/* CONTROLS: Status Filter & Weight Unit */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('active_only')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'active_only'
                  ? 'bg-white text-indigo-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active Mfg (Pending & Prod)
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('in_production_only')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'in_production_only'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              In Production Only
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Statuses
            </button>
          </div>

          {/* Unit Toggle */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setWeightUnit('kg')}
              className={`px-2.5 py-1 rounded-lg font-extrabold transition-all cursor-pointer ${
                weightUnit === 'kg'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Kg
            </button>
            <button
              type="button"
              onClick={() => setWeightUnit('tonnes')}
              className={`px-2.5 py-1 rounded-lg font-extrabold transition-all cursor-pointer ${
                weightUnit === 'tonnes'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tonnes (T)
            </button>
          </div>
        </div>
      </div>

      {/* SUMMARY KPI CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-50/80 p-3.5 rounded-xl border border-slate-200/80 space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            4-Week Total Load
          </span>
          <span className="text-xl font-black text-slate-900 block">
            {formatWeight(summaryMetrics.grandTotalKg)}
          </span>
          <span className="text-[10px] font-bold text-indigo-600 block">
            {summaryMetrics.totalOrdersCount} Scheduled Orders
          </span>
        </div>

        <div className="bg-indigo-50/50 p-3.5 rounded-xl border border-indigo-200/80 space-y-1">
          <span className="text-[11px] font-bold text-indigo-800 uppercase tracking-wider block">
            In Production
          </span>
          <span className="text-xl font-black text-indigo-950 block">
            {formatWeight(summaryMetrics.totalInProductionKg)}
          </span>
          <span className="text-[10px] font-medium text-indigo-700 block">
            Currently on Factory Floor
          </span>
        </div>

        <div className="bg-amber-50/50 p-3.5 rounded-xl border border-amber-200/80 space-y-1">
          <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider block">
            Pending Manufacturing
          </span>
          <span className="text-xl font-black text-amber-950 block">
            {formatWeight(summaryMetrics.totalPendingKg)}
          </span>
          <span className="text-[10px] font-medium text-amber-700 block">
            Queued Orders
          </span>
        </div>

        <div className="bg-purple-50/50 p-3.5 rounded-xl border border-purple-200/80 space-y-1">
          <span className="text-[11px] font-bold text-purple-800 uppercase tracking-wider block">
            Avg Weekly Load
          </span>
          <span className="text-xl font-black text-purple-950 block">
            {formatWeight(summaryMetrics.avgWeeklyKg)}
          </span>
          <span className="text-[10px] font-medium text-purple-700 block truncate" title={summaryMetrics.peakWeekLabel}>
            Peak: {summaryMetrics.peakWeekLabel.split(' ')[0]} ({formatWeight(summaryMetrics.maxWeekKg)})
          </span>
        </div>
      </div>

      {/* RECHARTS STACKED BAR CHART */}
      <div className="space-y-2">
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={weeklyData}
              margin={{ top: 15, right: 15, left: 0, bottom: 5 }}
              onClick={(state) => {
                if (state && state.activeTooltipIndex !== undefined && state.activeTooltipIndex !== null) {
                  setSelectedWeekIdx(state.activeTooltipIndex);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
              <XAxis
                dataKey="weekLabel"
                tick={{ fill: '#475569', fontSize: 11, fontWeight: 700 }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val) => (weightUnit === 'tonnes' ? `${(val / 1000).toFixed(1)}T` : `${val}kg`)}
                tick={{ fill: '#64748B', fontSize: 10, fontWeight: 600 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                wrapperStyle={{ fontSize: '11px', fontWeight: 'bold', paddingTop: '10px' }}
                iconType="circle"
              />

              {/* Stacked Bars for Order Statuses */}
              <Bar
                dataKey="inProductionKg"
                name="In Production (Kg)"
                stackId="load"
                fill="#6366f1"
                radius={[0, 0, 0, 0]}
                cursor="pointer"
              />
              <Bar
                dataKey="pendingKg"
                name="Pending Orders (Kg)"
                stackId="load"
                fill="#f59e0b"
                radius={[0, 0, 0, 0]}
                cursor="pointer"
              />
              <Bar
                dataKey="dispatchedKg"
                name="Dispatched (Kg)"
                stackId="load"
                fill="#a855f7"
                radius={[0, 0, 0, 0]}
                cursor="pointer"
              />
              <Bar
                dataKey="deliveredKg"
                name="Delivered / Ready (Kg)"
                stackId="load"
                fill="#10b981"
                radius={[4, 4, 0, 0]}
                cursor="pointer"
              />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-indigo-600" />
            <span>Click any week bar or week card to filter the schedule details breakdown below</span>
          </div>

          {summaryMetrics.totalOverdueBacklogKg > 0 && (
            <span className="text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
              ⚠️ Includes {formatWeight(summaryMetrics.totalOverdueBacklogKg)} overdue production backlog in Week 1
            </span>
          )}
        </div>
      </div>

      {/* 4 WEEK SELECTOR CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {weeklyData.map((w, idx) => {
          const isSelected = selectedWeekIdx === idx;
          return (
            <div
              key={w.weekIdx}
              onClick={() => setSelectedWeekIdx(idx)}
              className={`p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                isSelected
                  ? 'bg-gradient-to-b from-indigo-50/90 to-white border-indigo-400 ring-2 ring-indigo-200 shadow-sm'
                  : 'bg-white hover:bg-slate-50 border-slate-200/90 shadow-2xs'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-black ${isSelected ? 'text-indigo-900' : 'text-slate-800'}`}>
                    {w.weekLabel}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded">
                    {w.dateRangeStr}
                  </span>
                </div>

                <div className="mt-2 flex items-baseline justify-between">
                  <span className="text-lg font-black text-slate-900">
                    {formatWeight(w.totalKg)}
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {w.billsList.length} Order(s)
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100/80 flex items-center justify-between text-[10px]">
                <div className="flex items-center gap-1.5 font-bold">
                  <span className="text-indigo-600">Prod: {formatWeight(w.inProductionKg)}</span>
                  <span>•</span>
                  <span className="text-amber-700">Pend: {formatWeight(w.pendingKg)}</span>
                </div>
                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${isSelected ? 'text-indigo-600 translate-x-0.5' : 'text-slate-400'}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* WEEK DRILLDOWN DETAILS TABLE */}
      {currentWeekObj && (
        <div className="bg-slate-50/80 rounded-xl p-4 border border-slate-200/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                Scheduled Orders for {currentWeekObj.weekLabel} ({currentWeekObj.dateRangeStr})
              </h4>
              <span className="px-2 py-0.5 bg-indigo-100 text-indigo-900 text-[10px] font-black rounded-full">
                {currentWeekObj.billsList.length} Invoices
              </span>
            </div>

            <div className="text-xs text-slate-600 font-bold">
              Total Week Load: <strong className="text-indigo-900">{formatWeight(currentWeekObj.totalKg)}</strong>
              {' • '}
              Value: <strong className="text-slate-900">{formatCurrency(currentWeekObj.totalSaleValue)}</strong>
            </div>
          </div>

          {currentWeekObj.billsList.length === 0 ? (
            <div className="py-8 text-center text-slate-500 text-xs space-y-1">
              <PackageCheck className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="font-bold">No Production Orders Scheduled for {currentWeekObj.weekLabel}</p>
              <p className="text-[11px] text-slate-400">All manufacturing capacity in this week is clear.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[10px] font-black uppercase text-slate-500 border-b border-slate-200 bg-white/60">
                    <th className="py-2 px-2.5">Bill #</th>
                    <th className="py-2 px-2.5">Customer / Party</th>
                    <th className="py-2 px-2.5">Manufacturer</th>
                    <th className="py-2 px-2.5">Due / Delivery Date</th>
                    <th className="py-2 px-2.5">Order Status</th>
                    <th className="py-2 px-2.5 text-right">Product Weight (Kg)</th>
                    <th className="py-2 px-2.5 text-right">Sale Amount</th>
                    <th className="py-2 px-2.5 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 bg-white">
                  {currentWeekObj.billsList.map(({ bill, kg }) => {
                    const status = bill.orderStatus || 'pending';
                    const statusBadge =
                      status === 'in_production'
                        ? 'bg-indigo-100 text-indigo-900 border-indigo-200'
                        : status === 'dispatched'
                        ? 'bg-purple-100 text-purple-900 border-purple-200'
                        : status === 'delivered' || status === 'completed'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                        : 'bg-amber-100 text-amber-900 border-amber-200';

                    return (
                      <tr
                        key={bill.id}
                        onClick={() => onSelectBill && onSelectBill(bill)}
                        className="hover:bg-indigo-50/40 transition-colors cursor-pointer group"
                      >
                        <td className="py-2.5 px-2.5 font-bold text-slate-900">
                          #{bill.billNumber}
                        </td>
                        <td className="py-2.5 px-2.5 font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors">
                          {bill.customerName}
                        </td>
                        <td className="py-2.5 px-2.5 text-slate-600 font-medium">
                          {bill.manufacturerName || 'Default Manufacturer'}
                        </td>
                        <td className="py-2.5 px-2.5 text-slate-600 font-mono text-[11px]">
                          {formatDate(bill.dueDate || bill.date)}
                        </td>
                        <td className="py-2.5 px-2.5">
                          <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border uppercase tracking-wider ${statusBadge}`}>
                            {status.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-black text-slate-900">
                          {formatWeight(kg)}
                        </td>
                        <td className="py-2.5 px-2.5 text-right font-bold text-slate-700">
                          {formatCurrency(bill.totalSaleAmount)}
                        </td>
                        <td className="py-2.5 px-2.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (onSelectBill) onSelectBill(bill);
                            }}
                            className="p-1.5 bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-700 rounded-lg transition-colors cursor-pointer"
                            title="View Invoice & Order Details"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
