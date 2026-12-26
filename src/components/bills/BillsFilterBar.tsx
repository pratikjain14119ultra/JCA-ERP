import React from 'react';
import { AlertTriangle, Calendar, ChevronDown, ChevronUp, Clock, HelpCircle, Percent, RotateCcw, SlidersHorizontal, X, Zap } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export interface BillsFilterBarProps {
  activeDatePreset: any;
  activeFiltersCount: any;
  agingBucketFilter: any;
  agingData: any;
  applyDatePreset: any;
  approachingDueBillsList: any;
  availableAllParties: any;
  availableCustomers: any;
  availableLocations: any;
  availableManufacturers: any;
  bills: any;
  customerFilter: any;
  endDate: any;
  filteredBills: any;
  handleClearAllFilters: any;
  isNonGstUnlocked: any;
  locationFilter: any;
  manufacturerFilter: any;
  orderStatusFilter: any;
  overdueBillsList: any;
  partyNameFilter: any;
  paymentDueCount: any;
  paymentDueTotal: any;
  paymentStatusFilter: any;
  profitMarginFilter: any;
  searchQuery: any;
  setActiveDatePreset: any;
  setAgingBucketFilter: any;
  setCustomerFilter: any;
  setEndDate: any;
  setLocationFilter: any;
  setManufacturerFilter: any;
  setOrderStatusFilter: any;
  setPartyNameFilter: any;
  setPaymentStatusFilter: any;
  setProfitMarginFilter: any;
  setSearchQuery: any;
  setShowAgingReport: any;
  setShowStatusLegend: any;
  setSortBy: any;
  setStartDate: any;
  setTaxFilter: any;
  showStatusLegend: any;
  sortBy: any;
  startDate: any;
  taxFilter: any;
  totalFilteredAmount: any;
  totalFilteredDue: any;
  totalFilteredPaid: any;
}

export const BillsFilterBar: React.FC<BillsFilterBarProps> = ({ activeDatePreset, activeFiltersCount, agingBucketFilter, agingData, applyDatePreset, approachingDueBillsList, availableAllParties, availableCustomers, availableLocations, availableManufacturers, bills, customerFilter, endDate, filteredBills, handleClearAllFilters, isNonGstUnlocked, locationFilter, manufacturerFilter, orderStatusFilter, overdueBillsList, partyNameFilter, paymentDueCount, paymentDueTotal, paymentStatusFilter, profitMarginFilter, searchQuery, setActiveDatePreset, setAgingBucketFilter, setCustomerFilter, setEndDate, setLocationFilter, setManufacturerFilter, setOrderStatusFilter, setPartyNameFilter, setPaymentStatusFilter, setProfitMarginFilter, setSearchQuery, setShowAgingReport, setShowStatusLegend, setSortBy, setStartDate, setTaxFilter, showStatusLegend, sortBy, startDate, taxFilter, totalFilteredAmount, totalFilteredDue, totalFilteredPaid }) => {
  return (
    <>
        <div className="pt-3 border-t border-[#E5DFD5] space-y-3">
          <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl shadow-xs border border-[#E5DFD5] space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#E5DFD5]">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-100 text-amber-800 rounded-lg border border-amber-200">
                  <Zap className="w-4 h-4 text-amber-700 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-extrabold text-xs text-stone-900 uppercase tracking-wider flex items-center gap-2">
                    <span>Quick Filter Toolbar</span>
                    <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
                      Workload Management
                    </span>
                  </h3>
                  <p className="text-[10px] text-stone-500">
                    Filter invoices instantly by status or time period to streamline payment collection and dispatch
                  </p>
                </div>
              </div>

              {(paymentStatusFilter !== 'all' || activeDatePreset !== 'all' || startDate !== '' || endDate !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setPaymentStatusFilter('all');
                    applyDatePreset('all');
                    setOrderStatusFilter('all');
                    setAgingBucketFilter('all');
                  }}
                  className="px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-rose-700 text-[11px] font-bold rounded-lg border border-[#DFD8CC] transition-all cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3 h-3 text-rose-600" />
                  <span>Clear Quick Filters</span>
                </button>
              )}
            </div>

            {/* Status Quick Filters Row */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500 block">
                Filter by Payment Status
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('all')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'all'
                      ? 'bg-stone-800 text-[#FAF8F5] border-stone-800 shadow-2xs font-extrabold'
                      : 'bg-white text-stone-700 border-[#DFD8CC] hover:bg-[#F5F2EB]'
                  }`}
                >
                  <span>All Bills</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-stone-200 text-stone-800 font-black">
                    {bills.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('unpaid')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'unpaid'
                      ? 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-400/40'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <span>🚨 Unpaid</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-200 text-rose-900 font-black">
                    {bills.filter((b) => b.customerPaymentStatus === 'unpaid' || ((b.customerPaidAmount || 0) === 0 && (b.customerBalanceDue || 0) > 0)).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter(paymentStatusFilter === 'overdue' ? 'all' : 'overdue')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'overdue'
                      ? 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-400/40 font-black'
                      : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  <span>⏰ Overdue</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-200 text-rose-900 font-black">
                    {overdueBillsList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter(paymentStatusFilter === 'due_soon' ? 'all' : 'due_soon')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'due_soon'
                      ? 'bg-amber-600 text-white border-amber-500 shadow-md ring-2 ring-amber-300/40 font-black'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>⏳ Due in 3 Days</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-200 text-amber-900 font-black">
                    {approachingDueBillsList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('payment_due')}
                  className={`px-3.5 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'payment_due'
                      ? 'bg-amber-600 text-white border-amber-500 shadow-md ring-2 ring-amber-300/40 font-black'
                      : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                  <span>⏳ Payment Due</span>
                  <span className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
                    paymentStatusFilter === 'payment_due' ? 'bg-amber-800 text-amber-100' : 'bg-amber-200 text-amber-900'
                  }`}>
                    {paymentDueCount} ({formatCurrency(paymentDueTotal)})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('partially_paid')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'partially_paid'
                      ? 'bg-orange-600 text-white border-orange-500 shadow-md ring-2 ring-orange-400/40'
                      : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
                  }`}
                >
                  <span>🌗 Partially Paid</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentStatusFilter('fully_paid')}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    paymentStatusFilter === 'fully_paid'
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-md ring-2 ring-emerald-400/40'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  }`}
                >
                  <span>✅ Fully Paid</span>
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-200 text-emerald-900 font-black">
                    {bills.filter((b) => b.customerPaymentStatus === 'fully_paid' || (b.customerBalanceDue || 0) <= 0).length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setOrderStatusFilter(orderStatusFilter === 'pending_or_in_production' ? 'all' : 'pending_or_in_production')}
                  className={`px-3.5 py-1.5 text-xs font-black rounded-xl border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    orderStatusFilter === 'pending_or_in_production'
                      ? 'bg-stone-800 text-[#FAF8F5] border-stone-800 shadow-md'
                      : 'bg-stone-50 text-stone-700 border-[#DFD8CC] hover:bg-[#F5F2EB]'
                  }`}
                  title="Filter bills with pending or in_production status for active production prioritization"
                >
                  <span>⚙️ Active Orders</span>
                  <span className={`px-2 py-0.2 rounded-full text-[10px] font-black ${
                    orderStatusFilter === 'pending_or_in_production' ? 'bg-stone-900 text-amber-200' : 'bg-stone-200 text-stone-800'
                  }`}>
                    {bills.filter((b) => b.orderStatus === 'pending' || b.orderStatus === 'in_production' || !b.orderStatus).length}
                  </span>
                </button>
              </div>
            </div>

            {/* Date Range Quick Filters Row */}
            <div className="space-y-1.5 pt-2 border-t border-[#E5DFD5]">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500 block">
                Filter by Date Range
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none flex-wrap sm:flex-nowrap">
                <div className="flex items-center bg-[#F5F2EB] border border-[#DFD8CC] p-1 rounded-xl gap-1 text-xs font-bold shrink-0">
                  <span className="px-2 text-stone-700 flex items-center gap-1 text-[11px]">
                    <Calendar className="w-3.5 h-3.5 text-amber-700" />
                    Quick Date:
                  </span>
                  {[
                    { id: 'all', label: 'All Time' },
                    { id: 'today', label: 'Today' },
                    { id: 'this_week', label: 'This Week' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'last_month', label: 'Last Month' },
                    { id: 'this_fy', label: 'This FY' },
                  ].map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyDatePreset(preset.id as any)}
                      className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer font-extrabold text-[11px] ${
                        activeDatePreset === preset.id
                          ? 'bg-amber-700 text-white shadow-xs'
                          : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Custom Date Bounds */}
                <div className="flex items-center gap-1.5 bg-[#F5F2EB] border border-[#DFD8CC] px-3 py-1 rounded-xl text-xs shrink-0">
                  <span className="text-[10px] font-bold text-stone-500 uppercase">From</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setActiveDatePreset('custom');
                    }}
                    className="bg-transparent text-stone-800 font-bold focus:outline-none cursor-pointer text-xs"
                  />
                  <span className="text-[10px] font-bold text-stone-500 uppercase">To</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setActiveDatePreset('custom');
                    }}
                    className="bg-transparent text-stone-800 font-bold focus:outline-none cursor-pointer text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Quick Aging Bucket Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none pt-2 border-t border-slate-100">
            <span className="text-[11px] font-black text-slate-500 flex items-center gap-1 shrink-0">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              Aging Bucket:
            </span>
            <button
              type="button"
              onClick={() => setAgingBucketFilter('all')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === 'all'
                  ? 'bg-stone-800 text-stone-100 border-stone-800 shadow-2xs'
                  : 'bg-[#FAF7F2] text-stone-700 border-[#DFD8CC] hover:bg-stone-200'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('0_30');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '0_30'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs font-black'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              🟢 0–30 Days ({agingData.buckets['0_30'].count})
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('31_60');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '31_60'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs font-black'
                  : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
              }`}
            >
              🟡 31–60 Days ({agingData.buckets['31_60'].count})
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('61_90');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '61_90'
                  ? 'bg-orange-600 text-white border-orange-600 shadow-2xs font-black'
                  : 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100'
              }`}
            >
              🟠 61–90 Days ({agingData.buckets['61_90'].count})
            </button>
            <button
              type="button"
              onClick={() => {
                setAgingBucketFilter('90_plus');
                setShowAgingReport(true);
              }}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
                agingBucketFilter === '90_plus'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-2xs font-black'
                  : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
              }`}
            >
              🔴 90+ Days ({agingData.buckets['90_plus'].count})
            </button>

            {/* Quick Profit Margin Performance Pills */}
            <span className="text-[11px] font-black text-slate-500 flex items-center gap-1 shrink-0 ml-2 pl-2 border-l border-slate-200">
              <Percent className="w-3.5 h-3.5 text-amber-600" />
              Margin Health:
            </span>
            <button
              type="button"
              onClick={() => setProfitMarginFilter(profitMarginFilter === 'below_target' ? 'all' : 'below_target')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                profitMarginFilter === 'below_target'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-2xs font-black'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
              }`}
              title="Filter low performing orders with profit margin under 15%"
            >
              <span>⚠️ Low Margin &lt;15%</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-amber-900/20">
                {bills.filter((b) => (b.profitMarginPercent || 0) < 15).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setProfitMarginFilter(profitMarginFilter === 'loss' ? 'all' : 'loss')}
              className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                profitMarginFilter === 'loss'
                  ? 'bg-rose-600 text-white border-rose-600 shadow-2xs font-black'
                  : 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100'
              }`}
              title="Filter loss-making orders with negative profit margin"
            >
              <span>🔻 Loss &lt;0%</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-rose-900/20">
                {bills.filter((b) => (b.profitMarginPercent || 0) < 0).length}
              </span>
            </button>
          </div>

          {/* Main Filter Controls Row */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Quick Date Presets */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-0.5 text-[11px] font-bold">
              <span className="px-2 text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                Date:
              </span>
              {[
                { id: 'all', label: 'All' },
                { id: 'today', label: 'Today' },
                { id: 'this_week', label: 'This Week' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'this_fy', label: 'This FY' },
              ].map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyDatePreset(preset.id as any)}
                  className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer font-extrabold ${
                    activeDatePreset === preset.id
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Custom Date Inputs */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-xl text-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase">From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setActiveDatePreset('custom');
                }}
                className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
              />
              <span className="text-[10px] font-bold text-slate-400 uppercase">To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setActiveDatePreset('custom');
                }}
                className="bg-transparent text-slate-800 font-bold focus:outline-none cursor-pointer"
              />
            </div>

            {/* Payment Status Multi-Filter */}
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                paymentStatusFilter !== 'all'
                  ? 'bg-amber-600 text-white border border-amber-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">💳 All Payment Statuses</option>
              <option value="payment_due">⚠️ Payment Due (Balance &gt; ₹0)</option>
              <option value="overdue">⏰ Overdue Receivables ({overdueBillsList.length})</option>
              <option value="due_soon">⏳ Due in 3 Days ({approachingDueBillsList.length})</option>
              <option value="unpaid">🚨 Unpaid Bills</option>
              <option value="partially_paid">⏳ Partially Paid</option>
              <option value="fully_paid">✅ Fully Paid (₹0 Due)</option>
            </select>

            {/* Order Production & Delivery Status Filter */}
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                orderStatusFilter !== 'all'
                  ? 'bg-blue-600 text-white border border-blue-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
              title="Filter by order status (e.g. pending, dispatched, delivered)"
            >
              <option value="all">📦 All Order Statuses</option>
              <option value="pending_or_in_production">🏭 Pending & In Production ({bills.filter((b) => b.orderStatus === 'pending' || b.orderStatus === 'in_production' || !b.orderStatus).length})</option>
              <option value="pending">⏳ Pending ({bills.filter((b) => b.orderStatus === 'pending' || !b.orderStatus).length})</option>
              <option value="in_production">⚙️ In Production ({bills.filter((b) => b.orderStatus === 'in_production').length})</option>
              <option value="dispatched">🚚 Dispatched ({bills.filter((b) => b.orderStatus === 'dispatched').length})</option>
              <option value="delivered">📫 Delivered ({bills.filter((b) => b.orderStatus === 'delivered').length})</option>
              <option value="completed">✅ Completed ({bills.filter((b) => b.orderStatus === 'completed').length})</option>
              <option value="cancelled">❌ Cancelled ({bills.filter((b) => b.orderStatus === 'cancelled').length})</option>
            </select>

            {/* Unified Party Filter */}
            <select
              value={partyNameFilter}
              onChange={(e) => setPartyNameFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                partyNameFilter !== 'all'
                  ? 'bg-purple-600 text-white border border-purple-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">🏢 All Parties ({availableAllParties.length})</option>
              {availableAllParties.map((p) => (
                <option key={p} value={p}>
                  🏢 {p}
                </option>
              ))}
            </select>

            {/* Customer Filter */}
            <select
              value={customerFilter}
              onChange={(e) => setCustomerFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                customerFilter !== 'all'
                  ? 'bg-indigo-600 text-white border border-indigo-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">👤 Customer: All ({availableCustomers.length})</option>
              {availableCustomers.map((cust) => (
                <option key={cust} value={cust}>
                  👤 {cust}
                </option>
              ))}
            </select>

            {/* Manufacturer Filter */}
            <select
              value={manufacturerFilter}
              onChange={(e) => setManufacturerFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                manufacturerFilter !== 'all'
                  ? 'bg-rose-600 text-white border border-rose-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              <option value="all">🏭 Mfg: All ({availableManufacturers.length})</option>
              {availableManufacturers.map((mfg) => (
                <option key={mfg} value={mfg}>
                  🏭 {mfg}
                </option>
              ))}
            </select>

            {/* Location Filter */}
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 font-medium cursor-pointer hover:bg-slate-100"
            >
              <option value="all">📍 All Cities</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  📍 {loc}
                </option>
              ))}
            </select>

            {/* Tax Type Filter */}
            <select
              value={taxFilter}
              onChange={(e) => setTaxFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-700 font-medium cursor-pointer hover:bg-slate-100"
            >
              <option value="all">📄 All Tax Types</option>
              <option value="gst">Customer GST Bills</option>
              {isNonGstUnlocked && (
                <option value="non_gst">Customer Non-GST Bills</option>
              )}
              <option value="qr">Manufacturer Direct QR / Cash</option>
            </select>

            {/* Profit Margin % Filter */}
            <select
              value={profitMarginFilter}
              onChange={(e) => setProfitMarginFilter(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 font-bold cursor-pointer transition-colors ${
                profitMarginFilter !== 'all'
                  ? 'bg-amber-600 text-white border border-amber-600 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
              title="Filter invoices by profit margin percentage to identify low-performing orders"
            >
              <option value="all">📊 Margin: All</option>
              <option value="loss">🔻 Loss / Negative (&lt; 0%)</option>
              <option value="low_margin">⚠️ Critical Low (&lt; 8%)</option>
              <option value="below_target">⚠️ Below Target (&lt; 15%)</option>
              <option value="healthy">🟢 Healthy (15% – 25%)</option>
              <option value="high_margin">💎 High Margin (&gt; 25%)</option>
            </select>

            {/* Sort Invoices Selector */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className={`px-3 py-1.5 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold cursor-pointer transition-colors ${
                sortBy !== 'date_desc'
                  ? 'bg-indigo-700 text-white border border-indigo-700 shadow-2xs'
                  : 'bg-slate-50 text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
              title="Sort invoices by date, profit margin percentage, profit amount, or sale amount"
            >
              <option value="date_desc">📅 Date: Newest First</option>
              <option value="date_asc">📅 Date: Oldest First</option>
              <option value="margin_asc">📉 Margin %: Lowest First (Low-Performing)</option>
              <option value="margin_desc">📈 Margin %: Highest First (Top Drivers)</option>
              <option value="profit_asc">📉 Net Profit: Lowest First</option>
              <option value="profit_desc">📈 Net Profit: Highest First</option>
              <option value="amount_desc">💰 Amount: High to Low</option>
              <option value="amount_asc">💰 Amount: Low to High</option>
            </select>

            {/* Status Legend Toggle Button */}
            <button
              type="button"
              onClick={() => setShowStatusLegend(!showStatusLegend)}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 border ${
                showStatusLegend
                  ? 'bg-slate-800 text-white border-slate-700 shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-200'
              }`}
              title="Toggle Status Legend & Color Indicator Panel"
            >
              <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
              <span>Status Legend</span>
              {showStatusLegend ? (
                <ChevronUp className="w-3.5 h-3.5 opacity-70" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              )}
            </button>

            {/* Clear All Filters Button */}
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={handleClearAllFilters}
                className="px-3 py-1.5 text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl transition-colors cursor-pointer flex items-center gap-1 border border-rose-200 ml-auto"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear Filters ({activeFiltersCount})</span>
              </button>
            )}
          </div>

          {/* Active Filter Tags */}
          {activeFiltersCount > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[11px]">
              <span className="font-extrabold text-slate-400 uppercase tracking-wider text-[10px]">
                Active Filters:
              </span>

              {searchQuery && (
                <span className="px-2.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-300 rounded-lg font-bold flex items-center gap-1">
                  Search: "{searchQuery}"
                  <button onClick={() => setSearchQuery('')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {(startDate || endDate) && (
                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-lg font-bold flex items-center gap-1">
                  Date: {startDate || 'Start'} ➔ {endDate || 'Today'}
                  <button onClick={() => applyDatePreset('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {paymentStatusFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-lg font-bold flex items-center gap-1">
                  Status: {paymentStatusFilter.replace('_', ' ').toUpperCase()}
                  <button onClick={() => setPaymentStatusFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {partyNameFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-purple-100 text-purple-900 border border-purple-300 rounded-lg font-bold flex items-center gap-1">
                  Party: {partyNameFilter}
                  <button onClick={() => setPartyNameFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {customerFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-lg font-bold flex items-center gap-1">
                  Customer: {customerFilter}
                  <button onClick={() => setCustomerFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {manufacturerFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-rose-100 text-rose-900 border border-rose-300 rounded-lg font-bold flex items-center gap-1">
                  Mfg: {manufacturerFilter}
                  <button onClick={() => setManufacturerFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {locationFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-slate-100 text-slate-800 border border-slate-300 rounded-lg font-bold flex items-center gap-1">
                  City: {locationFilter}
                  <button onClick={() => setLocationFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {profitMarginFilter !== 'all' && (
                <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-bold flex items-center gap-1">
                  Margin: {profitMarginFilter.replace('_', ' ').toUpperCase()}
                  <button onClick={() => setProfitMarginFilter('all')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}

              {sortBy !== 'date_desc' && (
                <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-900 border border-indigo-300 rounded-lg font-bold flex items-center gap-1">
                  Sort: {sortBy.replace('_', ' ').toUpperCase()}
                  <button onClick={() => setSortBy('date_desc')} className="hover:text-rose-600">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Filtered Summary Metrics Strip */}
          <div className="bg-[#FAF8F5] text-stone-800 p-3 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs border border-[#E5DFD5]">
            <div className="flex items-center gap-2 font-black">
              <SlidersHorizontal className="w-4 h-4 text-amber-700" />
              <span>
                Filtered Set ({filteredBills.length} of {bills.length} Bills)
              </span>
            </div>

            <div className="flex items-center gap-4 flex-wrap text-xs">
              <div>
                <span className="text-[10px] text-stone-500 block font-semibold uppercase">Total Sale Value</span>
                <span className="font-extrabold text-stone-900">{formatCurrency(totalFilteredAmount)}</span>
              </div>

              <div>
                <span className="text-[10px] text-stone-500 block font-semibold uppercase">Total Received</span>
                <span className="font-extrabold text-emerald-700">{formatCurrency(totalFilteredPaid)}</span>
              </div>

              <div>
                <span className="text-[10px] text-stone-500 block font-semibold uppercase">Outstanding Due</span>
                <span className="font-extrabold text-rose-700">{formatCurrency(totalFilteredDue)}</span>
              </div>
            </div>
          </div>
        </div>
    </>
  );
};
