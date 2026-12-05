import React, { useState } from 'react';
import {
  AlertTriangle,
  Package,
  PackageCheck,
  ArrowRight,
  Send,
  Copy,
  Check,
  Settings,
  X,
  Search,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import { InventoryItem } from '../types';

interface LowStockAlertWidgetProps {
  inventory: InventoryItem[];
  onNavigateTab: (tab: any) => void;
  onUpdateInventoryThreshold?: (itemId: string, newThreshold: number) => void;
}

export const LowStockAlertWidget: React.FC<LowStockAlertWidgetProps> = ({
  inventory,
  onNavigateTab,
  onUpdateInventoryThreshold,
}) => {
  const [filterSeverity, setFilterSeverity] = useState<'all' | 'critical' | 'moderate'>('all');
  const [copiedItemId, setCopiedItemId] = useState<string | null>(null);

  // Editor Modal States
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editedThresholds, setEditedThresholds] = useState<Record<string, number>>({});
  const [saveToast, setSaveToast] = useState<boolean>(false);

  // Open editor & sync state
  const handleOpenEditor = (focusItemId?: string) => {
    const initialMap: Record<string, number> = {};
    inventory.forEach((item) => {
      initialMap[item.id] = item.minAlertThreshold ?? 100;
    });
    setEditedThresholds(initialMap);
    if (focusItemId) {
      const itemToFocus = inventory.find((i) => i.id === focusItemId);
      if (itemToFocus) {
        setSearchQuery(itemToFocus.name);
      }
    } else {
      setSearchQuery('');
    }
    setIsEditorOpen(true);
  };

  // Stepper helper
  const handleStepThreshold = (itemId: string, delta: number) => {
    setEditedThresholds((prev) => {
      const current = prev[itemId] ?? 100;
      const updated = Math.max(0, current + delta);
      return { ...prev, [itemId]: updated };
    });
  };

  const handleSingleThresholdChange = (itemId: string, val: number) => {
    const safeVal = Math.max(0, isNaN(val) ? 0 : val);
    setEditedThresholds((prev) => ({ ...prev, [itemId]: safeVal }));
  };

  // Quick preset helper
  const handleBulkSetThreshold = (presetVal: number) => {
    setEditedThresholds((prev) => {
      const next = { ...prev };
      inventory.forEach((item) => {
        if (!searchQuery || item.name.toLowerCase().includes(searchQuery.toLowerCase()) || (item.category && item.category.toLowerCase().includes(searchQuery.toLowerCase()))) {
          next[item.id] = presetVal;
        }
      });
      return next;
    });
  };

  // Save changes
  const handleSaveAllThresholds = () => {
    if (onUpdateInventoryThreshold) {
      Object.entries(editedThresholds).forEach(([itemId, newThresh]) => {
        onUpdateInventoryThreshold(itemId, newThresh);
      });
    }
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2500);
    setIsEditorOpen(false);
  };

  // Compute low stock items where currentStockBuyUnit <= minAlertThreshold (defaulting threshold to 100 if undefined)
  const lowStockItems = inventory.filter((item) => {
    const threshold = item.minAlertThreshold ?? 100;
    return item.currentStockBuyUnit <= threshold;
  });

  // Calculate critical (<35% of threshold or negative) vs moderate
  const filteredLowStockItems = lowStockItems.filter((item) => {
    const threshold = item.minAlertThreshold ?? 100;
    const ratio = threshold > 0 ? item.currentStockBuyUnit / threshold : 0;
    if (filterSeverity === 'critical') return ratio <= 0.35 || item.currentStockBuyUnit <= 0;
    if (filterSeverity === 'moderate') return ratio > 0.35 && ratio <= 1;
    return true;
  });

  // Sort items: lowest stock percentage first
  const sortedItems = [...filteredLowStockItems].sort((a, b) => {
    const tA = a.minAlertThreshold ?? 100;
    const tB = b.minAlertThreshold ?? 100;
    const rA = tA > 0 ? a.currentStockBuyUnit / tA : 0;
    const rB = tB > 0 ? b.currentStockBuyUnit / tB : 0;
    return rA - rB;
  });

  const handleDraftWhatsAppPo = (item: InventoryItem) => {
    const threshold = item.minAlertThreshold ?? 100;
    const deficitKg = Math.max(0, threshold - item.currentStockBuyUnit);
    const suggestedOrderKg = Math.max(deficitKg + 100, 200);

    const companyTitle = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    const text = `*RAW MATERIAL REORDER REQUEST - ${companyTitle.toUpperCase()}* 📦
------------------------------------------------
Item Name: *${item.name}*
Category: ${item.category || 'Packaging Material'}

📊 *Current Stock Status:*
• Current Stock: *${item.currentStockBuyUnit} ${item.defaultBuyUnit || 'Kg'}*
• Minimum Safety Threshold: *${threshold} ${item.defaultBuyUnit || 'Kg'}*
• Deficit Below Threshold: 🔴 *${deficitKg} ${item.defaultBuyUnit || 'Kg'}*

📢 *Suggested Reorder Weight:* *${suggestedOrderKg} Kg*

Please provide current extrusion rate (₹/Kg) and estimated dispatch timeline.
--
*${companyTitle} Purchase & Inventory Dept.*`;

    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleCopyPoText = (item: InventoryItem) => {
    const threshold = item.minAlertThreshold ?? 100;
    const deficitKg = Math.max(0, threshold - item.currentStockBuyUnit);
    const suggestedOrderKg = Math.max(deficitKg + 100, 200);

    const text = `RAW MATERIAL REORDER: ${item.name} | Current: ${item.currentStockBuyUnit} Kg | Min Threshold: ${threshold} Kg | Suggested PO: ${suggestedOrderKg} Kg`;
    navigator.clipboard.writeText(text);
    setCopiedItemId(item.id);
    setTimeout(() => setCopiedItemId(null), 2000);
  };

  // Filtered list for threshold editor modal
  const filteredEditorItems = inventory.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      (item.category && item.category.toLowerCase().includes(q))
    );
  });

  return (
    <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm overflow-hidden flex flex-col transition-all relative">
      {/* Save Success Toast Banner */}
      {saveToast && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-emerald-600 text-white px-4 py-2 rounded-xl shadow-lg font-bold text-xs flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <Check className="w-4 h-4" />
          <span>Inventory minimum safety thresholds updated successfully!</span>
        </div>
      )}

      {/* Header Bar */}
      <div className="bg-gradient-to-r from-rose-950 via-slate-900 to-rose-950 p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-rose-500/20 text-rose-300 rounded-xl border border-rose-500/30 shrink-0">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="font-extrabold text-base text-white tracking-tight">
                Low Stock Inventory Alerts
              </h3>
              {lowStockItems.length > 0 ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white animate-pulse shadow-xs">
                  {lowStockItems.length} {lowStockItems.length === 1 ? 'Item' : 'Items'} Below Threshold
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Stock Healthy
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300 mt-0.5">
              Identifies poly bags & packaging materials running below safety threshold levels
            </p>
          </div>
        </div>

        {/* Actions & Filters */}
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {lowStockItems.length > 0 && (
            <div className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setFilterSeverity('all')}
                className={`px-2.5 py-1 font-bold rounded-lg transition-all cursor-pointer ${
                  filterSeverity === 'all'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                All ({lowStockItems.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterSeverity('critical')}
                className={`px-2.5 py-1 font-bold rounded-lg transition-all cursor-pointer ${
                  filterSeverity === 'critical'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Critical
              </button>
            </div>
          )}

          {/* Settings Gear Icon Button */}
          <button
            type="button"
            onClick={() => handleOpenEditor()}
            className="px-3 py-1.5 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 border border-slate-700/90 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            title="Configure Minimum Stock Alert Limits for Items"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-xs font-extrabold">Adjust Limits</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('inventory')}
            className="px-3 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white rounded-xl transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
          >
            <span>Manage Inventory</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="p-5">
        {sortedItems.length === 0 ? (
          <div className="py-8 px-4 text-center bg-emerald-50/50 rounded-xl border border-emerald-100 flex flex-col items-center justify-center space-y-2">
            <div className="p-3 bg-emerald-100 text-emerald-700 rounded-full">
              <PackageCheck className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-slate-800 text-sm">All Inventory Items Stocked</h4>
            <p className="text-xs text-slate-500 max-w-md">
              {inventory.length > 0
                ? `All ${inventory.length} tracked items in your inventory are currently above their assigned minimum safety thresholds.`
                : 'No low stock inventory items detected. Add stock items in the Inventory Manager to start tracking threshold alerts.'}
            </p>
            <div className="flex items-center gap-2 mt-2">
              <button
                type="button"
                onClick={() => handleOpenEditor()}
                className="px-3 py-2 text-xs font-extrabold bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-xl transition-colors shadow-2xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400" />
                <span>Adjust Threshold Limits</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('inventory')}
                className="px-4 py-2 text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors shadow-2xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <Package className="w-4 h-4" />
                <span>Go to Inventory Manager</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {sortedItems.map((item) => {
                const threshold = item.minAlertThreshold ?? 100;
                const current = item.currentStockBuyUnit;
                const deficit = Math.max(0, threshold - current);
                const percent = Math.min(100, Math.max(0, (current / threshold) * 100));
                const isCritical = percent <= 35 || current <= 0;

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border transition-all flex flex-col justify-between space-y-3 ${
                      isCritical
                        ? 'bg-gradient-to-br from-rose-50/80 via-white to-rose-50/40 border-rose-300 shadow-xs hover:border-rose-400'
                        : 'bg-gradient-to-br from-amber-50/60 via-white to-slate-50 border-amber-200/90 shadow-2xs hover:border-amber-300'
                    }`}
                  >
                    <div>
                      {/* Top Row: Name & Status Badge */}
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                            {item.category || 'General Stock'}
                          </span>
                          <h4 className="font-extrabold text-slate-900 text-sm line-clamp-1" title={item.name}>
                            {item.name}
                          </h4>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                            isCritical
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-500 text-white'
                          }`}
                        >
                          {isCritical ? 'CRITICAL LOW' : 'BELOW MIN'}
                        </span>
                      </div>

                      {/* Stock Numbers & Deficit */}
                      <div className="grid grid-cols-3 gap-2 py-2 px-2.5 bg-white/90 rounded-lg border border-slate-200/80 text-center my-2 relative group">
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Current</span>
                          <span className={`font-black text-xs ${isCritical ? 'text-rose-700' : 'text-amber-700'}`}>
                            {current} {item.defaultBuyUnit || 'Kg'}
                          </span>
                        </div>
                        <div className="border-x border-slate-100 relative">
                          <div className="flex items-center justify-center gap-1">
                            <span className="text-[9px] font-bold text-slate-400 uppercase block">Min Limit</span>
                            <button
                              type="button"
                              onClick={() => handleOpenEditor(item.id)}
                              className="p-0.5 text-slate-400 hover:text-amber-600 transition-colors cursor-pointer"
                              title="Edit minimum threshold limit for this item"
                            >
                              <Settings className="w-3 h-3" />
                            </button>
                          </div>
                          <span className="font-bold text-slate-700 text-xs">
                            {threshold} {item.defaultBuyUnit || 'Kg'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[9px] font-bold text-slate-400 uppercase block">Deficit</span>
                          <span className="font-black text-xs text-rose-600">
                            -{deficit} {item.defaultBuyUnit || 'Kg'}
                          </span>
                        </div>
                      </div>

                      {/* Stock Fill Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span className="text-slate-500">Threshold Safety Level</span>
                          <span className={isCritical ? 'text-rose-700 font-extrabold' : 'text-amber-700 font-extrabold'}>
                            {percent.toFixed(0)}%
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200/60">
                          <div
                            className={`h-full transition-all duration-500 rounded-full ${
                              isCritical ? 'bg-rose-600' : 'bg-amber-500'
                            }`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyPoText(item)}
                        className="p-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                        title="Copy Stock Alert Info"
                      >
                        {copiedItemId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        <span className="text-[11px]">{copiedItemId === item.id ? 'Copied' : 'Copy'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDraftWhatsAppPo(item)}
                        className="px-2.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
                        title="Draft WhatsApp Purchase Order for Factory"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Draft WhatsApp PO</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* COMPACT THRESHOLD EDITOR MODAL */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs font-sans animate-in fade-in duration-150">
          <div className="bg-[#FAF8F5] rounded-2xl max-w-3xl w-full shadow-2xl border border-[#DFD8CC] overflow-hidden flex flex-col max-h-[88vh]">
            {/* Modal Header */}
            <div className="bg-[#FAF7F2] text-stone-900 border-b border-[#DFD8CC] px-6 py-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl border border-amber-300">
                  <Settings className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base text-stone-900 tracking-tight">
                    Adjust Minimum Stock Thresholds
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Set safety limit weights (in Kg/Pcs). When stock drops below these thresholds, alerts appear on dashboard.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-200 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search & Bulk Toolbar */}
            <div className="p-4 bg-[#FAF7F2] border-b border-[#DFD8CC] space-y-3 shrink-0">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                {/* Search Input */}
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search item name or category..."
                    className="w-full text-xs pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 font-medium"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Bulk Quick Presets */}
                <div className="flex items-center gap-1.5 w-full sm:w-auto justify-end flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500 mr-1">Quick Set All:</span>
                  <button
                    type="button"
                    onClick={() => handleBulkSetThreshold(50)}
                    className="px-2 py-1 text-[11px] font-extrabold bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    50 Kg
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSetThreshold(100)}
                    className="px-2 py-1 text-[11px] font-extrabold bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    100 Kg
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkSetThreshold(200)}
                    className="px-2 py-1 text-[11px] font-extrabold bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer"
                  >
                    200 Kg
                  </button>
                </div>
              </div>
            </div>

            {/* Threshold Items List */}
            <div className="p-4 overflow-y-auto flex-1 space-y-2.5 max-h-[50vh]">
              {filteredEditorItems.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs font-semibold">
                  No matching inventory items found for "{searchQuery}".
                </div>
              ) : (
                filteredEditorItems.map((item) => {
                  const currentThresh = editedThresholds[item.id] ?? item.minAlertThreshold ?? 100;
                  const currentStock = item.currentStockBuyUnit;
                  const isLow = currentStock <= currentThresh;

                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isLow
                          ? 'bg-rose-50/60 border-rose-200'
                          : 'bg-white border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md">
                            {item.category || 'Packaging'}
                          </span>
                          {isLow ? (
                            <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                              🔴 Low Stock Alert Triggered
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                              🟢 Safe Level
                            </span>
                          )}
                        </div>
                        <h4 className="font-extrabold text-slate-900 text-xs sm:text-sm mt-1 truncate">
                          {item.name}
                        </h4>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Current Stock: <span className="font-extrabold text-slate-800">{currentStock} {item.defaultBuyUnit || 'Kg'}</span>
                        </div>
                      </div>

                      {/* Threshold Stepper & Input */}
                      <div className="flex items-center gap-1.5 shrink-0 bg-slate-50/80 p-1.5 rounded-xl border border-slate-200">
                        <button
                          type="button"
                          onClick={() => handleStepThreshold(item.id, -25)}
                          className="px-2 py-1 text-xs font-extrabold bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                          title="Decrease threshold by 25"
                        >
                          -25
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepThreshold(item.id, -10)}
                          className="px-2 py-1 text-xs font-extrabold bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                          title="Decrease threshold by 10"
                        >
                          -10
                        </button>

                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            value={currentThresh}
                            onChange={(e) => handleSingleThresholdChange(item.id, Number(e.target.value))}
                            className="w-18 text-center font-black text-xs py-1 px-1.5 bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/40 text-slate-900 shadow-2xs"
                          />
                          <span className="text-[10px] font-bold text-slate-500">
                            {item.defaultBuyUnit || 'Kg'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleStepThreshold(item.id, 10)}
                          className="px-2 py-1 text-xs font-extrabold bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                          title="Increase threshold by 10"
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStepThreshold(item.id, 25)}
                          className="px-2 py-1 text-xs font-extrabold bg-white hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                          title="Increase threshold by 25"
                        >
                          +25
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-[#FAF7F2] p-4 border-t border-[#DFD8CC] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="px-4 py-2 text-xs font-bold text-stone-600 hover:text-stone-800 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAllThresholds}
                className="px-5 py-2 text-xs font-extrabold bg-amber-700 hover:bg-amber-800 text-white rounded-xl transition-all shadow-md hover:shadow-lg cursor-pointer flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>Save & Apply Thresholds</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
