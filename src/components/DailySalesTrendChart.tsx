import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  Calendar,
  IndianRupee,
  Activity,
  Sparkles,
  ArrowUpRight,
  BarChart2,
  CheckCircle2,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';

interface Props {
  bills: Bill[];
  startDate?: string;
  endDate?: string;
  onDateChange?: (startDate: string, endDate: string) => void;
}

export const DailySalesTrendChart: React.FC<Props> = ({
  bills,
  startDate,
  endDate,
  onDateChange,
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
    if (startDate && endDate) {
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

  // Compute daily sales data between effectiveStart and effectiveEnd
  const dailyData = useMemo(() => {
    // Map bills to YYYY-MM-DD
    const salesByDate: Record<string, { totalSales: number; count: number }> = {};

    bills.forEach((b) => {
      if (!b.date) return;
      const d = new Date(b.date);
      if (isNaN(d.getTime())) return;

      const dateStr = toYYYYMMDD(d);
      if (!salesByDate[dateStr]) {
        salesByDate[dateStr] = { totalSales: 0, count: 0 };
      }
      salesByDate[dateStr].totalSales += b.totalSaleAmount || 0;
      salesByDate[dateStr].count += 1;
    });

    const startObj = new Date(effectiveStart);
    const endObj = new Date(effectiveEnd);
    startObj.setHours(0, 0, 0, 0);
    endObj.setHours(0, 0, 0, 0);

    // Ensure startObj <= endObj
    if (startObj > endObj) {
      startObj.setTime(endObj.getTime());
    }

    const days: {
      dateStr: string;
      shortLabel: string;
      fullLabel: string;
      sales: number;
      billCount: number;
      avgBillSize: number;
    }[] = [];

    const curr = new Date(startObj);
    // Limit loop to max 365 days to prevent performance issues
    let count = 0;
    while (curr <= endObj && count < 365) {
      const dateStr = toYYYYMMDD(curr);
      const shortLabel = curr.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      const fullLabel = curr.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

      const dayMatch = salesByDate[dateStr];
      const sales = dayMatch ? dayMatch.totalSales : 0;
      const billCount = dayMatch ? dayMatch.count : 0;

      days.push({
        dateStr,
        shortLabel,
        fullLabel,
        sales,
        billCount,
        avgBillSize: billCount > 0 ? Math.round(sales / billCount) : 0,
      });

      curr.setDate(curr.getDate() + 1);
      count++;
    }

    return days;
  }, [bills, effectiveStart, effectiveEnd]);

  // Aggregate Metrics
  const totalDays = dailyData.length || 1;
  const totalSalesInRange = dailyData.reduce((acc, d) => acc + d.sales, 0);
  const totalBillsInRange = dailyData.reduce((acc, d) => acc + d.billCount, 0);
  const activeSalesDays = dailyData.filter((d) => d.sales > 0).length;
  const dailyAverageSales = Math.round(totalSalesInRange / totalDays);

  // Peak sales day
  const peakDay = [...dailyData].sort((a, b) => b.sales - a.sales)[0] || {
    shortLabel: 'N/A',
    sales: 0,
  };

  // Preset handler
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

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 rounded-xl shadow-xl border border-[#DFD8CC] text-xs space-y-2 min-w-48 z-50">
          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-1.5">
            <span className="font-extrabold text-amber-800 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-amber-700" />
              {data.fullLabel}
            </span>
            <span className="text-[10px] bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300 font-semibold">
              {data.billCount} {data.billCount === 1 ? 'Bill' : 'Bills'}
            </span>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between items-center text-stone-700">
              <span className="text-stone-500">Total Daily Sales:</span>
              <span className="font-extrabold text-emerald-700 text-sm">{formatCurrency(data.sales)}</span>
            </div>
            {data.billCount > 0 && (
              <div className="flex justify-between items-center text-[11px] text-stone-500">
                <span>Avg Bill Size:</span>
                <span className="font-semibold text-stone-800">{formatCurrency(data.avgBillSize)}</span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-600/10 text-indigo-600 rounded-xl border border-indigo-100">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-slate-900 text-base tracking-tight">
                Daily Sales Trends
              </h3>
              <span className="text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200/70 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-indigo-500" />
                {effectiveStart} to {effectiveEnd} ({totalDays} {totalDays === 1 ? 'Day' : 'Days'})
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Track daily billing revenue performance and identify high-volume sales days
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
                onClick={() => handlePresetClick(p.id as any)}
                className={`px-2.5 py-1 text-xs font-extrabold rounded-lg transition-all cursor-pointer ${
                  timeRangePreset === p.id
                    ? 'bg-white text-indigo-700 shadow-2xs'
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
                className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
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
                className="px-2 py-1 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 bg-gradient-to-br from-indigo-50/80 to-white rounded-xl border border-indigo-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 block">
            Range Total Revenue
          </span>
          <p className="text-lg font-black text-slate-900 mt-0.5">
            {formatCurrency(totalSalesInRange)}
          </p>
          <span className="text-[10px] text-indigo-600 font-semibold flex items-center gap-1 mt-0.5">
            <TrendingUp className="w-3 h-3" /> Across {totalBillsInRange} Invoices
          </span>
        </div>

        <div className="p-3.5 bg-gradient-to-br from-emerald-50/80 to-white rounded-xl border border-emerald-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
            Daily Average Revenue
          </span>
          <p className="text-lg font-black text-slate-900 mt-0.5">
            {formatCurrency(dailyAverageSales)}
          </p>
          <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
            <BarChart2 className="w-3 h-3" /> Over {totalDays} Calendar Days
          </span>
        </div>

        <div className="p-3.5 bg-gradient-to-br from-amber-50/80 to-white rounded-xl border border-amber-100">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-900 block">
            Peak Single Day
          </span>
          <p className="text-lg font-black text-slate-900 mt-0.5">
            {formatCurrency(peakDay.sales)}
          </p>
          <span className="text-[10px] text-amber-800 font-semibold flex items-center gap-1 mt-0.5">
            <ArrowUpRight className="w-3 h-3 text-amber-600" /> On {peakDay.shortLabel}
          </span>
        </div>

        <div className="p-3.5 bg-gradient-to-br from-slate-50 to-white rounded-xl border border-slate-200">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 block">
            Active Billing Days
          </span>
          <p className="text-lg font-black text-slate-900 mt-0.5">
            {activeSalesDays} <span className="text-xs text-slate-500 font-medium">/ {totalDays} Days</span>
          </p>
          <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1 mt-0.5">
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            {Math.round((activeSalesDays / totalDays) * 100)}% Activity Rate
          </span>
        </div>
      </div>

      {/* Recharts Area / Line Chart */}
      <div className="h-64 w-full pt-1">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={dailyData} margin={{ top: 12, right: 12, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="salesTrendGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.0} />
              </linearGradient>
            </defs>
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
            <ReferenceLine
              y={dailyAverageSales}
              stroke="#F59E0B"
              strokeDasharray="4 4"
              label={{
                value: `Avg: ${formatCurrency(dailyAverageSales, { compact: true })}`,
                fill: '#D97706',
                fontSize: 10,
                fontWeight: 700,
                position: 'insideTopRight',
              }}
            />
            <Area
              type="monotone"
              dataKey="sales"
              stroke="#4F46E5"
              strokeWidth={3}
              fillOpacity={1}
              fill="url(#salesTrendGradient)"
              activeDot={{ r: 6, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
