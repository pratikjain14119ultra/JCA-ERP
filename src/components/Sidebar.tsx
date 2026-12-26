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
  ArrowLeftRight,
} from 'lucide-react';
import { ActiveTab } from './Navbar';
import { getUndoableRecentActions } from '../utils/recentActionsManager';
import { JainamErpLogo } from './JainamErpLogo';
import { CURRENT_APP_VERSION } from '../utils/VersionManager';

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
              ? `${criticalPendingBillsCount} Due`
              : billsCount > 0
              ? billsCount
              : undefined,
          subItems: [
            {
              id: 'bills',
              label: 'All Invoices & Bills',
              tab: 'bills',
              badge:
                criticalPendingBillsCount > 0
                  ? `${criticalPendingBillsCount} Due`
                  : billsCount > 0
                  ? billsCount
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
            },
            {
              id: 'sqlite-costing',
              label: 'SQLite Relational Costing',
              tab: 'sqlite-costing',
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
        {
          id: 'bill-linking',
          label: 'Link Sales ↔ Purchases',
          tab: 'bill-linking',
          icon: ArrowLeftRight,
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
          action: onOpenBulkWhatsApp,
        },
        {
          id: 'followups',
          label: 'Order Follow-ups',
          tab: 'followups',
          icon: Calendar,
          badge: pendingFollowupsCount > 0 ? pendingFollowupsCount : undefined,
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
          label: 'Design Files & Assets',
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
          label: 'Cost & Margin Calculator',
          icon: Scale,
          action: onOpenBagCalculator,
        },
        {
          id: 'converter',
          label: 'Unit Converter',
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
          action: onOpenERPGuide || onOpenAIAssistant,
        },
        {
          id: 'vault',
          label: 'Stealth Vault (Non-GST)',
          icon: Lock,
          badge: isNonGstUnlocked ? 'Open' : undefined,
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
          badge: undoableCount > 0 ? undoableCount : undefined,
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
          label: 'SQLite Database Engine',
          tab: 'sqlite-costing',
          icon: Database,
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
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-[#1E2929] text-[#D8DCDD] border-r border-white/5 transition-all duration-300 ease-in-out ${
          isCollapsed ? 'w-[76px]' : 'w-[260px]'
        } ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Top Header: Centered Cube Logo Only */}
        <div className="relative h-14 px-3 flex items-center justify-center border-b border-white/5 bg-[#182222] shrink-0">
          <div className="flex items-center justify-center">
            <JainamErpLogo
              size={isCollapsed ? 32 : 36}
              showText={false}
              showSubtitle={false}
              variant="icon-only"
              theme="dark"
            />
          </div>

          {/* Desktop Collapse Toggle */}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex absolute right-2.5 p-1.5 text-[#D8DCDD]/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            title={isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Navigation Items (Scrollable) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-2.5 space-y-5 scrollbar-thin scrollbar-thumb-white/10">
          {navSections.map((section) => (
            <div key={section.id} className="space-y-0.5">
              {!isCollapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-[#D8DCDD]/45">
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
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer group select-none relative ${
                          isItemActive
                            ? 'bg-[#C87D4B] text-white'
                            : 'text-[#D8DCDD]/85 hover:bg-white/5 hover:text-white'
                        } ${isCollapsed ? 'justify-center px-0' : 'justify-between'}`}
                        title={isCollapsed ? item.label : undefined}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`w-4 h-4 shrink-0 transition-colors ${
                              isItemActive
                                ? 'text-white'
                                : 'text-[#D8DCDD]/60 group-hover:text-white'
                            }`}
                          />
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
                                className="p-0.5 hover:bg-white/10 rounded text-[#D8DCDD]/60 hover:text-white transition-colors"
                                title={item.quickAction.title}
                              >
                                <item.quickAction.icon className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {item.badge !== undefined && (
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.2 rounded-md tabular-nums ${
                                  isItemActive
                                    ? 'bg-white/20 text-white'
                                    : 'bg-white/10 text-[#D8DCDD]/80'
                                }`}
                              >
                                {item.badge}
                              </span>
                            )}

                            {hasSubItems && (
                              <ChevronDown
                                className={`w-3.5 h-3.5 text-[#D8DCDD]/50 transition-transform duration-200 ${
                                  isSectionOpen ? 'rotate-180' : ''
                                }`}
                              />
                            )}
                          </div>
                        )}
                      </div>

                      {/* Sub Items Accordion */}
                      {!isCollapsed && hasSubItems && isSectionOpen && (
                        <div className="pl-7 pr-1 py-1 space-y-0.5 border-l border-white/10 ml-4">
                          {item.subItems?.map((sub) => {
                            const isSubActive = sub.tab === activeTab;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleNavClick(sub.tab, sub.action)}
                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors text-left cursor-pointer ${
                                  isSubActive
                                    ? 'text-white bg-[#C87D4B]'
                                    : 'text-[#D8DCDD]/75 hover:text-white hover:bg-white/5'
                                }`}
                              >
                                <span className="truncate">{sub.label}</span>
                                {sub.badge !== undefined && (
                                  <span
                                    className={`text-[10px] px-1.5 py-0.2 rounded tabular-nums ${
                                      isSubActive
                                        ? 'bg-white/20 text-white'
                                        : 'bg-white/10 text-[#D8DCDD]/75'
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

        {/* Compact Footer: Version, Settings & Help */}
        <div className="px-3 py-2.5 border-t border-white/5 bg-[#182222] shrink-0">
          {!isCollapsed ? (
            <div className="flex items-center justify-between text-[11px] text-[#D8DCDD]/60">
              <span className="font-mono tracking-tight">v{CURRENT_APP_VERSION}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onOpenBackupSettings}
                  className="p-1.5 text-[#D8DCDD]/65 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                  title="Backup & Settings"
                  aria-label="Backup and Settings"
                >
                  <Settings className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onOpenERPGuide || onOpenOnboarding}
                  className="p-1.5 text-[#D8DCDD]/65 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                  title="Help & Guide (?)"
                  aria-label="Help and Guide"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                onClick={onOpenERPGuide || onOpenOnboarding}
                className="p-1.5 text-[#D8DCDD]/65 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                title="Help & Guide (?)"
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
