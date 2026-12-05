import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Zap,
  Plus,
  X,
  ReceiptIndianRupee,
  ShoppingBag,
  Wallet,
  Scale,
  Calculator,
  ChevronUp,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  Building2,
  Search,
  Printer,
  FileText,
  UserPlus,
  Users,
} from 'lucide-react';

interface DashboardFloatingQuickActionsProps {
  onNewBill: () => void;
  onNewSale?: () => void;
  onAddExpense?: () => void;
  onCreateParty?: () => void;
  onOpenCreateParty?: () => void;
  onNewPurchase?: () => void;
  onGenerateReport?: () => void;
  onNavigateTab: (tab: any) => void;
  onOpenCalculator?: () => void;
  onOpenGSTChecker?: () => void;
  onOpenPartySearch?: () => void;
  onOpenCashExpense?: () => void;
  onGenerateDashboardPdf?: () => void;
}

export const DashboardFloatingQuickActions: React.FC<DashboardFloatingQuickActionsProps> = ({
  onNewBill,
  onNewSale,
  onAddExpense,
  onCreateParty,
  onOpenCreateParty,
  onNewPurchase,
  onGenerateReport,
  onNavigateTab,
  onOpenCalculator,
  onOpenGSTChecker,
  onOpenPartySearch,
  onOpenCashExpense,
  onGenerateDashboardPdf,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on Click Outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Toggle floating menu with Alt+Q
      if (e.altKey && (e.key === 'q' || e.key === 'Q')) {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      // Alt + S -> New Sale
      if (e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (onNewSale) onNewSale();
        else onNewBill();
      }
      // Alt + E -> Add Expense
      if (e.altKey && (e.key === 'e' || e.key === 'E')) {
        e.preventDefault();
        if (onAddExpense) onAddExpense();
        else if (onOpenCashExpense) onOpenCashExpense();
        else onNavigateTab('expenses-ca');
      }
      // Alt + P -> Create New Party
      if (e.altKey && (e.key === 'p' || e.key === 'P')) {
        e.preventDefault();
        if (onCreateParty) onCreateParty();
        else if (onOpenCreateParty) onOpenCreateParty();
        else if (onOpenPartySearch) onOpenPartySearch();
        else onNavigateTab('client-ledgers');
      }
      // Alt + R -> Generate Report
      if (e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        if (onGenerateReport) onGenerateReport();
        else if (onGenerateDashboardPdf) onGenerateDashboardPdf();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    onNewBill,
    onNewSale,
    onAddExpense,
    onCreateParty,
    onOpenCreateParty,
    onNewPurchase,
    onGenerateReport,
    onOpenCashExpense,
    onGenerateDashboardPdf,
    onNavigateTab,
    onOpenPartySearch,
  ]);

  const handleAction = (actionFn: () => void) => {
    setIsOpen(false);
    actionFn();
  };

  const handleCreateParty = () => {
    if (onCreateParty) onCreateParty();
    else if (onOpenCreateParty) onOpenCreateParty();
    else if (onOpenPartySearch) onOpenPartySearch();
    else onNavigateTab('client-ledgers');
  };

  // Frequently Used Tasks Menu: New Sale, Add Expense, Create New Party
  const primaryActions = [
    {
      id: 'new-sale',
      label: 'New Sale',
      subtitle: 'Create GST invoice or Non-GST estimate',
      badge: 'Alt + S',
      icon: ReceiptIndianRupee,
      iconBg: 'bg-emerald-500/20 text-emerald-400 group-hover:bg-emerald-500 group-hover:text-white',
      accentColor: 'group-hover:text-emerald-400',
      badgeColor: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/80',
      onClick: () => handleAction(onNewSale ? onNewSale : onNewBill),
    },
    {
      id: 'add-expense',
      label: 'Add Expense',
      subtitle: 'Log tea, courier, freight & petty cash',
      badge: 'Alt + E',
      icon: Wallet,
      iconBg: 'bg-amber-500/20 text-amber-400 group-hover:bg-amber-500 group-hover:text-white',
      accentColor: 'group-hover:text-amber-400',
      badgeColor: 'bg-amber-950/80 text-amber-300 border-amber-800/80',
      onClick: () =>
        handleAction(() => {
          if (onAddExpense) onAddExpense();
          else if (onOpenCashExpense) onOpenCashExpense();
          else onNavigateTab('expenses-ca');
        }),
    },
    {
      id: 'create-party',
      label: 'Create New Party',
      subtitle: 'Register customer or manufacturer ledger',
      badge: 'Alt + P',
      icon: UserPlus,
      iconBg: 'bg-indigo-500/20 text-indigo-400 group-hover:bg-indigo-500 group-hover:text-white',
      accentColor: 'group-hover:text-indigo-400',
      badgeColor: 'bg-indigo-950/80 text-indigo-300 border-indigo-800/80',
      onClick: () => handleAction(handleCreateParty),
    },
  ];

  return (
    <div ref={menuRef} className="fixed bottom-6 right-6 z-40 flex flex-col items-end no-print">
      {/* Expanded Quick Action Items Popup */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.95 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="mb-3 w-76 sm:w-84 bg-[#FAF8F5] border border-[#DFD8CC] rounded-2xl p-3 shadow-2xl text-stone-900 space-y-2.5"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-2 py-1 border-b border-[#DFD8CC]">
              <div className="flex items-center gap-2">
                <div className="p-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-300">
                  <Zap className="w-4 h-4 text-amber-700" />
                </div>
                <div>
                  <span className="text-xs font-black tracking-wide text-stone-900 uppercase block">
                    Quick Actions
                  </span>
                  <span className="text-[10px] text-stone-500">Frequently used tasks</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-stone-600 font-mono bg-stone-200 px-1.5 py-0.5 rounded border border-stone-300">
                  Alt+Q
                </span>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 text-stone-500 hover:text-stone-800 hover:bg-stone-200 rounded-lg cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* List of 3 Primary Frequently Used Tasks: New Sale, Add Expense, Create New Party */}
            <div className="space-y-1.5 pt-0.5">
              {primaryActions.map((act) => {
                const IconComponent = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.onClick}
                    className="w-full text-left p-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#DFD8CC] hover:border-amber-600/40 transition-all cursor-pointer flex items-center justify-between group shadow-2xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-2 rounded-xl shrink-0 ${act.iconBg} transition-all duration-200`}
                      >
                        <IconComponent className="w-4.5 h-4.5" />
                      </div>
                      <div className="min-w-0">
                        <div className={`text-xs font-black text-stone-900 ${act.accentColor} transition-colors truncate`}>
                          {act.label}
                        </div>
                        <div className="text-[10px] text-stone-500 truncate">
                          {act.subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 pl-2">
                      <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border uppercase font-mono ${act.badgeColor}`}>
                        {act.badge}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 text-stone-400 group-hover:text-stone-900 group-hover:translate-x-0.5 transition-all" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Secondary Utilities shortcut row */}
            <div className="pt-2 border-t border-[#DFD8CC] grid grid-cols-3 gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={() => handleAction(() => (onOpenPartySearch ? onOpenPartySearch() : onNavigateTab('client-ledgers')))}
                className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-stone-200 text-stone-700 hover:text-stone-900 border border-[#DFD8CC] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                title="Search customer/supplier directory"
              >
                <Search className="w-3 h-3 text-amber-700 shrink-0" />
                <span className="font-bold truncate">Lookup</span>
              </button>

              <button
                type="button"
                onClick={() => handleAction(() => (onOpenCalculator ? onOpenCalculator() : onNavigateTab('converter')))}
                className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-stone-200 text-stone-700 hover:text-stone-900 border border-[#DFD8CC] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                title="Industrial bag weight & costing calculator"
              >
                <Calculator className="w-3 h-3 text-emerald-700 shrink-0" />
                <span className="font-bold truncate">Calculator</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleAction(() => {
                    if (onGenerateReport) onGenerateReport();
                    else if (onGenerateDashboardPdf) onGenerateDashboardPdf();
                    else onNavigateTab('reports');
                  })
                }
                className="p-1.5 rounded-lg bg-[#FAF7F2] hover:bg-stone-200 text-stone-700 hover:text-stone-900 border border-[#DFD8CC] flex items-center justify-center gap-1 transition-colors cursor-pointer"
                title="Generate PDF report & financial summary"
              >
                <FileText className="w-3 h-3 text-purple-400 shrink-0" />
                <span className="font-bold truncate">Report</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Floating Action Button (FAB) */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`px-4 py-3 rounded-full shadow-2xl transition-all duration-200 flex items-center gap-2.5 cursor-pointer font-black text-xs tracking-wide z-50 border-2 select-none ${
          isOpen
            ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400 shadow-rose-900/40 ring-4 ring-rose-500/20'
            : 'bg-indigo-600 hover:bg-indigo-500 text-white border-indigo-400 shadow-indigo-900/40 ring-4 ring-indigo-500/20'
        }`}
        title="Quick Actions floating menu (Alt+Q)"
      >
        <div className="relative flex items-center justify-center">
          {isOpen ? (
            <X className="w-4.5 h-4.5 transition-transform" />
          ) : (
            <Zap className="w-4.5 h-4.5 text-amber-300 fill-amber-300 animate-pulse" />
          )}
        </div>
        <span className="font-black">
          {isOpen ? 'Close' : 'Quick Actions'}
        </span>
        {!isOpen && (
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span>
        )}
      </motion.button>
    </div>
  );
};
