import React, { useState, useEffect, useMemo } from 'react';
import {
  TrendingUp,
  Target,
  Award,
  IndianRupee,
  PieChart as PieChartIcon,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Sparkles,
  ArrowUpRight,
  BarChart3,
  Zap,
  Clock,
  Layers,
  ChevronRight,
  Download,
  Info,
  X,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';

interface Props {
  bills: Bill[];
  onNavigateTab?: (tab: string) => void;
  onNewBill?: () => void;
}

const STORAGE_KEY_PROFIT_TARGET = 'jpack_annual_profit_target_v2';

export const FyProfitSummaryPanel: React.FC<Props> = ({ bills, onNavigateTab, onNewBill }) => {
  // Determine current FY start year dynamically
  // Indian Financial Year runs April 1 to March 31
  const currentFyStartYear = useMemo(() => {
    const now = new Date();
    const month = now.getMonth(); // 0 = Jan, 3 = Apr
    return month >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  }, []);

  const [selectedFyFilter, setSelectedFyFilter] = useState<'current_fy' | 'prev_fy' | 'all_time'>('current_fy');

  // User Defined Annual Profit Target (default ₹10,00,000)
  const [annualTarget, setAnnualTarget] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PROFIT_TARGET);
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed) && parsed > 0) return parsed;
      }
    } catch (e) {
      console.error('Error loading annual profit target:', e);
    }
    return 1000000; // ₹10 Lakhs default
  });

  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [tempTargetInput, setTempTargetInput] = useState<string>('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Save annual target to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROFIT_TARGET, annualTarget.toString());
    } catch (e) {
      console.error('Error saving annual profit target:', e);
    }
  }, [annualTarget]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Compute selected FY Date Range
  const fyRange = useMemo(() => {
    let startYear = currentFyStartYear;
    if (selectedFyFilter === 'prev_fy') {
      startYear = currentFyStartYear - 1;
    }

    if (selectedFyFilter === 'all_time') {
      return {
        startDate: '',
        endDate: '',
        label: 'All-Time Historical Operations',
        startYear: null,
      };
    }

    const startStr = `${startYear}-04-01`;
    const endStr = `${startYear + 1}-03-31`;
    const label = `FY ${startYear}-${(startYear + 1).toString().slice(-2)}`;

    return {
      startDate: startStr,
      endDate: endStr,
      label,
      startYear,
    };
  }, [currentFyStartYear, selectedFyFilter]);

  // Filter bills belonging to the selected FY
  const fyBills = useMemo(() => {
    return bills.filter((b) => {
      if (b.isHistorical) return false;
      if (!b.date) return false;
      const bDate = b.date.slice(0, 10);

      if (selectedFyFilter === 'all_time') return true;
      if (fyRange.startDate && bDate < fyRange.startDate) return false;
      if (fyRange.endDate && bDate > fyRange.endDate) return false;

      return true;
    });
  }, [bills, selectedFyFilter, fyRange]);

  // Metrics computation for selected FY
  const fyMetrics = useMemo(() => {
    let totalRevenue = 0;
    let totalCost = 0;
    let cumulativeProfit = 0;
    let totalPaidCollected = 0;

    fyBills.forEach((b) => {
      const sale = b.totalSaleAmount || b.subtotalSale || 0;
      const cost = b.totalCostAmount || b.subtotalCost || 0;
      const profit = typeof b.netProfit === 'number' ? b.netProfit : sale - cost;

      totalRevenue += sale;
      totalCost += cost;
      cumulativeProfit += profit;
      totalPaidCollected += b.customerPaidAmount || 0;
    });

    const cumulativeMarginPercent = totalRevenue > 0 ? (cumulativeProfit / totalRevenue) * 100 : 0;
    const progressPercent = annualTarget > 0 ? (cumulativeProfit / annualTarget) * 100 : 0;
    const remainingProfitNeeded = Math.max(0, annualTarget - cumulativeProfit);

    // Calculate months remaining in FY (if current FY selected)
    const now = new Date();
    const currentMonth = now.getMonth(); // 0 = Jan, 3 = Apr, 11 = Dec
    // Months passed in FY starting April (3):
    // Apr=0, May=1, Jun=2, Jul=3, Aug=4, Sep=5, Oct=6, Nov=7, Dec=8, Jan=9, Feb=10, Mar=11
    let monthsPassedInFy = (currentMonth - 3 + 12) % 12 + 1; // 1 to 12
    if (monthsPassedInFy > 12) monthsPassedInFy = 12;
    const remainingMonthsInFy = Math.max(1, 12 - monthsPassedInFy);

    const requiredMonthlyProfitPace = remainingProfitNeeded / remainingMonthsInFy;
    const avgProfitPerBill = fyBills.length > 0 ? cumulativeProfit / fyBills.length : 0;

    // Top Profitable Customer in FY
    const customerProfits: Record<string, number> = {};
    fyBills.forEach((b) => {
      const p = typeof b.netProfit === 'number' ? b.netProfit : (b.totalSaleAmount || 0) - (b.totalCostAmount || 0);
      customerProfits[b.customerName] = (customerProfits[b.customerName] || 0) + p;
    });

    let topCustomer = '-';
    let topCustomerProfit = 0;
    Object.entries(customerProfits).forEach(([cName, pVal]) => {
      if (pVal > topCustomerProfit) {
        topCustomerProfit = pVal;
        topCustomer = cName;
      }
    });

    return {
      billCount: fyBills.length,
      totalRevenue,
      totalCost,
      cumulativeProfit,
      totalPaidCollected,
      cumulativeMarginPercent,
      progressPercent,
      remainingProfitNeeded,
      remainingMonthsInFy,
      requiredMonthlyProfitPace,
      avgProfitPerBill,
      topCustomer,
      topCustomerProfit,
    };
  }, [fyBills, annualTarget]);

  // Handle saving user defined annual profit target
  const handleSaveTarget = () => {
    const parsed = parseFloat(tempTargetInput);
    if (isNaN(parsed) || parsed <= 0) {
      alert('Please enter a valid positive profit target (e.g. 1000000 for ₹10 Lakhs).');
      return;
    }
    setAnnualTarget(parsed);
    setIsEditingTarget(false);
    showToast(`🎯 FY Annual Profit Goal updated to ${formatCurrency(parsed)}`);
  };

  const handleQuickSetPresetTarget = (val: number) => {
    setAnnualTarget(val);
    setIsEditingTarget(false);
    showToast(`🎯 Annual Profit Goal set to ${formatCurrency(val)}`);
  };

  // Status Badge Determination
  const statusInfo = useMemo(() => {
    const pct = fyMetrics.progressPercent;
    if (pct >= 100) {
      return {
        label: 'Annual Goal Achieved! 🎉',
        bg: 'bg-emerald-100 text-emerald-950 border-emerald-300',
        barGradient: 'from-emerald-500 via-teal-500 to-emerald-600',
        icon: Award,
        msg: `You have surpassed your FY annual profit target of ${formatCurrency(annualTarget)}!`,
      };
    }
    if (pct >= 75) {
      return {
        label: 'Strong Growth — 75%+ Reached 🚀',
        bg: 'bg-indigo-100 text-indigo-950 border-indigo-300',
        barGradient: 'from-indigo-600 via-blue-600 to-emerald-500',
        icon: Zap,
        msg: `In the home stretch! Only ${formatCurrency(fyMetrics.remainingProfitNeeded)} needed to hit 100%.`,
      };
    }
    if (pct >= 40) {
      return {
        label: 'On Pace 📈',
        bg: 'bg-amber-100 text-amber-950 border-amber-300',
        barGradient: 'from-amber-500 via-emerald-500 to-teal-600',
        icon: TrendingUp,
        msg: `Solid progress towards your annual ${formatCurrency(annualTarget)} profit goal.`,
      };
    }
    return {
      label: 'Target In Progress 📊',
      bg: 'bg-slate-100 text-slate-800 border-slate-300',
      barGradient: 'from-amber-500 to-indigo-600',
      icon: Target,
      msg: `Pacing towards annual target of ${formatCurrency(annualTarget)}. Keep logging invoices!`,
    };
  }, [fyMetrics.progressPercent, annualTarget, fyMetrics.remainingProfitNeeded]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden p-5 space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="bg-slate-900 text-emerald-300 font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-xl border border-emerald-500/50 flex items-center justify-between animate-fade-in">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMessage}</span>
          </span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Panel Header & FY Controls */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-2xl shadow-sm">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-slate-900 uppercase tracking-wider">
                FY Profit Target & Margin Summary
              </h3>
              <span className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${statusInfo.bg}`}>
                {statusInfo.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Cumulative profit margin across all bills for {fyRange.label} vs annual target goal
            </p>
          </div>
        </div>

        {/* Controls: FY Selector & Target Editor Trigger */}
        <div className="flex items-center gap-2.5 flex-wrap w-full lg:w-auto justify-start lg:justify-end">
          {/* FY Period Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setSelectedFyFilter('current_fy')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedFyFilter === 'current_fy'
                  ? 'bg-white text-emerald-950 shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Current FY ({currentFyStartYear}-{(currentFyStartYear + 1).toString().slice(-2)})
            </button>
            <button
              type="button"
              onClick={() => setSelectedFyFilter('prev_fy')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedFyFilter === 'prev_fy'
                  ? 'bg-white text-emerald-950 shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Prev FY ({currentFyStartYear - 1}-{currentFyStartYear.toString().slice(-2)})
            </button>
            <button
              type="button"
              onClick={() => setSelectedFyFilter('all_time')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                selectedFyFilter === 'all_time'
                  ? 'bg-white text-emerald-950 shadow-2xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Time
            </button>
          </div>

          {/* Edit Annual Target Goal Button */}
          <button
            type="button"
            onClick={() => {
              setTempTargetInput(annualTarget.toString());
              setIsEditingTarget(true);
            }}
            className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Target className="w-4 h-4 text-amber-400" />
            <span>Set Target Goal</span>
          </button>
        </div>
      </div>

      {/* Main KPI Feature Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Cumulative Profit Margin (%) - Highlighted */}
        <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white shadow-md space-y-2 relative overflow-hidden">
          <div className="absolute right-[-10px] top-[-10px] opacity-10">
            <PieChartIcon className="w-24 h-24 text-white" />
          </div>
          <div className="flex items-center justify-between text-xs text-emerald-300 font-extrabold uppercase tracking-wider">
            <span>Cumulative Profit Margin</span>
            <span className="bg-emerald-800/80 text-emerald-200 text-[10px] px-2 py-0.5 rounded-full border border-emerald-600/50">
              {fyMetrics.billCount} FY Bills
            </span>
          </div>

          <div className="text-3xl font-black text-emerald-300 flex items-baseline gap-1">
            <span>{fyMetrics.cumulativeMarginPercent.toFixed(1)}%</span>
            <span className="text-xs text-emerald-400/90 font-medium">overall margin</span>
          </div>

          <div className="pt-2 border-t border-emerald-800/60 text-[11px] text-emerald-100 flex items-center justify-between font-medium">
            <span>Cumulative Net Profit:</span>
            <strong className="text-white text-xs">{formatCurrency(fyMetrics.cumulativeProfit)}</strong>
          </div>
        </div>

        {/* Card 2: Annual Profit Target Goal */}
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-600 font-extrabold uppercase tracking-wider">
            <span>FY Profit Target Goal</span>
            <button
              type="button"
              onClick={() => {
                setTempTargetInput(annualTarget.toString());
                setIsEditingTarget(true);
              }}
              className="text-[10px] text-indigo-600 hover:text-indigo-800 underline font-black cursor-pointer"
            >
              Change Goal
            </button>
          </div>

          <div className="text-2xl font-black text-slate-900">{formatCurrency(annualTarget)}</div>

          <div className="pt-2 border-t border-slate-200/80 text-[11px] text-slate-600 flex items-center justify-between font-medium">
            <span>Target Achieved So Far:</span>
            <strong className="text-emerald-700 text-xs font-extrabold">
              {formatCurrency(fyMetrics.cumulativeProfit)} ({fyMetrics.progressPercent.toFixed(1)}%)
            </strong>
          </div>
        </div>

        {/* Card 3: Total FY Revenue */}
        <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 space-y-2">
          <div className="flex items-center justify-between text-xs text-indigo-900 font-extrabold uppercase tracking-wider">
            <span>Total FY Gross Sales</span>
            <ArrowUpRight className="w-4 h-4 text-indigo-600" />
          </div>

          <div className="text-2xl font-black text-indigo-950">{formatCurrency(fyMetrics.totalRevenue)}</div>

          <div className="pt-2 border-t border-indigo-100 text-[11px] text-slate-600 flex items-center justify-between font-medium">
            <span>Total Mfg Cost:</span>
            <strong className="text-slate-900 text-xs">{formatCurrency(fyMetrics.totalCost)}</strong>
          </div>
        </div>

        {/* Card 4: Remaining Goal / Monthly Pace Required */}
        <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-2">
          <div className="flex items-center justify-between text-xs text-amber-900 font-extrabold uppercase tracking-wider">
            <span>Goal Gap / Required Pace</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>

          <div className="text-2xl font-black text-amber-950">
            {fyMetrics.remainingProfitNeeded > 0
              ? formatCurrency(fyMetrics.remainingProfitNeeded)
              : '₹0 (Target Hit!)'}
          </div>

          <div className="pt-2 border-t border-amber-100 text-[11px] text-slate-600 flex items-center justify-between font-medium">
            <span>Required Monthly Pace:</span>
            <strong className="text-amber-900 text-xs font-bold">
              {fyMetrics.remainingProfitNeeded > 0
                ? `${formatCurrency(fyMetrics.requiredMonthlyProfitPace)}/mo`
                : 'Goal Surpassed'}
            </strong>
          </div>
        </div>
      </div>

      {/* Visual Indicator Progress Bar Section */}
      <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200/80 space-y-3">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-4 h-4 text-indigo-600 shrink-0" />
            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
              Annual Profit Goal Progress Indicator
            </h4>
          </div>

          <div className="flex items-center gap-3 text-xs font-extrabold text-slate-700">
            <span className="flex items-center gap-1 text-emerald-700">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block"></span>
              <span>Profit Earned: {formatCurrency(fyMetrics.cumulativeProfit)}</span>
            </span>
            <span className="text-slate-300">|</span>
            <span className="flex items-center gap-1 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block"></span>
              <span>Target Goal: {formatCurrency(annualTarget)}</span>
            </span>
          </div>
        </div>

        {/* Progress Bar Container with Benchmark Markers */}
        <div className="space-y-1.5">
          <div className="h-6 w-full bg-slate-200/80 rounded-xl p-1 relative overflow-hidden shadow-inner flex items-center">
            {/* Animated Gradient Fill Bar */}
            <div
              className={`h-full rounded-lg bg-gradient-to-r ${statusInfo.barGradient} transition-all duration-700 ease-out flex items-center justify-end pr-2 text-[10px] font-black text-white shadow-2xs`}
              style={{ width: `${Math.min(100, Math.max(8, fyMetrics.progressPercent))}%` }}
            >
              {fyMetrics.progressPercent >= 10 && `${fyMetrics.progressPercent.toFixed(1)}%`}
            </div>

            {/* Benchmark Milestone Markers */}
            <div className="absolute inset-0 pointer-events-none flex justify-between px-4 items-center opacity-30 text-[9px] font-extrabold text-slate-900">
              <span className="border-r border-slate-900/40 h-full pl-1">25%</span>
              <span className="border-r border-slate-900/40 h-full pl-1">50%</span>
              <span className="border-r border-slate-900/40 h-full pl-1">75%</span>
              <span className="pl-1">100%</span>
            </div>
          </div>

          {/* Progress Legend & Message */}
          <div className="flex items-center justify-between text-[11px] text-slate-600 font-medium pt-1">
            <span className="text-slate-700">
              <strong className="text-slate-900 font-extrabold">{fyMetrics.progressPercent.toFixed(1)}% Completed</strong>{' '}
              towards your annual FY profit target.
            </span>

            {fyMetrics.remainingProfitNeeded > 0 ? (
              <span className="text-amber-800 font-bold">
                Remaining Gap: {formatCurrency(fyMetrics.remainingProfitNeeded)} ({fyMetrics.remainingMonthsInFy} months left in FY)
              </span>
            ) : (
              <span className="text-emerald-700 font-bold">
                🎉 Surplus Profit: +{formatCurrency(fyMetrics.cumulativeProfit - annualTarget)} above target!
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Analytics Breakdown & Quick Insights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
        {/* Insight 1: Average Profit per Bill */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Avg Net Profit per Invoice
          </span>
          <div className="text-base font-black text-slate-900">
            {formatCurrency(fyMetrics.avgProfitPerBill)}
          </div>
          <p className="text-[10px] text-slate-500">
            Based on {fyMetrics.billCount} bills in {fyRange.label}
          </p>
        </div>

        {/* Insight 2: Top Profitable Customer */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Top Profitable Customer
          </span>
          <div className="text-base font-black text-emerald-800 truncate">
            {fyMetrics.topCustomer}
          </div>
          <p className="text-[10px] text-slate-500">
            Contributed {formatCurrency(fyMetrics.topCustomerProfit)} profit in FY
          </p>
        </div>

        {/* Insight 3: Cash Collection Ratio */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 text-xs space-y-1">
          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">
            Customer Payments Collected
          </span>
          <div className="text-base font-black text-indigo-900">
            {formatCurrency(fyMetrics.totalPaidCollected)}
          </div>
          <p className="text-[10px] text-slate-500">
            {fyMetrics.totalRevenue > 0
              ? `${((fyMetrics.totalPaidCollected / fyMetrics.totalRevenue) * 100).toFixed(1)}% of revenue collected`
              : '0%'}
          </p>
        </div>
      </div>

      {/* Edit Target Modal */}
      {isEditingTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-5 border border-slate-200 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-800 rounded-xl">
                  <Target className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Define Annual Profit Target Goal</h3>
                  <p className="text-xs text-slate-500">Set target for Financial Year ({fyRange.label})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditingTarget(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700">Target Annual Net Profit (₹) *</label>
                <input
                  type="number"
                  step="any"
                  value={tempTargetInput}
                  onChange={(e) => setTempTargetInput(e.target.value)}
                  placeholder="e.g. 1000000 for ₹10 Lakhs"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 font-extrabold text-base"
                />
              </div>

              {/* Quick Preset Buttons */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-500 text-[11px]">Quick Annual Target Presets:</label>
                <div className="grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickSetPresetTarget(500000)}
                    className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold rounded-xl text-center cursor-pointer transition-colors"
                  >
                    ₹5 Lakhs
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSetPresetTarget(1000000)}
                    className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold rounded-xl text-center cursor-pointer transition-colors"
                  >
                    ₹10 Lakhs
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSetPresetTarget(1500000)}
                    className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold rounded-xl text-center cursor-pointer transition-colors"
                  >
                    ₹15 Lakhs
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickSetPresetTarget(2500000)}
                    className="py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold rounded-xl text-center cursor-pointer transition-colors"
                  >
                    ₹25 Lakhs
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingTarget(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveTarget}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-xl transition-colors shadow-xs cursor-pointer"
                >
                  Save Target
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
