import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  Cell,
  Line,
  ComposedChart,
  ReferenceLine,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Calendar,
  IndianRupee,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Filter,
  CheckCircle2,
  ReceiptIndianRupee,
  Download,
  AlertCircle,
  Plus,
  Eye,
  ChevronRight,
  Wallet,
  Building2,
  RefreshCw,
} from 'lucide-react';
import { Bill, Expense } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

interface Props {
  bills: Bill[];
  expenses?: Expense[];
  onNavigateTab?: (tab: string) => void;
  onSelectBill?: (bill: Bill) => void;
  onNewBill?: () => void;
}

export type TimeWindowWeeks = 4 | 8 | 12;
export type ExpenseScope = 'combined' | 'direct_costs' | 'operating_overheads';
export type ChartVisualization = 'grouped_bars' | 'composed_line';

interface WeekBucket {
  weekIndex: number; // 0 is most recent / current week
  weekLabel: string;
  shortLabel: string;
  startDate: Date;
  endDate: Date;
  dateRangeStr: string;
  sales: number;
  directCosts: number;
  operatingExpenses: number;
  pettyCashExpenses: number;
  totalExpenses: number;
  netCashFlow: number;
  marginPercent: number;
  billsCount: number;
  expensesCount: number;
  bills: Bill[];
}

export const WeeklySalesVsExpensesChart: React.FC<Props> = ({
  bills,
  expenses: externalExpenses,
  onNavigateTab,
  onSelectBill,
  onNewBill,
}) => {
  const [weeksCount, setWeeksCount] = useState<TimeWindowWeeks>(4);
  const [expenseScope, setExpenseScope] = useState<ExpenseScope>('combined');
  const [chartType, setChartType] = useState<ChartVisualization>('grouped_bars');
  const [selectedWeekDetail, setSelectedWeekDetail] = useState<WeekBucket | null>(null);

  // Retrieve operating expenses (from props or local storage fallback)
  const allExpenses: Expense[] = useMemo(() => {
    if (externalExpenses && externalExpenses.length > 0) {
      return externalExpenses;
    }
    try {
      const saved = localStorage.getItem('jainam_expenses_data');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Could not read jainam_expenses_data', e);
    }
    return [];
  }, [externalExpenses]);

  // Retrieve petty cash entries (from local storage fallback)
  const pettyCashEntries = useMemo(() => {
    try {
      const saved = localStorage.getItem('jpack_petty_cash_entries_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((e: any) => e.type === 'expense' && Number(e.amount) > 0);
        }
      }
    } catch (e) {
      console.warn('Could not read jpack_petty_cash_entries_v2', e);
    }
    return [];
  }, []);

  // Compute Weekly Buckets
  const weeklyData = useMemo(() => {
    const buckets: WeekBucket[] = [];
    const now = new Date();
    // Normalize to end of today
    const currentEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    for (let i = weeksCount - 1; i >= 0; i--) {
      // 7-day windows:
      // i = 0 is current week (last 7 days up to today)
      // i = 1 is previous week (8 to 14 days ago), etc.
      const end = new Date(currentEnd.getTime() - i * 7 * 24 * 60 * 60 * 1000);
      const start = new Date(end.getTime() - 6 * 24 * 60 * 60 * 1000);
      start.setHours(0, 0, 0, 0);

      const startMonth = start.toLocaleString('en-US', { month: 'short' });
      const endMonth = end.toLocaleString('en-US', { month: 'short' });
      const dateRangeStr =
        startMonth === endMonth
          ? `${start.getDate()} - ${end.getDate()} ${startMonth}`
          : `${start.getDate()} ${startMonth} - ${end.getDate()} ${endMonth}`;

      const weekNumber = weeksCount - i;
      const weekLabel = `W${weekNumber} (${dateRangeStr})`;
      const shortLabel = `W${weekNumber}`;

      // Filter bills that fall in this date range
      const matchingBills = (bills || []).filter((b) => {
        if (!b.date) return false;
        const bDate = new Date(b.date);
        return !isNaN(bDate.getTime()) && bDate >= start && bDate <= end;
      });

      // Filter operating expenses that fall in this date range
      const matchingExpenses = allExpenses.filter((exp) => {
        if (!exp.date) return false;
        const expDate = new Date(exp.date);
        return !isNaN(expDate.getTime()) && expDate >= start && expDate <= end;
      });

      // Filter petty cash entries
      const matchingPettyCash = pettyCashEntries.filter((p: any) => {
        if (!p.date) return false;
        const pDate = new Date(p.date);
        return !isNaN(pDate.getTime()) && pDate >= start && pDate <= end;
      });

      const sales = matchingBills.reduce(
        (sum, b) => sum + (Number(b.totalSaleAmount) || Number(b.subtotalSale) || 0),
        0
      );

      const directCosts = matchingBills.reduce(
        (sum, b) => sum + (Number(b.totalCostAmount) || Number(b.subtotalCost) || 0),
        0
      );

      const operatingExpenses = matchingExpenses.reduce(
        (sum, exp) => sum + (Number(exp.amount) || 0),
        0
      );

      const pettyCashExpenses = matchingPettyCash.reduce(
        (sum: number, p: any) => sum + (Number(p.amount) || 0),
        0
      );

      let effectiveExpenses = 0;
      if (expenseScope === 'combined') {
        effectiveExpenses = directCosts + operatingExpenses + pettyCashExpenses;
      } else if (expenseScope === 'direct_costs') {
        effectiveExpenses = directCosts;
      } else if (expenseScope === 'operating_overheads') {
        effectiveExpenses = operatingExpenses + pettyCashExpenses;
      }

      const netCashFlow = sales - effectiveExpenses;
      const marginPercent = sales > 0 ? ((sales - effectiveExpenses) / sales) * 100 : 0;

      buckets.push({
        weekIndex: i,
        weekLabel,
        shortLabel,
        startDate: start,
        endDate: end,
        dateRangeStr,
        sales,
        directCosts,
        operatingExpenses,
        pettyCashExpenses,
        totalExpenses: effectiveExpenses,
        netCashFlow,
        marginPercent,
        billsCount: matchingBills.length,
        expensesCount: matchingExpenses.length + matchingPettyCash.length,
        bills: matchingBills,
      });
    }

    return buckets;
  }, [bills, allExpenses, pettyCashEntries, weeksCount, expenseScope]);

  // Aggregate Metrics over the chosen time period
  const periodTotals = useMemo(() => {
    const totalSales = weeklyData.reduce((sum, w) => sum + w.sales, 0);
    const totalExpenses = weeklyData.reduce((sum, w) => sum + w.totalExpenses, 0);
    const totalDirectCosts = weeklyData.reduce((sum, w) => sum + w.directCosts, 0);
    const totalOperating = weeklyData.reduce(
      (sum, w) => sum + w.operatingExpenses + w.pettyCashExpenses,
      0
    );
    const netDifference = totalSales - totalExpenses;
    const overallMargin = totalSales > 0 ? (netDifference / totalSales) * 100 : 0;
    const avgWeeklySales = weeklyData.length > 0 ? totalSales / weeklyData.length : 0;
    const avgWeeklyExpenses = weeklyData.length > 0 ? totalExpenses / weeklyData.length : 0;
    const totalBills = weeklyData.reduce((sum, w) => sum + w.billsCount, 0);

    // Latest week vs Previous week momentum
    const latestWeek = weeklyData[weeklyData.length - 1];
    const prevWeek = weeklyData.length > 1 ? weeklyData[weeklyData.length - 2] : null;

    let salesGrowthPct = 0;
    if (prevWeek && prevWeek.sales > 0 && latestWeek) {
      salesGrowthPct = ((latestWeek.sales - prevWeek.sales) / prevWeek.sales) * 100;
    }

    let expensesDeltaPct = 0;
    if (prevWeek && prevWeek.totalExpenses > 0 && latestWeek) {
      expensesDeltaPct =
        ((latestWeek.totalExpenses - prevWeek.totalExpenses) / prevWeek.totalExpenses) * 100;
    }

    return {
      totalSales,
      totalExpenses,
      totalDirectCosts,
      totalOperating,
      netDifference,
      overallMargin,
      avgWeeklySales,
      avgWeeklyExpenses,
      totalBills,
      latestWeek,
      prevWeek,
      salesGrowthPct,
      expensesDeltaPct,
    };
  }, [weeklyData]);

  // Export Weekly Data to CSV
  const handleExportCSV = () => {
    const headers = [
      'Week',
      'Date Range',
      'Sales Revenue (₹)',
      'Total Expenses (₹)',
      'Direct Material Costs (₹)',
      'Operating Overheads (₹)',
      'Net Profit / Surplus (₹)',
      'Margin (%)',
      'Bills Count',
    ];

    const rows = weeklyData.map((w) => [
      w.shortLabel,
      `"${w.dateRangeStr}"`,
      w.sales.toFixed(2),
      w.totalExpenses.toFixed(2),
      w.directCosts.toFixed(2),
      (w.operatingExpenses + w.pettyCashExpenses).toFixed(2),
      w.netCashFlow.toFixed(2),
      w.marginPercent.toFixed(1) + '%',
      w.billsCount,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `Jainam_Weekly_Sales_vs_Expenses_${weeksCount}W_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Custom Chart Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data: WeekBucket = payload[0].payload;
      const isSurplus = data.netCashFlow >= 0;

      return (
        <div className="bg-[#FAF8F5] text-stone-900 p-3.5 rounded-xl shadow-xl border border-[#DFD8CC] text-xs min-w-[240px] z-50 animate-in fade-in duration-150">
          <div className="flex items-center justify-between gap-2 border-b border-[#DFD8CC] pb-2 mb-2">
            <div>
              <p className="font-extrabold text-stone-900 text-sm">{data.weekLabel}</p>
              <p className="text-[10px] text-stone-500">{data.dateRangeStr}</p>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-black border ${
                isSurplus
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-rose-100 text-rose-800 border-rose-300'
              }`}
            >
              {data.marginPercent.toFixed(1)}% Margin
            </span>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-blue-700">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-blue-600 shrink-0 inline-block"></span>
                <span>Sales Revenue:</span>
              </span>
              <span className="font-black text-stone-900">{formatCurrency(data.sales)}</span>
            </div>

            <div className="flex items-center justify-between text-rose-700">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-600 shrink-0 inline-block"></span>
                <span>Total Expenses:</span>
              </span>
              <span className="font-black text-stone-900">{formatCurrency(data.totalExpenses)}</span>
            </div>

            {expenseScope === 'combined' && (
              <div className="pl-4 text-[10px] text-stone-500 space-y-0.5 border-l border-[#DFD8CC] my-1">
                <div className="flex justify-between">
                  <span>• Mfg Direct Costs:</span>
                  <span className="text-stone-700 font-medium">
                    {formatCurrency(data.directCosts)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>• Operating Overheads:</span>
                  <span className="text-stone-700 font-medium">
                    {formatCurrency(data.operatingExpenses + data.pettyCashExpenses)}
                  </span>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[#DFD8CC] flex items-center justify-between font-bold">
              <span className="text-stone-700">Net Surplus / Cash Flow:</span>
              <span
                className={`font-black ${
                  isSurplus ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatCurrency(data.netCashFlow)}
              </span>
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
              <span>Activity:</span>
              <span>
                {data.billsCount} Bill(s) • {data.expensesCount} Expense(s)
              </span>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-800/80 text-[10px] text-slate-400 italic text-center">
            💡 Click bar to view detailed week ledger
          </div>
        </div>
      );
    }
    return null;
  };

  const hasAnyFinancialData = periodTotals.totalSales > 0 || periodTotals.totalExpenses > 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs transition-all duration-200 space-y-5">
      {/* HEADER SECTION */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-xl shadow-xs shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                Weekly Sales vs. Expenses
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                Recharts Analytics
              </span>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-600">
                {weeksCount} Weeks Horizon
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Weekly financial cash flow comparison of billed revenue against direct production and operating expenses
            </p>
          </div>
        </div>

        {/* CONTROLS STRIP */}
        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
          {/* Timeframe Selector */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
            <button
              type="button"
              onClick={() => setWeeksCount(4)}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                weeksCount === 4
                  ? 'bg-white text-blue-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Last 4 Weeks (1 Month)"
            >
              4 Weeks
            </button>
            <button
              type="button"
              onClick={() => setWeeksCount(8)}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                weeksCount === 8
                  ? 'bg-white text-blue-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Last 8 Weeks (2 Months)"
            >
              8 Weeks
            </button>
            <button
              type="button"
              onClick={() => setWeeksCount(12)}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                weeksCount === 12
                  ? 'bg-white text-blue-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Last 12 Weeks (Quarterly View)"
            >
              12 Weeks
            </button>
          </div>

          {/* Expense Scope Selector */}
          <select
            value={expenseScope}
            onChange={(e) => setExpenseScope(e.target.value as ExpenseScope)}
            className="text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5 outline-none cursor-pointer transition-colors"
            title="Choose which expense categories to include"
          >
            <option value="combined">All Expenses (Direct + Overheads)</option>
            <option value="direct_costs">Direct Mfg Costs (COGS Only)</option>
            <option value="operating_overheads">Operating Overheads Only</option>
          </select>

          {/* Visualization Toggle */}
          <button
            type="button"
            onClick={() =>
              setChartType(chartType === 'grouped_bars' ? 'composed_line' : 'grouped_bars')
            }
            className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              chartType === 'composed_line'
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
            title="Toggle net margin trendline overlay"
          >
            <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
            <span className="hidden sm:inline">
              {chartType === 'composed_line' ? 'Net Line: ON' : 'Net Line: OFF'}
            </span>
          </button>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="p-1.5 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 border border-slate-200 rounded-xl transition-colors cursor-pointer"
            title="Export Weekly Financials to CSV"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI METRICS OVERVIEW STRIP */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Card 1: Total Sales */}
        <div className="bg-gradient-to-br from-blue-50/70 to-white rounded-xl p-3.5 border border-blue-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-blue-700">
            <span className="text-[11px] font-extrabold uppercase tracking-wider">
              {weeksCount}-Week Sales
            </span>
            <div className="p-1.5 bg-blue-100 rounded-lg">
              <TrendingUp className="w-3.5 h-3.5 text-blue-700" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg font-black text-slate-900">
              {formatCurrency(periodTotals.totalSales)}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 font-semibold">
              <span>Avg: {formatCurrency(periodTotals.avgWeeklySales)}/wk</span>
              {periodTotals.salesGrowthPct !== 0 && (
                <span
                  className={`font-black flex items-center ${
                    periodTotals.salesGrowthPct >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {periodTotals.salesGrowthPct >= 0 ? '↑' : '↓'}
                  {Math.abs(periodTotals.salesGrowthPct).toFixed(0)}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Total Expenses */}
        <div className="bg-gradient-to-br from-rose-50/70 to-white rounded-xl p-3.5 border border-rose-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-rose-700">
            <span className="text-[11px] font-extrabold uppercase tracking-wider">
              {weeksCount}-Week Expenses
            </span>
            <div className="p-1.5 bg-rose-100 rounded-lg">
              <TrendingDown className="w-3.5 h-3.5 text-rose-700" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg font-black text-slate-900">
              {formatCurrency(periodTotals.totalExpenses)}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 font-semibold">
              <span>Avg: {formatCurrency(periodTotals.avgWeeklyExpenses)}/wk</span>
              {periodTotals.expensesDeltaPct !== 0 && (
                <span
                  className={`font-black flex items-center ${
                    periodTotals.expensesDeltaPct <= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {periodTotals.expensesDeltaPct <= 0 ? '↓' : '↑'}
                  {Math.abs(periodTotals.expensesDeltaPct).toFixed(0)}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Card 3: Net Cash Flow / Surplus */}
        <div
          className={`rounded-xl p-3.5 border shadow-2xs ${
            periodTotals.netDifference >= 0
              ? 'bg-gradient-to-br from-emerald-50/70 to-white border-emerald-200/80'
              : 'bg-gradient-to-br from-amber-50/70 to-white border-amber-200/80'
          }`}
        >
          <div
            className={`flex items-center justify-between ${
              periodTotals.netDifference >= 0 ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            <span className="text-[11px] font-extrabold uppercase tracking-wider">
              Net Surplus / Cash Flow
            </span>
            <div
              className={`p-1.5 rounded-lg ${
                periodTotals.netDifference >= 0 ? 'bg-emerald-100' : 'bg-amber-100'
              }`}
            >
              <IndianRupee
                className={`w-3.5 h-3.5 ${
                  periodTotals.netDifference >= 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              />
            </div>
          </div>
          <div className="mt-2">
            <div
              className={`text-lg font-black ${
                periodTotals.netDifference >= 0 ? 'text-emerald-900' : 'text-amber-950'
              }`}
            >
              {formatCurrency(periodTotals.netDifference)}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 font-semibold">
              <span
                className={`font-black ${
                  periodTotals.overallMargin >= 15 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {periodTotals.overallMargin.toFixed(1)}% Overall Margin
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Operating Health & Bills Count */}
        <div className="bg-gradient-to-br from-slate-50 to-white rounded-xl p-3.5 border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between text-slate-700">
            <span className="text-[11px] font-extrabold uppercase tracking-wider">
              Volume & Health
            </span>
            <div className="p-1.5 bg-slate-200/80 rounded-lg">
              <Layers className="w-3.5 h-3.5 text-slate-700" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg font-black text-slate-900">
              {periodTotals.totalBills}{' '}
              <span className="text-xs font-semibold text-slate-500">Sales Bills</span>
            </div>
            <div className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
              {expenseScope === 'combined'
                ? `Direct: ${formatCurrency(periodTotals.totalDirectCosts)} | Overheads: ${formatCurrency(
                    periodTotals.totalOperating
                  )}`
                : `${weeklyData.length} weeks monitored`}
            </div>
          </div>
        </div>
      </div>

      {/* MAIN RECHARTS BAR CHART */}
      {!hasAnyFinancialData ? (
        <div className="py-12 px-4 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50/50 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <h4 className="text-sm font-black text-slate-800">
              Zero Weekly Financial Entries Detected
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              Your weekly sales vs. expenses bar chart will automatically populate as soon as you record sales invoices or operational business expenses.
            </p>
          </div>
          <div className="flex items-center justify-center gap-2 pt-1">
            {onNewBill && (
              <button
                type="button"
                onClick={onNewBill}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create Sales Bill</span>
              </button>
            )}
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('ca-hub')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                <Wallet className="w-4 h-4 text-slate-500" />
                <span>Log Expense</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="h-[320px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'composed_line' ? (
                <ComposedChart
                  data={weeklyData}
                  margin={{ top: 15, right: 10, left: 10, bottom: 20 }}
                  onClick={(e: any) => {
                    if (e && e.activePayload && e.activePayload.length) {
                      setSelectedWeekDetail(e.activePayload[0].payload);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                    dataKey="shortLabel"
                    stroke="#64748B"
                    fontSize={11}
                    fontWeight={600}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                  />
                  <YAxis
                    stroke="#64748B"
                    fontSize={11}
                    fontWeight={500}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickFormatter={(val) => {
                      if (Math.abs(val) >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
                      if (Math.abs(val) >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
                      return `₹${val}`;
                    }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    wrapperStyle={{ paddingTop: '8px', fontSize: '11px', fontWeight: 600 }}
                  />
                  <ReferenceLine y={0} stroke="#94A3B8" strokeWidth={1} />
                  <Bar
                    dataKey="sales"
                    name="Weekly Sales Revenue"
                    fill="#2563EB"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                  <Bar
                    dataKey="totalExpenses"
                    name="Weekly Expenses"
                    fill="#F43F5E"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                  <Line
                    type="monotone"
                    dataKey="netCashFlow"
                    name="Net Cash Flow"
                    stroke="#10B981"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#10B981', strokeWidth: 1, stroke: '#FFFFFF' }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              ) : (
                <BarChart
                  data={weeklyData}
                  margin={{ top: 15, right: 10, left: 10, bottom: 20 }}
                  onClick={(e: any) => {
                    if (e && e.activePayload && e.activePayload.length) {
                      setSelectedWeekDetail(e.activePayload[0].payload);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis
                    dataKey="shortLabel"
                    stroke="#64748B"
                    fontSize={11}
                    fontWeight={600}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                  />
                  <YAxis
                    stroke="#64748B"
                    fontSize={11}
                    fontWeight={500}
                    tickLine={false}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickFormatter={(val) => {
                      if (Math.abs(val) >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
                      if (Math.abs(val) >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
                      return `₹${val}`;
                    }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    wrapperStyle={{ paddingTop: '8px', fontSize: '11px', fontWeight: 600 }}
                  />
                  <ReferenceLine y={0} stroke="#94A3B8" strokeWidth={1} />
                  <Bar
                    dataKey="sales"
                    name="Weekly Sales Revenue"
                    fill="#2563EB"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  >
                    {weeklyData.map((entry, index) => (
                      <Cell
                        key={`cell-sales-${index}`}
                        fill={selectedWeekDetail?.weekLabel === entry.weekLabel ? '#1D4ED8' : '#3B82F6'}
                        className="cursor-pointer transition-opacity hover:opacity-80"
                      />
                    ))}
                  </Bar>
                  <Bar
                    dataKey="totalExpenses"
                    name="Weekly Expenses"
                    fill="#F43F5E"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  >
                    {weeklyData.map((entry, index) => (
                      <Cell
                        key={`cell-exp-${index}`}
                        fill={selectedWeekDetail?.weekLabel === entry.weekLabel ? '#BE123C' : '#F43F5E'}
                        className="cursor-pointer transition-opacity hover:opacity-80"
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 px-1 border-t border-slate-100 flex-wrap gap-2">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1.5 font-bold text-blue-700">
                <span className="w-2.5 h-2.5 rounded bg-blue-600 inline-block"></span>
                <span>Blue = Sales</span>
              </span>
              <span className="flex items-center gap-1.5 font-bold text-rose-700">
                <span className="w-2.5 h-2.5 rounded bg-rose-500 inline-block"></span>
                <span>Red = Expenses</span>
              </span>
              <span className="hidden sm:inline text-slate-400">• Click any week bar to inspect breakdown</span>
            </div>
            <div className="font-semibold text-slate-600">
              Active Scope: <strong className="text-slate-800">{expenseScope.replace('_', ' ').toUpperCase()}</strong>
            </div>
          </div>
        </div>
      )}

      {/* WEEKLY BREAKDOWN TILES STRIP */}
      {hasAnyFinancialData && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          {weeklyData.map((w, idx) => {
            const isSelected = selectedWeekDetail?.weekLabel === w.weekLabel;
            const isProfitable = w.netCashFlow >= 0;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelectedWeekDetail(isSelected ? null : w)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/60 shadow-xs ring-2 ring-blue-500/20'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-800">{w.shortLabel}</span>
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.2 rounded ${
                      isProfitable
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {w.marginPercent.toFixed(0)}%
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 truncate">{w.dateRangeStr}</div>
                <div className="mt-2 space-y-0.5 text-[11px]">
                  <div className="flex justify-between font-bold text-blue-700">
                    <span>Sales:</span>
                    <span>{formatCurrency(w.sales)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-rose-700">
                    <span>Exp:</span>
                    <span>{formatCurrency(w.totalExpenses)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* WEEK DETAIL DRILLDOWN DRAWER/MODAL */}
      {selectedWeekDetail && (
        <div className="p-4 rounded-xl bg-[#FAF8F5] text-stone-900 border border-[#DFD8CC] shadow-xs space-y-3 animate-in fade-in duration-200">
          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-2.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black text-stone-900">
                  {selectedWeekDetail.weekLabel} Ledger Breakdown
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                  {selectedWeekDetail.dateRangeStr}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Bills and financial records contributing to this week's sales & expenses
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedWeekDetail(null)}
              className="text-xs font-bold text-stone-600 hover:text-stone-900 px-2 py-1 rounded-lg bg-stone-200 hover:bg-stone-300 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-[#FAF7F2] p-3 rounded-lg border border-[#DFD8CC]">
              <span className="text-stone-500 block text-[10px] font-bold uppercase">
                Week Sales Revenue
              </span>
              <span className="text-base font-black text-blue-700">
                {formatCurrency(selectedWeekDetail.sales)}
              </span>
              <span className="text-[10px] text-stone-500 block mt-1">
                From {selectedWeekDetail.billsCount} bill(s)
              </span>
            </div>

            <div className="bg-[#FAF7F2] p-3 rounded-lg border border-[#DFD8CC]">
              <span className="text-stone-500 block text-[10px] font-bold uppercase">
                Week Total Expenses
              </span>
              <span className="text-base font-black text-rose-700">
                {formatCurrency(selectedWeekDetail.totalExpenses)}
              </span>
              <span className="text-[10px] text-stone-500 block mt-1">
                Mfg: {formatCurrency(selectedWeekDetail.directCosts)} | Overheads:{' '}
                {formatCurrency(
                  selectedWeekDetail.operatingExpenses + selectedWeekDetail.pettyCashExpenses
                )}
              </span>
            </div>

            <div className="bg-[#FAF7F2] p-3 rounded-lg border border-[#DFD8CC]">
              <span className="text-stone-500 block text-[10px] font-bold uppercase">
                Net Profit / Surplus
              </span>
              <span
                className={`text-base font-black ${
                  selectedWeekDetail.netCashFlow >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatCurrency(selectedWeekDetail.netCashFlow)}
              </span>
              <span className="text-[10px] text-stone-500 block mt-1">
                {selectedWeekDetail.marginPercent.toFixed(1)}% Weekly Margin
              </span>
            </div>
          </div>

          {/* List of Bills in this week */}
          {selectedWeekDetail.bills.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[11px] font-bold text-stone-700">
                Bills Issued This Week:
              </span>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {selectedWeekDetail.bills.map((b) => (
                  <div
                    key={b.id}
                    onClick={() => {
                      if (onSelectBill) onSelectBill(b);
                    }}
                    className="flex items-center justify-between p-2 rounded-lg bg-white hover:bg-stone-100 text-xs transition-colors cursor-pointer border border-[#DFD8CC] shadow-2xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-blue-700">
                        {b.billNumber || b.masterRefNo || b.id}
                      </span>
                      <span className="text-stone-800">{b.customerName}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-stone-500 text-[11px]">{b.date}</span>
                      <span className="font-black text-stone-900">
                        {formatCurrency(b.totalSaleAmount || b.subtotalSale || 0)}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
