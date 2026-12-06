import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  LayoutDashboard,
  Users,
  Factory,
  Package,
  ReceiptIndianRupee,
  FileText,
  Truck,
  FileSpreadsheet,
  Wallet,
  Building2,
  BookOpen,
  PieChart,
  ShieldCheck,
  RotateCcw,
  CloudUpload,
  Settings,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Search,
  Plus,
  MessageSquare,
  Repeat,
  Scale,
  Sparkles,
  Lock,
  Boxes,
  Layers,
  Calendar,
  CheckSquare,
  Bot,
  Activity,
  History,
  HardDriveDownload,
  QrCode,
  SlidersHorizontal,
  FolderOpen,
  Database,
  Compass,
} from 'lucide-react';
import { ActiveTab } from './Navbar';
import { getUndoableRecentActions } from '../utils/recentActionsManager';
import { JainamErpLogo } from './JainamErpLogo';

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSaleModal: () => void;
  onOpenPurchaseModal: () => void;
  onOpenGlobalSearch: () => void;
  onOpenBagCalculator: () => void;
  onOpenGSTChecker: () => void;
  onOpenAIAssistant: () => void;
  onOpenERPGuide?: () => void;
  onOpenBulkWhatsApp: () => void;
  onOpenAdminControl: () => void;
  onOpenNonGstVault: () => void;
  onOpenBackupSettings: () => void;
  onOpenDataRecovery: () => void;
  onOpenRecentActions: () => void;
  onOpenMasterCatalog: () => void;
  onOpenOnboarding: () => void;
  onOpenSmartImporter?: () => void;
  onOpenReportsCenter?: () => void;
  isNonGstUnlocked: boolean;
  billsCount?: number;
  criticalPendingBillsCount?: number;
  partiesCount?: number;
  inventoryCount?: number;
  lowStockCount?: number;
  pendingFollowupsCount?: number;
  recurringDueCount?: number;
}

interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

interface NavItem {
  id: string;
  label: string;
  tab?: ActiveTab;
  icon: React.ElementType;
  badge?: string | number;
  badgeColor?: string;
  action?: () => void;
  subItems?: {
    id: string;
    label: string;
    tab?: ActiveTab;
    action?: () => void;
    badge?: string | number;
    badgeColor?: string;
  }[];
  quickAction?: {
    icon: React.ElementType;
    title: string;
    onClick: (e: React.MouseEvent) => void;
  };
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  onOpenSaleModal,
  onOpenPurchaseModal,
  onOpenGlobalSearch,
  onOpenBagCalculator,
  onOpenGSTChecker,
  onOpenAIAssistant,
  onOpenERPGuide,
  onOpenBulkWhatsApp,
  onOpenAdminControl,
  onOpenNonGstVault,
  onOpenBackupSettings,
  onOpenDataRecovery,
  onOpenRecentActions,
  onOpenMasterCatalog,
  onOpenOnboarding,
  onOpenSmartImporter,
  onOpenReportsCenter,
  isNonGstUnlocked,
  billsCount = 0,
  criticalPendingBillsCount = 0,
  partiesCount = 0,
  inventoryCount = 0,
  lowStockCount = 0,
  pendingFollowupsCount = 0,
  recurringDueCount = 0,
}) => {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    sale: true,
    parties: false,
    accounting: false,
  });

  const undoableCount = getUndoableRecentActions().length;

  const toggleSection = (id: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleNavClick = (tab?: ActiveTab, action?: () => void) => {
    if (action) {
      action();
    } else if (tab) {
      setActiveTab(tab);
    }
    if (window.innerWidth < 1024) {
      onCloseMobile();
    }
  };

  const navSections: NavSection[] = [
    {
      id: 'main',
      title: 'CORE MODULES',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          tab: 'dashboard',
          icon: LayoutDashboard,
        },
        {
          id: 'parties',
          label: 'Parties & Ledgers',
          icon: Users,
          badge: partiesCount > 0 ? partiesCount : undefined,
          subItems: [
            {
              id: 'client-ledgers',
              label: 'Customers & Receivables',
              tab: 'client-ledgers',
            },
            {
              id: 'manufacturer-ledgers',
              label: 'Suppliers & Payables',
              tab: 'manufacturer-ledgers',
            },
          ],
        },
        {
          id: 'inventory',
          label: 'Items & Inventory',
          tab: 'inventory',
          icon: Package,
          badge: (lowStockCount || 0) > 0 ? `${lowStockCount} Low` : inventoryCount > 0 ? inventoryCount : undefined,
          badgeColor: (lowStockCount || 0) > 0 ? 'bg-amber-500/20 text-amber-300 border-amber-500/30 font-bold' : undefined,
          quickAction: {
            icon: Plus,
            title: 'Catalog Specs',
            onClick: (e) => {
              e.stopPropagation();
              onOpenMasterCatalog();
            },
          },
        },
        {
          id: 'sale',
          label: 'Sale (Invoices & Challan)',
          icon: ReceiptIndianRupee,
          badge:
            criticalPendingBillsCount > 0
              ? `${criticalPendingBillsCount} Overdue`
              : billsCount > 0
              ? billsCount
              : undefined,
          badgeColor:
            criticalPendingBillsCount > 0
              ? 'bg-rose-600 text-white border-rose-500 font-black shadow-xs animate-pulse'
              : 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          subItems: [
            {
              id: 'bills',
              label: 'All Invoices & Bills',
              tab: 'bills',
              badge:
                criticalPendingBillsCount > 0
                  ? `${criticalPendingBillsCount} Overdue`
                  : billsCount > 0
                  ? billsCount
                  : undefined,
              badgeColor:
                criticalPendingBillsCount > 0
                  ? 'bg-rose-600 text-white border-rose-500 font-black shadow-xs animate-pulse'
                  : undefined,
            },
            {
              id: 'challans',
              label: 'Delivery Challans',
              tab: 'challans',
            },
            {
              id: 'notes',
              label: 'Credit / Debit Notes',
              tab: 'notes',
            },
            {
              id: 'invoice-designer',
              label: 'Invoice Designer (A4/A5)',
              tab: 'invoice-designer',
              badge: 'Layout',
              badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
            },
            {
              id: 'sqlite-costing',
              label: 'SQLite Relational Costing',
              tab: 'sqlite-costing',
              badge: 'SQL',
              badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 font-mono',
            },
            {
              id: 'recurring',
              label: 'Recurring Contracts',
              tab: 'recurring',
              badge: recurringDueCount > 0 ? `${recurringDueCount} Due` : undefined,
            },
          ],
        },
        {
          id: 'expenses-ca',
          label: 'Purchase & Expense',
          tab: 'expenses-ca',
          icon: FileSpreadsheet,
        },
        ...(onOpenSmartImporter
          ? [
              {
                id: 'smart-invoice-importer',
                label: 'Smart Invoice Scan & Bulk',
                icon: CloudUpload,
                action: onOpenSmartImporter,
              },
            ]
          : []),
        ...(onOpenReportsCenter
          ? [
              {
                id: 'reports-center',
                label: 'Reports Center (PDF/XLS)',
                icon: PieChart,
                action: onOpenReportsCenter,
              },
            ]
          : []),
      ],
    },
    {
      id: 'growth',
      title: 'BUSINESS & LIQUIDITY',
      items: [
        {
          id: 'growth-whatsapp',
          label: 'WhatsApp Reminders',
          icon: MessageSquare,
          badge: 'Broadcast',
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          action: onOpenBulkWhatsApp,
        },
        {
          id: 'followups',
          label: 'Order Follow-ups',
          tab: 'followups',
          icon: Calendar,
          badge: pendingFollowupsCount > 0 ? pendingFollowupsCount : undefined,
          badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        },
        {
          id: 'banking',
          label: 'Cash, Bank & Reconciliation',
          icon: Building2,
          subItems: [
            {
              id: 'bank-reconciliation',
              label: 'Bank Reconciliation',
              tab: 'bank-reconciliation',
            },
            {
              id: 'bank-importer',
              label: 'Statement PDF/CSV Importer',
              tab: 'bank-importer',
            },
          ],
        },
        {
          id: 'artworks',
          label: 'Packaging Artworks & Dyes',
          tab: 'artworks',
          icon: Layers,
        },
      ],
    },
    {
      id: 'tools',
      title: 'OPERATIONS & UTILITIES',
      items: [
        {
          id: 'calculator',
          label: 'Bag Weight & Price Calc',
          icon: Scale,
          action: onOpenBagCalculator,
        },
        {
          id: 'converter',
          label: 'Unit & Micron Converter',
          tab: 'converter',
          icon: Boxes,
        },
        {
          id: 'gst-checker',
          label: 'GSTIN Portal Verification',
          icon: CheckSquare,
          action: onOpenGSTChecker,
        },
        {
          id: 'importer',
          label: 'Bulk Excel Importer',
          tab: 'importer',
          icon: FileText,
        },
        {
          id: 'ai-assistant',
          label: 'ERP Guide & Copilot',
          icon: Compass,
          badge: 'Smart Guide',
          badgeColor: 'bg-gradient-to-r from-amber-500/20 to-indigo-500/20 text-amber-300 border-amber-500/30',
          action: onOpenERPGuide || onOpenAIAssistant,
        },
        {
          id: 'vault',
          label: 'Stealth Vault (Non-GST)',
          icon: Lock,
          badge: isNonGstUnlocked ? 'Unlocked' : 'AES-256',
          badgeColor: isNonGstUnlocked
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
            : 'bg-slate-700/60 text-slate-400 border-slate-600',
          action: onOpenNonGstVault,
        },
      ],
    },
    {
      id: 'system',
      title: 'SYSTEM & ADMIN',
      items: [
        {
          id: 'recent-undo',
          label: 'Recent Actions & Undo',
          icon: History,
          badge: undoableCount > 0 ? `${undoableCount} Undo` : undefined,
          badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          action: onOpenRecentActions,
        },
        {
          id: 'data-recovery',
          label: '1-Click Auto Snapshots',
          icon: HardDriveDownload,
          action: onOpenDataRecovery,
        },
        {
          id: 'backup-settings',
          label: 'Cloud & Local Backups',
          icon: CloudUpload,
          action: onOpenBackupSettings,
        },
        {
          id: 'offline-sync',
          label: 'Multi-Device Sync Status',
          tab: 'offline-sync',
          icon: Activity,
        },
        {
          id: 'sqlite-provider',
          label: 'SQLite Database Provider',
          tab: 'sqlite-costing',
          icon: Database,
          badge: 'better-sqlite3',
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 text-[9px] font-mono',
        },
        {
          id: 'admin-hub',
          label: 'Master Admin Control Hub',
          icon: ShieldCheck,
          action: onOpenAdminControl,
        },
      ],
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-stone-900/40 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Container */}
      <aside
        id="enterprise-sidebar"
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-[#243333] text-[#D8DCDD] border-r border-[#1A2626] shadow-xl transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-[76px]' : 'w-[260px]'
        } ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top Header: Brand & Identity */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#1A2626] bg-[#1A2626] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <JainamErpLogo size="sm" showText={!isCollapsed} showSubtitle={!isCollapsed} theme="dark" />
          </div>

          {/* Desktop Collapse Toggle */}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex p-1.5 text-[#D8DCDD] hover:text-white hover:bg-[#243333] rounded-lg transition-colors cursor-pointer"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Global Search Shortcut Trigger */}
        <div className="p-3 border-b border-[#1A2626] shrink-0">
          <button
            type="button"
            onClick={onOpenGlobalSearch}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-[#1A2626] hover:bg-[#1A2626]/80 text-[#D8DCDD] hover:text-white border border-[#D8DCDD]/15 transition-all text-xs font-semibold cursor-pointer group shadow-2xs ${
              isCollapsed ? 'justify-center px-0' : 'justify-between'
            }`}
            title="Search anything (Ctrl+K or Ctrl+F)"
          >
            <div className="flex items-center gap-2 truncate">
              <Search className="w-4 h-4 text-[#C87D4B] group-hover:text-[#D48853] shrink-0 transition-colors" />
              {!isCollapsed && <span className="truncate">Open Anything...</span>}
            </div>
            {!isCollapsed && (
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 bg-[#243333] text-[#D8DCDD] border border-[#D8DCDD]/20 rounded-md">
                Ctrl+K
              </kbd>
            )}
          </button>
        </div>

        {/* Navigation Items (Scrollable) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-2.5 space-y-4 scrollbar-thin scrollbar-thumb-[#C87D4B]/40">
          {navSections.map((section) => (
            <div key={section.id} className="space-y-1">
              {!isCollapsed && (
                <p className="px-2.5 py-1 text-[10px] font-black uppercase tracking-widest text-[#C87D4B]">
                  {section.title}
                </p>
              )}

              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const hasSubItems = item.subItems && item.subItems.length > 0;
                  const isSectionOpen = expandedSections[item.id];
                  const isItemActive =
                    item.tab === activeTab ||
                    (hasSubItems && item.subItems?.some((sub) => sub.tab === activeTab));

                  return (
                    <div key={item.id} className="space-y-0.5">
                      <div
                        onClick={() => {
                          if (hasSubItems && !isCollapsed) {
                            toggleSection(item.id);
                          } else {
                            handleNavClick(item.tab, item.action);
                          }
                        }}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer group select-none relative ${
                          isItemActive
                            ? 'bg-[#C87D4B] text-white shadow-sm'
                            : 'text-[#D8DCDD] hover:bg-[#1A2626] hover:text-white'
                        } ${isCollapsed ? 'justify-center px-0' : 'justify-between'}`}
                        title={isCollapsed ? item.label : undefined}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0 flex items-center justify-center">
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                isItemActive
                                  ? 'text-white'
                                  : 'text-[#D8DCDD]/80 group-hover:text-[#C87D4B]'
                              }`}
                            />
                            {isCollapsed && item.id === 'sale' && criticalPendingBillsCount > 0 && (
                              <span className="absolute -top-1.5 -right-1.5 flex h-2.5 w-2.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#D48853] opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#C87D4B] border border-white"></span>
                              </span>
                            )}
                          </div>
                          {!isCollapsed && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </div>

                        {!isCollapsed && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.quickAction && (
                              <button
                                type="button"
                                onClick={item.quickAction.onClick}
                                className="p-1 hover:bg-[#243333] rounded text-[#D8DCDD] hover:text-white transition-colors"
                                title={item.quickAction.title}
                              >
                                <item.quickAction.icon className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {item.badge !== undefined && (
                              <span
                                className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-full border ${
                                  item.badgeColor ||
                                  (isItemActive
                                    ? 'bg-white/20 text-white border-white/30'
                                    : 'bg-[#1A2626] text-[#D8DCDD] border-[#D8DCDD]/20')
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}

                            {hasSubItems && (
                              <ChevronDown
                                className={`w-3.5 h-3.5 text-[#D8DCDD] transition-transform duration-200 ${
                                  isSectionOpen ? 'rotate-180' : ''
                                }`}
                              />
                            )}
                          </div>
                        )}
                      </div>

                      {/* Sub Items Accordion */}
                      {!isCollapsed && hasSubItems && isSectionOpen && (
                        <div className="pl-8 pr-1 py-1 space-y-1 border-l-2 border-[#C87D4B]/40 ml-4 animate-fadeIn">
                          {item.subItems?.map((sub) => {
                            const isSubActive = sub.tab === activeTab;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleNavClick(sub.tab, sub.action)}
                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all text-left cursor-pointer ${
                                  isSubActive
                                    ? 'text-white bg-[#C87D4B] font-bold'
                                    : 'text-[#D8DCDD] hover:text-white hover:bg-[#1A2626]'
                                }`}
                              >
                                <span className="truncate">{sub.label}</span>
                                {sub.badge !== undefined && (
                                  <span
                                    className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                                      sub.badgeColor || 'bg-[#1A2626] text-[#D8DCDD]'
                                    }`}
                                  >
                                    {sub.badge}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer: Quick Actions & License Badge */}
        <div className="p-3 border-t border-[#1A2626] bg-[#1A2626] shrink-0 space-y-2">
          {/* Quick Create Buttons */}
          {!isCollapsed ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenSaleModal}
                className="w-full py-2 px-2 bg-[#C87D4B] hover:bg-[#D48853] text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Sale</span>
              </button>
              <button
                type="button"
                onClick={onOpenPurchaseModal}
                className="w-full py-2 px-2 bg-[#243333] hover:bg-[#243333]/80 text-[#D8DCDD] hover:text-white border border-[#D8DCDD]/20 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Purchase</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5 items-center">
              <button
                type="button"
                onClick={onOpenSaleModal}
                className="w-10 h-10 bg-[#C87D4B] hover:bg-[#D48853] text-white rounded-xl flex items-center justify-center shadow-xs transition-all cursor-pointer"
                title="Create New Sale Invoice"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Active Organization & License Badge */}
          {!isCollapsed && (
            <div className="p-2 bg-[#243333] rounded-xl border border-[#D8DCDD]/15 flex items-center justify-between text-[10px]">
              <div className="space-y-0.5">
                <p className="font-extrabold text-white flex items-center gap-1.5">
                  <span>Jainam ERP</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C87D4B] animate-pulse" />
                </p>
                <p className="text-[#D8DCDD]/75 font-mono">JCA SERVICES • V2.5.0</p>
              </div>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="p-1 text-[#D8DCDD] hover:text-white hover:bg-[#1A2626] rounded-lg transition-colors cursor-pointer"
                title="View Setup Checklist"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
