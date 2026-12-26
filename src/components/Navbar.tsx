import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Plus,
  ChevronDown,
  Menu,
  Wrench,
  Scale,
  CheckSquare,
  Sparkles,
  BookOpen,
  Compass,
  Smartphone,
  ShieldCheck,
  HelpCircle,
  FilePlus2,
  ReceiptIndianRupee,
  CloudUpload,
  Building2,
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertTriangle,
  Database,
  RefreshCw,
} from 'lucide-react';

import { Bill, Party, InventoryItem, Expense } from '../types';
import { getDataHealthStatus, DataHealthStatus } from '../utils/autoBackupEngine';
import { VersionManager, CURRENT_APP_VERSION } from '../utils/VersionManager';
import { OfflineSyncManager } from './OfflineSyncManager';
import { LocalStorageSyncStatus } from './LocalStorageSyncStatus';
import { UpdateStatusBar } from './UpdateStatusBar';
import { UserAccountMenu } from './UserAccountMenu';

export type ActiveTab =
  | 'dashboard'
  | 'bills'
  | 'recurring'
  | 'followups'
  | 'client-ledgers'
  | 'manufacturer-ledgers'
  | 'inventory'
  | 'challans'
  | 'notes'
  | 'expenses-ca'
  | 'artworks'
  | 'bank-reconciliation'
  | 'bank-importer'
  | 'importer'
  | 'converter'
  | 'invoice-designer'
  | 'offline-sync'
  | 'sqlite-costing'
  | 'bill-linking';

export type LedgerSeriesMode = 'gst' | 'non_gst' | 'master';

export type SearchResultKind = 'customer' | 'bill' | 'inventory';

export interface UnifiedSearchResult {
  id: string;
  kind: SearchResultKind;
  title: string;
  subtitle: string;
  badgeText?: string;
  badgeType?: 'customer' | 'manufacturer' | 'unpaid' | 'paid' | 'partially_paid' | 'stock' | 'low_stock';
  amountText?: string;
  dateText?: string;
  data: Party | Bill | InventoryItem;
}

export interface ParsedNLQ {
  isNLQ: boolean;
  targetTab: ActiveTab;
  targetTabLabel: string;
  searchTerm: string;
  datePreset?: 'all' | 'today' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_fy';
  dateFilterLabel?: string;
  paymentStatus?: 'all' | 'unpaid' | 'partially_paid' | 'overdue' | 'fully_paid';
  statusLabel?: string;
  explanation: string;
}

export function parseNaturalLanguageQuery(query: string): ParsedNLQ {
  const raw = query.trim();
  const lower = raw.toLowerCase();

  if (!raw || raw.length < 3) {
    return {
      isNLQ: false,
      targetTab: 'bills',
      targetTabLabel: 'Bills & Costing',
      searchTerm: raw,
      explanation: '',
    };
  }

  const nlqTriggers = [
    'show me', 'show', 'find', 'get', 'list', 'bring up', 'display', 'filter', 'open', 'view',
    'bills for', 'bills from', 'invoices for', 'invoices from', 'orders for', 'orders from',
    'from last week', 'last week', 'this week', 'this month', 'last month', 'today', 'yesterday', 'this fy',
    'unpaid', 'overdue', 'paid bills', 'low stock', 'pending payment', 'client ledger', 'client ledgers', 'mfg ledger',
  ];

  if (!nlqTriggers.some((trig) => lower.includes(trig))) {
    return {
      isNLQ: false,
      targetTab: 'bills',
      targetTabLabel: 'Bills & Costing',
      searchTerm: raw,
      explanation: '',
    };
  }

  let targetTab: ActiveTab = 'bills';
  let targetTabLabel = 'Bills & Costing';

  if (/\b(inventory|stock|items|products|materials|low stock)\b/.test(lower)) {
    targetTab = 'inventory';
    targetTabLabel = 'Stock Inventory';
  } else if (/\b(client|clients|customer|customers|receivables)\b/.test(lower)) {
    targetTab = 'client-ledgers';
    targetTabLabel = 'Client Ledgers';
  } else if (/\b(manufacturer|manufacturers|mfg|vendor|vendors|supplier|suppliers|payables)\b/.test(lower)) {
    targetTab = 'manufacturer-ledgers';
    targetTabLabel = 'Manufacturer Ledgers';
  } else if (/\b(followup|followups|whatsapp|reminder|reminders)\b/.test(lower)) {
    targetTab = 'followups';
    targetTabLabel = 'Order Follow-ups';
  } else if (/\b(challan|challans|delivery)\b/.test(lower)) {
    targetTab = 'challans';
    targetTabLabel = 'Delivery Challans';
  } else if (/\b(note|notes|credit note|debit note)\b/.test(lower)) {
    targetTab = 'notes';
    targetTabLabel = 'Credit & Debit Notes';
  } else if (/\b(recurring|contract|contracts)\b/.test(lower)) {
    targetTab = 'recurring';
    targetTabLabel = 'Recurring Contracts';
  } else if (/\b(expense|expenses|ca|tax|gst expense)\b/.test(lower)) {
    targetTab = 'expenses-ca';
    targetTabLabel = 'Purchase & Expense';
  } else if (/\b(artwork|artworks|cdr|design|designs)\b/.test(lower)) {
    targetTab = 'artworks';
    targetTabLabel = 'Artwork & CDR Files';
  } else if (/\b(reconciliation|reconcile|discrepancies|matched)\b/.test(lower)) {
    targetTab = 'bank-reconciliation';
    targetTabLabel = 'Bank Reconciliation';
  } else if (/\b(bank|statement)\b/.test(lower)) {
    targetTab = 'bank-importer';
    targetTabLabel = 'Bank Statement Import';
  }

  return {
    isNLQ: true,
    targetTab,
    targetTabLabel,
    searchTerm: raw,
    explanation: `Switch to ${targetTabLabel}`,
  };
}

const PAGE_TITLES: Record<ActiveTab, string> = {
  dashboard: 'Financial Overview',
  bills: 'Invoices & Costing',
  recurring: 'Recurring Contracts',
  followups: 'Order Follow-ups',
  'client-ledgers': 'Client Ledgers',
  'manufacturer-ledgers': 'Manufacturer Ledgers',
  inventory: 'Items & Inventory',
  challans: 'Delivery Challans',
  notes: 'Credit & Debit Notes',
  'expenses-ca': 'Purchase & Expense',
  artworks: 'Design Files & Assets',
  'bank-reconciliation': 'Bank Reconciliation',
  'bank-importer': 'Bank Statement Import',
  importer: 'Bulk Excel Importer',
  converter: 'Unit Converter',
  'invoice-designer': 'Invoice Designer',
  'offline-sync': 'Sync & Data Status',
  'sqlite-costing': 'SQLite Costing Engine',
  'bill-linking': 'Link Sales ↔ Purchases',
};

interface Props {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  globalSearchQuery?: string;
  onGlobalSearchChange?: (query: string) => void;
  parties?: Party[];
  bills?: Bill[];
  inventory?: InventoryItem[];
  expenses?: Expense[];
  onApplyCloudData?: (data: {
    bills: Bill[];
    parties: Party[];
    inventory: InventoryItem[];
    expenses: Expense[];
  }) => void;
  onSelectParty?: (party: Party) => void;
  onSelectBill?: (bill: Bill) => void;
  onSelectInventoryItem?: (item: InventoryItem) => void;
  onOpenUploadHelp: () => void;
  onOpenBackupSettings: () => void;
  onOpenDataRecovery?: () => void;
  onOpenRecentActions?: () => void;
  onOpenInstallGuide: () => void;
  onOpenNonGstVault: () => void;
  onOpenBagCalculator: () => void;
  onOpenGSTChecker: () => void;
  onOpenAIAssistant: () => void;
  onOpenERPGuide?: () => void;
  onOpenPaymentQR: () => void;
  onOpenBulkWhatsApp?: () => void;
  onOpenMasterCatalog?: () => void;
  onOpenOnboarding?: () => void;
  onOpenAdminControl?: () => void;
  isNonGstUnlocked: boolean;
  ledgerSeriesFilter?: LedgerSeriesMode;
  onChangeLedgerSeries?: (mode: LedgerSeriesMode) => void;
  isEasyMode?: boolean;
  onToggleEasyMode?: (enabled: boolean) => void;
  onNewBill: () => void;
  onNewPurchase?: () => void;
  onOpenAutoExtractor?: () => void;
  onOpenReportsCenter?: () => void;
  onOpenBankImporter?: () => void;
  onLockSession?: () => void;
  onToggleMobileSidebar?: () => void;
  onResetData: () => void;
  pendingFollowupsCount?: number;
  recurringDueCount?: number;
  billsCount?: number;
  partiesCount?: number;
  onNotify?: (msg: string) => void;
  onOpenCommandPalette?: () => void;
}

export const Navbar: React.FC<Props> = ({
  activeTab,
  setActiveTab,
  globalSearchQuery = '',
  onGlobalSearchChange,
  parties = [],
  bills = [],
  inventory = [],
  expenses = [],
  onApplyCloudData,
  onOpenBackupSettings,
  onOpenInstallGuide,
  onOpenBagCalculator,
  onOpenGSTChecker,
  onOpenERPGuide,
  onOpenMasterCatalog,
  onOpenOnboarding,
  onOpenAdminControl,
  isNonGstUnlocked,
  ledgerSeriesFilter = 'gst',
  onChangeLedgerSeries,
  isEasyMode = false,
  onToggleEasyMode,
  onNewBill,
  onNewPurchase,
  onOpenAutoExtractor,
  onOpenBankImporter,
  onLockSession,
  onToggleMobileSidebar,
  onNotify,
  onOpenCommandPalette,
}) => {
  const [openMenu, setOpenMenu] = useState<'status' | 'tools' | 'new' | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [healthStatus, setHealthStatus] = useState<DataHealthStatus>(() => getDataHealthStatus());
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);

  const rightZoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const refreshHealth = () => setHealthStatus(getDataHealthStatus());
    refreshHealth();
    const interval = setInterval(refreshHealth, 30000);
    window.addEventListener('jainam_storage_synced', refreshHealth);
    return () => {
      clearInterval(interval);
      window.removeEventListener('jainam_storage_synced', refreshHealth);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (rightZoneRef.current && !rightZoneRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleCheckUpdates = async () => {
    setIsCheckingUpdate(true);
    try {
      if (window.electronAPI?.checkForUpdates) {
        const res = await window.electronAPI.checkForUpdates();
        if (res?.hasUpdate) {
          onNotify?.(`Update v${res.version} available. Downloading in background.`);
          if (window.electronAPI.downloadUpdate) await window.electronAPI.downloadUpdate();
        } else {
          onNotify?.(`Jainam ERP is up to date (v${res?.currentVersion || CURRENT_APP_VERSION}).`);
        }
      } else {
        const res = await VersionManager.checkForUpdates();
        if (res.hasUpdate) {
          onNotify?.(`Update v${res.latest.version} is available.`);
        } else {
          onNotify?.(`Jainam ERP is up to date (v${res.current || CURRENT_APP_VERSION}).`);
        }
      }
    } catch {
      onNotify?.(`Running latest local build (v${CURRENT_APP_VERSION}).`);
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const pageTitle = PAGE_TITLES[activeTab] || 'Financial Overview';

  const statusColorClass = !isOnline
    ? 'bg-amber-500'
    : healthStatus.isDisabled
    ? 'bg-slate-400'
    : 'bg-emerald-500';

  const statusText = !isOnline ? 'Offline' : 'Synced';

  return (
    <header className="sticky top-0 z-30 h-14 bg-white/95 backdrop-blur-md border-b border-slate-200/80 no-print">
      <div className="flex items-center justify-between h-14 px-4 sm:px-6 gap-4 max-w-full">
        {/* LEFT ZONE: Mobile toggle + Page Title + Subtle Ledger Badge / Unlocked Switcher */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          {onToggleMobileSidebar && (
            <button
              type="button"
              onClick={onToggleMobileSidebar}
              className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Toggle navigation sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <h1 className="text-[15px] font-semibold tracking-tight text-slate-900 whitespace-nowrap truncate">
            {pageTitle}
          </h1>

          {isNonGstUnlocked ? (
            <div
              className="hidden sm:inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200/80 text-[11px] font-medium shrink-0"
              role="group"
              aria-label="Ledger Series Switcher"
            >
              {(
                [
                  { id: 'gst', label: 'GST' },
                  { id: 'non_gst', label: 'Vault' },
                  { id: 'master', label: 'Master' },
                ] as const
              ).map((seg) => {
                const isActive = ledgerSeriesFilter === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => onChangeLedgerSeries?.(seg.id)}
                    className={`px-2.5 py-0.5 rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {seg.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-medium whitespace-nowrap border border-slate-200/70">
              Series 1 GST
            </span>
          )}
        </div>

        {/* CENTER ZONE: Single clean rounded search bar */}
        <div className="flex-1 max-w-md min-w-0 hidden md:flex justify-center">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={globalSearchQuery}
              onChange={(e) => onGlobalSearchChange?.(e.target.value)}
              onFocus={() => {
                if (onOpenCommandPalette && !globalSearchQuery) {
                  onOpenCommandPalette();
                }
              }}
              placeholder="Search anything..."
              aria-label="Search anything"
              className="w-full h-9 pl-9 pr-14 rounded-full bg-slate-100/85 hover:bg-slate-100 focus:bg-white border border-transparent focus:border-slate-300 text-[13px] text-slate-800 placeholder:text-slate-400 outline-none transition-all"
            />
            <button
              type="button"
              onClick={() => onOpenCommandPalette?.()}
              className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-medium text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer hover:text-slate-600"
              title="Open Quick Command Search (Ctrl+K)"
            >
              Ctrl+K
            </button>
          </div>
        </div>

        {/* RIGHT ZONE: Strictly 4 compact controls */}
        <div className="flex items-center gap-2 shrink-0" ref={rightZoneRef}>
          {/* 1. Compact Status Dot + Synced */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'status' ? null : 'status'))}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              title="Sync & Data Health Status"
            >
              <span className={`w-2 h-2 rounded-full ${statusColorClass}`} />
              <span className="hidden sm:inline">{statusText}</span>
            </button>

            {openMenu === 'status' && (
              <div className="absolute right-0 top-full mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-lg z-50 p-3.5 text-xs text-slate-700 space-y-3">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <span className="font-semibold text-slate-900">Workspace Status</span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                    {isOnline ? (
                      <>
                        <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Online</span>
                      </>
                    ) : (
                      <>
                        <WifiOff className="w-3.5 h-3.5 text-amber-500" />
                        <span>Offline</span>
                      </>
                    )}
                  </span>
                </div>

                <div className="space-y-2 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-slate-400" />
                      <span>Data Health</span>
                    </span>
                    <span className="font-medium text-slate-800 flex items-center gap-1">
                      {healthStatus.isHealthy ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      )}
                      <span>{healthStatus.isHealthy ? 'Healthy' : healthStatus.statusLabel}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Sync Status</span>
                    <span className="font-medium text-slate-800">Local + SQLite Ready</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Snapshots</span>
                    <span className="text-slate-600">{healthStatus.detailText}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenBackupSettings();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[11px] transition-colors cursor-pointer"
                  >
                    Backups
                  </button>
                  <button
                    type="button"
                    disabled={isCheckingUpdate}
                    onClick={handleCheckUpdates}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-[11px] inline-flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3 h-3 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
                    <span>Check for Updates</span>
                  </button>
                </div>

                <div className="hidden">
                  <OfflineSyncManager />
                  <LocalStorageSyncStatus />
                  <UpdateStatusBar onNotify={onNotify} />
                </div>
              </div>
            )}
          </div>

          {/* 2. Tools Dropdown Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'tools' ? null : 'tools'))}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200/80 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden sm:inline">Tools</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {openMenu === 'tools' && (
              <div className="absolute right-0 top-full mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1.5 text-xs text-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenBagCalculator();
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5 text-slate-400" />
                  <span>Cost & Margin Calculator</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenGSTChecker();
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-slate-400" />
                  <span>GSTIN Checker</span>
                </button>
                {onToggleEasyMode && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onToggleEasyMode(!isEasyMode);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                      <span>Easy / Ivory Mode</span>
                    </span>
                    <span className="text-[10px] font-medium text-slate-500">
                      {isEasyMode ? 'On' : 'Off'}
                    </span>
                  </button>
                )}
                {onOpenMasterCatalog && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenMasterCatalog();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                    <span>Feature Catalog</span>
                  </button>
                )}
                {onOpenOnboarding && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenOnboarding();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Compass className="w-3.5 h-3.5 text-slate-400" />
                    <span>Setup Guide</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onOpenInstallGuide();
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                  <span>Install App</span>
                </button>
                {onOpenAdminControl && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenAdminControl();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>Admin Hub</span>
                  </button>
                )}
                {onOpenERPGuide && (
                  <div className="pt-1 mt-1 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenu(null);
                        onOpenERPGuide();
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center justify-between cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                        <span>Help & Guide</span>
                      </span>
                      <kbd className="text-[10px] text-slate-400 border border-slate-200 rounded px-1">?</kbd>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Single Primary + New Dropdown Button (Warm Copper #C87D4B) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'new' ? null : 'new'))}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#C87D4B] hover:bg-[#b86f3e] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
              <ChevronDown className="w-3 h-3 opacity-80" />
            </button>

            {openMenu === 'new' && (
              <div className="absolute right-0 top-full mt-2 w-60 bg-white border border-slate-200 rounded-xl shadow-lg z-50 py-1.5 text-xs text-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onNewBill();
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-[#C87D4B]" />
                  <span>New Sales Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    (onNewPurchase || onNewBill)();
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <ReceiptIndianRupee className="w-3.5 h-3.5 text-slate-500" />
                  <span>New Purchase Bill</span>
                </button>
                {onOpenAutoExtractor && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenAutoExtractor();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                  >
                    <CloudUpload className="w-3.5 h-3.5 text-slate-500" />
                    <span>Smart Invoice Scan (Bulk)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    if (onOpenBankImporter) {
                      onOpenBankImporter();
                    } else {
                      setActiveTab('bank-importer');
                    }
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Upload Bank Statement</span>
                </button>
              </div>
            )}
          </div>

          {/* 4. Account / Settings Icon */}
          <UserAccountMenu
            bills={bills}
            parties={parties}
            inventory={inventory}
            expenses={expenses}
            onApplyCloudData={onApplyCloudData}
            onNotify={onNotify}
            onOpenBackupSettings={onOpenBackupSettings}
            onOpenAdminControl={onOpenAdminControl}
            onLockSession={onLockSession}
          />
        </div>
      </div>
    </header>
  );
};
