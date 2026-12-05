import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Package,
  ArrowRight,
  X,
  ShieldAlert,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { InventoryItem } from '../types';

interface LowStockLoginToastProps {
  inventory: InventoryItem[];
  onNavigateTab: (tab: string) => void;
}

export const LowStockLoginToast: React.FC<LowStockLoginToastProps> = ({
  inventory,
  onNavigateTab,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);

  // Compute items falling below minimum alert threshold
  const lowStockItems = useMemo(() => {
    return inventory.filter((item) => {
      const threshold = item.minAlertThreshold;
      if (threshold === undefined || threshold === null || isNaN(threshold)) {
        return false;
      }
      return item.currentStockBuyUnit < threshold;
    });
  }, [inventory]);

  useEffect(() => {
    // Check if one-time toast has already been triggered in this session
    const hasBeenNotified = sessionStorage.getItem('jainam_low_stock_login_toast_shown');

    if (!hasBeenNotified && lowStockItems.length > 0) {
      // Small delay on initial mount / login for smooth entrance animation
      const timer = setTimeout(() => {
        setIsOpen(true);
        sessionStorage.setItem('jainam_low_stock_login_toast_shown', 'true');
      }, 1200);

      return () => clearTimeout(timer);
    }
  }, [lowStockItems.length]);

  const handleDismiss = () => {
    setIsOpen(false);
  };

  const handleOpenInventory = () => {
    setIsOpen(false);
    onNavigateTab('inventory');
  };

  if (!isOpen || lowStockItems.length === 0) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="fixed top-20 right-4 z-50 max-w-md w-[92vw] sm:w-[420px] bg-slate-900/95 backdrop-blur-md text-white rounded-2xl shadow-2xl border border-rose-500/40 p-4 no-print overflow-hidden"
        >
          {/* Top colored accent line */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-rose-500 via-amber-500 to-rose-600"></div>

          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30 shrink-0 mt-0.5 animate-pulse">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-black text-sm text-white tracking-wide">
                    Low Stock Alert
                  </h4>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-rose-900/80 text-rose-200 border border-rose-700">
                    {lowStockItems.length} {lowStockItems.length === 1 ? 'Item' : 'Items'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 font-medium leading-relaxed">
                  {lowStockItems.length === 1
                    ? `1 inventory item has fallen below its minimum alert threshold.`
                    : `${lowStockItems.length} inventory items have fallen below their minimum alert thresholds.`}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismiss}
              className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              title="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Collapsible Item Previews */}
          <div className="mt-3 bg-slate-950/60 rounded-xl p-2.5 border border-slate-800/80 space-y-2">
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {(isExpanded ? lowStockItems : lowStockItems.slice(0, 2)).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between text-xs py-1 px-1.5 rounded-lg bg-slate-900/70 border border-slate-800"
                >
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <Package className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="font-semibold text-slate-200 truncate">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-rose-300 font-bold font-mono">
                      {item.currentStockBuyUnit} {item.defaultBuyUnit}
                    </span>
                    <span className="text-[10px] text-slate-500 ml-1">
                      (min: {item.minAlertThreshold} {item.defaultBuyUnit})
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {lowStockItems.length > 2 && (
              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="w-full text-center text-[11px] font-bold text-amber-400 hover:text-amber-300 py-0.5 cursor-pointer"
              >
                {isExpanded
                  ? 'Show Less'
                  : `+${lowStockItems.length - 2} more low-stock items...`}
              </button>
            )}
          </div>

          {/* Action Buttons */}
          <div className="mt-3.5 flex items-center justify-between gap-2 pt-1 border-t border-slate-800">
            <button
              type="button"
              onClick={handleDismiss}
              className="px-3 py-1.5 text-xs font-bold text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Dismiss
            </button>

            <button
              type="button"
              onClick={handleOpenInventory}
              className="px-3.5 py-1.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer group"
            >
              <span>Manage Inventory</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
