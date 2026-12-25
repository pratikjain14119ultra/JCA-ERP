import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  FileText,
  Users,
  MessageSquare,
  ArrowRight,
  Plus,
  Clock,
  AlertTriangle,
  Package,
  Truck,
  Building2,
  Layers,
  Scale,
  Repeat,
  Command,
  Send,
  Download,
  Calendar,
  Sparkles,
  CheckCircle2,
  Compass,
} from 'lucide-react';
import { Bill, Party, InventoryItem, RecurringBill, Expense } from '../types';
import { formatCurrency, formatDate, isOverdue } from '../utils/formatters';

interface BigTechCockpitLaunchpadProps {
  bills: Bill[];
  parties: Party[];
  inventory?: InventoryItem[];
  expenses?: Expense[];
  recurringBills?: RecurringBill[];
  upcomingPayments: { bill: Bill; diffDays: number }[];
  overdue7DaysReminders: { bill: Bill; overdueDays: number }[];
  onNavigateTab: (tab: any) => void;
  onNewBill: () => void;
  onNewPurchase?: () => void;
  onOpenBulkWhatsApp?: () => void;
  onOpenNonGstVault?: () => void;
  onSelectBill?: (bill: Bill) => void;
}

export const BigTechCockpitLaunchpad: React.FC<BigTechCockpitLaunchpadProps> = ({
  bills,
  parties,
  inventory = [],
  expenses = [],
  recurringBills = [],
  upcomingPayments,
  overdue7DaysReminders,
  onNavigateTab,
  onNewBill,
  onNewPurchase,
  onOpenBulkWhatsApp,
  onOpenNonGstVault,
  onSelectBill,
}) => {
  // Aggregate calculations for launchpad badges & morning briefing
  const cockpitMetrics = useMemo(() => {
    let totalBilled = 0;
    let totalPending = 0;
    let pendingCount = 0;
    let criticalOverdueCount = 0;
    let criticalOverdueAmount = 0;

    bills.forEach((b) => {
      const sale = Number(b.totalSaleAmount || b.subtotalSale || 0);
      const balance = Number(b.customerBalanceDue || 0);
      totalBilled += sale;
      if (balance > 0) {
        totalPending += balance;
        pendingCount += 1;
        if (isOverdue(b.dueDate, balance)) {
          criticalOverdueCount += 1;
          criticalOverdueAmount += balance;
        }
      }
    });

    const clientCount = parties.filter((p) => p.type === 'customer' || !p.type).length;
    const supplierCount = parties.filter((p) => p.type === 'manufacturer').length;

    const lowStockCount = inventory.filter(
      (i) =>
        i.minAlertThreshold !== undefined &&
        i.minAlertThreshold !== null &&
        Number(i.minAlertThreshold) > 0 &&
        i.currentStockBuyUnit <= i.minAlertThreshold
    ).length;

    const todayStr = new Date().toISOString().split('T')[0];
    const recurringDueTodayCount = recurringBills.filter(
      (r) => (r.status === 'active' || r.status === undefined) && r.nextDueDate <= todayStr
    ).length;

    const totalUrgentActionItems =
      upcomingPayments.length + overdue7DaysReminders.length + lowStockCount + recurringDueTodayCount;

    return {
      totalBilled,
      totalPending,
      pendingCount,
      criticalOverdueCount,
      criticalOverdueAmount,
      clientCount,
      supplierCount,
      lowStockCount,
      recurringDueTodayCount,
      totalUrgentActionItems,
    };
  }, [bills, parties, inventory, recurringBills, upcomingPayments, overdue7DaysReminders]);

  // Current Date Formatter
  const formattedToday = useMemo(() => {
    return new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }, []);

  return (
    <section aria-label="Cockpit Launchpad" className="space-y-4">
      {/* ───────────────────────────────────────────────────────────────── */}
      {/* 1. HIGH-ALTITUDE MORNING BRIEFING BANNER                           */}
      {/* ───────────────────────────────────────────────────────────────── */}
      <div className="bg-gradient-to-r from-[#FAF5EC] via-[#F5EEE4] to-[#FAF6F0] text-slate-900 rounded-2xl p-5 border border-[#E0D7CA] shadow-sm relative overflow-hidden">
        {/* Glow decoration */}
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-64 h-64 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-mono text-amber-800 font-bold uppercase tracking-wider text-[10px]">
                Tier 1 Operational Cockpit
              </span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span>{formattedToday}</span>
              <span aria-hidden="true" className="text-slate-400">·</span>
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Systems Synchronized
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
              Executive Morning Briefing & Launchpad
            </h2>
            <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
              Consolidated real-time operational posture. Select a dedicated workspace below for deep-dive billing, ledger audit, or payment collections.
            </p>
          </div>

          {/* Urgent Alerts Summary Tally */}
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {cockpitMetrics.totalUrgentActionItems > 0 ? (
              <div className="bg-amber-100/80 border border-amber-300 rounded-xl px-3.5 py-2 flex items-center gap-2.5 shadow-2xs">
                <div className="w-7 h-7 rounded-lg bg-amber-200 text-amber-900 flex items-center justify-center font-black text-xs shrink-0">
                  <AlertTriangle className="w-4 h-4 text-amber-800" />
                </div>
                <div>
                  <div className="text-[11px] font-black text-amber-950">
                    {cockpitMetrics.totalUrgentActionItems} Urgent Items
                  </div>
                  <div className="text-[10px] text-amber-800">
                    {upcomingPayments.length} Due Soon · {overdue7DaysReminders.length} Overdue {'>'}7d
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-emerald-100/80 border border-emerald-300 rounded-xl px-3.5 py-2 flex items-center gap-2.5 shadow-2xs">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                <div>
                  <div className="text-[11px] font-black text-emerald-950">All Schedules Current</div>
                  <div className="text-[10px] text-emerald-800">No critical overdue balances</div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onNewBill}
              className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              title="Create a new B2B GST sales invoice"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Bill</span>
            </button>
          </div>
        </div>

        {/* Quick Action Alerts Strip */}
        <div className="mt-4 pt-3.5 border-t border-[#E8E1D5] grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div
            onClick={() => onNavigateTab('followups')}
            className="bg-[#FAF7F2] hover:bg-white border border-[#E5DFD5] rounded-xl p-2.5 cursor-pointer transition-all flex items-center justify-between group shadow-2xs"
          >
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Upcoming (3d)</div>
              <div className="text-sm font-black text-slate-900 group-hover:text-amber-800 transition-colors">
                {upcomingPayments.length} Bills
              </div>
            </div>
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          </div>

          <div
            onClick={() => onNavigateTab('followups')}
            className="bg-[#FAF7F2] hover:bg-white border border-[#E5DFD5] rounded-xl p-2.5 cursor-pointer transition-all flex items-center justify-between group shadow-2xs"
          >
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Critical Overdue</div>
              <div className="text-sm font-black text-rose-700 group-hover:text-rose-800 transition-colors">
                {overdue7DaysReminders.length} Accounts
              </div>
            </div>
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          </div>

          <div
            onClick={() => onNavigateTab('inventory')}
            className="bg-[#FAF7F2] hover:bg-white border border-[#E5DFD5] rounded-xl p-2.5 cursor-pointer transition-all flex items-center justify-between group shadow-2xs"
          >
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Low Stock Alert</div>
              <div className="text-sm font-black text-slate-900 group-hover:text-teal-800 transition-colors">
                {cockpitMetrics.lowStockCount} Items
              </div>
            </div>
            <Package className="w-4 h-4 text-teal-600 shrink-0" />
          </div>

          <div
            onClick={() => onNavigateTab('recurring')}
            className="bg-[#FAF7F2] hover:bg-white border border-[#E5DFD5] rounded-xl p-2.5 cursor-pointer transition-all flex items-center justify-between group shadow-2xs"
          >
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-bold">Contracts Due</div>
              <div className="text-sm font-black text-slate-900 group-hover:text-indigo-800 transition-colors">
                {cockpitMetrics.recurringDueTodayCount} Active
              </div>
            </div>
            <Repeat className="w-4 h-4 text-indigo-600 shrink-0" />
          </div>
        </div>
      </div>

      {/* ───────────────────────────────────────────────────────────────── */}
      {/* 2. DIRECT 1-CLICK LAUNCHPAD INTO DEDICATED WORKSPACES             */}
      {/* ───────────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* WORKSPACE 1: BILLING & COSTING REGISTER */}
        <motion.div
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-white rounded-2xl p-5 border border-[#E5DFD5] shadow-xs hover:shadow-md hover:border-amber-400/80 transition-all flex flex-col justify-between group cursor-pointer"
          onClick={() => onNavigateTab('bills')}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center font-black border border-amber-200">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                    Workspace 01
                  </span>
                  <h3 className="text-base font-extrabold text-stone-900 group-hover:text-amber-800 transition-colors">
                    Billing & Costing
                  </h3>
                </div>
              </div>
              <span className="text-[11px] font-bold text-stone-600 bg-[#F5EFE6] px-2 py-0.5 rounded-md border border-[#E5DFD5]">
                {bills.length} Invoices
              </span>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed mb-4">
              Full-width workspace engineered for line items, HSN auto-codes, multi-slab GST taxes, woven sack pricing formulas, margin audits, & A4/A5 print preview.
            </p>

            {/* Quick Metrics Bar */}
            <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E5DFD5] flex items-center justify-between text-xs mb-4">
              <div>
                <span className="text-[10px] text-stone-500 font-semibold block uppercase">Total Billed</span>
                <span className="font-black text-stone-900">
                  {formatCurrency(cockpitMetrics.totalBilled)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-stone-500 font-semibold block uppercase">Print Formats</span>
                <span className="font-extrabold text-stone-700">
                  A4 / A5 Thermal
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5DFD5] flex items-center justify-between">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNewBill();
              }}
              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer border border-amber-200"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Bill</span>
            </button>

            <span className="text-xs font-bold text-amber-800 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              <span>Launch Billing</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </motion.div>

        {/* WORKSPACE 2: STATEMENT OF LEDGERS */}
        <motion.div
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-white rounded-2xl p-5 border border-[#E5DFD5] shadow-xs hover:shadow-md hover:border-amber-400/80 transition-all flex flex-col justify-between group cursor-pointer"
          onClick={() => onNavigateTab('client-ledgers')}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-black border border-amber-200">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-700">
                    Workspace 02
                  </span>
                  <h3 className="text-base font-extrabold text-stone-900 group-hover:text-amber-700 transition-colors">
                    Statements & Ledgers
                  </h3>
                </div>
              </div>
              <span className="text-[11px] font-bold text-stone-600 bg-[#F5EFE6] px-2 py-0.5 rounded-md border border-[#E5DFD5]">
                {parties.length} Parties
              </span>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed mb-4">
              Clean debit and credit accounting statements, running balances, payment settlement timelines, supplier purchase ledgers, & 1-click PDF/CSV export.
            </p>

            {/* Quick Metrics Bar */}
            <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E5DFD5] flex items-center justify-between text-xs mb-4">
              <div>
                <span className="text-[10px] text-stone-500 font-semibold block uppercase">Client Portfolios</span>
                <span className="font-black text-stone-900">
                  {cockpitMetrics.clientCount} Clients
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-stone-500 font-semibold block uppercase">Supply Mills</span>
                <span className="font-extrabold text-stone-700">
                  {cockpitMetrics.supplierCount} Suppliers
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5DFD5] flex items-center justify-between">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigateTab('manufacturer-ledgers');
              }}
              className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold rounded-lg transition-colors cursor-pointer border border-amber-200"
            >
              <span>Supplier Ledgers</span>
            </button>

            <span className="text-xs font-bold text-amber-800 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              <span>Launch Ledgers</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </motion.div>

        {/* WORKSPACE 3: COLLECTIONS & WHATSAPP HUB */}
        <motion.div
          whileHover={{ y: -4, transition: { duration: 0.15 } }}
          className="bg-white rounded-2xl p-5 border border-[#E5DFD5] shadow-xs hover:shadow-md hover:border-emerald-400/80 transition-all flex flex-col justify-between group cursor-pointer"
          onClick={() => onNavigateTab('followups')}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-black border border-emerald-200">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                    Workspace 03
                  </span>
                  <h3 className="text-base font-extrabold text-stone-900 group-hover:text-emerald-700 transition-colors">
                    Collections Hub
                  </h3>
                </div>
              </div>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                {cockpitMetrics.pendingCount} Pending
              </span>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed mb-4">
              Structured aging buckets (0-15d, 16-30d, 31-60d+), background WhatsApp queue & scheduler, and 1-click payment reminder generator.
            </p>

            {/* Quick Metrics Bar */}
            <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E5DFD5] flex items-center justify-between text-xs mb-4">
              <div>
                <span className="text-[10px] text-stone-500 font-semibold block uppercase">Pending Balance</span>
                <span className="font-black text-stone-900">
                  {formatCurrency(cockpitMetrics.totalPending)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-rose-600 font-semibold block uppercase">Critical Overdue</span>
                <span className="font-black text-rose-700">
                  {formatCurrency(cockpitMetrics.criticalOverdueAmount)}
                </span>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            {onOpenBulkWhatsApp && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenBulkWhatsApp();
                }}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Bulk WhatsApp</span>
              </button>
            )}

            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              <span>Launch Collections</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </motion.div>
      </div>

      {/* ───────────────────────────────────────────────────────────────── */}
      {/* 3. SECONDARY WORKSPACE LAUNCHERS (Warm Ivory Control Strip)       */}
      {/* ───────────────────────────────────────────────────────────────── */}
      <div className="p-3 bg-[#FAF6EE] rounded-xl border border-[#E5DFD5] flex items-center justify-between gap-2 overflow-x-auto scrollbar-thin">
        <div className="flex items-center gap-1.5 shrink-0 text-slate-600 text-xs font-bold">
          <Compass className="w-3.5 h-3.5 text-indigo-600" />
          <span className="hidden sm:inline">Specialized Modules:</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('open_bulk_queue_wizard'))}
            className="px-3 py-1 text-xs font-bold rounded-lg bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 border border-amber-400 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
            title="Launch Enterprise 100+ Bulk Document Queue & Assisted Entry Wizard"
          >
            <Sparkles className="w-3.5 h-3.5 text-slate-950" />
            <span>100+ Bulk Queue</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('inventory')}
            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-[#FAF4EB] text-slate-700 border border-[#E0D7CA] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Package className="w-3.5 h-3.5 text-teal-600" />
            <span>Inventory ({inventory.length})</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('challans')}
            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-[#FAF4EB] text-slate-700 border border-[#E0D7CA] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Truck className="w-3.5 h-3.5 text-indigo-600" />
            <span>Delivery Challans</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('expenses-ca')}
            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-[#FAF4EB] text-slate-700 border border-[#E0D7CA] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Building2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Expenses & CA</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('artworks')}
            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-[#FAF4EB] text-slate-700 border border-[#E0D7CA] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Layers className="w-3.5 h-3.5 text-amber-600" />
            <span>Design Files & Assets</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('bank-reconciliation')}
            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-[#FAF4EB] text-slate-700 border border-[#E0D7CA] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Scale className="w-3.5 h-3.5 text-emerald-600" />
            <span>Bank Reconcile</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('sqlite-costing')}
            className="px-2.5 py-1 text-xs font-bold rounded-lg bg-white hover:bg-[#FAF4EB] text-slate-700 border border-[#E0D7CA] transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Command className="w-3.5 h-3.5 text-slate-600" />
            <span>SQLite Terminal</span>
          </button>
        </div>
      </div>
    </section>
  );
};
