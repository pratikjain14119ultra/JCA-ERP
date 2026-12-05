import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  Calendar,
  Sparkles,
  ArrowUpRight,
  BarChart2,
  CheckCircle2,
  Percent,
  Coins,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';

interface Props {
  bills: Bill[];
  startDate?: string;
  endDate?: string;
  onDateChange?: (startDate: string, endDate: string) => void;
  onNavigateTab?: (tab: string) => void;
}

export const NetProfitTrendChart: React.FC<Props> = ({
  bills,
  startDate,
  endDate,
  onDateChange,
  onNavigateTab,
}) => {
  const [timeRangePreset, setTimeRangePreset] = useState<'7' | '14' | '30' | 'month' | 'all' | 'custom'>('30');

  // Helper: format Date to YYYY-MM-DD
  const toYYYYMMDD = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Compute effective start and end date strings
  const { effectiveStart, effectiveEnd } = useMemo(() => {
    if (startDate && endDate && timeRangePreset === 'custom') {
      return { effectiveStart: startDate, effectiveEnd: endDate };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const endStr = toYYYYMMDD(today);
    let startD = new Date(today);

    if (timeRangePreset === '7') {
      startD.setDate(today.getDate() - 6);
    } else if (timeRangePreset === '14') {
      startD.setDate(today.getDate() - 13);
    } else if (timeRangePreset === '30') {
      startD.setDate(today.getDate() - 29);
    } else if (timeRangePreset === 'month') {
      startD = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (timeRangePreset === 'all') {
      if (bills.length > 0) {
        const sorted = [...bills].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        if (sorted[0] && sorted[0].date) {
          startD = new Date(sorted[0].date);
        }
      } else {
        startD.setDate(today.getDate() - 29);
      }
    }

    return { effectiveStart: toYYYYMMDD(startD), effectiveEnd: endStr };
  }, [startDate, endDate, timeRangePreset, bills]);

  // Compute daily net profit and financial metrics
  const dailyData = useMemo(() => {
    const profitByDate: Record<
      string,
      { totalRevenue: number; totalCost: number; netProfit: number; count: number }
    > = {};

    bills.forEach((b) => {
      if (!b.date) return;
      const d = new Date(b.date);
      if (isNaN(d.getTime())) return;

      const dateStr = toYYYYMMDD(d);
      if (!profitByDate[dateStr]) {
        profitByDate[dateStr] = { totalRevenue: 0, totalCost: 0, netProfit: 0, count: 0 };
      }

      const rev = b.totalSaleAmount || 0;
      const cost = b.totalCostAmount || 0;
      const profit = b.netProfit !== undefined ? b.netProfit : rev - cost;

      profitByDate[dateStr].totalRevenue += rev;
      profitByDate[dateStr].totalCost += cost;
      profitByDate[dateStr].netProfit += profit;
      profitByDate[dateStr].count += 1;
    });

    const startObj = new Date(effectiveStart);
    const endObj = new Date(effectiveEnd);
    startObj.setHours(0, 0, 0, 0);
    endObj.setHours(0, 0, 0, 0);

    if (startObj > endObj) {
      startObj.setTime(endObj.getTime());
    }

    const days: {
      dateStr: string;
      shortLabel: string;
      fullLabel: string;
      netProfit: number;
      revenue: number;
      cost: number;
      marginPercent: number;
      billCount: number;
      cumulativeProfit: number;
    }[] = [];

    const curr = new Date(startObj);
    let count = 0;
    let runningCumulative = 0;

    while (curr <= endObj && count < 365) {
      const dateStr = toYYYYMMDD(curr);
      const shortLabel = curr.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      const fullLabel = curr.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

      const dayMatch = profitByDate[dateStr];
      const revenue = dayMatch ? dayMatch.totalRevenue : 0;
      const cost = dayMatch ? dayMatch.totalCost : 0;
      const netProfit = dayMatch ? dayMatch.netProfit : 0;
      const billCount = dayMatch ? dayMatch.count : 0;
      const marginPercent = revenue > 0 ? (netProfit / revenue) * 100 : 0;

      runningCumulative += netProfit;

      days.push({
        dateStr,
        shortLabel,
        fullLabel,
        netProfit,
        revenue,
        cost,
        marginPercent: Math.round(marginPercent * 10) / 10,
        billCount,
        cumulativeProfit: runningCumulative,
      });

      curr.setDate(curr.getDate() + 1);
      count++;
    }

    return days;
  }, [bills, effectiveStart, effectiveEnd]);

  // Aggregate Metrics over the 30-day (or chosen) range
  const totalDays = dailyData.length || 1;
  const totalProfitInRange = dailyData.reduce((acc, d) => acc + d.netProfit, 0);
  const totalRevenueInRange = dailyData.reduce((acc, d) => acc + d.revenue, 0);
  const totalBillsInRange = dailyData.reduce((acc, d) => acc + d.billCount, 0);
  const activeProfitDays = dailyData.filter((d) => d.netProfit > 0).length;
  const avgDailyProfit = Math.round(totalProfitInRange / totalDays);
  const overallMarginPercent =
    totalRevenueInRange > 0 ? Math.round((totalProfitInRange / totalRevenueInRange) * 1000) / 10 : 0;

  // Peak Profit Day
  const peakProfitDay = [...dailyData].sort((a, b) => b.netProfit - a.netProfit)[0] || {
    shortLabel: 'N/A',
    netProfit: 0,
  };

  const handlePresetClick = (preset: '7' | '14' | '30' | 'month' | 'all') => {
    setTimeRangePreset(preset);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const endStr = toYYYYMMDD(today);
    let startD = new Date(today);

    if (preset === '7') {
      startD.setDate(today.getDate() - 6);
    } else if (preset === '14') {
      startD.setDate(today.getDate() - 13);
    } else if (preset === '30') {
      startD.setDate(today.getDate() - 29);
    } else if (preset === 'month') {
      startD = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (preset === 'all') {
      if (bills.length > 0) {
        const sorted = [...bills].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        if (sorted[0] && sorted[0].date) {
          startD = new Date(sorted[0].date);
        }
      } else {
        startD.setDate(today.getDate() - 29);
      }
    }

    const startStr = toYYYYMMDD(startD);
    if (onDateChange) {
      onDateChange(startStr, endStr);
    }
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const isProfitPositive = data.netProfit >= 0;

      return (
        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 rounded-xl shadow-xl border border-[#DFD8CC] text-xs space-y-2 min-w-52 z-50">
          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-1.5">
            <span className="font-extrabold text-stone-900 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-700" />
              {data.fullLabel}
            </span>
            <span className="text-[10px] bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full border border-emerald-300 font-semibold">
              {data.billCount} {data.billCount === 1 ? 'Invoice' : 'Invoices'}
            </span>
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-stone-700">
              <span className="text-stone-500">Daily Net Profit:</span>
              <span
                className={`font-black text-sm ${
                  isProfitPositive ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatCurrency(data.netProfit)}
              </span>
            </div>

            <div className="flex justify-between items-center text-[11px] text-stone-500">
              <span>Sales Revenue:</span>
              <span className="font-semibold text-stone-800">{formatCurrency(data.revenue)}</span>
            </div>

            <div className="flex justify-between items-center text-[11px] text-slate-400">
              <span>Manufacturing Cost:</span>
              <span className="font-semibold text-slate-300">{formatCurrency(data.cost)}</span>
            </div>

            <div className="flex justify-between items-center text-[11px] text-slate-400 pt-1 border-t border-slate-800">
              <span>Profit Margin:</span>
              <span className="font-bold text-amber-300">{data.marginPercent}%</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div id="net-profit-trend-chart-card" className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-600/10 text-emerald-600 rounded-xl border border-emerald-100">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">
                Net Profit Trend (Last 30 Days)
              </h3>
              <span className="text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200/70 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-500" />
                {effectiveStart} to {effectiveEnd} ({totalDays} Days)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Visualizes daily realized net earnings and margin profitability based on all billing records
            </p>
          </div>
        </div>

        {/* Time Range Selector & Presets */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Presets */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            {[
              { id: '7', label: '7D' },
              { id: '14', label: '14D' },
              { id: '30', label: '30D' },
              { id: 'month', label: 'This Month' },
              { id: 'all', label: 'All Time' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                id={`net-profit-preset-${p.id}`}
                onClick={() => handlePresetClick(p.id as any)}
                className={`px-2.5 py-1 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${
                  timeRangePreset === p.id
                    ? 'bg-white text-emerald-700 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Date Range Inputs */}
          {onDateChange && (
            <div className="flex items-center gap-1.5 bg-slate-50 p-1 rounded-xl border border-slate-200">
              <input
                type="date"
                value={effectiveStart}
                onChange={(e) => {
                  if (e.target.value) {
                    setTimeRangePreset('custom');
                    onDateChange(e.target.value, effectiveEnd);
                  }
                }}
                className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 outline-none focus:border-emerald-500"
              />
              <span className="text-xs text-slate-400 font-extrabold">to</span>
              <input
                type="date"
                value={effectiveEnd}
                onChange={(e) => {
                  if (e.target.value) {
                    setTimeRangePreset('custom');
                    onDateChange(effectiveStart, e.target.value);
                  }
                }}
                className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 outline-none focus:border-emerald-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-gradient-to-br from-emerald-50/80 to-white rounded-xl border border-emerald-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
            Range Total Net Profit
          </span>
          <p className="text-lg font-black text-emerald-700 mt-0.5">
            {formatCurrency(totalProfitInRange)}
          </p>
          <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
            <Coins className="w-3 h-3" /> Across {totalBillsInRange} Invoices
          </span>
        </div>

        <div className="p-3.5 bg-gradient-to-br from-blue-50/80 to-white rounded-xl border border-blue-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800 block">
            Daily Average Profit
          </span>
          <p className="text-lg font-black text-blue-900 mt-0.5">
            {formatCurrency(avgDailyProfit)}
          </p>
          <span className="text-[10px] text-blue-700 font-semibold flex items-center gap-1 mt-0.5">
            <BarChart2 className="w-3 h-3" /> Over {totalDays} Calendar Days
          </span>
        </div>

        <div className="p-3.5 bg-gradient-to-br from-amber-50/80 to-white rounded-xl border border-amber-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900 block">
            Average Profit Margin
          </span>
          <p className="text-lg font-black text-amber-800 mt-0.5">
            {overallMarginPercent}%
          </p>
          <span className="text-[10px] text-amber-700 font-semibold flex items-center gap-1 mt-0.5">
            <Percent className="w-3 h-3" /> Net Margin on Sales
          </span>
        </div>

        <div className="p-3.5 bg-gradient-to-br from-teal-50/80 to-white rounded-xl border border-teal-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-teal-800 block">
            Peak Profit Day
          </span>
          <p className="text-lg font-black text-slate-900 mt-0.5">
            {formatCurrency(peakProfitDay.netProfit)}
          </p>
          <span className="text-[10px] text-teal-700 font-semibold flex items-center gap-1 mt-0.5">
            <ArrowUpRight className="w-3 h-3 text-teal-600" /> On {peakProfitDay.shortLabel}
          </span>
        </div>
      </div>

      {/* Recharts Line Chart for Net Profit */}
      <div className="h-64 w-full pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={dailyData} margin={{ top: 12, right: 16, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis
              dataKey="shortLabel"
              tickLine={false}
              axisLine={{ stroke: '#CBD5E1' }}
              tick={{ fill: '#64748B', fontSize: 10, fontWeight: 600 }}
              interval="preserveStartEnd"
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#64748B', fontSize: 10 }}
              tickFormatter={(val) => formatCurrency(val, { compact: true })}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={0} stroke="#EF4444" strokeDasharray="2 2" />
            <ReferenceLine
              y={avgDailyProfit}
              stroke="#059669"
              strokeDasharray="4 4"
              label={{
                value: `Avg: ${formatCurrency(avgDailyProfit, { compact: true })}`,
                fill: '#059669',
                fontSize: 10,
                fontWeight: 700,
                position: 'insideTopRight',
              }}
            />
            <Line
              type="monotone"
              dataKey="netProfit"
              name="Net Profit"
              stroke="#10B981"
              strokeWidth={3}
              dot={{ r: 3.5, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 1.5 }}
              activeDot={{ r: 6.5, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
