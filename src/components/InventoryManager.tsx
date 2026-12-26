import React, { useState, useMemo } from 'react';
import {
  Package,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  AlertTriangle,
  Scale,
  Hash,
  Edit3,
  ShoppingBag,
  Send,
  Copy,
  Check,
  FileText,
  X,
  BookOpen,
  Search,
  Trash2,
  Tag,
  Layers,
  CheckCircle2,
  TrendingUp,
  Clock,
  ShoppingCart,
  ShieldAlert,
  Sparkles,
  Sliders,
  ArrowRight,
  ChevronRight,
  BarChart2,
  Info,
  Calendar,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  LineChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';
import { InventoryItem, InventoryMovement, CatalogProduct, UnitType, Bill } from '../types';
import { formatCurrency, formatNumber } from '../utils/formatters';

export interface ConvertStockPayload {
  sourceItemId: string;
  sourceQtyOut: number;
  sourceCostPerUnit: number;
  totalValueOut: number;
  overheadCost: number;
  targetItemId: string;
  createTargetItem?: InventoryItem;
  targetQtyIn: number;
  actualYield: number;
  landedCostPerUnit: number;
  date: string;
  linkedBillNumber?: string;
  notes?: string;
}

interface InventoryManagerProps {
  inventory: InventoryItem[];
  movements: InventoryMovement[];
  onAddOrUpdateItem: (item: InventoryItem) => void;
  onRecordMovement: (movement: Omit<InventoryMovement, 'id'>) => void;
  onConvertStock?: (payload: ConvertStockPayload) => void;
  catalogProducts?: CatalogProduct[];
  onAddOrUpdateCatalogProduct?: (product: CatalogProduct) => void;
  onDeleteCatalogProduct?: (id: string) => void;
  bills?: Bill[];
}

interface InventoryForecastingSectionProps {
  catalogProducts: CatalogProduct[];
  inventory: InventoryItem[];
  bills: Bill[];
  movements: InventoryMovement[];
  onDraftPoWithItems: (items: { name: string; qtyKg: number; rateKg: number }[]) => void;
  onRecordStockAdjustment: (itemId: string, qtyKg: number, reason: string) => void;
}

export const InventoryForecastingSection: React.FC<InventoryForecastingSectionProps> = ({
  catalogProducts,
  inventory,
  bills,
  movements,
  onDraftPoWithItems,
  onRecordStockAdjustment,
}) => {
  const [analysisDays, setAnalysisDays] = useState<number>(60);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(7);
  const [safetyStockDays, setSafetyStockDays] = useState<number>(7);
  const [targetSupplyDays, setTargetSupplyDays] = useState<number>(30);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'critical' | 'warning' | 'healthy' | 'idle'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // 6-Month Consumption Trend Line Chart State
  const [selectedTrendItemIds, setSelectedTrendItemIds] = useState<string[]>([]);
  const [trendUnit, setTrendUnit] = useState<'kg' | 'pcs'>('kg');
  const [showReorderThreshold, setShowReorderThreshold] = useState<boolean>(true);

  const forecastList = useMemo(() => {
    const now = new Date();
    const cutoffDate = new Date(now.getTime() - analysisDays * 86400000);

    const recentBills = bills.filter((b) => {
      if (!b.date) return false;
      const bd = new Date(b.date);
      return !isNaN(bd.getTime()) && bd >= cutoffDate;
    });

    const recentMovements = movements.filter((m) => {
      if (!m.date) return false;
      const md = new Date(m.date);
      return !isNaN(md.getTime()) && md >= cutoffDate;
    });

    const itemMap = new Map<
      string,
      {
        id: string;
        name: string;
        category: string;
        bagSize?: string;
        micronGauge?: string;
        materialType?: string;
        buyUnit: string;
        sellUnit: string;
        conversionFactor: number;
        baseBuyRate: number;
        linkedInventoryItem?: InventoryItem;
        soldQtyKg: number;
        soldQtyPcs: number;
      }
    >();

    catalogProducts.forEach((p) => {
      const linkedInv = inventory.find(
        (i) =>
          i.id === p.id ||
          i.name.toLowerCase().trim() === p.productName.toLowerCase().trim() ||
          (p.bagSize && i.name.toLowerCase().includes(p.bagSize.toLowerCase()))
      );

      itemMap.set(p.id, {
        id: p.id,
        name: p.productName,
        category: p.category || 'Poly Bags',
        bagSize: p.bagSize,
        micronGauge: p.micronGauge,
        materialType: p.materialType,
        buyUnit: p.defaultBuyUnit || 'kg',
        sellUnit: p.defaultSellUnit || 'pcs',
        conversionFactor: p.defaultConversionFactor || 25,
        baseBuyRate: p.baseBuyRate || 135,
        linkedInventoryItem: linkedInv,
        soldQtyKg: 0,
        soldQtyPcs: 0,
      });
    });

    inventory.forEach((inv) => {
      const alreadyIncluded = Array.from(itemMap.values()).some((ci) => ci.linkedInventoryItem?.id === inv.id);
      if (!alreadyIncluded) {
        itemMap.set(inv.id, {
          id: inv.id,
          name: inv.name,
          category: inv.category || 'Stock Inventory',
          bagSize: '',
          micronGauge: '',
          materialType: '',
          buyUnit: inv.defaultBuyUnit || 'kg',
          sellUnit: inv.defaultSellUnit || 'pcs',
          conversionFactor: inv.defaultConversionFactor || 25,
          baseBuyRate: inv.costPricePerBuyUnit || 135,
          linkedInventoryItem: inv,
          soldQtyKg: 0,
          soldQtyPcs: 0,
        });
      }
    });

    recentBills.forEach((bill) => {
      bill.items?.forEach((li) => {
        const lineDesc = (li.description || '').toLowerCase();
        const lineBag = (li.bagSize || '').toLowerCase();
        const lineMat = (li.materialType || '').toLowerCase();

        for (const [, item] of itemMap.entries()) {
          const catName = item.name.toLowerCase();
          const catBag = (item.bagSize || '').toLowerCase();
          const catMat = (item.materialType || '').toLowerCase();

          let isMatch = false;
          if (li.inventoryItemId && item.linkedInventoryItem?.id === li.inventoryItemId) {
            isMatch = true;
          } else if (catName && lineDesc.includes(catName)) {
            isMatch = true;
          } else if (catBag && lineBag && lineBag === catBag && (!catMat || lineMat.includes(catMat))) {
            isMatch = true;
          } else if (catBag && lineDesc.includes(catBag)) {
            isMatch = true;
          }

          if (isMatch) {
            item.soldQtyKg += li.buyQty || 0;
            item.soldQtyPcs += li.sellQty || (li.buyQty || 0) * item.conversionFactor;
            break;
          }
        }
      });
    });

    recentMovements.forEach((mov) => {
      if (mov.type === 'sale') {
        for (const [, item] of itemMap.entries()) {
          if (item.linkedInventoryItem?.id === mov.itemId || item.id === mov.itemId) {
            item.soldQtyKg += mov.qtyBuyUnit || 0;
            item.soldQtyPcs += mov.qtySellUnit || 0;
            break;
          }
        }
      }
    });

    const results = Array.from(itemMap.values()).map((item) => {
      const days = Math.max(1, analysisDays);
      const dailyConsumptionKg = item.soldQtyKg / days;
      const dailyConsumptionPcs = item.soldQtyPcs / days;
      const weeklyConsumptionKg = dailyConsumptionKg * 7;
      const weeklyConsumptionPcs = dailyConsumptionPcs * 7;
      const monthlyDemandKg = dailyConsumptionKg * 30;

      const currentStockKg = item.linkedInventoryItem?.currentStockBuyUnit ?? 0;
      const currentStockPcs = item.linkedInventoryItem?.currentStockSellUnit ?? 0;

      let daysOfSupply = 999;
      if (dailyConsumptionKg > 0) {
        daysOfSupply = currentStockKg / dailyConsumptionKg;
      } else if (currentStockKg <= 0) {
        daysOfSupply = 0;
      }

      const reorderPointKg = dailyConsumptionKg * (leadTimeDays + safetyStockDays);
      const minAlert = item.linkedInventoryItem?.minAlertThreshold || 50;
      const effectiveRopKg = Math.max(reorderPointKg, minAlert);

      // Predictive days until reorder point is reached
      let daysUntilReorder = 999;
      if (dailyConsumptionKg > 0) {
        daysUntilReorder = Math.max(0, Math.floor((currentStockKg - effectiveRopKg) / dailyConsumptionKg));
      } else if (currentStockKg <= effectiveRopKg) {
        daysUntilReorder = 0;
      }

      const reorderDateObj = new Date(Date.now() + Math.min(daysUntilReorder, 365) * 86400000);
      const suggestedReorderDateFormatted =
        daysUntilReorder === 0
          ? 'Immediate (Today)'
          : daysUntilReorder >= 180
          ? 'Adequate (>6 Mos)'
          : reorderDateObj.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

      let recommendedReorderKg = 0;
      if (currentStockKg <= effectiveRopKg || daysOfSupply < leadTimeDays + safetyStockDays) {
        const rawNeeded = dailyConsumptionKg * targetSupplyDays - currentStockKg;
        const rounded = Math.ceil(Math.max(25, rawNeeded) / 25) * 25;
        recommendedReorderKg = rounded;
      }

      const estReorderCost = recommendedReorderKg * item.baseBuyRate;

      let status: 'critical' | 'warning' | 'healthy' | 'idle' = 'healthy';
      if (currentStockKg <= 0 && (dailyConsumptionKg > 0 || currentStockKg < 0)) {
        status = 'critical';
      } else if (daysOfSupply <= leadTimeDays && dailyConsumptionKg > 0) {
        status = 'critical';
      } else if (currentStockKg <= effectiveRopKg && dailyConsumptionKg > 0) {
        status = 'warning';
      } else if (dailyConsumptionKg === 0) {
        status = 'idle';
      } else {
        status = 'healthy';
      }

      return {
        ...item,
        dailyConsumptionKg,
        dailyConsumptionPcs,
        weeklyConsumptionKg,
        weeklyConsumptionPcs,
        monthlyDemandKg,
        currentStockKg,
        currentStockPcs,
        daysOfSupply,
        daysUntilReorder,
        suggestedReorderDate: suggestedReorderDateFormatted,
        reorderPointKg: effectiveRopKg,
        recommendedReorderKg,
        estReorderCost,
        status,
      };
    });

    const priorityMap = { critical: 1, warning: 2, healthy: 3, idle: 4 };
    results.sort((a, b) => priorityMap[a.status] - priorityMap[b.status] || a.daysOfSupply - b.daysOfSupply);

    return results;
  }, [catalogProducts, inventory, bills, movements, analysisDays, leadTimeDays, safetyStockDays, targetSupplyDays]);

  const stats = useMemo(() => {
    const totalItems = forecastList.length;
    const criticalCount = forecastList.filter((f) => f.status === 'critical').length;
    const warningCount = forecastList.filter((f) => f.status === 'warning').length;
    const healthyCount = forecastList.filter((f) => f.status === 'healthy').length;
    const idleCount = forecastList.filter((f) => f.status === 'idle').length;

    const totalProjectedMonthlyDemandKg = forecastList.reduce((sum, f) => sum + f.monthlyDemandKg, 0);
    const totalRecommendedReorderKg = forecastList.reduce((sum, f) => sum + f.recommendedReorderKg, 0);
    const totalEstCapitalRequired = forecastList.reduce((sum, f) => sum + f.estReorderCost, 0);

    const activeConsumingItems = forecastList.filter((f) => f.dailyConsumptionKg > 0);
    const avgDaysOfSupply =
      activeConsumingItems.length > 0
        ? activeConsumingItems.reduce((sum, f) => sum + Math.min(f.daysOfSupply, 120), 0) / activeConsumingItems.length
        : 0;

    return {
      totalItems,
      criticalCount,
      warningCount,
      healthyCount,
      idleCount,
      totalProjectedMonthlyDemandKg,
      totalRecommendedReorderKg,
      totalEstCapitalRequired,
      avgDaysOfSupply,
    };
  }, [forecastList]);

  const chartData = useMemo(() => {
    return forecastList
      .filter((f) => f.dailyConsumptionKg > 0 || f.currentStockKg > 0)
      .slice(0, 10)
      .map((f) => ({
        name: f.name.length > 18 ? f.name.slice(0, 18) + '...' : f.name,
        fullName: f.name,
        currentStockKg: Math.round(f.currentStockKg),
        reorderPointKg: Math.round(f.reorderPointKg),
        monthlyDemandKg: Math.round(f.monthlyDemandKg),
        daysSupply: Math.min(Math.round(f.daysOfSupply), 90),
        status: f.status,
      }));
  }, [forecastList]);

  const categories = useMemo(() => {
    const cats = new Set(forecastList.map((f) => f.category));
    return ['All', ...Array.from(cats)];
  }, [forecastList]);

  // Auto-select top 3 consuming items on initial load
  React.useEffect(() => {
    if (selectedTrendItemIds.length === 0 && forecastList.length > 0) {
      const top3 = [...forecastList]
        .sort((a, b) => b.dailyConsumptionKg - a.dailyConsumptionKg)
        .slice(0, 3)
        .map((f) => f.id);
      if (top3.length > 0) {
        setSelectedTrendItemIds(top3);
      }
    }
  }, [forecastList]);

  // Color Palette for items
  const TREND_COLORS = [
    '#6366f1', // Indigo
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ec4899', // Pink
    '#06b6d4', // Cyan
    '#8b5cf6', // Purple
  ];

  // Calculate 6-month consumption history and next month forecast for selected items
  const sixMonthTrendData = useMemo(() => {
    const months: { year: number; month: number; label: string; startDate: Date; endDate: Date }[] = [];
    const now = new Date();

    // Last 6 calendar months (5 months ago up to current month)
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      const startDate = new Date(year, month, 1, 0, 0, 0, 0);
      const endDate = new Date(year, month + 1, 0, 23, 59, 59, 999);
      months.push({ year, month, label, startDate, endDate });
    }

    const selectedItems = forecastList.filter((f) => selectedTrendItemIds.includes(f.id));

    // Build historical monthly consumption points
    const chartData = months.map((m) => {
      const point: Record<string, any> = {
        monthLabel: m.label,
        isForecast: false,
      };

      const monthBills = bills.filter((b) => {
        if (!b.date) return false;
        const bd = new Date(b.date);
        return !isNaN(bd.getTime()) && bd >= m.startDate && bd <= m.endDate;
      });

      const monthMovements = movements.filter((mov) => {
        if (!mov.date) return false;
        const md = new Date(mov.date);
        return !isNaN(md.getTime()) && md >= m.startDate && md <= m.endDate;
      });

      selectedItems.forEach((item) => {
        let consumedKg = 0;
        let consumedPcs = 0;

        monthBills.forEach((bill) => {
          bill.items?.forEach((li) => {
            const lineDesc = (li.description || '').toLowerCase();
            const lineBag = (li.bagSize || '').toLowerCase();
            const catName = item.name.toLowerCase();
            const catBag = (item.bagSize || '').toLowerCase();

            let isMatch = false;
            if (li.inventoryItemId && item.linkedInventoryItem?.id === li.inventoryItemId) {
              isMatch = true;
            } else if (catName && lineDesc.includes(catName)) {
              isMatch = true;
            } else if (catBag && lineBag && lineBag === catBag) {
              isMatch = true;
            }

            if (isMatch) {
              consumedKg += li.buyQty || 0;
              consumedPcs += li.sellQty || (li.buyQty || 0) * item.conversionFactor;
            }
          });
        });

        monthMovements.forEach((mov) => {
          if (
            mov.type === 'sale' &&
            (mov.itemId === item.id || mov.itemId === item.linkedInventoryItem?.id)
          ) {
            consumedKg += mov.qtyBuyUnit || 0;
            consumedPcs += mov.qtySellUnit || 0;
          }
        });

        const val = trendUnit === 'kg' ? Math.round(consumedKg) : Math.round(consumedPcs);
        point[item.id] = val;
      });

      return point;
    });

    // Month 7 Prediction Point (Next Month Forecast)
    const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextMonthLabel = `${nextMonthDate.toLocaleDateString('en-US', { month: 'short' })} Forecast`;

    const forecastPoint: Record<string, any> = {
      monthLabel: nextMonthLabel,
      isForecast: true,
    };

    selectedItems.forEach((item) => {
      const recentVals = chartData.slice(-3).map((d) => (d[item.id] as number) || 0);
      const avgRecent = recentVals.length > 0 ? recentVals.reduce((a, b) => a + b, 0) / recentVals.length : 0;
      const fallbackDemand = trendUnit === 'kg' ? item.monthlyDemandKg : item.monthlyDemandKg * item.conversionFactor;
      const projectedVal = Math.round(avgRecent > 0 ? avgRecent : fallbackDemand);
      forecastPoint[item.id] = projectedVal;
    });

    return [...chartData, forecastPoint];
  }, [selectedTrendItemIds, trendUnit, forecastList, bills, movements]);

  const selectedTrendItems = useMemo(() => {
    return forecastList.filter((f) => selectedTrendItemIds.includes(f.id));
  }, [forecastList, selectedTrendItemIds]);

  const CustomTrendTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const isForecast = payload[0]?.payload?.isForecast;
      return (
        <div className="bg-slate-900 text-white p-3 rounded-xl border border-slate-700 shadow-2xl text-xs space-y-2 min-w-[220px]">
          <div className="flex items-center justify-between border-b border-slate-800 pb-1 font-extrabold text-xs">
            <span className="text-indigo-300">{label}</span>
            {isForecast && (
              <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded border border-emerald-500/40 font-black">
                🔮 AI Forecast
              </span>
            )}
          </div>
          <div className="space-y-1">
            {payload.map((entry: any, index: number) => {
              const itemObj = forecastList.find((f) => f.id === entry.dataKey);
              return (
                <div key={index} className="flex items-center justify-between gap-3 text-slate-200">
                  <div className="flex items-center gap-1.5 truncate max-w-[150px]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: entry.stroke || entry.color }}
                    />
                    <span className="truncate font-medium">{itemObj ? itemObj.name : entry.name}</span>
                  </div>
                  <strong className="font-mono text-white shrink-0">
                    {entry.value} {trendUnit === 'kg' ? 'Kg' : 'Pcs'}
                  </strong>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
    return null;
  };

  const filteredList = useMemo(() => {
    return forecastList.filter((item) => {
      const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesSearch =
        !searchQuery ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.bagSize && item.bagSize.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [forecastList, selectedCategory, statusFilter, searchQuery]);

  const handleGenerateBulkPo = () => {
    const urgentItems = forecastList.filter((f) => f.status === 'critical' || f.status === 'warning');
    const poItems = urgentItems.map((f) => ({
      name: f.name,
      qtyKg: f.recommendedReorderKg > 0 ? f.recommendedReorderKg : 250,
      rateKg: f.baseBuyRate || 135,
    }));

    if (poItems.length === 0) {
      alert('All inventory items are currently at healthy stock levels! No urgent re-order needed.');
      return;
    }

    onDraftPoWithItems(poItems);
  };

  const CustomChartTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const d = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3 rounded-xl border border-slate-700 shadow-2xl text-xs space-y-1.5 min-w-[200px]">
          <div className="font-extrabold text-sm text-indigo-300 border-b border-slate-800 pb-1">
            {d.fullName}
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span>On-Hand Stock:</span>
            <strong className="text-white font-mono">{d.currentStockKg} Kg</strong>
          </div>
          <div className="flex items-center justify-between text-amber-300">
            <span>Reorder Point (ROP):</span>
            <strong className="font-mono">{d.reorderPointKg} Kg</strong>
          </div>
          <div className="flex items-center justify-between text-emerald-300">
            <span>Monthly Demand:</span>
            <strong className="font-mono">{d.monthlyDemandKg} Kg/mo</strong>
          </div>
          <div className="flex items-center justify-between text-slate-400 border-t border-slate-800 pt-1">
            <span>Days of Supply:</span>
            <strong className="text-white">{d.daysSupply >= 90 ? '90+ Days' : `${d.daysSupply} Days`}</strong>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-800/80 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center font-bold text-xl shadow-inner shrink-0">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-extrabold text-white tracking-tight">
                AI Inventory Forecasting & Stockout Re-order
              </h2>
              <span className="bg-emerald-400/20 text-emerald-300 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border border-emerald-400/30">
                Sales Velocity AI
              </span>
            </div>
            <p className="text-xs text-indigo-200 mt-1 max-w-2xl">
              Calculates daily consumption rates for catalog items based on bill sales history, computes exact Reorder Points (ROP) considering extrusion lead times, and recommends purchase orders before stockouts occur.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerateBulkPo}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-2 shrink-0 self-start md:self-center"
        >
          <ShoppingCart className="w-4 h-4 text-slate-950" />
          <span>Draft AI Purchase Order ({stats.criticalCount + stats.warningCount} Items)</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Stockout Risk Items</span>
            <AlertTriangle className={`w-4 h-4 ${stats.criticalCount > 0 ? 'text-rose-500 animate-pulse' : 'text-slate-400'}`} />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2 flex items-baseline gap-2">
            <span>{stats.criticalCount + stats.warningCount}</span>
            <span className="text-xs font-bold text-slate-500 font-normal">
              ({stats.criticalCount} Critical, {stats.warningCount} Warning)
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {stats.criticalCount > 0 ? 'Urgent replenishment needed' : 'All items within safe thresholds'}
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Avg Supply Cushion</span>
            <Clock className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-indigo-900 mt-2">
            {stats.avgDaysOfSupply.toFixed(0)} Days
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Average stock availability across active products
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Projected Monthly Demand</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-2">
            {formatNumber(stats.totalProjectedMonthlyDemandKg, 0)} Kg
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Based on last {analysisDays}-day bill sales velocity
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Re-order Capital Required</span>
            <ShoppingCart className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-700 mt-2">
            {formatCurrency(stats.totalEstCapitalRequired)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            To procure {formatNumber(stats.totalRecommendedReorderKg, 0)} Kg for low items
          </div>
        </div>
      </div>

      {/* Parameter Controls Bar */}
      <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 shadow-md space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-indigo-400" />
            <h3 className="font-extrabold text-sm text-white">Forecasting & Safety Buffer Controls</h3>
          </div>
          <div className="text-xs text-slate-400">
            Formula: <code className="text-indigo-300 font-mono">ROP = Daily Consumption × (Lead Time + Safety Days)</code>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block text-slate-400 font-bold mb-1">Sales History Window</label>
            <div className="flex items-center bg-slate-950 p-1 rounded-xl border border-slate-800">
              {[30, 60, 90, 180].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setAnalysisDays(days)}
                  className={`flex-1 py-1 text-center font-bold rounded-lg transition-all cursor-pointer ${
                    analysisDays === days ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-slate-400 font-bold mb-1 flex justify-between">
              <span>Extrusion Lead Time:</span>
              <span className="text-indigo-300 font-mono font-bold">{leadTimeDays} Days</span>
            </label>
            <input
              type="range"
              min={3}
              max={30}
              value={leadTimeDays}
              onChange={(e) => setLeadTimeDays(parseInt(e.target.value) || 7)}
              className="w-full accent-indigo-500 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-bold mb-1 flex justify-between">
              <span>Safety Stock Buffer:</span>
              <span className="text-emerald-300 font-mono font-bold">{safetyStockDays} Days</span>
            </label>
            <input
              type="range"
              min={0}
              max={21}
              value={safetyStockDays}
              onChange={(e) => setSafetyStockDays(parseInt(e.target.value) || 7)}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-slate-400 font-bold mb-1 flex justify-between">
              <span>Target Reorder Cushion:</span>
              <span className="text-amber-300 font-mono font-bold">{targetSupplyDays} Days</span>
            </label>
            <input
              type="range"
              min={15}
              max={90}
              step={5}
              value={targetSupplyDays}
              onChange={(e) => setTargetSupplyDays(parseInt(e.target.value) || 30)}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 6-Month Consumption Rate & Reorder Prediction Line Chart */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-indigo-600" />
                <span>6-Month Item Consumption Rate & Reorder Prediction</span>
              </h3>
              <span className="bg-indigo-50 text-indigo-700 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border border-indigo-200">
                Recharts Line Chart
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Visualizes 6-month historical monthly sales consumption trends per item to forecast next month demand and pinpoint exact reorder dates.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setTrendUnit('kg')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  trendUnit === 'kg' ? 'bg-white text-indigo-700 shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Kg (Weight)
              </button>
              <button
                type="button"
                onClick={() => setTrendUnit('pcs')}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  trendUnit === 'pcs' ? 'bg-white text-indigo-700 shadow-2xs font-extrabold' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pcs (Quantity)
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowReorderThreshold(!showReorderThreshold)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                showReorderThreshold
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
              <span>{showReorderThreshold ? 'ROP Threshold: ON' : 'ROP Threshold: OFF'}</span>
            </button>
          </div>
        </div>

        {/* Item Selection Pills */}
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-1">
            <span className="font-bold text-slate-700">
              Selected Comparison Items ({selectedTrendItemIds.length}/6):
            </span>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  const top3 = [...forecastList]
                    .sort((a, b) => b.dailyConsumptionKg - a.dailyConsumptionKg)
                    .slice(0, 3)
                    .map((f) => f.id);
                  setSelectedTrendItemIds(top3);
                }}
                className="text-indigo-600 font-extrabold hover:underline cursor-pointer"
              >
                🔥 Top 3 High Demand
              </button>
              <span className="text-slate-300">•</span>
              <button
                type="button"
                onClick={() => {
                  const urgent = forecastList
                    .filter((f) => f.status === 'critical' || f.status === 'warning')
                    .map((f) => f.id);
                  setSelectedTrendItemIds(urgent.length > 0 ? urgent.slice(0, 5) : forecastList.slice(0, 3).map((f) => f.id));
                }}
                className="text-amber-600 font-extrabold hover:underline cursor-pointer"
              >
                ⚠️ Urgent Reorder Items
              </button>
              <span className="text-slate-300">•</span>
              <button
                type="button"
                onClick={() => setSelectedTrendItemIds([])}
                className="text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 max-h-28 overflow-y-auto p-2 bg-slate-50/80 rounded-xl border border-slate-200/80">
            {forecastList.map((item) => {
              const isSelected = selectedTrendItemIds.includes(item.id);
              const colorIdx = selectedTrendItemIds.indexOf(item.id);
              const strokeColor = isSelected ? TREND_COLORS[colorIdx % TREND_COLORS.length] : '#94a3b8';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (isSelected) {
                      setSelectedTrendItemIds(selectedTrendItemIds.filter((id) => id !== item.id));
                    } else {
                      if (selectedTrendItemIds.length >= 6) {
                        alert('You can select up to 6 items simultaneously for line comparison.');
                        return;
                      }
                      setSelectedTrendItemIds([...selectedTrendItemIds, item.id]);
                    }
                  }}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-white text-slate-900 border-slate-300 shadow-2xs ring-1 ring-slate-300/60'
                      : 'bg-white/70 text-slate-500 border-slate-200/80 hover:bg-white hover:text-slate-800'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: strokeColor }}
                  />
                  <span className="truncate max-w-[150px]">{item.name}</span>
                  {item.status === 'critical' && <span className="text-rose-500 font-black">🔴</span>}
                  {item.status === 'warning' && <span className="text-amber-500 font-black">🟡</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Smart Reorder Prediction Callout Card */}
        {selectedTrendItems.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-gradient-to-r from-slate-900 via-slate-850 to-indigo-950 text-white rounded-xl border border-slate-800 text-xs shadow-inner">
            {(() => {
              const primary = selectedTrendItems[0];
              const daily = primary.dailyConsumptionKg || 0;
              const stock = primary.currentStockKg || 0;
              const daysToDepletion = daily > 0 ? Math.max(0, Math.round(stock / daily)) : 999;

              const depletionDate = new Date(Date.now() + daysToDepletion * 86400000);
              const reorderDate = new Date(Date.now() + Math.max(0, daysToDepletion - leadTimeDays) * 86400000);

              return (
                <>
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Primary Focused Spec
                    </div>
                    <div className="font-extrabold text-sm text-indigo-300 truncate">
                      {primary.name}
                    </div>
                    <div className="text-[11px] text-slate-300">
                      On-Hand: <strong className="text-white font-mono">{stock} Kg</strong> • Rate: <strong className="text-emerald-400 font-mono">{daily.toFixed(1)} Kg/day</strong>
                    </div>
                  </div>

                  <div className="space-y-0.5 border-t sm:border-t-0 sm:border-l border-slate-800 sm:pl-3 pt-2 sm:pt-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-400" />
                      <span>Stock Depletion Countdown</span>
                    </div>
                    <div className="font-black text-sm text-amber-300">
                      {daysToDepletion >= 90 ? '90+ Days of Supply' : `~${daysToDepletion} Days (${depletionDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })})`}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Calculated from last {analysisDays}-day bill sales velocity
                    </div>
                  </div>

                  <div className="space-y-0.5 border-t sm:border-t-0 sm:border-l border-slate-800 sm:pl-3 pt-2 sm:pt-0">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-emerald-400" />
                      <span>Recommended Reorder Action</span>
                    </div>
                    <div className="font-black text-sm text-emerald-300">
                      {daysToDepletion <= leadTimeDays + safetyStockDays
                        ? `Order NOW by ${reorderDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`
                        : `Reorder on ${reorderDate.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })}`}
                    </div>
                    <div className="text-[10px] text-slate-300">
                      Suggested Qty: <strong className="text-white font-bold">{primary.recommendedReorderKg > 0 ? `${primary.recommendedReorderKg} Kg` : '250 Kg'}</strong> (Lead Time: {leadTimeDays}d)
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* Line Chart */}
        {selectedTrendItems.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 text-xs text-slate-500">
            Click any item badge above to view its 6-month consumption line chart and reorder prediction.
          </div>
        ) : (
          <div className="h-[320px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={sixMonthTrendData} margin={{ top: 15, right: 25, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="monthLabel"
                  stroke="#64748b"
                  tick={{ fontSize: 11, fontWeight: 700 }}
                  interval={0}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fontSize: 10 }}
                  tickFormatter={(val) => `${val} ${trendUnit === 'kg' ? 'Kg' : 'Pcs'}`}
                />
                <Tooltip content={<CustomTrendTooltip />} />
                <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontWeight: 600 }} />

                {selectedTrendItems.map((item, idx) => {
                  const strokeColor = TREND_COLORS[idx % TREND_COLORS.length];
                  return (
                    <Line
                      key={item.id}
                      type="monotone"
                      dataKey={item.id}
                      name={`${item.name} (${trendUnit.toUpperCase()})`}
                      stroke={strokeColor}
                      strokeWidth={2.5}
                      dot={{ r: 4, strokeWidth: 2 }}
                      activeDot={{ r: 7 }}
                    />
                  );
                })}

                {showReorderThreshold && selectedTrendItems.length === 1 && (
                  <ReferenceLine
                    y={
                      trendUnit === 'kg'
                        ? Math.round(selectedTrendItems[0].reorderPointKg)
                        : Math.round(selectedTrendItems[0].reorderPointKg * selectedTrendItems[0].conversionFactor)
                    }
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    strokeWidth={2}
                    label={{
                      value: `ROP Threshold: ${Math.round(selectedTrendItems[0].reorderPointKg)} Kg`,
                      fill: '#d97706',
                      fontSize: 10,
                      fontWeight: 800,
                      position: 'insideTopRight',
                    }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recharts Visualization */}
      {chartData.length > 0 && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-extrabold text-sm text-slate-900">
                Stock On-Hand vs Reorder Point (ROP) Comparison
              </h3>
              <p className="text-xs text-slate-500">
                Items with stock below ROP require immediate replenishment.
              </p>
            </div>
          </div>

          <div className="h-[280px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11, fontWeight: 600 }} interval={0} angle={-15} textAnchor="end" />
                <YAxis stroke="#64748b" tick={{ fontSize: 10 }} tickFormatter={(val) => `${val} Kg`} />
                <Tooltip content={<CustomChartTooltip />} />
                <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontWeight: 600 }} />
                <Bar dataKey="currentStockKg" name="Current On-Hand Stock (Kg)" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="reorderPointKg" name="Reorder Point Threshold (Kg)" fill="#f59e0b" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Line type="monotone" dataKey="monthlyDemandKg" name="Monthly Demand (Kg)" stroke="#10b981" strokeWidth={2.5} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Table & Filtering */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden space-y-4">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search catalog item or spec..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-indigo-500 font-medium text-slate-800"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-pointer"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 cursor-pointer"
            >
              <option value="all">All Risk Levels</option>
              <option value="critical">🔴 Critical Out of Stock</option>
              <option value="warning">🟡 Reorder Warning</option>
              <option value="healthy">🟢 Healthy Stock</option>
              <option value="idle">⚪ Low Movement</option>
            </select>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing <strong className="text-slate-900">{filteredList.length}</strong> of {forecastList.length} Items
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase text-[10px] font-black border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Item & Specification</th>
                <th className="py-3 px-3 text-right">On-Hand Stock</th>
                <th className="py-3 px-3 text-right">Avg Weekly Demand</th>
                <th className="py-3 px-3">Supply Runway</th>
                <th className="py-3 px-3 text-right">Reorder Point (ROP)</th>
                <th className="py-3 px-3 text-center">Suggested Reorder Date</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Rec. Re-order Qty</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
              {filteredList.map((item) => {
                const daysSupplyDisplay =
                  item.daysOfSupply >= 90 ? '90+ Days' : `${item.daysOfSupply.toFixed(0)} Days`;

                return (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 text-sm">{item.name}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                        <span className="bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200 font-semibold text-slate-600">
                          {item.category}
                        </span>
                        {item.bagSize && <span>Size: {item.bagSize}</span>}
                        {item.micronGauge && <span>| {item.micronGauge}</span>}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                      <div>{formatNumber(item.currentStockKg, 1)} Kg</div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        ({formatNumber(item.currentStockPcs, 0)} pcs)
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-indigo-900">
                      <div className="flex items-center justify-end gap-1">
                        <TrendingUp className="w-3 h-3 text-indigo-600" />
                        <span>{item.weeklyConsumptionKg.toFixed(1)} Kg/wk</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        ({item.dailyConsumptionKg.toFixed(1)} Kg/d • {item.monthlyDemandKg.toFixed(0)}/mo)
                      </div>
                    </td>

                    <td className="py-3 px-3 min-w-[130px]">
                      <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                        <span>{daysSupplyDisplay}</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {item.dailyConsumptionKg > 0 ? `${item.daysOfSupply.toFixed(0)}d left` : 'No Sales'}
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            item.status === 'critical'
                              ? 'bg-rose-500'
                              : item.status === 'warning'
                              ? 'bg-amber-500'
                              : item.status === 'healthy'
                              ? 'bg-emerald-500'
                              : 'bg-slate-300'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(5, (item.daysOfSupply / targetSupplyDays) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-800">
                      <div>{formatNumber(item.reorderPointKg, 0)} Kg</div>
                      <div className="text-[10px] text-slate-400 font-normal">
                        Lead: {leadTimeDays}d + Safety: {safetyStockDays}d
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex flex-col items-center">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold flex items-center gap-1 border ${
                            item.daysUntilReorder === 0
                              ? 'bg-rose-100 text-rose-800 border-rose-300 animate-pulse'
                              : item.daysUntilReorder <= leadTimeDays + safetyStockDays
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <Calendar className="w-3 h-3 opacity-70" />
                          <span>{item.suggestedReorderDate}</span>
                        </span>
                        {item.daysUntilReorder > 0 && item.daysUntilReorder < 180 && (
                          <span className="text-[10px] text-slate-400 mt-0.5">
                            (in ~{item.daysUntilReorder} days)
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-center">
                      {item.status === 'critical' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 border border-rose-200 text-[10px] font-black uppercase tracking-wider">
                          <AlertTriangle className="w-3 h-3 text-rose-600 animate-pulse" />
                          Stockout Risk
                        </span>
                      )}
                      {item.status === 'warning' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-black uppercase tracking-wider">
                          <Clock className="w-3 h-3 text-amber-600" />
                          Reorder Soon
                        </span>
                      )}
                      {item.status === 'healthy' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-black uppercase tracking-wider">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Healthy Stock
                        </span>
                      )}
                      {item.status === 'idle' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold uppercase tracking-wider">
                          Low Movement
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right font-mono">
                      {item.recommendedReorderKg > 0 ? (
                        <div>
                          <div className="font-extrabold text-slate-900">{formatNumber(item.recommendedReorderKg, 0)} Kg</div>
                          <div className="text-[10px] text-amber-700 font-semibold">
                            Est: {formatCurrency(item.estReorderCost)}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 font-medium">-</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onDraftPoWithItems([
                              {
                                name: item.name,
                                qtyKg: item.recommendedReorderKg > 0 ? item.recommendedReorderKg : 250,
                                rateKg: item.baseBuyRate || 135,
                              },
                            ])
                          }
                          className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-[11px] font-extrabold rounded-lg transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                          title="Draft Purchase Order for this item"
                        >
                          <ShoppingCart className="w-3 h-3 text-indigo-600" />
                          <span>Draft PO</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredList.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No items match the current search filters or category.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const InventoryManager: React.FC<InventoryManagerProps> = ({
  inventory,
  movements,
  onAddOrUpdateItem,
  onRecordMovement,
  onConvertStock,
  catalogProducts = [],
  onAddOrUpdateCatalogProduct,
  onDeleteCatalogProduct,
  bills = [],
}) => {
  const [activeSection, setActiveSection] = useState<'stock' | 'catalog' | 'forecasting'>('stock');

  // Stock Modals State
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isAdjustmentOpen, setIsAdjustmentOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);

  // Purchase Order State (Feature 1)
  const [isPoModalOpen, setIsPoModalOpen] = useState(false);
  const [poManufacturer, setPoManufacturer] = useState('Balaji Packaging (Extrusions)');
  const [poDeliveryDate, setPoDeliveryDate] = useState(() => new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10));
  const [poOrderItems, setPoOrderItems] = useState<{ name: string; qtyKg: number; rateKg: number }[]>([]);
  const [poCopied, setPoCopied] = useState(false);

  // New Item State
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('Poly Bags');
  const [newItemConversion, setNewItemConversion] = useState('25'); // 1 kg = 25 pcs
  const [initialStockKg, setInitialStockKg] = useState('0');

  // Old Opening Stock Modal State
  const [isOpeningStockModalOpen, setIsOpeningStockModalOpen] = useState(false);
  const [openingItemName, setOpeningItemName] = useState('');
  const [openingCategory, setOpeningCategory] = useState('Old Warehouse Stock');
  const [openingQtyKg, setOpeningQtyKg] = useState('500');
  const [openingConvFactor, setOpeningConvFactor] = useState('25');
  const [openingCostRate, setOpeningCostRate] = useState('130');
  const [openingDate, setOpeningDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [openingNotes, setOpeningNotes] = useState('Old stock accumulated from previous batch / season');

  // Convert / Repack Stock Modal State (Option B)
  const [isConvertModalOpen, setIsConvertModalOpen] = useState(false);
  const [convSourceId, setConvSourceId] = useState('');
  const [convSourceQty, setConvSourceQty] = useState('');
  const [convSourceCost, setConvSourceCost] = useState('');
  const [convTargetMode, setConvTargetMode] = useState<'existing' | 'new'>('new');
  const [convTargetId, setConvTargetId] = useState('');
  const [convNewTargetName, setConvNewTargetName] = useState('');
  const [convNewTargetCategory, setConvNewTargetCategory] = useState('Finished Goods');
  const [convNewTargetUnit, setConvNewTargetUnit] = useState<UnitType>('pcs');
  const [convTargetQty, setConvTargetQty] = useState('');
  const [convOverheadCost, setConvOverheadCost] = useState('0');
  const [convDate, setConvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [convLinkedBillNo, setConvLinkedBillNo] = useState('');
  const [convNotes, setConvNotes] = useState('');

  const openConvertModal = (presetSource?: InventoryItem) => {
    const src = presetSource || inventory[0];
    setConvSourceId(src?.id || '');
    setConvSourceQty(src && src.currentStockBuyUnit > 0 ? String(src.currentStockBuyUnit) : '');
    setConvSourceCost(src?.costPricePerBuyUnit ? String(src.costPricePerBuyUnit) : '');
    setConvTargetMode(inventory.length > 1 ? 'existing' : 'new');
    const altTarget = inventory.find((i) => i.id !== src?.id);
    setConvTargetId(altTarget?.id || '');
    setConvNewTargetName('');
    setConvNewTargetCategory('Finished Goods');
    setConvNewTargetUnit('pcs');
    setConvTargetQty('');
    setConvOverheadCost('0');
    setConvDate(new Date().toISOString().slice(0, 10));
    setConvLinkedBillNo('');
    setConvNotes('');
    setIsConvertModalOpen(true);
  };

  const convSourceItem = inventory.find((i) => i.id === convSourceId) || null;
  const convSourceQtyNum = Math.max(0, parseFloat(convSourceQty) || 0);
  const convSourceCostNum = Math.max(0, parseFloat(convSourceCost) || 0);
  const convOverheadNum = Math.max(0, parseFloat(convOverheadCost) || 0);
  const convTargetQtyNum = Math.max(0, parseFloat(convTargetQty) || 0);
  const convTotalValueOut = Math.round(convSourceQtyNum * convSourceCostNum * 100) / 100;
  const convTotalLandedValue = Math.round((convTotalValueOut + convOverheadNum) * 100) / 100;
  const convActualYield = convSourceQtyNum > 0 && convTargetQtyNum > 0 ? convTargetQtyNum / convSourceQtyNum : 0;
  const convLandedCostPerUnit = convTargetQtyNum > 0 ? convTotalLandedValue / convTargetQtyNum : 0;

  const purchaseBillsForLink = useMemo(
    () =>
      bills
        .filter((b) => (b.totalCostAmount || 0) > 0)
        .sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [bills]
  );

  const handlePostStockConversion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!convSourceItem || convSourceQtyNum <= 0 || convTargetQtyNum <= 0) return;

    const refNo = convLinkedBillNo.trim() || `CONV-${Date.now().toString().slice(-5)}`;
    const targetYield = convActualYield > 0 ? Number(convActualYield.toFixed(4)) : 1;
    const landedUnitCost = Math.round(convLandedCostPerUnit * 100) / 100;

    let targetId = convTargetId;
    let newTargetObj: InventoryItem | undefined;

    if (convTargetMode === 'new' || !targetId) {
      const cleanName = convNewTargetName.trim();
      if (!cleanName) return;
      targetId = `inv_conv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      newTargetObj = {
        id: targetId,
        name: cleanName,
        category: convNewTargetCategory.trim() || 'Finished Goods',
        defaultBuyUnit: convSourceItem.defaultBuyUnit || 'kg',
        defaultSellUnit: convNewTargetUnit,
        defaultConversionFactor: targetYield,
        currentStockBuyUnit: 0,
        currentStockSellUnit: 0,
        minAlertThreshold: 100,
        costPricePerBuyUnit: convSourceCostNum > 0 ? convSourceCostNum : undefined,
        costPricePerSellUnit: landedUnitCost,
        notes: `Converted from ${convSourceItem.name} (${refNo})`,
      };
    }

    const payload: ConvertStockPayload = {
      sourceItemId: convSourceItem.id,
      sourceQtyOut: convSourceQtyNum,
      sourceCostPerUnit: convSourceCostNum,
      totalValueOut: convTotalValueOut,
      overheadCost: convOverheadNum,
      targetItemId: targetId,
      createTargetItem: newTargetObj,
      targetQtyIn: convTargetQtyNum,
      actualYield: targetYield,
      landedCostPerUnit: landedUnitCost,
      date: convDate,
      linkedBillNumber: convLinkedBillNo.trim() || undefined,
      notes: convNotes.trim() || undefined,
    };

    if (onConvertStock) {
      onConvertStock(payload);
    } else {
      // Safe fallback if parent omits atomic handler
      const targetExisting = inventory.find((i) => i.id === targetId);
      const outNote = `Converted OUT → ${newTargetObj?.name || targetExisting?.name || 'Target SKU'} | Value ₹${convTotalValueOut.toFixed(2)}${convNotes.trim() ? ` · ${convNotes.trim()}` : ''}`;
      const inNote = `Converted IN ← ${convSourceItem.name} | Yield ${targetYield.toFixed(2)} ${convNewTargetUnit.toUpperCase()}/${(convSourceItem.defaultBuyUnit || 'kg').toUpperCase()} | Landed ₹${landedUnitCost.toFixed(2)}/unit${convNotes.trim() ? ` · ${convNotes.trim()}` : ''}`;

      if (newTargetObj) {
        onAddOrUpdateItem({
          ...newTargetObj,
          currentStockBuyUnit: 0,
          currentStockSellUnit: convTargetQtyNum,
          costPricePerSellUnit: landedUnitCost,
        });
      } else if (targetExisting) {
        const prevQty = Math.max(0, targetExisting.currentStockSellUnit || 0);
        const prevUnitCost = targetExisting.costPricePerSellUnit || 0;
        const newQty = prevQty + convTargetQtyNum;
        const weightedUnitCost =
          newQty > 0 ? Math.round(((prevQty * prevUnitCost + convTotalLandedValue) / newQty) * 100) / 100 : landedUnitCost;
        onAddOrUpdateItem({
          ...targetExisting,
          defaultConversionFactor: targetYield,
          costPricePerSellUnit: weightedUnitCost,
        });
      }

      onRecordMovement({
        itemId: convSourceItem.id,
        date: convDate,
        type: 'conversion_out',
        qtyBuyUnit: -convSourceQtyNum,
        qtySellUnit: 0,
        referenceNo: refNo,
        notes: outNote,
      });

      onRecordMovement({
        itemId: targetId,
        date: convDate,
        type: 'conversion_in',
        qtyBuyUnit: 0,
        qtySellUnit: convTargetQtyNum,
        referenceNo: refNo,
        notes: inNote,
      });
    }

    setIsConvertModalOpen(false);
  };

  const handleSaveOpeningStock = (e: React.FormEvent) => {
    e.preventDefault();
    const name = openingItemName.trim() || 'Old Opening Poly Bag Stock';
    const conv = parseFloat(openingConvFactor) || 25;
    const stockKg = parseFloat(openingQtyKg) || 0;
    const stockPcs = stockKg * conv;
    const cost = parseFloat(openingCostRate) || 0;

    const newItem: InventoryItem = {
      id: `inv-old-${Date.now()}`,
      name,
      category: openingCategory,
      defaultBuyUnit: 'kg',
      defaultSellUnit: 'pcs',
      defaultConversionFactor: conv,
      currentStockBuyUnit: stockKg,
      currentStockSellUnit: stockPcs,
      minAlertThreshold: 50,
      isOpeningStock: true,
      openingStockDate: openingDate,
      initialStockBuyQty: stockKg,
      costPricePerBuyUnit: cost,
      notes: openingNotes,
    };

    onAddOrUpdateItem(newItem);

    // Movement log
    onRecordMovement({
      itemId: newItem.id,
      date: openingDate,
      type: 'adjustment',
      qtyBuyUnit: stockKg,
      qtySellUnit: stockPcs,
      referenceNo: `OPENING-${Date.now().toString().slice(-4)}`,
      notes: `Logged Old Opening Stock (${openingNotes})`,
    });

    setOpeningItemName('');
    setIsOpeningStockModalOpen(false);
    alert(`Successfully recorded ${stockKg} Kg of Old Opening Stock for "${name}"!`);
  };

  // Adjustment State
  const [adjItemId, setAdjItemId] = useState('');
  const [adjType, setAdjType] = useState<'purchase' | 'sale' | 'adjustment'>('adjustment');
  const [adjQtyKg, setAdjQtyKg] = useState('');
  const [adjReason, setAdjReason] = useState('');

  // Catalog State & Form
  const [isAddCatalogModalOpen, setIsAddCatalogModalOpen] = useState(false);
  const [editingCatalogProduct, setEditingCatalogProduct] = useState<CatalogProduct | null>(null);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState('All');

  const [catProductName, setCatProductName] = useState('');
  const [catCategory, setCatCategory] = useState('HM-HDPE');
  const [catBagSize, setCatBagSize] = useState('12x15');
  const [catMicronGauge, setCatMicronGauge] = useState('150 Micron');
  const [catMaterialType, setCatMaterialType] = useState('HM-HDPE');
  const [catBuyUnit, setCatBuyUnit] = useState<UnitType>('kg');
  const [catSellUnit, setCatSellUnit] = useState<UnitType>('pcs');
  const [catConversionFactor, setCatConversionFactor] = useState('25');
  const [catBaseBuyRate, setCatBaseBuyRate] = useState('135');
  const [catBaseSellRate, setCatBaseSellRate] = useState('175');
  const [catNotes, setCatNotes] = useState('');

  const openAddCatalogModal = () => {
    setEditingCatalogProduct(null);
    setCatProductName('');
    setCatCategory('HM-HDPE');
    setCatBagSize('12x15');
    setCatMicronGauge('150 Micron');
    setCatMaterialType('HM-HDPE');
    setCatBuyUnit('kg');
    setCatSellUnit('pcs');
    setCatConversionFactor('25');
    setCatBaseBuyRate('135');
    setCatBaseSellRate('175');
    setCatNotes('');
    setIsAddCatalogModalOpen(true);
  };

  const openEditCatalogModal = (prod: CatalogProduct) => {
    setEditingCatalogProduct(prod);
    setCatProductName(prod.productName);
    setCatCategory(prod.category || 'HM-HDPE');
    setCatBagSize(prod.bagSize || '');
    setCatMicronGauge(prod.micronGauge || '');
    setCatMaterialType(prod.materialType || 'HM-HDPE');
    setCatBuyUnit(prod.defaultBuyUnit);
    setCatSellUnit(prod.defaultSellUnit);
    setCatConversionFactor(prod.defaultConversionFactor.toString());
    setCatBaseBuyRate(prod.baseBuyRate.toString());
    setCatBaseSellRate(prod.baseSellRate.toString());
    setCatNotes(prod.notes || '');
    setIsAddCatalogModalOpen(true);
  };

  const handleSaveCatalogProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catProductName.trim()) return;

    const newProd: CatalogProduct = {
      id: editingCatalogProduct ? editingCatalogProduct.id : `cat-${Date.now()}`,
      productName: catProductName.trim(),
      category: catCategory,
      bagSize: catBagSize.trim(),
      micronGauge: catMicronGauge.trim(),
      materialType: catMaterialType.trim(),
      defaultBuyUnit: catBuyUnit,
      defaultSellUnit: catSellUnit,
      defaultConversionFactor: parseFloat(catConversionFactor) || 1,
      baseBuyRate: parseFloat(catBaseBuyRate) || 0,
      baseSellRate: parseFloat(catBaseSellRate) || 0,
      notes: catNotes.trim(),
    };

    onAddOrUpdateCatalogProduct?.(newProd);
    setIsAddCatalogModalOpen(false);
    setEditingCatalogProduct(null);
  };

  const handleCreateStockItemFromCatalog = (cat: CatalogProduct) => {
    const newItem: InventoryItem = {
      id: `inv-cat-${Date.now()}`,
      name: `${cat.productName} (${cat.bagSize || ''})`,
      category: cat.category || 'General Material',
      defaultBuyUnit: cat.defaultBuyUnit,
      defaultSellUnit: cat.defaultSellUnit,
      defaultConversionFactor: cat.defaultConversionFactor,
      currentStockBuyUnit: 0,
      currentStockSellUnit: 0,
      minAlertThreshold: 100,
    };
    onAddOrUpdateItem(newItem);
    setActiveSection('stock');
    alert(`Added "${newItem.name}" as an active Stock Tracking Item!`);
  };

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();

    const name = newItemName.trim() || 'New Packaging Item';
    const conv = parseFloat(newItemConversion) || 25;
    const stockKg = parseFloat(initialStockKg) || 0;
    const stockPcs = stockKg * conv;

    const newItem: InventoryItem = {
      id: `inv-${Date.now()}`,
      name,
      category: newItemCategory,
      defaultBuyUnit: 'kg',
      defaultSellUnit: 'pcs',
      defaultConversionFactor: conv,
      currentStockBuyUnit: stockKg,
      currentStockSellUnit: stockPcs,
    };

    onAddOrUpdateItem(newItem);
    setNewItemName('');
    setInitialStockKg('0');
    setIsAddItemOpen(false);
  };

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();

    const itemId = adjItemId || inventory[0]?.id;
    if (!itemId) return;

    const targetItem = inventory.find((i) => i.id === itemId);
    if (!targetItem) return;

    const qtyKg = parseFloat(adjQtyKg) || 0;
    const qtyPcs = qtyKg * targetItem.defaultConversionFactor;

    onRecordMovement({
      itemId,
      date: new Date().toISOString().slice(0, 10),
      type: adjType,
      qtyBuyUnit: qtyKg,
      qtySellUnit: qtyPcs,
      referenceNo: `ADJ-${Date.now().toString().slice(-4)}`,
      notes: adjReason || 'Manual Inventory Adjustment',
    });

    setAdjQtyKg('');
    setAdjReason('');
    setIsAdjustmentOpen(false);
  };

  const lowStockItems = inventory.filter((i) => i.currentStockBuyUnit <= (i.minAlertThreshold || 100));

  const handleOpenPoGenerator = () => {
    const defaultOrder = inventory.map((item) => ({
      name: item.name,
      qtyKg: item.currentStockBuyUnit <= (item.minAlertThreshold || 100) ? 250 : 0,
      rateKg: 135,
    }));
    setPoOrderItems(defaultOrder);
    setIsPoModalOpen(true);
  };

  const generatePoWhatsAppText = () => {
    const activeItems = poOrderItems.filter((i) => i.qtyKg > 0);
    const totalQty = activeItems.reduce((acc, i) => acc + i.qtyKg, 0);
    const totalEstCost = activeItems.reduce((acc, i) => acc + i.qtyKg * i.rateKg, 0);

    const companyTitle = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    let msg = `*PURCHASE ORDER (PO) - ${companyTitle.toUpperCase()}*\n`;
    msg += `-------------------------------------------\n`;
    msg += `Manufacturer: *${poManufacturer}*\n`;
    msg += `PO Date: ${new Date().toLocaleDateString('en-IN')}\n`;
    msg += `Target Delivery Date: ${poDeliveryDate}\n`;
    msg += `-------------------------------------------\n`;
    msg += `*REQUIRED MATERIAL EXTRUSION ORDERS:*\n`;
    activeItems.forEach((i) => {
      msg += `• *${i.name}*: ${i.qtyKg} Kg @ ${formatCurrency(i.rateKg)}/Kg = ${formatCurrency(i.qtyKg * i.rateKg)}\n`;
    });
    msg += `-------------------------------------------\n`;
    msg += `*TOTAL ORDER WEIGHT:* ${totalQty.toLocaleString('en-IN')} Kg\n`;
    msg += `*TOTAL ESTIMATED COST:* ${formatCurrency(totalEstCost)}\n`;
    msg += `-------------------------------------------\n`;
    msg += `Kindly confirm production timeline and dispatch schedule.\n`;
    msg += `_${companyTitle} Purchase Dept._`;
    return msg;
  };

  const handleCopyPoText = () => {
    navigator.clipboard.writeText(generatePoWhatsAppText());
    setPoCopied(true);
    setTimeout(() => setPoCopied(false), 2000);
  };

  const handleSendPoWhatsApp = () => {
    const text = encodeURIComponent(generatePoWhatsAppText());
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  const catalogCategories = ['All', ...Array.from(new Set(catalogProducts.map((p) => p.category || 'General')))];

  const filteredCatalog = catalogProducts.filter((p) => {
    const matchesCat = catalogCategoryFilter === 'All' || p.category === catalogCategoryFilter;
    const matchesQuery =
      !catalogSearch ||
      p.productName.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      p.bagSize?.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      p.micronGauge?.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      p.materialType?.toLowerCase().includes(catalogSearch.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Sub-Header Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSection('stock')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeSection === 'stock'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Stock Inventory & Warehousing ({inventory.length})</span>
          </button>
          <button
            onClick={() => setActiveSection('catalog')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeSection === 'catalog'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>Product Catalog & Specs ({catalogProducts.length})</span>
            <span className="bg-amber-400/20 text-amber-300 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full border border-amber-400/40">
              Quick Bill Fill
            </span>
          </button>
          <button
            onClick={() => setActiveSection('forecasting')}
            className={`px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeSection === 'forecasting'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>Inventory Forecasting & Re-order AI</span>
            <span className="bg-emerald-400/20 text-emerald-300 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full border border-emerald-400/40">
              Demand Velocity
            </span>
          </button>
        </div>
      </div>

      {activeSection === 'stock' && (
        <>
          {/* Low Stock Alert Strip if items low */}
      {lowStockItems.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-950/80 border border-amber-500/50 text-amber-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-amber-200">
                ⚠️ Low Stock Alert: {lowStockItems.length} Material(s) Reaching Minimum Threshold
              </h4>
              <p className="text-xs text-amber-300/90 mt-0.5">
                {lowStockItems.map((i) => i.name).join(', ')} stock is low. Generate PO to manufacturer.
              </p>
            </div>
          </div>
          <button
            onClick={handleOpenPoGenerator}
            className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer shrink-0"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Generate Purchase Order (PO)</span>
          </button>
        </div>
      )}

      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 border border-slate-800 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-md">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-white">Stock & Material Inventory Management</h2>
            <p className="text-xs text-slate-400">Track raw material and bag stock in both Kg and Pcs (Supports +/- balances)</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsOpeningStockModalOpen(true)}
            className="px-3.5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
            title="Register Old / Opening Stock from warehouse batch"
          >
            <Package className="w-4 h-4 text-slate-950" />
            <span>📦 Log Old Stock</span>
          </button>
          <button
            onClick={handleOpenPoGenerator}
            className="px-3.5 py-2.5 bg-amber-600/30 hover:bg-amber-600/40 text-amber-200 text-xs font-bold rounded-xl border border-amber-500/40 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400" />
            <span>PO Generator</span>
          </button>
          <button
            onClick={() => openConvertModal()}
            className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
            title="Convert bulk raw material stock into sellable unit stock with exact yield & landed cost"
          >
            <Layers className="w-4 h-4" />
            <span>Convert / Repack Stock</span>
          </button>
          <button
            onClick={() => setIsAdjustmentOpen(true)}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 flex items-center gap-2 transition-all cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-amber-400" />
            <span>Stock Voucher</span>
          </button>
          <button
            onClick={() => setIsAddItemOpen(true)}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-2 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Stock Item</span>
          </button>
        </div>
      </div>

      {/* Inventory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {inventory.map((item) => (
          <div
            key={item.id}
            className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all space-y-4 shadow-md"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider bg-indigo-950/60 border border-indigo-800/60 px-2 py-0.5 rounded-md">
                    {item.category || 'General Material'}
                  </span>
                  {(item.isOpeningStock || item.notes?.toLowerCase().includes('old stock')) && (
                    <span className="text-[10px] font-bold text-amber-300 uppercase tracking-wider bg-amber-950/80 border border-amber-700/80 px-2 py-0.5 rounded-md flex items-center gap-1">
                      📦 Old Opening Stock
                    </span>
                  )}
                  {(item.currentStockSellUnit < (item.minAlertThreshold || 100) || item.currentStockBuyUnit < (item.minAlertThreshold || 100)) && (
                    <span className="text-[10px] font-extrabold text-rose-300 uppercase tracking-wider bg-rose-950/90 border border-rose-600/80 px-2 py-0.5 rounded-md flex items-center gap-1 shadow-sm">
                      <AlertTriangle className="w-3 h-3 text-rose-400 animate-pulse" />
                      Low Stock Warning
                    </span>
                  )}
                </div>
                <h3 className="text-base font-bold text-white mt-1">{item.name}</h3>
                <p className="text-xs text-slate-400 font-mono">1 Kg = {item.defaultConversionFactor} Pcs</p>
              </div>
            </div>

            {/* Stock Counts */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="space-y-0.5">
                <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5 text-indigo-400" /> Weight (Kg)
                </span>
                <p className={`text-lg font-extrabold font-mono ${item.currentStockBuyUnit < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {item.currentStockBuyUnit.toLocaleString('en-IN')} Kg
                </p>
              </div>

              <div className="space-y-0.5">
                <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                  <Hash className="w-3.5 h-3.5 text-cyan-400" /> Quantity ({(item.defaultSellUnit || 'pcs').toUpperCase()})
                </span>
                <p className={`text-lg font-extrabold font-mono ${item.currentStockSellUnit < 0 ? 'text-rose-400' : 'text-cyan-400'}`}>
                  {Math.round(item.currentStockSellUnit).toLocaleString('en-IN')} {item.defaultSellUnit || 'pcs'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
              <div className="text-slate-400 font-mono">
                {item.costPricePerSellUnit !== undefined && item.costPricePerSellUnit > 0
                  ? `Landed: ₹${item.costPricePerSellUnit.toFixed(2)}/${item.defaultSellUnit || 'pcs'}`
                  : item.costPricePerBuyUnit !== undefined && item.costPricePerBuyUnit > 0
                  ? `Cost: ₹${item.costPricePerBuyUnit.toFixed(2)}/${item.defaultBuyUnit || 'kg'}`
                  : 'Cost not set'}
              </div>
              <button
                type="button"
                onClick={() => openConvertModal(item)}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/60 rounded-lg font-semibold cursor-pointer transition-colors"
                title="Convert / repack this stock item"
              >
                <Layers className="w-3 h-3" />
                <span>Convert</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Movement History Table */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white">Recent Inventory Stock Movements</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Ref No</th>
                <th className="p-3">Item Name</th>
                <th className="p-3">Type</th>
                <th className="p-3 text-right">Change (Kg)</th>
                <th className="p-3 text-right">Change (Pcs)</th>
                <th className="p-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-500">
                    No recent inventory stock movements recorded yet.
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const item = inventory.find((i) => i.id === m.itemId);
                  return (
                    <tr key={m.id} className="hover:bg-slate-800/40 font-mono">
                      <td className="p-3">{m.date}</td>
                      <td className="p-3">{m.referenceNo}</td>
                      <td className="p-3 font-sans font-semibold text-white">{item?.name || 'Item'}</td>
                      <td className="p-3 font-sans">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            m.type === 'purchase'
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                              : m.type === 'sale'
                              ? 'bg-rose-950 text-rose-400 border border-rose-800'
                              : m.type === 'conversion_in'
                              ? 'bg-cyan-950 text-cyan-300 border border-cyan-700'
                              : m.type === 'conversion_out'
                              ? 'bg-orange-950 text-orange-300 border border-orange-700'
                              : 'bg-amber-950 text-amber-400 border border-amber-800'
                          }`}
                        >
                          {m.type === 'conversion_in'
                            ? 'CONVERT IN'
                            : m.type === 'conversion_out'
                            ? 'CONVERT OUT'
                            : m.type}
                        </span>
                      </td>
                      <td className="p-3 text-right font-bold text-white">{m.qtyBuyUnit} Kg</td>
                      <td className="p-3 text-right text-slate-300">{Math.round(m.qtySellUnit)} Pcs</td>
                      <td className="p-3 text-slate-400 font-sans">{m.notes}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* Product Catalog Section */}
      {activeSection === 'catalog' && (
        <div className="space-y-6">
          {/* Top Banner */}
          <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-800/80 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold text-lg shadow-md">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white">Standard Product Catalog & Specification Templates</h2>
                <p className="text-xs text-indigo-200">
                  Pre-define bag sizes, micron gauges, base mfg costs & selling prices for instant selection in BillForm.
                </p>
              </div>
            </div>

            <button
              onClick={openAddCatalogModal}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-2 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Catalog Product</span>
            </button>
          </div>

          {/* Search & Category Filter Bar */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-96 flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Search catalog by name, size, gauge..."
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 bg-slate-950 border border-slate-800 rounded-xl text-xs text-white focus:border-indigo-500 outline-none transition-all placeholder:text-slate-500"
              />
              {catalogSearch && (
                <button
                  onClick={() => setCatalogSearch('')}
                  title="Clear search filter"
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              {catalogSearch && (
                <span className="text-[11px] font-bold text-amber-300 bg-amber-950/60 border border-amber-800/60 px-2.5 py-1 rounded-lg">
                  {filteredCatalog.length} {filteredCatalog.length === 1 ? 'match' : 'matches'}
                </span>
              )}
              <div className="flex flex-wrap gap-1.5">
                {catalogCategories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCatalogCategoryFilter(cat)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      catalogCategoryFilter === cat
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'bg-slate-950 text-slate-400 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Catalog Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCatalog.map((prod) => {
              const margin = prod.baseSellRate > 0 ? ((prod.baseSellRate - prod.baseBuyRate) / prod.baseSellRate) * 100 : 0;

              return (
                <div
                  key={prod.id}
                  className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 transition-all space-y-4 shadow-md group relative flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-extrabold text-amber-300 uppercase tracking-wider bg-amber-950/80 border border-amber-800/80 px-2 py-0.5 rounded-md">
                          {prod.category || 'Packaging Material'}
                        </span>
                        <h3 className="text-base font-extrabold text-white mt-1 group-hover:text-indigo-300 transition-colors">
                          {prod.productName}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => openEditCatalogModal(prod)}
                          title="Edit Catalog Specs"
                          className="p-1.5 text-slate-400 hover:text-white bg-slate-800 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {onDeleteCatalogProduct && (
                          <button
                            onClick={() => {
                              if (confirm(`Delete "${prod.productName}" from Catalog?`)) {
                                onDeleteCatalogProduct(prod.id);
                              }
                            }}
                            title="Delete Catalog Specs"
                            className="p-1.5 text-rose-400 hover:text-rose-200 bg-slate-800 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Technical Specs Pills */}
                    <div className="flex flex-wrap gap-1.5 pt-1 text-xs font-mono">
                      {prod.bagSize && (
                        <span className="bg-slate-950 border border-slate-800 text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1">
                          📐 <strong className="text-white">{prod.bagSize}</strong>
                        </span>
                      )}
                      {prod.micronGauge && (
                        <span className="bg-slate-950 border border-slate-800 text-slate-300 px-2.5 py-1 rounded-lg flex items-center gap-1">
                          ⚡ <strong className="text-cyan-300">{prod.micronGauge}</strong>
                        </span>
                      )}
                      {prod.materialType && (
                        <span className="bg-slate-950 border border-slate-800 text-slate-300 px-2.5 py-1 rounded-lg">
                          🏷️ {prod.materialType}
                        </span>
                      )}
                    </div>

                    {/* Standard Pricing & Conversion Box */}
                    <div className="p-3 bg-slate-950 rounded-xl border border-slate-800/80 space-y-2 text-xs">
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Base Mfg Buy Rate:</span>
                        <span className="font-mono font-bold text-slate-200">₹{prod.baseBuyRate} / {prod.defaultBuyUnit}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Base Client Sell Rate:</span>
                        <span className="font-mono font-bold text-emerald-400">₹{prod.baseSellRate} / {prod.defaultSellUnit}</span>
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/80 text-[11px]">
                        <span className="text-slate-500 font-mono">1 {prod.defaultBuyUnit} = {prod.defaultConversionFactor} {prod.defaultSellUnit}</span>
                        <span className={`font-bold font-mono ${margin >= 0 ? 'text-indigo-400' : 'text-rose-400'}`}>
                          Est. Margin: {margin.toFixed(1)}%
                        </span>
                      </div>
                    </div>

                    {prod.notes && <p className="text-xs text-slate-400 italic line-clamp-2">"{prod.notes}"</p>}
                  </div>

                  <div className="pt-3 border-t border-slate-800">
                    <button
                      onClick={() => handleCreateStockItemFromCatalog(prod)}
                      className="w-full py-2 bg-indigo-950/80 hover:bg-indigo-900 border border-indigo-800/80 text-indigo-200 hover:text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Track in Stock Inventory</span>
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredCatalog.length === 0 && (
              <div className="col-span-full p-12 text-center bg-slate-900 rounded-2xl border border-slate-800 space-y-3">
                <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
                <h4 className="text-base font-bold text-slate-300">No Catalog Products Found</h4>
                <p className="text-xs text-slate-500">
                  Add standard size & gauge specs to allow 1-click line item entry in BillForm.
                </p>
                <button
                  onClick={openAddCatalogModal}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Catalog Entry</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inventory Forecasting & Re-order AI Section */}
      {activeSection === 'forecasting' && (
        <InventoryForecastingSection
          catalogProducts={catalogProducts}
          inventory={inventory}
          bills={bills}
          movements={movements}
          onDraftPoWithItems={(poItems) => {
            setPoOrderItems(poItems);
            setIsPoModalOpen(true);
          }}
          onRecordStockAdjustment={(itemId, qtyKg, reason) => {
            setAdjItemId(itemId);
            setAdjType('purchase');
            setAdjQtyKg(qtyKg.toString());
            setAdjReason(reason);
            setIsAdjustmentOpen(true);
          }}
        />
      )}

      {/* Add Item Modal */}
      {isAddItemOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Add New Stock Item</h3>
            <form onSubmit={handleCreateItem} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-semibold">Item / Material Name</label>
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. HM Poly Bags 10x14"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-semibold">Category</label>
                  <select
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                  >
                    <option value="Poly Bags">Poly Bags</option>
                    <option value="Packaging Film">Packaging Film</option>
                    <option value="Strip Rolls">Strip Rolls</option>
                    <option value="Metal Washers">Metal Washers</option>
                    <option value="General Hardware">General Hardware</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-semibold">Conversion (Pcs / Kg)</label>
                  <input
                    type="number"
                    value={newItemConversion}
                    onChange={(e) => setNewItemConversion(e.target.value)}
                    placeholder="25"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-semibold">Initial Opening Stock (Kg)</label>
                <input
                  type="number"
                  value={initialStockKg}
                  onChange={(e) => setInitialStockKg(e.target.value)}
                  placeholder="0"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddItemOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Voucher Modal */}
      {isAdjustmentOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Stock Adjustment Voucher</h3>
            <form onSubmit={handleSaveAdjustment} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-semibold">Select Item</label>
                <select
                  value={adjItemId}
                  onChange={(e) => setAdjItemId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                >
                  <option value="">-- Choose Item --</option>
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} (Current: {i.currentStockBuyUnit} Kg)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-semibold">Adjustment Type</label>
                  <select
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value as any)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                  >
                    <option value="purchase">Add Stock (+ Kg)</option>
                    <option value="sale">Deduct Stock (- Kg)</option>
                    <option value="adjustment">Manual Set (+/- Kg)</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-semibold">Quantity (Kg)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={adjQtyKg}
                    onChange={(e) => setAdjQtyKg(e.target.value)}
                    placeholder="e.g. 10 or -5"
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-semibold">Reason / Audit Notes</label>
                <input
                  type="text"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="e.g. Physical stock count audit / Damage loss"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg p-2.5 text-white mt-1"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdjustmentOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl"
                >
                  Post Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Feature 1: Purchase Order (PO) Generator Modal */}
      {isPoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-2xl w-full text-slate-200 space-y-5 my-8 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Generate Purchase Order (PO)</h3>
                  <p className="text-xs text-slate-400">Order raw materials / rolls directly from manufacturer</p>
                </div>
              </div>
              <button
                onClick={() => setIsPoModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-400 font-medium mb-1">Manufacturer / Factory Name:</label>
                <input
                  type="text"
                  value={poManufacturer}
                  onChange={(e) => setPoManufacturer(e.target.value)}
                  placeholder="e.g. Balaji Packaging / Jainam Extrusions"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white font-semibold"
                />
              </div>
              <div>
                <label className="block text-slate-400 font-medium mb-1">Target Dispatch Date:</label>
                <input
                  type="date"
                  value={poDeliveryDate}
                  onChange={(e) => setPoDeliveryDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-white font-semibold"
                />
              </div>
            </div>

            {/* Item Order List */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                Select Quantities (Kg) & Rates (₹/Kg):
              </label>
              <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                {poOrderItems.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-white w-1/3 truncate">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <div>
                        <span className="text-[10px] text-slate-500 block">Order (Kg)</span>
                        <input
                          type="number"
                          value={item.qtyKg || ''}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setPoOrderItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, qtyKg: val } : it))
                            );
                          }}
                          className="w-20 bg-slate-900 border border-slate-700 rounded-lg p-1.5 text-white font-mono text-center font-bold"
                          placeholder="Kg"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 block">Rate (₹/Kg)</span>
                        <input
                          type="number"
                          value={item.rateKg || ''}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value) || 0;
                            setPoOrderItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, rateKg: val } : it))
                            );
                          }}
                          className="w-20 bg-slate-900 border border-slate-700 rounded-lg p-1.5 text-amber-400 font-mono text-center font-bold"
                          placeholder="Rate"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Formatted Text Preview */}
            <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-xs space-y-1.5">
              <div className="flex justify-between font-bold text-slate-300">
                <span>Purchase Order Text Preview:</span>
                <span className="text-emerald-400 font-mono">
                  Total Weight: {poOrderItems.reduce((acc, i) => acc + (i.qtyKg || 0), 0)} Kg
                </span>
              </div>
              <pre className="p-2.5 bg-slate-900 text-emerald-300 font-mono text-[11px] rounded-lg overflow-x-auto whitespace-pre-wrap">
                {generatePoWhatsAppText()}
              </pre>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={handleCopyPoText}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                {poCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{poCopied ? 'Copied PO!' : 'Copy PO Text'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPoModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSendPoWhatsApp}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Send PO on WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Catalog Product Modal */}
      {isAddCatalogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-400" />
                <span>{editingCatalogProduct ? 'Edit Catalog Specification' : 'Add Catalog Specification'}</span>
              </h3>
              <button
                onClick={() => setIsAddCatalogModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCatalogProduct} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Product Title / Name</label>
                <input
                  type="text"
                  placeholder="e.g. HM-HDPE Poly Bags (Transparent)"
                  value={catProductName}
                  onChange={(e) => setCatProductName(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none focus:border-indigo-500 font-bold"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Category</label>
                  <select
                    value={catCategory}
                    onChange={(e) => setCatCategory(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none font-bold"
                  >
                    <option value="HM-HDPE">HM-HDPE</option>
                    <option value="LDPE">LDPE</option>
                    <option value="PP Bags">PP Bags</option>
                    <option value="Laminated Pouch">Laminated Pouch</option>
                    <option value="Woven Sack">Woven Sack</option>
                    <option value="Other Packaging">Other Packaging</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Material Type</label>
                  <input
                    type="text"
                    placeholder="e.g. HM-HDPE, LDPE, 2L-Pouch"
                    value={catMaterialType}
                    onChange={(e) => setCatMaterialType(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Standard Bag Size</label>
                  <input
                    type="text"
                    placeholder="e.g. 12x15 or 16x24x300"
                    value={catBagSize}
                    onChange={(e) => setCatBagSize(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Micron / Gauge</label>
                  <input
                    type="text"
                    placeholder="e.g. 150 Micron or 250 Micron"
                    value={catMicronGauge}
                    onChange={(e) => setCatMicronGauge(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-cyan-300 outline-none font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
                <div>
                  <label className="block font-bold text-slate-400 mb-1">Buy Unit (Mfg)</label>
                  <select
                    value={catBuyUnit}
                    onChange={(e) => setCatBuyUnit(e.target.value as UnitType)}
                    className="w-full p-2 bg-slate-900 border border-slate-800 rounded-lg text-white font-bold"
                  >
                    <option value="kg">kg</option>
                    <option value="pcs">pcs</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-400 mb-1">Sell Unit (Client)</label>
                  <select
                    value={catSellUnit}
                    onChange={(e) => setCatSellUnit(e.target.value as UnitType)}
                    className="w-full p-2 bg-slate-900 border border-slate-800 rounded-lg text-indigo-300 font-bold"
                  >
                    <option value="pcs">pcs</option>
                    <option value="kg">kg</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-400 mb-1">Conversion Factor</label>
                  <input
                    type="number"
                    placeholder="e.g. 25 (1 kg = 25 pcs)"
                    value={catConversionFactor}
                    onChange={(e) => setCatConversionFactor(e.target.value)}
                    className="w-full p-2 bg-slate-900 border border-slate-800 rounded-lg text-amber-300 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Base Mfg Buy Rate (₹/unit)</label>
                  <input
                    type="number"
                    placeholder="e.g. 135"
                    value={catBaseBuyRate}
                    onChange={(e) => setCatBaseBuyRate(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Base Client Sell Rate (₹/unit)</label>
                  <input
                    type="number"
                    placeholder="e.g. 175"
                    value={catBaseSellRate}
                    onChange={(e) => setCatBaseSellRate(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-emerald-400 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Notes / Internal Specs</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Standard food grade packing. Low transparency requirement."
                  value={catNotes}
                  onChange={(e) => setCatNotes(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-300 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAddCatalogModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  {editingCatalogProduct ? 'Update Product' : 'Save Product Spec'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Old Opening Stock Modal */}
      {isOpeningStockModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                  📦
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Log Old / Opening Warehouse Stock</h3>
                  <p className="text-xs text-slate-400">Record initial stock to fulfill future customer bills without new mfg order</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpeningStockModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOpeningStock} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">Item / Material Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. HM-HDPE Liner Bags 16x24x300 (Old Stock)"
                  value={openingItemName}
                  onChange={(e) => setOpeningItemName(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-300 mb-1">Category</label>
                  <input
                    type="text"
                    placeholder="e.g. Old Warehouse Stock, HM-HDPE, LDPE"
                    value={openingCategory}
                    onChange={(e) => setOpeningCategory(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-amber-300 outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">Stock Entry Date</label>
                  <input
                    type="date"
                    value={openingDate}
                    onChange={(e) => setOpeningDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white outline-none font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 p-3 bg-slate-950 rounded-xl border border-slate-800">
                <div>
                  <label className="block font-bold text-amber-400 mb-1">Opening Stock (Kg)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 500"
                    value={openingQtyKg}
                    onChange={(e) => setOpeningQtyKg(e.target.value)}
                    className="w-full p-2 bg-slate-900 border border-amber-500/40 rounded-lg text-amber-300 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-300 mb-1">1 Kg = Pcs (Conv)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="e.g. 25"
                    value={openingConvFactor}
                    onChange={(e) => setOpeningConvFactor(e.target.value)}
                    className="w-full p-2 bg-slate-900 border border-slate-800 rounded-lg text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-cyan-400 mb-1">Calculated Pcs</label>
                  <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-cyan-300 font-mono font-bold text-center">
                    {((parseFloat(openingQtyKg) || 0) * (parseFloat(openingConvFactor) || 0)).toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Cost Price Per Kg (Optional)</label>
                <input
                  type="number"
                  placeholder="e.g. 130"
                  value={openingCostRate}
                  onChange={(e) => setOpeningCostRate(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-emerald-400 font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">Batch Notes / Historical Source</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Old stock carried over from previous financial year"
                  value={openingNotes}
                  onChange={(e) => setOpeningNotes(e.target.value)}
                  className="w-full p-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-300 outline-none resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsOpeningStockModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5"
                >
                  <Package className="w-4 h-4 text-slate-950" />
                  <span>Save Opening Stock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert / Repack Stock Modal (Option B) */}
      {isConvertModalOpen && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsConvertModalOpen(false);
          }}
        >
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden text-slate-100 max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">Convert / Repack Stock</h3>
                  <p className="text-[11px] text-slate-400">
                    Convert bulk stock into sellable unit stock with exact yield &amp; landed cost
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConvertModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handlePostStockConversion} className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Source Item (OUT) */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                    1. Source Item (OUT — Bulk / Raw Stock)
                  </span>
                  {convSourceItem && (
                    <span className="text-[11px] font-mono text-slate-400">
                      Available: <strong className="text-emerald-400">{convSourceItem.currentStockBuyUnit} {convSourceItem.defaultBuyUnit || 'kg'}</strong>
                    </span>
                  )}
                </div>

                <select
                  required
                  value={convSourceId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setConvSourceId(id);
                    const found = inventory.find((i) => i.id === id);
                    if (found) {
                      setConvSourceCost(found.costPricePerBuyUnit ? String(found.costPricePerBuyUnit) : '');
                      if (found.currentStockBuyUnit > 0) setConvSourceQty(String(found.currentStockBuyUnit));
                    }
                  }}
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-emerald-500"
                >
                  <option value="">-- Select Source Item --</option>
                  {inventory.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} (Avail: {i.currentStockBuyUnit} {i.defaultBuyUnit || 'kg'})
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Qty to Convert *</label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={convSourceQty}
                      onChange={(e) => setConvSourceQty(e.target.value)}
                      placeholder="e.g. 143.44"
                      className="w-full px-3 py-2 font-mono bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Cost / Unit (₹)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={convSourceCost}
                      onChange={(e) => setConvSourceCost(e.target.value)}
                      placeholder="e.g. 195"
                      className="w-full px-3 py-2 font-mono bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Total Value Out</label>
                    <div className="px-3 py-2 font-mono font-bold bg-slate-900/60 border border-slate-800 rounded-lg text-orange-300">
                      ₹{convTotalValueOut.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Target Item (IN) */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
                    2. Target Item (IN — Sellable Unit SKU)
                  </span>
                  <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setConvTargetMode('existing')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        convTargetMode === 'existing' ? 'bg-cyan-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Existing Item
                    </button>
                    <button
                      type="button"
                      onClick={() => setConvTargetMode('new')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                        convTargetMode === 'new' ? 'bg-cyan-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      + New SKU
                    </button>
                  </div>
                </div>

                {convTargetMode === 'existing' ? (
                  <select
                    required
                    value={convTargetId}
                    onChange={(e) => setConvTargetId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-cyan-500"
                  >
                    <option value="">-- Select Target SKU --</option>
                    {inventory
                      .filter((i) => i.id !== convSourceId)
                      .map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} (Avail: {Math.round(i.currentStockSellUnit)} {i.defaultSellUnit || 'pcs'})
                        </option>
                      ))}
                  </select>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] text-slate-400 mb-1">Target SKU Name *</label>
                      <input
                        type="text"
                        required
                        value={convNewTargetName}
                        onChange={(e) => setConvNewTargetName(e.target.value)}
                        placeholder="e.g. PLASTICS BAG - 11 X 15 X 210G (PCS)"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Category</label>
                      <input
                        type="text"
                        value={convNewTargetCategory}
                        onChange={(e) => setConvNewTargetCategory(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-cyan-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Sell Unit</label>
                      <select
                        value={convNewTargetUnit}
                        onChange={(e) => setConvNewTargetUnit(e.target.value as UnitType)}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-cyan-500"
                      >
                        <option value="pcs">PCS</option>
                        <option value="kg">KG</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Actual Output Qty *</label>
                    <input
                      type="number"
                      step="any"
                      min="1"
                      required
                      value={convTargetQty}
                      onChange={(e) => setConvTargetQty(e.target.value)}
                      placeholder="e.g. 13200"
                      className="w-full px-3 py-2 font-mono bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-cyan-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Packing / Overhead Cost (₹, optional)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={convOverheadCost}
                      onChange={(e) => setConvOverheadCost(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-2 font-mono bg-slate-900 border border-slate-700 rounded-lg text-white outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              </div>

              {/* Live Yield & Landed Cost Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-700/50">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-emerald-300/80 font-bold">
                    Actual Yield
                  </span>
                  <span className="text-base font-extrabold font-mono text-emerald-300">
                    {convActualYield > 0 ? convActualYield.toFixed(2) : '0.00'}{' '}
                    <span className="text-[11px] font-semibold">
                      {(convNewTargetUnit || 'pcs').toUpperCase()}/{(convSourceItem?.defaultBuyUnit || 'kg').toUpperCase()}
                    </span>
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-emerald-300/80 font-bold">
                    Total Landed Value
                  </span>
                  <span className="text-base font-extrabold font-mono text-white">
                    ₹{convTotalLandedValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-emerald-300/80 font-bold">
                    Exact Landed Cost / Unit
                  </span>
                  <span className="text-base font-extrabold font-mono text-cyan-300">
                    ₹{convLandedCostPerUnit.toFixed(2)} / {(convNewTargetUnit || 'pcs').toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Journal Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Conversion Date</label>
                  <input
                    type="date"
                    value={convDate}
                    onChange={(e) => setConvDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Link Purchase Bill # (Optional)</label>
                  <select
                    value={convLinkedBillNo}
                    onChange={(e) => setConvLinkedBillNo(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white outline-none focus:border-emerald-500"
                  >
                    <option value="">-- Optional --</option>
                    {purchaseBillsForLink.map((b) => (
                      <option key={b.id} value={b.billNumber}>
                        #{b.billNumber} · {b.manufacturerName} ({formatCurrency(b.totalCostAmount)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Journal Notes</label>
                <input
                  type="text"
                  value={convNotes}
                  onChange={(e) => setConvNotes(e.target.value)}
                  placeholder="Optional batch / wastage / packing notes"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsConvertModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!convSourceItem || convSourceQtyNum <= 0 || convTargetQtyNum <= 0}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl shadow-md cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                >
                  <Layers className="w-4 h-4" />
                  <span>Post Stock Conversion</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
