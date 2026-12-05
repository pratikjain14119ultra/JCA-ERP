import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Calendar,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Table as TableIcon,
  ChevronDown,
  ChevronUp,
  Percent,
  Download,
  IndianRupee,
  Layers,
  Award,
  CircleDot,
  HelpCircle,
  BarChart2,
} from 'lucide-react';
import { Bill, Expense } from '../types';
import { formatCurrency } from '../utils/formatters';

export interface MonthlyRevenueProfitTrendChartProps {
  bills: Bill[];
  expenses?: Expense[];
  onNavigateTab?: (tab: string) => void;
  onSelectBill?: (bill: Bill) => void;
}

interface MonthlyDataPoint {
  monthKey: string; // YYYY-MM
  monthIndex: number;
  year: number;
  label: string; // "Oct '25"
  fullMonthName: string; // "October 2025"
  revenue: number;
  materialCost: number;
  grossProfit: number;
  operationalExpenses: number;
  netProfit: number;
  marginPercent: number;
  billCount: number;
  avgOrderValue: number;
  momRevenueGrowth: number | null; // % vs previous month
  momProfitGrowth: number | null; // % vs previous month
}

export const MonthlyRevenueProfitTrendChart: React.FC<MonthlyRevenueProfitTrendChartProps> = ({
  bills,
  expenses = [],
  onNavigateTab,
  onSelectBill,
}) => {
  // Chart Display Preferences
  const [lineCurve, setLineCurve] = useState<'monotone' | 'linear'>('monotone');
  const [showTable, setShowTable] = useState<boolean>(false);
  const [profitMetric, setProfitMetric] = useState<'gross' | 'net'>('gross'); // 'gross' = bill profit, 'net' = after operating expenses
  const [visibleLines, setVisibleLines] = useState<{ revenue: boolean; profit: boolean }>({
    revenue: true,
    profit: true,
  });
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  // Compute exactly the last 6 months data chronologically
  const sixMonthsData = useMemo(() => {
    const points: MonthlyDataPoint[] = [];
    const now = new Date();

    // Generate chronological array for the last 6 calendar months (t-5 down to t-0)
    for (let i = 5; i >= 0; i--) {
      const targetDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = targetDate.getFullYear();
      const monthIdx = targetDate.getMonth();
      const monthKey = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      const shortName = targetDate.toLocaleString('en-IN', { month: 'short' });
      const fullName = targetDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
      const label = `${shortName} '${String(year).slice(2)}`;

      points.push({
        monthKey,
        monthIndex: monthIdx,
        year,
        label,
        fullMonthName: fullName,
        revenue: 0,
        materialCost: 0,
        grossProfit: 0,
        operationalExpenses: 0,
        netProfit: 0,
        marginPercent: 0,
        billCount: 0,
        avgOrderValue: 0,
        momRevenueGrowth: null,
        momProfitGrowth: null,
      });
    }

    const pointMap = new Map<string, MonthlyDataPoint>();
    points.forEach((p) => pointMap.set(p.monthKey, p));

    // Aggregate Bills
    bills.forEach((b) => {
      if (!b.date) return;
      const d = new Date(b.date);
      if (isNaN(d.getTime())) return;

      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;

      const target = pointMap.get(key);
      if (target) {
        const rev = b.totalSaleAmount || b.subtotalSale || 0;
        const cost = b.totalCostAmount || b.subtotalCost || 0;
        const profit = b.netProfit !== undefined ? b.netProfit : rev - cost;

        target.revenue += rev;
        target.materialCost += cost;
        target.grossProfit += profit;
        target.billCount += 1;
      }
    });

    // Aggregate Operational Expenses for the 6 months
    expenses.forEach((e) => {
      if (!e.date) return;
      const d = new Date(e.date);
      if (isNaN(d.getTime())) return;

      const y = d.getFullYear();
      const m = d.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;

      const target = pointMap.get(key);
      if (target) {
        target.operationalExpenses += e.amount || 0;
      }
    });

    // Calculate margins, net profits, and MoM growths
    for (let idx = 0; idx < points.length; idx++) {
      const p = points[idx];
      p.netProfit = p.grossProfit - p.operationalExpenses;
      const selectedProfit = profitMetric === 'gross' ? p.grossProfit : p.netProfit;
      p.marginPercent = p.revenue > 0 ? (selectedProfit / p.revenue) * 100 : 0;
      p.avgOrderValue = p.billCount > 0 ? p.revenue / p.billCount : 0;

      if (idx > 0) {
        const prev = points[idx - 1];
        if (prev.revenue > 0) {
          p.momRevenueGrowth = ((p.revenue - prev.revenue) / prev.revenue) * 100;
        }
        const prevProfit = profitMetric === 'gross' ? prev.grossProfit : prev.netProfit;
        if (prevProfit !== 0) {
          p.momProfitGrowth = ((selectedProfit - prevProfit) / Math.abs(prevProfit)) * 100;
        }
      }
    }

    return points;
  }, [bills, expenses, profitMetric]);

  // Aggregate 6-Month High-level Metrics
  const summaryMetrics = useMemo(() => {
    let totalRevenue = 0;
    let totalGrossProfit = 0;
    let totalNetProfit = 0;
    let totalBills = 0;
    let bestMonth = sixMonthsData[0];
    let bestProfit = -Infinity;

    sixMonthsData.forEach((m) => {
      totalRevenue += m.revenue;
      totalGrossProfit += m.grossProfit;
      totalNetProfit += m.netProfit;
      totalBills += m.billCount;

      const currentProfit = profitMetric === 'gross' ? m.grossProfit : m.netProfit;
      if (currentProfit > bestProfit) {
        bestProfit = currentProfit;
        bestMonth = m;
      }
    });

    const activeTotalProfit = profitMetric === 'gross' ? totalGrossProfit : totalNetProfit;
    const avgMargin = totalRevenue > 0 ? (activeTotalProfit / totalRevenue) * 100 : 0;
    const avgMonthlyRevenue = totalRevenue / 6;
    const avgMonthlyProfit = activeTotalProfit / 6;

    // Latest month performance vs previous month
    const latestMonth = sixMonthsData[fiveOrLastIndex(sixMonthsData)];
    const previousMonth = sixMonthsData[Math.max(0, sixMonthsData.length - 2)];

    return {
      totalRevenue,
      activeTotalProfit,
      totalGrossProfit,
      totalNetProfit,
      totalBills,
      avgMargin,
      avgMonthlyRevenue,
      avgMonthlyProfit,
      bestMonth,
      latestMonth,
      previousMonth,
    };
  }, [sixMonthsData, profitMetric]);

  function fiveOrLastIndex(arr: any[]) {
    return arr.length > 0 ? arr.length - 1 : 0;
  }

  // Chart data formatted for Recharts
  const chartData = useMemo(() => {
    return sixMonthsData.map((d) => ({
      ...d,
      profit: profitMetric === 'gross' ? d.grossProfit : d.netProfit,
    }));
  }, [sixMonthsData, profitMetric]);

  // CSV Export Function
  const handleExportCsv = () => {
    const headers = [
      'Month',
      'Revenue (INR)',
      'Material Cost (INR)',
      'Gross Profit (INR)',
      'Operating Expenses (INR)',
      'Net Profit (INR)',
      'Profit Margin (%)',
      'Invoices Count',
    ];
    const rows = sixMonthsData.map((d) => [
      `"${d.fullMonthName}"`,
      d.revenue.toFixed(2),
      d.materialCost.toFixed(2),
      d.grossProfit.toFixed(2),
      d.operationalExpenses.toFixed(2),
      d.netProfit.toFixed(2),
      d.marginPercent.toFixed(1) + '%',
      d.billCount,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `financial-trend-6months-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Custom Chart Tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data: MonthlyDataPoint & { profit: number } = payload[0].payload;
      const isPositiveProfit = data.profit >= 0;

      return (
        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 rounded-xl border border-[#DFD8CC] shadow-xl text-xs min-w-[240px] space-y-2 animate-in fade-in duration-150">
          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-2">
            <div>
              <span className="font-extrabold text-stone-900 text-sm">{data.fullMonthName}</span>
              <span className="block text-[11px] text-stone-500 font-medium">Last 6 Months Trend</span>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EFE9DF] text-stone-700 border border-[#DFD8CC]">
              {data.billCount} {data.billCount === 1 ? 'bill' : 'bills'}
            </span>
          </div>

          <div className="space-y-1.5 pt-0.5">
            {/* Revenue Row */}
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-stone-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block shrink-0" />
                Monthly Revenue:
              </span>
              <span className="font-extrabold text-stone-900 font-mono">
                {formatCurrency(data.revenue, { decimals: 0 })}
              </span>
            </div>

            {/* Profit Row */}
            <div className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-stone-600 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block shrink-0" />
                {profitMetric === 'gross' ? 'Gross Bill Profit:' : 'Net Operating Profit:'}
              </span>
              <span
                className={`font-extrabold font-mono ${
                  isPositiveProfit ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {formatCurrency(data.profit, { decimals: 0 })}
              </span>
            </div>

            {/* Cost or Operating Expenses */}
            <div className="flex items-center justify-between gap-4 text-stone-500">
              <span>Costs / Purchases:</span>
              <span className="font-mono">{formatCurrency(data.materialCost, { decimals: 0 })}</span>
            </div>
            {profitMetric === 'net' && data.operationalExpenses > 0 && (
              <div className="flex items-center justify-between gap-4 text-stone-500">
                <span>Operational Exp:</span>
                <span className="font-mono text-amber-700">
                  -{formatCurrency(data.operationalExpenses, { decimals: 0 })}
                </span>
              </div>
            )}

            {/* Margin and MoM Growth Badges */}
            <div className="pt-2 border-t border-[#DFD8CC] flex items-center justify-between text-[11px]">
              <span className="text-stone-600 font-medium">Profit Margin:</span>
              <span
                className={`font-extrabold px-1.5 py-0.5 rounded text-[10px] ${
                  data.marginPercent >= 15
                    ? 'bg-emerald-100 text-emerald-800'
                    : data.marginPercent > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {data.marginPercent.toFixed(1)}%
              </span>
            </div>

            {data.momRevenueGrowth !== null && (
              <div className="flex items-center justify-between text-[11px] text-stone-600">
                <span>Revenue MoM:</span>
                <span
                  className={`font-bold flex items-center gap-0.5 ${
                    data.momRevenueGrowth >= 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {data.momRevenueGrowth >= 0 ? '+' : ''}
                  {data.momRevenueGrowth.toFixed(1)}%
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-[#FAF8F5] border border-[#DFD8CC] rounded-2xl shadow-xs overflow-hidden transition-all duration-200">
      {/* HEADER SECTION */}
      <div className="p-4 sm:p-5 border-b border-[#DFD8CC] flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FAF7F2]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/10 via-emerald-500/10 to-amber-500/10 border border-indigo-200 flex items-center justify-center text-indigo-700 shrink-0 shadow-2xs">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-extrabold text-stone-900 tracking-tight">
                6-Month Revenue & Profit Trend
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200">
                Last 6 Months
              </span>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Recharts Visualizer
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Dual-line visualization tracking monthly turnover, profit conversion & margin momentum
            </p>
          </div>
        </div>

        {/* CONTROLS */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Profit Mode Toggle */}
          <div className="flex items-center bg-[#EFE9DF] p-1 rounded-xl border border-[#DFD8CC] text-xs">
            <button
              type="button"
              onClick={() => setProfitMetric('gross')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                profitMetric === 'gross'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="Gross profit from sales minus item purchase costs"
            >
              Gross Profit
            </button>
            <button
              type="button"
              onClick={() => setProfitMetric('net')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                profitMetric === 'net'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
              title="Net operating profit deducting petty cash and overhead expenses"
            >
              Net Operating
            </button>
          </div>

          {/* Curve Toggle */}
          <button
            type="button"
            onClick={() => setLineCurve((prev) => (prev === 'monotone' ? 'linear' : 'monotone'))}
            className="px-2.5 py-1.5 rounded-xl border border-[#DFD8CC] bg-white hover:bg-stone-50 text-xs font-bold text-stone-700 transition-colors shadow-2xs flex items-center gap-1.5"
            title="Toggle between smooth curved and straight lines"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
            <span>{lineCurve === 'monotone' ? 'Curved' : 'Linear'}</span>
          </button>

          {/* Table Toggle */}
          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-colors shadow-2xs flex items-center gap-1.5 ${
              showTable
                ? 'bg-stone-800 text-white border-stone-800'
                : 'bg-white hover:bg-stone-50 text-stone-700 border-[#DFD8CC]'
            }`}
          >
            <TableIcon className="w-3.5 h-3.5" />
            <span>{showTable ? 'Hide Table' : 'Data Table'}</span>
          </button>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="p-1.5 rounded-xl border border-[#DFD8CC] bg-white hover:bg-stone-50 text-stone-700 transition-colors shadow-2xs"
            title="Export 6-Month Trend Data to CSV"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI METRICS OVERVIEW STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 sm:p-5 bg-white border-b border-[#DFD8CC]">
        {/* Total 6-Month Revenue */}
        <div className="bg-[#FAF8F5] p-3 rounded-xl border border-[#DFD8CC]">
          <div className="flex items-center justify-between text-stone-500 text-xs mb-1">
            <span className="font-semibold">6-Month Revenue</span>
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-stone-900 font-mono">
            {formatCurrency(summaryMetrics.totalRevenue, { decimals: 0 })}
          </div>
          <div className="text-[11px] text-stone-500 mt-1 flex items-center gap-1">
            <span>Avg:</span>
            <span className="font-semibold text-stone-700">
              {formatCurrency(summaryMetrics.avgMonthlyRevenue, { compact: true })}/mo
            </span>
          </div>
        </div>

        {/* Total 6-Month Profit */}
        <div className="bg-[#FAF8F5] p-3 rounded-xl border border-[#DFD8CC]">
          <div className="flex items-center justify-between text-stone-500 text-xs mb-1">
            <span className="font-semibold">
              {profitMetric === 'gross' ? '6-Month Gross Profit' : '6-Month Net Profit'}
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
          </div>
          <div
            className={`text-lg sm:text-xl font-extrabold font-mono ${
              summaryMetrics.activeTotalProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
            }`}
          >
            {formatCurrency(summaryMetrics.activeTotalProfit, { decimals: 0 })}
          </div>
          <div className="text-[11px] text-stone-500 mt-1 flex items-center gap-1">
            <span>Avg:</span>
            <span className="font-semibold text-stone-700">
              {formatCurrency(summaryMetrics.avgMonthlyProfit, { compact: true })}/mo
            </span>
          </div>
        </div>

        {/* Avg Margin */}
        <div className="bg-[#FAF8F5] p-3 rounded-xl border border-[#DFD8CC]">
          <div className="flex items-center justify-between text-stone-500 text-xs mb-1">
            <span className="font-semibold">Avg Profit Margin</span>
            <Percent className="w-3.5 h-3.5 text-stone-400" />
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-stone-900 font-mono">
            {summaryMetrics.avgMargin.toFixed(1)}%
          </div>
          <div className="text-[11px] text-stone-500 mt-1">
            <span>Overall conversion</span>
          </div>
        </div>

        {/* Best Month */}
        <div className="bg-[#FAF8F5] p-3 rounded-xl border border-[#DFD8CC]">
          <div className="flex items-center justify-between text-stone-500 text-xs mb-1">
            <span className="font-semibold">Peak Month</span>
            <Award className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-base sm:text-lg font-extrabold text-stone-900 truncate">
            {summaryMetrics.bestMonth?.label || '-'}
          </div>
          <div className="text-[11px] text-emerald-700 font-semibold font-mono mt-0.5 truncate">
            {formatCurrency(
              profitMetric === 'gross'
                ? summaryMetrics.bestMonth?.grossProfit || 0
                : summaryMetrics.bestMonth?.netProfit || 0,
              { compact: true }
            )}{' '}
            profit
          </div>
        </div>
      </div>

      {/* LINE CHART SECTION */}
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3 text-xs">
          {/* Interactive Line Filters */}
          <div className="flex items-center gap-3">
            <span className="text-stone-500 font-medium text-[11px] uppercase tracking-wider">
              Display Lines:
            </span>
            <button
              type="button"
              onClick={() =>
                setVisibleLines((prev) => ({ ...prev, revenue: !prev.revenue }))
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold transition-all ${
                visibleLines.revenue
                  ? 'bg-indigo-50 border-indigo-300 text-indigo-800'
                  : 'bg-stone-100 border-stone-200 text-stone-400 opacity-60'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 inline-block" />
              <span>Revenue Line</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setVisibleLines((prev) => ({ ...prev, profit: !prev.profit }))
              }
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold transition-all ${
                visibleLines.profit
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-stone-100 border-stone-200 text-stone-400 opacity-60'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
              <span>Profit Line</span>
            </button>
          </div>

          <div className="text-[11px] text-stone-500 flex items-center gap-1">
            <CircleDot className="w-3 h-3 text-indigo-500" />
            <span>Hover on data points for month breakdown</span>
          </div>
        </div>

        {/* CHART CONTAINER */}
        <div className="w-full h-80 sm:h-96">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={chartData}
              margin={{ top: 20, right: 25, left: 10, bottom: 5 }}
              onMouseMove={(e: any) => {
                if (e?.activePayload?.[0]?.payload?.monthKey) {
                  setHoveredMonthKey(e.activePayload[0].payload.monthKey);
                }
              }}
              onMouseLeave={() => setHoveredMonthKey(null)}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E8E2D8" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: '#78716C', fontSize: 12, fontWeight: 500 }}
                axisLine={{ stroke: '#DFD8CC' }}
                tickLine={{ stroke: '#DFD8CC' }}
              />
              <YAxis
                tick={{ fill: '#78716C', fontSize: 11 }}
                axisLine={{ stroke: '#DFD8CC' }}
                tickLine={{ stroke: '#DFD8CC' }}
                tickFormatter={(value) => formatCurrency(value, { compact: true })}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '12px' }}
              />
              <ReferenceLine y={0} stroke="#D6D3D1" strokeDasharray="3 3" />

              {/* 6-Month Average Profit Reference */}
              {summaryMetrics.avgMonthlyProfit > 0 && visibleLines.profit && (
                <ReferenceLine
                  y={summaryMetrics.avgMonthlyProfit}
                  stroke="#10B981"
                  strokeDasharray="4 4"
                  strokeOpacity={0.6}
                  label={{
                    value: `Avg Profit: ${formatCurrency(summaryMetrics.avgMonthlyProfit, { compact: true })}`,
                    fill: '#059669',
                    fontSize: 10,
                    position: 'insideTopLeft',
                  }}
                />
              )}

              {/* REVENUE LINE */}
              {visibleLines.revenue && (
                <Line
                  type={lineCurve}
                  dataKey="revenue"
                  name="Monthly Revenue"
                  stroke="#4F46E5"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#4F46E5', stroke: '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{
                    r: 7,
                    fill: '#4F46E5',
                    stroke: '#FFFFFF',
                    strokeWidth: 2.5,
                  }}
                  isAnimationActive={true}
                  animationDuration={800}
                />
              )}

              {/* PROFIT LINE */}
              {visibleLines.profit && (
                <Line
                  type={lineCurve}
                  dataKey="profit"
                  name={profitMetric === 'gross' ? 'Gross Profit' : 'Net Operating Profit'}
                  stroke="#059669"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#059669', stroke: '#FFFFFF', strokeWidth: 2 }}
                  activeDot={{
                    r: 7,
                    fill: '#059669',
                    stroke: '#FFFFFF',
                    strokeWidth: 2.5,
                  }}
                  isAnimationActive={true}
                  animationDuration={800}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* DETAILED DATA TABLE (COLLAPSIBLE) */}
      {showTable && (
        <div className="p-4 sm:p-5 border-t border-[#DFD8CC] bg-[#FAF7F2] animate-in fade-in duration-200">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-extrabold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
              <TableIcon className="w-3.5 h-3.5 text-stone-500" />
              6-Month Financial Performance Breakdown
            </h4>
            <span className="text-[11px] text-stone-500">All figures in INR (₹)</span>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#DFD8CC] bg-white shadow-2xs">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#FAF8F5] border-b border-[#DFD8CC] text-stone-600 font-bold">
                  <th className="py-2.5 px-3">Month</th>
                  <th className="py-2.5 px-3 text-right">Bills</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                  <th className="py-2.5 px-3 text-right">Costs</th>
                  <th className="py-2.5 px-3 text-right">
                    {profitMetric === 'gross' ? 'Gross Profit' : 'Net Profit'}
                  </th>
                  <th className="py-2.5 px-3 text-right">Margin %</th>
                  <th className="py-2.5 px-3 text-right">MoM Growth</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DF]">
                {sixMonthsData.map((d) => {
                  const currentProfit = profitMetric === 'gross' ? d.grossProfit : d.netProfit;
                  const isHovered = hoveredMonthKey === d.monthKey;
                  return (
                    <tr
                      key={d.monthKey}
                      className={`transition-colors ${
                        isHovered ? 'bg-indigo-50/50' : 'hover:bg-stone-50/60'
                      }`}
                      onMouseEnter={() => setHoveredMonthKey(d.monthKey)}
                      onMouseLeave={() => setHoveredMonthKey(null)}
                    >
                      <td className="py-2.5 px-3 font-extrabold text-stone-900">
                        {d.fullMonthName}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-stone-600">
                        {d.billCount}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-indigo-700">
                        {formatCurrency(d.revenue, { decimals: 0 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-stone-500">
                        {formatCurrency(d.materialCost, { decimals: 0 })}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-extrabold ${
                          currentProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {formatCurrency(currentProfit, { decimals: 0 })}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`inline-block font-extrabold px-1.5 py-0.5 rounded text-[10px] ${
                            d.marginPercent >= 15
                              ? 'bg-emerald-100 text-emerald-800'
                              : d.marginPercent > 0
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {d.marginPercent.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {d.momRevenueGrowth !== null ? (
                          <span
                            className={`font-bold inline-flex items-center gap-0.5 ${
                              d.momRevenueGrowth >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {d.momRevenueGrowth >= 0 ? '+' : ''}
                            {d.momRevenueGrowth.toFixed(1)}%
                          </span>
                        ) : (
                          <span className="text-stone-400">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#FAF8F5] border-t-2 border-[#DFD8CC] font-extrabold text-stone-900">
                  <td className="py-2.5 px-3">Total (6 Months)</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {summaryMetrics.totalBills}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-indigo-700">
                    {formatCurrency(summaryMetrics.totalRevenue, { decimals: 0 })}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-stone-500">
                    {formatCurrency(
                      summaryMetrics.totalRevenue - summaryMetrics.totalGrossProfit,
                      { decimals: 0 }
                    )}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono ${
                      summaryMetrics.activeTotalProfit >= 0
                        ? 'text-emerald-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {formatCurrency(summaryMetrics.activeTotalProfit, { decimals: 0 })}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span className="inline-block font-extrabold px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800">
                      {summaryMetrics.avgMargin.toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right text-stone-400">-</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* FOOTER BAR */}
      <div className="px-4 py-3 bg-[#FAF7F2] border-t border-[#DFD8CC] flex items-center justify-between text-xs text-stone-600">
        <div className="flex items-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
          <span>
            Financial health metric: Profit conversion is{' '}
            <strong className="text-stone-800 font-mono">
              {summaryMetrics.avgMargin.toFixed(1)}%
            </strong>{' '}
            over the trailing 6 months.
          </span>
        </div>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('all_bills')}
            className="font-bold text-indigo-700 hover:text-indigo-800 flex items-center gap-1 hover:underline"
          >
            <span>View All Bills</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
