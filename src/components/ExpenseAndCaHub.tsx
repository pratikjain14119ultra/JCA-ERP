import React, { useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import { Bill, Expense, ExpenseCategory, PaymentMode, FixedDeposit, Party, CustomerPayment, DocumentAttachment } from '../types';
import { BankReconciliationReport } from './BankReconciliationReport';
import { DocumentCameraModal } from './DocumentCameraModal';
import { formatCurrency, formatDate } from '../utils/formatters';
import { generateExpenseReportPdf } from '../utils/pdfGenerator';
import {
  Calculator,
  ReceiptIndianRupee,
  Plus,
  Building2,
  TrendingUp,
  IndianRupee,
  FileCheck2,
  Truck,
  Users,
  Wrench,
  Zap,
  Download,
  Trash2,
  CheckCircle,
  Briefcase,
  Search,
  Landmark,
  Percent,
  Calendar,
  Layers,
  History,
  Sparkles,
  Bot,
  CheckCircle2,
  ArrowRight,
  Filter,
  Tag,
  HelpCircle,
  RefreshCw,
  SlidersHorizontal,
  Lightbulb,
  PieChart,
  Eye,
  EyeOff,
  X,
  Coffee,
  Clock,
  Check,
  CheckSquare,
  Square,
  AlertTriangle,
  FileSpreadsheet,
  Printer,
  FileText,
  Package,
  Settings,
  Edit3,
  FolderPlus,
  Scale,
  Camera,
  Paperclip,
} from 'lucide-react';

export interface SuggestedExpenseFromBill {
  id: string;
  billId: string;
  billNumber: string;
  date: string;
  suggestedTitle: string;
  suggestedCategory: ExpenseCategory;
  suggestedAmount: number;
  recipientName: string;
  receiptRef: string;
  triggerDescription: string;
  confidencePercent: number;
  matchedRule: string;
}

export const autoCategorizeExpenseText = (text: string): {
  category: ExpenseCategory;
  confidence: number;
  matchedKeyword: string;
  label: string;
} => {
  const lower = text.toLowerCase().trim();
  if (!lower) {
    return { category: 'other', confidence: 0, matchedKeyword: '', label: '' };
  }

  // 1. Transportation & Freight (transport, bilty, lr, delivery, tempo, truck, fare, fuel, etc.)
  if (/\b(transport|freight|bilty|lr|lorry|tempo|truck|driver|rickshaw|delivery|dispatch|roadways|cartage|auto|fare|petrol|fuel|conveyance|cab|bus|vehicle|travel)\b/i.test(lower) || lower.includes('transport')) {
    const match = lower.match(/\b(transport|freight|bilty|lr|lorry|tempo|truck|driver|rickshaw|delivery|dispatch|roadways|cartage|auto|fare|petrol|fuel|conveyance|cab|bus|vehicle|travel)\b/i)?.[0] || 'transport';
    return { category: 'transportation', confidence: 95, matchedKeyword: match, label: 'Transportation & Freight' };
  }

  // 2. Electricity & Utilities (electric, power, dg, generator, diesel, utility, light, etc.)
  if (/\b(electric|electricity|power|utility|dg|generator|diesel|eb bill|meter|water|light|current|voltage|transformer|mseb|bescom|torrent)\b/i.test(lower) || lower.includes('electric')) {
    const match = lower.match(/\b(electric|electricity|power|utility|dg|generator|diesel|eb bill|meter|water|light|current|voltage|transformer)\b/i)?.[0] || 'electric';
    return { category: 'utility', confidence: 94, matchedKeyword: match, label: 'Electricity & Utilities' };
  }

  // 3. Raw Materials & Supplies (raw, polymer, granules, ink, solvent, film, roll, box, carton, etc.)
  if (/\b(raw|raw material|polymer|ld|hm|hdpe|granules|ink|solvent|tape|box|carton|film|roll|plastic|material|supplies|resin|masterbatch|calcium|pouch|polybag)\b/i.test(lower) || lower.includes('raw')) {
    const match = lower.match(/\b(raw|raw material|polymer|ld|hm|hdpe|granules|ink|solvent|tape|box|carton|film|roll|plastic|material|supplies|resin|masterbatch)\b/i)?.[0] || 'raw';
    return { category: 'other', confidence: 90, matchedKeyword: match, label: 'Raw Materials & Supplies' };
  }

  // 4. Staff Salary & Wages (labour, salary, wage, helper, worker, operator, etc.)
  if (/\b(labour|labor|salary|wage|wages|helper|operator|stitching|loading|unloading|packing|worker|staff|cutting|bonus|overtime|advance)\b/i.test(lower)) {
    const match = lower.match(/\b(labour|labor|salary|wage|wages|helper|operator|stitching|loading|unloading|packing|worker|staff|cutting|bonus|overtime)\b/i)?.[0] || 'labour';
    return { category: 'salary', confidence: 92, matchedKeyword: match, label: 'Staff Salary & Wages' };
  }

  // 5. Machinery & Tooling (dye, stereo, cylinder, repair, service, maintenance, spare, hardware, etc.)
  if (/\b(dye|stereo|cylinder|block|machinery|repair|service|maintenance|tooling|spare|part|oiling|greasing|hardware|mechanic|fitting)\b/i.test(lower)) {
    const match = lower.match(/\b(dye|stereo|cylinder|block|machinery|repair|service|maintenance|tooling|spare|part|oiling|greasing|hardware)\b/i)?.[0] || 'maintenance';
    return { category: 'maintenance', confidence: 96, matchedKeyword: match, label: 'Machinery & Tooling' };
  }

  // 6. Office & Admin (office, tea, stationary, courier, xerox, print, post, etc.)
  if (/\b(office|admin|stationary|tea|canteen|courier|software|audit|stamp|paper|toner|file|xerox|print|post|snack|refreshment)\b/i.test(lower)) {
    const match = lower.match(/\b(office|admin|stationary|tea|canteen|courier|software|audit|stamp|paper|toner|file|xerox|print|post|snack)\b/i)?.[0] || 'office';
    return { category: 'office', confidence: 88, matchedKeyword: match, label: 'Office & Admin' };
  }

  // 7. Govt Fees & Taxes (tax, gst, govt, tds, duty, penalty, etc.)
  if (/\b(tax|gst|govt|duty|tds|challan|penalty|license|fee|municipal)\b/i.test(lower)) {
    const match = lower.match(/\b(tax|gst|govt|duty|tds|challan|penalty|license|fee)\b/i)?.[0] || 'tax/govt';
    return { category: 'tax_govt', confidence: 90, matchedKeyword: match, label: 'Govt Fees & Taxes' };
  }

  return { category: 'other', confidence: 0, matchedKeyword: '', label: '' };
};

export const getBillMetadataExpenseSuggestions = (
  bills: Bill[],
  existingExpenses: Expense[]
): SuggestedExpenseFromBill[] => {
  const existingRefs = new Set(existingExpenses.map((e) => e.receiptRef?.toLowerCase()).filter(Boolean));
  const existingTitles = new Set(existingExpenses.map((e) => e.title.toLowerCase()));

  const suggestions: SuggestedExpenseFromBill[] = [];

  bills.forEach((bill) => {
    // 1. Transport Metadata Signal
    if (bill.transportName || bill.lrNumber) {
      const refNo = `LR-${bill.lrNumber || bill.billNumber}`;
      const title = `Freight / Transport Charges (${bill.transportName || 'Roadways'}) - Bill #${bill.billNumber}`;
      
      if (!existingRefs.has(refNo.toLowerCase()) && !existingTitles.has(title.toLowerCase())) {
        suggestions.push({
          id: `sug-transport-${bill.id}`,
          billId: bill.id,
          billNumber: bill.billNumber,
          date: bill.date,
          suggestedTitle: title,
          suggestedCategory: 'transportation',
          suggestedAmount: Math.round(bill.subtotalSale * 0.03) || 1200, // Estimate 3% freight or ₹1200
          recipientName: bill.transportName || 'Shreeji Roadways',
          receiptRef: refNo,
          triggerDescription: `Transport metadata: "${bill.transportName || 'Roadways'}" ${bill.lrNumber ? `(LR #${bill.lrNumber})` : ''}`,
          confidencePercent: 95,
          matchedRule: 'Transport & Bilty Metadata',
        });
      }
    }

    // 2. Dye & Stereo Printing Metadata Signal
    if (bill.stereoDyeCost && bill.stereoDyeCost > 0) {
      const refNo = `DYE-${bill.billNumber}`;
      const title = `Stereo Dye Printing Block - ${bill.customerName} (${bill.dyeCode || 'Dye Tooling'})`;

      if (!existingRefs.has(refNo.toLowerCase()) && !existingTitles.has(title.toLowerCase())) {
        suggestions.push({
          id: `sug-dye-${bill.id}`,
          billId: bill.id,
          billNumber: bill.billNumber,
          date: bill.date,
          suggestedTitle: title,
          suggestedCategory: 'maintenance',
          suggestedAmount: bill.stereoDyeCost,
          recipientName: bill.manufacturerName || 'Polymer Dye Maker',
          receiptRef: refNo,
          triggerDescription: `Stereo Dye cost ${formatCurrency(bill.stereoDyeCost)} recorded on Bill #${bill.billNumber}`,
          confidencePercent: 98,
          matchedRule: 'Stereo Dye / Tooling Costing',
        });
      }
    }

    // 3. Labour & Handling / Job Work Metadata Signal in Notes or Line Items
    const hasLabourMention =
      (bill.notes && /\b(labour|labor|loading|unloading|packing|cutting|wages)\b/i.test(bill.notes)) ||
      bill.items.some((i) => /\b(labour|labor|loading|unloading|packing|cutting|wages)\b/i.test(i.description));

    if (hasLabourMention) {
      const refNo = `LAB-${bill.billNumber}`;
      const title = `Labour & Helper Wages - Bill #${bill.billNumber} (${bill.customerName})`;

      if (!existingRefs.has(refNo.toLowerCase()) && !existingTitles.has(title.toLowerCase())) {
        suggestions.push({
          id: `sug-labour-${bill.id}`,
          billId: bill.id,
          billNumber: bill.billNumber,
          date: bill.date,
          suggestedTitle: title,
          suggestedCategory: 'salary',
          suggestedAmount: 850,
          recipientName: 'Factory Handling Staff',
          receiptRef: refNo,
          triggerDescription: `Bill notes/items contain labour or loading wages keywords`,
          confidencePercent: 90,
          matchedRule: 'Labour & Helpers Keyword Pattern',
        });
      }
    }

    // 4. Raw Materials & Extrusions Metadata Signal in Cost Subtotal
    if (bill.subtotalCost > 10000) {
      const refNo = `RM-${bill.billNumber}`;
      const title = `Polymer Extrusion Raw Material - ${bill.manufacturerName}`;

      if (!existingRefs.has(refNo.toLowerCase()) && !existingTitles.has(title.toLowerCase())) {
        suggestions.push({
          id: `sug-rm-${bill.id}`,
          billId: bill.id,
          billNumber: bill.billNumber,
          date: bill.date,
          suggestedTitle: title,
          suggestedCategory: 'other',
          suggestedAmount: bill.subtotalCost,
          recipientName: bill.manufacturerName,
          receiptRef: refNo,
          triggerDescription: `Manufacturer Costing ${formatCurrency(bill.subtotalCost)} for Extrusion Film Stock`,
          confidencePercent: 88,
          matchedRule: 'Extrusion Material Costing',
        });
      }
    }
  });

  return suggestions;
};

export interface MfgCostVariableLog {
  id: string;
  date: string;
  materialName: string;
  rawMaterialRateKg: number;
  printingCostPerThousand: number;
  wastagePercent: number;
  manufacturerName?: string;
  effectiveFrom: string;
  notes?: string;
}

interface CategorySpendingItem {
  category: ExpenseCategory;
  label: string;
  amount: number;
  percentage: number;
  count: number;
  color: string;
  icon: React.ElementType;
}

export const CategorySpendingSection: React.FC<{
  expenses: Expense[];
  activeCategoryFilter: string;
  onSelectCategoryFilter: (cat: string) => void;
}> = ({ expenses, activeCategoryFilter, onSelectCategoryFilter }) => {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [hiddenCategories, setHiddenCategories] = useState<Set<string>>(new Set());

  const toggleCategoryVisibility = (cat: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setHiddenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) {
        next.delete(cat);
      } else {
        next.add(cat);
      }
      return next;
    });
  };

  const resetHiddenCategories = () => {
    setHiddenCategories(new Set());
  };

  const totalExpenses = useMemo(() => expenses.reduce((sum, e) => sum + e.amount, 0), [expenses]);

  const categoryConfigs: { category: ExpenseCategory; label: string; color: string; icon: any }[] = useMemo(() => [
    { category: 'transportation', label: 'Transportation & Freight', color: '#6366F1', icon: Truck },
    { category: 'salary', label: 'Staff Salary & Wages', color: '#10B981', icon: Users },
    { category: 'utility', label: 'Electricity & Utilities', color: '#F59E0B', icon: Zap },
    { category: 'maintenance', label: 'Machinery & Tooling', color: '#8B5CF6', icon: Wrench },
    { category: 'office', label: 'Office & Admin', color: '#3B82F6', icon: Building2 },
    { category: 'tax_govt', label: 'Govt Fees & Taxes', color: '#EF4444', icon: Landmark },
    { category: 'other', label: 'Raw Materials & Supplies', color: '#64748B', icon: Briefcase },
  ], []);

  const categoryData: CategorySpendingItem[] = useMemo(() => {
    return categoryConfigs.map((cfg) => {
      const filtered = expenses.filter((e) => e.category === cfg.category);
      const amount = filtered.reduce((sum, e) => sum + e.amount, 0);
      const count = filtered.length;
      const percentage = totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0;
      return {
        ...cfg,
        amount,
        percentage,
        count,
      };
    });
  }, [expenses, totalExpenses, categoryConfigs]);

  const activeData = useMemo(() => {
    const list = categoryData.filter((d) => d.amount > 0 || d.count > 0);
    return list.sort((a, b) => b.amount - a.amount);
  }, [categoryData]);

  // Categories currently visible in the pie chart
  const visibleData = useMemo(() => {
    return activeData.filter((d) => !hiddenCategories.has(d.category));
  }, [activeData, hiddenCategories]);

  const visibleTotal = useMemo(() => {
    return visibleData.reduce((sum, d) => sum + d.amount, 0);
  }, [visibleData]);

  // Recalculate percentage relative to visible total so pie adds up cleanly
  const visibleDataForPie = useMemo(() => {
    return visibleData.map((d) => ({
      ...d,
      visiblePercentage: visibleTotal > 0 ? (d.amount / visibleTotal) * 100 : 0,
    }));
  }, [visibleData, visibleTotal]);

  const topCategory = activeData.length > 0 ? activeData[0] : null;

  // D3 Pie Setup
  const width = 240;
  const height = 240;
  const radius = Math.min(width, height) / 2 - 12;
  const innerRadius = radius * 0.58;

  const pieGenerator = useMemo(() => {
    return d3
      .pie<CategorySpendingItem & { visiblePercentage?: number }>()
      .value((d) => d.amount)
      .sort(null)
      .padAngle(0.025);
  }, []);

  const slices = useMemo(() => {
    return pieGenerator(visibleDataForPie);
  }, [pieGenerator, visibleDataForPie]);

  const defaultArc = useMemo(() => {
    return d3
      .arc<d3.PieArcDatum<CategorySpendingItem & { visiblePercentage?: number }>>()
      .innerRadius(innerRadius)
      .outerRadius(radius)
      .cornerRadius(4);
  }, [innerRadius, radius]);

  const expandedArc = useMemo(() => {
    return d3
      .arc<d3.PieArcDatum<CategorySpendingItem & { visiblePercentage?: number }>>()
      .innerRadius(innerRadius - 3)
      .outerRadius(radius + 7)
      .cornerRadius(6);
  }, [innerRadius, radius]);

  const currentHighlightedCat = hoveredCategory || (activeCategoryFilter !== 'all' ? activeCategoryFilter : null);
  const highlightedItem = currentHighlightedCat
    ? activeData.find((d) => d.category === currentHighlightedCat)
    : null;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <PieChart className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
              <span>Category Spending Breakdown</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 uppercase">
                Interactive D3 Pie
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Visual allocation of operating expenses • Click legend items below to toggle pie categories
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {hiddenCategories.size > 0 && (
            <button
              type="button"
              onClick={resetHiddenCategories}
              className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
              title="Unhide all categories in D3 pie chart"
            >
              <Eye className="w-3.5 h-3.5 text-indigo-600" />
              <span>Show All ({hiddenCategories.size} hidden)</span>
            </button>
          )}

          {activeCategoryFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectCategoryFilter('all')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-all border border-indigo-200/60 cursor-pointer flex items-center gap-1"
            >
              <span>Clear Filter</span>
            </button>
          )}
        </div>
      </div>

      {totalExpenses === 0 ? (
        <div className="py-8 text-center text-slate-400 text-xs italic">
          No expenses logged yet. Add expenses or record suggestions to render the D3 category pie chart.
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* D3 Pie Chart Graphic */}
            <div className="lg:col-span-5 flex flex-col items-center justify-center relative">
              <div className="relative">
                {visibleData.length === 0 ? (
                  <div className="w-[240px] h-[240px] rounded-full border-2 border-dashed border-slate-200 flex flex-col items-center justify-center p-6 text-center">
                    <EyeOff className="w-8 h-8 text-slate-300 mb-2" />
                    <p className="text-xs font-bold text-slate-600">All Categories Hidden</p>
                    <button
                      type="button"
                      onClick={resetHiddenCategories}
                      className="mt-2 text-[11px] font-extrabold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 px-3 py-1 rounded-lg border border-indigo-200 cursor-pointer"
                    >
                      Reset Legend
                    </button>
                  </div>
                ) : (
                  <>
                    <svg width={width} height={height} className="overflow-visible">
                      <g transform={`translate(${width / 2}, ${height / 2})`}>
                        {slices.map((slice, idx) => {
                          const isHovered = slice.data.category === currentHighlightedCat;
                          const pathD = isHovered ? expandedArc(slice) : defaultArc(slice);
                          return (
                            <path
                              key={slice.data.category || idx}
                              d={pathD || ''}
                              fill={slice.data.color}
                              className="transition-all duration-200 cursor-pointer stroke-white stroke-2 hover:opacity-90"
                              onMouseEnter={() => setHoveredCategory(slice.data.category)}
                              onMouseLeave={() => setHoveredCategory(null)}
                              onClick={() => onSelectCategoryFilter(slice.data.category)}
                            />
                          );
                        })}
                      </g>
                    </svg>

                    {/* Donut Center Display */}
                    <div
                      className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center p-4"
                      style={{ width, height }}
                    >
                      {highlightedItem ? (
                        <>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate max-w-[130px]">
                            {highlightedItem.label}
                          </span>
                          <span className="text-base font-black text-slate-900 mt-0.5">
                            {formatCurrency(highlightedItem.amount)}
                          </span>
                          <span className="text-[11px] font-extrabold text-indigo-600 mt-0.5">
                            {highlightedItem.percentage.toFixed(1)}% of total
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Visible Spending
                          </span>
                          <span className="text-base font-black text-slate-900 mt-0.5">
                            {formatCurrency(visibleTotal)}
                          </span>
                          <span className="text-[11px] font-bold text-slate-500 mt-0.5">
                            {visibleData.length} of {activeData.length} Shown
                          </span>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>

              <p className="text-[11px] text-slate-400 mt-2 font-medium text-center">
                Hover slice to inspect • Click slice to filter table
              </p>
            </div>

            {/* Category Breakdown Progress Grid */}
            <div className="lg:col-span-7 space-y-3">
              {topCategory && (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="p-2 rounded-lg text-white"
                      style={{ backgroundColor: topCategory.color }}
                    >
                      <topCategory.icon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">
                        Highest Allocation
                      </span>
                      <div className="text-xs font-bold text-slate-900 mt-0.5">
                        {topCategory.label} ({topCategory.percentage.toFixed(1)}% of total expense)
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-slate-900">
                      {formatCurrency(topCategory.amount)}
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500">
                      {topCategory.count} vouchers
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                {activeData.map((item) => {
                  const isSelected = activeCategoryFilter === item.category;
                  const isHovered = hoveredCategory === item.category;
                  const isHidden = hiddenCategories.has(item.category);

                  return (
                    <div
                      key={item.category}
                      onClick={() => onSelectCategoryFilter(item.category)}
                      onMouseEnter={() => setHoveredCategory(item.category)}
                      onMouseLeave={() => setHoveredCategory(null)}
                      className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isHidden
                          ? 'bg-slate-50/70 border-slate-200 opacity-60'
                          : isSelected
                          ? 'bg-indigo-50/80 border-indigo-300 shadow-xs'
                          : isHovered
                          ? 'bg-slate-50 border-slate-300'
                          : 'bg-white border-slate-200/80 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div
                          className="w-3 h-3 rounded-full shrink-0 transition-colors"
                          style={{ backgroundColor: isHidden ? '#CBD5E1' : item.color }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-bold truncate ${isHidden ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                              {item.label}
                            </span>
                            <span className="text-xs font-extrabold text-slate-900">
                              {formatCurrency(item.amount)}
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-1 overflow-hidden flex">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${Math.max(item.percentage, 2)}%`,
                                backgroundColor: isHidden ? '#94A3B8' : item.color,
                                opacity: isHidden ? 0.3 : 1,
                              }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right w-12">
                          <span className="text-xs font-bold text-slate-700">
                            {item.percentage.toFixed(1)}%
                          </span>
                          <div className="text-[10px] text-slate-400">
                            {item.count} vchs
                          </div>
                        </div>

                        {/* Interactive toggle eye button */}
                        <button
                          type="button"
                          onClick={(e) => toggleCategoryVisibility(item.category, e)}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            isHidden
                              ? 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-200'
                              : 'bg-white text-slate-500 border-slate-200 hover:text-indigo-600 hover:border-indigo-200'
                          }`}
                          title={isHidden ? `Click to reveal in D3 pie chart` : `Click to hide from D3 pie chart`}
                        >
                          {isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* INTERACTIVE LEGEND TOGGLE BAR */}
          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-indigo-600" />
                <span className="text-xs font-extrabold text-slate-800">Interactive Legend</span>
                <span className="text-[10px] font-medium text-slate-500">
                  (Toggle items to show/hide from D3 chart)
                </span>
              </div>
              {hiddenCategories.size > 0 && (
                <button
                  type="button"
                  onClick={resetHiddenCategories}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                >
                  Reset Legend ({hiddenCategories.size} hidden)
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {activeData.map((item) => {
                const isHidden = hiddenCategories.has(item.category);
                return (
                  <button
                    key={`legend-${item.category}`}
                    type="button"
                    onClick={(e) => toggleCategoryVisibility(item.category, e)}
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-all flex items-center gap-2 cursor-pointer ${
                      isHidden
                        ? 'bg-slate-100 text-slate-400 border-slate-200 line-through opacity-70 hover:bg-slate-200/80'
                        : 'bg-white text-slate-800 border-slate-200/90 shadow-2xs hover:border-indigo-300 hover:bg-indigo-50/30'
                    }`}
                    title={isHidden ? `Click to show ${item.label}` : `Click to hide ${item.label}`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: isHidden ? '#CBD5E1' : item.color }}
                    />
                    <span>{item.label}</span>
                    <span className="text-[10px] font-semibold text-slate-400 ml-0.5">
                      ({formatCurrency(item.amount)})
                    </span>
                    {isHidden ? (
                      <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0 ml-1" />
                    ) : (
                      <Eye className="w-3.5 h-3.5 text-indigo-500 shrink-0 ml-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export interface CustomCategory {
  id: ExpenseCategory;
  label: string;
  shortLabel: string;
  iconName: string;
  activeClass: string;
  isCustom?: boolean;
  description?: string;
}

const DEFAULT_CATEGORIES: CustomCategory[] = [
  { id: 'transportation', label: 'Transport & Freight', shortLabel: 'Transport', iconName: 'Truck', activeClass: 'bg-indigo-600 text-white border-indigo-600 shadow-xs', isCustom: false, description: 'Bilty, freight, tempo, lorry, and local delivery charges' },
  { id: 'utility', label: 'Electricity & Utilities', shortLabel: 'Utilities', iconName: 'Zap', activeClass: 'bg-amber-600 text-white border-amber-600 shadow-xs', isCustom: false, description: 'Power bills, water supply, factory internet, and gas' },
  { id: 'other', label: 'Raw Materials & Supplies', shortLabel: 'Raw Materials', iconName: 'Package', activeClass: 'bg-blue-600 text-white border-blue-600 shadow-xs', isCustom: false, description: 'Polymer granules, masterbatch, packaging film, and consumables' },
  { id: 'salary', label: 'Staff Salary & Wages', shortLabel: 'Salary & Wages', iconName: 'Users', activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs', isCustom: false, description: 'Monthly operator salary, daily helper wages, and overtime' },
  { id: 'maintenance', label: 'Machine Servicing & Tooling', shortLabel: 'Servicing', iconName: 'Wrench', activeClass: 'bg-purple-600 text-white border-purple-600 shadow-xs', isCustom: false, description: 'Extruder spares, dye block tooling, oil, and machine repairs' },
  { id: 'office', label: 'Office & Admin', shortLabel: 'Office & Admin', iconName: 'Briefcase', activeClass: 'bg-slate-800 text-white border-slate-800 shadow-xs', isCustom: false, description: 'Stationery, xerox, tea/refreshments, software, and postal courier' },
  { id: 'tax_govt', label: 'Govt Fees & Taxes', shortLabel: 'Govt Fees', iconName: 'Landmark', activeClass: 'bg-rose-600 text-white border-rose-600 shadow-xs', isCustom: false, description: 'GPCB clearances, GST filing fees, trade licenses, and municipal tax' },
];

const renderCategoryIcon = (iconName?: string, className: string = "w-4 h-4") => {
  switch (iconName) {
    case 'Truck': return <Truck className={className} />;
    case 'Zap': return <Zap className={className} />;
    case 'Package': return <Package className={className} />;
    case 'Users': return <Users className={className} />;
    case 'Wrench': return <Wrench className={className} />;
    case 'Briefcase': return <Briefcase className={className} />;
    case 'Landmark': return <Landmark className={className} />;
    case 'IndianRupee':
    case 'DollarSign': return <IndianRupee className={className} />;
    case 'Coffee': return <Coffee className={className} />;
    case 'Sparkles': return <Sparkles className={className} />;
    case 'Layers': return <Layers className={className} />;
    case 'Tag':
    default:
      return <Tag className={className} />;
  }
};

interface MonthlyProfitTrendProps {
  bills: Bill[];
  expenses: Expense[];
}

export const MonthlyProfitTrendSection: React.FC<MonthlyProfitTrendProps> = ({ bills, expenses }) => {
  const [chartView, setChartView] = useState<'composed' | 'area' | 'margin'>('composed');
  const [monthsCount, setMonthsCount] = useState<6 | 12>(6);

  const trendData = useMemo(() => {
    let baseDate = new Date();
    if (bills.length > 0) {
      const timestamps = bills
        .map((b) => new Date(b.date).getTime())
        .filter((t) => !isNaN(t) && t > 0);
      if (timestamps.length > 0) {
        const maxTs = Math.max(...timestamps);
        baseDate = new Date(maxTs);
      }
    }

    const monthsList: Array<{
      key: string;
      label: string;
      shortLabel: string;
      sales: number;
      cogs: number;
      expenses: number;
      totalCost: number;
      grossProfit: number;
      netProfit: number;
      netProfitMargin: number;
      billCount: number;
      expenseCount: number;
    }> = [];

    const baseYear = baseDate.getFullYear();
    const baseMonth = baseDate.getMonth();

    for (let i = monthsCount - 1; i >= 0; i--) {
      const d = new Date(baseYear, baseMonth - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;
      const key = `${y}-${String(m).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
      const shortLabel = d.toLocaleDateString('en-IN', { month: 'short' });

      monthsList.push({
        key,
        label,
        shortLabel,
        sales: 0,
        cogs: 0,
        expenses: 0,
        totalCost: 0,
        grossProfit: 0,
        netProfit: 0,
        netProfitMargin: 0,
        billCount: 0,
        expenseCount: 0,
      });
    }

    const monthMap = new Map(monthsList.map((m) => [m.key, m]));

    bills.forEach((b) => {
      if (!b.date) return;
      const d = new Date(b.date);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const item = monthMap.get(key);
      if (item) {
        item.sales += b.totalSaleAmount || 0;
        item.cogs += b.totalCostAmount || 0;
        item.billCount += 1;
      }
    });

    expenses.forEach((e) => {
      if (!e.date) return;
      const d = new Date(e.date);
      if (isNaN(d.getTime())) return;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const item = monthMap.get(key);
      if (item) {
        item.expenses += e.amount || 0;
        item.expenseCount += 1;
      }
    });

    monthsList.forEach((m) => {
      m.totalCost = m.cogs + m.expenses;
      m.grossProfit = m.sales - m.cogs;
      m.netProfit = m.sales - m.totalCost;
      m.netProfitMargin = m.sales > 0 ? (m.netProfit / m.sales) * 100 : 0;
    });

    return monthsList;
  }, [bills, expenses, monthsCount]);

  const stats = useMemo(() => {
    const totalSales = trendData.reduce((sum, m) => sum + m.sales, 0);
    const totalCogs = trendData.reduce((sum, m) => sum + m.cogs, 0);
    const totalExpenses = trendData.reduce((sum, m) => sum + m.expenses, 0);
    const totalCost = totalCogs + totalExpenses;
    const netProfit = totalSales - totalCost;
    const avgProfit = trendData.length > 0 ? netProfit / trendData.length : 0;
    const overallMargin = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;
    const totalBills = trendData.reduce((sum, m) => sum + m.billCount, 0);

    let highestSalesMonth = trendData[0];
    let highestProfitMonth = trendData[0];

    trendData.forEach((m) => {
      if ((m.sales || 0) > (highestSalesMonth?.sales || 0)) highestSalesMonth = m;
      if ((m.netProfit || 0) > (highestProfitMonth?.netProfit || 0)) highestProfitMonth = m;
    });

    return {
      totalSales,
      totalCogs,
      totalExpenses,
      totalCost,
      netProfit,
      avgProfit,
      overallMargin,
      totalBills,
      highestSalesMonth,
      highestProfitMonth,
    };
  }, [trendData]);

  const CustomTooltipContent = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const d = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-700 shadow-2xl text-xs space-y-2 min-w-[230px]">
          <div className="font-extrabold text-sm border-b border-slate-800 pb-1.5 flex items-center justify-between">
            <span>{d.label}</span>
            <span className="text-[10px] text-indigo-300 bg-indigo-950 px-2 py-0.5 rounded border border-indigo-800 font-mono">
              {d.billCount} Bills | {d.expenseCount} Exp
            </span>
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between text-indigo-300">
              <span>Sales Turnover:</span>
              <strong className="font-bold text-indigo-200">{formatCurrency(d.sales)}</strong>
            </div>
            <div className="flex items-center justify-between text-purple-300">
              <span>Mfg COGS (Direct):</span>
              <strong>{formatCurrency(d.cogs)}</strong>
            </div>
            <div className="flex items-center justify-between text-amber-300">
              <span>Operating Expenses:</span>
              <strong>{formatCurrency(d.expenses)}</strong>
            </div>
            <div className="flex items-center justify-between text-rose-300 border-t border-slate-800 pt-1">
              <span>Total Cost (COGS + Exp):</span>
              <strong>{formatCurrency(d.totalCost)}</strong>
            </div>
            <div className="flex items-center justify-between text-emerald-400 font-black border-t border-slate-800 pt-1 text-xs">
              <span>Net Profit:</span>
              <span>{formatCurrency(d.netProfit)}</span>
            </div>
            <div className="flex items-center justify-between text-emerald-300 font-bold">
              <span>Net Margin %:</span>
              <span>{d.netProfitMargin.toFixed(1)}%</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 font-bold">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-slate-900 tracking-tight">
                Monthly Profit & Sales vs Cost Trend Analysis
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Visualizing total sales, manufacturing COGS, operating expenses & net profit margins over the last {monthsCount} months.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMonthsCount(6)}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                monthsCount === 6 ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 6 Months
            </button>
            <button
              type="button"
              onClick={() => setMonthsCount(12)}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                monthsCount === 12 ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Last 12 Months
            </button>
          </div>

          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setChartView('composed')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                chartView === 'composed' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sales vs Cost Bar
            </button>
            <button
              type="button"
              onClick={() => setChartView('area')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                chartView === 'area' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Area Breakdown
            </button>
            <button
              type="button"
              onClick={() => setChartView('margin')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                chartView === 'margin' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Margin % Curve
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            {monthsCount}-Month Sales Turnover
          </div>
          <div className="text-xl font-black text-indigo-900 mt-1">
            {formatCurrency(stats.totalSales)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Across {stats.totalBills} bills logged
          </div>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            {monthsCount}-Month Combined Cost
          </div>
          <div className="text-xl font-black text-rose-700 mt-1">
            {formatCurrency(stats.totalCost)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 flex items-center justify-between">
            <span>COGS: {formatCurrency(stats.totalCogs)}</span>
            <span>Exp: {formatCurrency(stats.totalExpenses)}</span>
          </div>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Net Business Profit ({monthsCount}M)
          </div>
          <div className={`text-xl font-black mt-1 ${stats.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatCurrency(stats.netProfit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Avg {formatCurrency(stats.avgProfit)} / month
          </div>
        </div>

        <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Overall Net Profit Margin
          </div>
          <div className={`text-xl font-black mt-1 ${stats.overallMargin >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {stats.overallMargin.toFixed(2)}%
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5 truncate">
            Top Month: <strong className="text-slate-800">{stats.highestProfitMonth?.label || '-'}</strong>
          </div>
        </div>
      </div>

      <div className="bg-slate-900/95 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 shadow-inner">
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            {chartView === 'composed' ? (
              <ComposedChart data={trendData} margin={{ top: 15, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.6} />
                <XAxis dataKey="shortLabel" stroke="#94a3b8" tick={{ fontSize: 11, fontWeight: 700 }} />
                <YAxis yAxisId="left" stroke="#94a3b8" tick={{ fontSize: 10 }} tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`} />
                <YAxis yAxisId="right" orientation="right" stroke="#10b981" tick={{ fontSize: 10 }} tickFormatter={(val) => `${val.toFixed(0)}%`} />
                <Tooltip content={<CustomTooltipContent />} />
                <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontWeight: 600 }} />
                <Bar yAxisId="left" dataKey="sales" name="Sales Turnover (₹)" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar yAxisId="left" dataKey="totalCost" name="Total Combined Costs (₹)" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Line yAxisId="left" type="monotone" dataKey="netProfit" name="Net Profit (₹)" stroke="#10b981" strokeWidth={3} dot={{ r: 5, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }} />
                <Line yAxisId="right" type="monotone" dataKey="netProfitMargin" name="Net Margin %" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 4" dot={{ r: 4, fill: '#f59e0b' }} />
              </ComposedChart>
            ) : chartView === 'area' ? (
              <AreaChart data={trendData} margin={{ top: 15, right: 20, left: 10, bottom: 5 }}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorCosts" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.6} />
                <XAxis dataKey="shortLabel" stroke="#94a3b8" tick={{ fontSize: 11, fontWeight: 700 }} />
                <YAxis stroke="#94a3b8" tick={{ fontSize: 10 }} tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`} />
                <Tooltip content={<CustomTooltipContent />} />
                <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontWeight: 600 }} />
                <Area type="monotone" dataKey="sales" name="Sales Turnover (₹)" stroke="#6366f1" fillOpacity={1} fill="url(#colorSales)" />
                <Area type="monotone" dataKey="totalCost" name="Total Combined Costs (₹)" stroke="#f43f5e" fillOpacity={1} fill="url(#colorCosts)" />
                <Area type="monotone" dataKey="netProfit" name="Net Profit (₹)" stroke="#10b981" fillOpacity={1} fill="url(#colorProfit)" />
              </AreaChart>
            ) : (
              <ComposedChart data={trendData} margin={{ top: 15, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.6} />
                <XAxis dataKey="shortLabel" stroke="#94a3b8" tick={{ fontSize: 11, fontWeight: 700 }} />
                <YAxis stroke="#10b981" tick={{ fontSize: 10 }} tickFormatter={(val) => `${val.toFixed(0)}%`} />
                <Tooltip content={<CustomTooltipContent />} />
                <Legend wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontWeight: 600 }} />
                <Line type="monotone" dataKey="netProfitMargin" name="Net Margin %" stroke="#10b981" strokeWidth={3} dot={{ r: 6, fill: '#10b981', strokeWidth: 2, stroke: '#fff' }} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-800 flex items-center justify-between">
          <span>Month-by-Month Financial Trend Breakdown ({monthsCount} Months)</span>
          <span className="text-[11px] font-normal text-slate-500">Live aggregated from bill registers & expense vouchers</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-extrabold border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Month</th>
                <th className="py-2.5 px-3">Bills / Exp</th>
                <th className="py-2.5 px-3 text-right">Sales Turnover</th>
                <th className="py-2.5 px-3 text-right">Mfg COGS</th>
                <th className="py-2.5 px-3 text-right">Operating Exp</th>
                <th className="py-2.5 px-3 text-right">Total Cost</th>
                <th className="py-2.5 px-3 text-right">Net Profit</th>
                <th className="py-2.5 px-3 text-right">Margin %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {trendData.map((m) => {
                const isTopProfit = m.key === stats.highestProfitMonth?.key && m.netProfit > 0;
                const isTopSales = m.key === stats.highestSalesMonth?.key && m.sales > 0;

                return (
                  <tr key={m.key} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{m.label}</span>
                      {isTopProfit && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Highest Profit
                        </span>
                      )}
                      {isTopSales && !isTopProfit && (
                        <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                          Highest Sales
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-500">
                      {m.billCount} bills / {m.expenseCount} exp
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-indigo-900">
                      {formatCurrency(m.sales)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-slate-600">
                      {formatCurrency(m.cogs)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-amber-700">
                      {formatCurrency(m.expenses)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-rose-700">
                      {formatCurrency(m.totalCost)}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-extrabold ${m.netProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {formatCurrency(m.netProfit)}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-bold ${m.netProfitMargin >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {m.netProfitMargin.toFixed(1)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface Props {
  bills: Bill[];
  expenses: Expense[];
  fixedDeposits?: FixedDeposit[];
  parties?: Party[];
  onAddExpense: (expense: Expense) => void;
  onUpdateExpense?: (expense: Expense) => void;
  onDeleteExpense: (id: string) => void;
  onAddFixedDeposit?: (fd: FixedDeposit) => void;
  onDeleteFixedDeposit?: (id: string) => void;
  onAddCustomerPayment?: (billId: string, payment: Omit<CustomerPayment, 'id'>) => void;
}

export const ExpenseAndCaHub: React.FC<Props> = ({
  bills,
  expenses,
  fixedDeposits = [],
  parties = [],
  onAddExpense,
  onUpdateExpense,
  onDeleteExpense,
  onAddFixedDeposit,
  onDeleteFixedDeposit,
  onAddCustomerPayment,
}) => {
  const [activeTab, setActiveTab] = useState<'expenses' | 'pnl' | 'balancesheet' | 'gst' | 'fds' | 'costVariables' | 'bankReconciliation'>('expenses');
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [isAddFdOpen, setIsAddFdOpen] = useState(false);

  // Scanner & Attachment State for Expenses
  const [expenseAttachments, setExpenseAttachments] = useState<DocumentAttachment[]>([]);
  const [isScanModalOpen, setIsScanModalOpen] = useState<boolean>(false);
  const [scanTargetExpense, setScanTargetExpense] = useState<Expense | null>(null);
  const [viewingAttachment, setViewingAttachment] = useState<DocumentAttachment | null>(null);

  // Inline Expense Editing State
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [inlineAmount, setInlineAmount] = useState<number | ''>('');
  const [inlineCategory, setInlineCategory] = useState<ExpenseCategory>('other');
  const [inlineNotes, setInlineNotes] = useState<string>('');

  const handleStartInlineEdit = (exp: Expense) => {
    setEditingExpenseId(exp.id);
    setInlineAmount(exp.amount);
    setInlineCategory(exp.category);
    setInlineNotes(exp.notes || '');
  };

  const handleCancelInlineEdit = () => {
    setEditingExpenseId(null);
    setInlineAmount('');
    setInlineCategory('other');
    setInlineNotes('');
  };

  const handleSaveInlineEdit = (exp: Expense) => {
    if (inlineAmount === '' || isNaN(Number(inlineAmount)) || Number(inlineAmount) <= 0) {
      return;
    }

    const newAmount = Number(inlineAmount);
    const newCategory = inlineCategory;

    const updatedGstAmount = exp.isGstDeductible && exp.gstRate
      ? (newAmount * exp.gstRate) / 100
      : exp.gstAmount;

    const updatedExpense: Expense = {
      ...exp,
      amount: newAmount,
      category: newCategory,
      notes: inlineNotes.trim(),
      gstAmount: updatedGstAmount,
    };

    if (onUpdateExpense) {
      onUpdateExpense(updatedExpense);
    }

    handleCancelInlineEdit();
  };

  // Custom Categories State & LocalStorage Persistence
  const [categories, setCategories] = useState<CustomCategory[]>(() => {
    try {
      const saved = localStorage.getItem('jpack_custom_expense_categories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error(e);
    }
    return DEFAULT_CATEGORIES;
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('jpack_custom_expense_categories', JSON.stringify(categories));
    } catch (e) {
      console.error(e);
    }
  }, [categories]);

  // Category Settings Modal State
  const [isCategorySettingsOpen, setIsCategorySettingsOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catFormLabel, setCatFormLabel] = useState('');
  const [catFormShortLabel, setCatFormShortLabel] = useState('');
  const [catFormIcon, setCatFormIcon] = useState('Tag');
  const [catFormDescription, setCatFormDescription] = useState('');
  const [catFormColorClass, setCatFormColorClass] = useState('bg-indigo-600 text-white border-indigo-600 shadow-xs');
  const [catSettingsSearch, setCatSettingsSearch] = useState('');
  const [catSuccessToast, setCatSuccessToast] = useState<string | null>(null);
  const [deletingCat, setDeletingCat] = useState<CustomCategory | null>(null);

  // Category Handlers
  const handleStartAddCategory = () => {
    setEditingCatId(null);
    setCatFormLabel('');
    setCatFormShortLabel('');
    setCatFormIcon('Tag');
    setCatFormDescription('');
    setCatFormColorClass('bg-indigo-600 text-white border-indigo-600 shadow-xs');
  };

  const handleStartEditCategory = (cat: CustomCategory) => {
    setEditingCatId(cat.id);
    setCatFormLabel(cat.label);
    setCatFormShortLabel(cat.shortLabel);
    setCatFormIcon(cat.iconName || 'Tag');
    setCatFormDescription(cat.description || '');
    setCatFormColorClass(cat.activeClass || 'bg-indigo-600 text-white border-indigo-600 shadow-xs');
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catFormLabel.trim()) return;

    const cleanLabel = catFormLabel.trim();
    const cleanShort = catFormShortLabel.trim() || cleanLabel.slice(0, 15);

    if (editingCatId) {
      setCategories((prev) =>
        prev.map((c) =>
          c.id === editingCatId
            ? {
                ...c,
                label: cleanLabel,
                shortLabel: cleanShort,
                iconName: catFormIcon,
                description: catFormDescription.trim() || undefined,
                activeClass: catFormColorClass,
              }
            : c
        )
      );
      setCatSuccessToast(`Updated category "${cleanLabel}" successfully!`);
    } else {
      const newId = `cat_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const newCat: CustomCategory = {
        id: newId,
        label: cleanLabel,
        shortLabel: cleanShort,
        iconName: catFormIcon,
        activeClass: catFormColorClass,
        isCustom: true,
        description: catFormDescription.trim() || undefined,
      };
      setCategories((prev) => [...prev, newCat]);
      setCatSuccessToast(`Added new custom category "${cleanLabel}"!`);
    }

    handleStartAddCategory();
    setTimeout(() => setCatSuccessToast(null), 3500);
  };

  const handleConfirmDeleteCategory = (cat: CustomCategory) => {
    setDeletingCat(cat);
  };

  const handleExecuteDeleteCategory = () => {
    if (!deletingCat) return;

    setCategories((prev) => prev.filter((c) => c.id !== deletingCat.id));
    setSelectedMultiCategories((prev) => prev.filter((c) => c !== deletingCat.id));

    setCatSuccessToast(`Removed category "${deletingCat.label}".`);
    setDeletingCat(null);
    setTimeout(() => setCatSuccessToast(null), 3500);
  };

  const handleResetCategoriesToDefault = () => {
    setCategories(DEFAULT_CATEGORIES);
    setCatSuccessToast('Reset all categories to factory defaults.');
    setTimeout(() => setCatSuccessToast(null), 3500);
  };

  // Simplified Quick Add Cash Form State
  const [isSimplifiedQuickAddOpen, setIsSimplifiedQuickAddOpen] = useState(false);
  const [simplifiedAmount, setSimplifiedAmount] = useState<number | ''>('');
  const [simplifiedCategory, setSimplifiedCategory] = useState<ExpenseCategory>('other');
  const [simplifiedDate, setSimplifiedDate] = useState(new Date().toISOString().split('T')[0]);
  const [simplifiedNotes, setSimplifiedNotes] = useState<string>('');
  const [simplifiedSuccessMsg, setSimplifiedSuccessMsg] = useState<string | null>(null);

  // GST Summary Report FY Filter State
  const [gstFyFilter, setGstFyFilter] = useState<'current_fy' | 'prev_fy' | 'all'>('current_fy');

  const [expenseSearch, setExpenseSearch] = useState('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const handleApplyDatePreset = (preset: 'today' | 'this_week' | 'this_month' | 'last_30' | 'this_fy' | 'clear') => {
    const now = new Date();
    const formatYMD = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    if (preset === 'today') {
      const todayStr = formatYMD(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'this_week') {
      const dayOfWeek = now.getDay();
      const startOfWeek = new Date(now);
      startOfWeek.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
      setStartDate(formatYMD(startOfWeek));
      setEndDate(formatYMD(now));
    } else if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(formatYMD(firstDay));
      setEndDate(formatYMD(now));
    } else if (preset === 'last_30') {
      const past30 = new Date(now);
      past30.setDate(now.getDate() - 30);
      setStartDate(formatYMD(past30));
      setEndDate(formatYMD(now));
    } else if (preset === 'this_fy') {
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth();
      const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
      const fyStartDate = new Date(fyStartYear, 3, 1);
      const fyEndDate = new Date(fyStartYear + 1, 2, 31);
      setStartDate(formatYMD(fyStartDate));
      setEndDate(formatYMD(fyEndDate));
    } else if (preset === 'clear') {
      setStartDate('');
      setEndDate('');
    }
  };
  const [selectedMultiCategories, setSelectedMultiCategories] = useState<ExpenseCategory[]>([]);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState<boolean>(false);

  const multiCategoryFilterList = useMemo(() => {
    return categories.map((c) => ({
      id: c.id,
      label: c.label,
      shortLabel: c.shortLabel || c.label,
      icon: (props: any) => renderCategoryIcon(c.iconName, props.className || "w-4 h-4"),
      activeClass: c.activeClass || 'bg-slate-900 text-white border-slate-900 shadow-xs',
    }));
  }, [categories]);

  const handleToggleMultiCategory = (catId: ExpenseCategory) => {
    if (categoryFilter !== 'all') {
      setCategoryFilter('all');
    }
    setSelectedMultiCategories((prev) => {
      if (prev.includes(catId)) {
        return prev.filter((c) => c !== catId);
      } else {
        return [...prev, catId];
      }
    });
  };

  const handleClearMultiCategories = () => {
    setSelectedMultiCategories([]);
    setCategoryFilter('all');
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, { count: number; total: number }> = {};
    expenses.forEach((e) => {
      if (!counts[e.category]) {
        counts[e.category] = { count: 0, total: 0 };
      }
      counts[e.category].count += 1;
      counts[e.category].total += e.amount;
    });
    return counts;
  }, [expenses]);

  // Automated Expense Categorizer Tool State
  const [dismissedSuggestionIds, setDismissedSuggestionIds] = useState<string[]>([]);
  const [isCategorizerExpanded, setIsCategorizerExpanded] = useState<boolean>(true);
  const [categorizerCategoryFilter, setCategorizerCategoryFilter] = useState<string>('all');
  const [sandboxQuery, setSandboxQuery] = useState<string>('Shreeji Transport tempo freight for 2000 kg bags');
  const [customCategoryOverrides, setCustomCategoryOverrides] = useState<Record<string, ExpenseCategory>>({});
  const [selectedAutoFillBillId, setSelectedAutoFillBillId] = useState<string>('');

  const rawSuggestions = getBillMetadataExpenseSuggestions(bills, expenses);
  const activeSuggestions = rawSuggestions.filter(
    (s) => !dismissedSuggestionIds.includes(s.id)
  );

  const filteredSuggestions = activeSuggestions.filter((s) => {
    const currentCategory = customCategoryOverrides[s.id] || s.suggestedCategory;
    if (categorizerCategoryFilter !== 'all' && currentCategory !== categorizerCategoryFilter) {
      return false;
    }
    return true;
  });

  const handleRecordSuggestion = (suggestion: SuggestedExpenseFromBill) => {
    const chosenCategory = customCategoryOverrides[suggestion.id] || suggestion.suggestedCategory;

    const newExpense: Expense = {
      id: `exp-auto-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: suggestion.date || new Date().toISOString().split('T')[0],
      title: suggestion.suggestedTitle,
      category: chosenCategory,
      amount: suggestion.suggestedAmount,
      paymentMode: 'bank_transfer',
      recipientName: suggestion.recipientName,
      isGstDeductible: chosenCategory === 'transportation' || chosenCategory === 'maintenance',
      gstRate: 18,
      gstAmount: Math.round(suggestion.suggestedAmount * 0.18),
      notes: `Auto-Categorized via Bill Metadata (${suggestion.matchedRule})`,
      receiptRef: suggestion.receiptRef,
    };

    onAddExpense(newExpense);
    setDismissedSuggestionIds((prev) => [...prev, suggestion.id]);
  };

  const handleRecordAllSuggestions = () => {
    filteredSuggestions.forEach((s) => {
      const chosenCategory = customCategoryOverrides[s.id] || s.suggestedCategory;
      const newExpense: Expense = {
        id: `exp-auto-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date: s.date || new Date().toISOString().split('T')[0],
        title: s.suggestedTitle,
        category: chosenCategory,
        amount: s.suggestedAmount,
        paymentMode: 'bank_transfer',
        recipientName: s.recipientName,
        isGstDeductible: chosenCategory === 'transportation' || chosenCategory === 'maintenance',
        gstRate: 18,
        gstAmount: Math.round(s.suggestedAmount * 0.18),
        notes: `Auto-Categorized Batch Import (${s.matchedRule})`,
        receiptRef: s.receiptRef,
      };
      onAddExpense(newExpense);
    });

    setDismissedSuggestionIds((prev) => [...prev, ...filteredSuggestions.map((s) => s.id)]);
  };

  const handleDismissSuggestion = (id: string) => {
    setDismissedSuggestionIds((prev) => [...prev, id]);
  };

  // Quick Expense Floating Modal State
  const [isQuickExpenseOpen, setIsQuickExpenseOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickCategory, setQuickCategory] = useState<ExpenseCategory>('other');
  const [quickAmount, setQuickAmount] = useState<number | ''>('');
  const [quickPaymentMode, setQuickPaymentMode] = useState<PaymentMode>('cash');
  const [quickRecipient, setQuickRecipient] = useState('');
  const [quickDate, setQuickDate] = useState(new Date().toISOString().split('T')[0]);
  const [quickNotes, setQuickNotes] = useState('');
  const [quickIsGst, setQuickIsGst] = useState(false);
  const [quickGstRate, setQuickGstRate] = useState<number>(18);
  const [quickReceiptRef, setQuickReceiptRef] = useState('');
  const [quickSuccessToast, setQuickSuccessToast] = useState<string | null>(null);

  const quickPresets = useMemo(() => [
    { label: '☕ Tea & Refreshments', title: 'Tea & Factory Refreshments', category: 'other' as ExpenseCategory, amount: 120, mode: 'cash' as PaymentMode },
    { label: '⛽ Auto / Fuel Fare', title: 'Local Auto Conveyance', category: 'transportation' as ExpenseCategory, amount: 250, mode: 'cash' as PaymentMode },
    { label: '📦 Courier Post', title: 'Speed Post & Courier Fee', category: 'office' as ExpenseCategory, amount: 180, mode: 'qr_code' as PaymentMode },
    { label: '🛠️ Minor Tools', title: 'Hardware Bolts & Machinery Spare', category: 'maintenance' as ExpenseCategory, amount: 450, mode: 'cash' as PaymentMode },
    { label: '📄 Print & Xerox', title: 'Document Copying & Stationery', category: 'office' as ExpenseCategory, amount: 80, mode: 'cash' as PaymentMode },
    { label: '🧹 Cleaning Supplies', title: 'Factory Cleaning Items', category: 'utility' as ExpenseCategory, amount: 300, mode: 'cash' as PaymentMode },
  ], []);

  const handleApplyQuickPreset = (preset: typeof quickPresets[0]) => {
    setQuickTitle(preset.title);
    setQuickCategory(preset.category);
    setQuickAmount(preset.amount);
    setQuickPaymentMode(preset.mode);
  };

  const handleQuickTitleChange = (val: string) => {
    setQuickTitle(val);
    if (val.trim().length >= 3) {
      const auto = autoCategorizeExpenseText(val);
      if (auto.confidence > 25) {
        setQuickCategory(auto.category);
      }
    }
  };

  const handleSaveQuickExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle || !quickAmount || Number(quickAmount) <= 0) return;

    const parsedAmount = Number(quickAmount);
    const gstAmt = quickIsGst ? Math.round((parsedAmount * quickGstRate) / 100) : 0;

    const newExpense: Expense = {
      id: `exp-quick-${Date.now()}`,
      date: quickDate || new Date().toISOString().split('T')[0],
      title: quickTitle,
      category: quickCategory,
      amount: parsedAmount,
      paymentMode: quickPaymentMode,
      recipientName: quickRecipient || 'Petty Vendor',
      isGstDeductible: quickIsGst,
      gstRate: quickGstRate,
      gstAmount: gstAmt,
      notes: quickNotes || 'Logged via Quick Expense FAB',
      receiptRef: quickReceiptRef || `PETTY-${Math.floor(100 + Math.random() * 900)}`,
    };

    onAddExpense(newExpense);

    setQuickSuccessToast(`Successfully logged ${formatCurrency(parsedAmount)} for "${quickTitle}"!`);
    setTimeout(() => {
      setQuickSuccessToast(null);
    }, 3500);

    setQuickTitle('');
    setQuickAmount('');
    setQuickRecipient('');
    setQuickNotes('');
    setQuickReceiptRef('');
  };

  // Export Expenses Summary Modal State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportPreset, setExportPreset] = useState<'all' | 'this_month' | 'last_month' | 'this_quarter' | 'fy_current' | 'custom'>('this_month');
  const [exportStartDate, setExportStartDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().split('T')[0];
  });
  const [exportEndDate, setExportEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [exportCategory, setExportCategory] = useState<ExpenseCategory | 'all'>('all');

  const handleExportPresetChange = (preset: 'all' | 'this_month' | 'last_month' | 'this_quarter' | 'fy_current' | 'custom') => {
    setExportPreset(preset);
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    if (preset === 'this_month') {
      const start = new Date(year, month, 1).toISOString().split('T')[0];
      const end = now.toISOString().split('T')[0];
      setExportStartDate(start);
      setExportEndDate(end);
    } else if (preset === 'last_month') {
      const start = new Date(year, month - 1, 1).toISOString().split('T')[0];
      const end = new Date(year, month, 0).toISOString().split('T')[0];
      setExportStartDate(start);
      setExportEndDate(end);
    } else if (preset === 'this_quarter') {
      const qStartMonth = Math.floor(month / 3) * 3;
      const start = new Date(year, qStartMonth, 1).toISOString().split('T')[0];
      const end = now.toISOString().split('T')[0];
      setExportStartDate(start);
      setExportEndDate(end);
    } else if (preset === 'fy_current') {
      const fyStartYear = month >= 3 ? year : year - 1;
      const start = `${fyStartYear}-04-01`;
      const end = `${fyStartYear + 1}-03-31`;
      setExportStartDate(start);
      setExportEndDate(end);
    } else if (preset === 'all') {
      setExportStartDate('');
      setExportEndDate('');
    }
  };

  const exportFilteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (exportCategory !== 'all' && e.category !== exportCategory) {
        return false;
      }
      if (exportStartDate && e.date < exportStartDate) {
        return false;
      }
      if (exportEndDate && e.date > exportEndDate) {
        return false;
      }
      return true;
    });
  }, [expenses, exportCategory, exportStartDate, exportEndDate]);

  const exportTotals = useMemo(() => {
    const totalAmount = exportFilteredExpenses.reduce((acc, e) => acc + e.amount, 0);
    const totalGst = exportFilteredExpenses.reduce((acc, e) => acc + (e.gstAmount || 0), 0);
    const categoryBreakdown = exportFilteredExpenses.reduce((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + e.amount;
      return acc;
    }, {} as Record<string, number>);
    return { totalAmount, totalGst, count: exportFilteredExpenses.length, categoryBreakdown };
  }, [exportFilteredExpenses]);

  const handleExportCSV = () => {
    if (exportFilteredExpenses.length === 0) return;

    const headers = [
      'Voucher / Receipt Ref',
      'Date',
      'Expense Particulars',
      'Category',
      'Recipient / Payee',
      'Payment Mode',
      'Is GST Eligible',
      'GST ITC Amount (INR)',
      'Total Expense Amount (INR)',
      'Notes / Purpose'
    ];

    const rows = exportFilteredExpenses.map((exp) => [
      `"${(exp.receiptRef || '-').replace(/"/g, '""')}"`,
      `"${exp.date}"`,
      `"${exp.title.replace(/"/g, '""')}"`,
      `"${exp.category.toUpperCase()}"`,
      `"${(exp.recipientName || '-').replace(/"/g, '""')}"`,
      `"${exp.paymentMode.replace('_', ' ').toUpperCase()}"`,
      `"${exp.isGstDeductible ? 'YES (' + (exp.gstRate || 18) + '%)' : 'NO'}"`,
      `"${exp.gstAmount || 0}"`,
      `"${exp.amount}"`,
      `"${(exp.notes || '').replace(/"/g, '""')}"`
    ]);

    const summaryRows = [
      [],
      ['SUMMARY METRICS FOR SELECTED DATE RANGE'],
      ['Date Range Filter', `"${exportStartDate || 'Beginning'} to ${exportEndDate || 'Present'}"`],
      ['Total Recorded Vouchers', `"${exportTotals.count}"`],
      ['Total GST Input Tax Credit (ITC)', `"${exportTotals.totalGst}"`],
      ['Total Operating Expense Amount (INR)', `"${exportTotals.totalAmount}"`]
    ];

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(',')), ...summaryRows.map((sr) => sr.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    const dateTag = exportStartDate ? `${exportStartDate}_to_${exportEndDate}` : 'All_Time';
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Expense_Summary_Ledger_${dateTag}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrintPDFReport = () => {
    if (exportFilteredExpenses.length === 0) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print or download the PDF summary statement.');
      return;
    }

    const dateRangeStr = exportStartDate
      ? `${formatDate(exportStartDate)} to ${formatDate(exportEndDate || new Date().toISOString().split('T')[0])}`
      : 'All Logged Period';

    const categoryRows = Object.entries(exportTotals.categoryBreakdown)
      .map(
        ([cat, sum]) =>
          `<tr>
            <td style="padding: 6px 12px; border-bottom: 1px solid #e2e8f0; font-weight: bold; text-transform: capitalize;">${cat}</td>
            <td style="padding: 6px 12px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: bold;">${formatCurrency(Number(sum))}</td>
          </tr>`
      )
      .join('');

    const itemRows = exportFilteredExpenses
      .map(
        (exp, idx) =>
          `<tr style="background-color: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
            <td style="padding: 8px 10px; font-weight: bold; font-size: 11px;">${exp.receiptRef || '-'}</td>
            <td style="padding: 8px 10px; font-size: 11px;">${formatDate(exp.date)}</td>
            <td style="padding: 8px 10px; font-size: 11px;">
              <strong>${exp.title}</strong>
              ${exp.notes ? `<div style="font-size: 10px; color: #64748b;">${exp.notes}</div>` : ''}
            </td>
            <td style="padding: 8px 10px; font-size: 11px; text-transform: capitalize;">${exp.category}</td>
            <td style="padding: 8px 10px; font-size: 11px;">${exp.recipientName || '-'}</td>
            <td style="padding: 8px 10px; font-size: 11px; text-transform: uppercase;">${exp.paymentMode.replace('_', ' ')}</td>
            <td style="padding: 8px 10px; font-size: 11px; text-align: right;">${exp.gstAmount ? formatCurrency(exp.gstAmount) : '-'}</td>
            <td style="padding: 8px 10px; font-size: 11px; text-align: right; font-weight: bold;">${formatCurrency(exp.amount)}</td>
          </tr>`
      )
      .join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Expense Ledger Statement - ${dateRangeStr}</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; margin: 30px; color: #0f172a; font-size: 12px; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 20px; }
            .title { font-size: 20px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; }
            .subtitle { font-size: 11px; color: #475569; margin-top: 4px; }
            .badge { background: #0f172a; color: #fff; font-size: 10px; font-weight: bold; padding: 3px 8px; border-radius: 4px; display: inline-block; }
            .metrics-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 20px; }
            .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
            .card-title { font-size: 10px; text-transform: uppercase; font-weight: bold; color: #64748b; }
            .card-val { font-size: 16px; font-weight: 800; color: #0f172a; margin-top: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { background: #f1f5f9; text-align: left; padding: 8px 10px; font-size: 10px; text-transform: uppercase; font-weight: bold; color: #475569; border-bottom: 1px solid #cbd5e1; }
            .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 20px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
            .sig-line { border-top: 1px solid #0f172a; width: 180px; text-align: center; padding-top: 4px; margin-top: 30px; font-weight: bold; }
            @media print {
              body { margin: 15px; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="no-print" style="margin-bottom: 15px; text-align: right;">
            <button onclick="window.print()" style="background: #10b981; color: white; border: none; padding: 8px 16px; font-weight: bold; border-radius: 6px; cursor: pointer;">Print / Download PDF</button>
          </div>

          <div class="header">
            <div>
              <div class="title">Operating Expense Ledger Statement</div>
              <div class="subtitle">Chartered Accountant Audit & Financial Summary Report</div>
              <div class="subtitle" style="margin-top: 6px;"><strong>Period Range:</strong> ${dateRangeStr}</div>
            </div>
            <div style="text-align: right;">
              <div class="badge">OFFICIAL AUDIT DOC</div>
              <div class="subtitle" style="margin-top: 6px;">Generated: ${formatDate(new Date().toISOString())}</div>
            </div>
          </div>

          <div class="metrics-grid">
            <div class="card">
              <div class="card-title">Total Expenses (Selected Range)</div>
              <div class="card-val" style="color: #059669;">${formatCurrency(exportTotals.totalAmount)}</div>
            </div>
            <div class="card">
              <div class="card-title">Vouchers Included</div>
              <div class="card-val">${exportTotals.count} Records</div>
            </div>
            <div class="card">
              <div class="card-title">Eligible GST ITC Claim</div>
              <div class="card-val" style="color: #2563eb;">${formatCurrency(exportTotals.totalGst)}</div>
            </div>
          </div>

          <div style="margin-bottom: 20px;">
            <h4 style="margin: 0 0 8px 0; font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">Category Spending Allocation</h4>
            <table style="width: 100%; max-width: 500px;">
              <thead>
                <tr><th>Category Name</th><th style="text-align: right;">Amount Spent</th></tr>
              </thead>
              <tbody>${categoryRows}</tbody>
            </table>
          </div>

          <h4 style="margin: 20px 0 8px 0; font-size: 12px; text-transform: uppercase; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px;">Itemized Expense Ledger Transactions (${exportTotals.count})</h4>
          <table>
            <thead>
              <tr>
                <th>Voucher #</th>
                <th>Date</th>
                <th>Particulars</th>
                <th>Category</th>
                <th>Payee</th>
                <th>Mode</th>
                <th style="text-align: right;">GST ITC</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
            <tfoot>
              <tr style="background: #f1f5f9; font-weight: bold;">
                <td colspan="6" style="padding: 10px; text-transform: uppercase;">Total Expenses in Selected Range</td>
                <td style="padding: 10px; text-align: right; color: #2563eb;">${formatCurrency(exportTotals.totalGst)}</td>
                <td style="padding: 10px; text-align: right; color: #059669; font-size: 13px;">${formatCurrency(exportTotals.totalAmount)}</td>
              </tr>
            </tfoot>
          </table>

          <div class="footer">
            <div>
              <div>System Verified • Automated Business Financial Ledger</div>
              <div>Generated for CA Tax Filing, GSTR-3B Reconciliation & Internal Audits.</div>
            </div>
            <div>
              <div class="sig-line">Authorized Signatory / CA Stamp</div>
            </div>
          </div>

          <script>
            window.onload = function() {
              setTimeout(function() { window.print(); }, 400);
            };
          </script>
        </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
  };

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('salary');
  const [amount, setAmount] = useState<number | ''>('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('bank_transfer');
  const [recipientName, setRecipientName] = useState('');
  const [isGstDeductible, setIsGstDeductible] = useState(false);
  const [gstRate, setGstRate] = useState<number>(18);
  const [notes, setNotes] = useState('');
  const [receiptRef, setReceiptRef] = useState('');

  // New Fixed Deposit Form State
  const [bankName, setBankName] = useState('');
  const [accountOrFdNumber, setAccountOrFdNumber] = useState('');
  const [principalAmount, setPrincipalAmount] = useState<number | ''>('');
  const [interestRate, setInterestRate] = useState<number | ''>(7.0);
  const [depositDate, setDepositDate] = useState(new Date().toISOString().split('T')[0]);
  const [maturityDate, setMaturityDate] = useState('');
  const [annualInterestEarned, setAnnualInterestEarned] = useState<number | ''>('');
  const [isTdsDeducted, setIsTdsDeducted] = useState(true);
  const [fdNotes, setFdNotes] = useState('');

  // Mfg Cost Variables & History State
  const [costVariableLogs, setCostVariableLogs] = useState<MfgCostVariableLog[]>([
    {
      id: 'mfg-var-1',
      date: '2026-07-31',
      materialName: 'LD Milky White',
      rawMaterialRateKg: 185,
      printingCostPerThousand: 650,
      wastagePercent: 3,
      manufacturerName: 'Balaji Packaging (Extrusions)',
      effectiveFrom: '2026-07-15',
      notes: 'Anmol Jewellers standard 12x18x350 formula rate benchmark',
    },
    {
      id: 'mfg-var-2',
      date: '2026-06-15',
      materialName: 'LD Milky White',
      rawMaterialRateKg: 180,
      printingCostPerThousand: 620,
      wastagePercent: 3,
      manufacturerName: 'Balaji Packaging (Extrusions)',
      effectiveFrom: '2026-06-01',
      notes: 'Monsoon stock polymer price revision',
    },
    {
      id: 'mfg-var-3',
      date: '2026-05-10',
      materialName: 'HM High Density',
      rawMaterialRateKg: 155,
      printingCostPerThousand: 550,
      wastagePercent: 2.5,
      manufacturerName: 'Jainam Extrusions',
      effectiveFrom: '2026-05-01',
      notes: 'Grocery bag bulk production rate',
    },
    {
      id: 'mfg-var-4',
      date: '2026-04-01',
      materialName: 'LD Milky White',
      rawMaterialRateKg: 175,
      printingCostPerThousand: 600,
      wastagePercent: 3,
      manufacturerName: 'Balaji Packaging (Extrusions)',
      effectiveFrom: '2026-04-01',
      notes: 'Q1 Fiscal baseline raw material entry',
    },
  ]);

  const [isAddVariableOpen, setIsAddVariableOpen] = useState(false);
  const [varMaterial, setVarMaterial] = useState('LD Milky White');
  const [varRmRate, setVarRmRate] = useState<number | ''>(185);
  const [varPrintCost, setVarPrintCost] = useState<number | ''>(650);
  const [varWastage, setVarWastage] = useState<number | ''>(3);
  const [varMfgName, setVarMfgName] = useState('Balaji Packaging (Extrusions)');
  const [varEffectiveDate, setVarEffectiveDate] = useState(new Date().toISOString().split('T')[0]);
  const [varNotes, setVarNotes] = useState('');

  const handleSaveVariableLog = (e: React.FormEvent) => {
    e.preventDefault();
    const newLog: MfgCostVariableLog = {
      id: `mfg-var-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      materialName: varMaterial.trim() || 'LD Milky White',
      rawMaterialRateKg: Number(varRmRate) || 185,
      printingCostPerThousand: Number(varPrintCost) || 650,
      wastagePercent: Number(varWastage) || 3,
      manufacturerName: varMfgName.trim() || undefined,
      effectiveFrom: varEffectiveDate,
      notes: varNotes.trim() || undefined,
    };

    setCostVariableLogs([newLog, ...costVariableLogs]);
    setIsAddVariableOpen(false);
    setVarNotes('');
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();

    const expTitle = title.trim() || 'General Expense';
    const numAmount = Number(amount) || 0;
    const calculatedGst = isGstDeductible ? (numAmount * (gstRate / 100)) : 0;

    const newExpense: Expense = {
      id: `exp-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      title: expTitle,
      category,
      amount: numAmount,
      paymentMode,
      recipientName: recipientName.trim() || undefined,
      isGstDeductible,
      gstRate: isGstDeductible ? gstRate : 0,
      gstAmount: calculatedGst,
      notes: notes.trim() || undefined,
      receiptRef: receiptRef.trim() || `VCH-${Date.now().toString().slice(-4)}`,
      attachments: expenseAttachments.length > 0 ? expenseAttachments : undefined,
    };

    onAddExpense(newExpense);
    setIsAddExpenseOpen(false);

    // Reset Form
    setTitle('');
    setAmount('');
    setRecipientName('');
    setNotes('');
    setReceiptRef('');
    setIsGstDeductible(false);
    setExpenseAttachments([]);
  };

  const handleSaveFd = (e: React.FormEvent) => {
    e.preventDefault();

    const bank = bankName.trim() || 'Bank FD Account';
    const principal = Number(principalAmount) || 0;
    const rate = Number(interestRate || 7);
    const calcInterest = annualInterestEarned
      ? Number(annualInterestEarned)
      : (principal * rate) / 100;
    const tds = isTdsDeducted ? calcInterest * 0.1 : 0;

    const newFd: FixedDeposit = {
      id: `fd-${Date.now()}`,
      bankName: bank,
      accountOrFdNumber: accountOrFdNumber.trim() || `FD-${Date.now().toString().slice(-6)}`,
      principalAmount: principal,
      interestRate: rate,
      depositDate,
      maturityDate: maturityDate || depositDate,
      annualInterestEarned: calcInterest,
      isTdsDeducted,
      tdsAmount: tds,
      status: 'active',
      notes: fdNotes.trim() || undefined,
    };

    if (onAddFixedDeposit) {
      onAddFixedDeposit(newFd);
    }
    setIsAddFdOpen(false);

    // Reset Form
    setBankName('');
    setAccountOrFdNumber('');
    setPrincipalAmount('');
    setAnnualInterestEarned('');
    setFdNotes('');
  };

  // CA Financial Calculations
  const gstBills = bills.filter((b) => b.customerTaxType === 'gst');
  const nonGstBills = bills.filter((b) => b.customerTaxType === 'non_gst');

  // Sales
  const grossSalesGst = gstBills.reduce((acc, b) => acc + b.subtotalSale, 0);
  const grossSalesNonGst = nonGstBills.reduce((acc, b) => acc + b.subtotalSale, 0);
  const totalGrossTurnover = grossSalesGst + grossSalesNonGst;

  // Purchases (COGS)
  const grossPurchasesGst = bills.reduce((acc, b) => acc + (b.manufacturerTaxType === 'gst' ? b.subtotalCost : 0), 0);
  const grossPurchasesNonGst = bills.reduce((acc, b) => acc + (b.manufacturerTaxType === 'non_gst' ? b.subtotalCost : 0), 0);
  const totalCostOfGoodsSold = grossPurchasesGst + grossPurchasesNonGst;

  // Gross Profit
  const grossProfit = totalGrossTurnover - totalCostOfGoodsSold;

  // Operating Expenses Breakdown
  const salaryExpenses = expenses.filter((e) => e.category === 'salary').reduce((acc, e) => acc + e.amount, 0);
  const transportExpenses = expenses.filter((e) => e.category === 'transportation').reduce((acc, e) => acc + e.amount, 0);
  const utilityExpenses = expenses.filter((e) => e.category === 'utility').reduce((acc, e) => acc + e.amount, 0);
  const maintenanceExpenses = expenses.filter((e) => e.category === 'maintenance').reduce((acc, e) => acc + e.amount, 0);
  const totalOperatingExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);

  // FD Interest Income
  const totalFdPrincipal = fixedDeposits.reduce((acc, f) => acc + f.principalAmount, 0);
  const totalFdInterestIncome = fixedDeposits.reduce((acc, f) => acc + f.annualInterestEarned, 0);
  const totalTdsDeductedOnFd = fixedDeposits.reduce((acc, f) => acc + (f.tdsAmount || 0), 0);

  // Net Profit (Gross Profit - Expenses + Interest Income)
  const netOperatingProfit = grossProfit - totalOperatingExpenses + totalFdInterestIncome;
  const netProfitMarginPercent = totalGrossTurnover > 0 ? (netOperatingProfit / totalGrossTurnover) * 100 : 0;

  // Balance Sheet Metrics
  const customerReceivables = bills.reduce((acc, b) => acc + b.customerBalanceDue, 0);
  const manufacturerPayables = bills.reduce((acc, b) => acc + b.manufacturerBalanceDue, 0);
  const customerPaidCashIn = bills.reduce((acc, b) => acc + b.customerPaidAmount, 0);
  const mfgPaidCashOut = bills.reduce((acc, b) => acc + b.manufacturerPaidAmount, 0);
  const netCashBankInHand = Math.max(0, customerPaidCashIn - mfgPaidCashOut - totalOperatingExpenses + 100000); // Base capital + inflows - outflows
  const totalAssets = customerReceivables + netCashBankInHand + totalFdPrincipal;

  // All-time GST Calculations (for Balance Sheet)
  const outputGstCollected = gstBills.reduce((acc, b) => acc + b.gstAmountSale, 0);
  const inputGstPaidToMfg = bills.reduce((acc, b) => acc + (b.manufacturerTaxType === 'gst' ? b.gstAmountCost : 0), 0);
  const inputGstFromExpenses = expenses.reduce((acc, e) => acc + (e.gstAmount || 0), 0);
  const totalEligibleItc = inputGstPaidToMfg + inputGstFromExpenses;
  const netGstPayableToGovt = Math.max(0, outputGstCollected - totalEligibleItc);

  // Financial Year (FY) Specific GST Calculation Engine (GSTR-1 & GSTR-3B)
  const currentActualYr = new Date().getFullYear();
  const currentActualMth = new Date().getMonth(); // 0-indexed, April is 3
  const currentFyStartYear = currentActualMth >= 3 ? currentActualYr : currentActualYr - 1;

  const selectedFyStartYear =
    gstFyFilter === 'current_fy'
      ? currentFyStartYear
      : gstFyFilter === 'prev_fy'
      ? currentFyStartYear - 1
      : null;

  const fyStartDateStr = selectedFyStartYear ? `${selectedFyStartYear}-04-01` : null;
  const fyEndDateStr = selectedFyStartYear ? `${selectedFyStartYear + 1}-03-31` : null;
  const fyLabelStr = selectedFyStartYear
    ? `FY ${selectedFyStartYear}-${(selectedFyStartYear + 1).toString().slice(-2)}`
    : 'All Time';

  const fyBills = useMemo(() => {
    if (!fyStartDateStr || !fyEndDateStr) return bills;
    return bills.filter((b) => {
      const d = b.date ? b.date.substring(0, 10) : '';
      return d >= fyStartDateStr && d <= fyEndDateStr;
    });
  }, [bills, fyStartDateStr, fyEndDateStr]);

  const fyExpenses = useMemo(() => {
    if (!fyStartDateStr || !fyEndDateStr) return expenses;
    return expenses.filter((e) => {
      const d = e.date ? e.date.substring(0, 10) : '';
      return d >= fyStartDateStr && d <= fyEndDateStr;
    });
  }, [expenses, fyStartDateStr, fyEndDateStr]);

  // GSTR-1 Outward Supplies (Sales) for Selected FY
  const fyGstBills = fyBills.filter((b) => b.customerTaxType === 'gst');
  const fyNonGstBills = fyBills.filter((b) => b.customerTaxType === 'non_gst');
  const fyGstr1TaxableSales = fyGstBills.reduce((acc, b) => acc + b.subtotalSale, 0);
  const fyGstr1OutputGst = fyGstBills.reduce((acc, b) => acc + b.gstAmountSale, 0);
  const fyGstr1GrossInvoiceValue = fyGstBills.reduce((acc, b) => acc + (b.grandTotalSale || b.subtotalSale + b.gstAmountSale), 0);

  // GSTR-3B Inward Supplies & Eligible ITC for Selected FY
  const fyMfgGstBills = fyBills.filter((b) => b.manufacturerTaxType === 'gst');
  const fyGstr3bMfgTaxablePurchases = fyMfgGstBills.reduce((acc, b) => acc + b.subtotalCost, 0);
  const fyGstr3bMfgInputGst = fyMfgGstBills.reduce((acc, b) => acc + b.gstAmountCost, 0);

  const fyDeductibleExpenses = fyExpenses.filter((e) => e.isGstDeductible);
  const fyGstr3bExpensesTaxable = fyDeductibleExpenses.reduce((acc, e) => acc + e.amount, 0);
  const fyGstr3bExpensesInputGst = fyDeductibleExpenses.reduce((acc, e) => acc + (e.gstAmount || 0), 0);

  const fyTotalEligibleItc = fyGstr3bMfgInputGst + fyGstr3bExpensesInputGst;
  const fyNetGstPayable = Math.max(0, fyGstr1OutputGst - fyTotalEligibleItc);
  const fyExcessItc = Math.max(0, fyTotalEligibleItc - fyGstr1OutputGst);

  // FY Month-by-Month Breakdown (12 Months of selected FY)
  const fyMonthlyGstData = useMemo(() => {
    const startYr = selectedFyStartYear || currentFyStartYear;
    const monthConfig = [
      { name: 'Apr', monthNum: 4, yearOffset: 0 },
      { name: 'May', monthNum: 5, yearOffset: 0 },
      { name: 'Jun', monthNum: 6, yearOffset: 0 },
      { name: 'Jul', monthNum: 7, yearOffset: 0 },
      { name: 'Aug', monthNum: 8, yearOffset: 0 },
      { name: 'Sep', monthNum: 9, yearOffset: 0 },
      { name: 'Oct', monthNum: 10, yearOffset: 0 },
      { name: 'Nov', monthNum: 11, yearOffset: 0 },
      { name: 'Dec', monthNum: 12, yearOffset: 0 },
      { name: 'Jan', monthNum: 1, yearOffset: 1 },
      { name: 'Feb', monthNum: 2, yearOffset: 1 },
      { name: 'Mar', monthNum: 3, yearOffset: 1 },
    ];

    return monthConfig.map((m) => {
      const yr = startYr + m.yearOffset;
      const monthStr = String(m.monthNum).padStart(2, '0');
      const prefix = `${yr}-${monthStr}`;

      const monthGstBills = bills.filter(
        (b) => b.customerTaxType === 'gst' && b.date && b.date.startsWith(prefix)
      );
      const monthMfgGstBills = bills.filter(
        (b) => b.manufacturerTaxType === 'gst' && b.date && b.date.startsWith(prefix)
      );
      const monthExpenses = expenses.filter(
        (e) => e.isGstDeductible && e.date && e.date.startsWith(prefix)
      );

      const salesTaxable = monthGstBills.reduce((sum, b) => sum + b.subtotalSale, 0);
      const outputGst = monthGstBills.reduce((sum, b) => sum + b.gstAmountSale, 0);

      const mfgTaxable = monthMfgGstBills.reduce((sum, b) => sum + b.subtotalCost, 0);
      const mfgInputGst = monthMfgGstBills.reduce((sum, b) => sum + b.gstAmountCost, 0);

      const expTaxable = monthExpenses.reduce((sum, e) => sum + e.amount, 0);
      const expInputGst = monthExpenses.reduce((sum, e) => sum + (e.gstAmount || 0), 0);

      const totalInputGst = mfgInputGst + expInputGst;
      const netPayable = Math.max(0, outputGst - totalInputGst);
      const excessItc = Math.max(0, totalInputGst - outputGst);

      return {
        monthLabel: `${m.name}`,
        fullMonthName: `${m.name} ${yr}`,
        salesTaxable,
        outputGst,
        purchasesTaxable: mfgTaxable + expTaxable,
        mfgTaxable,
        mfgInputGst,
        expTaxable,
        expInputGst,
        inputGst: totalInputGst,
        netPayable,
        excessItc,
        invoiceCount: monthGstBills.length,
      };
    });
  }, [bills, expenses, selectedFyStartYear, currentFyStartYear]);

  // Handler to export GST Audit Report as CSV
  const handleExportGstReportCsv = () => {
    const csvRows: (string | number)[][] = [];
    csvRows.push(['GST SUMMARY REPORT - CA TAX AUDIT FILING']);
    csvRows.push([`Period: ${fyLabelStr} (${fyStartDateStr || 'Beginning'} to ${fyEndDateStr || 'Present'})`]);
    csvRows.push([]);
    csvRows.push(['--- GSTR-1 OUTWARD SUPPLIES (SALES) ---']);
    csvRows.push(['Taxable Sales Value (₹)', fyGstr1TaxableSales]);
    csvRows.push(['Output CGST (9%) (₹)', fyGstr1OutputGst / 2]);
    csvRows.push(['Output SGST (9%) (₹)', fyGstr1OutputGst / 2]);
    csvRows.push(['Total Output GST Collected (₹)', fyGstr1OutputGst]);
    csvRows.push(['Gross Sales Invoice Value (₹)', fyGstr1GrossInvoiceValue]);
    csvRows.push(['GST Tax Invoices Count', fyGstBills.length]);
    csvRows.push([]);
    csvRows.push(['--- GSTR-3B INWARD SUPPLIES & ELIGIBLE ITC ---']);
    csvRows.push(['Mfg Purchases Taxable Value (₹)', fyGstr3bMfgTaxablePurchases]);
    csvRows.push(['Mfg Input GST Paid (₹)', fyGstr3bMfgInputGst]);
    csvRows.push(['Business Expenses Taxable Value (₹)', fyGstr3bExpensesTaxable]);
    csvRows.push(['Business Expenses Input GST (₹)', fyGstr3bExpensesInputGst]);
    csvRows.push(['Total Eligible Input Tax Credit (ITC) (₹)', fyTotalEligibleItc]);
    csvRows.push([]);
    csvRows.push(['--- NET GST TAX LIABILITY ---']);
    csvRows.push(['Net GST Tax Payable to Govt (₹)', fyNetGstPayable]);
    csvRows.push(['Excess ITC Carryforward (₹)', fyExcessItc]);
    csvRows.push([]);
    csvRows.push(['--- MONTH-BY-MONTH FY BREAKDOWN ---']);
    csvRows.push([
      'Month',
      'GSTR-1 Taxable Sales',
      'Output GST (GSTR-1)',
      'Inward Mfg Taxable',
      'Mfg Input GST',
      'Expense ITC Taxable',
      'Expense Input GST',
      'Total Eligible Input GST (GSTR-3B)',
      'Net Tax Payable',
      'Excess ITC',
      'Invoices Count',
    ]);

    fyMonthlyGstData.forEach((m) => {
      csvRows.push([
        m.fullMonthName,
        m.salesTaxable,
        m.outputGst,
        m.mfgTaxable,
        m.mfgInputGst,
        m.expTaxable,
        m.expInputGst,
        m.inputGst,
        m.netPayable,
        m.excessItc,
        m.invoiceCount,
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.map((e) => e.map(cell => `"${cell}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GST_Summary_Report_${fyLabelStr.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getCategoryIcon = (cat: ExpenseCategory) => {
    const found = categories.find((c) => c.id === cat);
    return renderCategoryIcon(found?.iconName, "w-4 h-4 text-indigo-600");
  };

  const getCategoryLabel = (cat: ExpenseCategory) => {
    const found = categories.find((c) => c.id === cat);
    return found?.label || cat;
  };

  const filteredExpenses = expenses.filter((e) => {
    const query = expenseSearch.toLowerCase().trim();
    if (query) {
      const matchesTitle = e.title.toLowerCase().includes(query);
      const matchesNotes = Boolean(e.notes && e.notes.toLowerCase().includes(query));
      const matchesRef = Boolean(e.receiptRef && e.receiptRef.toLowerCase().includes(query));
      const matchesRecipient = Boolean(e.recipientName && e.recipientName.toLowerCase().includes(query));
      const matchesPaymentMode = e.paymentMode.toLowerCase().includes(query);

      if (!matchesTitle && !matchesNotes && !matchesRef && !matchesRecipient && !matchesPaymentMode) {
        return false;
      }
    }

    if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
    if (selectedMultiCategories.length > 0 && !selectedMultiCategories.includes(e.category)) return false;

    // Date range filtering
    const expDateStr = e.date ? e.date.substring(0, 10) : '';
    if (startDate && expDateStr < startDate) return false;
    if (endDate && expDateStr > endDate) return false;

    return true;
  });

  // Bulk Selection Handlers
  const handleToggleSelectExpense = (id: string) => {
    setSelectedExpenseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const visibleExpenseIds = useMemo(() => filteredExpenses.map((e) => e.id), [filteredExpenses]);

  const isAllFilteredSelected = useMemo(() => {
    if (visibleExpenseIds.length === 0) return false;
    return visibleExpenseIds.every((id) => selectedExpenseIds.includes(id));
  }, [visibleExpenseIds, selectedExpenseIds]);

  const isSomeFilteredSelected = useMemo(() => {
    return visibleExpenseIds.some((id) => selectedExpenseIds.includes(id));
  }, [visibleExpenseIds, selectedExpenseIds]);

  const handleToggleSelectAll = () => {
    if (isAllFilteredSelected) {
      setSelectedExpenseIds((prev) => prev.filter((id) => !visibleExpenseIds.includes(id)));
    } else {
      setSelectedExpenseIds((prev) => Array.from(new Set([...prev, ...visibleExpenseIds])));
    }
  };

  const selectedExpenses = useMemo(() => {
    return expenses.filter((e) => selectedExpenseIds.includes(e.id));
  }, [expenses, selectedExpenseIds]);

  const selectedTotalAmount = useMemo(() => {
    return selectedExpenses.reduce((sum, e) => sum + e.amount, 0);
  }, [selectedExpenses]);

  const filteredExpensesSummary = useMemo(() => {
    const count = filteredExpenses.length;
    const totalAmount = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
    const totalGst = filteredExpenses.reduce((sum, e) => sum + (e.gstAmount || 0), 0);
    const avgAmount = count > 0 ? totalAmount / count : 0;
    const totalAllAmount = expenses.reduce((sum, e) => sum + e.amount, 0);
    const percentageOfTotal = totalAllAmount > 0 ? (totalAmount / totalAllAmount) * 100 : 0;

    const isFilteredActive =
      expenseSearch.trim() !== '' ||
      startDate !== '' ||
      endDate !== '' ||
      selectedMultiCategories.length > 0 ||
      categoryFilter !== 'all';

    return {
      count,
      totalAmount,
      totalGst,
      avgAmount,
      totalAllAmount,
      percentageOfTotal,
      isFilteredActive,
      totalRecordsCount: expenses.length,
    };
  }, [filteredExpenses, expenses, expenseSearch, startDate, endDate, selectedMultiCategories, categoryFilter]);

  const handleDownloadPdfReport = () => {
    const selectedCatNames = selectedMultiCategories.map((catId) => getCategoryLabel(catId));
    generateExpenseReportPdf(
      filteredExpenses,
      filteredExpensesSummary,
      {
        searchQuery: expenseSearch,
        startDate,
        endDate,
        categoryFilter,
        selectedCategoryNames: selectedCatNames,
      },
      getCategoryLabel
    );
  };

  const handleExecuteBulkDelete = () => {
    selectedExpenseIds.forEach((id) => {
      onDeleteExpense(id);
    });
    setSelectedExpenseIds([]);
    setIsBulkDeleteConfirmOpen(false);
  };

  const handleSaveSimplifiedQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simplifiedAmount || Number(simplifiedAmount) <= 0) return;

    const parsedAmount = Number(simplifiedAmount);

    const categoryLabels: Record<ExpenseCategory, string> = {
      transportation: 'Transport & Freight',
      utility: 'Electricity & Utilities',
      salary: 'Staff Salary & Wages',
      maintenance: 'Machine Servicing & Tooling',
      office: 'Office & Admin',
      tax_govt: 'Govt Fees & Taxes',
      other: 'Raw Materials & Supplies',
    };

    const catLabel = categoryLabels[simplifiedCategory] || 'Cash Expense';

    const newExpense: Expense = {
      id: `exp-quick-cash-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: simplifiedDate || new Date().toISOString().split('T')[0],
      title: `Cash Expense (${catLabel})`,
      category: simplifiedCategory,
      amount: parsedAmount,
      paymentMode: 'cash',
      recipientName: 'Petty Cash',
      isGstDeductible: false,
      notes: simplifiedNotes.trim() || 'Rapid entry via Simplified Quick Add',
      receiptRef: `CASH-${Math.floor(1000 + Math.random() * 9000)}`,
    };

    onAddExpense(newExpense);
    setSimplifiedSuccessMsg(`Recorded ${formatCurrency(parsedAmount)} cash expense under ${catLabel}!`);
    setSimplifiedAmount('');
    setSimplifiedNotes('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top CA Banner */}
      <div className="bg-slate-900 text-white p-6 rounded-2xl shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-2xl shadow-inner">
            <Calculator className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight">CA Financial Workstation</h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-500 text-slate-950">
                Automated Ledger
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Complete Business Accounting: Office Expenses, Salaries, Freight, FD Interest Income, Balance Sheets & GST Tax Filing.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsCategorySettingsOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-xl transition-all shadow-md cursor-pointer"
            title="Add, edit, or delete custom expense categories"
          >
            <Settings className="w-4 h-4 text-indigo-400" />
            <span>Category Settings</span>
          </button>

          <button
            onClick={() => setIsExportModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-xl transition-all shadow-md cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>Export Summary</span>
          </button>

          <button
            onClick={() => setIsAddFdOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all shadow-md cursor-pointer"
          >
            <Landmark className="w-4 h-4" />
            <span>Add Fixed Deposit (FD)</span>
          </button>

          <button
            onClick={() => {
              setSimplifiedSuccessMsg(null);
              setIsSimplifiedQuickAddOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-xl transition-all shadow-md cursor-pointer"
            title="Rapid cash expense logger — requires only Amount, Category, and Date"
          >
            <Zap className="w-4 h-4 fill-slate-950" />
            <span>⚡ Quick Cash Add</span>
          </button>

          <button
            onClick={() => setIsAddExpenseOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition-all shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record New Expense</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('expenses')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'expenses'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ReceiptIndianRupee className="w-4 h-4" />
          <span>Expenses & Vouchers ({expenses.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('fds')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'fds'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Landmark className="w-4 h-4 text-indigo-400" />
          <span>Fixed Deposits & FD Interest ({fixedDeposits.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('pnl')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'pnl'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <span>CA Profit & Loss Statement</span>
        </button>

        <button
          onClick={() => setActiveTab('balancesheet')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'balancesheet'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Building2 className="w-4 h-4 text-indigo-400" />
          <span>CA Balance Sheet</span>
        </button>

        <button
          onClick={() => setActiveTab('gst')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'gst'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileCheck2 className="w-4 h-4 text-amber-400" />
          <span>GST Computation (GSTR-1 & 3B)</span>
        </button>

        <button
          onClick={() => setActiveTab('costVariables')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'costVariables'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Layers className="w-4 h-4 text-emerald-400" />
          <span>Mfg Cost Variables & History ({costVariableLogs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('bankReconciliation')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'bankReconciliation'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Scale className="w-4 h-4 text-emerald-400" />
          <span>Bank Reconciliation Report</span>
        </button>
      </div>

      {/* TAB 1: EXPENSES & VOUCHER REGISTER */}
      {activeTab === 'expenses' && (
        <div className="space-y-6">
          {/* Quick Expense Category Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-xs">
                <Users className="w-4 h-4 text-emerald-600" />
                <span>Salaries</span>
              </div>
              <div className="text-base font-bold text-slate-900 mt-1">
                {formatCurrency(salaryExpenses)}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-xs">
                <Truck className="w-4 h-4 text-indigo-600" />
                <span>Transportation / Bilty</span>
              </div>
              <div className="text-base font-bold text-slate-900 mt-1">
                {formatCurrency(transportExpenses)}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-xs">
                <Zap className="w-4 h-4 text-amber-600" />
                <span>Electricity & Power</span>
              </div>
              <div className="text-base font-bold text-slate-900 mt-1">
                {formatCurrency(utilityExpenses)}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs">
              <div className="flex items-center gap-2 text-slate-500 text-xs">
                <Wrench className="w-4 h-4 text-purple-600" />
                <span>Machinery Maintenance</span>
              </div>
              <div className="text-base font-bold text-slate-900 mt-1">
                {formatCurrency(maintenanceExpenses)}
              </div>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-xs bg-slate-900 text-white">
              <div className="flex items-center gap-2 text-slate-400 text-xs">
                <IndianRupee className="w-4 h-4 text-emerald-400" />
                <span>Total Expenses</span>
              </div>
              <div className="text-base font-bold text-emerald-400 mt-1">
                {formatCurrency(totalOperatingExpenses)}
              </div>
            </div>
          </div>

          {/* D3 CATEGORY SPENDING PIE CHART & ALLOCATION SUMMARY */}
          <CategorySpendingSection
            expenses={expenses}
            activeCategoryFilter={categoryFilter}
            onSelectCategoryFilter={setCategoryFilter}
          />

          {/* RECHARTS MONTHLY PROFIT & SALES VS COST TREND ANALYSIS */}
          <MonthlyProfitTrendSection bills={bills} expenses={expenses} />

          {/* AUTOMATED EXPENSE CATEGORIZATION TOOL & BILL METADATA SCANNER */}
          <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white rounded-2xl border border-slate-800 shadow-md p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-gradient-to-tr from-indigo-500 to-emerald-400 text-slate-950 rounded-xl shadow-inner font-extrabold flex items-center justify-center">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-sm tracking-tight text-white flex items-center gap-2">
                      <span>Automated Expense Categorizer</span>
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        Bill Metadata Scanner
                      </span>
                    </h3>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Analyzes bill metadata (Transports, Stereo Dye Tooling, Labour & Extrusions) to suggest expense categories automatically.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  id="expense-hub-auto-extract-btn"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent('open_bill_extractor', { detail: { docType: 'purchase_bill' } }));
                  }}
                  className="px-3 py-1.5 text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1.5 border border-indigo-400/40"
                  title="Upload Purchase Invoice / Vendor Bill to extract line items, GST ITC, and payee automatically"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-200 animate-pulse" />
                  <span>Extract Purchase Bill (AI)</span>
                </button>

                <span className="text-[11px] font-bold text-slate-300 bg-slate-800/80 px-3 py-1 rounded-xl border border-slate-700/80">
                  {activeSuggestions.length} Auto-Suggestions
                </span>

                {activeSuggestions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRecordAllSuggestions}
                    className="px-3.5 py-1.5 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Record All ({activeSuggestions.length})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsCategorizerExpanded(!isCategorizerExpanded)}
                  className="p-1.5 text-slate-400 hover:text-white bg-slate-800/80 rounded-lg border border-slate-700 cursor-pointer text-xs font-bold"
                  title={isCategorizerExpanded ? 'Minimize Tool' : 'Expand Tool'}
                >
                  {isCategorizerExpanded ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {isCategorizerExpanded && (
              <div className="space-y-4">
                {/* Live Sandbox & Rule Test Utility */}
                <div className="bg-slate-800/70 p-3.5 rounded-xl border border-slate-700/80 flex flex-col md:flex-row items-center justify-between gap-3">
                  <div className="flex items-center gap-2 w-full md:w-auto flex-1">
                    <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-xs font-bold text-slate-300 shrink-0">Live Rule Tester:</span>
                    <input
                      type="text"
                      value={sandboxQuery}
                      onChange={(e) => setSandboxQuery(e.target.value)}
                      placeholder="Type memo, e.g. Shreeji transport tempo freight, operator salary, machine dye..."
                      className="w-full text-xs bg-slate-900 border border-slate-700 text-white placeholder-slate-500 rounded-lg px-3 py-1.5 focus:outline-hidden focus:border-indigo-400 font-medium"
                    />
                  </div>

                  {sandboxQuery.trim() && (() => {
                    const matched = autoCategorizeExpenseText(sandboxQuery);
                    return (
                      <div className="flex items-center gap-2 shrink-0 bg-slate-900/90 border border-slate-700/90 px-3 py-1.5 rounded-lg text-xs">
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Suggested:</span>
                        <span className="font-bold text-emerald-400 flex items-center gap-1">
                          <Tag className="w-3 h-3" />
                          {matched.label}
                        </span>
                        <span className="text-[10px] bg-indigo-900/80 text-indigo-300 font-extrabold px-1.5 py-0.5 rounded border border-indigo-700">
                          {matched.confidence}% Match
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setTitle(sandboxQuery);
                            setCategory(matched.category);
                            setIsAddExpenseOpen(true);
                          }}
                          className="px-2 py-0.5 text-[10px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded cursor-pointer ml-1"
                        >
                          + Record
                        </button>
                      </div>
                    );
                  })()}
                </div>

                {/* Suggestions Filter Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <span className="text-slate-400 text-[11px] font-semibold mr-1 flex items-center gap-1">
                      <Filter className="w-3 h-3 text-slate-400" />
                      Filter Category:
                    </span>
                    {[
                      { id: 'all', label: `All (${activeSuggestions.length})` },
                      { id: 'transportation', label: 'Transport / Freight' },
                      { id: 'salary', label: 'Labour & Wages' },
                      { id: 'maintenance', label: 'Dye & Maintenance' },
                      { id: 'other', label: 'Raw Materials' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCategorizerCategoryFilter(tab.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          categorizerCategoryFilter === tab.id
                            ? 'bg-emerald-500 text-slate-950 font-black'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <span className="text-[11px] text-slate-400 italic">
                    Click "Record Voucher" to log into official expense ledger
                  </span>
                </div>

                {/* Suggestions List */}
                {filteredSuggestions.length === 0 ? (
                  <div className="p-6 text-center bg-slate-800/40 rounded-xl border border-dashed border-slate-700/80 text-xs text-slate-400">
                    <Lightbulb className="w-5 h-5 text-amber-400 mx-auto mb-1.5 opacity-80" />
                    <span>No pending expense suggestions for this filter. All bill metadata expenses are synchronized!</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredSuggestions.map((sug) => {
                      const currentCategory = customCategoryOverrides[sug.id] || sug.suggestedCategory;

                      return (
                        <div
                          key={sug.id}
                          className="bg-slate-800/80 hover:bg-slate-800 rounded-xl border border-slate-700/80 p-4 transition-all space-y-3 flex flex-col justify-between"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-800/80 flex items-center gap-1">
                                {sug.matchedRule}
                              </span>
                              <span className="text-[10px] text-emerald-400 font-mono font-bold bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-800">
                                {sug.confidencePercent}% Confidence
                              </span>
                            </div>

                            <div>
                              <h4 className="font-bold text-xs text-white leading-snug">
                                {sug.suggestedTitle}
                              </h4>
                              <p className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                                <span className="font-semibold text-slate-300">Trigger:</span> {sug.triggerDescription}
                              </p>
                            </div>

                            <div className="flex items-center justify-between pt-1 border-t border-slate-700/60 text-xs">
                              <span className="text-[11px] text-slate-400">
                                Payee: <strong className="text-slate-200">{sug.recipientName}</strong>
                              </span>
                              <span className="font-black text-emerald-400 text-sm">
                                {formatCurrency(sug.suggestedAmount)}
                              </span>
                            </div>
                          </div>

                          {/* Category Selector & Actions */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-700/80">
                            <div className="flex items-center gap-1.5 flex-1">
                              <span className="text-[10px] font-bold text-slate-400 uppercase shrink-0">Cat:</span>
                              <select
                                value={currentCategory}
                                onChange={(e) =>
                                  setCustomCategoryOverrides({
                                    ...customCategoryOverrides,
                                    [sug.id]: e.target.value as ExpenseCategory,
                                  })
                                }
                                className="text-xs bg-slate-900 text-slate-200 border border-slate-700 rounded-lg px-2 py-1 font-semibold w-full focus:outline-none focus:border-indigo-400"
                              >
                                {categories.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.label} {c.isCustom ? '(Custom)' : ''}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleDismissSuggestion(sug.id)}
                                className="px-2.5 py-1 text-xs font-bold text-slate-400 hover:text-rose-400 hover:bg-slate-700/60 rounded-lg cursor-pointer transition-all"
                                title="Dismiss Suggestion"
                              >
                                Dismiss
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRecordSuggestion(sug)}
                                className="px-3 py-1 text-xs font-extrabold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg cursor-pointer transition-all shadow-xs flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Record Voucher</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Dynamic Filtered Expenses Summary Card */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 border border-slate-800 shadow-md transition-all">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30 font-bold flex items-center justify-center">
                  <Calculator className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-sm tracking-tight text-white">
                      Filtered Expenses Summary
                    </h3>
                    {filteredExpensesSummary.isFilteredActive ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 animate-pulse">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Live Filters Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                        Showing All Records
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Calculates total sum, voucher counts, and ITC tax credits dynamically as search queries and date filters change.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                <button
                  type="button"
                  onClick={handleDownloadPdfReport}
                  className="px-3.5 py-1.5 text-xs font-extrabold text-white bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/30 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
                  title="Generate and download printable PDF containing summary statistics and filtered table"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-100" />
                  <span>Download Expense Report</span>
                </button>

                {filteredExpensesSummary.isFilteredActive && (
                  <button
                    type="button"
                    onClick={() => {
                      handleClearMultiCategories();
                      setExpenseSearch('');
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-rose-300 hover:text-white bg-rose-950/60 hover:bg-rose-900/80 border border-rose-800/80 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reset All Filters</span>
                  </button>
                )}
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4">
              {/* Card 1: Total Sum */}
              <div className="bg-slate-800/60 rounded-xl p-3.5 border border-slate-700/60 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                  <span>Filtered Total Sum</span>
                  <IndianRupee className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-black tracking-tight text-emerald-400">
                    {formatCurrency(filteredExpensesSummary.totalAmount)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1 font-medium">
                    <span>{filteredExpensesSummary.percentageOfTotal.toFixed(1)}% of total logged</span>
                    <span className="text-slate-500">({formatCurrency(filteredExpensesSummary.totalAllAmount)})</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Filtered Record Count */}
              <div className="bg-slate-800/60 rounded-xl p-3.5 border border-slate-700/60 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                  <span>Matching Records</span>
                  <ReceiptIndianRupee className="w-4 h-4 text-indigo-400" />
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-black tracking-tight text-white">
                    {filteredExpensesSummary.count} <span className="text-xs font-semibold text-slate-400">Vouchers</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-medium">
                    {filteredExpensesSummary.count} of {filteredExpensesSummary.totalRecordsCount} total expense entries
                  </div>
                </div>
              </div>

              {/* Card 3: Eligible GST ITC */}
              <div className="bg-slate-800/60 rounded-xl p-3.5 border border-slate-700/60 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                  <span>Eligible GST ITC</span>
                  <FileCheck2 className="w-4 h-4 text-blue-400" />
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-black tracking-tight text-blue-400">
                    {formatCurrency(filteredExpensesSummary.totalGst)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-medium">
                    Input Tax Credit on filtered items
                  </div>
                </div>
              </div>

              {/* Card 4: Average Expense per Voucher */}
              <div className="bg-slate-800/60 rounded-xl p-3.5 border border-slate-700/60 flex flex-col justify-between">
                <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                  <span>Average / Voucher</span>
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                </div>
                <div className="mt-2">
                  <div className="text-2xl font-black tracking-tight text-amber-400">
                    {formatCurrency(filteredExpensesSummary.avgAmount)}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 font-medium">
                    Mean amount across filtered subset
                  </div>
                </div>
              </div>
            </div>

            {/* Active Filters Summary Strip */}
            {filteredExpensesSummary.isFilteredActive && (
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Active Filters:</span>
                {expenseSearch && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-950 text-indigo-300 border border-indigo-800 rounded-lg text-[11px] font-semibold">
                    <Search className="w-3 h-3 text-indigo-400" />
                    <span>Query: "{expenseSearch}"</span>
                    <button type="button" onClick={() => setExpenseSearch('')} className="ml-1 text-indigo-400 hover:text-white cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {(startDate || endDate) && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-950 text-indigo-300 border border-indigo-800 rounded-lg text-[11px] font-semibold">
                    <Calendar className="w-3 h-3 text-indigo-400" />
                    <span>Date: {startDate ? formatDate(startDate) : 'Start'} to {endDate ? formatDate(endDate) : 'Today'}</span>
                    <button type="button" onClick={() => { setStartDate(''); setEndDate(''); }} className="ml-1 text-indigo-400 hover:text-white cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {selectedMultiCategories.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-950 text-indigo-300 border border-indigo-800 rounded-lg text-[11px] font-semibold">
                    <Tag className="w-3 h-3 text-indigo-400" />
                    <span>{selectedMultiCategories.length} Categories Selected</span>
                    <button type="button" onClick={() => setSelectedMultiCategories([])} className="ml-1 text-indigo-400 hover:text-white cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
                {categoryFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-indigo-950 text-indigo-300 border border-indigo-800 rounded-lg text-[11px] font-semibold">
                    <Filter className="w-3 h-3 text-indigo-400" />
                    <span>Category: {categoryFilter}</span>
                    <button type="button" onClick={() => setCategoryFilter('all')} className="ml-1 text-indigo-400 hover:text-white cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Multi-Select Category Filter & Table Search Toolbar */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3.5">
            {/* Top Row: Title, Quick Search & Export */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-indigo-50 text-indigo-700 rounded-lg border border-indigo-100">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <span>Category Multi-Filter</span>
                    {selectedMultiCategories.length > 0 && (
                      <span className="text-[10px] bg-indigo-600 text-white font-black px-2 py-0.5 rounded-full">
                        {selectedMultiCategories.length} Selected
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Toggle categories to filter expense records in real-time
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search description, ref no, voucher #..."
                    value={expenseSearch}
                    onChange={(e) => setExpenseSearch(e.target.value)}
                    className="w-full pl-9 pr-8 py-1.5 text-xs bg-slate-50 border border-slate-200/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium transition-all"
                  />
                  {expenseSearch && (
                    <button
                      type="button"
                      onClick={() => setExpenseSearch('')}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-200 cursor-pointer transition-all"
                      title="Clear Search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleDownloadPdfReport}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 rounded-xl transition-all cursor-pointer shadow-2xs"
                  title="Download clean printable PDF report with summary metrics and filtered table"
                >
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Download PDF Report</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsExportModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl transition-all cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Export Report</span>
                </button>
              </div>
            </div>

            {/* Category Toggle Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {/* All Categories Toggle Button */}
              <button
                type="button"
                onClick={handleClearMultiCategories}
                className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedMultiCategories.length === 0 && categoryFilter === 'all'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/80'
                }`}
              >
                <span>All Categories</span>
                <span className={`text-[10px] font-black px-1.5 py-0.2 rounded-full ${
                  selectedMultiCategories.length === 0 && categoryFilter === 'all'
                    ? 'bg-slate-700 text-slate-100'
                    : 'bg-slate-200 text-slate-700'
                }`}>
                  {expenses.length}
                </span>
              </button>

              <div className="h-4 w-px bg-slate-200 my-auto mx-1" />

              {/* Individual Category Filter Chips */}
              {multiCategoryFilterList.map((cat) => {
                const isSelected = selectedMultiCategories.includes(cat.id);
                const info = categoryCounts[cat.id] || { count: 0, total: 0 };
                const IconComponent = cat.icon;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleToggleMultiCategory(cat.id)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? cat.activeClass
                        : 'bg-slate-50 hover:bg-slate-100/80 text-slate-700 border-slate-200/80'
                    }`}
                  >
                    <IconComponent className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-slate-500'}`} />
                    <span>{cat.shortLabel}</span>

                    {/* Count Badge */}
                    <span className={`text-[10px] font-extrabold px-1.5 py-0.2 rounded-md ${
                      isSelected ? 'bg-white/25 text-white' : 'bg-slate-200/80 text-slate-700'
                    }`}>
                      {info.count}
                    </span>

                    {/* Checkmark indicator */}
                    {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3] ml-0.5" />}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setIsCategorySettingsOpen(true)}
                className="px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:text-indigo-600 hover:bg-indigo-50/80 rounded-xl border border-slate-200 transition-all cursor-pointer flex items-center gap-1 shrink-0"
                title="Add, edit, or delete custom categories"
              >
                <Settings className="w-3.5 h-3.5 text-slate-500" />
                <span>Manage</span>
              </button>

              {/* Reset Button if multi-select, search, or date range active */}
              {(selectedMultiCategories.length > 0 || categoryFilter !== 'all' || expenseSearch !== '' || startDate !== '' || endDate !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    handleClearMultiCategories();
                    setExpenseSearch('');
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="ml-auto text-xs font-extrabold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear All Filters</span>
                </button>
              )}
            </div>

            {/* Date Range Picker Component Bar */}
            <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/60 p-3 rounded-xl border border-slate-100">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <div className="p-1 bg-indigo-100 text-indigo-700 rounded-md">
                    <Calendar className="w-3.5 h-3.5" />
                  </div>
                  <span>Date Range:</span>
                </div>

                {/* From Date Input */}
                <div className="flex items-center gap-1.5 bg-white border border-slate-200/80 rounded-xl px-2.5 py-1 shadow-2xs focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">From:</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                  />
                  {startDate && (
                    <button
                      type="button"
                      onClick={() => setStartDate('')}
                      className="text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
                      title="Clear Start Date"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <span className="text-slate-400 font-extrabold text-xs">–</span>

                {/* To Date Input */}
                <div className="flex items-center gap-1.5 bg-white border border-slate-200/80 rounded-xl px-2.5 py-1 shadow-2xs focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">To:</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
                  />
                  {endDate && (
                    <button
                      type="button"
                      onClick={() => setEndDate('')}
                      className="text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer"
                      title="Clear End Date"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Active Date Range Badge */}
                {(startDate || endDate) && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-600 text-white rounded-xl font-bold text-xs shadow-2xs animate-in fade-in duration-150">
                    <Clock className="w-3.5 h-3.5 text-indigo-200" />
                    <span>
                      {startDate ? formatDate(startDate) : 'Beginning'} to {endDate ? formatDate(endDate) : 'Today'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleApplyDatePreset('clear')}
                      className="ml-1 text-indigo-200 hover:text-white cursor-pointer transition-colors"
                      title="Clear Date Range Filter"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Date Presets Quick Chips */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mr-0.5">Quick Presets:</span>
                {[
                  { id: 'today', label: 'Today' },
                  { id: 'this_week', label: 'This Week' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_30', label: 'Last 30 Days' },
                  { id: 'this_fy', label: 'This FY (Apr-Mar)' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleApplyDatePreset(p.id as any)}
                    className="px-2.5 py-1 bg-white hover:bg-indigo-50 hover:text-indigo-900 text-slate-700 rounded-lg text-[11px] font-bold border border-slate-200/80 shadow-2xs transition-all cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
                {(startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => handleApplyDatePreset('clear')}
                    className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-[11px] font-extrabold border border-rose-200/80 transition-all cursor-pointer"
                  >
                    Reset Range
                  </button>
                )}
              </div>
            </div>

            {/* Quick Presets & Category Summary Line */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-[11px] font-medium text-slate-500">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-slate-400 text-[10px] uppercase tracking-wider">Quick Filter Groups:</span>
                <button
                  type="button"
                  onClick={() => setSelectedMultiCategories(['transportation', 'utility', 'other'])}
                  className="px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-100 rounded-md text-[10px] font-bold cursor-pointer transition-all"
                >
                  🚚 Transport + Utilities + Raw Materials
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMultiCategories(['salary', 'maintenance'])}
                  className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-100 rounded-md text-[10px] font-bold cursor-pointer transition-all"
                >
                  👷 Staff Salary + Servicing
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMultiCategories(['office', 'tax_govt'])}
                  className="px-2 py-0.5 bg-purple-50 hover:bg-purple-100 text-purple-100 rounded-md text-[10px] font-bold cursor-pointer transition-all"
                >
                  💼 Office Admin + Govt Fees
                </button>
              </div>

              <div className="font-extrabold text-slate-700">
                Showing <span className="text-indigo-600">{filteredExpenses.length}</span> of {expenses.length} expense records (Total: <span className="text-emerald-600">{formatCurrency(filteredExpenses.reduce((sum, e) => sum + e.amount, 0))}</span>)
              </div>
            </div>
          </div>

          {/* Bulk Selection Action Bar */}
          {selectedExpenseIds.length > 0 && (
            <div className="bg-gradient-to-r from-rose-50 via-indigo-50 to-slate-50 p-3.5 sm:p-4 rounded-2xl border-2 border-indigo-200/90 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-xs">
                  <CheckSquare className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-900">
                      {selectedExpenseIds.length} {selectedExpenseIds.length === 1 ? 'Expense' : 'Expenses'} Selected
                    </span>
                    <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      Total: {formatCurrency(selectedTotalAmount)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Toggle checkboxes on table rows to add or remove items, or use the master header checkbox to select all visible entries.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedExpenseIds([])}
                  className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-all cursor-pointer shadow-2xs"
                >
                  Deselect All
                </button>
                <button
                  type="button"
                  onClick={() => setIsBulkDeleteConfirmOpen(true)}
                  className="px-4 py-1.5 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-all cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Selected ({selectedExpenseIds.length})</span>
                </button>
              </div>
            </div>
          )}

          {/* Expenses Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-4 py-2 bg-indigo-50/50 border-b border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5 font-medium">
                <Edit3 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span><strong>Fast Inline Corrections:</strong> Click on any Category badge or Amount value (or the pencil button) to modify records on the fly.</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="py-3 px-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={isAllFilteredSelected && filteredExpenses.length > 0}
                        ref={(el) => {
                          if (el) {
                            el.indeterminate = isSomeFilteredSelected && !isAllFilteredSelected;
                          }
                        }}
                        onChange={handleToggleSelectAll}
                        className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                        title={isAllFilteredSelected ? "Deselect all visible expenses" : "Select all visible expenses"}
                      />
                    </th>
                    <th className="py-3 px-4">Voucher No</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Expense Particulars</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Recipient / Payee</th>
                    <th className="py-3 px-4">Payment Mode</th>
                    <th className="py-3 px-4">Notes / Remarks</th>
                    <th className="py-3 px-4">ITC GST</th>
                    <th className="py-3 px-4">Amount (₹)</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-slate-400">
                        No expenses logged yet. Click "Record New Expense" to add your first expense entry.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => {
                      const isSelected = selectedExpenseIds.includes(exp.id);
                      const isEditing = editingExpenseId === exp.id;

                      if (isEditing) {
                        return (
                          <tr
                            key={exp.id}
                            className="bg-indigo-50/90 border-y-2 border-indigo-500 shadow-xs animate-in fade-in duration-150"
                          >
                            <td className="py-3 px-4 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectExpense(exp.id)}
                                className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                              />
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-900">{exp.receiptRef || '-'}</td>
                            <td className="py-3 px-4">{formatDate(exp.date)}</td>
                            <td className="py-3 px-4 font-semibold text-slate-900">{exp.title}</td>
                            <td className="py-3 px-4 min-w-[170px]">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-black uppercase text-indigo-700">Category</span>
                                <select
                                  value={inlineCategory}
                                  onChange={(e: any) => setInlineCategory(e.target.value)}
                                  className="w-full text-xs p-1.5 font-bold border-2 border-indigo-500 rounded-lg bg-white text-slate-900 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
                                  autoFocus
                                >
                                  {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.label} {c.isCustom ? '(Custom)' : ''}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-700">{exp.recipientName || '-'}</td>
                            <td className="py-3 px-4 capitalize font-medium text-slate-600">
                              {exp.paymentMode.replace('_', ' ')}
                            </td>
                            <td className="py-3 px-4 min-w-[160px]">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-black uppercase text-indigo-700">Notes / Remarks</span>
                                <input
                                  type="text"
                                  value={inlineNotes}
                                  onChange={(e) => setInlineNotes(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveInlineEdit(exp);
                                    if (e.key === 'Escape') handleCancelInlineEdit();
                                  }}
                                  className="w-full text-xs p-1 font-medium border-2 border-indigo-500 rounded-lg bg-white text-slate-900 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30"
                                  placeholder="Notes / Remarks"
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              {exp.isGstDeductible ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                  <CheckCircle className="w-3 h-3 text-emerald-600" />
                                  <span>₹{((Number(inlineAmount || 0) * (exp.gstRate || 0)) / 100).toFixed(2)} ({exp.gstRate}%)</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Non-GST</span>
                              )}
                            </td>
                            <td className="py-3 px-4 min-w-[130px]">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-black uppercase text-indigo-700">Amount (₹)</span>
                                <div className="relative flex items-center">
                                  <span className="absolute left-2 text-xs font-bold text-indigo-600">₹</span>
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    value={inlineAmount}
                                    onChange={(e) => setInlineAmount(e.target.value ? parseFloat(e.target.value) : '')}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveInlineEdit(exp);
                                      if (e.key === 'Escape') handleCancelInlineEdit();
                                    }}
                                    className="w-full text-xs pl-5 pr-2 py-1 font-extrabold border-2 border-indigo-500 rounded-lg bg-white text-slate-900 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30"
                                    placeholder="Amount"
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlineEdit(exp)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all shadow-2xs cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                                  title="Save Inline Edit (Press Enter)"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleCancelInlineEdit}
                                  className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition-all cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                                  title="Cancel Edit (Press Esc)"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr
                          key={exp.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-indigo-50/70 hover:bg-indigo-100/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectExpense(exp.id)}
                              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                            />
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">{exp.receiptRef || '-'}</td>
                          <td className="py-3 px-4">{formatDate(exp.date)}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{exp.title}</td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => handleStartInlineEdit(exp)}
                              className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-900 border border-slate-200/80 hover:border-indigo-200 transition-all cursor-pointer text-left"
                              title="Click to inline-edit category"
                            >
                              {getCategoryIcon(exp.category)}
                              <span>{getCategoryLabel(exp.category)}</span>
                              <Edit3 className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 opacity-60 group-hover:opacity-100 transition-all" />
                            </button>
                          </td>
                          <td className="py-3 px-4 text-slate-700">{exp.recipientName || '-'}</td>
                          <td className="py-3 px-4 capitalize font-medium text-slate-600">
                            {exp.paymentMode.replace('_', ' ')}
                          </td>
                          <td className="py-3 px-4 max-w-[200px]">
                            {exp.notes ? (
                              <span className="text-slate-700 text-xs font-medium block truncate" title={exp.notes}>
                                {exp.notes}
                              </span>
                            ) : (
                              <span className="text-slate-300 text-xs italic">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {exp.isGstDeductible ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                <CheckCircle className="w-3 h-3 text-emerald-600" />
                                <span>₹{exp.gstAmount?.toFixed(2)} ({exp.gstRate}%)</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">Non-GST</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-extrabold text-slate-900">
                            <button
                              type="button"
                              onClick={() => handleStartInlineEdit(exp)}
                              className="group inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-indigo-50 hover:text-indigo-900 border border-transparent hover:border-indigo-200 transition-all cursor-pointer text-left font-extrabold"
                              title="Click to inline-edit amount"
                            >
                              <span>{formatCurrency(exp.amount)}</span>
                              <Edit3 className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-all" />
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setScanTargetExpense(exp);
                                  setIsScanModalOpen(true);
                                }}
                                className={`p-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                                  exp.attachments && exp.attachments.length > 0
                                    ? 'text-emerald-800 bg-emerald-100 hover:bg-emerald-200 font-black text-[10px] px-2 border border-emerald-300 shadow-2xs'
                                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                                }`}
                                title={
                                  exp.attachments && exp.attachments.length > 0
                                    ? `${exp.attachments.length} receipt photo(s) attached. Click to view or scan more.`
                                    : 'Scan & Attach Receipt Photo using Camera'
                                }
                              >
                                <Camera className="w-4 h-4 text-emerald-600" />
                                {exp.attachments && exp.attachments.length > 0 && (
                                  <span>{exp.attachments.length}</span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartInlineEdit(exp)}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                title="Inline Edit Amount or Category"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(exp.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Delete Expense Entry"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FIXED DEPOSITS & INTEREST */}
      {activeTab === 'fds' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold uppercase">Total FD Investments</span>
              <div className="text-xl font-extrabold text-indigo-950 mt-1">
                {formatCurrency(totalFdPrincipal)}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">{fixedDeposits.length} Bank Deposits Active</p>
            </div>

            <div className="bg-emerald-50 p-4 rounded-2xl border border-emerald-200 shadow-xs">
              <span className="text-xs text-emerald-800 font-bold uppercase">Annual Interest Income (P&L)</span>
              <div className="text-xl font-extrabold text-emerald-900 mt-1">
                {formatCurrency(totalFdInterestIncome)}
              </div>
              <p className="text-[10px] text-emerald-700 mt-0.5">Added as Other Income in CA Profit & Loss</p>
            </div>

            <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 shadow-xs">
              <span className="text-xs text-amber-800 font-bold uppercase">Total Bank TDS Deducted</span>
              <div className="text-xl font-extrabold text-amber-900 mt-1">
                {formatCurrency(totalTdsDeductedOnFd)}
              </div>
              <p className="text-[10px] text-amber-700 mt-0.5">Claimable in Form 26AS / Income Tax Return</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm">Fixed Deposits Ledger — Jainam ERP</h3>
              </div>
              <button
                onClick={() => setIsAddFdOpen(true)}
                className="px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New FD Entry</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-100/70 text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Bank Name & Branch</th>
                    <th className="py-3 px-4">FD / Account No</th>
                    <th className="py-3 px-4">Principal (₹)</th>
                    <th className="py-3 px-4">Interest Rate</th>
                    <th className="py-3 px-4">Annual Interest (₹)</th>
                    <th className="py-3 px-4">Bank TDS (₹)</th>
                    <th className="py-3 px-4">Maturity Date</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fixedDeposits.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        No Fixed Deposits recorded yet. Click "New FD Entry" to add your bank interest income.
                      </td>
                    </tr>
                  ) : (
                    fixedDeposits.map((fd) => (
                      <tr key={fd.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-bold text-slate-900">{fd.bankName}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{fd.accountOrFdNumber}</td>
                        <td className="py-3 px-4 font-extrabold text-indigo-900">{formatCurrency(fd.principalAmount)}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold">
                            {fd.interestRate}% p.a.
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-emerald-700">
                          {formatCurrency(fd.annualInterestEarned)}
                        </td>
                        <td className="py-3 px-4 text-amber-700 font-semibold">
                          {formatCurrency(fd.tdsAmount || 0)}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-600">{formatDate(fd.maturityDate)}</td>
                        <td className="py-3 px-4 text-right">
                          {onDeleteFixedDeposit && (
                            <button
                              onClick={() => onDeleteFixedDeposit(fd.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                              title="Delete FD Entry"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CA PROFIT & LOSS STATEMENT */}
      {activeTab === 'pnl' && (
        <div className="space-y-6">
          {/* Recharts Monthly Profit Trend Section */}
          <MonthlyProfitTrendSection bills={bills} expenses={expenses} />

          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
            <div className="flex items-center justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Jainam ERP — Statement of Profit & Loss</h3>
                <p className="text-xs text-slate-500">Comprehensive CA Income, Expenses & Bank FD Interest Breakdown</p>
              </div>
              <div className="text-right">
                <span className="text-xs font-semibold text-slate-500">Net Business Profit Margin</span>
                <div className="text-xl font-extrabold text-emerald-600">
                  {netProfitMarginPercent.toFixed(2)}%
                </div>
              </div>
            </div>

            {/* Income & Cost Grid */}
            <div className="grid md:grid-cols-2 gap-6">
              {/* Sales Revenue */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                <div className="flex items-center justify-between font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                  <span>1. Gross Sales Turnover</span>
                  <span className="text-emerald-700">{formatCurrency(totalGrossTurnover)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• GST Tax Invoices Sales</span>
                  <span className="font-semibold">{formatCurrency(grossSalesGst)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• Non-GST Estimates Sales</span>
                  <span className="font-semibold">{formatCurrency(grossSalesNonGst)}</span>
                </div>
              </div>

              {/* COGS Purchases */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
                <div className="flex items-center justify-between font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                  <span>2. Cost of Goods Sold (Purchases)</span>
                  <span className="text-purple-700">{formatCurrency(totalCostOfGoodsSold)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• Mill GST Purchases</span>
                  <span className="font-semibold">{formatCurrency(grossPurchasesGst)}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-600 pl-3">
                  <span>• Direct Non-GST Purchases</span>
                  <span className="font-semibold">{formatCurrency(grossPurchasesNonGst)}</span>
                </div>
              </div>
            </div>

            {/* Gross Trading Profit Highlight */}
            <div className="bg-indigo-50/70 p-4 rounded-2xl border border-indigo-200/80 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-indigo-900">GROSS TRADING PROFIT (Sales - Purchases)</span>
                <p className="text-[11px] text-indigo-700">Profit from manufacturing & trading bags before expenses</p>
              </div>
              <div className="text-xl font-extrabold text-indigo-950">
                {formatCurrency(grossProfit)}
              </div>
            </div>

            {/* Other Business Income (FD Interest) */}
            <div className="bg-emerald-50/80 p-4 rounded-2xl border border-emerald-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-emerald-700" />
                  <span className="text-xs font-bold text-emerald-950">OTHER INCOME: Bank Fixed Deposit (FD) Interest</span>
                </div>
                <p className="text-[11px] text-emerald-700 mt-0.5">Interest earned on Jainam ERP company bank reserves</p>
              </div>
              <div className="text-lg font-extrabold text-emerald-800">
                + {formatCurrency(totalFdInterestIncome)}
              </div>
            </div>

            {/* Less: Operating Expenses */}
            <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
              <div className="flex items-center justify-between font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
                <span>3. Operating & Administrative Expenses</span>
                <span className="text-rose-700">{formatCurrency(totalOperatingExpenses)}</span>
              </div>
              <div className="grid sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Staff Salaries & Wages</span>
                  <span className="font-bold">{formatCurrency(salaryExpenses)}</span>
                </div>
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Transportation & Bilty Freight</span>
                  <span className="font-bold">{formatCurrency(transportExpenses)}</span>
                </div>
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Electricity & Factory Power</span>
                  <span className="font-bold">{formatCurrency(utilityExpenses)}</span>
                </div>
                <div className="flex items-center justify-between bg-white p-2 rounded-xl border border-slate-200/60">
                  <span>Machine Servicing & Maintenance</span>
                  <span className="font-bold">{formatCurrency(maintenanceExpenses)}</span>
                </div>
              </div>
            </div>

            {/* Final Net Profit Banner */}
            <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center justify-between shadow-md">
              <div>
                <span className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
                  FINAL NET BUSINESS PROFIT (Trading + FD Interest - Expenses)
                </span>
                <h4 className="text-2xl font-extrabold text-white mt-0.5">
                  {formatCurrency(netOperatingProfit)}
                </h4>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-400">CA Status</span>
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 mt-0.5">
                  <CheckCircle className="w-4 h-4" />
                  <span>Auditing Balanced</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CA BALANCE SHEET */}
      {activeTab === 'balancesheet' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">Jainam ERP — Balance Sheet (Financial Position)</h3>
              <p className="text-xs text-slate-500">Statement of Assets, Liabilities & Capital Equity</p>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              {/* ASSETS */}
              <div className="space-y-4 border border-emerald-200 bg-emerald-50/30 p-5 rounded-2xl">
                <div className="flex items-center justify-between text-emerald-950 font-extrabold border-b border-emerald-200 pb-2">
                  <span>TOTAL BUSINESS ASSETS</span>
                  <span>{formatCurrency(totalAssets)}</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-slate-700">Accounts Receivable (Customer Outstandings)</span>
                    <span className="font-bold text-emerald-800">{formatCurrency(customerReceivables)}</span>
                  </div>
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-slate-700">Bank Fixed Deposits (FD Principal Investments)</span>
                    <span className="font-bold text-indigo-800">{formatCurrency(totalFdPrincipal)}</span>
                  </div>
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-emerald-100">
                    <span className="text-slate-700">Estimated Cash & Bank Liquidity</span>
                    <span className="font-bold text-emerald-800">{formatCurrency(netCashBankInHand)}</span>
                  </div>
                </div>
              </div>

              {/* LIABILITIES */}
              <div className="space-y-4 border border-rose-200 bg-rose-50/30 p-5 rounded-2xl">
                <div className="flex items-center justify-between text-rose-950 font-extrabold border-b border-rose-200 pb-2">
                  <span>CURRENT LIABILITIES</span>
                  <span>{formatCurrency(manufacturerPayables + netGstPayableToGovt)}</span>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-rose-100">
                    <span className="text-slate-700">Accounts Payable (Manufacturer Dues)</span>
                    <span className="font-bold text-rose-800">{formatCurrency(manufacturerPayables)}</span>
                  </div>
                  <div className="flex items-center justify-between bg-white p-2.5 rounded-xl border border-rose-100">
                    <span className="text-slate-700">Net GST Output Tax Payable to Govt</span>
                    <span className="font-bold text-rose-800">{formatCurrency(netGstPayableToGovt)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* NET WORTH EQUITY */}
            <div className="bg-slate-900 text-white p-5 rounded-2xl flex items-center justify-between">
              <div>
                <span className="text-xs text-indigo-400 font-bold">NET BUSINESS WORTH (Assets - Liabilities)</span>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {formatCurrency(totalAssets - (manufacturerPayables + netGstPayableToGovt))}
                </div>
              </div>
              <div className="text-xs text-right text-slate-400">
                Calculated automatically from real billing, purchase & FD ledgers
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FINANCIAL YEAR GST SUMMARY REPORT (GSTR-1 & GSTR-3B) */}
      {activeTab === 'gst' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-6">
            {/* Header & FY Selection Bar */}
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-900">
                      Financial Year GST Summary Report
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      GSTR-1 Outward Sales Tax Liability vs GSTR-3B Inward Supplies & Eligible Input Tax Credit (ITC)
                    </p>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-3 flex-wrap w-full lg:w-auto justify-start lg:justify-end">
                {/* FY Filter Selector */}
                <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-extrabold border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setGstFyFilter('current_fy')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      gstFyFilter === 'current_fy'
                        ? 'bg-white text-indigo-950 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Current FY ({currentFyStartYear}-{(currentFyStartYear + 1).toString().slice(-2)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGstFyFilter('prev_fy')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      gstFyFilter === 'prev_fy'
                        ? 'bg-white text-indigo-950 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Prev FY ({currentFyStartYear - 1}-{currentFyStartYear.toString().slice(-2)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGstFyFilter('all')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      gstFyFilter === 'all'
                        ? 'bg-white text-indigo-950 shadow-2xs font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Time
                  </button>
                </div>

                {/* Export Report Button */}
                <button
                  type="button"
                  onClick={handleExportGstReportCsv}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CA Audit Report (.csv)</span>
                </button>
              </div>
            </div>

            {/* Period Badge & Quick Alert Banner */}
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80 text-xs text-slate-700 font-semibold flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600 shrink-0" />
                <span>
                  Reporting Period: <strong className="text-slate-900">{fyLabelStr}</strong> ({fyStartDateStr ? `${fyStartDateStr} to ${fyEndDateStr}` : 'All Invoices & Vouchers'})
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px]">
                <span className="text-indigo-800 font-bold bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200">
                  GSTR-1 Invoices: {fyGstBills.length}
                </span>
                <span className="text-emerald-800 font-bold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                  GSTR-3B Expense Vouchers: {fyDeductibleExpenses.length}
                </span>
              </div>
            </div>

            {/* Metric KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: GSTR-1 Sales Tax Liability */}
              <div className="bg-gradient-to-br from-indigo-50/90 to-slate-50 p-5 rounded-2xl border border-indigo-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-900 uppercase tracking-wider">
                    1. GSTR-1 Outward Supplies
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-indigo-100 text-indigo-800 border border-indigo-300">
                    Sales Tax Collected
                  </span>
                </div>
                <div className="text-2xl font-black text-indigo-950">
                  {formatCurrency(fyGstr1OutputGst)}
                </div>
                <div className="pt-2 border-t border-indigo-100/80 text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex justify-between">
                    <span>Taxable Sales:</span>
                    <strong className="text-slate-900">{formatCurrency(fyGstr1TaxableSales)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Gross Invoice Value:</span>
                    <strong className="text-slate-900">{formatCurrency(fyGstr1GrossInvoiceValue)}</strong>
                  </div>
                </div>
              </div>

              {/* Card 2: GSTR-3B Input Tax Credit (ITC) */}
              <div className="bg-gradient-to-br from-emerald-50/90 to-slate-50 p-5 rounded-2xl border border-emerald-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-900 uppercase tracking-wider">
                    2. GSTR-3B Eligible ITC
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Inward Tax Credit
                  </span>
                </div>
                <div className="text-2xl font-black text-emerald-950">
                  {formatCurrency(fyTotalEligibleItc)}
                </div>
                <div className="pt-2 border-t border-emerald-100/80 text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex justify-between">
                    <span>Mfg Purchases ITC:</span>
                    <strong className="text-emerald-900">{formatCurrency(fyGstr3bMfgInputGst)}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Business Expenses ITC:</span>
                    <strong className="text-emerald-900">{formatCurrency(fyGstr3bExpensesInputGst)}</strong>
                  </div>
                </div>
              </div>

              {/* Card 3: Net GST Tax Payable */}
              <div className="bg-gradient-to-br from-amber-50/90 to-slate-50 p-5 rounded-2xl border border-amber-200/80 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-amber-900 uppercase tracking-wider">
                    3. Net GST Payable / Status
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full border ${
                      fyNetGstPayable > 0
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                    }`}
                  >
                    {fyNetGstPayable > 0 ? 'Tax Due to Govt' : 'ITC Carryforward'}
                  </span>
                </div>
                <div className="text-2xl font-black text-amber-950">
                  {formatCurrency(fyNetGstPayable)}
                </div>
                <div className="pt-2 border-t border-amber-100/80 text-[11px] text-slate-600 space-y-0.5">
                  <div className="flex justify-between">
                    <span>Output Tax minus ITC:</span>
                    <strong className={fyNetGstPayable > 0 ? 'text-amber-900' : 'text-emerald-800'}>
                      {fyNetGstPayable > 0 ? formatCurrency(fyNetGstPayable) : '₹0 (Fully Offset)'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Excess Credit Balance:</span>
                    <strong className="text-emerald-800">{formatCurrency(fyExcessItc)}</strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed GSTR-1 vs GSTR-3B Computation Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="bg-slate-900 text-white px-4 py-3 font-extrabold text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ReceiptIndianRupee className="w-4 h-4 text-amber-300" />
                  <span>GSTR-1 & GSTR-3B Tax Filing Computation Breakdown ({fyLabelStr})</span>
                </div>
                <span className="text-[10px] text-slate-300 font-normal">
                  Standard CGST (9%) + SGST (9%) Split
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600 divide-y divide-slate-200">
                  <thead className="bg-slate-100 text-[10px] font-black text-slate-700 uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Tax Head / Return Section</th>
                      <th className="py-3 px-4 text-right">Taxable Value (₹)</th>
                      <th className="py-3 px-4 text-right">CGST (9%) (₹)</th>
                      <th className="py-3 px-4 text-right">SGST (9%) (₹)</th>
                      <th className="py-3 px-4 text-right">Total Tax (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium">
                    {/* GSTR-1 Outward Sales */}
                    <tr className="bg-indigo-50/30 hover:bg-indigo-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-bold text-slate-900 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-600"></span>
                        <span>(A) GSTR-1 Outward Supplies (Sales)</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold">{formatCurrency(fyGstr1TaxableSales)}</td>
                      <td className="py-3.5 px-4 text-right">{formatCurrency(fyGstr1OutputGst / 2)}</td>
                      <td className="py-3.5 px-4 text-right">{formatCurrency(fyGstr1OutputGst / 2)}</td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-indigo-700">{formatCurrency(fyGstr1OutputGst)}</td>
                    </tr>

                    {/* GSTR-3B Mfg Purchases */}
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-800 pl-8">
                        (B1) Inward Supplies — Mill Manufacturing Purchases
                      </td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bMfgTaxablePurchases)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bMfgInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bMfgInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatCurrency(fyGstr3bMfgInputGst)}</td>
                    </tr>

                    {/* GSTR-3B Business Expenses */}
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-semibold text-slate-800 pl-8">
                        (B2) Inward Supplies — GST Deductible Business Expenses
                      </td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bExpensesTaxable)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bExpensesInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyGstr3bExpensesInputGst / 2)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">{formatCurrency(fyGstr3bExpensesInputGst)}</td>
                    </tr>

                    {/* Total Eligible ITC */}
                    <tr className="bg-emerald-50/40 hover:bg-emerald-50/70 font-bold text-slate-900 border-t border-slate-200">
                      <td className="py-3 px-4 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                        <span>(B) Total Eligible Input Tax Credit (ITC) (B1 + B2)</span>
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold">{formatCurrency(fyGstr3bMfgTaxablePurchases + fyGstr3bExpensesTaxable)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyTotalEligibleItc / 2)}</td>
                      <td className="py-3 px-4 text-right">{formatCurrency(fyTotalEligibleItc / 2)}</td>
                      <td className="py-3 px-4 text-right font-black text-emerald-800">{formatCurrency(fyTotalEligibleItc)}</td>
                    </tr>

                    {/* Net Tax Liability Row */}
                    <tr className="bg-slate-900 text-white font-extrabold text-sm">
                      <td className="py-4 px-4 text-amber-300 uppercase tracking-wider flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-amber-400" />
                        <span>NET GST TAX PAYABLE TO GOVT (A - B)</span>
                      </td>
                      <td className="py-4 px-4 text-right text-slate-400">-</td>
                      <td className="py-4 px-4 text-right">{formatCurrency(fyNetGstPayable / 2)}</td>
                      <td className="py-4 px-4 text-right">{formatCurrency(fyNetGstPayable / 2)}</td>
                      <td className="py-4 px-4 text-right text-emerald-400 font-black text-base">
                        {formatCurrency(fyNetGstPayable)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Monthly Trend Recharts Bar Chart */}
            <div className="bg-slate-50/80 p-5 rounded-2xl border border-slate-200/80 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    12-Month Financial Year GST Trend ({fyLabelStr})
                  </h4>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Monthly Output GST (GSTR-1) vs Eligible ITC (GSTR-3B)
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-bold">
                  <span className="flex items-center gap-1.5 text-indigo-700">
                    <span className="w-3 h-3 bg-indigo-600 rounded-xs inline-block"></span>
                    <span>Output GST</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-emerald-700">
                    <span className="w-3 h-3 bg-emerald-500 rounded-xs inline-block"></span>
                    <span>Input ITC</span>
                  </span>
                  <span className="flex items-center gap-1.5 text-amber-800">
                    <span className="w-3 h-1 bg-amber-600 inline-block"></span>
                    <span>Net Payable</span>
                  </span>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={fyMonthlyGstData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      formatter={(val: any) => [formatCurrency(Number(val) || 0), '']}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#fff', borderRadius: '12px', fontSize: '11px' }}
                    />
                    <Bar dataKey="outputGst" name="Output GST (GSTR-1)" fill="#4f46e5" radius={[4, 4, 0, 0]} barSize={16} />
                    <Bar dataKey="inputGst" name="Eligible ITC (GSTR-3B)" fill="#10b981" radius={[4, 4, 0, 0]} barSize={16} />
                    <Line type="monotone" dataKey="netPayable" name="Net Tax Payable" stroke="#d97706" strokeWidth={2.5} dot={{ r: 3 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Month-by-Month Audit Breakdown Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="bg-slate-100 px-4 py-3 border-b border-slate-200 font-extrabold text-xs text-slate-800 flex items-center justify-between">
                <span>Month-by-Month Financial Year Tax Breakdown Ledger</span>
                <span className="text-[10px] text-slate-500 font-normal">
                  All 12 Months (April to March)
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-slate-600 divide-y divide-slate-100">
                  <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Month</th>
                      <th className="py-2.5 px-3 text-right">GSTR-1 Sales (₹)</th>
                      <th className="py-2.5 px-3 text-right">Output GST (₹)</th>
                      <th className="py-2.5 px-3 text-right">Inward Mfg (₹)</th>
                      <th className="py-2.5 px-3 text-right">Expense ITC (₹)</th>
                      <th className="py-2.5 px-3 text-right">Eligible ITC (₹)</th>
                      <th className="py-2.5 px-3 text-right">Net GST Payable (₹)</th>
                      <th className="py-2.5 px-3 text-center">Invoices</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-[11px] font-medium">
                    {fyMonthlyGstData.map((m, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-slate-900">{m.fullMonthName}</td>
                        <td className="py-2.5 px-3 text-right">{formatCurrency(m.salesTaxable)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-indigo-700">{formatCurrency(m.outputGst)}</td>
                        <td className="py-2.5 px-3 text-right">{formatCurrency(m.mfgTaxable)}</td>
                        <td className="py-2.5 px-3 text-right">{formatCurrency(m.expTaxable)}</td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{formatCurrency(m.inputGst)}</td>
                        <td className="py-2.5 px-3 text-right font-black">
                          {m.netPayable > 0 ? (
                            <span className="text-amber-800">{formatCurrency(m.netPayable)}</span>
                          ) : (
                            <span className="text-emerald-700">₹0 (Excess ITC)</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-700">{m.invoiceCount}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-900 text-white font-extrabold text-xs">
                    <tr>
                      <td className="py-3 px-3 uppercase text-amber-300">FY Total Summary</td>
                      <td className="py-3 px-3 text-right">{formatCurrency(fyGstr1TaxableSales)}</td>
                      <td className="py-3 px-3 text-right text-indigo-300">{formatCurrency(fyGstr1OutputGst)}</td>
                      <td className="py-3 px-3 text-right">{formatCurrency(fyGstr3bMfgTaxablePurchases)}</td>
                      <td className="py-3 px-3 text-right">{formatCurrency(fyGstr3bExpensesTaxable)}</td>
                      <td className="py-3 px-3 text-right text-emerald-300">{formatCurrency(fyTotalEligibleItc)}</td>
                      <td className="py-3 px-3 text-right text-emerald-400 font-black">{formatCurrency(fyNetGstPayable)}</td>
                      <td className="py-3 px-3 text-center">{fyGstBills.length}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* TAB 6: BANK RECONCILIATION REPORT */}
      {activeTab === 'bankReconciliation' && (
        <BankReconciliationReport
          bills={bills}
          parties={parties}
          onAddCustomerPayment={onAddCustomerPayment}
        />
      )}

      {/* Record Expense Modal */}
      {isAddExpenseOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-base">Record Business Expense Voucher</h3>
              </div>
              <button
                onClick={() => setIsAddExpenseOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              {/* Smart Auto-Fill from Bill Metadata */}
              <div className="bg-indigo-50/70 p-3 rounded-2xl border border-indigo-100 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-indigo-900">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    Auto-Fill Metadata from Sales / Purchase Bill:
                  </span>
                  {selectedAutoFillBillId && (
                    <button
                      type="button"
                      onClick={() => setSelectedAutoFillBillId('')}
                      className="text-[10px] text-indigo-600 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <select
                  value={selectedAutoFillBillId}
                  onChange={(e) => {
                    const billId = e.target.value;
                    setSelectedAutoFillBillId(billId);
                    if (billId) {
                      const foundBill = bills.find((b) => b.id === billId);
                      if (foundBill) {
                        const sug = getBillMetadataExpenseSuggestions([foundBill], expenses)[0];
                        if (sug) {
                          setTitle(sug.suggestedTitle);
                          setCategory(sug.suggestedCategory);
                          setAmount(sug.suggestedAmount);
                          setRecipientName(sug.recipientName);
                          setReceiptRef(sug.receiptRef);
                        } else {
                          setTitle(`Expense for Bill #${foundBill.billNumber} (${foundBill.customerName})`);
                          setRecipientName(foundBill.transportName || foundBill.manufacturerName || foundBill.customerName);
                          setReceiptRef(`BILL-${foundBill.billNumber}`);
                        }
                      }
                    }
                  }}
                  className="w-full text-xs p-2 border border-indigo-200 rounded-xl bg-white font-medium text-slate-800"
                >
                  <option value="">-- Choose a Bill to Auto-Fill Category & Metadata --</option>
                  {bills.map((b) => (
                    <option key={b.id} value={b.id}>
                      Bill #{b.billNumber} - {b.customerName} ({formatCurrency(b.grandTotalSale)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Expense Title / Particulars
                </label>
                <input
                  type="text"
                  placeholder="e.g. Staff Monthly Salary, Shreeji Transport Freight, Machine Oil"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:border-slate-400"
                />
                {title.trim().length > 3 && (() => {
                  const autoCat = autoCategorizeExpenseText(title);
                  return (
                    <div className="mt-1.5 flex items-center justify-between text-[11px] bg-slate-100 p-2 rounded-xl border border-slate-200">
                      <span className="text-slate-600 font-medium">
                        Smart Category Detected: <strong className="text-slate-900">{autoCat.label}</strong> ({autoCat.confidence}% match)
                      </span>
                      {category !== autoCat.category && (
                        <button
                          type="button"
                          onClick={() => setCategory(autoCat.category)}
                          className="px-2 py-0.5 text-[10px] font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                        >
                          Apply Category
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e: any) => setCategory(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} {c.isCustom ? '(Custom)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 5000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e: any) => setPaymentMode(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                    <option value="qr_code">QR Code / UPI Direct</option>
                    <option value="cash">Petty Cash</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Recipient / Payee Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh (Staff), Shreeji Transport"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Claim Input Tax Credit (ITC GST)?</span>
                  <input
                    type="checkbox"
                    checked={isGstDeductible}
                    onChange={(e) => setIsGstDeductible(e.target.checked)}
                    className="w-4 h-4 rounded-md text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                {isGstDeductible && (
                  <div className="flex items-center gap-3 pt-1">
                    <span className="text-xs text-slate-600">GST Tax Rate:</span>
                    <select
                      value={gstRate}
                      onChange={(e) => setGstRate(parseFloat(e.target.value))}
                      className="text-xs p-1.5 border border-slate-200 rounded-lg bg-white font-bold text-emerald-700"
                    >
                      <option value={18}>18% GST</option>
                      <option value={12}>12% GST</option>
                      <option value={5}>5% GST</option>
                    </select>
                    {amount && (
                      <span className="text-xs font-bold text-emerald-600">
                        = ₹{((Number(amount) * gstRate) / 100).toFixed(2)} ITC
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Voucher / Receipt Ref No</label>
                  <input
                    type="text"
                    placeholder="e.g. VCH-001 / Bill #"
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                  <input
                    type="text"
                    placeholder="Optional details"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Camera Scanning Attachment Box */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1 bg-emerald-600 text-white rounded-lg">
                      <Camera className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="font-extrabold text-slate-800 text-xs flex items-center gap-1.5">
                        <span>Physical Receipt / Bill Photos</span>
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded-full border border-emerald-200">
                          {expenseAttachments.length} Scanned
                        </span>
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScanTargetExpense(null);
                      setIsScanModalOpen(true);
                    }}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Scan with Camera</span>
                  </button>
                </div>

                {expenseAttachments.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {expenseAttachments.map((att, idx) => (
                      <div key={att.id} className="relative group bg-white border border-slate-200 rounded-lg p-1">
                        <img src={att.url} alt={att.name} className="w-full h-16 object-cover rounded bg-slate-900" />
                        <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingAttachment(att)}
                            className="p-1 bg-white text-slate-800 rounded shadow-xs cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpenseAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                            className="p-1 bg-rose-600 text-white rounded shadow-xs cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-2 text-center text-[11px] text-slate-400 italic bg-white/60 rounded border border-dashed border-slate-200">
                    No receipt photo scanned yet. Snap physical receipt using device camera.
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddExpenseOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md cursor-pointer"
                >
                  Save Expense Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Fixed Deposit Modal */}
      {isAddFdOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Landmark className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-base">Record Bank Fixed Deposit (FD)</h3>
              </div>
              <button
                onClick={() => setIsAddFdOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveFd} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Bank Name & Branch
                </label>
                <input
                  type="text"
                  placeholder="e.g. HDFC Bank - Jamnagar GIDC Branch"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">FD / Account Number</label>
                  <input
                    type="text"
                    placeholder="e.g. FD-50100293"
                    value={accountOrFdNumber}
                    onChange={(e) => setAccountOrFdNumber(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Principal Deposit Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 500000"
                    value={principalAmount}
                    onChange={(e) => setPrincipalAmount(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Interest Rate (% p.a.)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 7.25"
                    value={interestRate}
                    onChange={(e) => setInterestRate(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Annual Interest Earned (₹)</label>
                  <input
                    type="number"
                    placeholder={
                      principalAmount && interestRate
                        ? `Auto: ₹${((Number(principalAmount) * Number(interestRate)) / 100).toFixed(0)}`
                        : 'e.g. 36250'
                    }
                    value={annualInterestEarned}
                    onChange={(e) => setAnnualInterestEarned(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-semibold text-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Deposit Date</label>
                  <input
                    type="date"
                    value={depositDate}
                    onChange={(e) => setDepositDate(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Maturity Date</label>
                  <input
                    type="date"
                    value={maturityDate}
                    onChange={(e) => setMaturityDate(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">10% Bank TDS Deducted by Bank?</span>
                <input
                  type="checkbox"
                  checked={isTdsDeducted}
                  onChange={(e) => setIsTdsDeducted(e.target.checked)}
                  className="w-4 h-4 rounded-md text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Working Capital Reserve FD"
                  value={fdNotes}
                  onChange={(e) => setFdNotes(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddFdOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-md cursor-pointer"
                >
                  Save Fixed Deposit Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Cost Variable Revision Modal */}
      {isAddVariableOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-base">Record Raw Material & Cost Variable Revision</h3>
              </div>
              <button
                onClick={() => setIsAddVariableOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveVariableLog} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Material Grade</label>
                  <select
                    value={varMaterial}
                    onChange={(e) => setVarMaterial(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold bg-slate-50"
                  >
                    <option value="LD Milky White">LD Milky White</option>
                    <option value="LD Natural / Clear">LD Natural / Clear</option>
                    <option value="HM High Density">HM High Density (HDPE)</option>
                    <option value="PP Polypropylene">PP Polypropylene</option>
                    <option value="LLDPE Stretch Film">LLDPE Linear</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">RM Cost (₹/Kg)</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 185"
                    value={varRmRate}
                    onChange={(e) => setVarRmRate(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold text-emerald-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Printing Cost (₹/1000 Bags)</label>
                  <input
                    type="number"
                    placeholder="e.g. 650"
                    value={varPrintCost}
                    onChange={(e) => setVarPrintCost(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Wastage %</label>
                  <input
                    type="number"
                    step="0.1"
                    placeholder="e.g. 3"
                    value={varWastage}
                    onChange={(e) => setVarWastage(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold text-amber-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Supplier / Manufacturer</label>
                  <input
                    type="text"
                    placeholder="e.g. Balaji Packaging"
                    value={varMfgName}
                    onChange={(e) => setVarMfgName(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Effective Date</label>
                  <input
                    type="date"
                    value={varEffectiveDate}
                    onChange={(e) => setVarEffectiveDate(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes / Revision Reason</label>
                <input
                  type="text"
                  placeholder="e.g. Polymer resin market price revision"
                  value={varNotes}
                  onChange={(e) => setVarNotes(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddVariableOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl shadow-md cursor-pointer"
                >
                  Save Cost Variable Revision
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FLOATING QUICK EXPENSE FAB BUTTON */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2 group">
        <button
          type="button"
          onClick={() => setIsQuickExpenseOpen(true)}
          className="bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-extrabold text-xs px-4 py-3.5 rounded-full shadow-xl shadow-emerald-950/20 hover:shadow-2xl hover:shadow-emerald-600/30 border border-emerald-400/30 flex items-center gap-2.5 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
          title="Instantly log small daily petty cash expenses"
        >
          <div className="p-1 bg-white/20 rounded-full animate-pulse">
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
          </div>
          <span className="tracking-wide uppercase font-black text-[11px]">Quick Expense</span>
        </button>
      </div>

      {/* QUICK EXPENSE MINIMAL MODAL */}
      {isQuickExpenseOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-100 space-y-4 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-gradient-to-br from-amber-500 to-emerald-600 text-white rounded-2xl shadow-sm">
                  <Zap className="w-5 h-5 fill-white" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>Quick Expense Logger</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Petty Cash
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Instantly record daily tea, local travel, courier, stationery & small bills
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickExpenseOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Success Toast Banner inside Modal */}
            {quickSuccessToast && (
              <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl text-xs font-bold flex items-center justify-between gap-2 shadow-xs">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{quickSuccessToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setQuickSuccessToast(null)}
                  className="text-emerald-700 hover:text-emerald-900 text-xs font-bold underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Quick Presets */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-500" />
                <span>One-Tap Common Presets</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {quickPresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleApplyQuickPreset(preset)}
                    className="p-2 bg-slate-50 hover:bg-emerald-50/70 text-slate-800 hover:text-emerald-900 border border-slate-200/80 hover:border-emerald-300 rounded-xl text-left transition-all cursor-pointer text-xs font-semibold flex flex-col gap-0.5"
                  >
                    <span className="font-bold truncate">{preset.label}</span>
                    <span className="text-[10px] text-slate-500 font-medium">₹{preset.amount} • {preset.mode === 'cash' ? 'Cash' : 'UPI'}</span>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveQuickExpense} className="space-y-3.5 pt-1">
              {/* Expense Title + Smart Category Suggestion */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Expense Title / Item</label>
                  {quickTitle.trim().length >= 2 && autoCategorizeExpenseText(quickTitle).matchedKeyword && (
                    <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                      <Bot className="w-3 h-3 text-indigo-600" />
                      Smart Category Suggestion Active
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  placeholder="e.g. Lorry transport fare, Electric bill payment, Raw material granules"
                  value={quickTitle}
                  onChange={(e) => handleQuickTitleChange(e.target.value)}
                  required
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-medium focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />

                {/* Quick Keyword Helper Chips */}
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Try Keyword Suggestions:</span>
                  {[
                    { label: '🚚 Transport', text: 'Local transport fare' },
                    { label: '⚡ Electric', text: 'Monthly electric power bill' },
                    { label: '📦 Raw Material', text: 'Raw material polymer granules' },
                    { label: '🛠️ Machine Service', text: 'Machinery maintenance repair' },
                    { label: '☕ Tea & Snacks', text: 'Tea & canteen refreshments' },
                  ].map((kw) => (
                    <button
                      key={kw.label}
                      type="button"
                      onClick={() => handleQuickTitleChange(kw.text)}
                      className="px-2 py-0.5 text-[10px] font-extrabold bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 rounded-lg border border-slate-200 transition-all cursor-pointer"
                    >
                      {kw.label}
                    </button>
                  ))}
                </div>

                {/* Smart Category Auto-Suggestion Banner */}
                {(() => {
                  if (quickTitle.trim().length < 2) return null;
                  const auto = autoCategorizeExpenseText(quickTitle);
                  if (!auto.matchedKeyword) return null;

                  const isApplied = quickCategory === auto.category;

                  return (
                    <div className="mt-2.5 p-2.5 bg-gradient-to-r from-indigo-50/90 via-purple-50/50 to-emerald-50/80 border border-indigo-200/80 rounded-2xl flex items-center justify-between gap-2 shadow-2xs animate-in fade-in slide-in-from-top-1 duration-200">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-indigo-600 text-white rounded-xl shrink-0 shadow-xs">
                          <Bot className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-xs">
                          <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                            <span>Suggested Category:</span>
                            <span className="text-indigo-700 bg-white px-2 py-0.5 rounded-md border border-indigo-100 shadow-2xs">
                              {auto.label}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium mt-0.5">
                            Matched Keyword: <code className="bg-indigo-100/70 text-indigo-900 px-1 py-0.2 rounded font-bold">{auto.matchedKeyword}</code>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {isApplied ? (
                          <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100/80 border border-emerald-300 px-2.5 py-1 rounded-xl flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-600 stroke-[3]" />
                            <span>Category Auto-Selected</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setQuickCategory(auto.category)}
                            className="text-[10px] font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1"
                          >
                            <Zap className="w-3 h-3 fill-amber-300 text-amber-300" />
                            <span>Apply Suggestion</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Amount + Quick Add Buttons */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹)</label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-2.5 text-xs font-extrabold text-slate-400">₹</span>
                    <input
                      type="number"
                      min="1"
                      placeholder="e.g. 150"
                      value={quickAmount}
                      onChange={(e) => setQuickAmount(e.target.value ? parseFloat(e.target.value) : '')}
                      required
                      className="w-full text-xs pl-7 pr-3 py-2.5 border border-slate-200 rounded-xl font-black text-slate-900 focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {[50, 100, 200, 500, 1000].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setQuickAmount((prev) => (Number(prev) || 0) + amt)}
                        className="px-2 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-extrabold transition-all cursor-pointer"
                      >
                        +{amt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Category & Payment Mode */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={quickCategory}
                    onChange={(e: any) => setQuickCategory(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50 font-bold text-slate-800"
                  >
                    <option value="salary">Staff Salary & Wages</option>
                    <option value="transportation">Transportation & Freight</option>
                    <option value="utility">Electricity & Utilities</option>
                    <option value="maintenance">Machinery & Tooling</option>
                    <option value="office">Office & Admin</option>
                    <option value="tax_govt">Govt Fees & Taxes</option>
                    <option value="other">Raw Materials & Supplies / Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={quickPaymentMode}
                    onChange={(e: any) => setQuickPaymentMode(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50 font-bold text-slate-800"
                  >
                    <option value="cash">Petty Cash</option>
                    <option value="qr_code">QR / UPI Direct</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>
              </div>

              {/* Payee & Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payee / Vendor Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Tea Stall, Local Auto Driver"
                    value={quickRecipient}
                    onChange={(e) => setQuickRecipient(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Expense Date</label>
                  <input
                    type="date"
                    value={quickDate}
                    onChange={(e) => setQuickDate(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* GST Input Tax Credit Checkbox */}
              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">GST Input Tax Credit (ITC)?</span>
                  <input
                    type="checkbox"
                    checked={quickIsGst}
                    onChange={(e) => setQuickIsGst(e.target.checked)}
                    className="w-4 h-4 rounded-md text-emerald-600 cursor-pointer"
                  />
                </div>

                {quickIsGst && (
                  <div className="flex items-center gap-3 pt-1">
                    <span className="text-xs text-slate-600">GST Rate:</span>
                    <select
                      value={quickGstRate}
                      onChange={(e) => setQuickGstRate(parseFloat(e.target.value))}
                      className="text-xs p-1 border border-slate-200 rounded-lg bg-white font-bold text-emerald-700"
                    >
                      <option value={18}>18% GST</option>
                      <option value={12}>12% GST</option>
                      <option value={5}>5% GST</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsQuickExpenseOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={!quickTitle || !quickAmount || Number(quickAmount) <= 0}
                  className="px-5 py-2.5 text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white rounded-xl shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-white" />
                  <span>Log Expense Instantly</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EXPORT EXPENSES SUMMARY MODAL */}
      {isExportModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 space-y-5 max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-slate-900 text-emerald-400 rounded-2xl shadow-sm">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>Export Expenses Summary</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      CSV & PDF Audit Report
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Filter logged business expenses by date range and category for accounting and GSTR tax filing.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Date Range Quick Presets */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span>Select Date Range Preset</span>
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {[
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_month', label: 'Last Month' },
                  { id: 'this_quarter', label: 'This Qtr' },
                  { id: 'fy_current', label: 'Current FY' },
                  { id: 'all', label: 'All Time' },
                  { id: 'custom', label: 'Custom' },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleExportPresetChange(p.id as any)}
                    className={`p-2 text-[11px] font-extrabold rounded-xl border transition-all cursor-pointer text-center ${
                      exportPreset === p.id
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Date Pickers */}
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Start Date</label>
                <input
                  type="date"
                  value={exportStartDate}
                  onChange={(e) => {
                    setExportStartDate(e.target.value);
                    setExportPreset('custom');
                  }}
                  className="w-full text-xs p-2 border border-slate-200 rounded-xl bg-white font-semibold text-slate-800"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">End Date</label>
                <input
                  type="date"
                  value={exportEndDate}
                  onChange={(e) => {
                    setExportEndDate(e.target.value);
                    setExportPreset('custom');
                  }}
                  className="w-full text-xs p-2 border border-slate-200 rounded-xl bg-white font-semibold text-slate-800"
                />
              </div>
            </div>

            {/* Category Filter */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Filter by Expense Category</label>
              <select
                value={exportCategory}
                onChange={(e: any) => setExportCategory(e.target.value)}
                className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-white font-bold text-slate-800"
              >
                <option value="all">All Expense Categories ({expenses.length} records)</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} {c.isCustom ? '(Custom)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Live Data Summary Preview Card */}
            <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white p-4 rounded-2xl space-y-3 shadow-inner border border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Export Data Live Preview
                </span>
                <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-800">
                  {exportTotals.count} Expenses Matched
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium">Total Operating Expense</span>
                  <div className="text-lg font-black text-emerald-400">
                    {formatCurrency(exportTotals.totalAmount)}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] text-slate-400 font-medium">Eligible GST ITC Claim</span>
                  <div className="text-lg font-black text-indigo-300">
                    {formatCurrency(exportTotals.totalGst)}
                  </div>
                </div>
              </div>

              {exportTotals.count === 0 && (
                <div className="p-2.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs font-semibold">
                  ⚠️ No expenses match this date range or category filter. Adjust dates above to include entries.
                </div>
              )}
            </div>

            {/* Actions: CSV Download & PDF Printable Report */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={handleExportCSV}
                disabled={exportTotals.count === 0}
                className="p-3 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                <span>Download CSV File</span>
              </button>

              <button
                type="button"
                onClick={handlePrintPDFReport}
                disabled={exportTotals.count === 0}
                className="p-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
              >
                <Printer className="w-4 h-4 text-white" />
                <span>Generate PDF Report</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {isBulkDeleteConfirmOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-5 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-2xl shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Confirm Bulk Deletion
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Are you sure you want to permanently delete <strong className="text-slate-900">{selectedExpenseIds.length}</strong> selected expense entry{selectedExpenseIds.length > 1 ? 'ies' : ''}? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="bg-rose-50/80 border border-rose-200/80 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-rose-900">Total Entries to Delete:</span>
                <span className="font-black text-rose-900 bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 shadow-2xs">
                  {selectedExpenseIds.length} Records
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-rose-900">Combined Monetary Value:</span>
                <span className="font-black text-rose-900 bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 shadow-2xs">
                  {formatCurrency(selectedTotalAmount)}
                </span>
              </div>
            </div>

            {/* Selected Items Preview */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                Items Selected ({selectedExpenses.length}):
              </div>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1 divide-y divide-slate-100 border border-slate-100 rounded-xl p-2 bg-slate-50/50">
                {selectedExpenses.slice(0, 5).map((exp) => (
                  <div key={exp.id} className="pt-1 first:pt-0 text-xs flex items-center justify-between text-slate-700">
                    <div className="truncate pr-2 font-medium">
                      <span className="font-bold text-slate-900">{exp.title}</span>
                      <span className="text-[10px] text-slate-400 ml-1">({exp.category})</span>
                    </div>
                    <div className="font-extrabold text-slate-900 shrink-0">
                      {formatCurrency(exp.amount)}
                    </div>
                  </div>
                ))}
                {selectedExpenses.length > 5 && (
                  <div className="text-[10px] font-bold text-indigo-600 text-center pt-1.5">
                    + {selectedExpenses.length - 5} more expense entries selected
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsBulkDeleteConfirmOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteBulkDelete}
                className="px-5 py-2 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Permanently Delete ({selectedExpenseIds.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SIMPLIFIED QUICK ADD CASH EXPENSE MODAL */}
      {isSimplifiedQuickAddOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 rounded-2xl shadow-sm">
                  <Zap className="w-5 h-5 fill-slate-950" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>Quick Add Cash Expense</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                      Rapid Mode
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rapid entry — requires only <strong>Amount</strong>, <strong>Category</strong>, and <strong>Date</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSimplifiedQuickAddOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Success Notification Banner for Rapid Entry */}
            {simplifiedSuccessMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-bold text-emerald-900 flex items-center justify-between gap-2 shadow-2xs animate-in fade-in slide-in-from-top-1">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{simplifiedSuccessMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSimplifiedSuccessMsg(null)}
                  className="text-emerald-700 hover:text-emerald-900 text-[11px] underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            <form onSubmit={handleSaveSimplifiedQuickAdd} className="space-y-4">
              {/* 1. Amount Field */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center justify-between">
                  <span>1. Expense Amount (₹) <span className="text-rose-500">*</span></span>
                  <span className="text-[10px] text-slate-400 font-semibold">Petty Cash Payment</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-2.5 text-sm font-black text-slate-400">₹</span>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    placeholder="0.00"
                    value={simplifiedAmount}
                    onChange={(e) => setSimplifiedAmount(e.target.value ? parseFloat(e.target.value) : '')}
                    required
                    autoFocus
                    className="w-full text-base font-black pl-8 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 focus:bg-white transition-all"
                  />
                </div>

                {/* Quick Amount Increment Chips */}
                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Quick Add:</span>
                  {[50, 100, 200, 500, 1000, 2000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setSimplifiedAmount((prev) => (Number(prev) || 0) + amt)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-amber-900 rounded-lg text-[11px] font-extrabold border border-slate-200 hover:border-amber-300 transition-all cursor-pointer"
                    >
                      +₹{amt}
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Category Field */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  2. Category <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {categories.map((cat) => {
                    const isSelected = simplifiedCategory === cat.id;

                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSimplifiedCategory(cat.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                        }`}
                      >
                        {renderCategoryIcon(cat.iconName, `w-4 h-4 shrink-0 ${isSelected ? 'text-amber-400' : 'text-slate-500'}`)}
                        <span className="text-xs font-bold truncate">{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Expense Date Field */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>3. Expense Date</span> <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={simplifiedDate}
                  onChange={(e) => setSimplifiedDate(e.target.value)}
                  required
                  className="w-full text-xs font-bold p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all"
                />
              </div>

              {/* 4. Notes / Brief Remarks Field */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5 flex items-center justify-between">
                  <span>4. Notes / Brief Remarks</span>
                  <span className="text-[10px] text-slate-400 font-normal">Optional</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Factory tea, Auto fare for client visit, Xerox & stationery"
                  value={simplifiedNotes}
                  onChange={(e) => setSimplifiedNotes(e.target.value)}
                  className="w-full text-xs font-medium p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 transition-all"
                />
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSimplifiedQuickAddOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                >
                  Done / Close
                </button>
                <button
                  type="submit"
                  disabled={!simplifiedAmount || Number(simplifiedAmount) <= 0}
                  className="px-5 py-2.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Zap className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <span>Record Cash Expense</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CATEGORY SETTINGS MODAL */}
      {isCategorySettingsOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 space-y-5 animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5 shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-indigo-50 text-indigo-700 rounded-2xl border border-indigo-100">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>Expense Category Settings</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-200">
                      {categories.length} Categories
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Add custom categories, edit labels, or delete unused expense groups for your ledger.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCategorySettingsOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Success Toast Banner */}
            {catSuccessToast && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs font-bold text-emerald-900 flex items-center justify-between gap-2 shadow-2xs animate-in fade-in slide-in-from-top-1 shrink-0">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{catSuccessToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCatSuccessToast(null)}
                  className="text-emerald-700 hover:text-emerald-900 text-[11px] underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Scrollable Body Container */}
            <div className="overflow-y-auto space-y-5 pr-1 flex-1">
              {/* Top Controls: Search, Add New & Reset Defaults */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search categories..."
                    value={catSettingsSearch}
                    onChange={(e) => setCatSettingsSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                  />
                  {catSettingsSearch && (
                    <button
                      type="button"
                      onClick={() => setCatSettingsSearch('')}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleStartAddCategory}
                    className="px-3 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <FolderPlus className="w-4 h-4" />
                    <span>New Category</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetCategoriesToDefault}
                    className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all cursor-pointer border border-slate-200"
                    title="Restore default categories"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Add / Edit Category Form Block */}
              <div className="bg-slate-50/80 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    {editingCatId ? (
                      <>
                        <Edit3 className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Edit Category</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Add Custom Category</span>
                      </>
                    )}
                  </h4>
                  {editingCatId && (
                    <button
                      type="button"
                      onClick={handleStartAddCategory}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveCategory} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Category Name / Full Label <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Marketing & Advertising"
                        value={catFormLabel}
                        onChange={(e) => setCatFormLabel(e.target.value)}
                        required
                        className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Short Label (for pill badges)
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Marketing"
                        value={catFormShortLabel}
                        onChange={(e) => setCatFormShortLabel(e.target.value)}
                        className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Choose Icon
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5 bg-white p-2 border border-slate-200 rounded-xl">
                      {[
                        { name: 'Tag', label: 'Tag' },
                        { name: 'Truck', label: 'Truck' },
                        { name: 'Zap', label: 'Zap' },
                        { name: 'Package', label: 'Package' },
                        { name: 'Users', label: 'Users' },
                        { name: 'Wrench', label: 'Wrench' },
                        { name: 'Briefcase', label: 'Admin' },
                        { name: 'Landmark', label: 'Govt' },
                        { name: 'IndianRupee', label: 'Money' },
                        { name: 'Coffee', label: 'Snacks' },
                        { name: 'Sparkles', label: 'Promo' },
                        { name: 'Layers', label: 'Layers' },
                      ].map((ic) => {
                        const isSelected = catFormIcon === ic.name;
                        return (
                          <button
                            key={ic.name}
                            type="button"
                            onClick={() => setCatFormIcon(ic.name)}
                            className={`p-2 rounded-lg border text-xs flex items-center gap-1 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs font-bold'
                                : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200'
                            }`}
                          >
                            {renderCategoryIcon(ic.name, 'w-3.5 h-3.5')}
                            <span className="text-[10px]">{ic.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Description / Expense Scope
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Digital ads, brochures, trade fair stalls, client gifts"
                      value={catFormDescription}
                      onChange={(e) => setCatFormDescription(e.target.value)}
                      className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {editingCatId && (
                      <button
                        type="button"
                        onClick={handleStartAddCategory}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={!catFormLabel.trim()}
                      className="px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingCatId ? 'Update Category' : 'Save New Category'}</span>
                    </button>
                  </div>
                </form>
              </div>

              {/* Existing Categories List */}
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                  Configured Expense Categories ({categories.length})
                </h4>

                <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-2xl overflow-hidden bg-white shadow-2xs">
                  {categories
                    .filter((c) => {
                      if (!catSettingsSearch) return true;
                      const q = catSettingsSearch.toLowerCase();
                      return (
                        c.label.toLowerCase().includes(q) ||
                        c.shortLabel.toLowerCase().includes(q) ||
                        (c.description && c.description.toLowerCase().includes(q))
                      );
                    })
                    .map((cat) => {
                      const matchedExpenses = expenses.filter((e) => e.category === cat.id);
                      const totalAmt = matchedExpenses.reduce((acc, e) => acc + e.amount, 0);

                      return (
                        <div
                          key={cat.id}
                          className="p-3 hover:bg-slate-50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <div className="p-2.5 bg-slate-100 text-slate-700 rounded-xl shrink-0 mt-0.5">
                              {renderCategoryIcon(cat.iconName, 'w-4 h-4 text-slate-700')}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-xs text-slate-900">{cat.label}</span>
                                {cat.isCustom ? (
                                  <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    Custom
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                    Default
                                  </span>
                                )}
                              </div>
                              {cat.description && (
                                <p className="text-[11px] text-slate-500 font-medium mt-0.5">{cat.description}</p>
                              )}
                              <div className="flex items-center gap-3 text-[10px] text-slate-400 font-bold mt-1">
                                <span>{matchedExpenses.length} Recorded Expense Vouchers</span>
                                <span>•</span>
                                <span className="text-slate-700 font-extrabold">Total: {formatCurrency(totalAmt)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => handleStartEditCategory(cat)}
                              className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 rounded-lg transition-all cursor-pointer flex items-center gap-1 border border-slate-200"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-600" />
                              <span>Edit</span>
                            </button>

                            {cat.isCustom ? (
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteCategory(cat)}
                                className="px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-all cursor-pointer flex items-center gap-1 border border-rose-200"
                                title="Delete custom category"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                <span>Delete</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleConfirmDeleteCategory(cat)}
                                className="px-2.5 py-1 text-xs font-semibold text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                                title="Hide / Remove default category"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 shrink-0">
              <span className="text-[11px] text-slate-400 font-medium">
                Category changes persist automatically across sessions.
              </span>
              <button
                type="button"
                onClick={() => setIsCategorySettingsOpen(false)}
                className="px-5 py-2 text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white rounded-xl shadow-xs transition-all cursor-pointer"
              >
                Close Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE CATEGORY MODAL */}
      {deletingCat && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-3">
              <div className="p-3 bg-rose-100 text-rose-600 rounded-2xl shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Delete Category "{deletingCat.label}"?
                </h3>
                <p className="text-xs text-slate-500 font-medium mt-1">
                  Are you sure you want to remove this category from your active category roster?
                </p>
              </div>
            </div>

            {(() => {
              const matchedCount = expenses.filter((e) => e.category === deletingCat.id).length;
              const matchedTotal = expenses.filter((e) => e.category === deletingCat.id).reduce((acc, e) => acc + e.amount, 0);

              return (
                <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-3.5 text-xs text-amber-900 space-y-1 font-medium">
                  <div className="font-bold flex items-center justify-between">
                    <span>Expense Records Linked:</span>
                    <span className="font-extrabold bg-white px-2 py-0.5 rounded-md border border-amber-300">
                      {matchedCount} Vouchers ({formatCurrency(matchedTotal)})
                    </span>
                  </div>
                  {matchedCount > 0 && (
                    <p className="text-[11px] text-amber-800 pt-1">
                      ⚠️ Existing vouchers will remain recorded in your financial history under this ID, but the category option will no longer be available for future entries.
                    </p>
                  )}
                </div>
              );
            })()}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setDeletingCat(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDeleteCategory}
                className="px-5 py-2 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Category</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Expense Document Camera Scanner Modal */}
      <DocumentCameraModal
        isOpen={isScanModalOpen}
        onClose={() => {
          setIsScanModalOpen(false);
          setScanTargetExpense(null);
        }}
        onCaptureAttachments={(newScans) => {
          if (scanTargetExpense && onUpdateExpense) {
            const updatedExpense: Expense = {
              ...scanTargetExpense,
              attachments: [...(scanTargetExpense.attachments || []), ...newScans],
            };
            onUpdateExpense(updatedExpense);
            setScanTargetExpense(null);
          } else {
            setExpenseAttachments((prev) => [...prev, ...newScans]);
          }
        }}
        title="Scan Expense Voucher / Physical Receipt"
        targetName={scanTargetExpense ? `Expense: ${scanTargetExpense.title} (${formatCurrency(scanTargetExpense.amount)})` : 'New Expense Voucher'}
        existingAttachments={scanTargetExpense ? (scanTargetExpense.attachments || []) : expenseAttachments}
      />

      {/* Viewing Attachment Zoom Modal */}
      {viewingAttachment && (
        <div className="fixed inset-0 z-60 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full p-4 space-y-3 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-extrabold text-sm">{viewingAttachment.name}</span>
              <button
                type="button"
                onClick={() => setViewingAttachment(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-slate-950 rounded-xl p-2 border border-slate-800">
              <img
                src={viewingAttachment.url}
                alt={viewingAttachment.name}
                className="max-w-full max-h-[65vh] object-contain rounded-lg"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Captured: {new Date(viewingAttachment.capturedAt).toLocaleString()}</span>
              <button
                type="button"
                onClick={() => setViewingAttachment(null)}
                className="px-4 py-1.5 bg-slate-800 text-white font-bold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
