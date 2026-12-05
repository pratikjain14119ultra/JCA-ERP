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
  Legend,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  Sparkles,
  Coins,
  ArrowUpRight,
  Filter,
  DollarSign,
  Award,
  CheckCircle2,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';

interface Props {
  bills: Bill[];
  onNavigateTab?: (tab: string) => void;
  onSelectBill?: (bill: Bill) => void;
}

type PeriodFilter = 'all' | '12m' | '6m' | 'this_fy';

export const MonthlyProfitTrendLineChart: React.FC<Props> = ({
  bills,
  onNavigateTab,
  onSelectBill,
}) => {
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  // Group bills by month (YYYY-MM) and calculate net profit and revenue
  const monthlyData = useMemo(() => {
    const monthMap: Record<
      string,
      {
        monthKey: string; // YYYY-MM
        year: number;
        monthIndex: number; // 0-11
        monthLabel: string; // e.g. "Apr 2026"
        shortLabel: string; // e.g. "Apr '26"
        netProfit: number;
        revenue: number;
        cost: number;
        marginPercent: number;
        billCount: number;
        billsList: Bill[];
      }
    > = {};

    bills.forEach((b) => {
      if (!b.date) return;
      const d = new Date(b.date);
      if (isNaN(d.getTime())) return;

      const year = d.getFullYear();
      const monthIndex = d.getMonth();
      const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;

      const monthName = d.toLocaleString('en-IN', { month: 'short' });
      const monthLabel = `${monthName} ${year}`;
      const shortLabel = `${monthName} '${String(year).slice(2)}`;

      if (!monthMap[monthKey]) {
        monthMap[monthKey] = {
          monthKey,
          year,
          monthIndex,
          monthLabel,
          shortLabel,
          netProfit: 0,
          revenue: 0,
          cost: 0,
          marginPercent: 0,
          billCount: 0,
          billsList: [],
        };
      }

      const rev = b.totalSaleAmount || b.subtotalSale || 0;
      const cost = b.totalCostAmount || b.subtotalCost || 0;
      const profit = b.netProfit !== undefined ? b.netProfit : rev - cost;

      monthMap[monthKey].netProfit += profit;
      monthMap[monthKey].revenue += rev;
      monthMap[monthKey].cost += cost;
      monthMap[monthKey].billCount += 1;
      monthMap[monthKey].billsList.push(b);
    });

    // If no bills exist, provide fallback months
    if (Object.keys(monthMap).length === 0) {
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const y = d.getFullYear();
        const mIdx = d.getMonth();
        const k = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
        const mName = d.toLocaleString('en-IN', { month: 'short' });
        monthMap[k] = {
          monthKey: k,
          year: y,
          monthIndex: mIdx,
          monthLabel: `${mName} ${y}`,
          shortLabel: `${mName} '${String(y).slice(2)}`,
          netProfit: 0,
          revenue: 0,
          cost: 0,
          marginPercent: 0,
          billCount: 0,
          billsList: [],
        };
      }
    }

    // Sort chronologically
    let sortedList = Object.values(monthMap).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );

    // Calculate margins and cumulative
    let runningCumulative = 0;
    const finalData = sortedList.map((m) => {
      const margin = m.revenue > 0 ? (m.netProfit / m.revenue) * 100 : 0;
      runningCumulative += m.netProfit;
      return {
        ...m,
        marginPercent: Math.round(margin * 10) / 10,
        cumulativeProfit: runningCumulative,
      };
    });

    // Filter by period
    if (periodFilter === '6m') {
      return finalData.slice(-6);
    }
    if (periodFilter === '12m') {
      return finalData.slice(-12);
    }
    if (periodFilter === 'this_fy') {
      const now = new Date();
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth(); // 0 = Jan
      const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
      const fyStartKey = `${fyStartYear}-04`;
      const fyEndKey = `${fyStartYear + 1}-03`;
      return finalData.filter(
        (m) => m.monthKey >= fyStartKey && m.monthKey <= fyEndKey
      );
    }

    return finalData;
  }, [bills, periodFilter]);

  // Aggregate metrics
  const summary = useMemo(() => {
    if (monthlyData.length === 0) {
      return {
        totalProfit: 0,
        avgMonthlyProfit: 0,
        bestMonth: null as any,
        currentMonthProfit: 0,
        prevMonthProfit: 0,
        growthPct: 0,
        isGrowthUp: true,
      };
    }

    const totalProfit = monthlyData.reduce((sum, m) => sum + m.netProfit, 0);
    const avgMonthlyProfit = Math.round(totalProfit / monthlyData.length);

    let bestMonth = monthlyData[0];
    monthlyData.forEach((m) => {
      if (m.netProfit > bestMonth.netProfit) {
        bestMonth = m;
      }
    });

    const currentMonth = monthlyData[monthlyData.length - 1];
    const prevMonth =
      monthlyData.length > 1 ? monthlyData[monthlyData.length - 2] : null;

    const currentMonthProfit = currentMonth ? currentMonth.netProfit : 0;
    const prevMonthProfit = prevMonth ? prevMonth.netProfit : 0;

    let growthPct = 0;
    let isGrowthUp = true;
    if (prevMonthProfit > 0) {
      growthPct =
        Math.round(((currentMonthProfit - prevMonthProfit) / prevMonthProfit) * 1000) / 10;
      isGrowthUp = growthPct >= 0;
    } else if (currentMonthProfit > 0) {
      growthPct = 100;
      isGrowthUp = true;
    }

    return {
      totalProfit,
      avgMonthlyProfit,
      bestMonth,
      currentMonthProfit,
      prevMonthProfit,
      growthPct,
      isGrowthUp,
    };
  }, [monthlyData]);

  // Custom Chart Tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 rounded-xl shadow-xl border border-[#DFD8CC] text-xs min-w-[200px] space-y-2">
          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-1.5">
            <span className="font-extrabold text-sm text-emerald-800">
              {data.monthLabel}
            </span>
            <span className="text-[10px] bg-stone-200/80 text-stone-800 px-2 py-0.5 rounded-full font-bold border border-stone-300">
              {data.billCount} Bill(s)
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-stone-500">Net Profit:</span>
              <strong className="text-emerald-800 font-mono font-bold text-sm">
                {formatCurrency(data.netProfit)}
              </strong>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-stone-500">Total Billed Sale:</span>
              <span className="font-mono text-stone-800">
                {formatCurrency(data.revenue)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-stone-500">Mfg / Material Cost:</span>
              <span className="font-mono text-stone-800">
                {formatCurrency(data.cost)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800">
              <span className="text-slate-400">Profit Margin:</span>
              <span
                className={`font-bold font-mono ${
                  data.marginPercent >= 20
                    ? 'text-emerald-400'
                    : data.marginPercent >= 12
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {data.marginPercent}%
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-tr from-emerald-600 to-teal-600 text-white rounded-xl shadow-xs shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-slate-900 text-base">
                Monthly Profit Trend Line Chart
              </h3>
              <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                Net Profit Analysis
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Displays monthly aggregated <strong className="text-slate-700">netProfit</strong> from billing registers
            </p>
          </div>
        </div>

        {/* Period Filter Buttons */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => setPeriodFilter('all')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              periodFilter === 'all'
                ? 'bg-white text-emerald-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Time
          </button>
          <button
            type="button"
            onClick={() => setPeriodFilter('this_fy')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              periodFilter === 'this_fy'
                ? 'bg-white text-emerald-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            This FY
          </button>
          <button
            type="button"
            onClick={() => setPeriodFilter('12m')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              periodFilter === '12m'
                ? 'bg-white text-emerald-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Last 12M
          </button>
          <button
            type="button"
            onClick={() => setPeriodFilter('6m')}
            className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
              periodFilter === '6m'
                ? 'bg-white text-emerald-900 shadow-2xs font-extrabold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Last 6M
          </button>
        </div>
      </div>

      {/* KPI Highlights Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Total Net Profit */}
        <div className="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl space-y-0.5">
          <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
            Total Net Profit ({monthlyData.length} Months)
          </span>
          <div className="text-lg font-black text-emerald-950 font-mono">
            {formatCurrency(summary.totalProfit)}
          </div>
          <span className="text-[10px] text-emerald-700 font-medium">
            Cumulative across selected period
          </span>
        </div>

        {/* Monthly Average Profit */}
        <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-0.5">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
            Average Monthly Profit
          </span>
          <div className="text-lg font-black text-slate-900 font-mono">
            {formatCurrency(summary.avgMonthlyProfit)}
          </div>
          <span className="text-[10px] text-slate-500 font-medium">
            Benchmark per active month
          </span>
        </div>

        {/* Best Performing Month */}
        <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl space-y-0.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider block">
              Highest Profit Month
            </span>
            <Award className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-base font-black text-indigo-950 truncate">
            {summary.bestMonth?.monthLabel || 'N/A'}
          </div>
          <span className="text-[11px] font-bold text-indigo-700 font-mono">
            {formatCurrency(summary.bestMonth?.netProfit || 0)}
          </span>
        </div>

        {/* Current Month Net Profit & Growth */}
        <div className="p-3 bg-amber-50/70 border border-amber-100 rounded-xl space-y-0.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-amber-800 uppercase tracking-wider block">
              Latest Month Trend
            </span>
            <span
              className={`inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.2 rounded ${
                summary.isGrowthUp
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-rose-100 text-rose-800'
              }`}
            >
              {summary.isGrowthUp ? '+' : ''}
              {summary.growthPct}% MoM
            </span>
          </div>
          <div className="text-lg font-black text-amber-950 font-mono">
            {formatCurrency(summary.currentMonthProfit)}
          </div>
          <span className="text-[10px] text-amber-700 font-medium">
            vs {formatCurrency(summary.prevMonthProfit)} prev month
          </span>
        </div>
      </div>

      {/* Recharts Monthly Profit Line Chart */}
      <div className="h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={monthlyData}
            margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
            onMouseMove={(state: any) => {
              if (state && state.activePayload && state.activePayload.length) {
                setHoveredMonth(state.activePayload[0].payload.monthKey);
              }
            }}
            onMouseLeave={() => setHoveredMonth(null)}
          >
            <defs>
              <linearGradient id="profitLineGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="50%" stopColor="#059669" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />

            <XAxis
              dataKey="shortLabel"
              tickLine={false}
              stroke="#64748B"
              fontSize={11}
              fontWeight={600}
              dy={5}
            />

            <YAxis
              tickLine={false}
              stroke="#64748B"
              fontSize={11}
              fontWeight={500}
              tickFormatter={(v) => `₹${v >= 1000 ? `${Math.round(v / 1000)}k` : v}`}
              width={55}
            />

            <Tooltip content={<CustomTooltip />} />

            {/* Average Profit Reference Line */}
            {summary.avgMonthlyProfit > 0 && (
              <ReferenceLine
                y={summary.avgMonthlyProfit}
                stroke="#6366F1"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Avg: ₹${Math.round(summary.avgMonthlyProfit / 1000)}k`,
                  position: 'right',
                  fill: '#4F46E5',
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />
            )}

            {/* Primary Net Profit Line */}
            <Line
              type="monotone"
              dataKey="netProfit"
              name="Net Profit (₹)"
              stroke="url(#profitLineGrad)"
              strokeWidth={3.5}
              dot={{ r: 4, fill: '#10B981', stroke: '#FFFFFF', strokeWidth: 2 }}
              activeDot={{
                r: 7,
                fill: '#047857',
                stroke: '#A7F3D0',
                strokeWidth: 3,
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Chart Footer Breakdown Bar */}
      <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 font-bold text-slate-700">
            <span className="w-3 h-1 bg-emerald-500 rounded-full inline-block"></span>
            Monthly Net Profit
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-slate-500">
            <span className="w-3 h-0.5 bg-indigo-500 border border-dashed border-indigo-500 inline-block"></span>
            Average Profit Baseline
          </span>
        </div>

        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('bills')}
            className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>View All Billed Invoices & Profit Registers &rarr;</span>
          </button>
        )}
      </div>
    </div>
  );
};
