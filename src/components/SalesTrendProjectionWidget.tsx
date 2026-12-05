import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';
import {
  TrendingUp,
  TrendingDown,
  Sparkles,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  HelpCircle,
  BarChart3,
  Calculator,
  Download,
} from 'lucide-react';

interface SalesTrendProjectionWidgetProps {
  bills: Bill[];
  onNavigateTab?: (tab: any) => void;
}

interface RegressionPoint {
  index: number;
  monthKey: string;
  monthLabel: string;
  year: number;
  actualSales: number;
  billCount: number;
  trendline: number;
  isProjected?: boolean;
}

export const SalesTrendProjectionWidget: React.FC<SalesTrendProjectionWidgetProps> = ({
  bills,
  onNavigateTab,
}) => {
  const [forecastMonthsCount, setForecastMonthsCount] = useState<number>(1);
  const [showRegressionDetails, setShowRegressionDetails] = useState<boolean>(false);

  // Month names helper
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // Calculate monthly aggregated sales and linear regression
  const regressionAnalysis = useMemo(() => {
    // 1. Group all valid bills by year-month (sorted chronologically)
    const monthlyMap = new Map<string, { year: number; month: number; totalSales: number; billCount: number }>();

    bills.forEach((bill) => {
      const dateStr = bill.date || bill.billDate;
      if (!dateStr) return;
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return;

      const year = d.getFullYear();
      const month = d.getMonth(); // 0-11
      const key = `${year}-${String(month + 1).padStart(2, '0')}`;

      const existing = monthlyMap.get(key) || { year, month, totalSales: 0, billCount: 0 };
      existing.totalSales += bill.totalSaleAmount || 0;
      existing.billCount += 1;
      monthlyMap.set(key, existing);
    });

    // Sort chronologically
    const sortedKeys = Array.from(monthlyMap.keys()).sort();

    // If we have very few months (e.g. < 2), backfill recent 6 calendar months to provide a stable regression baseline
    if (sortedKeys.length < 2) {
      const today = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        if (!monthlyMap.has(key)) {
          monthlyMap.set(key, {
            year: d.getFullYear(),
            month: d.getMonth(),
            totalSales: 0,
            billCount: 0,
          });
        }
      }
    }

    const allKeys = Array.from(monthlyMap.keys()).sort();
    // Take up to the last 12 historical months for active projection window
    const recentKeys = allKeys.slice(-12);

    const historicalData = recentKeys.map((key, idx) => {
      const item = monthlyMap.get(key)!;
      return {
        index: idx + 1, // x = 1, 2, ... n
        monthKey: key,
        monthLabel: `${monthNames[item.month]} '${String(item.year).slice(-2)}`,
        year: item.year,
        actualSales: Math.round(item.totalSales),
        billCount: item.billCount,
      };
    });

    const n = historicalData.length;

    // Linear Regression Formula:
    // y = m * x + c
    // m = (n * Σ(xy) - Σx * Σy) / (n * Σ(x^2) - (Σx)^2)
    // c = (Σy - m * Σx) / n
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;
    let sumY2 = 0;

    historicalData.forEach((pt) => {
      const x = pt.index;
      const y = pt.actualSales;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
      sumY2 += y * y;
    });

    const denominator = n * sumX2 - sumX * sumX;
    let slope = 0;
    let intercept = sumY / (n || 1);

    if (denominator !== 0 && n > 1) {
      slope = (n * sumXY - sumX * sumY) / denominator;
      intercept = (sumY - slope * sumX) / n;
    }

    // Pearson Correlation Coefficient (r) and R² (Coefficient of Determination)
    let rScore = 0;
    const numeratorR = n * sumXY - sumX * sumY;
    const denomR = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    if (denomR !== 0) {
      rScore = numeratorR / denomR;
    }
    const rSquared = Math.max(0, Math.min(1, rScore * rScore)); // 0.0 to 1.0

    // Generate chart data with fitted trendline
    const chartPoints: RegressionPoint[] = historicalData.map((pt) => ({
      ...pt,
      trendline: Math.round(Math.max(0, slope * pt.index + intercept)),
      isProjected: false,
    }));

    // Generate projection points for future months (e.g. next 1 to 3 months)
    const lastPoint = historicalData[historicalData.length - 1];
    let lastDate = new Date();
    if (lastPoint) {
      const [yStr, mStr] = lastPoint.monthKey.split('-');
      lastDate = new Date(parseInt(yStr), parseInt(mStr) - 1, 1);
    }

    const projectedPoints: RegressionPoint[] = [];
    for (let f = 1; f <= 3; f++) {
      const futureIndex = n + f;
      const futureDate = new Date(lastDate.getFullYear(), lastDate.getMonth() + f, 1);
      const futureSales = Math.round(Math.max(0, slope * futureIndex + intercept));
      const futureKey = `${futureDate.getFullYear()}-${String(futureDate.getMonth() + 1).padStart(2, '0')}`;
      const futureLabel = `${monthNames[futureDate.getMonth()]} '${String(futureDate.getFullYear()).slice(-2)} (Est.)`;

      projectedPoints.push({
        index: futureIndex,
        monthKey: futureKey,
        monthLabel: futureLabel,
        year: futureDate.getFullYear(),
        actualSales: 0, // No actual sales yet
        billCount: 0,
        trendline: futureSales,
        isProjected: true,
      });
    }

    const nextMonthProjection = projectedPoints[0]?.trendline || 0;
    const currentMonthActual = lastPoint?.actualSales || 0;
    const historicalAvgSales = Math.round(sumY / (n || 1));

    // Growth percentage calculation
    const growthVsCurrent =
      currentMonthActual > 0
        ? ((nextMonthProjection - currentMonthActual) / currentMonthActual) * 100
        : 0;

    const growthVsAvg =
      historicalAvgSales > 0
        ? ((nextMonthProjection - historicalAvgSales) / historicalAvgSales) * 100
        : 0;

    // Average order size (ticket size)
    const totalBillsCount = historicalData.reduce((acc, pt) => acc + pt.billCount, 0);
    const avgTicketSize = totalBillsCount > 0 ? Math.round(sumY / totalBillsCount) : 25000;
    const projectedOrdersCount = avgTicketSize > 0 ? Math.round(nextMonthProjection / avgTicketSize) : 0;

    // Combined chart series depending on forecastMonthsCount
    const visibleProjected = projectedPoints.slice(0, forecastMonthsCount);
    const fullChartData = [...chartPoints, ...visibleProjected];

    return {
      historicalData,
      projectedPoints,
      visibleProjected,
      fullChartData,
      slope,
      intercept,
      rSquared,
      nextMonthProjection,
      currentMonthActual,
      historicalAvgSales,
      growthVsCurrent,
      growthVsAvg,
      avgTicketSize,
      projectedOrdersCount,
      quarterlyPipelineProjection: projectedPoints.reduce((acc, p) => acc + p.trendline, 0),
    };
  }, [bills, forecastMonthsCount]);

  const {
    fullChartData,
    slope,
    intercept,
    rSquared,
    nextMonthProjection,
    currentMonthActual,
    historicalAvgSales,
    growthVsCurrent,
    projectedOrdersCount,
    avgTicketSize,
    quarterlyPipelineProjection,
  } = regressionAnalysis;

  const isUpwardTrend = slope >= 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
      {/* Header Banner */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-indigo-900/40">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30 shrink-0">
            <Sparkles className="w-5 h-5 text-amber-300 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-black text-sm sm:text-base text-white tracking-tight">
                Sales Trend Projection Engine
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                Linear Regression Algorithm
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black border flex items-center gap-1 ${
                  isUpwardTrend
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                    : 'bg-rose-950/80 text-rose-300 border-rose-500/40'
                }`}
              >
                {isUpwardTrend ? <ArrowUpRight className="w-3 h-3 text-emerald-400" /> : <ArrowDownRight className="w-3 h-3 text-rose-400" />}
                <span>{isUpwardTrend ? 'Growth Trajectory' : 'Declining Slope'}</span>
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Statistically models historical invoice patterns to predict next month's potential revenue & pipeline capacity.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1 bg-slate-800/90 border border-slate-700/80 rounded-xl p-1 text-xs">
            <span className="text-[11px] font-bold text-slate-400 px-2">Forecast Horizon:</span>
            {[1, 2, 3].map((months) => (
              <button
                key={months}
                type="button"
                onClick={() => setForecastMonthsCount(months)}
                className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  forecastMonthsCount === months
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                +{months} Mo{months > 1 ? 's' : ''}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowRegressionDetails(!showRegressionDetails)}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer shadow-2xs"
            title="View mathematical slope, intercept and R-squared formula details"
          >
            <Calculator className="w-3.5 h-3.5 text-indigo-300" />
            <span>{showRegressionDetails ? 'Hide Model Math' : 'Model Formula'}</span>
          </button>
        </div>
      </div>

      {/* Model Math Drawer (Collapsible) */}
      {showRegressionDetails && (
        <div className="bg-indigo-950/20 border-b border-indigo-100 p-4 text-xs space-y-2 text-slate-700 animate-in fade-in duration-150">
          <div className="flex items-center justify-between font-black text-indigo-950 text-xs">
            <span className="flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-indigo-600" />
              Ordinary Least Squares (OLS) Linear Regression Matrix
            </span>
            <span className="font-mono text-[11px] text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded">
              y = {slope.toFixed(2)}x + {intercept.toFixed(2)}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] pt-1">
            <div className="bg-white p-2.5 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-500 block">Monthly Rate of Change (Slope m):</span>
              <span className="font-black text-sm text-slate-900">
                {slope >= 0 ? `+${formatCurrency(slope)}` : formatCurrency(slope)} / month
              </span>
              <p className="text-[10px] text-slate-500 mt-0.5">Average revenue change per additional month.</p>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-500 block">Base Intercept (c):</span>
              <span className="font-black text-sm text-slate-900">{formatCurrency(intercept)}</span>
              <p className="text-[10px] text-slate-500 mt-0.5">Theoretical baseline starting level.</p>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-slate-200">
              <span className="font-bold text-slate-500 block">Model Fit Confidence (R²):</span>
              <span className="font-black text-sm text-indigo-600">{(rSquared * 100).toFixed(1)}% Fit Score</span>
              <p className="text-[10px] text-slate-500 mt-0.5">Percentage of sales variance explained by trend.</p>
            </div>
          </div>
        </div>
      )}

      {/* Main KPI Stats Grid */}
      <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 bg-slate-50/50 border-b border-slate-200/80">
        {/* KPI 1: Projected Next Month Revenue */}
        <div className="bg-white p-4 rounded-xl border border-indigo-200 shadow-2xs relative overflow-hidden group hover:border-indigo-400 transition-colors">
          <div className="absolute top-0 right-0 w-16 h-16 bg-indigo-50 rounded-bl-full -z-0"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-1 mb-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-900">
                🔮 Next Month Potential
              </span>
              <span className="p-1 bg-indigo-50 text-indigo-600 rounded-lg">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-2xl font-black text-indigo-950 tracking-tight">
              {formatCurrency(nextMonthProjection)}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold mt-2">
              <span
                className={`px-1.5 py-0.5 rounded flex items-center gap-0.5 ${
                  growthVsCurrent >= 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {growthVsCurrent >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                <span>{growthVsCurrent >= 0 ? `+${growthVsCurrent.toFixed(1)}%` : `${growthVsCurrent.toFixed(1)}%`}</span>
              </span>
              <span className="text-slate-500">vs last month ({formatCurrency(currentMonthActual)})</span>
            </div>
          </div>
        </div>

        {/* KPI 2: Monthly Momentum (Slope) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              📈 Monthly Velocity (m)
            </span>
            <span className={`p-1 rounded-lg ${isUpwardTrend ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
              {isUpwardTrend ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            {slope >= 0 ? `+${formatCurrency(slope)}` : formatCurrency(slope)}
          </div>
          <div className="text-[11px] text-slate-500 font-semibold mt-2">
            Average revenue gain/loss per rolling calendar month
          </div>
        </div>

        {/* KPI 3: Projected Orders & Ticket Size */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              📦 Estimated Order Demand
            </span>
            <span className="p-1 bg-amber-50 text-amber-600 rounded-lg">
              <BarChart3 className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ~{projectedOrdersCount} <span className="text-sm font-bold text-slate-500">Orders</span>
          </div>
          <div className="text-[11px] text-slate-500 font-semibold mt-2">
            Based on historical ticket size avg of {formatCurrency(avgTicketSize)}
          </div>
        </div>

        {/* KPI 4: 90-Day Pipeline Projection */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between gap-1 mb-1">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
              🗓️ 3-Month Pipeline (Est.)
            </span>
            <span className="p-1 bg-purple-50 text-purple-600 rounded-lg">
              <Calendar className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            {formatCurrency(quarterlyPipelineProjection)}
          </div>
          <div className="text-[11px] text-indigo-700 font-bold mt-2 flex items-center gap-1">
            <span>R² Confidence: {(rSquared * 100).toFixed(0)}%</span>
            <span className="text-slate-400">•</span>
            <span className="text-slate-500">Linear OLS fit</span>
          </div>
        </div>
      </div>

      {/* Chart Section */}
      <div className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
              Historical Monthly Revenue vs. Linear Fitted Trendline & Forecast
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-bold text-slate-600">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-indigo-500 inline-block"></span>
              <span>Actual Invoiced Sales</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-1 bg-amber-500 inline-block"></span>
              <span>Linear Regression Trend</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border-2 border-dashed border-purple-500 bg-purple-100 inline-block"></span>
              <span>Projected Next Month</span>
            </div>
          </div>
        </div>

        <div className="h-64 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={fullChartData} margin={{ top: 10, right: 15, left: 10, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="monthLabel"
                stroke="#64748b"
                fontSize={11}
                fontWeight={600}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <YAxis
                stroke="#64748b"
                fontSize={11}
                fontWeight={600}
                tickFormatter={(val) => `₹${val >= 100000 ? (val / 100000).toFixed(1) + 'L' : (val / 1000).toFixed(0) + 'k'}`}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload as RegressionPoint;
                    const isProj = data.isProjected;
                    return (
                      <div className="bg-[#FAF8F5] text-stone-900 p-3 rounded-xl shadow-xl border border-[#DFD8CC] text-xs min-w-[200px]">
                        <div className="font-black border-b border-[#DFD8CC] pb-1.5 mb-2 flex items-center justify-between gap-2">
                          <span className="text-stone-900">{label}</span>
                          {isProj ? (
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-purple-100 text-purple-800 border border-purple-300 font-bold">
                              🔮 Linear Projection
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.2 rounded text-[10px] bg-amber-100 text-amber-800 border border-amber-300 font-bold">
                              {data.billCount} Bill{data.billCount === 1 ? '' : 's'}
                            </span>
                          )}
                        </div>

                        {!isProj && (
                          <div className="flex items-center justify-between gap-3 text-stone-600 py-0.5">
                            <span>Actual Sales:</span>
                            <span className="font-black text-stone-900">{formatCurrency(data.actualSales)}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-3 text-amber-800 py-0.5">
                          <span>{isProj ? 'Projected Revenue:' : 'Fitted Trend Value:'}</span>
                          <span className="font-black">{formatCurrency(data.trendline)}</span>
                        </div>

                        {!isProj && data.actualSales > 0 && (
                          <div className="flex items-center justify-between gap-3 text-stone-500 text-[10px] pt-1 border-t border-[#DFD8CC] mt-1">
                            <span>Trend Variance:</span>
                            <span className={data.actualSales >= data.trendline ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                              {data.actualSales >= data.trendline ? '+' : ''}
                              {formatCurrency(data.actualSales - data.trendline)}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <ReferenceLine y={historicalAvgSales} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: 'Avg Sales', fill: '#94a3b8', fontSize: 10, position: 'insideTopLeft' }} />
              
              {/* Historical actual sales as Bar */}
              <Bar
                dataKey="actualSales"
                name="Actual Invoiced Sales"
                fill="#6366f1"
                radius={[6, 6, 0, 0]}
                maxBarSize={40}
              />

              {/* Linear Regression Trendline */}
              <Line
                type="monotone"
                dataKey="trendline"
                name="Regression Trend"
                stroke="#f59e0b"
                strokeWidth={3}
                dot={{ r: 4, fill: '#f59e0b', strokeWidth: 1, stroke: '#ffffff' }}
                activeDot={{ r: 6, fill: '#d97706' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        {/* Footer info pill */}
        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>
              Regression utilizes continuous monthly bill values. Model confidence:{' '}
              <strong className="text-slate-800 font-bold">{(rSquared * 100).toFixed(1)}% R²</strong>.
            </span>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('bills')}
              className="text-indigo-600 hover:text-indigo-800 font-extrabold flex items-center gap-1 cursor-pointer hover:underline"
            >
              <span>Audit Underlying Invoices</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
