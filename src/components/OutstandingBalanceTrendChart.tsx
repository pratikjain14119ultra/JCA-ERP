import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  Legend,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Calendar,
  AlertTriangle,
  Flame,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  Filter,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency, getDaysOverdue } from '../utils/formatters';

interface Props {
  bills: Bill[];
  onSelectMonth?: (monthKey: string | null) => void;
  selectedMonthFilter?: string | null;
}

interface MonthlyTrendItem {
  monthKey: string; // "2026-10"
  monthLabel: string; // "Oct 2026"
  isCurrentMonth: boolean;
  totalOutstanding: number;
  totalBilled: number;
  totalCollected: number;
  overdueCount: number;
  overdue30Count: number;
  overdue30Amount: number;
  collectionRate: number; // percentage
}

export const OutstandingBalanceTrendChart: React.FC<Props> = ({
  bills,
  onSelectMonth,
  selectedMonthFilter,
}) => {
  const [rangeMode, setRangeMode] = useState<'6m' | '12m' | 'fy'>('6m');
  const [metricView, setMetricView] = useState<'outstanding' | 'billed_vs_due'>('outstanding');
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  // Current year and month
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonthNum = now.getMonth(); // 0-indexed
  const currentMonthKey = `${currentYear}-${String(currentMonthNum + 1).padStart(2, '0')}`;

  // Month names
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Aggregate bills by month
  const monthlyData = useMemo<MonthlyTrendItem[]>(() => {
    const map: Record<string, {
      totalOutstanding: number;
      totalBilled: number;
      totalCollected: number;
      overdueCount: number;
      overdue30Count: number;
      overdue30Amount: number;
    }> = {};

    // Group bills by bill.date (or fallback to dueDate)
    bills.forEach((b) => {
      const dateStr = b.date || b.dueDate;
      if (!dateStr) return;
      const [yStr, mStr] = dateStr.split('-');
      if (!yStr || !mStr) return;
      const key = `${yStr}-${mStr}`;

      if (!map[key]) {
        map[key] = {
          totalOutstanding: 0,
          totalBilled: 0,
          totalCollected: 0,
          overdueCount: 0,
          overdue30Count: 0,
          overdue30Amount: 0,
        };
      }

      const balance = b.customerBalanceDue || 0;
      map[key].totalOutstanding += balance;
      map[key].totalBilled += b.totalSaleAmount || 0;
      map[key].totalCollected += b.customerPaidAmount || 0;

      if (balance > 0) {
        map[key].overdueCount += 1;
        const days = getDaysOverdue(b.dueDate);
        if (days > 30) {
          map[key].overdue30Count += 1;
          map[key].overdue30Amount += balance;
        }
      }
    });

    // Build ordered timeline based on rangeMode
    const results: MonthlyTrendItem[] = [];

    let count = 6;
    if (rangeMode === '12m') count = 12;

    if (rangeMode === 'fy') {
      // Indian Financial Year: April (month 3) to March
      const startYear = currentMonthNum >= 3 ? currentYear : currentYear - 1;
      for (let m = 3; m < 15; m++) {
        const year = m >= 12 ? startYear + 1 : startYear;
        const actualMonth = m % 12;
        const key = `${year}-${String(actualMonth + 1).padStart(2, '0')}`;
        const data = map[key] || {
          totalOutstanding: 0,
          totalBilled: 0,
          totalCollected: 0,
          overdueCount: 0,
          overdue30Count: 0,
          overdue30Amount: 0,
        };
        const totalB = data.totalBilled || 0;
        const totalC = data.totalCollected || 0;
        const rate = totalB > 0 ? Math.min(100, Math.round((totalC / totalB) * 100)) : 100;

        results.push({
          monthKey: key,
          monthLabel: `${monthNames[actualMonth]} '${String(year).slice(-2)}`,
          isCurrentMonth: key === currentMonthKey,
          totalOutstanding: data.totalOutstanding,
          totalBilled: totalB,
          totalCollected: totalC,
          overdueCount: data.overdueCount,
          overdue30Count: data.overdue30Count,
          overdue30Amount: data.overdue30Amount,
          collectionRate: rate,
        });
      }
    } else {
      // Last N months trailing
      for (let i = count - 1; i >= 0; i--) {
        const d = new Date(currentYear, currentMonthNum - i, 1);
        const y = d.getFullYear();
        const m = d.getMonth();
        const key = `${y}-${String(m + 1).padStart(2, '0')}`;
        const data = map[key] || {
          totalOutstanding: 0,
          totalBilled: 0,
          totalCollected: 0,
          overdueCount: 0,
          overdue30Count: 0,
          overdue30Amount: 0,
        };
        const totalB = data.totalBilled || 0;
        const totalC = data.totalCollected || 0;
        const rate = totalB > 0 ? Math.min(100, Math.round((totalC / totalB) * 100)) : 100;

        results.push({
          monthKey: key,
          monthLabel: `${monthNames[m]} '${String(y).slice(-2)}`,
          isCurrentMonth: key === currentMonthKey,
          totalOutstanding: data.totalOutstanding,
          totalBilled: totalB,
          totalCollected: totalC,
          overdueCount: data.overdueCount,
          overdue30Count: data.overdue30Count,
          overdue30Amount: data.overdue30Amount,
          collectionRate: rate,
        });
      }
    }

    return results;
  }, [bills, rangeMode, currentYear, currentMonthNum, currentMonthKey]);

  // Current month vs previous month stats
  const currentMonthItem = useMemo(() => {
    return monthlyData.find((d) => d.isCurrentMonth) || monthlyData[monthlyData.length - 1];
  }, [monthlyData]);

  const previousMonthItem = useMemo(() => {
    const idx = monthlyData.findIndex((d) => d.isCurrentMonth);
    if (idx > 0) return monthlyData[idx - 1];
    if (monthlyData.length >= 2) return monthlyData[monthlyData.length - 2];
    return null;
  }, [monthlyData]);

  const momTrend = useMemo(() => {
    const current = currentMonthItem?.totalOutstanding || 0;
    const prev = previousMonthItem?.totalOutstanding || 0;
    if (prev === 0) {
      return { diff: current, percent: current > 0 ? 100 : 0, direction: current > 0 ? 'up' : 'flat' };
    }
    const diff = current - prev;
    const percent = Math.round((diff / prev) * 100);
    return {
      diff,
      percent,
      direction: diff > 0 ? 'up' : diff < 0 ? 'down' : 'flat',
    };
  }, [currentMonthItem, previousMonthItem]);

  const totalOutstandingAll = useMemo(() => {
    return bills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);
  }, [bills]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden transition-all">
      {/* Header bar with toggle */}
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-indigo-700 text-white rounded-xl shadow-xs">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-extrabold text-slate-900 text-base">
                Outstanding Balance Trends
              </h3>
              <span className="px-2.5 py-0.5 text-[10px] font-black bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200 uppercase tracking-wider">
                Current Month vs Previous Months
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Month-by-month receivables visualization with collection efficiency analysis
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-end md:self-auto">
          {/* Range Mode Switcher */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-bold border border-slate-200">
            <button
              onClick={() => setRangeMode('6m')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                rangeMode === '6m' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 6 Months
            </button>
            <button
              onClick={() => setRangeMode('12m')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                rangeMode === '12m' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              12 Months
            </button>
            <button
              onClick={() => setRangeMode('fy')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                rangeMode === 'fy' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              FY 26-27
            </button>
          </div>

          {/* Metric View Switcher */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-bold border border-slate-200">
            <button
              onClick={() => setMetricView('outstanding')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                metricView === 'outstanding'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Outstanding
            </button>
            <button
              onClick={() => setMetricView('billed_vs_due')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                metricView === 'billed_vs_due'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Billed vs Due
            </button>
          </div>

          {/* Collapse/Expand Toggle */}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title={isExpanded ? 'Collapse chart' : 'Expand chart'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-4 sm:p-5 space-y-5 animate-in fade-in duration-200">
          {/* Quick Metrics Summary Ribbon */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {/* Current Month */}
            <div className="p-3 bg-gradient-to-br from-indigo-50 to-indigo-100/60 rounded-xl border border-indigo-200/80">
              <span className="text-[10px] font-black text-indigo-600 uppercase tracking-wider block">
                Current Month ({currentMonthItem?.monthLabel || 'Current'})
              </span>
              <span className="text-base font-black text-slate-900 block mt-0.5">
                {formatCurrency(currentMonthItem?.totalOutstanding || 0)}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                {currentMonthItem?.overdueCount || 0} Open Bills ({currentMonthItem?.collectionRate || 0}% Cleared)
              </span>
            </div>

            {/* Previous Month */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Previous Month ({previousMonthItem?.monthLabel || 'Previous'})
              </span>
              <span className="text-base font-black text-slate-800 block mt-0.5">
                {formatCurrency(previousMonthItem?.totalOutstanding || 0)}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                {previousMonthItem?.overdueCount || 0} Open Bills
              </span>
            </div>

            {/* Month-over-Month Delta */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                Month-over-Month Change
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                {momTrend.direction === 'up' ? (
                  <TrendingUp className="w-4 h-4 text-rose-600" />
                ) : momTrend.direction === 'down' ? (
                  <TrendingDown className="w-4 h-4 text-emerald-600" />
                ) : (
                  <span className="text-slate-400 font-bold">—</span>
                )}
                <span
                  className={`text-base font-black ${
                    momTrend.direction === 'up'
                      ? 'text-rose-600'
                      : momTrend.direction === 'down'
                      ? 'text-emerald-600'
                      : 'text-slate-700'
                  }`}
                >
                  {momTrend.percent > 0 ? `+${momTrend.percent}%` : `${momTrend.percent}%`}
                </span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                {momTrend.direction === 'up'
                  ? `${formatCurrency(Math.abs(momTrend.diff))} higher receivables`
                  : momTrend.direction === 'down'
                  ? `${formatCurrency(Math.abs(momTrend.diff))} lower outstanding`
                  : 'Stable balance'}
              </span>
            </div>

            {/* Total Critical Overdue (>30d) */}
            <div className="p-3 bg-gradient-to-br from-rose-50 to-rose-100/60 rounded-xl border border-rose-200">
              <span className="text-[10px] font-black text-rose-700 uppercase tracking-wider flex items-center gap-1">
                <Flame className="w-3 h-3 text-rose-600" />
                Critical Overdue (&gt;30d)
              </span>
              <span className="text-base font-black text-rose-700 block mt-0.5">
                {formatCurrency(
                  monthlyData.reduce((acc, m) => acc + (m.overdue30Amount || 0), 0)
                )}
              </span>
              <span className="text-[11px] text-rose-600 font-medium">
                {monthlyData.reduce((acc, m) => acc + (m.overdue30Count || 0), 0)} High Priority Invoices
              </span>
            </div>
          </div>

          {/* Active Filter Pill if selected */}
          {selectedMonthFilter && (
            <div className="p-2.5 bg-indigo-50 rounded-xl border border-indigo-200 flex items-center justify-between text-xs text-indigo-900">
              <div className="flex items-center gap-2">
                <Filter className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  Filtering bills for month: <strong>{selectedMonthFilter}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSelectMonth?.(null)}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
              >
                Clear Month Filter
              </button>
            </div>
          )}

          {/* Recharts Bar Chart Container */}
          <div className="h-64 sm:h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 15, right: 10, left: 10, bottom: 20 }}
                onClick={(e: any) => {
                  if (e && e.activePayload && e.activePayload[0]) {
                    const item = e.activePayload[0].payload as MonthlyTrendItem;
                    if (onSelectMonth) {
                      onSelectMonth(selectedMonthFilter === item.monthKey ? null : item.monthKey);
                    }
                  }
                }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="monthLabel"
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: '#64748b', fontWeight: 600 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  tickFormatter={(val) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload as MonthlyTrendItem;
                      return (
                        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 rounded-xl shadow-xl border border-[#DFD8CC] text-xs space-y-1.5 min-w-[200px]">
                          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-1.5">
                            <span className="font-extrabold text-sm text-stone-900 flex items-center gap-1.5">
                              {data.monthLabel}
                              {data.isCurrentMonth && (
                                <span className="px-1.5 py-0.2 bg-amber-100 text-amber-900 border border-amber-300 rounded text-[9px] font-black uppercase">
                                  Current
                                </span>
                              )}
                            </span>
                            <span className="text-emerald-700 font-black">{data.collectionRate}% Recovered</span>
                          </div>

                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between items-center">
                              <span className="text-stone-500">Total Outstanding Due:</span>
                              <span className="font-black text-rose-700">{formatCurrency(data.totalOutstanding)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-stone-500">Total Billed Sale:</span>
                              <span className="font-semibold text-stone-800">{formatCurrency(data.totalBilled)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-stone-500">Customer Paid:</span>
                              <span className="font-semibold text-emerald-700">{formatCurrency(data.totalCollected)}</span>
                            </div>
                            <div className="flex justify-between items-center pt-1 border-t border-[#DFD8CC] text-[11px]">
                              <span className="text-stone-500">Open Unpaid Bills:</span>
                              <span className="font-bold text-amber-800">{data.overdueCount} Invoices</span>
                            </div>
                            {data.overdue30Count > 0 && (
                              <div className="flex justify-between items-center text-[11px] text-rose-700 font-bold">
                                <span>&gt;30 Days Overdue:</span>
                                <span>{data.overdue30Count} Inv ({formatCurrency(data.overdue30Amount)})</span>
                              </div>
                            )}
                          </div>

                          <div className="text-[10px] text-slate-400 italic pt-1 border-t border-slate-800/80 text-center">
                            Click bar to filter list for this month
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                {metricView === 'outstanding' ? (
                  <Bar
                    dataKey="totalOutstanding"
                    name="Outstanding Balance"
                    radius={[6, 6, 0, 0]}
                    cursor="pointer"
                  >
                    {monthlyData.map((entry, index) => {
                      const isSelected = selectedMonthFilter === entry.monthKey;
                      let fillColor = '#6366f1'; // Indigo for regular
                      if (entry.isCurrentMonth) {
                        fillColor = '#f59e0b'; // Amber for Current Month
                      } else if (index < monthlyData.length - 1 && entry.totalOutstanding > 50000) {
                        fillColor = '#3b82f6'; // Blue
                      }
                      if (isSelected) {
                        fillColor = '#ec4899'; // Pink if clicked/selected
                      }
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={fillColor}
                          stroke={isSelected ? '#be185d' : 'transparent'}
                          strokeWidth={2}
                        />
                      );
                    })}
                  </Bar>
                ) : (
                  <>
                    <Bar
                      dataKey="totalBilled"
                      name="Total Billed"
                      fill="#94a3b8"
                      radius={[4, 4, 0, 0]}
                      cursor="pointer"
                    />
                    <Bar
                      dataKey="totalOutstanding"
                      name="Balance Due"
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                      cursor="pointer"
                    />
                  </>
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Chart Legend / Color Guide */}
          <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block"></span>
                <span className="font-bold text-slate-700">Current Month ({currentMonthItem?.monthLabel})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-indigo-500 inline-block"></span>
                <span>Previous Months Outstanding</span>
              </div>
              {selectedMonthFilter && (
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-pink-500 inline-block"></span>
                  <span className="font-bold text-pink-700">Filtered Month ({selectedMonthFilter})</span>
                </div>
              )}
            </div>

            <div className="text-[11px] text-slate-400">
              💡 Tip: Click any bar to instantly filter customer follow-up bills for that billing month.
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
