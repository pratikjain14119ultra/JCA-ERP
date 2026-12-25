import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bill, OrderStatus } from '../types';
import { formatDate, formatCurrency } from '../utils/formatters';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Factory,
  MessageSquare,
  ChevronRight,
  Search,
  Filter,
  Package,
  Truck,
  Layers,
  Calendar,
  Sparkles,
  ArrowRight,
  Copy,
  Check,
  FileCode,
  MapPin,
  ExternalLink,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

interface Props {
  bills: Bill[];
  onSelectBill: (bill: Bill) => void;
  onUpdateOrderStatus?: (billId: string, status: OrderStatus) => void;
  onNavigateTab?: (tab: string) => void;
  onNewBill?: () => void;
}

export const OrderTimelineWidget: React.FC<Props> = ({
  bills,
  onSelectBill,
  onUpdateOrderStatus,
  onNavigateTab,
  onNewBill,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in_production' | 'urgent' | 'dispatched'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'deadline' | 'date' | 'urgency'>('deadline');
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Calculate deadline date for a bill:
  // If dispatchDate or dueDate exists, use that; otherwise fallback to date + 7 days
  const getDeadlineDate = (bill: Bill) => {
    if (bill.dispatchDate) return new Date(bill.dispatchDate);
    if (bill.dueDate) return new Date(bill.dueDate);
    const d = new Date(bill.date);
    d.setDate(d.getDate() + 7);
    return d;
  };

  // Difference in days from today to deadline
  const getDaysDiff = (deadline: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(deadline);
    target.setHours(0, 0, 0, 0);
    const diffTime = target.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  // Filter and sort active/relevant orders
  const processedBills = useMemo(() => {
    let result = bills.filter((b) => b.orderStatus !== 'cancelled');

    // Filter by search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (b) =>
          b.customerName.toLowerCase().includes(q) ||
          b.billNumber.toLowerCase().includes(q) ||
          (b.masterRefNo && b.masterRefNo.toLowerCase().includes(q)) ||
          b.items.some(
            (i) =>
              i.description.toLowerCase().includes(q) ||
              (i.bagSize && i.bagSize.toLowerCase().includes(q)) ||
              (i.dyeCode && i.dyeCode.toLowerCase().includes(q)) ||
              (i.materialType && i.materialType.toLowerCase().includes(q))
          ) ||
          (b.customerCity && b.customerCity.toLowerCase().includes(q))
      );
    }

    // Filter by status tab
    if (statusFilter === 'pending') {
      result = result.filter((b) => b.orderStatus === 'pending');
    } else if (statusFilter === 'in_production') {
      result = result.filter((b) => b.orderStatus === 'in_production');
    } else if (statusFilter === 'dispatched') {
      result = result.filter((b) => b.orderStatus === 'dispatched' || b.orderStatus === 'delivered' || b.orderStatus === 'completed');
    } else if (statusFilter === 'urgent') {
      result = result.filter((b) => {
        if (b.orderStatus === 'delivered' || b.orderStatus === 'completed') return false;
        const diff = getDaysDiff(getDeadlineDate(b));
        return diff <= 2; // Overdue, Today, or within 2 days
      });
    }

    // Sorting
    return [...result].sort((a, b) => {
      const deadlineA = getDeadlineDate(a).getTime();
      const deadlineB = getDeadlineDate(b).getTime();

      if (sortBy === 'deadline') {
        // Pending/In Production first, then earliest deadline
        const scoreA = (a.orderStatus === 'delivered' || a.orderStatus === 'completed') ? 1000 : 0;
        const scoreB = (b.orderStatus === 'delivered' || b.orderStatus === 'completed') ? 1000 : 0;
        if (scoreA !== scoreB) return scoreA - scoreB;
        return deadlineA - deadlineB;
      } else if (sortBy === 'urgency') {
        const diffA = getDaysDiff(getDeadlineDate(a));
        const diffB = getDaysDiff(getDeadlineDate(b));
        return diffA - diffB;
      } else {
        // By bill date desc
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      }
    });
  }, [bills, searchQuery, statusFilter, sortBy]);

  // Group timeline items into categories: Overdue, Due Today/Tomorrow, This Week, Later, Completed
  const timelineGroups = useMemo(() => {
    const overdue: Bill[] = [];
    const dueTodayTomorrow: Bill[] = [];
    const thisWeek: Bill[] = [];
    const upcoming: Bill[] = [];
    const completed: Bill[] = [];

    processedBills.forEach((b) => {
      if (b.orderStatus === 'delivered' || b.orderStatus === 'completed') {
        completed.push(b);
        return;
      }

      const diff = getDaysDiff(getDeadlineDate(b));
      if (diff < 0) {
        overdue.push(b);
      } else if (diff <= 1) {
        dueTodayTomorrow.push(b);
      } else if (diff <= 7) {
        thisWeek.push(b);
      } else {
        upcoming.push(b);
      }
    });

    return [
      { id: 'overdue', title: '🚨 Critical / Overdue Deadlines', bills: overdue, color: 'rose' },
      { id: 'today', title: '⚡ Due Today & Tomorrow', bills: dueTodayTomorrow, color: 'amber' },
      { id: 'this_week', title: '📅 Deliveries This Week', bills: thisWeek, color: 'blue' },
      { id: 'upcoming', title: '📦 Upcoming Production Orders', bills: upcoming, color: 'indigo' },
      { id: 'completed', title: '✅ Recently Dispatched / Delivered', bills: completed, color: 'emerald' },
    ].filter((group) => group.bills.length > 0);
  }, [processedBills]);

  // Summary Metrics
  const metrics = useMemo(() => {
    const totalActive = bills.filter((b) => b.orderStatus !== 'delivered' && b.orderStatus !== 'completed' && b.orderStatus !== 'cancelled').length;
    const inFactory = bills.filter((b) => b.orderStatus === 'in_production').length;
    const pendingApproval = bills.filter((b) => b.orderStatus === 'pending').length;
    const urgentCount = bills.filter((b) => {
      if (b.orderStatus === 'delivered' || b.orderStatus === 'completed' || b.orderStatus === 'cancelled') return false;
      const diff = getDaysDiff(getDeadlineDate(b));
      return diff <= 2;
    }).length;

    return { totalActive, inFactory, pendingApproval, urgentCount };
  }, [bills]);

  const handleSendWhatsAppUpdate = (bill: Bill) => {
    const phone = bill.customerWhatsapp || '';
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const firstItem = bill.items[0];
    const size = firstItem?.bagSize || 'Custom Size';
    const deadlineStr = formatDate(getDeadlineDate(bill).toISOString());

    let statusText = 'in production at factory';
    if (bill.orderStatus === 'pending') statusText = 'queued for design / stereo dye approval';
    if (bill.orderStatus === 'dispatched') statusText = 'dispatched & out for delivery';
    if (bill.orderStatus === 'delivered') statusText = 'delivered successfully';

    const text = encodeURIComponent(
      `Hello ${bill.customerName},\n\n` +
      `📦 *Order Status Update - ${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}*\n` +
      `• Bill / Ref #: *${bill.masterRefNo || bill.billNumber}*\n` +
      `• Specs: *${firstItem?.description || 'Printed Poly Bags'}* (${size})\n` +
      `• Quantity: *${firstItem?.sellQty || 0} ${firstItem?.sellUnit || 'Pcs'}*\n` +
      `• Current Status: *${statusText.toUpperCase()}*\n` +
      `• Target Delivery Date: *${deadlineStr}*\n\n` +
      `Thank you for doing business with us! Let us know if you have any questions.`
    );

    window.open(`https://wa.me/${cleanPhone}?text=${text}`, '_blank');
  };

  const handleCopyCdrPath = (path: string, id: string) => {
    navigator.clipboard.writeText(path);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-tr from-indigo-600 to-purple-600 text-white rounded-xl shadow-md shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                Order Delivery & Production Timeline
              </h3>
              <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-900 text-xs font-black rounded-full border border-indigo-200">
                {metrics.totalActive} Active Orders
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Live chronological tracker for upcoming dispatch deadlines, factory production stages, and bag specs
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onNewBill && (
            <button
              onClick={onNewBill}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <Package className="w-4 h-4" />
              <span>New Order</span>
            </button>
          )}

          {onNavigateTab && (
            <button
              onClick={() => onNavigateTab('artworks')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
            >
              <FileCode className="w-4 h-4 text-purple-600" />
              <span>Design Files &amp; Assets</span>
            </button>
          )}
        </div>
      </div>

      {/* SUMMARY KPI METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-indigo-50/70 border border-indigo-200/80 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-indigo-700 uppercase tracking-wider block">
              Active Orders
            </span>
            <span className="text-2xl font-black text-indigo-950">{metrics.totalActive}</span>
          </div>
          <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/80 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-amber-800 uppercase tracking-wider block">
              In Factory Production
            </span>
            <span className="text-2xl font-black text-amber-950">{metrics.inFactory}</span>
          </div>
          <div className="p-2 bg-amber-100 text-amber-800 rounded-lg">
            <Factory className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-rose-50/70 border border-rose-200/80 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-rose-800 uppercase tracking-wider block">
              Urgent / Due Soon
            </span>
            <span className="text-2xl font-black text-rose-950">{metrics.urgentCount}</span>
          </div>
          <div className="p-2 bg-rose-100 text-rose-800 rounded-lg">
            <AlertTriangle className="w-4 h-4 animate-pulse" />
          </div>
        </div>

        <div className="bg-purple-50/70 border border-purple-200/80 p-3.5 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold text-purple-800 uppercase tracking-wider block">
              Design Approvals
            </span>
            <span className="text-2xl font-black text-purple-950">{metrics.pendingApproval}</span>
          </div>
          <div className="p-2 bg-purple-100 text-purple-800 rounded-lg">
            <Clock className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* FILTER TABS & SEARCH CONTROLS */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === 'all'
                ? 'bg-white text-indigo-700 shadow-2xs font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            All ({bills.filter((b) => b.orderStatus !== 'cancelled').length})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('in_production')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              statusFilter === 'in_production'
                ? 'bg-amber-600 text-white shadow-2xs font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <Factory className="w-3.5 h-3.5" />
            <span>In Factory ({metrics.inFactory})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('urgent')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              statusFilter === 'urgent'
                ? 'bg-rose-600 text-white shadow-2xs font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Urgent ({metrics.urgentCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('pending')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === 'pending'
                ? 'bg-purple-600 text-white shadow-2xs font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            Design Approval ({metrics.pendingApproval})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('dispatched')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
              statusFilter === 'dispatched'
                ? 'bg-emerald-600 text-white shadow-2xs font-black'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Dispatched</span>
          </button>
        </div>

        {/* Search & Sorting */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search size, dye, client..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-200 rounded-lg font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg px-2.5 py-1 outline-none cursor-pointer"
            title="Sort timeline items"
          >
            <option value="deadline">Sort: Deadline Date</option>
            <option value="urgency">Sort: Days Remaining</option>
            <option value="date">Sort: Order Date</option>
          </select>
        </div>
      </div>

      {/* VERTICAL TIMELINE CONTENT */}
      {timelineGroups.length === 0 ? (
        <div className="py-12 text-center bg-slate-50/80 rounded-2xl border border-dashed border-slate-200 space-y-3">
          <Clock className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-xs font-bold text-slate-700">No timeline items found matching filter</p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
            Try adjusting search terms or clearing status filters to view upcoming order production deadlines.
          </p>
          <button
            onClick={() => {
              setStatusFilter('all');
              setSearchQuery('');
            }}
            className="px-3.5 py-1.5 text-xs font-bold bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {timelineGroups.map((group) => (
            <div key={group.id} className="space-y-4">
              {/* Group Section Header */}
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-black uppercase tracking-wider px-3 py-1 rounded-lg border ${
                    group.color === 'rose'
                      ? 'bg-rose-100 text-rose-900 border-rose-300'
                      : group.color === 'amber'
                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                      : group.color === 'blue'
                      ? 'bg-blue-100 text-blue-900 border-blue-300'
                      : group.color === 'indigo'
                      ? 'bg-indigo-100 text-indigo-900 border-indigo-300'
                      : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  }`}
                >
                  {group.title} ({group.bills.length})
                </span>
                <div className="flex-1 h-px bg-slate-200"></div>
              </div>

              {/* Timeline Container with Vertical Bar */}
              <div className="relative pl-6 sm:pl-8 space-y-6 before:absolute before:top-3 before:bottom-3 before:left-2.5 sm:before:left-3.5 before:w-0.5 before:bg-slate-200">
                {group.bills.map((bill) => {
                  const deadline = getDeadlineDate(bill);
                  const diffDays = getDaysDiff(deadline);
                  const item = bill.items[0];
                  const bagSize = item?.bagSize || '16x24x300';
                  const gauge = item?.micronGauge || '235';
                  const matType = item?.materialType || 'HM';
                  const dyeCode = bill.dyeCode || item?.dyeCode || 'P-1';
                  const cdrPath = `E:\\J Pack\\Artworks\\${bill.customerName.split(' ')[0]}\\${bill.customerName.split(' ')[0]}_${bagSize.replace(/x/g, '_')}_Design.cdr`;
                  const isExpanded = expandedBillId === bill.id;

                  // Urgency badge configuration
                  let badgeBg = 'bg-slate-100 text-slate-700 border-slate-200';
                  let badgeText = `Due ${formatDate(deadline.toISOString())}`;
                  let nodeRing = 'border-slate-300 bg-white text-slate-500';

                  if (bill.orderStatus === 'delivered' || bill.orderStatus === 'completed') {
                    badgeBg = 'bg-emerald-100 text-emerald-900 border-emerald-300';
                    badgeText = 'Completed / Delivered';
                    nodeRing = 'border-emerald-500 bg-emerald-50 text-emerald-600';
                  } else if (diffDays < 0) {
                    badgeBg = 'bg-rose-100 text-rose-900 border-rose-300 font-extrabold animate-pulse';
                    badgeText = `🚨 ${Math.abs(diffDays)} Day${Math.abs(diffDays) > 1 ? 's' : ''} Overdue`;
                    nodeRing = 'border-rose-500 bg-rose-50 text-rose-600 shadow-rose-200 shadow-md';
                  } else if (diffDays === 0) {
                    badgeBg = 'bg-rose-50 text-rose-800 border-rose-200 font-extrabold';
                    badgeText = '⚡ Due Today';
                    nodeRing = 'border-rose-500 bg-rose-50 text-rose-600';
                  } else if (diffDays === 1) {
                    badgeBg = 'bg-amber-100 text-amber-900 border-amber-300 font-bold';
                    badgeText = '⏳ Due Tomorrow';
                    nodeRing = 'border-amber-500 bg-amber-50 text-amber-600';
                  } else if (diffDays <= 7) {
                    badgeBg = 'bg-blue-50 text-blue-800 border-blue-200 font-bold';
                    badgeText = `In ${diffDays} Days`;
                    nodeRing = 'border-blue-500 bg-blue-50 text-blue-600';
                  }

                  // Progress Step Index (1-4)
                  let currentStep = 1;
                  if (bill.orderStatus === 'pending') currentStep = 2;
                  if (bill.orderStatus === 'in_production') currentStep = 3;
                  if (bill.orderStatus === 'dispatched' || bill.orderStatus === 'delivered' || bill.orderStatus === 'completed') currentStep = 4;

                  return (
                    <div key={bill.id} className="relative group">
                      {/* Timeline Node Icon Circle */}
                      <div
                        className={`absolute -left-6 sm:-left-8 top-1 w-5 h-5 sm:w-6 sm:h-6 rounded-full border-2 flex items-center justify-center text-[10px] z-10 transition-transform group-hover:scale-110 ${nodeRing}`}
                      >
                        {bill.orderStatus === 'delivered' || bill.orderStatus === 'completed' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : bill.orderStatus === 'in_production' ? (
                          <Factory className="w-3 h-3" />
                        ) : diffDays < 0 ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                      </div>

                      {/* Timeline Card */}
                      <div className="bg-white rounded-2xl border border-slate-200 hover:border-indigo-300 shadow-2xs hover:shadow-md transition-all p-4 sm:p-5 space-y-4">
                        {/* Top Bar */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                onClick={() => onSelectBill(bill)}
                                className="font-extrabold text-slate-900 text-sm sm:text-base hover:text-indigo-600 cursor-pointer transition-colors"
                              >
                                {bill.customerName}
                              </span>

                              {bill.customerCity && (
                                <span className="text-[10px] font-bold text-slate-500 flex items-center gap-0.5 bg-slate-100 px-1.5 py-0.5 rounded">
                                  <MapPin className="w-2.5 h-2.5 text-slate-400" />
                                  {bill.customerCity}
                                </span>
                              )}

                              <span className="text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded border border-indigo-200/80">
                                {bill.masterRefNo || bill.billNumber}
                              </span>
                            </div>

                            <p className="text-[11px] text-slate-500 flex items-center gap-2">
                              <span>Order Date: <strong className="text-slate-700">{formatDate(bill.date)}</strong></span>
                              <span>•</span>
                              <span>Mfg: <strong className="text-slate-700">{bill.manufacturerName}</strong></span>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                            <span className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${badgeBg}`}>
                              {badgeText}
                            </span>

                            <button
                              type="button"
                              onClick={() => setExpandedBillId(isExpanded ? null : bill.id)}
                              className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              title="Toggle full details"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {/* Lifecycle Milestone Step Progress Bar */}
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                            <span className={currentStep >= 1 ? 'text-indigo-700 font-black' : ''}>1. Order Placed</span>
                            <span className={currentStep >= 2 ? 'text-purple-700 font-black' : ''}>2. Design & Dye</span>
                            <span className={currentStep >= 3 ? 'text-amber-800 font-black' : ''}>3. In Factory</span>
                            <span className={currentStep >= 4 ? 'text-emerald-700 font-black' : ''}>4. Dispatched</span>
                          </div>

                          <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden flex">
                            <div
                              className={`h-full transition-all duration-500 ${
                                currentStep === 4
                                  ? 'bg-emerald-500 w-full'
                                  : currentStep === 3
                                  ? 'bg-amber-500 w-3/4'
                                  : currentStep === 2
                                  ? 'bg-purple-500 w-1/2'
                                  : 'bg-indigo-500 w-1/4'
                              }`}
                            ></div>
                          </div>
                        </div>

                        {/* Specs Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                          <div className="bg-slate-50 p-2 rounded-xl border border-slate-200/80">
                            <span className="text-[9px] font-extrabold text-slate-400 uppercase block">Product</span>
                            <span className="font-bold text-slate-900 truncate block">{item?.description || 'Poly Bags'}</span>
                          </div>

                          <div className="bg-slate-50 p-2 rounded-xl border border-slate-200/80">
                            <span className="text-[9px] font-extrabold text-slate-400 uppercase block">Quantity</span>
                            <span className="font-extrabold text-indigo-900">
                              {item?.sellQty || 0} {item?.sellUnit || 'Pcs'}
                            </span>
                          </div>

                          <div className="bg-slate-50 p-2 rounded-xl border border-slate-200/80">
                            <span className="text-[9px] font-extrabold text-slate-400 uppercase block">Size & Gauge</span>
                            <span className="font-bold text-slate-900">
                              {bagSize} ({gauge}G)
                            </span>
                          </div>

                          <div className="bg-amber-50/80 p-2 rounded-xl border border-amber-200/80 text-amber-900">
                            <span className="text-[9px] font-extrabold text-amber-700 uppercase block">Dye Code</span>
                            <span className="font-extrabold">{dyeCode}</span>
                          </div>
                        </div>

                        {/* Expanded Extra Details */}
                        {isExpanded && (
                          <div className="pt-3 border-t border-slate-100 space-y-3 text-xs text-slate-600 animate-fade-in">
                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 space-y-2 font-mono text-[11px]">
                              <div className="flex items-center justify-between text-slate-700">
                                <span className="font-bold flex items-center gap-1.5">
                                  <FileCode className="w-3.5 h-3.5 text-purple-600" />
                                  <span>CorelDRAW Artwork File:</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyCdrPath(cdrPath, bill.id)}
                                  className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200 flex items-center gap-1 cursor-pointer"
                                >
                                  {copiedId === bill.id ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span className="text-emerald-700">Copied!</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Copy Path</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <p className="text-slate-500 text-[10px] break-all bg-white p-2 rounded border border-slate-200">
                                {cdrPath}
                              </p>
                            </div>

                            {/* Additional Bill Totals & Balances */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                              <div className="p-2 bg-slate-50 rounded-lg">
                                <span className="text-slate-400 block text-[10px]">Total Order Sale Value</span>
                                <span className="font-extrabold text-slate-900">{formatCurrency(bill.totalSaleAmount)}</span>
                              </div>
                              <div className="p-2 bg-slate-50 rounded-lg">
                                <span className="text-slate-400 block text-[10px]">Client Balance Due</span>
                                <span className="font-extrabold text-amber-900">{formatCurrency(bill.customerBalanceDue)}</span>
                              </div>
                              <div className="p-2 bg-slate-50 rounded-lg">
                                <span className="text-slate-400 block text-[10px]">Transport Name</span>
                                <span className="font-bold text-slate-800">{bill.transportName || 'Direct Dispatch'}</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Bottom Actions Bar */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
                          {/* Order Status Changer buttons */}
                          {onUpdateOrderStatus && (
                            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-[10px] font-extrabold">
                              <span className="text-slate-400 px-1 text-[9px] uppercase">Stage:</span>
                              <button
                                type="button"
                                onClick={() => onUpdateOrderStatus(bill.id, 'pending')}
                                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                                  bill.orderStatus === 'pending'
                                    ? 'bg-purple-600 text-white shadow-2xs font-extrabold'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                                }`}
                              >
                                Design
                              </button>

                              <button
                                type="button"
                                onClick={() => onUpdateOrderStatus(bill.id, 'in_production')}
                                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                                  bill.orderStatus === 'in_production'
                                    ? 'bg-amber-600 text-white shadow-2xs font-extrabold'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                                }`}
                              >
                                Factory
                              </button>

                              <button
                                type="button"
                                onClick={() => onUpdateOrderStatus(bill.id, 'delivered')}
                                className={`px-2 py-1 rounded-lg transition-colors cursor-pointer ${
                                  bill.orderStatus === 'delivered' || bill.orderStatus === 'completed'
                                    ? 'bg-emerald-600 text-white shadow-2xs font-extrabold'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                                }`}
                              >
                                Dispatched
                              </button>
                            </div>
                          )}

                          <div className="flex items-center gap-2 self-end sm:self-auto">
                            <button
                              type="button"
                              onClick={() => handleSendWhatsAppUpdate(bill)}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-200 transition-colors cursor-pointer"
                              title="Send WhatsApp progress update to client"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                              <span>WhatsApp</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onSelectBill(bill)}
                              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                            >
                              <span>View Order</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
