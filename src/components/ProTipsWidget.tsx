import React, { useState, useEffect } from 'react';
import {
  Lightbulb,
  Sparkles,
  MessageSquare,
  Vault,
  ShieldCheck,
  QrCode,
  PackageCheck,
  Database,
  X,
  ChevronRight,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  Zap,
  TrendingUp,
  Award,
} from 'lucide-react';
import { Bill, Party, InventoryItem } from '../types';

interface ProTipsWidgetProps {
  bills: Bill[];
  parties: Party[];
  inventory?: InventoryItem[];
  onNavigateTab: (tab: any) => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onOpenGSTChecker?: () => void;
  onOpenPaymentQR?: () => void;
  onOpenBackupSettings?: () => void;
}

export interface ProTipItem {
  id: string;
  category: 'vault' | 'whatsapp' | 'tax' | 'payments' | 'inventory' | 'backup';
  badge: string;
  badgeBg: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  impactText: string;
  actionLabel: string;
  onAction: () => void;
  volumeContext: string;
  priority: number; // lower number = higher priority
}

export const ProTipsWidget: React.FC<ProTipsWidgetProps> = ({
  bills = [],
  parties = [],
  inventory = [],
  onNavigateTab,
  onOpenBulkWhatsApp,
  onOpenGSTChecker,
  onOpenPaymentQR,
  onOpenBackupSettings,
}) => {
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('jp_dismissed_pro_tips');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem('jp_dismissed_pro_tips', JSON.stringify(dismissedIds));
    } catch (e) {
      console.error(e);
    }
  }, [dismissedIds]);

  const handleDismiss = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissedIds((prev) => [...prev, id]);
  };

  const handleResetTips = () => {
    setDismissedIds([]);
    localStorage.removeItem('jp_dismissed_pro_tips');
  };

  // Compute Volume Statistics for Dynamic Triggering
  const totalBills = bills.length;
  const unpaidBills = bills.filter(
    (b) => b.customerPaymentStatus === 'unpaid' || b.customerPaymentStatus === 'partially_paid' || b.paymentStatus === 'unpaid'
  );
  const unpaidCount = unpaidBills.length;
  const nonGstBillsCount = bills.filter((b) => b.isNonGst || b.billType === 'non_gst' || b.taxType === 'non_gst').length;
  const totalParties = parties.length;
  const totalInventory = inventory.length;

  // Generate All Candidate Pro Tips Dynamically
  const allTips: ProTipItem[] = [
    {
      id: 'bulk_whatsapp_tip',
      category: 'whatsapp',
      badge: 'Speed Up Collections',
      badgeBg: 'bg-emerald-100 text-emerald-800 border-emerald-200',
      icon: <MessageSquare className="w-5 h-5 text-emerald-600 shrink-0" />,
      title: 'Send Bulk Payment Reminders via WhatsApp',
      description: `You currently have ${unpaidCount} unpaid/partial invoice${unpaidCount === 1 ? '' : 's'}. Use Bulk WhatsApp Messaging to dispatch personalized PDF bill links & UPI payment reminders in one click.`,
      impactText: 'Saves ~15 mins per billing batch & boosts overdue payment recovery by 40%.',
      actionLabel: 'Launch Bulk WhatsApp',
      onAction: () => onOpenBulkWhatsApp && onOpenBulkWhatsApp(),
      volumeContext: `${unpaidCount} Unpaid Invoices Pending`,
      priority: unpaidCount > 0 ? 1 : 4,
    },
    {
      id: 'non_gst_vault_tip',
      category: 'vault',
      badge: 'Private & Secure Vault',
      badgeBg: 'bg-amber-100 text-amber-900 border-amber-200',
      icon: <Vault className="w-5 h-5 text-amber-600 shrink-0" />,
      title: 'Separate Cash Estimates in Non-GST Vault',
      description: `Keep your official GST ledger clean by managing informal cash billing, raw estimates, and internal material quotes in the PIN-protected Non-GST Vault.`,
      impactText: `Separate audit trails & complete PIN privacy. (${nonGstBillsCount} Non-GST bills logged)`,
      actionLabel: 'Open Non-GST Vault',
      onAction: () => onNavigateTab('non_gst'),
      volumeContext: `${totalBills} Total Bills Recorded`,
      priority: nonGstBillsCount > 0 ? 2 : 3,
    },
    {
      id: 'gstin_verifier_tip',
      category: 'tax',
      badge: '1-Click Compliance',
      badgeBg: 'bg-blue-100 text-blue-800 border-blue-200',
      icon: <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0" />,
      title: 'Validate Customer GSTINs with Live Verification',
      description: `Verify tax identification numbers for your ${totalParties} customer${totalParties === 1 ? '' : 's'} directly against government portal records to avoid filing errors and bad ITC claims.`,
      impactText: 'Prevents GST portal mismatches & penalty fees.',
      actionLabel: 'Run GSTIN Verifier',
      onAction: () => onOpenGSTChecker && onOpenGSTChecker(),
      volumeContext: `${totalParties} Registered Customer Records`,
      priority: totalParties > 5 ? 2 : 5,
    },
    {
      id: 'payment_qr_tip',
      category: 'payments',
      badge: 'Instant QR Payments',
      badgeBg: 'bg-indigo-100 text-indigo-800 border-indigo-200',
      icon: <QrCode className="w-5 h-5 text-indigo-600 shrink-0" />,
      title: 'Print Dynamic UPI QR Codes on Invoices',
      description: 'Enable custom GPay / PhonePe UPI QR codes on all A4/A5 printed invoices so customers can scan and pay instantly upon delivery.',
      impactText: 'Accelerates point-of-sale cash collection & auto-tags payments.',
      actionLabel: 'Configure Payment QR',
      onAction: () => onOpenPaymentQR && onOpenPaymentQR(),
      volumeContext: `${totalBills} Invoices Print-Ready`,
      priority: totalBills > 0 ? 3 : 6,
    },
    {
      id: 'inventory_reorder_tip',
      category: 'inventory',
      badge: 'Prevent Production Stalls',
      badgeBg: 'bg-purple-100 text-purple-800 border-purple-200',
      icon: <PackageCheck className="w-5 h-5 text-purple-600 shrink-0" />,
      title: 'Set Low-Stock Reorder Thresholds',
      description: `Monitor ${totalInventory} inventory item${totalInventory === 1 ? '' : 's'} and raw materials. Set custom reorder alerts to get instant warnings before bag stock runs out.`,
      impactText: 'Zero unexpected manufacturing delays or missed delivery dates.',
      actionLabel: 'Manage Inventory Alerts',
      onAction: () => onNavigateTab('inventory'),
      volumeContext: `${totalInventory} Raw Material / Bag Types`,
      priority: totalInventory > 0 ? 3 : 7,
    },
    {
      id: 'data_backup_tip',
      category: 'backup',
      badge: 'Zero Data Loss',
      badgeBg: 'bg-slate-100 text-slate-800 border-slate-200',
      icon: <Database className="w-5 h-5 text-indigo-600 shrink-0" />,
      title: 'Schedule Automatic Offline Data Backups',
      description: 'Keep your offline JSON database safe with automated daily snapshots or instant manual JSON exports to your local hard drive.',
      impactText: 'Protects ledger records against browser cache wipes or hardware failure.',
      actionLabel: 'Backup Settings',
      onAction: () => onOpenBackupSettings && onOpenBackupSettings(),
      volumeContext: `${totalBills} Bills & ${totalParties} Customers Secured`,
      priority: totalBills > 10 ? 1 : 4,
    },
  ];

  // Filter out dismissed tips
  const activeTips = allTips
    .filter((tip) => !dismissedIds.includes(tip.id))
    .filter((tip) => (activeCategory === 'all' ? true : tip.category === activeCategory))
    .sort((a, b) => a.priority - b.priority);

  if (activeTips.length === 0) {
    return (
      <div className="bg-slate-50 border border-slate-200/90 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>All Pro Tips dismissed! You are utilizing your workspace efficiently.</span>
        </div>
        <button
          type="button"
          onClick={handleResetTips}
          className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-lg font-bold flex items-center gap-1 cursor-pointer transition-all shrink-0"
        >
          <RefreshCw className="w-3 h-3 text-indigo-600" />
          <span>Reset Tips</span>
        </button>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-indigo-950 text-white rounded-2xl p-5 shadow-lg border border-slate-800 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-gradient-to-tr from-amber-400 to-amber-600 text-slate-950 rounded-xl shadow-sm">
            <Lightbulb className="w-5 h-5 font-black" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-white tracking-tight flex items-center gap-1.5">
                <span>Pro Tips & Feature Suggestions</span>
                <Sparkles className="w-3.5 h-3.5 text-amber-400 fill-amber-400 animate-pulse" />
              </h3>
              <span className="px-2 py-0.5 bg-indigo-500/20 text-indigo-300 text-[10px] font-bold rounded-full border border-indigo-500/30">
                Tailored for {totalBills} Bills
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Smart recommendations based on your current ledger volume & transaction activity
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {dismissedIds.length > 0 && (
            <button
              type="button"
              onClick={handleResetTips}
              className="text-[11px] text-slate-400 hover:text-amber-300 flex items-center gap-1 cursor-pointer underline transition-colors"
              title="Restore dismissed tips"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset ({dismissedIds.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1.5 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-lg transition-all cursor-pointer text-xs font-bold"
          >
            {isCollapsed ? 'Show' : 'Hide'}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <>
          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {[
              { id: 'all', label: `✨ All (${allTips.filter((t) => !dismissedIds.includes(t.id)).length})` },
              { id: 'whatsapp', label: '💬 WhatsApp' },
              { id: 'vault', label: '🔐 Non-GST Vault' },
              { id: 'tax', label: '🛡️ Tax & GST' },
              { id: 'payments', label: '📱 UPI QR' },
              { id: 'inventory', label: '📦 Inventory' },
              { id: 'backup', label: '💾 Backups' },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeCategory === cat.id
                    ? 'bg-amber-400 text-slate-950 font-black shadow-xs'
                    : 'bg-slate-800/90 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeTips.slice(0, 6).map((tip) => (
              <div
                key={tip.id}
                className="group relative bg-slate-900/90 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 rounded-xl p-3.5 space-y-3 flex flex-col justify-between transition-all duration-200 shadow-xs"
              >
                {/* Dismiss Button */}
                <button
                  type="button"
                  onClick={(e) => handleDismiss(tip.id, e)}
                  className="absolute top-2.5 right-2.5 p-1 text-slate-500 hover:text-slate-300 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                  title="Dismiss this tip"
                >
                  <X className="w-3.5 h-3.5" />
                </button>

                <div className="space-y-2 pr-5">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${tip.badgeBg}`}>
                      {tip.badge}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{tip.volumeContext}</span>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 bg-slate-800/90 rounded-lg border border-slate-700/60 shrink-0 mt-0.5">
                      {tip.icon}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors leading-snug">
                        {tip.title}
                      </h4>
                      <p className="text-[11px] text-slate-300 leading-relaxed mt-1">{tip.description}</p>
                    </div>
                  </div>
                </div>

                {/* Footer Impact & Action */}
                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <div className="text-[10px] text-amber-300/90 font-medium flex items-center gap-1">
                    <Zap className="w-3 h-3 text-amber-400 shrink-0" />
                    <span>{tip.impactText}</span>
                  </div>

                  <button
                    type="button"
                    onClick={tip.onAction}
                    className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-all group-hover:bg-amber-500 group-hover:text-slate-950"
                  >
                    <span>{tip.actionLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
