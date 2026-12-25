import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search,
  ReceiptIndianRupee,
  Lock,
  Plus,
  MessageSquare,
  QrCode,
  Scale,
  ShieldCheck,
  Sparkles,
  RotateCcw,
  CloudUpload,
  LayoutDashboard,
  FileText,
  Users,
  Factory,
  Package,
  Truck,
  Building2,
  Layers,
  Repeat,
  Compass,
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  X,
  Command,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { ActiveTab } from './Navbar';
import { formatCurrency, formatDate } from '../utils/formatters';

interface GlobalCommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  parties: Party[];
  activeTab: ActiveTab;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenSaleModal: () => void;
  onOpenPurchaseModal: () => void;
  onOpenNonGstVault: () => void;
  onOpenBulkWhatsApp: () => void;
  onOpenPaymentQR: () => void;
  onOpenBagCalculator: () => void;
  onOpenGSTChecker: () => void;
  onOpenAutoExtractor: () => void;
  onOpenReportsCenter?: () => void;
  onOpenDataRecovery: () => void;
  onOpenBackupSettings: () => void;
  onSelectBill?: (bill: Bill) => void;
  onSelectParty?: (party: Party) => void;
}

interface CommandItem {
  id: string;
  category: 'actions' | 'navigation' | 'parties' | 'bills';
  title: string;
  subtitle?: string;
  badge?: string;
  icon: React.ElementType;
  iconColor?: string;
  keywords?: string[];
  action: () => void;
}

export const GlobalCommandPalette: React.FC<GlobalCommandPaletteProps> = ({
  isOpen,
  onClose,
  bills,
  parties,
  activeTab,
  onNavigateTab,
  onOpenSaleModal,
  onOpenPurchaseModal,
  onOpenNonGstVault,
  onOpenBulkWhatsApp,
  onOpenPaymentQR,
  onOpenBagCalculator,
  onOpenGSTChecker,
  onOpenAutoExtractor,
  onOpenReportsCenter,
  onOpenDataRecovery,
  onOpenBackupSettings,
  onSelectBill,
  onSelectParty,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus input on open & Global Cmd+K toggle listener
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }

    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isOpen, onClose]);

  // Defined quick actions
  const commonActions: CommandItem[] = useMemo(() => [
    {
      id: 'action-new-bill',
      category: 'actions',
      title: 'New Bill (Create Sales Invoice)',
      subtitle: 'Create a new B2B GST or delivery sales invoice',
      badge: 'Action',
      icon: Plus,
      iconColor: 'text-rose-500',
      keywords: ['new bill', 'new', 'bill', 'create', 'add bill', 'sale', 'sales', 'gst invoice'],
      action: () => {
        onClose();
        onOpenSaleModal();
      },
    },
    {
      id: 'action-open-vault',
      category: 'actions',
      title: 'Open Vault (Non-GST Stealth Ledger)',
      subtitle: 'Unlock PIN-protected private cash ledger & vault',
      badge: 'Security',
      icon: Lock,
      iconColor: 'text-amber-500',
      keywords: ['vault', 'open vault', 'stealth', 'non-gst', 'cash', 'pin', 'private', 'secret'],
      action: () => {
        onClose();
        onOpenNonGstVault();
      },
    },
    {
      id: 'action-bulk-whatsapp',
      category: 'actions',
      title: 'Bulk WhatsApp Reminders & Queue',
      subtitle: 'Send or schedule customer payment reminders',
      badge: 'Collections',
      icon: MessageSquare,
      iconColor: 'text-emerald-500',
      keywords: ['whatsapp', 'bulk', 'remind', 'reminder', 'queue', 'scheduled', 'message', 'send'],
      action: () => {
        onClose();
        onOpenBulkWhatsApp();
      },
    },
    {
      id: 'action-new-purchase',
      category: 'actions',
      title: 'New Purchase / Expense Invoice',
      subtitle: 'Record supplier purchase bill or factory expense',
      badge: 'Action',
      icon: ReceiptIndianRupee,
      iconColor: 'text-blue-500',
      keywords: ['purchase', 'expense', 'supplier', 'vendor', 'cost', 'buy'],
      action: () => {
        onClose();
        onOpenPurchaseModal();
      },
    },
    {
      id: 'action-upi-qr',
      category: 'actions',
      title: 'Scan & Pay UPI QR Generator',
      subtitle: 'Generate live UPI payment QR code for invoice settlement',
      badge: 'Payment',
      icon: QrCode,
      iconColor: 'text-indigo-500',
      keywords: ['upi', 'qr', 'scan', 'pay', 'payment', 'settle', 'barcode'],
      action: () => {
        onClose();
        onOpenPaymentQR();
      },
    },
    {
      id: 'action-auto-extract',
      category: 'actions',
      title: 'Smart Invoice Scan & Bulk Importer (AI OCR)',
      subtitle: 'Upload 1 or 100+ PDF, Image, CSV, or Excel bills with automatic GST/Vault routing',
      badge: 'AI Engine',
      icon: Sparkles,
      iconColor: 'text-purple-500',
      keywords: ['ocr', 'extract', 'ai', 'scan', 'pdf', 'image', 'import', 'smart'],
      action: () => {
        onClose();
        onOpenAutoExtractor();
      },
    },
    ...(onOpenReportsCenter
      ? [
          {
            id: 'action-reports-center',
            category: 'actions' as const,
            title: 'Reports Center (PDF & Excel Exports)',
            subtitle: 'Sales/Purchase Register, Party Statement, Cash Flow, P&L & CA GST Pack',
            badge: 'Reports',
            icon: FileText,
            iconColor: 'text-emerald-600',
            keywords: ['report', 'reports', 'pdf', 'excel', 'xlsx', 'ca', 'gstr', 'pnl', 'profit', 'statement'],
            action: () => {
              onClose();
              onOpenReportsCenter();
            },
          },
        ]
      : []),
    {
      id: 'action-bulk-queue-wizard',
      category: 'actions',
      title: 'Bulk Document Queue & Assisted Entry Wizard (100+)',
      subtitle: 'Drop 100+ invoices with safe prebuffering & side-by-side verification',
      badge: 'Batch Queue',
      icon: Layers,
      iconColor: 'text-amber-500',
      keywords: ['bulk', 'queue', 'wizard', '100', 'batch', 'ocr', 'documents', 'assisted', 'verify'],
      action: () => {
        onClose();
        window.dispatchEvent(new CustomEvent('open_bulk_queue_wizard'));
      },
    },
    {
      id: 'action-bag-calc',
      category: 'actions',
      title: 'Cost & Margin Calculator',
      subtitle: 'Compute unit cost, overhead, margin %, GST, and pricing quotes',
      badge: 'Tool',
      icon: Scale,
      iconColor: 'text-teal-500',
      keywords: ['calculator', 'cost', 'margin', 'price', 'gst', 'rate', 'weight', 'overhead', 'quote'],
      action: () => {
        onClose();
        onOpenBagCalculator();
      },
    },
    {
      id: 'action-gst-check',
      category: 'actions',
      title: 'GSTIN Portal Verification',
      subtitle: 'Verify client/supplier GST number on Govt tax portal',
      badge: 'Compliance',
      icon: ShieldCheck,
      iconColor: 'text-emerald-600',
      keywords: ['gst', 'gstin', 'verify', 'tax', 'portal', 'check'],
      action: () => {
        onClose();
        onOpenGSTChecker();
      },
    },
    {
      id: 'action-snapshot-recovery',
      category: 'actions',
      title: '1-Click Auto Snapshots & Data Recovery',
      subtitle: 'Rollback database state to a previous auto-saved point',
      badge: 'Safety',
      icon: RotateCcw,
      iconColor: 'text-amber-600',
      keywords: ['snapshot', 'recovery', 'restore', 'rollback', 'history', 'backup point'],
      action: () => {
        onClose();
        onOpenDataRecovery();
      },
    },
    {
      id: 'action-backups',
      category: 'actions',
      title: 'Cloud & Local Backups',
      subtitle: 'Export encrypted system JSON or configure auto-backups',
      badge: 'System',
      icon: CloudUpload,
      iconColor: 'text-blue-600',
      keywords: ['backup', 'cloud', 'export', 'json', 'download', 'save'],
      action: () => {
        onClose();
        onOpenBackupSettings();
      },
    },
  ], [
    onClose,
    onOpenSaleModal,
    onOpenNonGstVault,
    onOpenBulkWhatsApp,
    onOpenPurchaseModal,
    onOpenPaymentQR,
    onOpenAutoExtractor,
    onOpenBagCalculator,
    onOpenGSTChecker,
    onOpenDataRecovery,
    onOpenBackupSettings,
  ]);

  // Defined Navigation modules
  const navigationItems: CommandItem[] = useMemo(() => [
    {
      id: 'nav-dashboard',
      category: 'navigation',
      title: 'Executive Dashboard',
      subtitle: 'Morning financial pulse, live KPIs and operational overview',
      icon: LayoutDashboard,
      iconColor: 'text-indigo-500',
      keywords: ['dashboard', 'home', 'kpi', 'pulse', 'revenue', 'overview'],
      action: () => {
        onClose();
        onNavigateTab('dashboard');
      },
    },
    {
      id: 'nav-bills',
      category: 'navigation',
      title: 'All Invoices & Costing',
      subtitle: 'Full sales register, margin audit, line costing & A4/A5 print',
      icon: FileText,
      iconColor: 'text-rose-500',
      keywords: ['bills', 'invoices', 'costing', 'sales', 'register', 'print', 'tax invoice'],
      action: () => {
        onClose();
        onNavigateTab('bills');
      },
    },
    {
      id: 'nav-client-ledgers',
      category: 'navigation',
      title: 'Customer Ledgers & Statements',
      subtitle: 'Client statement of accounts, payments received & balances',
      icon: Users,
      iconColor: 'text-amber-600',
      keywords: ['customer', 'client', 'ledger', 'statement', 'account', 'receivable'],
      action: () => {
        onClose();
        onNavigateTab('client-ledgers');
      },
    },
    {
      id: 'nav-mfg-ledgers',
      category: 'navigation',
      title: 'Supplier & Manufacturer Ledgers',
      subtitle: 'Payables ledger, supplier payments & Scan & Pay UPI',
      icon: Factory,
      iconColor: 'text-purple-600',
      keywords: ['supplier', 'manufacturer', 'vendor', 'payable', 'mill'],
      action: () => {
        onClose();
        onNavigateTab('manufacturer-ledgers');
      },
    },
    {
      id: 'nav-followups',
      category: 'navigation',
      title: 'Follow-Up Hub & WhatsApp Engine',
      subtitle: 'Aging buckets (0-30d+), scheduled queue & automated notices',
      icon: MessageSquare,
      iconColor: 'text-emerald-500',
      keywords: ['followup', 'collections', 'aging', 'overdue', 'reminders'],
      action: () => {
        onClose();
        onNavigateTab('followups');
      },
    },
    {
      id: 'nav-inventory',
      category: 'navigation',
      title: 'Stock Inventory & Tracking',
      subtitle: 'Granules, finished sacks, stock in/out logs & low-stock alerts',
      icon: Package,
      iconColor: 'text-teal-600',
      keywords: ['inventory', 'stock', 'granules', 'sacks', 'bags', 'warehouse'],
      action: () => {
        onClose();
        onNavigateTab('inventory');
      },
    },
    {
      id: 'nav-challans',
      category: 'navigation',
      title: 'Delivery Challans (Bilty)',
      subtitle: 'Transport dispatch notes, vehicle tracking & invoice conversion',
      icon: Truck,
      iconColor: 'text-indigo-600',
      keywords: ['challan', 'delivery', 'bilty', 'dispatch', 'transport', 'truck'],
      action: () => {
        onClose();
        onNavigateTab('challans');
      },
    },
    {
      id: 'nav-expenses',
      category: 'navigation',
      title: 'Purchase, Petty Cash & CA Expenses',
      subtitle: 'Operating expenses, cashier vouchers & GSTR-3B tax report',
      icon: Building2,
      iconColor: 'text-blue-600',
      keywords: ['expense', 'petty cash', 'ca', 'tax', 'gstr-3b', 'overhead'],
      action: () => {
        onClose();
        onNavigateTab('expenses-ca');
      },
    },
    {
      id: 'nav-artworks',
      category: 'navigation',
      title: 'Design Files & Assets',
      subtitle: 'Client artwork files, CAD/CDR folders, spec sheets & brand assets',
      icon: Layers,
      iconColor: 'text-amber-500',
      keywords: ['design', 'files', 'assets', 'artwork', 'cdr', 'cad', 'logo', 'print', 'dye'],
      action: () => {
        onClose();
        onNavigateTab('artworks');
      },
    },
    {
      id: 'nav-bank-reconcile',
      category: 'navigation',
      title: 'Bank Statement Import & Reconciliation',
      subtitle: 'Upload PDF/CSV statements, smart rules & payment force-linking',
      icon: Scale,
      iconColor: 'text-emerald-600',
      keywords: ['bank', 'reconciliation', 'statement', 'upload', 'cheque', 'neft'],
      action: () => {
        onClose();
        onNavigateTab('bank-reconciliation');
      },
    },
    {
      id: 'nav-recurring',
      category: 'navigation',
      title: 'Recurring Supply Contracts',
      subtitle: 'Weekly/monthly auto-advancing packaging supply agreements',
      icon: Repeat,
      iconColor: 'text-rose-500',
      keywords: ['recurring', 'contract', 'agreement', 'monthly supply', 'auto bill'],
      action: () => {
        onClose();
        onNavigateTab('recurring');
      },
    },
    {
      id: 'nav-sqlite',
      category: 'navigation',
      title: 'SQLite Relational Costing Console',
      subtitle: 'Embedded relational database engine with SQL query terminal',
      icon: Command,
      iconColor: 'text-slate-600',
      keywords: ['sqlite', 'sql', 'query', 'database', 'terminal', 'console'],
      action: () => {
        onClose();
        onNavigateTab('sqlite-costing');
      },
    },
  ], [onClose, onNavigateTab]);

  // Dynamic Party search items
  const partyItems: CommandItem[] = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return parties
      .filter((p) => p.name.toLowerCase().includes(q) || (p.city && p.city.toLowerCase().includes(q)) || (p.phone && p.phone.includes(q)))
      .slice(0, 5)
      .map((party) => ({
        id: `party-${party.id}`,
        category: 'parties',
        title: party.name,
        subtitle: `${party.type === 'customer' ? 'Client' : 'Supplier'} · ${party.city ? `📍 ${party.city}` : ''} · ${party.phone || ''}`,
        badge: party.type === 'customer' ? 'Client' : 'Supplier',
        icon: Users,
        iconColor: party.type === 'customer' ? 'text-indigo-500' : 'text-purple-500',
        action: () => {
          onClose();
          onSelectParty?.(party);
          if (party.type === 'customer') {
            onNavigateTab('client-ledgers');
          } else {
            onNavigateTab('manufacturer-ledgers');
          }
        },
      }));
  }, [parties, query, onClose, onSelectParty, onNavigateTab]);

  // Dynamic Bill search items
  const billItems: CommandItem[] = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return bills
      .filter(
        (b) =>
          b.billNumber.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          (b.manufacturerName && b.manufacturerName.toLowerCase().includes(q)) ||
          (b.date && b.date.includes(q)) ||
          b.items?.some((i) => i.description?.toLowerCase().includes(q) || i.bagSize?.toLowerCase().includes(q))
      )
      .slice(0, 6)
      .map((bill) => ({
        id: `bill-${bill.id}`,
        category: 'bills',
        title: `Invoice #${bill.billNumber} — ${bill.customerName}`,
        subtitle: `Dated: ${formatDate(bill.date)} · Total: ${formatCurrency(bill.totalSaleAmount)} · Balance: ${
          bill.customerBalanceDue > 0 ? formatCurrency(bill.customerBalanceDue) : 'Settled'
        }`,
        badge: bill.customerPaymentStatus === 'fully_paid' ? 'Paid' : bill.customerBalanceDue > 0 ? 'Due' : 'Partial',
        icon: FileText,
        iconColor: bill.customerPaymentStatus === 'fully_paid' ? 'text-emerald-500' : 'text-amber-500',
        keywords: ['bill', 'invoice', bill.billNumber, bill.customerName],
        action: () => {
          onClose();
          if (onSelectBill) {
            onSelectBill(bill);
          } else {
            onNavigateTab('bills');
          }
        },
      }));
  }, [bills, query, onClose, onSelectBill, onNavigateTab]);

  // Combined and filtered items
  const filteredItems: CommandItem[] = useMemo(() => {
    if (!query.trim()) {
      return [...commonActions, ...navigationItems];
    }
    const q = query.toLowerCase().trim();
    const matchItem = (item: CommandItem) => {
      if (item.title.toLowerCase().includes(q)) return true;
      if (item.subtitle && item.subtitle.toLowerCase().includes(q)) return true;
      if (item.keywords && item.keywords.some((k) => k.toLowerCase().includes(q))) return true;
      return false;
    };
    const matchedActions = commonActions.filter(matchItem);
    const matchedNav = navigationItems.filter(matchItem);

    return [...matchedActions, ...matchedNav, ...partyItems, ...billItems];
  }, [query, commonActions, navigationItems, partyItems, billItems]);

  // Reset selected index when query changes
  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1 < filteredItems.length ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : filteredItems.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        filteredItems[selectedIndex].action();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  // Scroll active item into view
  useEffect(() => {
    if (listRef.current) {
      const activeEl = listRef.current.querySelector(`[data-index="${selectedIndex}"]`);
      if (activeEl) {
        activeEl.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-stone-900/40 backdrop-blur-xs"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -10 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="bg-[#FAF7F2] rounded-2xl shadow-2xl border border-[#DDD6C8] w-full max-w-2xl overflow-hidden flex flex-col max-h-[75vh]"
          onKeyDown={handleKeyDown}
        >
          {/* Search Header */}
          <div className="relative flex items-center px-4 py-3.5 border-b border-[#E8E1D5] bg-[#F7F2EB] shrink-0">
            <Search className="w-5 h-5 text-stone-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a command, party, invoice #, or workspace..."
              className="w-full pl-3 pr-20 text-sm font-semibold bg-transparent text-stone-900 placeholder-stone-400 outline-none"
            />
            <div className="absolute right-3.5 flex items-center gap-1.5">
              <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono font-bold text-stone-600 bg-[#EFE8DD] rounded border border-[#DDD5C7]">
                ESC
              </kbd>
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-[#EFE8DD] transition-colors cursor-pointer"
                title="Close palette"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* List Content */}
          <div ref={listRef} className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredItems.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No matching actions, workspaces, parties, or invoices for &ldquo;{query}&rdquo;
              </div>
            ) : (
              filteredItems.map((item, idx) => {
                const Icon = item.icon;
                const isSelected = idx === selectedIndex;

                return (
                  <div
                    key={item.id}
                    data-index={idx}
                    onClick={item.action}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl transition-all cursor-pointer group ${
                      isSelected
                        ? 'bg-amber-950 text-white shadow-xs'
                        : 'text-slate-800 hover:bg-[#EFEAE0]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-3">
                      <div
                        className={`p-2 rounded-lg shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-white/15 text-white'
                            : 'bg-[#EFE9DF] text-slate-700'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${isSelected ? 'text-white' : item.iconColor || 'text-slate-700'}`} />
                      </div>
                      <div className="min-w-0 truncate">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-bold truncate ${isSelected ? 'text-white' : 'text-stone-900'}`}>
                            {item.title}
                          </span>
                        </div>
                        {item.subtitle && (
                          <div className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-amber-200/90' : 'text-slate-500'}`}>
                            {item.subtitle}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge && (
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#EAE4D8] text-slate-700 border border-[#DDD6C8]'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                      <ArrowRight className={`w-3.5 h-3.5 ${isSelected ? 'text-white translate-x-0.5' : 'text-slate-400 opacity-0 group-hover:opacity-100'} transition-all`} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Keyboard Hints */}
          <div className="px-4 py-2 border-t border-[#E8E1D5] bg-[#F4ECE0] flex items-center justify-between text-[11px] text-slate-600 shrink-0">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <kbd className="px-1 py-0.5 text-[9px] font-mono bg-white border border-[#DDD6C8] rounded text-slate-700">↑↓</kbd>
                <span>Navigate</span>
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white border border-[#DDD6C8] rounded text-slate-700">↵</kbd>
                <span>Select</span>
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white border border-[#DDD6C8] rounded text-slate-700">ESC</kbd>
                <span>Close</span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] font-bold text-amber-900">
              <Command className="w-3 h-3 text-amber-800" />
              <span>Jainam Command Engine</span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
