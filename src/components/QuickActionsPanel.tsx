import React, { useState, useEffect } from 'react';
import { ActiveTab } from './Navbar';
import { RecurringBill } from '../types';
import {
  Plus,
  CreditCard,
  Repeat,
  Truck,
  Calculator,
  Factory,
  FileSpreadsheet,
  Building2,
  Clock,
  ReceiptIndianRupee,
  Package,
  FolderOpen,
  Bot,
  ShieldCheck,
  FileCode,
  QrCode,
  Wallet,
  SlidersHorizontal,
  Layers,
  X,
  Check,
  Sparkles,
  ArrowRight,
  RotateCcw,
  LayoutGrid,
  ListFilter,
  CheckCircle2,
  AlertCircle,
  GripVertical,
} from 'lucide-react';

export interface QuickActionsPanelProps {
  onNavigateTab: (tab: ActiveTab) => void;
  onNewBill: () => void;
  onOpenCalculator?: () => void;
  onOpenAIAssistant?: () => void;
  onOpenGSTChecker?: () => void;
  onOpenPaymentQR?: () => void;
  onOpenPartySearch?: () => void;
  onOpenCashExpense?: () => void;
  onGenerateBillsFromTemplates?: (templates: RecurringBill[]) => void;
  recurringBills?: RecurringBill[];
  pendingFollowupsCount?: number;
}

export interface QuickActionDef {
  id: string;
  title: string;
  subtitle: string;
  tooltipExplanation?: string;
  category: 'Billing & Payments' | 'Dispatch & Logistics' | 'Accounting & Imports' | 'Tools & Copilot';
  icon: React.ElementType;
  colorClass: string;
  badgeBg?: string;
  defaultPinned: boolean;
  execute: (ctx: QuickActionContext) => void;
  getDynamicBadge?: (ctx: QuickActionContext) => { text: string; color: string } | null;
}

interface QuickActionContext {
  onNavigateTab: (tab: ActiveTab) => void;
  onNewBill: () => void;
  onOpenCalculator?: () => void;
  onOpenAIAssistant?: () => void;
  onOpenGSTChecker?: () => void;
  onOpenPaymentQR?: () => void;
  onOpenPartySearch?: () => void;
  onOpenCashExpense?: () => void;
  onGenerateBillsFromTemplates?: (templates: RecurringBill[]) => void;
  recurringBills: RecurringBill[];
  pendingFollowupsCount: number;
  setFeedbackMsg: (msg: { text: string; type: 'success' | 'info' } | null) => void;
}

const DEFAULT_PINNED_IDS = [
  'new_invoice',
  'bulk_queue_wizard',
  'log_cash_expense',
  'quick_party_search',
  'log_customer_payment',
  'generate_recurring',
  'bag_calculator',
  'new_challan',
  'pay_manufacturer',
  'drop_excel',
  'ai_copilot',
];

export const MASTER_ACTION_CATALOG: QuickActionDef[] = [
  {
    id: 'bulk_queue_wizard',
    title: 'Bulk Queue Wizard (100+)',
    subtitle: 'Assisted entry & high-volume verification',
    tooltipExplanation: 'Drag-and-drop 100+ PDF, JPG, PNG, CSV invoices with safe sequential extraction, side-by-side verification, and session resume.',
    category: 'Billing & Payments',
    icon: Layers,
    colorClass: 'bg-stone-900 hover:bg-stone-800 text-amber-300 shadow-stone-300',
    defaultPinned: true,
    execute: () => {
      window.dispatchEvent(new CustomEvent('open_bulk_queue_wizard'));
    },
  },
  {
    id: 'new_invoice',
    title: 'New Sales Invoice',
    subtitle: 'Create GST tax bill or Non-GST estimate',
    tooltipExplanation: 'Open full invoice creator to generate GST B2B/B2C invoices, compute tax, and generate A4/A5 or POS thermal receipts.',
    category: 'Billing & Payments',
    icon: Plus,
    colorClass: 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-200',
    defaultPinned: true,
    execute: (ctx) => ctx.onNewBill(),
  },
  {
    id: 'log_cash_expense',
    title: 'Log Cash Expense',
    subtitle: 'Record tea, courier & shop cash out',
    tooltipExplanation: 'Record minor shop expenses, tea/coffee, rickshaw freight, or cash refills directly into petty cash drawer.',
    category: 'Accounting & Imports',
    icon: Wallet,
    colorClass: 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-200',
    defaultPinned: true,
    execute: (ctx) => (ctx.onOpenCashExpense ? ctx.onOpenCashExpense() : ctx.onNavigateTab('expenses-ca')),
  },
  {
    id: 'quick_party_search',
    title: 'Quick Party Search',
    subtitle: 'Instant client & factory lookup',
    tooltipExplanation: 'Quick search for customers, manufacturers, phone numbers, GSTIN numbers, and open party ledgers in 1 click.',
    category: 'Tools & Copilot',
    icon: Building2,
    colorClass: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-200',
    defaultPinned: true,
    execute: (ctx) => (ctx.onOpenPartySearch ? ctx.onOpenPartySearch() : ctx.onNavigateTab('client-ledgers')),
  },
  {
    id: 'log_customer_payment',
    title: 'Log Customer Payment',
    subtitle: 'Record incoming payment & update ledger',
    tooltipExplanation: 'Record incoming payments, cheque receipts, or UPI transfers to immediately clear client overdue balance in ledgers.',
    category: 'Billing & Payments',
    icon: CreditCard,
    colorClass: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-200',
    defaultPinned: true,
    execute: (ctx) => ctx.onNavigateTab('client-ledgers'),
  },
  {
    id: 'generate_recurring',
    title: "Generate Today's Recurring",
    subtitle: 'Auto-create active contracts due today',
    tooltipExplanation: 'One-click auto-generation of active monthly or quarterly retainer bills due on today’s date with zero manual re-typing.',
    category: 'Billing & Payments',
    icon: Repeat,
    colorClass: 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-200',
    defaultPinned: true,
    getDynamicBadge: (ctx) => {
      const todayStr = new Date().toISOString().split('T')[0];
      const dueCount = ctx.recurringBills.filter(
        (rb) => rb.status === 'active' && rb.nextDueDate <= todayStr
      ).length;
      if (dueCount > 0) {
        return { text: `${dueCount} Due Today`, color: 'bg-amber-400 text-slate-950 font-black' };
      }
      return null;
    },
    execute: (ctx) => {
      const todayStr = new Date().toISOString().split('T')[0];
      const dueTemplates = ctx.recurringBills.filter(
        (rb) => rb.status === 'active' && rb.nextDueDate <= todayStr
      );

      if (dueTemplates.length > 0 && ctx.onGenerateBillsFromTemplates) {
        ctx.onGenerateBillsFromTemplates(dueTemplates);
        ctx.setFeedbackMsg({
          text: `⚡ Successfully generated ${dueTemplates.length} recurring bill(s) for today!`,
          type: 'success',
        });
      } else {
        ctx.setFeedbackMsg({
          text: 'ℹ️ No recurring bills due today. Opening Recurring Bills Hub...',
          type: 'info',
        });
        ctx.onNavigateTab('recurring');
      }
    },
  },
  {
    id: 'new_challan',
    title: 'New Delivery Challan',
    subtitle: 'Issue dispatch gate pass for transport',
    tooltipExplanation: 'Issue dispatch gate pass & transport delivery notes before final tax invoice generation.',
    category: 'Dispatch & Logistics',
    icon: Truck,
    colorClass: 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-200',
    defaultPinned: true,
    execute: (ctx) => ctx.onNavigateTab('challans'),
  },
  {
    id: 'bag_calculator',
    title: 'Bag Price Calculator',
    subtitle: 'Compute weight, micron gauge & cost',
    tooltipExplanation: 'Calculate plastic bag unit weight, gauge thickness in microns, raw polymer rates, and pricing per 1,000 bags.',
    category: 'Tools & Copilot',
    icon: Calculator,
    colorClass: 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-200',
    defaultPinned: true,
    execute: (ctx) => (ctx.onOpenCalculator ? ctx.onOpenCalculator() : ctx.onNavigateTab('converter')),
  },
  {
    id: 'pay_manufacturer',
    title: 'Pay Manufacturer',
    subtitle: 'Record outgoing payment to supplier',
    tooltipExplanation: 'Log outgoing bank payments or cash settlements paid to factories and raw material suppliers.',
    category: 'Billing & Payments',
    icon: Factory,
    colorClass: 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-200',
    defaultPinned: true,
    execute: (ctx) => ctx.onNavigateTab('manufacturer-ledgers'),
  },
  {
    id: 'drop_excel',
    title: 'Drop Excel File',
    subtitle: 'Import bills or ledgers from sheet',
    tooltipExplanation: 'Bulk upload Excel (.xlsx) or CSV files to auto-import invoices, client ledgers, or product inventory records.',
    category: 'Accounting & Imports',
    icon: FileSpreadsheet,
    colorClass: 'bg-teal-600 hover:bg-teal-500 text-white shadow-teal-200',
    defaultPinned: true,
    execute: (ctx) => ctx.onNavigateTab('importer'),
  },
  {
    id: 'import_bank',
    title: 'Import Bank Statement',
    subtitle: 'Auto-reconcile payments from PDF/Excel',
    tooltipExplanation: 'Upload bank passbook PDFs or Excel bank statements to auto-match payment credits against open invoices.',
    category: 'Accounting & Imports',
    icon: Building2,
    colorClass: 'bg-cyan-700 hover:bg-cyan-600 text-white shadow-cyan-200',
    defaultPinned: false,
    execute: (ctx) => ctx.onNavigateTab('bank-importer'),
  },
  {
    id: 'followups',
    title: 'Follow-Ups & Reminders',
    subtitle: 'Send payment alerts via WhatsApp',
    tooltipExplanation: 'Review pending payment follow-ups and send instant payment reminders via WhatsApp with UPI QR link attached.',
    category: 'Dispatch & Logistics',
    icon: Clock,
    colorClass: 'bg-orange-600 hover:bg-orange-500 text-white shadow-orange-200',
    defaultPinned: false,
    getDynamicBadge: (ctx) => {
      if (ctx.pendingFollowupsCount > 0) {
        return { text: `${ctx.pendingFollowupsCount} Due`, color: 'bg-rose-500 text-white font-bold' };
      }
      return null;
    },
    execute: (ctx) => ctx.onNavigateTab('followups'),
  },
  {
    id: 'log_expense',
    title: 'Log Shop Expense',
    subtitle: 'Track overheads & CA audit files',
    tooltipExplanation: 'Record operational overheads, electricity, transport, and shop expenses for CA audit and P&L accounting.',
    category: 'Accounting & Imports',
    icon: ReceiptIndianRupee,
    colorClass: 'bg-slate-700 hover:bg-slate-600 text-white shadow-slate-200',
    defaultPinned: false,
    execute: (ctx) => ctx.onNavigateTab('expenses-ca'),
  },
  {
    id: 'manage_inventory',
    title: 'Manage Stock Inventory',
    subtitle: 'Track raw materials & finished goods',
    tooltipExplanation: 'Check stock levels for raw materials (LD, HM, PP granules) and finished plastic bags with low-stock alerts.',
    category: 'Dispatch & Logistics',
    icon: Package,
    colorClass: 'bg-sky-600 hover:bg-sky-500 text-white shadow-sky-200',
    defaultPinned: false,
    execute: (ctx) => ctx.onNavigateTab('inventory'),
  },
  {
    id: 'artworks_cdr',
    title: 'Artworks & CDR Files',
    subtitle: 'Printing plates & CDR file paths',
    tooltipExplanation: 'Access cylinder printing plate records, graphic design artwork CDR paths, and client approval statuses.',
    category: 'Tools & Copilot',
    icon: FolderOpen,
    colorClass: 'bg-fuchsia-600 hover:bg-fuchsia-500 text-white shadow-fuchsia-200',
    defaultPinned: false,
    execute: (ctx) => ctx.onNavigateTab('artworks'),
  },
  {
    id: 'ai_copilot',
    title: 'AI Business Copilot',
    subtitle: 'Ask AI to analyze bills or queries',
    tooltipExplanation: 'Ask the Gemini AI assistant business questions, analyze sales numbers, draft WhatsApp payment notices, or find bills.',
    category: 'Tools & Copilot',
    icon: Bot,
    colorClass: 'bg-blue-700 hover:bg-blue-600 text-white shadow-blue-300',
    defaultPinned: true,
    execute: (ctx) => (ctx.onOpenAIAssistant ? ctx.onOpenAIAssistant() : ctx.onNavigateTab('dashboard')),
  },
  {
    id: 'verify_gstin',
    title: 'Verify GSTIN Number',
    subtitle: 'Check government GST database',
    tooltipExplanation: 'Instantly verify taxpayer details, filing status, and legal business name against the official GST portal.',
    category: 'Tools & Copilot',
    icon: ShieldCheck,
    colorClass: 'bg-emerald-700 hover:bg-emerald-600 text-white shadow-emerald-300',
    defaultPinned: false,
    execute: (ctx) => (ctx.onOpenGSTChecker ? ctx.onOpenGSTChecker() : ctx.onNavigateTab('dashboard')),
  },
  {
    id: 'credit_debit_note',
    title: 'Credit / Debit Note',
    subtitle: 'Issue sales return or adjustment note',
    tooltipExplanation: 'Issue GST credit notes for sales returns or debit notes for price adjustments in compliance with GST rules.',
    category: 'Billing & Payments',
    icon: FileCode,
    colorClass: 'bg-violet-600 hover:bg-violet-500 text-white shadow-violet-200',
    defaultPinned: false,
    execute: (ctx) => ctx.onNavigateTab('notes'),
  },
  {
    id: 'payment_qr',
    title: 'Collect Payment via QR',
    subtitle: 'Show bank UPI & QR code to client',
    tooltipExplanation: 'Display custom bank UPI QR code on screen or thermal receipt for instant customer payment collection.',
    category: 'Billing & Payments',
    icon: QrCode,
    colorClass: 'bg-pink-600 hover:bg-pink-500 text-white shadow-pink-200',
    defaultPinned: false,
    execute: (ctx) => (ctx.onOpenPaymentQR ? ctx.onOpenPaymentQR() : ctx.onNavigateTab('client-ledgers')),
  },
];

export const QuickActionsPanel: React.FC<QuickActionsPanelProps> = ({
  onNavigateTab,
  onNewBill,
  onOpenCalculator,
  onOpenAIAssistant,
  onOpenGSTChecker,
  onOpenPaymentQR,
  onOpenPartySearch,
  onOpenCashExpense,
  onGenerateBillsFromTemplates,
  recurringBills = [],
  pendingFollowupsCount = 0,
}) => {
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('jainam_quick_actions_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.pinnedIds)) return parsed.pinnedIds;
      } catch (e) {}
    }
    return DEFAULT_PINNED_IDS;
  });

  const [layoutStyle, setLayoutStyle] = useState<'cards' | 'compact'>(() => {
    const saved = localStorage.getItem('jainam_quick_actions_config');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.layoutStyle) return parsed.layoutStyle;
      } catch (e) {}
    }
    return 'cards';
  });

  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'info' } | null>(null);

  // Save changes to localStorage whenever pinnedIds or layoutStyle changes
  useEffect(() => {
    localStorage.setItem(
      'jainam_quick_actions_config',
      JSON.stringify({ pinnedIds, layoutStyle })
    );
  }, [pinnedIds, layoutStyle]);

  // Context object passed to action executions
  const ctx: QuickActionContext = {
    onNavigateTab,
    onNewBill,
    onOpenCalculator,
    onOpenAIAssistant,
    onOpenGSTChecker,
    onOpenPaymentQR,
    onOpenPartySearch,
    onOpenCashExpense,
    onGenerateBillsFromTemplates,
    recurringBills,
    pendingFollowupsCount,
    setFeedbackMsg,
  };

  // Pinned actions in order
  const pinnedActions = pinnedIds
    .map((id) => MASTER_ACTION_CATALOG.find((a) => a.id === id))
    .filter(Boolean) as QuickActionDef[];

  const handleTogglePin = (id: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev; // Keep at least one
        return prev.filter((p) => p !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const handleResetDefaults = () => {
    setPinnedIds(DEFAULT_PINNED_IDS);
    setLayoutStyle('cards');
  };

  const handleMoveUp = (index: number) => {
    if (index <= 0) return;
    const next = [...pinnedIds];
    const temp = next[index - 1];
    next[index - 1] = next[index];
    next[index] = temp;
    setPinnedIds(next);
  };

  const handleMoveDown = (index: number) => {
    if (index >= pinnedIds.length - 1) return;
    const next = [...pinnedIds];
    const temp = next[index + 1];
    next[index + 1] = next[index];
    next[index] = temp;
    setPinnedIds(next);
  };

  // Categories for the customization modal
  const categories = ['All', 'Billing & Payments', 'Dispatch & Logistics', 'Accounting & Imports', 'Tools & Copilot'];

  const filteredCatalog = MASTER_ACTION_CATALOG.filter((action) => {
    const matchesCat = activeCategoryFilter === 'All' || action.category === activeCategoryFilter;
    const matchesSearch =
      action.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      action.subtitle.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/90 shadow-xs relative space-y-4">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span>Quick Actions</span>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-full">
                {pinnedActions.length} Actions
              </span>
            </h3>
            <p className="text-[11px] text-slate-500">
              One-click access to common daily business tasks. Customize layout anytime.
            </p>
          </div>
        </div>

        {/* Action Bar Controls */}
        <div className="flex items-center gap-2">
          {/* Toggle Layout Mode (Cards vs Compact Pills) */}
          <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-bold text-slate-600 border border-slate-200">
            <button
              type="button"
              onClick={() => setLayoutStyle('cards')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                layoutStyle === 'cards'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'hover:text-slate-900'
              }`}
              title="Expanded Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutStyle('compact')}
              className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1 ${
                layoutStyle === 'compact'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'hover:text-slate-900'
              }`}
              title="Compact Buttons View"
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Compact</span>
            </button>
          </div>

          {/* Customize Button */}
          <button
            type="button"
            onClick={() => setIsCustomizeOpen(true)}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs active:scale-95"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-300" />
            <span>Customize Panel</span>
          </button>
        </div>
      </div>

      {/* Feedback Toast Notification */}
      {feedbackMsg && (
        <div
          className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold transition-all ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-blue-50 text-blue-900 border-blue-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="p-1 hover:opacity-80 cursor-pointer ml-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Quick Action Buttons Grid */}
      {layoutStyle === 'cards' ? (
        /* EXPANDED CARDS GRID */
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {pinnedActions.map((action) => {
            const IconComp = action.icon;
            const badge = action.getDynamicBadge ? action.getDynamicBadge(ctx) : null;

            return (
              <div key={action.id} className="relative group">
                <button
                  type="button"
                  onClick={() => action.execute(ctx)}
                  title={action.tooltipExplanation || action.subtitle}
                  className="w-full h-full p-3.5 rounded-xl border border-slate-200/90 hover:border-indigo-400/80 bg-slate-50/50 hover:bg-white transition-all shadow-2xs hover:shadow-md text-left flex flex-col justify-between cursor-pointer active:scale-98"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className={`p-2 rounded-xl shadow-xs transition-transform group-hover:scale-105 ${action.colorClass}`}>
                        <IconComp className="w-4 h-4" />
                      </div>
                      {badge && (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full shadow-2xs ${badge.color}`}>
                          {badge.text}
                        </span>
                      )}
                    </div>
                    <h4 className="text-xs font-extrabold text-slate-900 group-hover:text-indigo-600 transition-colors line-clamp-1">
                      {action.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-tight">
                      {action.subtitle}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] font-bold text-indigo-600 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span>Launch Action</span>
                    <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                {/* Informative Hover Tooltip Popup */}
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-64 p-3 bg-slate-900 text-white rounded-xl shadow-xl text-[11px] font-normal leading-snug z-30 opacity-0 group-hover:opacity-100 transition-all pointer-events-none border border-slate-700">
                  <div className="font-bold text-indigo-300 mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{action.title}</span>
                  </div>
                  <p className="text-slate-200 text-[11px] leading-snug">
                    {action.tooltipExplanation || action.subtitle}
                  </p>
                  <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-x-6 border-x-transparent border-t-6 border-t-slate-900"></div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* COMPACT BUTTONS VIEW */
        <div className="flex flex-wrap gap-2">
          {pinnedActions.map((action) => {
            const IconComp = action.icon;
            const badge = action.getDynamicBadge ? action.getDynamicBadge(ctx) : null;

            return (
              <div key={action.id} className="relative group">
                <button
                  type="button"
                  onClick={() => action.execute(ctx)}
                  title={action.tooltipExplanation || action.subtitle}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all flex items-center gap-2 shadow-2xs active:scale-95 ${action.colorClass}`}
                >
                  <IconComp className="w-4 h-4 shrink-0" />
                  <span>{action.title}</span>
                  {badge && (
                    <span className={`ml-1 text-[9px] px-1.5 py-0.2 rounded-full ${badge.color}`}>
                      {badge.text}
                    </span>
                  )}
                </button>

                {/* Informative Hover Tooltip Popup for Compact Buttons */}
                <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-60 p-2.5 bg-slate-900 text-white rounded-xl shadow-xl text-[11px] font-normal leading-snug z-30 opacity-0 group-hover:opacity-100 transition-all pointer-events-none border border-slate-700">
                  <div className="font-bold text-indigo-300 mb-1 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                    <span>{action.title}</span>
                  </div>
                  <p className="text-slate-200 text-[10px] leading-snug">
                    {action.tooltipExplanation || action.subtitle}
                  </p>
                  <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-x-6 border-x-transparent border-t-6 border-t-slate-900"></div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CUSTOMIZE QUICK ACTIONS MODAL */}
      {isCustomizeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl w-full max-w-2xl border border-[#DFD8CC] overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="bg-[#FAF7F2] text-stone-900 border-b border-[#DFD8CC] px-5 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-800 rounded-xl border border-amber-300">
                  <SlidersHorizontal className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-stone-900">
                    Customize Quick Actions Panel
                  </h3>
                  <p className="text-xs text-stone-500">
                    Select & reorder the daily tasks visible on your Dashboard
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCustomizeOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-700 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Controls Bar inside Modal */}
            <div className="p-4 bg-[#FAF7F2] border-b border-[#DFD8CC] space-y-3 shrink-0">
              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategoryFilter(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        activeCategoryFilter === cat
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="px-2.5 py-1 text-xs font-bold text-slate-600 hover:text-rose-600 flex items-center gap-1 cursor-pointer transition-colors"
                  title="Reset to factory default actions layout"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Defaults</span>
                </button>
              </div>

              {/* Search Bar */}
              <input
                type="text"
                placeholder="Search actions catalog (e.g., 'Invoice', 'Payment', 'Calculator')..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Catalog List */}
            <div className="p-4 overflow-y-auto flex-1 space-y-2 custom-scrollbar">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex justify-between items-center">
                <span>Available Task Catalog ({filteredCatalog.length})</span>
                <span className="text-[11px] font-semibold text-slate-400">
                  Checked actions appear on Dashboard
                </span>
              </div>

              {filteredCatalog.map((action) => {
                const IconComp = action.icon;
                const isPinned = pinnedIds.includes(action.id);
                const pinnedIndex = pinnedIds.indexOf(action.id);

                return (
                  <div
                    key={action.id}
                    className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      isPinned
                        ? 'bg-indigo-50/50 border-indigo-200 shadow-2xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleTogglePin(action.id)}
                        className={`w-5 h-5 rounded flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                          isPinned
                            ? 'bg-indigo-600 border-indigo-600 text-white'
                            : 'border-slate-300 bg-white hover:border-slate-400'
                        }`}
                      >
                        {isPinned && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </button>

                      <div className={`p-2 rounded-lg text-white ${action.colorClass.split(' ')[0]}`}>
                        <IconComp className="w-4 h-4" />
                      </div>

                      <div>
                        <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                          <span>{action.title}</span>
                          <span className="text-[10px] px-2 py-0.2 rounded-full bg-slate-100 text-slate-600 font-semibold border border-slate-200">
                            {action.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {action.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Order adjustment controls if pinned */}
                    {isPinned && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveUp(pinnedIndex)}
                          disabled={pinnedIndex === 0}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move Up"
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveDown(pinnedIndex)}
                          disabled={pinnedIndex === pinnedIds.length - 1}
                          className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                          title="Move Down"
                        >
                          ▼
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="bg-[#FAF7F2] px-5 py-3 border-t border-[#DFD8CC] flex items-center justify-between shrink-0">
              <span className="text-xs text-stone-600 font-medium">
                {pinnedIds.length} actions currently active on your Dashboard
              </span>

              <button
                type="button"
                onClick={() => setIsCustomizeOpen(false)}
                className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
              >
                Done / Save Layout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
