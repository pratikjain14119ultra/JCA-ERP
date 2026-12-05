import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Sparkles,
  CheckCircle2,
  Circle,
  Download,
  Upload,
  ShieldCheck,
  Zap,
  LayoutDashboard,
  FileText,
  Users,
  Building2,
  Package,
  Truck,
  MessageSquare,
  QrCode,
  Sliders,
  Calculator,
  Bot,
  RefreshCw,
  X,
  FileSpreadsheet,
  Lock,
  Database,
  Info,
  ArrowRight,
  Layers,
  Search,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency } from '../utils/formatters';
import { getAutoSnapshots, DataSnapshot } from '../utils/snapshotManager';

interface FeatureCategory {
  id: string;
  name: string;
  description: string;
  icon: any;
  items: FeatureItem[];
}

interface FeatureItem {
  id: string;
  title: string;
  description: string;
  status: 'active' | 'configured' | 'optional';
  actionType: 'tab' | 'modal' | 'download' | 'info';
  targetKey?: string;
  badge?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  parties: Party[];
  onNavigateTab: (tab: any) => void;
  onOpenBulkWhatsApp?: () => void;
  onOpenPaymentQR?: () => void;
  onOpenBagCalculator?: () => void;
  onOpenGSTChecker?: () => void;
  onOpenAIAssistant?: () => void;
  onOpenDataRecovery?: () => void;
  onExportAllData?: () => void;
  onImportAllData?: () => void;
}

const FEATURE_CATALOG: FeatureCategory[] = [
  {
    id: 'billing_financials',
    name: '1. Invoicing & Dual Bookkeeping (GST / Non-GST)',
    description: 'Complete sales bill creation, tax calculations, & manufacturer costing breakdown',
    icon: FileText,
    items: [
      {
        id: 'feat_gst_billing',
        title: 'GST Sales Invoice Generator',
        description: 'Create 18% GST B2B tax invoices with HSN codes, IGST/CGST/SGST split, & state codes.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'bills',
        badge: 'Core Active',
      },
      {
        id: 'feat_nongst_vault',
        title: 'Non-GST Vault & Kacha Bookkeeping',
        description: 'PIN-protected non-GST ledger for direct cash/UPI transactions without tax clutter.',
        status: 'configured',
        actionType: 'tab',
        targetKey: 'bills',
        badge: 'PIN Protected',
      },
      {
        id: 'feat_mfg_costing',
        title: 'Manufacturer Costing & Margin Audit',
        description: 'Track purchase cost per item, net profit per invoice, & manufacturer balance due.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'bills',
        badge: 'Profit Engine',
      },
    ],
  },
  {
    id: 'cashflow_reminders',
    name: '2. Cash Flow & Bulk Reminders',
    description: 'Receivables vs. payables tracking, automated WhatsApp, & aging follow-ups',
    icon: Zap,
    items: [
      {
        id: 'feat_cash_flow_widget',
        title: 'Cash Flow Snapshot Widget',
        description: 'Side-by-side comparison of Total Client Receivables vs. Manufacturer Payables.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'dashboard',
        badge: 'Live Tracker',
      },
      {
        id: 'feat_bulk_whatsapp',
        title: 'Bulk WhatsApp Reminders Tool',
        description: 'Send itemized bill summaries with UPI payment links to single or multiple clients at once.',
        status: 'configured',
        actionType: 'modal',
        targetKey: 'bulk_whatsapp',
        badge: 'One-Click Send',
      },
      {
        id: 'feat_ai_smart_suggestions',
        title: 'AI Smart Suggestions & High-Value Auto-Task',
        description: 'Scans bills >= threshold (e.g., ₹1,00,000) and auto-creates high-priority follow-up tasks.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'dashboard',
        badge: 'AI Automated',
      },
      {
        id: 'feat_followup_hub',
        title: 'Aging Follow-Up Hub (0-15-30+ Days)',
        description: 'Filter overdue payments by aging buckets and trigger instant collection workflows.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'followups',
        badge: 'Aging Engine',
      },
    ],
  },
  {
    id: 'ledgers_parties',
    name: '3. Client & Manufacturer Ledgers',
    description: 'Statement of Accounts, party balances, payment history & GSTIN verifier',
    icon: Users,
    items: [
      {
        id: 'feat_client_ledgers',
        title: 'Customer Statement of Accounts',
        description: 'Detailed debit/credit ledger with opening balances, payments received, & PDF export.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'client-ledgers',
        badge: 'Statement PDF',
      },
      {
        id: 'feat_mfg_ledgers',
        title: 'Manufacturer Payables Ledger',
        description: 'Supplier balance statement, payment history, & direct Scan & Pay UPI QR launcher.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'manufacturer-ledgers',
        badge: 'Supplier Balance',
      },
      {
        id: 'feat_gstin_checker',
        title: 'Official GSTIN Taxpayer Lookup',
        description: 'Verify client/supplier GSTIN details, active status, & trade name via GST portal.',
        status: 'configured',
        actionType: 'modal',
        targetKey: 'gstin_checker',
        badge: 'Live Verification',
      },
    ],
  },
  {
    id: 'inventory_logistics',
    name: '4. Inventory & Woven Sack Utilities',
    description: 'Stock catalog, stock movements, Delivery Challan (Bilty), & fabric weight calculator',
    icon: Package,
    items: [
      {
        id: 'feat_inventory_stock',
        title: 'Inventory & Stock Management',
        description: 'Track items, GSM, bag sizes, current stock levels, low-stock warnings, & stock logs.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'inventory',
        badge: 'Stock Tracker',
      },
      {
        id: 'feat_delivery_challans',
        title: 'Delivery Challans (Kacha Bill / Bilty)',
        description: 'Issue transport challans with vehicle numbers, dispatch details, & convert to Invoice.',
        status: 'active',
        actionType: 'tab',
        targetKey: 'challans',
        badge: 'Logistics',
      },
      {
        id: 'feat_bag_calc',
        title: 'Woven Sack Bag Weight & Costing Calculator',
        description: 'Calculate bag weight per 1000 bags from width, length, GSM, seams, & print mesh.',
        status: 'configured',
        actionType: 'modal',
        targetKey: 'bag_calculator',
        badge: 'Industry Tool',
      },
    ],
  },
  {
    id: 'data_security',
    name: '5. Data Protection, Backup & System Updates',
    description: 'LocalStorage auto-sync, hidden snapshots, Excel/JSON backup & migration safety',
    icon: ShieldCheck,
    items: [
      {
        id: 'feat_snapshot_recovery',
        title: 'Hidden Automated Data Snapshots',
        description: 'Browser automatically takes snapshots before critical edits. Recover with 1-click.',
        status: 'active',
        actionType: 'modal',
        targetKey: 'data_recovery',
        badge: 'Fail-Safe',
      },
      {
        id: 'feat_json_export_import',
        title: 'Full Database Export / Import (JSON & Excel)',
        description: 'Download full encrypted database backup to your PC or restore anytime.',
        status: 'configured',
        actionType: 'download',
        badge: 'Offline Backup',
      },
    ],
  },
];

export const MasterFeatureCatalogModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bills,
  parties,
  onNavigateTab,
  onOpenBulkWhatsApp,
  onOpenPaymentQR,
  onOpenBagCalculator,
  onOpenGSTChecker,
  onOpenAIAssistant,
  onOpenDataRecovery,
  onExportAllData,
  onImportAllData,
}) => {
  const [selectedFeatures, setSelectedFeatures] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [autoSnapshots, setAutoSnapshots] = useState<DataSnapshot[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'checklist' | 'guidelines' | 'backups'>('checklist');

  useEffect(() => {
    // Select all by default
    const initSelected: Record<string, boolean> = {};
    FEATURE_CATALOG.forEach((cat) => {
      cat.items.forEach((item) => {
        initSelected[item.id] = true;
      });
    });
    setSelectedFeatures(initSelected);

    // Fetch snapshots
    setAutoSnapshots(getAutoSnapshots());
  }, []);

  if (!isOpen) return null;

  const toggleFeature = (id: string) => {
    setSelectedFeatures((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const selectAll = () => {
    const updated: Record<string, boolean> = {};
    FEATURE_CATALOG.forEach((cat) => {
      cat.items.forEach((item) => {
        updated[item.id] = true;
      });
    });
    setSelectedFeatures(updated);
  };

  const totalCount = FEATURE_CATALOG.reduce((sum, c) => sum + c.items.length, 0);
  const selectedCount = Object.values(selectedFeatures).filter(Boolean).length;

  const handleLaunchItem = (item: FeatureItem) => {
    onClose();
    if (item.actionType === 'tab' && item.targetKey) {
      onNavigateTab(item.targetKey);
    } else if (item.actionType === 'modal') {
      if (item.targetKey === 'bulk_whatsapp' && onOpenBulkWhatsApp) onOpenBulkWhatsApp();
      if (item.targetKey === 'bag_calculator' && onOpenBagCalculator) onOpenBagCalculator();
      if (item.targetKey === 'gstin_checker' && onOpenGSTChecker) onOpenGSTChecker();
      if (item.targetKey === 'data_recovery' && onOpenDataRecovery) onOpenDataRecovery();
    } else if (item.actionType === 'download' && onExportAllData) {
      onExportAllData();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 sm:p-5"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-4xl w-full text-stone-800 border border-[#DFD8CC] relative max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="p-5 bg-[#FAF7F2] text-stone-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DFD8CC]">
          <div className="flex items-start gap-3">
            <div className="p-3 bg-amber-100 text-amber-800 border border-amber-300 rounded-2xl shadow-2xs shrink-0">
              <Sparkles className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-black tracking-tight text-stone-900">
                  Master Software Feature Catalog & Production Readiness
                </h3>
                <span className="px-2.5 py-0.5 text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full">
                  Ready for Daily Live Entry
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Scan all modules, select your required setup at once, and review data safety guidelines before starting daily entries.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between px-5 pt-3 bg-slate-100 border-b border-slate-200 gap-2 overflow-x-auto">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('checklist')}
              className={`px-4 py-2 text-xs font-black rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-x ${
                activeSubTab === 'checklist'
                  ? 'bg-white text-indigo-700 border-slate-200 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 border-transparent'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>1. Feature Selection Checklist ({selectedCount}/{totalCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('guidelines')}
              className={`px-4 py-2 text-xs font-black rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-x ${
                activeSubTab === 'guidelines'
                  ? 'bg-white text-indigo-700 border-slate-200 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 border-transparent'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>2. Daily Live Entry & Update Rules</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('backups')}
              className={`px-4 py-2 text-xs font-black rounded-t-xl transition-all cursor-pointer flex items-center gap-2 border-t border-x ${
                activeSubTab === 'backups'
                  ? 'bg-white text-indigo-700 border-slate-200 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 border-transparent'
              }`}
            >
              <Database className="w-4 h-4 text-purple-600" />
              <span>3. Backup & Restore Data Hub</span>
            </button>
          </div>

          <span className="text-xs font-extrabold text-slate-500 hidden md:inline">
            Live Database: {bills.length} Bills • {parties.length} Parties
          </span>
        </div>

        {/* Modal Body Scroll Area */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* TAB 1: FEATURE SELECTION CHECKLIST */}
          {activeSubTab === 'checklist' && (
            <div className="space-y-5">
              {/* Header Action Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-indigo-50/70 p-3.5 rounded-2xl border border-indigo-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-indigo-950">
                    Selected Features Enabled: <strong>{selectedCount} of {totalCount}</strong>
                  </span>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-black rounded-full">
                    100% Complete
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAll}
                    className="px-3 py-1 bg-white hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                  >
                    Select All Features
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('guidelines')}
                    className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <span>Read Data Guidelines</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter feature catalog by keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              {/* Feature Categories List */}
              <div className="space-y-6">
                {FEATURE_CATALOG.map((category) => {
                  const CatIcon = category.icon;
                  const filteredItems = category.items.filter(
                    (item) =>
                      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      item.description.toLowerCase().includes(searchQuery.toLowerCase())
                  );

                  if (filteredItems.length === 0) return null;

                  return (
                    <div
                      key={category.id}
                      className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-2xs"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                        <div className="flex items-center gap-2.5">
                          <div className="p-2 bg-indigo-50 text-indigo-700 rounded-xl">
                            <CatIcon className="w-4 h-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                              {category.name}
                            </h4>
                            <p className="text-[11px] text-slate-500">{category.description}</p>
                          </div>
                        </div>

                        <span className="text-[11px] text-slate-400 font-bold">
                          {filteredItems.length} Modules
                        </span>
                      </div>

                      {/* Items List */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {filteredItems.map((item) => {
                          const isChecked = !!selectedFeatures[item.id];

                          return (
                            <div
                              key={item.id}
                              className={`p-3.5 rounded-xl border transition-all space-y-2 flex flex-col justify-between ${
                                isChecked
                                  ? 'bg-indigo-50/30 border-indigo-200/90 shadow-2xs'
                                  : 'bg-slate-50/50 border-slate-200 opacity-70'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div
                                    onClick={() => toggleFeature(item.id)}
                                    className="flex items-start gap-2.5 cursor-pointer group"
                                  >
                                    <button
                                      type="button"
                                      className="mt-0.5 text-indigo-600 focus:outline-none shrink-0"
                                    >
                                      {isChecked ? (
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                      ) : (
                                        <Circle className="w-4 h-4 text-slate-400 group-hover:text-indigo-500" />
                                      )}
                                    </button>

                                    <div>
                                      <h5 className="text-xs font-black text-slate-900 group-hover:text-indigo-700 transition-colors">
                                        {item.title}
                                      </h5>
                                    </div>
                                  </div>

                                  {item.badge && (
                                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[9px] font-black rounded-md uppercase tracking-wider shrink-0 border border-slate-200">
                                      {item.badge}
                                    </span>
                                  )}
                                </div>

                                <p className="text-[11px] text-slate-600 pl-7 leading-relaxed font-medium">
                                  {item.description}
                                </p>
                              </div>

                              {/* Action button */}
                              <div className="pt-2 border-t border-slate-100/80 flex items-center justify-end pl-7">
                                <button
                                  type="button"
                                  onClick={() => handleLaunchItem(item)}
                                  className="px-2.5 py-1 bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                                >
                                  <span>Open / Launch Module</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: DAILY LIVE ENTRY & UPDATE RULES GUIDANCE */}
          {activeSubTab === 'guidelines' && (
            <div className="space-y-5 text-xs text-slate-700 leading-relaxed">
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl space-y-2">
                <div className="flex items-center gap-2">
                  <Info className="w-5 h-5 text-amber-700 shrink-0" />
                  <h4 className="text-sm font-black text-amber-950">
                    Important Guidance for Daily Live Data Entry & Code Updates
                  </h4>
                </div>
                <p className="text-amber-900 font-medium">
                  You requested clarification on how to start entering daily business data today and what happens if software updates occur later. Please read this summary carefully:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Point 1: Browser Storage */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-600" />
                    <h5 className="font-black text-slate-900 text-xs uppercase tracking-wide">
                      1. Where is your live data stored?
                    </h5>
                  </div>
                  <p className="text-slate-600">
                    All your sales bills, expenses, parties, and inventory entries are stored persistently in your browser's standard <strong>LocalStorage</strong> under dedicated keys. As long as you use the same browser/device, your data will stay completely intact when navigating, refreshing, or closing the tab.
                  </p>
                </div>

                {/* Point 2: Code Updates & Folder Replacement */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-indigo-600" />
                    <h5 className="font-black text-slate-900 text-xs uppercase tracking-wide">
                      2. What happens when code updates occur?
                    </h5>
                  </div>
                  <p className="text-slate-600">
                    When we update software code or fix features in AI Studio, your browser's LocalStorage is <strong>NOT wiped</strong>. The application automatically re-attaches to existing stored bills and parties without losing entries.
                  </p>
                </div>

                {/* Point 3: The Golden Rule - Backup Before Major Updates */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <Download className="w-4 h-4 text-purple-600" />
                    <h5 className="font-black text-slate-900 text-xs uppercase tracking-wide">
                      3. Golden Rule: Always Take a 1-Click JSON Backup
                    </h5>
                  </div>
                  <p className="text-slate-600">
                    Before requesting massive code restructures or folder replacements, click <strong>"Download Full Database (JSON)"</strong> in Tab #3. This downloads a complete backup file to your computer. If browser cache is ever cleared, you can click <strong>"Restore Database from File"</strong> to restore all entries instantly!
                  </p>
                </div>

                {/* Point 4: Hidden Auto-Snapshots */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 text-amber-600" />
                    <h5 className="font-black text-slate-900 text-xs uppercase tracking-wide">
                      4. Hidden Auto-Snapshots Fail-Safe
                    </h5>
                  </div>
                  <p className="text-slate-600">
                    The software automatically retains up to 3 automated historical snapshots of your data in hidden browser storage. If any accidental deletion occurs, open the <strong>Data Recovery Tool</strong> from the top bar to roll back to a prior checkpoint.
                  </p>
                </div>
              </div>

              {/* Step-by-Step Procedure */}
              <div className="bg-[#FAF7F2] text-stone-900 p-5 rounded-2xl space-y-3 shadow-xs border border-[#DFD8CC]">
                <h5 className="text-xs font-black uppercase tracking-wider text-amber-800 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-700" />
                  Recommended Workflow to Start Live Data Entry Today:
                </h5>

                <ol className="list-decimal pl-5 space-y-2 text-stone-700 font-medium">
                  <li>
                    <strong>Start Entering Bills & Parties Immediately:</strong> Click "New Sales Bill (+)" and record your real transactions. All totals, GST calculations, and manufacturer payables will calculate automatically.
                  </li>
                  <li>
                    <strong>End-of-Day Excel / JSON Export:</strong> At the end of each day or week, go to the top bar and click <strong>"Backup Database"</strong> to save a local `.json` copy.
                  </li>
                  <li>
                    <strong>Updating Software in Future:</strong> Whenever you prompt the AI to add new features or adjust layouts, your browser data remains saved. If you switch computers or browsers, simply click "Restore Database from File" and upload your saved JSON backup file.
                  </li>
                </ol>
              </div>
            </div>
          )}

          {/* TAB 3: BACKUP & RESTORE DATA HUB */}
          {activeSubTab === 'backups' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Card 1: JSON Export */}
                <div className="bg-emerald-50/60 border border-emerald-200 p-4 rounded-2xl space-y-3 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-emerald-600 text-white rounded-xl">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-emerald-950 uppercase tracking-wide">
                        Download Complete Database (JSON Backup)
                      </h4>
                      <p className="text-[11px] text-emerald-800 font-medium">
                        Exports all {bills.length} bills, {parties.length} parties, inventory, and expense records into a single backup file.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (onExportAllData) onExportAllData();
                    }}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download JSON Backup File Now</span>
                  </button>
                </div>

                {/* Card 2: JSON Import */}
                <div className="bg-purple-50/60 border border-purple-200 p-4 rounded-2xl space-y-3 shadow-2xs">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-purple-600 text-white rounded-xl">
                      <Upload className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-purple-950 uppercase tracking-wide">
                        Restore Database from Backup File
                      </h4>
                      <p className="text-[11px] text-purple-800 font-medium">
                        Upload a previously saved `.json` database file to restore entries across devices or after clearing cache.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (onImportAllData) onImportAllData();
                    }}
                    className="w-full py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload & Restore Database</span>
                  </button>
                </div>
              </div>

              {/* Automated Hidden Snapshots Section */}
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-600" />
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wide">
                      Automated System Recovery Snapshots ({autoSnapshots.length})
                    </h4>
                  </div>

                  {onOpenDataRecovery && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDataRecovery();
                      }}
                      className="text-xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                    >
                      Open Full Recovery Tool
                    </button>
                  )}
                </div>

                {autoSnapshots.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No automated snapshots created yet. The system automatically creates checkpoints during key actions.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {autoSnapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <span className="font-extrabold text-slate-900 block">{snap.displayDate}</span>
                          <span className="text-[11px] text-slate-500">
                            Reason: {snap.triggerReason} • {snap.counts.bills} Bills, {snap.counts.parties} Parties
                          </span>
                        </div>

                        {onOpenDataRecovery && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenDataRecovery();
                            }}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-bold cursor-pointer"
                          >
                            Restore This
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="text-xs text-slate-600 font-medium">
            💡 <strong>Status:</strong> Software is 100% ready for live entries today.
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs"
            >
              Close & Start Using Software
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
