import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  Cell,
  ComposedChart,
  Line,
  Area,
} from 'recharts';
import {
  TrendingUp,
  Clock,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  ArrowUpRight,
  Filter,
  Users,
  Search,
  Send,
  HelpCircle,
  ShieldCheck,
  IndianRupee,
  RefreshCw,
  Info,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

interface PredictiveCashFlowVisualizerProps {
  bills: Bill[];
  parties?: Party[];
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onSelectBill?: (bill: Bill) => void;
}

export const PredictiveCashFlowVisualizer: React.FC<PredictiveCashFlowVisualizerProps> = ({
  bills = [],
  parties = [],
  onOpenBulkWhatsApp,
  onSelectBill,
}) => {
  const [selectedHorizon, setSelectedHorizon] = useState<'all' | '7d' | '15d' | '30d' | '30d_plus'>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showInfo, setShowInfo] = useState(false);

  // 1. Calculate Historical Payment Reliability Score per Customer
  const customerReliabilityMap = useMemo(() => {
    // Map customerId -> { paidCount, onTimeCount, totalDelayDays, reliabilityScorePct }
    const map = new Map<string, {
      paidCount: number;
      onTimeCount: number;
      avgDelayDays: number;
      scorePct: number;
      riskTier: 'high' | 'medium' | 'low';
    }>();

    const stats: Record<string, { paid: number; onTime: number; delays: number[] }> = {};

    bills.forEach((b) => {
      if (!b.customerId) return;
      if (!stats[b.customerId]) {
        stats[b.customerId] = { paid: 0, onTime: 0, delays: [] };
      }

      if (b.customerPaymentStatus === 'fully_paid' && b.dueDate) {
        stats[b.customerId].paid += 1;
        const due = new Date(b.dueDate).getTime();
        const paidDate = b.updatedAt ? new Date(b.updatedAt).getTime() : due;
        const delayDays = Math.max(0, Math.round((paidDate - due) / (1000 * 60 * 60 * 24)));
        stats[b.customerId].delays.push(delayDays);
        if (delayDays <= 0) {
          stats[b.customerId].onTime += 1;
        }
      }
    });

    Object.entries(stats).forEach(([custKey, stat]) => {
      if (stat.paid === 0) {
        // Default historical benchmark if no paid history yet
        map.set(custKey, {
          paidCount: 0,
          onTimeCount: 0,
          avgDelayDays: 5,
          scorePct: 82, // Standard default probability
          riskTier: 'medium',
        });
      } else {
        const onTimeRate = stat.onTime / stat.paid;
        const avgDelay = stat.delays.reduce((a, b) => a + b, 0) / (stat.delays.length || 1);
        
        let scorePct = Math.round(onTimeRate * 100);
        if (avgDelay > 15) scorePct = Math.min(scorePct, 55);
        else if (avgDelay > 7) scorePct = Math.min(scorePct, 75);
        else scorePct = Math.max(scorePct, 80);

        let riskTier: 'high' | 'medium' | 'low' = 'medium';
        if (scorePct >= 85) riskTier = 'high'; // High reliability
        else if (scorePct >= 65) riskTier = 'medium';
        else riskTier = 'low'; // Low reliability (High delay risk)

        map.set(custKey, {
          paidCount: stat.paid,
          onTimeCount: stat.onTime,
          avgDelayDays: Math.round(avgDelay),
          scorePct,
          riskTier,
        });
      }
    });

    return map;
  }, [bills]);

  // 2. Forecast Analysis Engine: Group Pending Receivables into Horizons
  const forecastData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let h7Contractual = 0;
    let h7Expected = 0;
    let h15Contractual = 0;
    let h15Expected = 0;
    let h30Contractual = 0;
    let h30Expected = 0;
    let h30PlusContractual = 0;
    let h30PlusExpected = 0;

    const items: Array<{
      bill: Bill;
      horizonKey: '7d' | '15d' | '30d' | '30d_plus';
      horizonLabel: string;
      daysRemaining: number;
      contractualAmount: number;
      reliabilityPct: number;
      expectedAmount: number;
      riskTier: 'high' | 'medium' | 'low';
      projectedDateString: string;
    }> = [];

    bills.forEach((b) => {
      if (b.isHistorical) return;
      const balance = b.customerBalanceDue ?? 0;
      if (balance <= 0 || b.customerPaymentStatus === 'fully_paid') return;

      const dueDate = b.dueDate ? new Date(b.dueDate) : new Date(today.getTime() + 14 * 86400000);
      dueDate.setHours(0, 0, 0, 0);

      const diffTime = dueDate.getTime() - today.getTime();
      const daysRemaining = Math.round(diffTime / (1000 * 60 * 60 * 24));

      // Customer reliability
      const relInfo = b.customerId ? customerReliabilityMap.get(b.customerId) : null;
      const reliabilityPct = relInfo ? relInfo.scorePct : 82;
      const riskTier = relInfo ? relInfo.riskTier : 'medium';
      const avgDelayDays = relInfo ? relInfo.avgDelayDays : 3;

      // Predictive expected cash arrival probability
      const probFactor = Math.max(0.4, Math.min(1.0, reliabilityPct / 100));
      const expectedAmount = Math.round(balance * probFactor);

      // Projected payment date
      const projDate = new Date(dueDate.getTime() + avgDelayDays * 86400000);
      const projDateStr = formatDate(projDate.toISOString().split('T')[0]);

      let horizonKey: '7d' | '15d' | '30d' | '30d_plus' = '30d_plus';
      let horizonLabel = '31+ Days';

      if (daysRemaining <= 7) {
        horizonKey = '7d';
        horizonLabel = 'Next 7 Days';
        h7Contractual += balance;
        h7Expected += expectedAmount;
      } else if (daysRemaining <= 15) {
        horizonKey = '15d';
        horizonLabel = '8 - 15 Days';
        h15Contractual += balance;
        h15Expected += expectedAmount;
      } else if (daysRemaining <= 30) {
        horizonKey = '30d';
        horizonLabel = '16 - 30 Days';
        h30Contractual += balance;
        h30Expected += expectedAmount;
      } else {
        horizonKey = '30d_plus';
        horizonLabel = '31+ Days';
        h30PlusContractual += balance;
        h30PlusExpected += expectedAmount;
      }

      items.push({
        bill: b,
        horizonKey,
        horizonLabel,
        daysRemaining,
        contractualAmount: balance,
        reliabilityPct,
        expectedAmount,
        riskTier,
        projectedDateString: projDateStr,
      });
    });

    const chartBuckets = [
      {
        horizon: 'Next 7 Days',
        key: '7d',
        Contractual: h7Contractual,
        ExpectedInflow: h7Expected,
        AtRisk: h7Contractual - h7Expected,
      },
      {
        horizon: '8 - 15 Days',
        key: '15d',
        Contractual: h15Contractual,
        ExpectedInflow: h15Expected,
        AtRisk: h15Contractual - h15Expected,
      },
      {
        horizon: '16 - 30 Days',
        key: '30d',
        Contractual: h30Contractual,
        ExpectedInflow: h30Expected,
        AtRisk: h30Contractual - h30Expected,
      },
      {
        horizon: '31+ Days',
        key: '30d_plus',
        Contractual: h30PlusContractual,
        ExpectedInflow: h30PlusExpected,
        AtRisk: h30PlusContractual - h30PlusExpected,
      },
    ];

    const totalContractual = h7Contractual + h15Contractual + h30Contractual + h30PlusContractual;
    const totalExpected = h7Expected + h15Expected + h30Expected + h30PlusExpected;
    const overallRealizationRate = totalContractual > 0 ? Math.round((totalExpected / totalContractual) * 100) : 100;

    return {
      chartBuckets,
      items,
      h7Contractual,
      h7Expected,
      h15Contractual,
      h15Expected,
      h30Contractual,
      h30Expected,
      h30PlusContractual,
      h30PlusExpected,
      totalContractual,
      totalExpected,
      overallRealizationRate,
    };
  }, [bills, customerReliabilityMap]);

  // Filtered Items for schedule table
  const filteredScheduleItems = useMemo(() => {
    return forecastData.items.filter((item) => {
      if (selectedHorizon !== 'all' && item.horizonKey !== selectedHorizon) return false;
      if (riskFilter !== 'all' && item.riskTier !== riskFilter) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        item.bill.customerName.toLowerCase().includes(q) ||
        item.bill.billNumber.toLowerCase().includes(q) ||
        (item.bill.customerCity && item.bill.customerCity.toLowerCase().includes(q))
      );
    });
  }, [forecastData.items, selectedHorizon, riskFilter, searchQuery]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-indigo-700 text-white rounded-xl shadow-xs">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-extrabold text-slate-900 tracking-tight">
                Predictive Cash Flow Visualizer
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-50 text-indigo-700 border border-indigo-200">
                AI Forecast Engine
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Forecasts probabilistic liquid inflows based on due dates & customer payment history
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInfo(!showInfo)}
            className="p-1.5 text-slate-500 hover:text-slate-800 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors text-xs font-bold flex items-center gap-1 cursor-pointer"
            title="How Cash Flow Prediction Works"
          >
            <Info className="w-4 h-4 text-indigo-600" />
            <span className="hidden sm:inline">Model Specs</span>
          </button>
        </div>
      </div>

      {/* Info Banner Callout */}
      {showInfo && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-xl text-xs text-indigo-950 space-y-1.5"
        >
          <div className="flex items-center gap-1.5 font-bold text-indigo-900">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>How Predictive Cash Flow Forecasting Works:</span>
          </div>
          <p className="leading-relaxed text-slate-700 text-[11px]">
            1. <strong>Contractual Inflow</strong> represents raw sum of receivables due in each time window.<br />
            2. <strong>Expected Cash Inflow</strong> applies probability weighting derived from customer's historical payment timeliness, on-time settlement rate, and delay risk.<br />
            3. High reliability customers (&gt;85% on-time) yield near 100% expected inflow, whereas delinquent profiles apply probability haircuts to reflect expected payment delay.
          </p>
        </motion.div>
      )}

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: 7-Day Inflow */}
        <div className="p-3.5 bg-gradient-to-br from-emerald-50 to-teal-50/50 border border-emerald-200/80 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-emerald-800 text-[11px] font-bold">
            <span>Next 7 Days Cash</span>
            <Calendar className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-lg font-black text-emerald-900">
            {formatCurrency(forecastData.h7Expected)}
          </div>
          <div className="text-[10px] font-semibold text-emerald-700 flex items-center justify-between">
            <span>Contractual: {formatCurrency(forecastData.h7Contractual)}</span>
            <span className="font-extrabold bg-emerald-100 px-1.5 py-0.2 rounded">
              {forecastData.h7Contractual > 0
                ? `${Math.round((forecastData.h7Expected / forecastData.h7Contractual) * 100)}%`
                : '100%'}
            </span>
          </div>
        </div>

        {/* Card 2: 15-Day Inflow */}
        <div className="p-3.5 bg-gradient-to-br from-blue-50 to-indigo-50/50 border border-blue-200/80 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-blue-800 text-[11px] font-bold">
            <span>8-15 Days Cash</span>
            <Clock className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-lg font-black text-blue-900">
            {formatCurrency(forecastData.h15Expected)}
          </div>
          <div className="text-[10px] font-semibold text-blue-700 flex items-center justify-between">
            <span>Contractual: {formatCurrency(forecastData.h15Contractual)}</span>
            <span className="font-extrabold bg-blue-100 px-1.5 py-0.2 rounded">
              {forecastData.h15Contractual > 0
                ? `${Math.round((forecastData.h15Expected / forecastData.h15Contractual) * 100)}%`
                : '100%'}
            </span>
          </div>
        </div>

        {/* Card 3: 30-Day Total Projected Cash */}
        <div className="p-3.5 bg-gradient-to-br from-indigo-50 to-purple-50/50 border border-indigo-200/80 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-indigo-800 text-[11px] font-bold">
            <span>30-Day Total Inflow</span>
            <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-lg font-black text-indigo-950">
            {formatCurrency(forecastData.h7Expected + forecastData.h15Expected + forecastData.h30Expected)}
          </div>
          <div className="text-[10px] font-semibold text-indigo-700 flex items-center justify-between">
            <span>30d Contractual: {formatCurrency(forecastData.h7Contractual + forecastData.h15Contractual + forecastData.h30Contractual)}</span>
          </div>
        </div>

        {/* Card 4: Overall Realization Efficiency */}
        <div className="p-3.5 bg-gradient-to-br from-amber-50 to-orange-50/50 border border-amber-200/80 rounded-xl space-y-1">
          <div className="flex items-center justify-between text-amber-900 text-[11px] font-bold">
            <span>Predictive Efficiency</span>
            <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-lg font-black text-amber-950 flex items-center gap-1">
            <span>{forecastData.overallRealizationRate}%</span>
            <span className="text-xs text-amber-700 font-semibold">(Historical Realization)</span>
          </div>
          <div className="text-[10px] font-semibold text-amber-800">
            At-Risk Delay Volume: {formatCurrency(forecastData.totalContractual - forecastData.totalExpected)}
          </div>
        </div>
      </div>

      {/* Visual Chart Section */}
      <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-extrabold text-slate-800">
              Contractual Due vs Expected Cash Realization
            </h4>
            <span className="text-[10px] font-semibold text-slate-500">
              (Bar: Contractual Due Amount | Highlight: Probability-Weighted Cash)
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="flex items-center gap-1 text-indigo-700">
              <span className="w-3 h-3 rounded-xs bg-indigo-600 inline-block" /> Contractual Due
            </span>
            <span className="flex items-center gap-1 text-emerald-700">
              <span className="w-3 h-3 rounded-xs bg-emerald-500 inline-block" /> Expected Cash
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          {forecastData.totalContractual === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-400 text-xs font-semibold">
              No pending receivables to forecast. All client bills are settled!
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={forecastData.chartBuckets}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="horizon"
                  tick={{ fontSize: 11, fontWeight: 700, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(val) => `₹${val >= 100000 ? (val / 100000).toFixed(1) + 'L' : val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`}
                  tick={{ fontSize: 10, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                />
                <RechartsTooltip
                  formatter={(value: any, name: any) => [
                    formatCurrency(value || 0),
                    name === 'Contractual'
                      ? 'Gross Contractual Due'
                      : name === 'ExpectedInflow'
                      ? 'Expected Cash Realization'
                      : 'At-Risk Volume',
                  ]}
                  contentStyle={{
                    backgroundColor: '#0F172A',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    color: '#FFF',
                    fontSize: '12px',
                    fontWeight: 'bold',
                  }}
                />
                <Bar dataKey="Contractual" fill="#6366F1" radius={[6, 6, 0, 0]} name="Contractual" barSize={32} />
                <Bar dataKey="ExpectedInflow" fill="#10B981" radius={[6, 6, 0, 0]} name="ExpectedInflow" barSize={32} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Forecast Inflow Schedule Table & Controls */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-extrabold text-slate-900">
              Forecast Schedule ({filteredScheduleItems.length} Inflows)
            </h4>
            {selectedHorizon !== 'all' && (
              <span className="text-[10px] font-bold bg-indigo-100 text-indigo-900 px-2 py-0.5 rounded-md">
                Filtered: {selectedHorizon === '7d' ? 'Next 7 Days' : selectedHorizon === '15d' ? '8-15 Days' : selectedHorizon === '30d' ? '16-30 Days' : '31+ Days'}
              </span>
            )}
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter customer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Horizon Filter */}
            <select
              value={selectedHorizon}
              onChange={(e) => setSelectedHorizon(e.target.value as any)}
              className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-700 cursor-pointer"
            >
              <option value="all">All Horizons</option>
              <option value="7d">Next 7 Days</option>
              <option value="15d">8 - 15 Days</option>
              <option value="30d">16 - 30 Days</option>
              <option value="30d_plus">31+ Days</option>
            </select>

            {/* Risk Tier Filter */}
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value as any)}
              className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-700 cursor-pointer"
            >
              <option value="all">All Reliability Tiers</option>
              <option value="high">High Reliability (&gt;85%)</option>
              <option value="medium">Moderate Reliability (65-85%)</option>
              <option value="low">Low Reliability (&lt;65%)</option>
            </select>
          </div>
        </div>

        {/* Schedule Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Customer & Bill #</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3">Projected Payment</th>
                <th className="py-2.5 px-3">Contractual Due</th>
                <th className="py-2.5 px-3">Expected Cash</th>
                <th className="py-2.5 px-3">Reliability Rating</th>
                <th className="py-2.5 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredScheduleItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                    No matching forecast items found for selected filter
                  </td>
                </tr>
              ) : (
                filteredScheduleItems.map((item) => {
                  const { bill, daysRemaining, contractualAmount, expectedAmount, reliabilityPct, riskTier, projectedDateString } = item;

                  let riskBadge = 'bg-emerald-100 text-emerald-900 border-emerald-300';
                  let riskLabel = `${reliabilityPct}% High Confidence`;

                  if (riskTier === 'medium') {
                    riskBadge = 'bg-amber-100 text-amber-900 border-amber-300';
                    riskLabel = `${reliabilityPct}% Moderate`;
                  } else if (riskTier === 'low') {
                    riskBadge = 'bg-rose-100 text-rose-900 border-rose-300';
                    riskLabel = `${reliabilityPct}% Late Risk`;
                  }

                  return (
                    <tr
                      key={bill.id}
                      className="hover:bg-slate-50/80 transition-colors group cursor-pointer"
                      onClick={() => onSelectBill?.(bill)}
                    >
                      <td className="py-2.5 px-3 font-bold text-slate-900">
                        <div className="font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors">
                          {bill.customerName}
                        </div>
                        <div className="text-[10px] text-slate-500 font-medium">
                          Bill #{bill.billNumber} {bill.customerCity ? `• ${bill.customerCity}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 font-medium whitespace-nowrap">
                        {bill.dueDate ? formatDate(bill.dueDate) : '-'}
                        <span className="text-[10px] text-slate-400 block">
                          ({daysRemaining <= 0 ? 'Due Today/Past' : `${daysRemaining} days left`})
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-indigo-950 whitespace-nowrap">
                        {projectedDateString}
                      </td>
                      <td className="py-2.5 px-3 font-extrabold text-slate-900 whitespace-nowrap">
                        {formatCurrency(contractualAmount)}
                      </td>
                      <td className="py-2.5 px-3 font-black text-emerald-700 whitespace-nowrap">
                        {formatCurrency(expectedAmount)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${riskBadge}`}>
                          {riskLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {bill.customerWhatsapp && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const phone = bill.customerWhatsapp!.replace(/\D/g, '');
                              const msg = encodeURIComponent(
                                `Payment Notice: Gentle reminder for Bill #${bill.billNumber} of ${formatCurrency(
                                  contractualAmount
                                )} due on ${formatDate(bill.dueDate!)}. ${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}.`
                              );
                              window.open(`https://api.whatsapp.com/send?phone=${phone.startsWith('91') ? phone : '91' + phone}&text=${msg}`, '_blank');
                            }}
                            className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg border border-emerald-200 transition-colors inline-flex items-center gap-1 font-bold text-[11px] cursor-pointer"
                            title="WhatsApp Payment Notice"
                          >
                            <Send className="w-3 h-3 text-emerald-600" />
                            <span>WhatsApp</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
