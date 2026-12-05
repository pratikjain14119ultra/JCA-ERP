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
  Area,
  ComposedChart,
} from 'recharts';
import {
  TrendingUp,
  Percent,
  Calendar,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';

interface Props {
  bills: Bill[];
  onNavigateTab?: (tab: string) => void;
}

export const ProfitMarginTrendChart: React.FC<Props> = ({ bills, onNavigateTab }) => {
  const [selectedPreset, setSelectedPreset] = useState<'6' | '12' | '3'>('6');

  // Compute month-by-month profit and profit margin percentage
  const monthlyData = useMemo(() => {
    const monthsCount = parseInt(selectedPreset, 10);
    const now = new Date();
    const result: Array<{
      monthKey: string;
      label: string;
      revenue: number;
      cost: number;
      netProfit: number;
      marginPct: number;
      billCount: number;
    }> = [];

    // Generate last N months in chronological order
    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

      // Find all bills for this month
      const monthBills = bills.filter((b) => {
        if (!b.date) return false;
        const bDate = new Date(b.date);
        if (isNaN(bDate.getTime())) return false;
        return bDate.getFullYear() === year && bDate.getMonth() === month;
      });

      const revenue = monthBills.reduce((acc, b) => acc + (b.totalSaleAmount || 0), 0);
      const cost = monthBills.reduce((acc, b) => acc + (b.totalCostAmount || 0), 0);
      const netProfit = monthBills.reduce((acc, b) => acc + (b.netProfit || (b.totalSaleAmount - b.totalCostAmount) || 0), 0);
      const marginPct = revenue > 0 ? parseFloat(((netProfit / revenue) * 100).toFixed(2)) : 0;

      result.push({
        monthKey,
        label,
        revenue,
        cost,
        netProfit,
        marginPct,
        billCount: monthBills.length,
      });
    }

    return result;
  }, [bills, selectedPreset]);

  // Summary Metrics across the selected period
  const stats = useMemo(() => {
    const totalRev = monthlyData.reduce((sum, d) => sum + d.revenue, 0);
    const totalProf = monthlyData.reduce((sum, d) => sum + d.netProfit, 0);
    const avgMargin = totalRev > 0 ? (totalProf / totalRev) * 100 : 0;
    
    // Determine trend (compare last month to first month of window)
    const firstMonth = monthlyData[0]?.marginPct || 0;
    const lastMonth = monthlyData[monthlyData.length - 1]?.marginPct || 0;
    const diff = lastMonth - firstMonth;

    const highestMonth = [...monthlyData].sort((a, b) => b.marginPct - a.marginPct)[0];
    const lowestMonth = [...monthlyData].sort((a, b) => a.marginPct - b.marginPct)[0];

    return {
      totalRev,
      totalProf,
      avgMargin: parseFloat(avgMargin.toFixed(1)),
      diff: parseFloat(diff.toFixed(1)),
      isUp: diff >= 0,
      highestMonth,
      lowestMonth,
    };
  }, [monthlyData]);

  // Target Profit Margin threshold (15% benchmark for flexible packaging)
  const TARGET_MARGIN = 15.0;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 rounded-xl shadow-xl border border-[#DFD8CC] text-xs space-y-1.5 min-w-[200px]">
          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-1.5 font-bold">
            <span className="text-stone-800">{data.label}</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
              {data.billCount} Invoices
            </span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-stone-500">Profit Margin:</span>
            <span className={`font-mono font-black text-sm ${data.marginPct >= TARGET_MARGIN ? 'text-emerald-700' : 'text-amber-700'}`}>
              {data.marginPct}%
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-stone-500">Net Profit:</span>
            <span className="font-mono font-bold text-emerald-700">{formatCurrency(data.netProfit)}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-stone-500">Gross Revenue:</span>
            <span className="font-mono text-stone-800">{formatCurrency(data.revenue)}</span>
          </div>

          <div className="flex items-center justify-between border-t border-[#DFD8CC] pt-1 text-[11px]">
            <span className="text-stone-500">Target Benchmark:</span>
            <span className="font-mono text-stone-800">{TARGET_MARGIN}%</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-base text-slate-900">
                Profit Margin Trends ({selectedPreset} Months)
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                Historical Analytics
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Net margin % trajectory derived from invoice sales vs manufacturer raw material procurement costs.
            </p>
          </div>
        </div>

        {/* Preset Selector */}
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setSelectedPreset('3')}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              selectedPreset === '3'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            3 Months
          </button>
          <button
            type="button"
            onClick={() => setSelectedPreset('6')}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              selectedPreset === '6'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            6 Months
          </button>
          <button
            type="button"
            onClick={() => setSelectedPreset('12')}
            className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              selectedPreset === '12'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            12 Months
          </button>
        </div>
      </div>

      {/* Metric Cards Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
          <span className="text-[11px] font-medium text-slate-500 block">Average Margin</span>
          <div className="flex items-baseline gap-1.5 mt-0.5">
            <span className="text-lg font-black text-slate-900 font-mono">{stats.avgMargin}%</span>
            <span
              className={`text-[10px] font-extrabold flex items-center ${
                stats.isUp ? 'text-emerald-700' : 'text-rose-600'
              }`}
            >
              {stats.isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
              {Math.abs(stats.diff)}%
            </span>
          </div>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
          <span className="text-[11px] font-medium text-slate-500 block">Period Net Profit</span>
          <span className="text-lg font-black text-emerald-700 font-mono mt-0.5 block">
            {formatCurrency(stats.totalProf)}
          </span>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
          <span className="text-[11px] font-medium text-slate-500 block">Highest Month</span>
          <div className="mt-0.5">
            <span className="text-sm font-black text-slate-900 font-mono">
              {stats.highestMonth?.marginPct || 0}%
            </span>
            <span className="text-[10px] text-slate-400 ml-1">({stats.highestMonth?.label || 'N/A'})</span>
          </div>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80">
          <span className="text-[11px] font-medium text-slate-500 block">Target Benchmark</span>
          <div className="mt-0.5 flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span className="text-sm font-black text-slate-800 font-mono">{TARGET_MARGIN}% R.O.I</span>
          </div>
        </div>
      </div>

      {/* Line Chart */}
      <div className="h-64 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={monthlyData} margin={{ top: 10, right: 15, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="profitMarginGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="#64748b"
              tick={{ fontSize: 11, fontWeight: 600 }}
              axisLine={{ stroke: '#e2e8f0' }}
              tickLine={false}
            />
            <YAxis
              stroke="#64748b"
              tick={{ fontSize: 11, fontWeight: 600 }}
              tickFormatter={(v) => `${v}%`}
              axisLine={false}
              tickLine={false}
              domain={[0, 'auto']}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine
              y={TARGET_MARGIN}
              stroke="#f59e0b"
              strokeDasharray="4 4"
              strokeWidth={1.5}
              label={{
                value: `Target ${TARGET_MARGIN}%`,
                fill: '#d97706',
                fontSize: 10,
                fontWeight: 700,
                position: 'right',
              }}
            />
            <Area
              type="monotone"
              dataKey="marginPct"
              fill="url(#profitMarginGrad)"
              stroke="none"
            />
            <Line
              type="monotone"
              dataKey="marginPct"
              name="Profit Margin %"
              stroke="#059669"
              strokeWidth={3}
              dot={{ r: 4, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
              activeDot={{ r: 6, stroke: '#059669', strokeWidth: 2, fill: '#ffffff' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Realized Profit Margin (%)
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-3 h-0.5 bg-amber-500 border-b border-dashed border-amber-600" /> Target 15% Benchmark
          </span>
        </div>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="text-indigo-600 hover:text-indigo-700 font-bold transition-colors cursor-pointer"
          >
            Detailed Ledger Reports →
          </button>
        )}
      </div>
    </div>
  );
};
