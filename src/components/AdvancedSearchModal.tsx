import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  Filter,
  X,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RotateCcw,
  SlidersHorizontal,
  Building2,
  MapPin,
  ReceiptIndianRupee,
  UserCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import { STANDARD_PRODUCT_CATEGORIES } from '../utils/categorySuggester';

interface AdvancedSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  paymentStatusFilter: string;
  setPaymentStatusFilter: (val: string) => void;
  orderStatusFilter?: string;
  setOrderStatusFilter?: (val: string) => void;
  startDate: string;
  setStartDate: (val: string) => void;
  endDate: string;
  setEndDate: (val: string) => void;
  activeDatePreset: string;
  applyDatePreset: (preset: 'all' | 'today' | 'this_week' | 'this_month' | 'last_month' | 'this_fy') => void;
  customerFilter: string;
  setCustomerFilter: (val: string) => void;
  partyNameFilter: string;
  setPartyNameFilter: (val: string) => void;
  taxFilter: string;
  setTaxFilter: (val: string) => void;
  locationFilter: string;
  setLocationFilter: (val: string) => void;
  availableCustomers: string[];
  availableParties: string[];
  availableLocations: string[];
  onResetFilters: () => void;
  activeFiltersCount: number;
}

export const AdvancedSearchModal: React.FC<AdvancedSearchModalProps> = ({
  isOpen,
  onClose,
  searchQuery,
  setSearchQuery,
  paymentStatusFilter,
  setPaymentStatusFilter,
  orderStatusFilter = 'all',
  setOrderStatusFilter,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  activeDatePreset,
  applyDatePreset,
  customerFilter,
  setCustomerFilter,
  partyNameFilter,
  setPartyNameFilter,
  taxFilter,
  setTaxFilter,
  locationFilter,
  setLocationFilter,
  availableCustomers,
  availableParties,
  availableLocations,
  onResetFilters,
  activeFiltersCount,
}) => {
  if (!isOpen) return null;

  const statusOptions = [
    { id: 'all', label: 'All Statuses', icon: Filter, color: 'bg-slate-100 text-slate-800 border-slate-300' },
    { id: 'payment_due', label: 'Payment Due (Balance > ₹0)', icon: AlertTriangle, color: 'bg-amber-50 text-amber-800 border-amber-300' },
    { id: 'fully_paid', label: 'Fully Paid (₹0 Due)', icon: CheckCircle2, color: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
    { id: 'partially_paid', label: 'Partially Paid', icon: Clock, color: 'bg-orange-50 text-orange-800 border-orange-300' },
    { id: 'unpaid', label: 'Unpaid Bills', icon: AlertTriangle, color: 'bg-rose-50 text-rose-800 border-rose-300' },
    { id: 'overdue', label: 'Overdue Receivables', icon: Clock, color: 'bg-red-50 text-red-900 border-red-300' },
  ];

  const datePresets = [
    { id: 'all', label: 'All Time' },
    { id: 'today', label: 'Today' },
    { id: 'this_week', label: 'This Week' },
    { id: 'this_month', label: 'This Month' },
    { id: 'last_month', label: 'Last Month' },
    { id: 'this_fy', label: 'This Financial Year' },
  ];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-[#E5DFD5] my-6"
        >
          {/* MODAL HEADER */}
          <div className="bg-[#FAF8F5] text-stone-800 p-4 sm:p-5 flex items-center justify-between border-b border-[#E5DFD5]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 text-amber-700 rounded-xl border border-amber-300">
                <SlidersHorizontal className="w-5 h-5 text-amber-700" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black tracking-tight text-stone-900">
                    Advanced Search & Filters
                  </h3>
                  {activeFiltersCount > 0 && (
                    <span className="px-2 py-0.5 bg-stone-800 text-white font-extrabold text-[11px] rounded-full">
                      {activeFiltersCount} Active
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Filter bills simultaneously by customer, status, date range, and location
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* MODAL BODY */}
          <div className="p-5 space-y-6 max-h-[75vh] overflow-y-auto">
            {/* 1. Customer Name or Bill Keyword Search */}
            <div className="space-y-1.5">
              <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <Search className="w-4 h-4 text-indigo-600" />
                <span>Search Customer, Bill # or Keyword</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Type customer name, bill # (e.g. GST/26-27/001), item, city..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-bold text-slate-900 placeholder:text-slate-400"
                />
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Product Category Filter Chips */}
              <div className="pt-1.5 space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                  <Tag className="w-3 h-3 text-purple-600" />
                  <span>Filter by Product Category:</span>
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {STANDARD_PRODUCT_CATEGORIES.map((cat) => {
                    const isActive = searchQuery.toLowerCase().includes(cat.toLowerCase());
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          if (isActive) {
                            setSearchQuery('');
                          } else {
                            setSearchQuery(cat);
                          }
                        }}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-md border transition-all cursor-pointer ${
                          isActive
                            ? 'bg-purple-600 text-white border-purple-600 shadow-2xs'
                            : 'bg-slate-100 hover:bg-purple-50 text-slate-700 hover:text-purple-900 border-slate-200 hover:border-purple-200'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2. Payment Status Selection */}
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Payment & Bill Status</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {statusOptions.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = paymentStatusFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentStatusFilter(opt.id)}
                      className={`p-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-between text-left ${
                        isSelected
                          ? 'bg-stone-800 text-white border-stone-800 shadow-sm'
                          : `${opt.color} hover:opacity-90`
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-indigo-400' : ''}`} />
                        <span>{opt.label}</span>
                      </span>
                      {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Order Production & Dispatch Status Selection */}
            {setOrderStatusFilter && (
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Filter className="w-4 h-4 text-blue-600" />
                  <span>Order Production & Dispatch Status</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold">
                  {[
                    { id: 'all', label: '📦 All Statuses' },
                    { id: 'pending_or_in_production', label: '🏭 Pending & In Prod' },
                    { id: 'pending', label: '⏳ Pending' },
                    { id: 'in_production', label: '⚙️ In Production' },
                    { id: 'dispatched', label: '🚚 Dispatched' },
                    { id: 'delivered', label: '📫 Delivered' },
                    { id: 'completed', label: '✅ Completed' },
                    { id: 'cancelled', label: '❌ Cancelled' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setOrderStatusFilter(st.id)}
                      className={`p-2 rounded-xl border text-xs font-extrabold transition-all cursor-pointer text-center ${
                        orderStatusFilter === st.id
                          ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Date Range Selection */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200/90">
              <label className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span>Date Range Filter</span>
                </span>
                {activeDatePreset !== 'all' && (
                  <span className="text-[10px] text-indigo-600 font-extrabold bg-indigo-100 px-2 py-0.5 rounded-full">
                    Preset: {activeDatePreset.replace('_', ' ').toUpperCase()}
                  </span>
                )}
              </label>

              {/* Presets */}
              <div className="flex flex-wrap gap-1.5">
                {datePresets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyDatePreset(preset.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                      activeDatePreset === preset.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs font-black'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Custom Date Picker Inputs */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">From Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase mb-1">To Date</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* 4. Additional Secondary Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Specific Customer Select */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1 flex items-center gap-1">
                  <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Specific Customer</span>
                </label>
                <select
                  value={customerFilter}
                  onChange={(e) => setCustomerFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                >
                  <option value="all">All Customers ({availableCustomers.length})</option>
                  {availableCustomers.map((c) => (
                    <option key={c} value={c}>
                      👤 {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* City / Location Select */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-rose-600" />
                  <span>City / Location</span>
                </label>
                <select
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                >
                  <option value="all">All Locations ({availableLocations.length})</option>
                  {availableLocations.map((loc) => (
                    <option key={loc} value={loc}>
                      📍 {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* MODAL FOOTER */}
          <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-2.5 text-xs font-extrabold text-slate-700 hover:text-slate-900 hover:bg-slate-200/70 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4 text-slate-500" />
              <span>Reset All Filters</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 text-xs font-black bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-indigo-200" />
              <span>Apply Filters</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
