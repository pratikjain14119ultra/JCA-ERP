import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  GripVertical,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  Check,
  LayoutGrid,
  SlidersHorizontal,
} from 'lucide-react';

export type WidgetId =
  | 'quick_actions'
  | 'monthly_revenue_profit_trend'
  | 'weekly_sales_expenses'
  | 'liquid_cash'
  | 'sales_trend_projection'
  | 'monthly_profit_trend'
  | 'net_profit_trend'
  | 'monthly_sales_analysis'
  | 'outstanding_bills'
  | 'debt_aging_report'
  | 'predictive_cash_flow'
  | 'recent_activity'
  | 'revenue_trends'
  | 'cash_flow'
  | 'profit_summary'
  | 'task_overview'
  | 'pro_tips'
  | 'petty_cash';

export interface WidgetMeta {
  id: WidgetId;
  label: string;
  description: string;
  badge?: string;
}

export const DEFAULT_WIDGET_ORDER: WidgetId[] = [
  'quick_actions',
  'monthly_revenue_profit_trend',
  'weekly_sales_expenses',
  'monthly_profit_trend',
  'liquid_cash',
  'sales_trend_projection',
  'net_profit_trend',
  'monthly_sales_analysis',
  'outstanding_bills',
  'debt_aging_report',
  'predictive_cash_flow',
  'recent_activity',
  'revenue_trends',
  'cash_flow',
  'profit_summary',
  'task_overview',
  'pro_tips',
  'petty_cash',
];

export const WIDGET_CATALOG: Record<WidgetId, WidgetMeta> = {
  quick_actions: {
    id: 'quick_actions',
    label: 'Quick Actions & Shortcuts',
    description: 'Direct buttons to create bills, search parties, and calculate costs',
    badge: '8 Shortcuts',
  },
  monthly_revenue_profit_trend: {
    id: 'monthly_revenue_profit_trend',
    label: '6-Month Revenue & Profit Trend Chart',
    description: 'Interactive Recharts dual-line chart visualizing financial performance & profit conversion over the last 6 months',
    badge: '6-Month Trend Line',
  },
  weekly_sales_expenses: {
    id: 'weekly_sales_expenses',
    label: 'Weekly Sales vs. Expenses Chart',
    description: 'Interactive Recharts bar chart comparing weekly sales revenue vs. production and operational expenses',
    badge: 'Weekly Financials',
  },
  monthly_profit_trend: {
    id: 'monthly_profit_trend',
    label: 'Monthly Profit Trend Line Chart',
    description: 'Recharts line chart displaying netProfit from bills grouped by month with benchmark metrics',
    badge: 'Monthly Profit Recharts',
  },
  liquid_cash: {
    id: 'liquid_cash',
    label: 'Liquid Cash & Working Capital',
    description: 'Consolidated summary of bank balance, pending receivables & payables with Bank Statement Importer link',
    badge: 'Liquid Assets',
  },
  sales_trend_projection: {
    id: 'sales_trend_projection',
    label: 'Sales Trend & Revenue Projection',
    description: 'Uses linear regression (OLS) on historical bill totals to predict next month revenue & momentum',
    badge: 'Regression AI',
  },
  net_profit_trend: {
    id: 'net_profit_trend',
    label: 'Net Profit Trend (30 Days)',
    description: 'Recharts line chart visualizing daily net profit, revenue vs cost, and margins over the last 30 days',
    badge: 'Profit Line Chart',
  },
  monthly_sales_analysis: {
    id: 'monthly_sales_analysis',
    label: 'Monthly Sales Analysis (Current Year)',
    description: '12-Month bar chart comparing total sales revenue vs net profits & margin %',
    badge: 'Sales & Profit',
  },
  outstanding_bills: {
    id: 'outstanding_bills',
    label: 'Outstanding Bills & Collection List',
    description: 'Active collection lists and party credit limits',
    badge: 'Collection Hub',
  },
  debt_aging_report: {
    id: 'debt_aging_report',
    label: 'Debt Aging & Receivables Risk Report',
    description: 'Categorizes overdue receivables into 0-30d, 31-60d, 61-90d, 90+d high-risk buckets',
    badge: 'Risk Analysis',
  },
  predictive_cash_flow: {
    id: 'predictive_cash_flow',
    label: 'Predictive Cash Flow Forecast',
    description: 'AI-driven forecast of expected inflows based on due dates & historical payment reliability',
    badge: 'AI Forecast',
  },
  recent_activity: {
    id: 'recent_activity',
    label: 'Recent Activity Log',
    description: 'Compact scrollable snapshot of your latest 5 edits and recordOfflineAction events',
    badge: 'Activity Stream',
  },
  revenue_trends: {
    id: 'revenue_trends',
    label: 'Revenue & Cost Trends',
    description: 'Financial Year sales vs cost bar charts & 6-month monthly trends',
    badge: 'Analytics',
  },
  cash_flow: {
    id: 'cash_flow',
    label: 'Cash Flow Snapshot',
    description: 'Net liquid position, pending receivables vs payables breakdown',
    badge: 'Liquidity',
  },
  profit_summary: {
    id: 'profit_summary',
    label: 'Financial Profit Targets',
    description: 'Financial Year profit analysis & percentage progress towards target',
    badge: 'Profit Tracker',
  },
  task_overview: {
    id: 'task_overview',
    label: 'Pending Tasks & Orders',
    description: 'Key metric cards for client orders, past due bills, and factory loads',
    badge: 'Operations',
  },
  pro_tips: {
    id: 'pro_tips',
    label: 'Smart Suggestions & Pro Tips',
    description: 'Automated insights, GST compliance alerts, and backup reminders',
    badge: 'AI Insights',
  },
  petty_cash: {
    id: 'petty_cash',
    label: 'Daily Petty Cash Tracker',
    description: 'Logs and balances for daily factory cash expenses',
    badge: 'Petty Cash',
  },
};

const STORAGE_KEY = 'jp_dashboard_widget_layout_v2';
const HIDDEN_KEY = 'jp_dashboard_hidden_widgets_v2';

interface DashboardWidgetLayoutManagerProps {
  renderWidget: (id: WidgetId) => React.ReactNode;
}

export const DashboardWidgetLayoutManager: React.FC<DashboardWidgetLayoutManagerProps> = ({
  renderWidget,
}) => {
  const [widgetOrder, setWidgetOrder] = useState<WidgetId[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as WidgetId[];
        // Filter out invalid IDs and add any missing default IDs
        const validOrder = parsed.filter((id) => DEFAULT_WIDGET_ORDER.includes(id));
        DEFAULT_WIDGET_ORDER.forEach((id) => {
          if (!validOrder.includes(id)) validOrder.push(id);
        });
        return validOrder;
      }
    } catch (e) {
      console.warn('Failed to parse widget order from localStorage', e);
    }
    return DEFAULT_WIDGET_ORDER;
  });

  const [hiddenWidgets, setHiddenWidgets] = useState<WidgetId[]>(() => {
    try {
      const saved = localStorage.getItem(HIDDEN_KEY);
      if (saved) {
        return JSON.parse(saved) as WidgetId[];
      }
    } catch (e) {
      console.warn('Failed to parse hidden widgets from localStorage', e);
    }
    return [];
  });

  const [isCustomizeMode, setIsCustomizeMode] = useState(false);
  const [draggedWidgetId, setDraggedWidgetId] = useState<WidgetId | null>(null);
  const [dragOverWidgetId, setDragOverWidgetId] = useState<WidgetId | null>(null);
  const [saveToastVisible, setSaveToastVisible] = useState(false);

  // Save to localStorage on changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(widgetOrder));
    } catch (e) {
      console.error('Failed to save widget order', e);
    }
  }, [widgetOrder]);

  useEffect(() => {
    try {
      localStorage.setItem(HIDDEN_KEY, JSON.stringify(hiddenWidgets));
    } catch (e) {
      console.error('Failed to save hidden widgets', e);
    }
  }, [hiddenWidgets]);

  const handleResetLayout = () => {
    setWidgetOrder(DEFAULT_WIDGET_ORDER);
    setHiddenWidgets([]);
    triggerSaveToast();
  };

  const triggerSaveToast = () => {
    setSaveToastVisible(true);
    setTimeout(() => setSaveToastVisible(false), 2000);
  };

  const toggleWidgetVisibility = (id: WidgetId) => {
    setHiddenWidgets((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      } else {
        return [...prev, id];
      }
    });
    triggerSaveToast();
  };

  const moveWidget = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= widgetOrder.length) return;
    const updated = [...widgetOrder];
    const [movedItem] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, movedItem);
    setWidgetOrder(updated);
    triggerSaveToast();
  };

  // HTML5 Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, id: WidgetId) => {
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedWidgetId(id);
  };

  const handleDragOver = (e: React.DragEvent, id: WidgetId) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverWidgetId !== id) {
      setDragOverWidgetId(id);
    }
  };

  const handleDragLeave = (e: React.DragEvent, id: WidgetId) => {
    e.preventDefault();
    if (dragOverWidgetId === id) {
      setDragOverWidgetId(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetId: WidgetId) => {
    e.preventDefault();
    const sourceId = (e.dataTransfer.getData('text/plain') || draggedWidgetId) as WidgetId;
    if (sourceId && sourceId !== targetId) {
      const fromIdx = widgetOrder.indexOf(sourceId);
      const toIdx = widgetOrder.indexOf(targetId);
      if (fromIdx !== -1 && toIdx !== -1) {
        moveWidget(fromIdx, toIdx);
      }
    }
    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
  };

  const handleDragEnd = () => {
    setDraggedWidgetId(null);
    setDragOverWidgetId(null);
  };

  const visibleWidgetIds = widgetOrder.filter((id) => !hiddenWidgets.includes(id));

  return (
    <div className="space-y-4 relative">
      {/* TOP CONTROL BAR: Customize Layout Switcher */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white rounded-2xl p-3.5 sm:p-4 shadow-md border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-400/30 shrink-0">
            <LayoutGrid className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                Dashboard Custom Layout
              </h3>
              <span className="px-2 py-0.5 text-[10px] font-extrabold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 rounded-full">
                Drag & Drop Ready
              </span>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              Reorder, drag widgets into preferred priority, or hide cards to personalize your workspace.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsCustomizeMode(!isCustomizeMode)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer border shadow-2xs ${
              isCustomizeMode
                ? 'bg-amber-400 hover:bg-amber-500 text-slate-950 border-amber-300 ring-2 ring-amber-400/40'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{isCustomizeMode ? 'Exit Customization' : 'Customize Layout'}</span>
          </button>

          {isCustomizeMode && (
            <button
              type="button"
              onClick={handleResetLayout}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Reset widget order to default layout"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          )}
        </div>
      </div>

      {/* CUSTOMIZE MODE DRAWER: Widget Catalog Visibility Toggles */}
      <AnimatePresence>
        {isCustomizeMode && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white rounded-2xl p-4 border border-amber-300/80 shadow-md space-y-3 bg-gradient-to-b from-amber-50/30 to-white">
              <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs">
                  <Sparkles className="w-4 h-4 text-amber-600 animate-pulse" />
                  <span>Interactive Layout Customizer — Drag handle on any card to move</span>
                </div>
                <span className="text-[11px] text-slate-500 font-medium">
                  {visibleWidgetIds.length} of {DEFAULT_WIDGET_ORDER.length} widgets visible
                </span>
              </div>

              {/* Toggle Chip Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DEFAULT_WIDGET_ORDER.map((id) => {
                  const meta = WIDGET_CATALOG[id];
                  const isVisible = !hiddenWidgets.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleWidgetVisibility(id)}
                      className={`p-2.5 rounded-xl text-left text-xs transition-all border flex items-center justify-between gap-2 cursor-pointer ${
                        isVisible
                          ? 'bg-slate-900 text-white border-slate-800 shadow-2xs'
                          : 'bg-slate-100 text-slate-400 border-slate-200 opacity-60 hover:opacity-100'
                      }`}
                    >
                      <div className="truncate min-w-0">
                        <div className="font-extrabold truncate text-[11px]">{meta.label}</div>
                        <div className="text-[9px] opacity-75 truncate">{meta.badge}</div>
                      </div>
                      <div className="shrink-0">
                        {isVisible ? (
                          <Eye className="w-3.5 h-3.5 text-indigo-400" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SAVE TOAST NOTIFICATION */}
      <AnimatePresence>
        {saveToastVisible && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-indigo-500/50 flex items-center gap-2 text-xs font-bold"
          >
            <div className="p-1 bg-emerald-500 text-slate-950 rounded-full">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
            <span>Dashboard layout arrangement saved</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DRAGGABLE WIDGET LIST */}
      <div className="space-y-5">
        {widgetOrder.map((id, index) => {
          if (hiddenWidgets.includes(id)) return null;

          const meta = WIDGET_CATALOG[id];
          const isDragging = draggedWidgetId === id;
          const isDragOver = dragOverWidgetId === id && draggedWidgetId !== id;

          return (
            <motion.div
              key={id}
              layout
              transition={{ type: 'spring', stiffness: 350, damping: 28 }}
              onDragOver={(e) => handleDragOver(e, id)}
              onDragLeave={(e) => handleDragLeave(e, id)}
              onDrop={(e) => handleDrop(e, id)}
              className={`relative rounded-2xl transition-all ${
                isDragging ? 'opacity-40 scale-[0.98] ring-2 ring-indigo-500 ring-offset-2' : ''
              } ${
                isDragOver
                  ? 'ring-4 ring-amber-400/80 ring-offset-2 bg-amber-50/20 scale-[1.01]'
                  : ''
              }`}
            >
              {/* DROP ZONE HIGHLIGHT OVERLAY */}
              {isDragOver && (
                <div className="absolute inset-0 z-30 bg-amber-400/10 border-2 border-dashed border-amber-500 rounded-2xl pointer-events-none flex items-center justify-center">
                  <div className="bg-amber-500 text-white font-black text-xs px-4 py-2 rounded-xl shadow-lg flex items-center gap-2">
                    <GripVertical className="w-4 h-4 animate-bounce" />
                    <span>Drop here to swap with "{meta.label}"</span>
                  </div>
                </div>
              )}

              {/* WIDGET CONTAINER & DRAG HEADER */}
              <div className="group relative">
                {/* DRAG HANDLE BAR (Always visible or enhanced in Customize Mode) */}
                <div
                  draggable
                  onDragStart={(e) => handleDragStart(e, id)}
                  onDragEnd={handleDragEnd}
                  className={`flex items-center justify-between px-4 py-2 rounded-t-2xl border-t border-x transition-all cursor-grab active:cursor-grabbing select-none ${
                    isCustomizeMode
                      ? 'bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 text-white border-amber-400 shadow-xs'
                      : 'bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1 rounded bg-white/20 shrink-0">
                      <GripVertical className="w-4 h-4" />
                    </div>
                    <span className="font-extrabold text-xs truncate">
                      {meta.label}
                    </span>
                    <span
                      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                        isCustomizeMode
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {meta.badge}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] opacity-75 font-mono mr-1 hidden sm:inline">
                      Drag to move
                    </span>

                    <button
                      type="button"
                      onClick={() => moveWidget(index, index - 1)}
                      disabled={index === 0}
                      className="p-1 rounded hover:bg-white/30 disabled:opacity-30 cursor-pointer"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => moveWidget(index, index + 1)}
                      disabled={index === widgetOrder.length - 1}
                      className="p-1 rounded hover:bg-white/30 disabled:opacity-30 cursor-pointer"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleWidgetVisibility(id)}
                      className="p-1 rounded hover:bg-white/30 cursor-pointer"
                      title="Hide Widget"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* ACTUAL WIDGET CONTENT */}
                <div className="bg-white rounded-b-2xl border-x border-b border-slate-200/80 p-0.5 shadow-2xs">
                  {renderWidget(id)}
                </div>
              </div>
            </motion.div>
          );
        })}

        {visibleWidgetIds.length === 0 && (
          <div className="p-8 text-center bg-white rounded-2xl border-2 border-dashed border-slate-300 space-y-3">
            <LayoutGrid className="w-8 h-8 text-slate-400 mx-auto" />
            <h4 className="font-bold text-slate-800 text-sm">All widgets are currently hidden</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click 'Customize Layout' above to unhide widgets or reset your dashboard layout.
            </p>
            <button
              type="button"
              onClick={handleResetLayout}
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow-xs hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              Reset Default Widgets
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
