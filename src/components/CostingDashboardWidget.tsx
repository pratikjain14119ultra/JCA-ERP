import React, { useState, useEffect, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  Database,
  TrendingUp,
  RefreshCw,
  Layers,
  Sparkles,
  ArrowUpRight,
  Filter,
  BarChart3,
  SlidersHorizontal,
  DollarSign,
  Package,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  queryItemProfitMarginTrends,
  ItemProfitTrend,
  queryContractProfitabilityTrends,
  ContractProfitabilityRecord,
  queryDatabase,
} from '../utils/database';
import { formatCurrency } from '../utils/formatters';

interface Props {
  onOpenSqliteHub?: () => void;
  onOpenMigrateModal?: () => void;
  className?: string;
}

export const CostingDashboardWidget: React.FC<Props> = ({
  onOpenSqliteHub,
  onOpenMigrateModal,
  className = '',
}) => {
  const [data, setData] = useState<ItemProfitTrend[]>([]);
  const [contractTrends, setContractTrends] = useState<ContractProfitabilityRecord[]>([]);
  const [selectedContractCustomer, setSelectedContractCustomer] = useState<string>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [queryDuration, setQueryDuration] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'margin_profit' | 'rates' | 'profit_bar' | 'contract_drilldown'>('margin_profit');
  const [selectedMaterial, setSelectedMaterial] = useState<string>('all');
  const [itemLimit, setItemLimit] = useState<number>(10);
  const [lastRefreshed, setLastRefreshed] = useState<string>('');

  const fetchCostingData = async () => {
    setIsLoading(true);
    setError(null);
    const start = performance.now();
    try {
      const [trends, contracts] = await Promise.all([
        queryItemProfitMarginTrends(itemLimit),
        queryContractProfitabilityTrends(selectedContractCustomer),
      ]);
      const duration = Math.round(performance.now() - start);
      setQueryDuration(duration);
      setData(trends);
      setContractTrends(contracts);
      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (err: any) {
      console.error('Error fetching SQLite costing trends:', err);
      setError(err.message || 'Failed to query SQLite database');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCostingData();
  }, [itemLimit, selectedContractCustomer]);

  // Extract available material types for filtering
  const materialTypes = useMemo(() => {
    const set = new Set<string>();
    data.forEach((d) => {
      if (d.material_type && d.material_type.trim()) {
        set.add(d.material_type.trim());
      }
    });
    return Array.from(set);
  }, [data]);

  // Filtered dataset for chart
  const chartData = useMemo(() => {
    let filtered = data;
    if (selectedMaterial !== 'all') {
      filtered = filtered.filter((d) => d.material_type === selectedMaterial);
    }
    return filtered.map((d) => ({
      name: d.description.length > 18 ? `${d.description.slice(0, 16)}…` : d.description,
      fullName: d.description,
      material: d.material_type,
      profitMargin: Number(d.profit_margin_percent.toFixed(1)),
      profitAmount: Math.round(d.total_profit),
      revenue: Math.round(d.total_revenue),
      cost: Math.round(d.total_cost),
      buyRate: Number(d.avg_buy_rate.toFixed(1)),
      sellRate: Number(d.avg_sell_rate.toFixed(1)),
      orderCount: d.total_orders,
      soldQty: d.total_sold_qty,
    }));
  }, [data, selectedMaterial]);

  // Key KPI calculations
  const kpis = useMemo(() => {
    if (chartData.length === 0) {
      return {
        totalProfit: 0,
        avgMargin: 0,
        topItem: 'N/A',
        topMarginItem: 'N/A',
        totalRevenue: 0,
      };
    }
    const totalProfit = chartData.reduce((acc, d) => acc + d.profitAmount, 0);
    const totalRevenue = chartData.reduce((acc, d) => acc + d.revenue, 0);
    const avgMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

    const sortedByProfit = [...chartData].sort((a, b) => b.profitAmount - a.profitAmount);
    const sortedByMargin = [...chartData].sort((a, b) => b.profitMargin - a.profitMargin);

    return {
      totalProfit,
      totalRevenue,
      avgMargin: Number(avgMargin.toFixed(1)),
      topItem: sortedByProfit[0]?.fullName || 'N/A',
      topMarginItem: `${sortedByMargin[0]?.fullName} (${sortedByMargin[0]?.profitMargin}%)`,
    };
  }, [chartData]);

  // Unique customers with contract data for drill-down selector
  const availableContractCustomers = useMemo(() => {
    const map = new Map<string, number>();
    contractTrends.forEach((c) => {
      map.set(c.customerName, (map.get(c.customerName) || 0) + c.customerSale);
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [contractTrends]);

  // Contract trends chart data
  const contractChartData = useMemo(() => {
    return contractTrends.map((c) => ({
      name: `${c.month.slice(2)} (${c.customerName.length > 12 ? c.customerName.slice(0, 10) + '…' : c.customerName})`,
      month: c.month,
      customer: c.customerName,
      contractName: c.contractName,
      mfgCost: Math.round(c.manufacturerCost),
      custSale: Math.round(c.customerSale),
      grossProfit: Math.round(c.grossProfit),
      marginPercent: Number(c.profitMarginPercent.toFixed(1)),
      orderCount: c.billCount,
      qty: Math.round(c.totalQuantity),
    }));
  }, [contractTrends]);

  // Contract drill-down KPIs
  const contractKpis = useMemo(() => {
    const totalSale = contractTrends.reduce((acc, c) => acc + c.customerSale, 0);
    const totalCost = contractTrends.reduce((acc, c) => acc + c.manufacturerCost, 0);
    const totalProfit = contractTrends.reduce((acc, c) => acc + c.grossProfit, 0);
    const avgMargin = totalSale > 0 ? (totalProfit / totalSale) * 100 : 0;
    return {
      totalSale: Math.round(totalSale),
      totalCost: Math.round(totalCost),
      totalProfit: Math.round(totalProfit),
      avgMargin: Number(avgMargin.toFixed(1)),
      activeContractsCount: contractTrends.length,
    };
  }, [contractTrends]);

  return (
    <div
      id="costing-dashboard-widget"
      className={`bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 transition-all ${className}`}
    >
      {/* Header section with SQLite status badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200/60 shadow-xs">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-black text-slate-900 text-base tracking-tight">
                Packaging Bill Costing & Profit Margin Trends
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100/80 text-emerald-800 border border-emerald-200 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                SQLite Relational Query ({queryDuration}ms)
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time aggregation from normalized <code className="text-slate-700 font-semibold font-mono">items</code> and{' '}
              <code className="text-slate-700 font-semibold font-mono">bills</code> tables
            </p>
          </div>
        </div>

        {/* Action buttons & controls */}
        <div className="flex items-center gap-2 flex-wrap self-end sm:self-center">
          {/* View mode buttons */}
          <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('margin_profit')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                viewMode === 'margin_profit'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Margin & Profit
            </button>
            <button
              type="button"
              onClick={() => setViewMode('rates')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                viewMode === 'rates'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Buy vs Sell Rate
            </button>
            <button
              type="button"
              onClick={() => setViewMode('profit_bar')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                viewMode === 'profit_bar'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gross Profit
            </button>
            <button
              type="button"
              id="view-contract-drilldown-btn"
              onClick={() => setViewMode('contract_drilldown')}
              className={`px-2.5 py-1 rounded-md transition-all cursor-pointer flex items-center gap-1 ${
                viewMode === 'contract_drilldown'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-amber-700 hover:text-amber-900'
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              <span>Cost vs Sale Trends</span>
            </button>
          </div>

          {/* Refresh SQLite query button */}
          <button
            type="button"
            onClick={fetchCostingData}
            disabled={isLoading}
            className="p-1.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            title={`Refresh SQL query (Last: ${lastRefreshed || 'Just now'})`}
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
          </button>

          {onOpenSqliteHub && (
            <button
              type="button"
              onClick={onOpenSqliteHub}
              className="px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-50 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs border border-stone-700"
            >
              <Database className="w-3.5 h-3.5 text-emerald-400" />
              <span>Full SQL Hub</span>
            </button>
          )}

          {onOpenMigrateModal && (
            <button
              type="button"
              onClick={onOpenMigrateModal}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-200" />
              <span>Migrate JSON</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Cards Row */}
      {viewMode === 'contract_drilldown' ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-4">
          <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">
              Contract Profit Margin
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-amber-900">{contractKpis.avgMargin}%</span>
              <span className="text-[11px] text-amber-700/80 font-medium">overall contract yield</span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Retained Gross Profit
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-emerald-700">{formatCurrency(contractKpis.totalProfit)}</span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Total Customer Invoiced
            </span>
            <div className="mt-1 truncate font-bold text-blue-700 text-base">
              {formatCurrency(contractKpis.totalSale)}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Manufacturer Procurement Outlay
            </span>
            <div className="mt-1 truncate font-bold text-rose-700 text-base">
              {formatCurrency(contractKpis.totalCost)}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 my-4">
          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Queried Gross Margin
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-emerald-700">{kpis.avgMargin}%</span>
              <span className="text-[11px] text-slate-500 font-medium">overall weighted</span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Total Item Profit
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-xl font-black text-slate-900">{formatCurrency(kpis.totalProfit)}</span>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Top Profit Driver
            </span>
            <div className="mt-1 truncate font-bold text-slate-900 text-sm" title={kpis.topItem}>
              {kpis.topItem}
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
              Highest Margin Item
            </span>
            <div className="mt-1 truncate font-bold text-indigo-700 text-sm" title={kpis.topMarginItem}>
              {kpis.topMarginItem}
            </div>
          </div>
        </div>
      )}

      {/* Filters and Chart Settings */}
      <div className="flex items-center justify-between gap-3 text-xs mb-3 flex-wrap">
        {viewMode === 'contract_drilldown' ? (
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-amber-600" />
            <span className="font-bold text-slate-700">Contract / Client Drill-Down:</span>
            <select
              id="contract-customer-select"
              value={selectedContractCustomer}
              onChange={(e) => setSelectedContractCustomer(e.target.value)}
              className="px-2.5 py-1 bg-white border border-slate-300 rounded-md font-semibold text-slate-800 text-xs focus:ring-2 focus:ring-amber-500 outline-none shadow-2xs"
            >
              <option value="all">All Recurring Contracts ({availableContractCustomers.length} clients)</option>
              {availableContractCustomers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-bold text-slate-600">Filter Material:</span>
            <select
              value={selectedMaterial}
              onChange={(e) => setSelectedMaterial(e.target.value)}
              className="px-2 py-1 bg-white border border-slate-300 rounded-md font-medium text-slate-700 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
            >
              <option value="all">All Materials ({data.length} items)</option>
              {materialTypes.map((mat) => (
                <option key={mat} value={mat}>
                  {mat}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-2">
          {viewMode !== 'contract_drilldown' ? (
            <>
              <span className="font-bold text-slate-600">Display Limit:</span>
              <div className="inline-flex rounded-md border border-slate-300 overflow-hidden font-medium">
                {[6, 10, 15].map((lim) => (
                  <button
                    key={lim}
                    type="button"
                    onClick={() => setItemLimit(lim)}
                    className={`px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                      itemLimit === lim ? 'bg-slate-800 text-white font-bold' : 'bg-white text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Top {lim}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <span className="text-[11px] text-slate-500 font-medium">
              Showing monthly billing cohorts from SQLite database
            </span>
          )}
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="w-full h-72 sm:h-80">
        {isLoading ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
            <RefreshCw className="w-6 h-6 animate-spin text-emerald-600 mb-2" />
            <p className="text-xs font-bold text-slate-600">Executing relational costing queries against SQLite…</p>
          </div>
        ) : error ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-rose-50/50 rounded-xl border border-dashed border-rose-200 p-4 text-center">
            <AlertCircle className="w-6 h-6 text-rose-600 mb-2" />
            <p className="text-xs font-bold text-rose-800">{error}</p>
            <button
              type="button"
              onClick={fetchCostingData}
              className="mt-3 px-3 py-1 bg-rose-600 text-white text-xs font-bold rounded-lg hover:bg-rose-700 transition-colors"
            >
              Retry SQL Query
            </button>
          </div>
        ) : chartData.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 rounded-xl border border-dashed border-slate-200 p-6 text-center">
            <Package className="w-8 h-8 text-slate-400 mb-2" />
            <p className="text-sm font-bold text-slate-700">No packaging items found in SQLite</p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              Click &quot;Migrate JSON&quot; or sync your bills to populate the relational <code className="font-mono">items</code> table.
            </p>
            {onOpenMigrateModal && (
              <button
                type="button"
                onClick={onOpenMigrateModal}
                className="mt-3 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-all shadow-xs cursor-pointer"
              >
                Trigger SQLite Migration Now
              </button>
            )}
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {viewMode === 'contract_drilldown' ? (
              <ComposedChart data={contractChartData} margin={{ top: 10, right: 20, left: 10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                  height={50}
                />
                <YAxis
                  yAxisId="left"
                  orientation="left"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#9333ea', fontWeight: 600 }}
                  tickFormatter={(v) => `${v}%`}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#FAF8F5] text-stone-900 p-3 rounded-xl shadow-xl text-xs border border-[#DFD8CC] space-y-1">
                          <p className="font-bold text-amber-800 text-sm">{d.customer}</p>
                          <p className="text-stone-600 font-medium">Cohort: {d.month} ({d.contractName})</p>
                          <div className="border-t border-[#DFD8CC] pt-1 my-1 space-y-1">
                            <p className="flex justify-between gap-4">
                              <span className="text-blue-700">Customer Sale (Invoiced):</span>
                              <span className="font-bold text-stone-900">{formatCurrency(d.custSale)}</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-amber-800">Manufacturer Cost (Outlay):</span>
                              <span className="font-bold text-stone-900">{formatCurrency(d.mfgCost)}</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-emerald-700">Net Retained Profit:</span>
                              <span className="font-bold text-emerald-800">{formatCurrency(d.grossProfit)}</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-purple-700">Profit Margin:</span>
                              <span className="font-bold text-purple-800">{d.marginPercent}%</span>
                            </p>
                            <p className="flex justify-between gap-4 text-[11px] text-stone-500">
                              <span>Invoices in Cohort:</span>
                              <span>{d.orderCount} bills ({d.qty} units)</span>
                            </p>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar
                  yAxisId="left"
                  dataKey="mfgCost"
                  name="Manufacturer Cost (₹)"
                  fill="#d97706"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Bar
                  yAxisId="left"
                  dataKey="custSale"
                  name="Customer Sale (₹)"
                  fill="#2563eb"
                  radius={[4, 4, 0, 0]}
                  barSize={18}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="marginPercent"
                  name="Contract Margin (%)"
                  stroke="#9333ea"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#9333ea', strokeWidth: 2, stroke: '#fff' }}
                />
              </ComposedChart>
            ) : viewMode === 'margin_profit' ? (
              <ComposedChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                  height={50}
                />
                <YAxis
                  yAxisId="left"
                  orientation="left"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#059669', fontWeight: 600 }}
                  tickFormatter={(v) => `${v}%`}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#FAF8F5] text-stone-900 p-3 rounded-xl shadow-xl text-xs border border-[#DFD8CC] space-y-1">
                          <p className="font-bold text-emerald-800 text-sm">{d.fullName}</p>
                          <p className="text-stone-600">Material: <span className="font-semibold text-stone-900">{d.material}</span></p>
                          <div className="border-t border-[#DFD8CC] pt-1 my-1">
                            <p className="flex justify-between gap-4">
                              <span className="text-stone-500">Profit Margin:</span>
                              <span className="font-bold text-emerald-800">{d.profitMargin}%</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-stone-500">Gross Profit:</span>
                              <span className="font-bold text-stone-900">{formatCurrency(d.profitAmount)}</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-stone-500">Sales Turnover:</span>
                              <span className="font-bold text-stone-900">{formatCurrency(d.revenue)}</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-stone-500">Orders Analyzed:</span>
                              <span className="font-bold text-amber-800">{d.orderCount}</span>
                            </p>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar
                  yAxisId="left"
                  dataKey="profitAmount"
                  name="Gross Profit (₹)"
                  fill="#059669"
                  radius={[6, 6, 0, 0]}
                  barSize={24}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="profitMargin"
                  name="Profit Margin (%)"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#4f46e5', strokeWidth: 2, stroke: '#fff' }}
                />
              </ComposedChart>
            ) : viewMode === 'rates' ? (
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                  height={50}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => `₹${v}`}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      const spread = d.sellRate - d.buyRate;
                      return (
                        <div className="bg-[#FAF8F5] text-stone-900 p-3 rounded-xl shadow-xl text-xs border border-[#DFD8CC] space-y-1">
                          <p className="font-bold text-emerald-800">{d.fullName}</p>
                          <div className="border-t border-[#DFD8CC] pt-1 my-1 space-y-0.5">
                            <p className="flex justify-between gap-4">
                              <span className="text-stone-500">Procurement (Buy) Rate:</span>
                              <span className="font-bold text-amber-800">₹{d.buyRate}</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-stone-500">Selling Rate:</span>
                              <span className="font-bold text-emerald-800">₹{d.sellRate}</span>
                            </p>
                            <p className="flex justify-between gap-4">
                              <span className="text-stone-500">Rate Spread / Gain:</span>
                              <span className="font-bold text-stone-900">₹{spread.toFixed(2)}</span>
                            </p>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar dataKey="buyRate" name="Avg Procurement Rate (₹)" fill="#d97706" radius={[4, 4, 0, 0]} />
                <Bar dataKey="sellRate" name="Avg Sale Rate (₹)" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                  height={50}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#475569' }}
                  tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(val: any) => [formatCurrency(Number(val)), 'Gross Profit']}
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', border: 'none', color: '#fff' }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                <Bar dataKey="profitAmount" name="Gross Profit (₹)" fill="#0d9488" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.profitMargin > 15 ? '#059669' : entry.profitMargin > 8 ? '#0d9488' : '#e11d48'}
                    />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* Footer explanation note */}
      <div className="mt-3 pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 gap-2">
        <div className="flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Calculated via SQL grouping <code className="font-mono text-slate-700">GROUP BY description, material_type</code></span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-slate-400">Green: &gt;15% margin</span>
          <span className="text-slate-400">Teal: 8–15% margin</span>
          <span className="text-slate-400">Red: &lt;8% margin</span>
        </div>
      </div>
    </div>
  );
};
