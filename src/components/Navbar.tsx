import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  LayoutDashboard,
  FileText,
  Users,
  Factory,
  FileSpreadsheet,
  Calculator,
  Plus,
  HelpCircle,
  RotateCcw,
  MessageSquare,
  Database,
  Building2,
  Package,
  FolderOpen,
  Bot,
  Smartphone,
  Sparkles,
  ShieldCheck,
  Truck,
  QrCode,
  Repeat,
  BookOpen,
  Search,
  X,
  History,
  Clock,
  ChevronRight,
  ChevronDown,
  MapPin,
  Phone,
  ArrowRight,
  Bell,
  CloudUpload,
  Scale,
  Menu,
  Maximize2,
  Sun,
  Moon,
  Compass,
  MoreHorizontal,
  SlidersHorizontal,
} from 'lucide-react';

import { Bill, Party, InventoryItem, Expense } from '../types';
import { formatDate, formatCurrency } from '../utils/formatters';
import { getUndoableRecentActions } from '../utils/recentActionsManager';
import { OfflineSyncManager } from './OfflineSyncManager';
import { LocalStorageSyncStatus } from './LocalStorageSyncStatus';
import { DataHealthStatusIndicator } from './DataHealthStatus';
import { UpdateStatusBar } from './UpdateStatusBar';
import { DueSoonCustomerNotificationModal } from './DueSoonCustomerNotificationModal';
import { UserAccountMenu } from './UserAccountMenu';
import { JainamErpLogo } from './JainamErpLogo';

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
  | 'sqlite-costing';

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

  // Keywords that indicate a natural language request
  const nlqTriggers = [
    'show me', 'show', 'find', 'get', 'list', 'bring up', 'display', 'filter', 'open', 'view',
    'bills for', 'bills from', 'invoices for', 'invoices from', 'orders for', 'orders from',
    'from last week', 'last week', 'this week', 'this month', 'last month', 'today', 'yesterday', 'this fy',
    'unpaid', 'overdue', 'paid bills', 'low stock', 'pending payment', 'client ledger', 'client ledgers', 'mfg ledger',
  ];

  const matchesNLQTrigger = nlqTriggers.some((trig) => lower.includes(trig));

  if (!matchesNLQTrigger) {
    return {
      isNLQ: false,
      targetTab: 'bills',
      targetTabLabel: 'Bills & Costing',
      searchTerm: raw,
      explanation: '',
    };
  }

  // 1. Determine Target Tab
  let targetTab: ActiveTab = 'bills';
  let targetTabLabel = 'Bills & Costing';

  if (/\b(inventory|stock|stock items|items|products|materials|low stock)\b/.test(lower)) {
    targetTab = 'inventory';
    targetTabLabel = 'Stock Inventory';
  } else if (/\b(client|clients|customer|customers|client ledger|client ledgers|receivables)\b/.test(lower)) {
    targetTab = 'client-ledgers';
    targetTabLabel = 'Client Ledgers';
  } else if (/\b(manufacturer|manufacturers|mfg|mfg ledger|vendor|vendors|supplier|suppliers|payables)\b/.test(lower)) {
    targetTab = 'manufacturer-ledgers';
    targetTabLabel = 'Manufacturer Ledgers';
  } else if (/\b(followup|followups|whatsapp|reminder|reminders)\b/.test(lower)) {
    targetTab = 'followups';
    targetTabLabel = 'Follow-ups (WhatsApp)';
  } else if (/\b(challan|challans|delivery|delivery challan)\b/.test(lower)) {
    targetTab = 'challans';
    targetTabLabel = 'Delivery Challans';
  } else if (/\b(note|notes|credit note|debit note)\b/.test(lower)) {
    targetTab = 'notes';
    targetTabLabel = 'Credit/Debit Notes';
  } else if (/\b(recurring|contract|contracts|subscription|subscriptions)\b/.test(lower)) {
    targetTab = 'recurring';
    targetTabLabel = 'Recurring Contracts';
  } else if (/\b(expense|expenses|ca|tax|gst expense)\b/.test(lower)) {
    targetTab = 'expenses-ca';
    targetTabLabel = 'CA Expenses & GST';
  } else if (/\b(artwork|artworks|cdr|design|designs)\b/.test(lower)) {
    targetTab = 'artworks';
    targetTabLabel = 'Artwork & CDR Files';
  } else if (/\b(reconciliation|reconcile|discrepancies|discrepancy|matched)\b/.test(lower)) {
    targetTab = 'bank-reconciliation';
    targetTabLabel = 'Bank Reconciliation';
  } else if (/\b(bank|statement)\b/.test(lower)) {
    targetTab = 'bank-importer';
    targetTabLabel = 'Bank Statement Import';
  } else {
    targetTab = 'bills';
    targetTabLabel = 'Bills & Costing';
  }

  // 2. Date preset detection
  let datePreset: ParsedNLQ['datePreset'] = undefined;
  let dateFilterLabel: string | undefined = undefined;

  if (/\b(last week|past week|previous week|last 7 days)\b/.test(lower)) {
    datePreset = 'last_week';
    dateFilterLabel = 'Last Week';
  } else if (/\b(this week|current week)\b/.test(lower)) {
    datePreset = 'this_week';
    dateFilterLabel = 'This Week';
  } else if (/\b(today)\b/.test(lower)) {
    datePreset = 'today';
    dateFilterLabel = 'Today';
  } else if (/\b(last month|past month|previous month|last 30 days)\b/.test(lower)) {
    datePreset = 'last_month';
    dateFilterLabel = 'Last Month';
  } else if (/\b(this month|current month)\b/.test(lower)) {
    datePreset = 'this_month';
    dateFilterLabel = 'This Month';
  } else if (/\b(this fy|this year|financial year)\b/.test(lower)) {
    datePreset = 'this_fy';
    dateFilterLabel = 'This Financial Year';
  }

  // 3. Payment Status detection
  let paymentStatus: ParsedNLQ['paymentStatus'] = undefined;
  let statusLabel: string | undefined = undefined;

  if (/\b(overdue|past due|late)\b/.test(lower)) {
    paymentStatus = 'overdue';
    statusLabel = 'Overdue';
  } else if (/\b(unpaid|pending payment|pending|due)\b/.test(lower)) {
    paymentStatus = 'unpaid';
    statusLabel = 'Unpaid';
  } else if (/\b(partially paid|partial payment|partial)\b/.test(lower)) {
    paymentStatus = 'partially_paid';
    statusLabel = 'Partially Paid';
  } else if (/\b(fully paid|paid|cleared|settled)\b/.test(lower)) {
    paymentStatus = 'fully_paid';
    statusLabel = 'Fully Paid';
  } else if (/\b(low stock)\b/.test(lower)) {
    statusLabel = 'Low Stock';
  }

  // 4. Clean search term extraction
  let clean = lower;
  const stopwords = [
    'show me', 'show', 'find', 'get', 'list', 'bring up', 'display', 'filter', 'open', 'view', 'please', 'all',
    'bills from', 'bills for', 'bills', 'bill', 'invoices from', 'invoices for', 'invoices', 'invoice',
    'orders from', 'orders for', 'orders', 'order', 'sales', 'costing',
    'client ledgers', 'client ledger', 'clients', 'client', 'customer ledgers', 'customer ledger', 'customers', 'customer',
    'manufacturer ledgers', 'manufacturer ledger', 'manufacturers', 'manufacturer', 'mfg ledgers', 'mfg ledger', 'mfg',
    'inventory items', 'inventory item', 'inventory', 'stock items', 'stock item', 'stock', 'items', 'item', 'products',
    'followups', 'followup', 'reminders', 'reminder', 'whatsapp', 'challans', 'challan',
    'from last week', 'last week', 'past week', 'previous week', 'last 7 days',
    'this week', 'current week', 'today', 'yesterday',
    'last month', 'past month', 'previous month', 'last 30 days',
    'this month', 'current month', 'this fy', 'this year', 'financial year',
    'unpaid', 'overdue', 'past due', 'pending payment', 'pending', 'fully paid', 'partially paid', 'partial', 'paid', 'cleared', 'settled', 'low stock',
    'for', 'from', 'in', 'the', 'with', 'of', 'by', 'to', 'at', 'about', 'and', 'or',
  ];

  stopwords.sort((a, b) => b.length - a.length);

  for (const sw of stopwords) {
    const reg = new RegExp(`\\b${sw.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'gi');
    clean = clean.replace(reg, ' ');
  }

  clean = clean.replace(/\s+/g, ' ').trim();

  let searchTerm = clean;
  if (clean) {
    const regexMatch = new RegExp(`\\b${clean.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
    const origMatch = raw.match(regexMatch);
    if (origMatch) {
      searchTerm = origMatch[0];
    } else {
      searchTerm = clean.replace(/\b\w/g, (l) => l.toUpperCase());
    }
  }

  const explanationParts = [`Switch to ${targetTabLabel}`];
  if (searchTerm) explanationParts.push(`Search: "${searchTerm}"`);
  if (dateFilterLabel) explanationParts.push(`Period: ${dateFilterLabel}`);
  if (statusLabel) explanationParts.push(`Status: ${statusLabel}`);

  return {
    isNLQ: true,
    targetTab,
    targetTabLabel,
    searchTerm,
    datePreset,
    dateFilterLabel,
    paymentStatus,
    statusLabel,
    explanation: explanationParts.join(' • '),
  };
}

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
  isEasyMode?: boolean;
  onToggleEasyMode?: (enabled: boolean) => void;
  onNewBill: () => void;
  onNewPurchase?: () => void;
  onOpenAutoExtractor?: () => void;
  onOpenReportsCenter?: () => void;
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
  onSelectParty,
  onSelectBill,
  onSelectInventoryItem,
  onOpenUploadHelp,
  onOpenBackupSettings,
  onOpenDataRecovery,
  onOpenRecentActions,
  onOpenInstallGuide,
  onOpenNonGstVault,
  onOpenBagCalculator,
  onOpenGSTChecker,
  onOpenAIAssistant,
  onOpenERPGuide,
  onOpenPaymentQR,
  onOpenBulkWhatsApp,
  onOpenMasterCatalog,
  onOpenOnboarding,
  onOpenAdminControl,
  isNonGstUnlocked,
  isEasyMode = false,
  onToggleEasyMode,
  onNewBill,
  onNewPurchase,
  onOpenAutoExtractor,
  onOpenReportsCenter,
  onToggleMobileSidebar,
  onResetData,
  pendingFollowupsCount = 0,
  recurringDueCount = 0,
  billsCount = 0,
  partiesCount = 0,
  onNotify,
  onOpenCommandPalette,
}) => {
  // Automated Background Check: Bills approaching due date within 3 days
  const dueSoonBills = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return (bills || []).filter((b) => {
      const balance = b.customerBalanceDue ?? 0;
      if (balance <= 0 || b.customerPaymentStatus === 'fully_paid') return false;
      if (!b.dueDate) return false;

      const dueDate = new Date(b.dueDate);
      dueDate.setHours(0, 0, 0, 0);

      const diffTime = dueDate.getTime() - today.getTime();
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      return diffDays >= 0 && diffDays <= 3;
    });
  }, [bills]);

  const [isDueSoonModalOpen, setIsDueSoonModalOpen] = useState(false);
  const [hasScannedDueSoon, setHasScannedDueSoon] = useState(false);
  const [undoableCount, setUndoableCount] = useState(() => getUndoableRecentActions().length);

  // Live listener for recent bulk actions update
  useEffect(() => {
    const handleActionsUpdate = () => {
      setUndoableCount(getUndoableRecentActions().length);
    };
    window.addEventListener('recent_bulk_actions_updated', handleActionsUpdate);
    return () => window.removeEventListener('recent_bulk_actions_updated', handleActionsUpdate);
  }, []);

  // Background check notification
  useEffect(() => {
    if (dueSoonBills.length > 0 && !hasScannedDueSoon) {
      setHasScannedDueSoon(true);
      onNotify?.(`Automated Due-Date Check: ${dueSoonBills.length} bill(s) approaching due date within 3 days!`);
    }
  }, [dueSoonBills, hasScannedDueSoon, onNotify]);

  // Low stock inventory count (items below minAlertThreshold)
  const lowStockCount = useMemo(() => {
    return (inventory || []).filter(
      (item) =>
        item.minAlertThreshold !== undefined &&
        item.minAlertThreshold !== null &&
        Number(item.minAlertThreshold) > 0 &&
        item.currentStockBuyUnit <= item.minAlertThreshold
    ).length;
  }, [inventory]);

  // Professional Ivory Theme Sentinel (Always Active)
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('jainam_theme', 'ivory');
  }, []);

  // 7 Core Primary Business Workflows (Always prominent)
  const primaryNavItems = [
    { id: 'dashboard' as ActiveTab, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'bills' as ActiveTab, label: 'Invoices & Costing', icon: FileText },
    { id: 'client-ledgers' as ActiveTab, label: 'Client Ledgers', icon: Users },
    { id: 'manufacturer-ledgers' as ActiveTab, label: 'Mfg Ledgers', icon: Factory },
    {
      id: 'inventory' as ActiveTab,
      label: 'Inventory',
      icon: Package,
      badge: lowStockCount,
      badgeColor: 'amber',
      badgeTitle: `${lowStockCount} item(s) below minimum alert threshold`,
    },
    { id: 'challans' as ActiveTab, label: 'Delivery Challans', icon: Truck },
    { id: 'expenses-ca' as ActiveTab, label: 'CA & Expenses', icon: Building2 },
  ];

  // Specialized Packaging Modules & Reports (Cleanly accessible in More Tools)
  const secondaryNavItems = [
    {
      id: 'recurring' as ActiveTab,
      label: 'Recurring Contracts',
      icon: Repeat,
      badge: recurringDueCount,
      badgeColor: 'rose',
      description: 'Scheduled monthly and bi-weekly supply agreements',
    },
    {
      id: 'followups' as ActiveTab,
      label: 'Follow-ups (WhatsApp)',
      icon: MessageSquare,
      badge: (pendingFollowupsCount || 0) + (dueSoonBills.length || 0),
      badgeColor: 'rose',
      description: 'Customer payment reminders & dispatch notifications',
    },
    {
      id: 'notes' as ActiveTab,
      label: 'Credit / Debit Notes',
      icon: FileText,
      description: 'Return adjustments, discounts & rate differences',
    },
    {
      id: 'artworks' as ActiveTab,
      label: 'Artwork & CDR Files',
      icon: FolderOpen,
      description: 'Customer block dyes, stereo plates & printing designs',
    },
    {
      id: 'bank-reconciliation' as ActiveTab,
      label: 'Bank Reconciliation',
      icon: Scale,
      description: 'Reconcile bank credits against invoice customer payments',
    },
    {
      id: 'bank-importer' as ActiveTab,
      label: 'Bank Statement Import',
      icon: Building2,
      description: 'Upload bank statement Excel/CSV for automated ledger entries',
    },
    {
      id: 'importer' as ActiveTab,
      label: 'Excel Importer',
      icon: FileSpreadsheet,
      description: 'Bulk import opening bills, customers & products',
    },
    {
      id: 'converter' as ActiveTab,
      label: 'Kg ↔ Pcs Converter',
      icon: Calculator,
      description: 'Packaging bag gauge, pieces-per-kg & yield calculator',
    },
    {
      id: 'offline-sync' as ActiveTab,
      label: 'Offline Activity Sync',
      icon: CloudUpload,
      description: 'Inspect device offline transaction logs & cloud sync status',
    },
    {
      id: 'sqlite-costing' as ActiveTab,
      label: 'SQLite Raw Costing & SQL',
      icon: Database,
      description: 'Relational database schema queries & backup exports',
    },
  ];

  const isSecondaryActive = useMemo(() => {
    return secondaryNavItems.some((s) => s.id === activeTab);
  }, [activeTab, secondaryNavItems]);

  const totalSecondaryBadges = useMemo(() => {
    return secondaryNavItems.reduce((acc, it) => acc + (it.badge || 0), 0);
  }, [secondaryNavItems]);


  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem('jainam_recent_searches');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Unified Global Quick Search State
  const [searchQuery, setSearchQuery] = useState(globalSearchQuery || '');
  const [activeCategory, setActiveCategory] = useState<'all' | 'customers' | 'bills' | 'inventory'>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Dedicated Parties Section Dropdown State
  const [isPartiesDropdownOpen, setIsPartiesDropdownOpen] = useState<boolean>(false);
  const [partySearchQuery, setPartySearchQuery] = useState<string>('');
  const [partyTypeFilter, setPartyTypeFilter] = useState<'all' | 'customer' | 'manufacturer'>('all');
  const partiesDropdownRef = useRef<HTMLDivElement>(null);

  // Consolidated Header Quick Tools & More Navigation Dropdowns
  const [isHeaderToolsOpen, setIsHeaderToolsOpen] = useState<boolean>(false);
  const [isMoreTabsOpen, setIsMoreTabsOpen] = useState<boolean>(false);
  const headerToolsRef = useRef<HTMLDivElement>(null);
  const moreTabsRef = useRef<HTMLDivElement>(null);

  // Keep searchQuery in sync if globalSearchQuery prop updates externally
  useEffect(() => {
    if (globalSearchQuery !== undefined && globalSearchQuery !== searchQuery) {
      setSearchQuery(globalSearchQuery);
    }
  }, [globalSearchQuery]);

  // Combine explicit parties and parties from bills
  const allParties = useMemo(() => {
    const map = new Map<string, Party>();
    (parties || []).forEach((p) => map.set(p.id, p));
    (bills || []).forEach((b) => {
      if (b.customerId && !map.has(b.customerId)) {
        map.set(b.customerId, {
          id: b.customerId,
          name: b.customerName,
          type: 'customer',
          phone: b.customerWhatsapp || '',
          city: b.customerCity,
          gstin: b.customerGstin,
          taxPreference: b.customerTaxType,
          preferredPaymentMode: 'bank_transfer',
        });
      }
      if (b.manufacturerId && !map.has(b.manufacturerId)) {
        map.set(b.manufacturerId, {
          id: b.manufacturerId,
          name: b.manufacturerName,
          shortName: b.manufacturerShortName,
          type: 'manufacturer',
          phone: '',
          city: b.manufacturerCity,
          gstin: b.manufacturerGstin,
          taxPreference: b.manufacturerTaxType,
          preferredPaymentMode: 'bank_transfer',
        });
      }
    });
    return Array.from(map.values());
  }, [parties, bills]);

  // Live balance due per party
  const partyBalanceMap = useMemo(() => {
    const map: Record<string, number> = {};
    (bills || []).forEach((b) => {
      if (b.customerId) {
        map[b.customerId] = (map[b.customerId] || 0) + (b.customerBalanceDue || 0);
      }
      if (b.manufacturerId) {
        map[b.manufacturerId] = (map[b.manufacturerId] || 0) + (b.manufacturerBalanceDue || 0);
      }
    });
    return map;
  }, [bills]);

  // Unique top cities extracted from parties for quick filter chips
  const uniquePartyCities = useMemo(() => {
    const citiesSet = new Set<string>();
    allParties.forEach((p) => {
      if (p.city && p.city.trim()) {
        citiesSet.add(p.city.trim());
      }
    });
    return Array.from(citiesSet).slice(0, 6);
  }, [allParties]);

  // Filtered parties list for the dedicated Navbar Parties section
  const filteredPartiesList = useMemo(() => {
    const query = partySearchQuery.trim().toLowerCase();
    return allParties.filter((p) => {
      if (partyTypeFilter === 'customer' && p.type !== 'customer') return false;
      if (partyTypeFilter === 'manufacturer' && p.type !== 'manufacturer') return false;

      if (!query) return true;

      const nameMatch = p.name.toLowerCase().includes(query);
      const shortMatch = p.shortName?.toLowerCase().includes(query) || false;
      const cityMatch = p.city?.toLowerCase().includes(query) || false;
      const phoneMatch = p.phone?.toLowerCase().includes(query) || false;
      const gstinMatch = p.gstin?.toLowerCase().includes(query) || false;

      return nameMatch || shortMatch || cityMatch || phoneMatch || gstinMatch;
    });
  }, [allParties, partySearchQuery, partyTypeFilter]);

  // Compute Auto-Suggestions for Customers, Bills, and Inventory
  const searchSuggestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const customers: UnifiedSearchResult[] = [];
    const billsList: UnifiedSearchResult[] = [];
    const inventoryList: UnifiedSearchResult[] = [];

    if (!query) {
      return { customers: [], bills: [], inventory: [], all: [] };
    }

    // 1. Search Customers / Parties
    allParties.forEach((p) => {
      const nameMatch = p.name.toLowerCase().includes(query);
      const shortMatch = p.shortName?.toLowerCase().includes(query) || false;
      const cityMatch = p.city?.toLowerCase().includes(query) || false;
      const phoneMatch = p.phone?.toLowerCase().includes(query) || false;
      const gstinMatch = p.gstin?.toLowerCase().includes(query) || false;

      if (nameMatch || shortMatch || cityMatch || phoneMatch || gstinMatch) {
        const balance = partyBalanceMap[p.id] || 0;
        const subtitleParts = [
          p.city ? `📍 ${p.city}` : '',
          p.phone ? `📞 ${p.phone}` : '',
          p.gstin ? `GSTIN: ${p.gstin}` : '',
        ].filter(Boolean);

        customers.push({
          id: `party-${p.id}`,
          kind: 'customer',
          title: p.name,
          subtitle: subtitleParts.join(' • ') || (p.type === 'customer' ? 'Customer Account' : 'Manufacturer Account'),
          badgeText: p.type === 'customer' ? 'Customer' : 'Manufacturer',
          badgeType: p.type === 'customer' ? 'customer' : 'manufacturer',
          amountText: balance > 0 ? `${formatCurrency(balance)} ${p.type === 'customer' ? 'Due' : 'Payable'}` : 'Settled',
          data: p,
        });
      }
    });

    // 2. Search Bills & Invoices
    (bills || []).forEach((b) => {
      const billNumMatch = b.billNumber.toLowerCase().includes(query);
      const masterRefMatch = b.masterRefNo?.toLowerCase().includes(query) || false;
      const custNameMatch = b.customerName.toLowerCase().includes(query);
      const mfgNameMatch = b.manufacturerName?.toLowerCase().includes(query) || false;
      const itemMatch = b.items?.some((i) => i.description.toLowerCase().includes(query)) || false;
      const dateMatch = b.date.toLowerCase().includes(query);
      const transportMatch = b.transportName?.toLowerCase().includes(query) || false;

      if (billNumMatch || masterRefMatch || custNameMatch || mfgNameMatch || itemMatch || dateMatch || transportMatch) {
        const firstItem = b.items?.[0]?.description || 'Custom Packaging';
        const itemsCount = b.items?.length || 0;
        const itemDesc = itemsCount > 1 ? `${firstItem} (+${itemsCount - 1} more)` : firstItem;

        const isPaid = b.customerPaymentStatus === 'fully_paid';
        const isPartial = b.customerPaymentStatus === 'partially_paid';

        billsList.push({
          id: `bill-${b.id}`,
          kind: 'bill',
          title: `Bill #${b.billNumber}${b.masterRefNo ? ` (Ref: ${b.masterRefNo})` : ''}`,
          subtitle: `${b.customerName} • ${formatDate(b.date)} • ${itemDesc}`,
          badgeText: isPaid ? 'Fully Paid' : isPartial ? 'Partially Paid' : 'Unpaid',
          badgeType: isPaid ? 'paid' : isPartial ? 'partially_paid' : 'unpaid',
          amountText: formatCurrency(b.totalSaleAmount || 0),
          dateText: formatDate(b.date),
          data: b,
        });
      }
    });

    // 3. Search Inventory Items
    (inventory || []).forEach((inv) => {
      const nameMatch = inv.name.toLowerCase().includes(query);
      const catMatch = inv.category?.toLowerCase().includes(query) || false;
      const notesMatch = inv.notes?.toLowerCase().includes(query) || false;

      if (nameMatch || catMatch || notesMatch) {
        const isLowStock = inv.minAlertThreshold !== undefined && inv.currentStockBuyUnit <= inv.minAlertThreshold;

        inventoryList.push({
          id: `inv-${inv.id}`,
          kind: 'inventory',
          title: inv.name,
          subtitle: `Category: ${inv.category || 'General'} • 1 ${inv.defaultBuyUnit} = ${inv.defaultConversionFactor || 1} ${inv.defaultSellUnit}`,
          badgeText: isLowStock ? 'Low Stock' : 'In Stock',
          badgeType: isLowStock ? 'low_stock' : 'stock',
          amountText: `${inv.currentStockBuyUnit} ${inv.defaultBuyUnit} (${inv.currentStockSellUnit} ${inv.defaultSellUnit})`,
          data: inv,
        });
      }
    });

    const all = [
      ...customers.slice(0, 5),
      ...billsList.slice(0, 5),
      ...inventoryList.slice(0, 5),
    ];

    return { customers, bills: billsList, inventory: inventoryList, all };
  }, [searchQuery, allParties, partyBalanceMap, bills, inventory]);

  const filteredSuggestions = useMemo(() => {
    if (activeCategory === 'customers') return searchSuggestions.customers;
    if (activeCategory === 'bills') return searchSuggestions.bills;
    if (activeCategory === 'inventory') return searchSuggestions.inventory;
    return searchSuggestions.all;
  }, [activeCategory, searchSuggestions]);

  // Keyboard shortcut listener (Ctrl+K or /)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeElem = document.activeElement;
      const isEditing =
        activeElem &&
        (activeElem.tagName === 'INPUT' ||
          activeElem.tagName === 'TEXTAREA' ||
          (activeElem as HTMLElement).isContentEditable);

      if (!isEditing && e.key === '/') {
        e.preventDefault();
        setIsSearchFocused(true);
        setTimeout(() => searchInputRef.current?.focus(), 50);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (onOpenCommandPalette) {
          onOpenCommandPalette();
        } else {
          setIsSearchFocused(true);
          setTimeout(() => searchInputRef.current?.focus(), 50);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsSearchFocused(false);
      }
      if (partiesDropdownRef.current && !partiesDropdownRef.current.contains(event.target as Node)) {
        setIsPartiesDropdownOpen(false);
      }
      if (headerToolsRef.current && !headerToolsRef.current.contains(event.target as Node)) {
        setIsHeaderToolsOpen(false);
      }
      if (moreTabsRef.current && !moreTabsRef.current.contains(event.target as Node)) {
        setIsMoreTabsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const addRecentSearch = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    setRecentSearches((prev) => {
      const filtered = prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase());
      const updated = [trimmed, ...filtered].slice(0, 8);
      localStorage.setItem('jainam_recent_searches', JSON.stringify(updated));
      return updated;
    });
  };

  const removeRecentSearch = (e: React.MouseEvent, termToRemove: string) => {
    e.stopPropagation();
    setRecentSearches((prev) => {
      const updated = prev.filter((term) => term.toLowerCase() !== termToRemove.toLowerCase());
      localStorage.setItem('jainam_recent_searches', JSON.stringify(updated));
      return updated;
    });
  };

  const clearAllRecentSearches = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRecentSearches([]);
    localStorage.removeItem('jainam_recent_searches');
  };

  const handleSelectRecentSearch = (term: string) => {
    setSearchQuery(term);
    onGlobalSearchChange?.(term);
    addRecentSearch(term);
    if (activeTab !== 'bills') {
      setActiveTab('bills');
    }
    setIsSearchFocused(false);
  };

  // Natural Language Query (NLQ) Parser Engine
  const parsedNLQ = useMemo(() => parseNaturalLanguageQuery(searchQuery), [searchQuery]);

  const handleExecuteNLQ = (parsed: ParsedNLQ) => {
    addRecentSearch(searchQuery);
    setIsSearchFocused(false);

    // 1. Switch active tab
    setActiveTab(parsed.targetTab);

    // 2. Set active search query
    onGlobalSearchChange?.(parsed.searchTerm);
    setSearchQuery(parsed.searchTerm);

    // 3. Dispatch filters event for BillsList or other components
    if (parsed.datePreset || parsed.paymentStatus) {
      window.dispatchEvent(
        new CustomEvent('nlq_apply_filters', {
          detail: {
            datePreset: parsed.datePreset,
            paymentStatus: parsed.paymentStatus,
          },
        })
      );
    }

    // 4. Notify user
    onNotify?.(`🤖 Natural Language Query Applied: ${parsed.explanation}`);
  };

  const handleSelectSuggestion = (suggestion: UnifiedSearchResult) => {
    addRecentSearch(suggestion.title);
    setIsSearchFocused(false);

    if (suggestion.kind === 'customer') {
      const party = suggestion.data as Party;
      onSelectParty?.(party);
    } else if (suggestion.kind === 'bill') {
      const bill = suggestion.data as Bill;
      if (onSelectBill) {
        onSelectBill(bill);
      } else {
        onGlobalSearchChange?.(bill.billNumber);
        if (activeTab !== 'bills') {
          setActiveTab('bills');
        }
      }
    } else if (suggestion.kind === 'inventory') {
      const item = suggestion.data as InventoryItem;
      if (onSelectInventoryItem) {
        onSelectInventoryItem(item);
      } else {
        if (activeTab !== 'inventory') {
          setActiveTab('inventory');
        }
      }
    }
  };

  const highlightMatch = (text: string | undefined, query: string) => {
    if (!text) return '';
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return text;

    const tokens = trimmedQuery
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => t.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&'));

    if (tokens.length === 0) return text;

    try {
      const regex = new RegExp(`(${tokens.join('|')})`, 'gi');
      const parts = text.split(regex);

      return (
        <>
          {parts.map((part, i) => {
            const isMatch = tokens.some((token) => {
              try {
                return new RegExp(`^${token}$`, 'i').test(part);
              } catch {
                return part.toLowerCase() === token.toLowerCase();
              }
            });

            return isMatch ? (
              <mark
                key={i}
                className="bg-amber-300 text-amber-950 font-extrabold px-1 py-0.5 rounded-xs ring-1 ring-amber-400/80 shadow-2xs"
              >
                {part}
              </mark>
            ) : (
              part
            );
          })}
        </>
      );
    } catch {
      return text;
    }
  };

  return (
    <header className="bg-[#243333] text-white sticky top-0 z-40 border-b border-[#1A2626] shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Name & Mobile Drawer Toggle */}
          <div className="flex items-center gap-2.5 shrink-0">
            {onToggleMobileSidebar && (
              <button
                type="button"
                onClick={onToggleMobileSidebar}
                className="lg:hidden p-2 text-[#D8DCDD] hover:text-white hover:bg-[#1A2626] rounded-xl transition-colors cursor-pointer border border-[#D8DCDD]/20"
                title="Toggle Sidebar Navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <JainamErpLogo size="sm" showText={true} showSubtitle={true} theme="dark" />
            <div className="hidden sm:block">
              <UpdateStatusBar onNotify={onNotify} />
            </div>
          </div>

          {/* Global Search Container: Customers, Bills, & Inventory with Auto-Suggestions */}
          <div className="flex-1 max-w-sm sm:max-w-md lg:max-w-lg mx-2 sm:mx-4" ref={searchRef}>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="w-4 h-4 text-slate-400" />
              </div>

              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  onGlobalSearchChange?.(val);
                  setIsSearchFocused(true);
                  setSelectedIndex(0);
                }}
                onFocus={() => {
                  setIsSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedIndex((prev) => Math.min(prev + 1, filteredSuggestions.length - 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedIndex((prev) => Math.max(prev - 1, 0));
                  } else if (e.key === 'Enter') {
                    e.preventDefault();
                    if (parsedNLQ.isNLQ) {
                      handleExecuteNLQ(parsedNLQ);
                    } else if (filteredSuggestions[selectedIndex]) {
                      handleSelectSuggestion(filteredSuggestions[selectedIndex]);
                    } else if (searchQuery.trim()) {
                      handleSelectRecentSearch(searchQuery);
                    }
                  } else if (e.key === 'Escape') {
                    setIsSearchFocused(false);
                  }
                }}
                placeholder="🤖 Ask e.g. 'Bills from last week for Apex Poly' or search..."
                className="w-full pl-9 pr-20 py-2 text-xs bg-white text-slate-900 placeholder-slate-400 border border-[#DCD5C9] focus:border-amber-500 focus:bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 transition-all font-medium shadow-2xs"
              />

              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onGlobalSearchChange?.('');
                  }}
                  className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenCommandPalette) {
                      onOpenCommandPalette();
                    } else {
                      setIsSearchFocused(true);
                      setTimeout(() => searchInputRef.current?.focus(), 50);
                    }
                  }}
                  className="absolute inset-y-0 right-0 pr-2 flex items-center cursor-pointer hover:opacity-80"
                  title="Open Command Palette (Cmd+K / Ctrl+K)"
                >
                  <kbd className="hidden md:inline-block text-[9px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                    Ctrl+K / /
                  </kbd>
                </button>
              )}

              {/* Global Search Dropdown */}
              {isSearchFocused && (
                <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-[#DFD8CC] rounded-xl shadow-2xl z-50 p-2 text-xs text-slate-800">
                  {searchQuery.trim() ? (
                    <>
                      {/* NLQ Parsed Smart Assistant Card */}
                      {parsedNLQ.isNLQ && (
                        <div
                          onClick={() => handleExecuteNLQ(parsedNLQ)}
                          className="p-2.5 mb-2 bg-gradient-to-r from-amber-50 via-indigo-50 to-emerald-50 border border-amber-300/80 rounded-xl hover:shadow-md transition-all cursor-pointer group"
                        >
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <div className="flex items-center gap-1.5 text-amber-900 font-extrabold text-xs">
                              <Sparkles className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />
                              <Bot className="w-4 h-4 text-indigo-600 shrink-0" />
                              <span>Natural Language Filter Detected</span>
                            </div>
                            <span className="text-[10px] font-black text-indigo-700 bg-white px-2 py-0.5 rounded-full border border-indigo-200 group-hover:bg-indigo-600 group-hover:text-white transition-colors shrink-0">
                              Press ↵ Enter to Apply
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-800">
                            <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md font-bold text-indigo-700 shadow-2xs">
                              📂 Tab: {parsedNLQ.targetTabLabel}
                            </span>
                            {parsedNLQ.searchTerm && (
                              <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md font-extrabold text-slate-900 shadow-2xs">
                                🔍 Search: "{parsedNLQ.searchTerm}"
                              </span>
                            )}
                            {parsedNLQ.dateFilterLabel && (
                              <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md font-bold text-emerald-800 shadow-2xs">
                                📅 Period: {parsedNLQ.dateFilterLabel}
                              </span>
                            )}
                            {parsedNLQ.statusLabel && (
                              <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md font-bold text-rose-800 shadow-2xs">
                                💳 Status: {parsedNLQ.statusLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Sub-header Category Tabs */}
                      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-100 mb-1 overflow-x-auto">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-2">
                          Results:
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory('all');
                              setSelectedIndex(0);
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded transition-colors cursor-pointer font-bold ${
                              activeCategory === 'all'
                                ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            All ({searchSuggestions.all.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory('customers');
                              setSelectedIndex(0);
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded transition-colors cursor-pointer font-bold flex items-center gap-1 ${
                              activeCategory === 'customers'
                                ? 'bg-indigo-600 text-white'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            <Users className="w-3 h-3" />
                            <span>Customers ({searchSuggestions.customers.length})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory('bills');
                              setSelectedIndex(0);
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded transition-colors cursor-pointer font-bold flex items-center gap-1 ${
                              activeCategory === 'bills'
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            <FileText className="w-3 h-3" />
                            <span>Bills ({searchSuggestions.bills.length})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveCategory('inventory');
                              setSelectedIndex(0);
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded transition-colors cursor-pointer font-bold flex items-center gap-1 ${
                              activeCategory === 'inventory'
                                ? 'bg-blue-600 text-white'
                                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            <Package className="w-3 h-3" />
                            <span>Inventory ({searchSuggestions.inventory.length})</span>
                          </button>
                        </div>
                      </div>

                      {/* Matching Results List */}
                      {filteredSuggestions.length === 0 ? (
                        <div className="p-4 text-center text-slate-500 text-xs">
                          <p className="font-semibold text-slate-700 mb-1">No matching results found</p>
                          <p className="text-[11px] text-slate-400">
                            Try searching for customer names, bill numbers (e.g. INV-1001), or stock items (e.g. HDPE, Bags).
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1 max-h-80 overflow-y-auto pr-0.5">
                          {filteredSuggestions.map((item, idx) => {
                            const isSelected = idx === selectedIndex;

                            return (
                              <div
                                key={item.id}
                                onClick={() => handleSelectSuggestion(item)}
                                onMouseEnter={() => setSelectedIndex(idx)}
                                className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                                  isSelected
                                    ? 'bg-amber-50/90 border border-amber-300 text-slate-900 shadow-2xs'
                                    : 'hover:bg-slate-50 text-slate-800 border border-transparent'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  {/* Icon Badge */}
                                  <div
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                      item.kind === 'customer'
                                        ? 'bg-indigo-100 text-indigo-700 border border-indigo-200'
                                        : item.kind === 'bill'
                                        ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                                        : 'bg-blue-100 text-blue-700 border border-blue-200'
                                    }`}
                                  >
                                    {item.kind === 'customer' && <Users className="w-3.5 h-3.5" />}
                                    {item.kind === 'bill' && <FileText className="w-3.5 h-3.5" />}
                                    {item.kind === 'inventory' && <Package className="w-3.5 h-3.5" />}
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-bold text-xs truncate text-slate-900">
                                        {highlightMatch(item.title, searchQuery)}
                                      </span>
                                      {item.badgeText && (
                                        <span
                                          className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                            item.badgeType === 'customer'
                                              ? 'bg-indigo-100 text-indigo-800 border border-indigo-200'
                                              : item.badgeType === 'manufacturer'
                                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                              : item.badgeType === 'paid'
                                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                              : item.badgeType === 'partially_paid'
                                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                                              : item.badgeType === 'unpaid'
                                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                              : item.badgeType === 'low_stock'
                                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                              : 'bg-blue-100 text-blue-800 border border-blue-200'
                                          }`}
                                        >
                                          {item.badgeText}
                                        </span>
                                      )}
                                    </div>

                                    <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                                      {highlightMatch(item.subtitle, searchQuery)}
                                    </div>
                                  </div>
                                </div>

                                {/* Right Side: Amount/Stock & Arrow */}
                                <div className="flex items-center gap-2 shrink-0 ml-2">
                                  {item.amountText && (
                                    <span className="text-[10px] font-extrabold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                                      {highlightMatch(item.amountText, searchQuery)}
                                    </span>
                                  )}
                                  <div className="flex items-center text-xs font-semibold text-amber-700 group-hover:text-amber-900">
                                    <ChevronRight className="w-4 h-4" />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 px-1">
                        <span>Use ↑ ↓ keys to navigate, ↵ Enter to jump</span>
                        <span>Press Esc to close</span>
                      </div>
                    </>
                  ) : (
                    /* Recent Searches & Natural Language Query Examples View when query is empty */
                    <div>
                      {/* NLQ Prompt Examples */}
                      <div className="mb-2.5 p-2 bg-gradient-to-r from-amber-500/10 via-indigo-500/10 to-emerald-500/10 border border-amber-200 rounded-xl">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 mb-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
                          <span>Try Natural Language Queries:</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            'Show me bills from last week for Apex Poly',
                            'Find unpaid bills for Pooja Traders',
                            'Show client ledgers for Supreme Plastics',
                            'Show low stock inventory items',
                          ].map((example) => (
                            <button
                              key={example}
                              type="button"
                              onClick={() => {
                                setSearchQuery(example);
                                onGlobalSearchChange?.(example);
                                const parsed = parseNaturalLanguageQuery(example);
                                if (parsed.isNLQ) {
                                  handleExecuteNLQ(parsed);
                                }
                              }}
                              className="text-[10px] font-semibold bg-white hover:bg-amber-100/80 text-slate-700 hover:text-amber-900 px-2 py-1 rounded-lg border border-slate-200/80 hover:border-amber-300 transition-all cursor-pointer shadow-2xs flex items-center gap-1"
                            >
                              <span>💡</span>
                              <span>"{example}"</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-100 mb-1">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                          <History className="w-3.5 h-3.5 text-amber-600" />
                          <span>Recent Searches</span>
                        </span>
                        {recentSearches.length > 0 && (
                          <button
                            type="button"
                            onClick={clearAllRecentSearches}
                            className="text-[10px] text-slate-400 hover:text-rose-600 font-medium cursor-pointer transition-colors"
                          >
                            Clear All
                          </button>
                        )}
                      </div>

                      {recentSearches.length === 0 ? (
                        <div className="p-3 text-center text-slate-400 italic text-[11px]">
                          Type customer name, bill #, or inventory item to search...
                        </div>
                      ) : (
                        <div className="space-y-0.5 max-h-56 overflow-y-auto">
                          {recentSearches.map((term) => (
                            <div
                              key={term}
                              onClick={() => handleSelectRecentSearch(term)}
                              className="flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-100 cursor-pointer text-slate-800 transition-colors group"
                            >
                              <div className="flex items-center gap-2 truncate">
                                <Clock className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 shrink-0" />
                                <span className="truncate font-medium">{term}</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => removeRecentSearch(e, term)}
                                className="p-1 text-slate-400 hover:text-rose-600 opacity-0 group-hover:opacity-100 rounded transition-all cursor-pointer shrink-0"
                                title="Remove from history"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5">
            {/* 24-Hour Data Health Status Indicator */}
            <DataHealthStatusIndicator onOpenBackupSettings={onOpenBackupSettings} />

            {/* LocalStorage Sync & Background Status Indicator */}
            <LocalStorageSyncStatus />

            {/* Offline & Online Cloud Sync Indicator */}
            <OfflineSyncManager billsCount={billsCount} partiesCount={partiesCount} />

            {/* Install App Guide */}
            <button
              onClick={onOpenInstallGuide}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-[#F3EFE8] hover:bg-[#EAE4DA] text-slate-700 border border-[#DDD6C9] rounded-lg transition-colors cursor-pointer"
              title="Install App on Desktop or Mobile Phone"
            >
              <Smartphone className="w-4 h-4 text-slate-600" />
              <span className="hidden md:inline">Install App</span>
            </button>

            {/* Bag Price Calculator */}
            <button
              onClick={onOpenBagCalculator}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-[#F3EFE8] hover:bg-[#EAE4DA] text-slate-700 border border-[#DDD6C9] rounded-lg transition-colors cursor-pointer"
              title="Bag Costing & Price Formula Calculator"
            >
              <Calculator className="w-4 h-4 text-slate-600" />
              <span className="hidden lg:inline">Bag Formula</span>
            </button>

            {/* GST Auto-Checker */}
            <button
              onClick={onOpenGSTChecker}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-[#F3EFE8] hover:bg-[#EAE4DA] text-slate-700 border border-[#DDD6C9] rounded-lg transition-colors cursor-pointer"
              title="GSTIN Auto-Checker & Govt Portal Verification"
            >
              <ShieldCheck className="w-4 h-4 text-slate-600" />
              <span className="hidden lg:inline">GST Check</span>
            </button>

            {/* Guided Tour / Easy Mode Toggle */}
            {onToggleEasyMode && (
              <button
                type="button"
                onClick={() => onToggleEasyMode(!isEasyMode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-lg transition-all cursor-pointer shadow-2xs ${
                  isEasyMode
                    ? 'bg-amber-600 hover:bg-amber-700 text-white ring-2 ring-amber-400'
                    : 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                }`}
                title="Toggle Easy Mode & Beginner Guided Tour for non-tech users"
              >
                <Sparkles className={`w-4 h-4 ${isEasyMode ? 'text-amber-200 fill-amber-200' : 'text-amber-700'}`} />
                <span>{isEasyMode ? 'Easy Mode: ON' : 'Easy Mode'}</span>
              </button>
            )}

            {/* Onboarding Setup Guide */}
            {onOpenOnboarding && (
              <button
                onClick={onOpenOnboarding}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 rounded-lg transition-colors cursor-pointer"
                title="Interactive Step-by-Step Setup Guide & Safety Lock"
              >
                <BookOpen className="w-4 h-4 text-amber-700" />
                <span className="hidden sm:inline">Setup Guide</span>
              </button>
            )}

            {/* Master Feature Catalog & Data Guard */}
            {onOpenMasterCatalog && (
              <button
                onClick={onOpenMasterCatalog}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#F3EFE8] hover:bg-[#EAE4DA] text-slate-800 border border-[#DDD6C9] rounded-lg transition-colors cursor-pointer shadow-2xs"
                title="Master Software Feature Catalog & Production Setup Checklist"
              >
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span className="hidden md:inline">Feature Catalog & Data Guard</span>
              </button>
            )}

            {/* Master Admin Control Hub */}
            {onOpenAdminControl && (
              <button
                onClick={onOpenAdminControl}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-[#F3EFE8] hover:bg-[#EAE4DA] text-slate-800 border border-[#DDD6C9] rounded-lg transition-colors cursor-pointer"
                title="Master Admin Control Panel, AI Workers & OTA Control"
              >
                <Database className="w-4 h-4 text-slate-700" />
                <span className="hidden sm:inline">Admin Hub</span>
              </button>
            )}

            {/* Parties Section Filter Dropdown */}
            <div className="relative" ref={partiesDropdownRef}>
              <button
                type="button"
                onClick={() => setIsPartiesDropdownOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-indigo-50/90 hover:bg-indigo-100 text-indigo-950 border border-indigo-200/90 rounded-lg transition-colors cursor-pointer shadow-2xs"
                title="Quick locate specific customers or manufacturers by name or city"
              >
                <Users className="w-4 h-4 text-indigo-600" />
                <span className="hidden sm:inline">Parties ({allParties.length})</span>
                <ChevronDown className="w-3.5 h-3.5 text-indigo-500" />
              </button>

              {isPartiesDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-80 sm:w-96 bg-white border border-[#DFD8CC] rounded-xl shadow-2xl z-50 p-3 text-xs text-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-600" />
                      <span className="font-bold text-slate-900 text-xs">Parties Directory</span>
                      <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-indigo-100 text-indigo-800">
                        {filteredPartiesList.length}
                      </span>
                    </div>
                    {/* Type Filter Buttons */}
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px]">
                      <button
                        type="button"
                        onClick={() => setPartyTypeFilter('all')}
                        className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer ${
                          partyTypeFilter === 'all'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setPartyTypeFilter('customer')}
                        className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer ${
                          partyTypeFilter === 'customer'
                            ? 'bg-indigo-600 text-white shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Clients
                      </button>
                      <button
                        type="button"
                        onClick={() => setPartyTypeFilter('manufacturer')}
                        className={`px-2 py-0.5 rounded-md font-bold transition-all cursor-pointer ${
                          partyTypeFilter === 'manufacturer'
                            ? 'bg-purple-600 text-white shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Suppliers
                      </button>
                    </div>
                  </div>

                  {/* Text-based filtering input */}
                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={partySearchQuery}
                      onChange={(e) => setPartySearchQuery(e.target.value)}
                      placeholder="Filter parties by name or city (e.g., Rajkot, Jamnagar)..."
                      className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-500 focus:bg-white transition-all text-slate-900 placeholder-slate-400"
                      autoFocus
                    />
                    {partySearchQuery && (
                      <button
                        type="button"
                        onClick={() => setPartySearchQuery('')}
                        className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Quick City Filter Tags */}
                  {uniquePartyCities.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap mb-2">
                      <span className="text-[10px] font-bold text-slate-400">Cities:</span>
                      {uniquePartyCities.map((city) => {
                        const isSelected = partySearchQuery.toLowerCase() === city.toLowerCase();
                        return (
                          <button
                            key={city}
                            type="button"
                            onClick={() => setPartySearchQuery(isSelected ? '' : city)}
                            className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold border transition-all cursor-pointer flex items-center gap-1 ${
                              isSelected
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            <MapPin className="w-2.5 h-2.5" />
                            <span>{city}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Matching Parties List */}
                  <div className="max-h-60 overflow-y-auto space-y-1 pr-0.5 divide-y divide-slate-100">
                    {filteredPartiesList.length === 0 ? (
                      <div className="py-6 text-center text-slate-400 text-xs">
                        No matching party found for "{partySearchQuery}"
                      </div>
                    ) : (
                      filteredPartiesList.map((party) => {
                        const balance = partyBalanceMap[party.id] || 0;
                        return (
                          <div
                            key={party.id}
                            onClick={() => {
                              onSelectParty?.(party);
                              if (party.type === 'customer') {
                                setActiveTab('client-ledgers');
                              } else {
                                setActiveTab('manufacturer-ledgers');
                              }
                              setIsPartiesDropdownOpen(false);
                            }}
                            className="py-2 px-1.5 hover:bg-slate-50 rounded-lg cursor-pointer transition-colors flex items-center justify-between group"
                          >
                            <div className="min-w-0 flex-1 pr-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-slate-900 text-xs group-hover:text-indigo-600 transition-colors">
                                  {party.name}
                                </span>
                                <span
                                  className={`text-[9px] px-1.5 py-0.2 rounded font-extrabold uppercase ${
                                    party.type === 'customer'
                                      ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                      : 'bg-purple-50 text-purple-700 border border-purple-200'
                                  }`}
                                >
                                  {party.type === 'customer' ? 'Client' : 'Supplier'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5 flex-wrap">
                                {party.city && (
                                  <span className="flex items-center gap-0.5">
                                    <MapPin className="w-2.5 h-2.5 text-slate-400" />
                                    {party.city}
                                  </span>
                                )}
                                {party.phone && (
                                  <span className="flex items-center gap-0.5">
                                    <Phone className="w-2.5 h-2.5 text-slate-400" />
                                    {party.phone}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div
                                className={`font-black text-xs ${
                                  balance > 0 ? 'text-rose-600' : 'text-slate-500'
                                }`}
                              >
                                {balance > 0 ? formatCurrency(balance) : 'Settled'}
                              </div>
                              <span className="text-[9px] text-slate-400 block font-medium">
                                {party.type === 'customer' ? 'Balance Due' : 'Balance'}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Notify Customer Alert Badge (Triggered when items due within 3 days) */}
            {dueSoonBills.length > 0 && (
              <button
                onClick={() => setIsDueSoonModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg shadow-2xs transition-all cursor-pointer animate-pulse ring-2 ring-amber-400/80 shrink-0"
                title="Automated Scan: Click to view & notify customers with bills due within 3 days"
              >
                <Bell className="w-4 h-4 text-slate-950 fill-amber-300" />
                <span>Notify Customer ({dueSoonBills.length})</span>
              </button>
            )}

            {/* Master In-App ERP Guide & Copilot */}
            <button
              onClick={onOpenERPGuide || onOpenAIAssistant}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-gradient-to-r from-indigo-700 via-indigo-600 to-amber-600 hover:from-indigo-600 hover:to-amber-500 text-white rounded-lg shadow-sm border border-indigo-500/50 transition-all cursor-pointer"
              title="ERP Master Guide & Copilot — Knows everything about this app (Shortcut: ? or F1)"
            >
              <Compass className="w-4 h-4 text-amber-300 animate-spin-slow" />
              <span>ERP Guide</span>
              <kbd className="hidden lg:inline-block px-1.5 py-0.2 bg-black/25 rounded text-[9px] font-mono text-amber-200">?</kbd>
            </button>

            {/* AI Assistant Chat */}
            <button
              onClick={onOpenAIAssistant}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold bg-[#F3EFE8] dark:bg-slate-800 hover:bg-[#EAE4DA] dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-[#DDD6C9] dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              title="AI Business Assistant & Upgrade Copilot"
            >
              <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="hidden sm:inline">AI Copilot</span>
            </button>

            {/* Google Authentication & Firestore Cloud Sync Menu */}
            <UserAccountMenu
              bills={bills}
              parties={parties}
              inventory={inventory}
              expenses={expenses}
              onApplyCloudData={onApplyCloudData}
              onNotify={onNotify}
            />

            {/* Professional Ivory Palette Badge */}
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-[#F4EEE4] text-amber-950 border border-[#DDD6C9] rounded-lg shadow-2xs"
              title="Professional Ivory Executive Theme Active"
            >
              <Sun className="w-3.5 h-3.5 text-amber-700" />
              <span className="hidden lg:inline text-amber-950 font-extrabold text-[11px]">Ivory Mode</span>
            </div>

            {/* Consolidated Quick Tools Dropdown */}
            <div className="relative" ref={headerToolsRef}>
              <button
                type="button"
                id="navbar-quick-tools-btn"
                onClick={() => setIsHeaderToolsOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer border ${
                  isHeaderToolsOpen || undoableCount > 0
                    ? 'bg-indigo-50 text-indigo-900 border-indigo-200 shadow-2xs font-bold'
                    : 'bg-[#F3EFE8] dark:bg-slate-800 hover:bg-[#EAE4DA] dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-[#DDD6C9] dark:border-slate-700'
                }`}
                title="Quick Tools (Bulk WhatsApp, UPI QR, Backup, Snapshots, Undo)"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span className="hidden sm:inline">Tools</span>
                {undoableCount > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] font-black bg-amber-500 text-slate-950 rounded-full font-mono">
                    {undoableCount}
                  </span>
                )}
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {isHeaderToolsOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 bg-[#FAF8F5] border border-[#DFD8CC] rounded-xl shadow-2xl z-50 p-2 text-xs space-y-1 animate-in fade-in duration-100">
                  <div className="px-2 py-1 text-[10px] font-bold text-stone-500 uppercase tracking-wider border-b border-[#EAE2D5] mb-1">
                    Quick Utilities & Backups
                  </div>

                  {onOpenReportsCenter && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderToolsOpen(false);
                        onOpenReportsCenter();
                      }}
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg text-left hover:bg-amber-50 text-stone-700 transition-colors cursor-pointer"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-[#C87D4B] shrink-0" />
                      <div>
                        <div className="font-bold text-stone-800">Reports Center</div>
                        <div className="text-[10px] text-stone-500">PDF & Excel registers, P&L, CA GST</div>
                      </div>
                    </button>
                  )}

                  {onOpenBulkWhatsApp && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderToolsOpen(false);
                        onOpenBulkWhatsApp();
                      }}
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg text-left hover:bg-emerald-50 text-stone-700 transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      <div>
                        <div className="font-bold text-stone-800">Bulk WhatsApp</div>
                        <div className="text-[10px] text-stone-500">Send batch payment reminders</div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsHeaderToolsOpen(false);
                      onOpenPaymentQR();
                    }}
                    className="w-full flex items-center gap-2.5 p-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div>
                      <div className="font-bold">Scan & Pay UPI QR</div>
                      <div className="text-[10px] text-slate-400">Instant UPI payment link & QR</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsHeaderToolsOpen(false);
                      onOpenBackupSettings();
                    }}
                    className="w-full flex items-center gap-2.5 p-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    <Database className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <div className="font-bold">Backup & Settings</div>
                      <div className="text-[10px] text-slate-400">Download backup JSON & sequences</div>
                    </div>
                  </button>

                  {onOpenDataRecovery && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderToolsOpen(false);
                        onOpenDataRecovery();
                      }}
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4 text-amber-600 shrink-0" />
                      <div>
                        <div className="font-bold">Recover Deleted Data</div>
                        <div className="text-[10px] text-slate-400">Restore from 3 auto-snapshots</div>
                      </div>
                    </button>
                  )}

                  {onOpenRecentActions && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsHeaderToolsOpen(false);
                        onOpenRecentActions();
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-lg text-left hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <History className="w-4 h-4 text-indigo-600 shrink-0" />
                        <div>
                          <div className="font-bold">Recent Actions & Undo</div>
                          <div className="text-[10px] text-slate-400">Revert recent bulk operations</div>
                        </div>
                      </div>
                      {undoableCount > 0 && (
                        <span className="px-1.5 py-0.2 text-[10px] font-black bg-amber-500 text-slate-950 rounded-full font-mono">
                          {undoableCount}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Quick Action: + Add Purchase */}
            {onNewPurchase && (
              <button
                type="button"
                onClick={onNewPurchase}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-all shadow-2xs cursor-pointer border border-slate-700 active:scale-95"
                title="Create New Purchase / Expense Bill"
              >
                <Plus className="w-3.5 h-3.5 text-slate-300" />
                <span>+ Purchase</span>
              </button>
            )}

            {/* Quick Action: ✨ Auto-Extract Bills & Invoices */}
            <button
              type="button"
              id="navbar-auto-extract-bill-btn"
              onClick={() => {
                if (onOpenAutoExtractor) {
                  onOpenAutoExtractor();
                } else {
                  window.dispatchEvent(new CustomEvent('open_bill_extractor', { detail: { docType: 'sales_bill' } }));
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-black bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-white rounded-lg transition-all shadow-sm shadow-indigo-900/30 cursor-pointer active:scale-95"
              title="Automate Data Extraction: Upload Bill / Invoice image or PDF to extract items and GST automatically"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-200 animate-pulse" />
              <span className="hidden sm:inline">Auto-Extract (AI)</span>
              <span className="sm:hidden">Extract</span>
            </button>

            {/* Quick Action: + Add Sale */}
            <button
              type="button"
              onClick={onNewBill}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white rounded-lg transition-all shadow-sm shadow-rose-900/30 cursor-pointer active:scale-95"
              title="Create New Customer Sale / GST Invoice"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>+ Add Sale</span>
            </button>
          </div>
        </div>

        {/* Streamlined Navigation Tabs */}
        <div className="flex items-center justify-between border-t border-[#E6E0D5] dark:border-slate-800 py-1.5 gap-2">
          <div className="flex space-x-1 overflow-x-auto no-scrollbar items-center">
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-stone-800 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-[#F0EAE0]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-stone-500'}`} />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`px-1.5 py-0.2 text-[10px] font-extrabold rounded-full flex items-center gap-0.5 ${
                        item.badgeColor === 'amber'
                          ? 'bg-amber-500 text-stone-900 font-bold'
                          : 'bg-rose-500 text-white'
                      }`}
                      title={(item as any).badgeTitle || `${item.badge} notifications`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}

            {/* Consolidated More Tools Dropdown */}
            <div className="relative" ref={moreTabsRef}>
              <button
                type="button"
                onClick={() => setIsMoreTabsOpen((prev) => !prev)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-all whitespace-nowrap cursor-pointer border ${
                  isSecondaryActive
                    ? 'bg-amber-800 text-white border-amber-700 shadow-xs'
                    : isMoreTabsOpen
                    ? 'bg-[#EAE4DA] text-stone-900 border-[#DDD6C9]'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-[#F0EAE0] border-transparent'
                }`}
                title="Specialized Packaging Tools & Reports"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
                <span>
                  {isSecondaryActive
                    ? secondaryNavItems.find((s) => s.id === activeTab)?.label || 'More'
                    : 'More Tools'}
                </span>
                {totalSecondaryBadges > 0 && !isSecondaryActive && (
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                )}
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>

              {isMoreTabsOpen && (
                <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-1.5 w-72 bg-[#FAF8F5] border border-[#DFD8CC] rounded-xl shadow-2xl z-50 p-2 text-xs space-y-1">
                  <div className="px-2 py-1 text-[10px] font-bold text-stone-500 uppercase tracking-wider border-b border-[#EAE2D5] mb-1">
                    Specialized Modules & Utilities
                  </div>
                  <div className="max-h-80 overflow-y-auto space-y-0.5 custom-scrollbar">
                    {secondaryNavItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setIsMoreTabsOpen(false);
                          }}
                          className={`w-full flex items-center justify-between p-2 rounded-lg text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200 font-bold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                            <div>
                              <div className="font-semibold">{item.label}</div>
                              {item.description && (
                                <div className="text-[10px] text-slate-400 font-normal line-clamp-1">
                                  {item.description}
                                </div>
                              )}
                            </div>
                          </div>
                          {item.badge && item.badge > 0 ? (
                            <span className="px-1.5 py-0.2 text-[10px] font-bold bg-rose-500 text-white rounded-full">
                              {item.badge}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Due-Soon Customer Notification Modal */}
      <DueSoonCustomerNotificationModal
        isOpen={isDueSoonModalOpen}
        onClose={() => setIsDueSoonModalOpen(false)}
        bills={bills}
        onOpenBulkWhatsApp={onOpenBulkWhatsApp}
        onSelectBill={onSelectBill}
      />
    </header>
  );
};


