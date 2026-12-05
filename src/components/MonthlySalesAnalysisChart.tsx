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
} from 'recharts';
import {
  TrendingUp,
  BarChart3,
  Calendar,
  IndianRupee,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Sparkles,
  Table as TableIcon,
  Filter,
  CheckCircle2,
  Percent,
  ReceiptIndianRupee,
  FileSpreadsheet,
  Award,
  Download,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';
import { exportMonthlySalesAccountingCSV } from '../utils/excelParser';

interface Props {
  bills: Bill[];
  onNavigateTab?: (tab: any) => void;
  onSelectBill?: (bill: Bill) => void;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const FULL_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const MonthlySalesAnalysisChart: React.FC<Props> = ({ bills, onNavigateTab }) => {
  const currentSystemYear = new Date().getFullYear();

  // Find all unique years available in bills data
  const availableYears = useMemo(() => {
    const yearsSet = new Set<number>();
    yearsSet.add(currentSystemYear);

    (bills || []).forEach((b) => {
      if (b.date) {
        const d = new Date(b.date);
        if (!isNaN(d.getTime())) {
          yearsSet.add(d.getFullYear());
        }
      }
    });

    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [bills, currentSystemYear]);

  const [selectedYear, setSelectedYear] = useState<number>(() => {
    return availableYears.includes(currentSystemYear) ? currentSystemYear : (availableYears[0] || currentSystemYear);
  });

  const [viewMode, setViewMode] = useState<'bars' | 'composed' | 'table'>('bars');

  // Compute 12-month data for selected year
  const monthlyData = useMemo(() => {
    const data = MONTH_NAMES.map((monthShort, monthIdx) => {
      const monthFull = FULL_MONTH_NAMES[monthIdx];

      // Filter bills matching this month and selected year
      const matchingBills = (bills || []).filter((b) => {
        if (!b.date) return false;
        const d = new Date(b.date);
        return !isNaN(d.getTime()) && d.getFullYear() === selectedYear && d.getMonth() === monthIdx;
      });

      let totalSales = 0;
      let totalCost = 0;
      let totalProfit = 0;
      let gstBillsCount = 0;
      let nonGstBillsCount = 0;

      matchingBills.forEach((b) => {
        const saleAmt = b.totalSaleAmount || b.subtotalSale || 0;
        const costAmt = b.totalCostAmount || b.subtotalCost || 0;
        const profit =
          b.netProfit !== undefined
            ? b.netProfit
            : saleAmt - costAmt;

        totalSales += saleAmt;
        totalCost += costAmt;
        totalProfit += profit;

        const isGst =
          b.customerTaxType === 'gst' ||
          (b.gstAmountSale && b.gstAmountSale > 0) ||
          (b.billNumber && b.billNumber.toUpperCase().startsWith('GST'));

        if (isGst) gstBillsCount++;
        else nonGstBillsCount++;
      });

      const totalBillsCount = matchingBills.length;
      const profitMargin = totalSales > 0 ? (totalProfit / totalSales) * 100 : 0;

      return {
        month: monthShort,
        monthFull,
        monthIdx,
        year: selectedYear,
        totalSales: Math.round(totalSales),
        totalCost: Math.round(totalCost),
        totalProfit: Math.round(totalProfit),
        profitMargin: Number(profitMargin.toFixed(1)),
        billsCount: totalBillsCount,
        gstBillsCount,
        nonGstBillsCount,
      };
    });

    return data;
  }, [bills, selectedYear]);

  // Annual Totals & Metrics
  const annualSummary = useMemo(() => {
    let annualSales = 0;
    let annualCost = 0;
    let annualProfit = 0;
    let annualBills = 0;
    let peakMonth = monthlyData[0];
    let peakSales = -1;

    monthlyData.forEach((m) => {
      annualSales += m.totalSales;
      annualCost += m.totalCost;
      annualProfit += m.totalProfit;
      annualBills += m.billsCount;

      if (m.totalSales > peakSales) {
        peakSales = m.totalSales;
        peakMonth = m;
      }
    });

    const activeMonthsCount = monthlyData.filter((m) => m.totalSales > 0).length || 1;
    const avgMonthlySales = Math.round(annualSales / (activeMonthsCount || 1));
    const avgProfitMargin = annualSales > 0 ? Number(((annualProfit / annualSales) * 100).toFixed(1)) : 0;

    return {
      annualSales,
      annualCost,
      annualProfit,
      annualBills,
      avgMonthlySales,
      avgProfitMargin,
      peakMonth,
    };
  }, [monthlyData]);

  // Custom Recharts Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900/95 backdrop-blur-md text-white p-3.5 rounded-xl shadow-xl border border-slate-700/80 text-xs min-w-[240px]">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <span className="font-extrabold text-sm text-amber-400">
              {data.monthFull} {selectedYear}
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-300">
              {data.billsCount} Invoices
            </span>
          </div>

          <div className="mt-2.5 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-indigo-400">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" />
                Total Sales:
              </span>
              <span className="font-extrabold text-indigo-200">
                {formatCurrency(data.totalSales)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                Net Profit:
              </span>
              <span className="font-extrabold text-emerald-300">
                {formatCurrency(data.totalProfit)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-1.5 font-semibold text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" />
                Total Cost:
              </span>
              <span className="font-extrabold text-slate-300">
                {formatCurrency(data.totalCost)}
              </span>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between">
              <span className="text-[11px] text-slate-400 font-medium">Profit Margin:</span>
              <span
                className={`font-black text-xs px-2 py-0.5 rounded ${
                  data.profitMargin >= 15
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : data.profitMargin >= 8
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-slate-700 text-slate-300'
                }`}
              >
                {data.profitMargin}%
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl border border-indigo-100 shadow-2xs">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Monthly Sales Analysis
              </h2>
              <span className="px-2.5 py-0.5 text-xs font-black bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full">
                {selectedYear}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Month-by-month sales revenue vs. net profit performance across {selectedYear}
            </p>
          </div>
        </div>

        {/* View Mode & Year Filter Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Year Selector */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-500 ml-1.5" />
            {availableYears.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setSelectedYear(yr)}
                className={`px-2.5 py-1 rounded-lg font-extrabold transition-all cursor-pointer ${
                  selectedYear === yr
                    ? 'bg-white text-indigo-900 shadow-2xs border border-indigo-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          {/* View Mode Tabs */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('bars')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'bars'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Dual Bar Chart: Monthly Sales & Profit"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Bars</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('composed')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'composed'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Sales & Profit Bars + Margin % Line"
            >
              <Percent className="w-3.5 h-3.5" />
              <span>Margin Trend</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'table'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Detailed 12-Month Data Table"
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>

          {/* Download Monthly Sales CSV Report */}
          <button
            type="button"
            onClick={() => exportMonthlySalesAccountingCSV(bills, selectedYear)}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-xs border border-emerald-500"
            title={`Download ${selectedYear} 12-Month Sales & Accounting Report as CSV`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Report (CSV)</span>
          </button>
        </div>
      </div>

      {/* 4 Annual KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/80 space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Annual Total Sales ({selectedYear})
          </span>
          <div className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <span>{formatCurrency(annualSummary.annualSales)}</span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium block">
            {annualSummary.annualBills} total customer invoices
          </span>
        </div>

        <div className="bg-emerald-50/60 rounded-2xl p-4 border border-emerald-200/80 space-y-1">
          <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
            Annual Net Profit
          </span>
          <div className="text-xl font-extrabold text-emerald-950 flex items-center gap-2">
            <span>{formatCurrency(annualSummary.annualProfit)}</span>
          </div>
          <span className="text-[11px] text-emerald-700 font-bold block">
            {annualSummary.avgProfitMargin}% overall profit margin
          </span>
        </div>

        <div className="bg-indigo-50/60 rounded-2xl p-4 border border-indigo-200/80 space-y-1">
          <span className="text-[11px] font-bold text-indigo-800 uppercase tracking-wider block">
            Avg Monthly Sales
          </span>
          <div className="text-xl font-extrabold text-indigo-950 flex items-center gap-2">
            <span>{formatCurrency(annualSummary.avgMonthlySales)}</span>
          </div>
          <span className="text-[11px] text-indigo-700 font-medium block">
            Monthly run-rate in {selectedYear}
          </span>
        </div>

        <div className="bg-amber-50/60 rounded-2xl p-4 border border-amber-200/80 space-y-1">
          <span className="text-[11px] font-bold text-amber-800 uppercase tracking-wider flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-amber-600" />
            Peak Month
          </span>
          <div className="text-xl font-extrabold text-amber-950 flex items-center gap-2">
            <span>{annualSummary.peakMonth.monthFull}</span>
          </div>
          <span className="text-[11px] text-amber-800 font-semibold block">
            {formatCurrency(annualSummary.peakMonth.totalSales)} sales
          </span>
        </div>
      </div>

      {/* Main Chart or Table Area */}
      {viewMode === 'table' ? (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-xs text-left text-slate-700">
            <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200 text-[10px]">
              <tr>
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4 text-right">Total Sales</th>
                <th className="py-3 px-4 text-right">Total Cost</th>
                <th className="py-3 px-4 text-right">Net Profit</th>
                <th className="py-3 px-4 text-right">Profit Margin</th>
                <th className="py-3 px-4 text-center">Invoices</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthlyData.map((m) => (
                <tr key={m.month} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-4 font-bold text-slate-900">
                    {m.monthFull} {selectedYear}
                  </td>
                  <td className="py-2.5 px-4 text-right font-extrabold text-indigo-900">
                    {formatCurrency(m.totalSales)}
                  </td>
                  <td className="py-2.5 px-4 text-right text-slate-600 font-semibold">
                    {formatCurrency(m.totalCost)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-black text-emerald-600">
                    {formatCurrency(m.totalProfit)}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-extrabold text-[10px] ${
                        m.profitMargin >= 15
                          ? 'bg-emerald-100 text-emerald-800'
                          : m.profitMargin >= 8
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {m.profitMargin}%
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-center font-bold text-slate-500">
                    {m.billsCount}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('bills')}
                        className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
                      >
                        View Bills →
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : viewMode === 'composed' ? (
        <div className="h-[360px] w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={monthlyData}
              margin={{ top: 20, right: 30, left: 10, bottom: 10 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="month"
                stroke="#64748b"
                fontSize={12}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
              />
              <YAxis
                yAxisId="left"
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#10b981"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                tickFormatter={(val) => `${val}%`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '12px', fontWeight: 600 }}
              />
              <Bar
                yAxisId="left"
                dataKey="totalSales"
                name="Total Sales (₹)"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
                maxBarSize={38}
              />
              <Bar
                yAxisId="left"
                dataKey="totalProfit"
                name="Net Profit (₹)"
                fill="#10b981"
                radius={[6, 6, 0, 0]}
                maxBarSize={38}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="profitMargin"
                name="Profit Margin (%)"
                stroke="#f59e0b"
                strokeWidth={3}
                dot={{ r: 4, fill: '#f59e0b', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-[360px] w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyData}
              margin={{ top: 20, right: 20, left: 10, bottom: 10 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="month"
                stroke="#64748b"
                fontSize={12}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
              />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#cbd5e1' }}
                tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend
                verticalAlign="top"
                align="right"
                wrapperStyle={{ paddingBottom: '12px', fontSize: '12px', fontWeight: 600 }}
              />
              <Bar
                dataKey="totalSales"
                name="Total Monthly Sales (₹)"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
              <Bar
                dataKey="totalProfit"
                name="Total Net Profit (₹)"
                fill="#10b981"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Footer Info */}
      <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <span>
            Aggregates live billing transactions, material costing, and customer payments for {selectedYear}.
          </span>
        </div>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab('bills')}
            className="font-bold text-indigo-600 hover:text-indigo-800 transition-colors flex items-center gap-1 cursor-pointer"
          >
            <span>Explore Invoices Register</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};
