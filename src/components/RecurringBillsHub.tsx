import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  ReferenceLine,
} from 'recharts';
import { RecurringBill, Bill, Party, LineItem, TaxType, RecurringFrequency } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  Repeat,
  Plus,
  Search,
  Play,
  Pause,
  Trash2,
  Edit,
  Sparkles,
  Calendar,
  CheckCircle2,
  Clock,
  ArrowRight,
  Zap,
  Building2,
  X,
  FileText,
  AlertCircle,
  HelpCircle,
  BarChart3,
  TrendingUp,
} from 'lucide-react';

interface Props {
  recurringBills: RecurringBill[];
  parties: Party[];
  bills: Bill[];
  onAddRecurringBill: (newTemplate: RecurringBill) => void;
  onUpdateRecurringBill: (updatedTemplate: RecurringBill) => void;
  onDeleteRecurringBill: (id: string) => void;
  onGenerateBillsFromTemplates: (templatesToGenerate: RecurringBill[]) => void;
  isNonGstUnlocked?: boolean;
}

export const RecurringBillsHub: React.FC<Props> = ({
  recurringBills,
  parties,
  bills,
  onAddRecurringBill,
  onUpdateRecurringBill,
  onDeleteRecurringBill,
  onGenerateBillsFromTemplates,
  isNonGstUnlocked = false,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'due'>('all');
  const [taxFilter, setTaxFilter] = useState<'all' | 'gst' | 'non_gst'>('all');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<RecurringBill | null>(null);

  // Form State
  const [formTitle, setFormTitle] = useState('');
  const [formCustomerId, setFormCustomerId] = useState('');
  const [formManufacturerId, setFormManufacturerId] = useState('');
  const [formDayOfMonth, setFormDayOfMonth] = useState<number>(1);
  const [formFrequency, setFormFrequency] = useState<RecurringFrequency>('monthly');
  const [formAutoGenerate, setFormAutoGenerate] = useState(true);
  const [formNotes, setFormNotes] = useState('');

  // Line items for form
  const [items, setItems] = useState<LineItem[]>([
    {
      id: '1',
      description: 'Monthly Packaging Poly Bags Supply',
      buyUnit: 'kg',
      sellUnit: 'kg',
      buyQty: 100,
      sellQty: 100,
      conversionFactor: 1,
      sellRate: 165,
      sellAmount: 16500,
      buyRate: 135,
      buyAmount: 13500,
      bagSize: '16x24',
      micronGauge: '250',
    },
  ]);

  const todayStr = new Date().toISOString().split('T')[0];

  // Helper to calculate next due date
  const calculateNextDueDate = (day: number, frequency: RecurringFrequency): string => {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth(); // 0-indexed

    // If day of month has already passed this month, increment month according to frequency
    if (now.getDate() >= day) {
      if (frequency === 'monthly') month += 1;
      else if (frequency === 'bi_monthly') month += 2;
      else if (frequency === 'quarterly') month += 3;
      else if (frequency === 'yearly') month += 12;
    }

    const nextDate = new Date(year, month, Math.min(day, 28));
    return nextDate.toISOString().split('T')[0];
  };

  // Customers & Manufacturers
  const customers = parties.filter((p) => p.type === 'customer' || p.type === 'both');
  const manufacturers = parties.filter((p) => p.type === 'manufacturer' || p.type === 'both');

  // Check which active templates are due (nextDueDate <= todayStr)
  const dueTemplates = recurringBills.filter(
    (rb) => rb.status === 'active' && rb.nextDueDate <= todayStr
  );

  // Filtered Templates
  const filteredTemplates = recurringBills.filter((rb) => {
    if (!isNonGstUnlocked && rb.customerTaxType === 'non_gst') {
      return false; // Hide Non-GST if vault locked
    }

    const matchesSearch =
      rb.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rb.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      rb.manufacturerName.toLowerCase().includes(searchQuery.toLowerCase());

    const isDue = rb.status === 'active' && rb.nextDueDate <= todayStr;
    const matchesStatus =
      statusFilter === 'all'
        ? true
        : statusFilter === 'active'
        ? rb.status === 'active'
        : statusFilter === 'paused'
        ? rb.status === 'paused'
        : statusFilter === 'due'
        ? isDue
        : true;

    const matchesTax =
      taxFilter === 'all' ? true : rb.customerTaxType === taxFilter;

    return matchesSearch && matchesStatus && matchesTax;
  });

  // Calculate Metrics
  const activeCount = recurringBills.filter((r) => r.status === 'active').length;
  const totalMrr = recurringBills
    .filter((r) => r.status === 'active')
    .reduce((sum, r) => sum + r.totalSaleAmount, 0);
  const totalGeneratedAllTime = recurringBills.reduce((sum, r) => sum + r.totalGeneratedCount, 0);

  // Calculate monthly expected recurring income for the next 6 months based on active recurring templates
  const monthlyExpectedIncomeData = useMemo(() => {
    const activeTemplates = recurringBills.filter((r) => r.status === 'active');
    const now = new Date();
    const months = [];

    for (let i = 0; i < 6; i++) {
      const targetMonthDate = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const monthLabel = targetMonthDate.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const monthIndex = targetMonthDate.getMonth();
      const monthNumber = i; // 0 = current month, 1 = next month, etc.

      let expectedTotal = 0;
      let templateCount = 0;

      activeTemplates.forEach((t) => {
        let isDueInMonth = false;
        if (t.frequency === 'monthly') {
          isDueInMonth = true;
        } else if (t.frequency === 'bi_monthly') {
          isDueInMonth = monthNumber % 2 === 0;
        } else if (t.frequency === 'quarterly') {
          isDueInMonth = monthNumber % 3 === 0;
        } else if (t.frequency === 'yearly') {
          isDueInMonth = monthNumber === 0;
        }

        if (isDueInMonth) {
          expectedTotal += t.totalSaleAmount;
          templateCount += 1;
        }
      });

      months.push({
        month: monthLabel,
        expectedIncome: expectedTotal,
        contractsCount: templateCount,
        isCurrent: i === 0,
      });
    }

    return months;
  }, [recurringBills]);

  // Handlers for Form
  const handleOpenCreateModal = () => {
    setEditingTemplate(null);
    setFormTitle('Monthly Fixed Packaging Supply');
    if (customers.length > 0) setFormCustomerId(customers[0].id);
    if (manufacturers.length > 0) setFormManufacturerId(manufacturers[0].id);
    setFormDayOfMonth(1);
    setFormFrequency('monthly');
    setFormAutoGenerate(true);
    setFormNotes('Auto-generated subscription bill as per contract');
    setItems([
      {
        id: Date.now().toString(),
        description: 'HM-HDPE Standard Liner Bags (Recurring Contract)',
        buyUnit: 'kg',
        sellUnit: 'kg',
        buyQty: 250,
        sellQty: 250,
        conversionFactor: 1,
        sellRate: 175,
        sellAmount: 43750,
        buyRate: 140,
        buyAmount: 35000,
        bagSize: '16x24',
        micronGauge: '200 Micron',
      },
    ]);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (template: RecurringBill) => {
    setEditingTemplate(template);
    setFormTitle(template.title);
    setFormCustomerId(template.customerId);
    setFormManufacturerId(template.manufacturerId);
    setFormDayOfMonth(template.dayOfMonth);
    setFormFrequency(template.frequency);
    setFormAutoGenerate(template.autoGenerate);
    setFormNotes(template.notes || '');
    setItems(template.items || []);
    setIsModalOpen(false);
    setIsModalOpen(true);
  };

  const handleAddItem = () => {
    const newItem: LineItem = {
      id: Date.now().toString(),
      description: 'Custom Poly Bags Packaging',
      buyUnit: 'kg',
      sellUnit: 'kg',
      buyQty: 100,
      sellQty: 100,
      conversionFactor: 1,
      sellRate: 160,
      sellAmount: 16000,
      buyRate: 130,
      buyAmount: 13000,
    };
    setItems([...items, newItem]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length > 1) {
      setItems(items.filter((i) => i.id !== id));
    }
  };

  const handleItemChange = (id: string, field: keyof LineItem, val: any) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: val };

        // Recalculate amounts if rate or qty change
        if (field === 'sellQty' || field === 'sellRate') {
          updated.sellAmount = Number(updated.sellQty || 0) * Number(updated.sellRate || 0);
        }
        if (field === 'buyQty' || field === 'buyRate') {
          updated.buyAmount = Number(updated.buyQty || 0) * Number(updated.buyRate || 0);
        }
        return updated;
      })
    );
  };

  const handleSaveTemplate = (e: React.FormEvent) => {
    e.preventDefault();

    const selectedCust = customers.find((c) => c.id === formCustomerId);
    const selectedMfg = manufacturers.find((m) => m.id === formManufacturerId);

    if (!selectedCust || !selectedMfg) {
      alert('Please select both a Customer and a Manufacturer');
      return;
    }

    const subtotalSale = items.reduce((sum, item) => sum + item.sellAmount, 0);
    const subtotalCost = items.reduce((sum, item) => sum + item.buyAmount, 0);

    const gstSale = selectedCust.taxType === 'gst' ? subtotalSale * 0.18 : 0;
    const gstCost = selectedMfg.taxType === 'gst' ? subtotalCost * 0.18 : 0;

    const totalSaleAmount = subtotalSale + gstSale;
    const totalCostAmount = subtotalCost + gstCost;

    const nextDue = calculateNextDueDate(formDayOfMonth, formFrequency);

    if (editingTemplate) {
      const updated: RecurringBill = {
        ...editingTemplate,
        title: formTitle,
        customerId: selectedCust.id,
        customerName: selectedCust.name,
        customerTaxType: selectedCust.taxType,
        customerCity: selectedCust.city,
        customerAddress: selectedCust.address,
        customerGstin: selectedCust.gstin,
        manufacturerId: selectedMfg.id,
        manufacturerName: selectedMfg.name,
        manufacturerTaxType: selectedMfg.taxType,
        dayOfMonth: formDayOfMonth,
        frequency: formFrequency,
        autoGenerate: formAutoGenerate,
        items,
        subtotalSale,
        gstAmountSale: gstSale,
        totalSaleAmount,
        subtotalCost,
        gstAmountCost: gstCost,
        totalCostAmount,
        notes: formNotes,
        nextDueDate: editingTemplate.nextDueDate || nextDue,
      };
      onUpdateRecurringBill(updated);
    } else {
      const newTemplate: RecurringBill = {
        id: `rec-${Date.now()}`,
        title: formTitle,
        customerId: selectedCust.id,
        customerName: selectedCust.name,
        customerTaxType: selectedCust.taxType,
        customerCity: selectedCust.city,
        customerAddress: selectedCust.address,
        customerGstin: selectedCust.gstin,
        manufacturerId: selectedMfg.id,
        manufacturerName: selectedMfg.name,
        manufacturerTaxType: selectedMfg.taxType,
        dayOfMonth: formDayOfMonth,
        frequency: formFrequency,
        autoGenerate: formAutoGenerate,
        items,
        subtotalSale,
        gstAmountSale: gstSale,
        totalSaleAmount,
        subtotalCost,
        gstAmountCost: gstCost,
        totalCostAmount,
        status: 'active',
        nextDueDate: nextDue,
        totalGeneratedCount: 0,
        notes: formNotes,
        createdAt: todayStr,
      };
      onAddRecurringBill(newTemplate);
    }

    setIsModalOpen(false);
  };

  const handleToggleStatus = (template: RecurringBill) => {
    const updated: RecurringBill = {
      ...template,
      status: template.status === 'active' ? 'paused' : 'active',
    };
    onUpdateRecurringBill(updated);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 rounded-2xl shadow-md border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-indigo-500/10 to-transparent pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                AUTOMATION ENGINE
              </span>
              {dueTemplates.length > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-rose-500 text-white animate-pulse">
                  {dueTemplates.length} DUE FOR GENERATION
                </span>
              )}
            </div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Repeat className="w-6 h-6 text-indigo-400" />
              <span>Recurring Bills & Subscription Contracts</span>
            </h1>
            <p className="text-slate-400 text-xs mt-1 max-w-2xl">
              Set up monthly supply contracts, retainers, and repeat bag orders. The system automatically creates ready-to-issue bills on your designated billing days.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {dueTemplates.length > 0 && (
              <button
                onClick={() => onGenerateBillsFromTemplates(dueTemplates)}
                className="px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-rose-600/30 transition-all flex items-center gap-2 cursor-pointer border border-rose-400/40"
              >
                <Zap className="w-4 h-4 fill-current text-amber-300 animate-bounce" />
                <span>Run {dueTemplates.length} Pending Auto-Generations</span>
              </button>
            )}

            <button
              onClick={handleOpenCreateModal}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer border border-indigo-400/30"
            >
              <Plus className="w-4 h-4" />
              <span>New Recurring Template</span>
            </button>
          </div>
        </div>

        {/* Key Metrics Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-800">
          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[11px] font-medium block">Active Contracts</span>
            <span className="text-xl font-black text-emerald-400 mt-0.5 block">{activeCount} Templates</span>
          </div>

          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[11px] font-medium block">Monthly Recurring Sales (MRR)</span>
            <span className="text-xl font-black text-indigo-300 mt-0.5 block">{formatCurrency(totalMrr)}</span>
          </div>

          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[11px] font-medium block">Pending Auto-Generations</span>
            <span className={`text-xl font-black mt-0.5 block ${dueTemplates.length > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {dueTemplates.length} Ready
            </span>
          </div>

          <div className="bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[11px] font-medium block">Total Bills Auto-Generated</span>
            <span className="text-xl font-black text-amber-300 mt-0.5 block">{totalGeneratedAllTime} Invoices</span>
          </div>
        </div>
      </div>

      {/* Visual Dashboard: Expected Monthly Recurring Income Bar Chart */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-sm text-slate-900">
                  Total Monthly Expected Income Forecast
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-100 text-indigo-800 border border-indigo-200">
                  Recurring MRR Projection
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Expected revenue across upcoming months calculated directly from active subscription templates and billing frequencies.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <div className="text-right">
              <span className="text-[10px] text-slate-400 font-bold block uppercase">6-Month Projected Total</span>
              <span className="text-sm font-black text-indigo-900 font-mono">
                {formatCurrency(monthlyExpectedIncomeData.reduce((sum, d) => sum + d.expectedIncome, 0))}
              </span>
            </div>
          </div>
        </div>

        <div className="h-60 w-full pt-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyExpectedIncomeData} margin={{ top: 15, right: 15, left: -5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="month"
                stroke="#64748b"
                tick={{ fontSize: 11, fontWeight: 700 }}
                axisLine={{ stroke: '#e2e8f0' }}
                tickLine={false}
              />
              <YAxis
                stroke="#64748b"
                tick={{ fontSize: 11, fontWeight: 600 }}
                tickFormatter={(val) => `₹${(val / 1000).toFixed(0)}k`}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const d = payload[0].payload;
                    return (
                      <div className="bg-slate-900 text-white p-3 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1.5 min-w-[180px]">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-1 font-bold">
                          <span className="text-indigo-300">{d.month}</span>
                          {d.isCurrent && (
                            <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-1.5 py-0.2 rounded font-bold">
                              Current Month
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-400">Expected Income:</span>
                          <span className="font-mono font-black text-emerald-400 text-sm">{formatCurrency(d.expectedIncome)}</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-300">
                          <span>Active Contracts Due:</span>
                          <span className="font-mono font-bold text-white">{d.contractsCount} Templates</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Bar dataKey="expectedIncome" radius={[8, 8, 0, 0]} maxBarSize={48}>
                {monthlyExpectedIncomeData.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={entry.isCurrent ? '#4f46e5' : '#6366f1'}
                    opacity={entry.expectedIncome === 0 ? 0.3 : 1}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> Current Month Forecast
            </span>
            <span className="flex items-center gap-1.5 font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" /> Future Months Contracted Run Rate
            </span>
          </div>
          <span className="font-semibold text-slate-600">
            {activeCount} Active Recurring Contract{activeCount === 1 ? '' : 's'}
          </span>
        </div>
      </div>

      {/* Due Banner Alert if any pending */}
      {dueTemplates.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300/80 p-4 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-500/20 text-amber-700 rounded-xl">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-900">
                {dueTemplates.length} Recurring Bill{dueTemplates.length > 1 ? 's' : ''} Due for Generation Today!
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                The billing day has arrived for {dueTemplates.map((t) => t.customerName).join(', ')}. Click below to instantly generate these bills into your main register.
              </p>
            </div>
          </div>
          <button
            onClick={() => onGenerateBillsFromTemplates(dueTemplates)}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <Zap className="w-4 h-4 text-amber-200 fill-current" />
            <span>Generate {dueTemplates.length} Bills Now</span>
          </button>
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="relative flex-1 w-full max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search template title, client, or manufacturer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Status Filter */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            <button
              onClick={() => setStatusFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'all'
                  ? 'bg-white text-slate-800 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              All ({recurringBills.length})
            </button>
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'active'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Active ({activeCount})
            </button>
            {dueTemplates.length > 0 && (
              <button
                onClick={() => setStatusFilter('due')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  statusFilter === 'due'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-600 hover:text-rose-800'
                }`}
              >
                Due Now ({dueTemplates.length})
              </button>
            )}
            <button
              onClick={() => setStatusFilter('paused')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                statusFilter === 'paused'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Paused
            </button>
          </div>

          {/* Tax Filter */}
          <select
            value={taxFilter}
            onChange={(e) => setTaxFilter(e.target.value as any)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium focus:outline-none cursor-pointer"
          >
            <option value="all">All Tax Types</option>
            <option value="gst">GST Bills Only</option>
            <option value="non_gst">Non-GST Vault Bills</option>
          </select>
        </div>
      </div>

      {/* Templates List */}
      {filteredTemplates.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto">
            <Repeat className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">No Recurring Templates Found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Create recurring bill templates for monthly buyers or fixed supply contracts. The ERP will handle automated generation for you!
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 text-white font-bold text-xs rounded-xl hover:bg-indigo-700 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create First Template</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTemplates.map((template) => {
            const isDue = template.status === 'active' && template.nextDueDate <= todayStr;
            const itemDesc = template.items && template.items.length > 0 ? template.items[0].description : 'Packaging Product';

            return (
              <div
                key={template.id}
                className={`bg-white rounded-2xl border transition-all duration-200 hover:shadow-md relative overflow-hidden flex flex-col justify-between ${
                  isDue
                    ? 'border-rose-400 ring-2 ring-rose-500/10'
                    : template.status === 'paused'
                    ? 'border-slate-200 opacity-75'
                    : 'border-slate-200/90'
                }`}
              >
                {/* Top Status Stripe */}
                <div
                  className={`h-1.5 w-full ${
                    isDue
                      ? 'bg-rose-500'
                      : template.status === 'active'
                      ? 'bg-emerald-500'
                      : 'bg-amber-400'
                  }`}
                />

                <div className="p-5 space-y-4">
                  {/* Title & Badges */}
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                            template.customerTaxType === 'gst'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {template.customerTaxType.toUpperCase()}
                        </span>

                        <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            Day {template.dayOfMonth} of month ({template.frequency.replace('_', ' ')})
                          </span>
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        {template.title}
                      </h3>
                    </div>

                    <div className="shrink-0">
                      {isDue ? (
                        <span className="px-2.5 py-1 bg-rose-100 text-rose-700 font-extrabold text-[11px] rounded-lg border border-rose-300 animate-pulse flex items-center gap-1">
                          <Zap className="w-3 h-3 fill-current" />
                          <span>DUE TODAY</span>
                        </span>
                      ) : template.status === 'active' ? (
                        <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 font-extrabold text-[11px] rounded-lg border border-emerald-200 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>ACTIVE</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 bg-amber-50 text-amber-700 font-extrabold text-[11px] rounded-lg border border-amber-200">
                          PAUSED
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Customer & Manufacturer Row */}
                  <div className="grid grid-cols-2 gap-3 bg-slate-50/80 p-3 rounded-xl border border-slate-100 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Customer / Client</span>
                      <span className="font-bold text-slate-800 block truncate">{template.customerName}</span>
                      <span className="text-[10px] text-slate-500 block truncate">{template.customerCity || 'Valsad'}</span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">Mfg Supplier</span>
                      <span className="font-bold text-slate-800 block truncate">{template.manufacturerName}</span>
                      <span className="text-[10px] text-slate-500 block truncate">Cost: {formatCurrency(template.totalCostAmount)}</span>
                    </div>
                  </div>

                  {/* Specs & Amounts Summary */}
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                    <div>
                      <span className="text-slate-500 text-[11px] block truncate max-w-[200px]">{itemDesc}</span>
                      <span className="text-[10px] text-slate-400">Total Runs: {template.totalGeneratedCount} Bills</span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] uppercase text-slate-400 font-bold block">Recurring Billed Value</span>
                      <span className="text-base font-black text-slate-900">{formatCurrency(template.totalSaleAmount)}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="bg-slate-50/90 px-5 py-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Next Due: <strong className="text-slate-800">{formatDate(template.nextDueDate)}</strong></span>
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleStatus(template)}
                      title={template.status === 'active' ? 'Pause Auto-Generation' : 'Resume Auto-Generation'}
                      className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                        template.status === 'active'
                          ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      {template.status === 'active' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    </button>

                    <button
                      onClick={() => handleOpenEditModal(template)}
                      title="Edit Template"
                      className="p-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => {
                        if (confirm(`Delete recurring template "${template.title}"?`)) {
                          onDeleteRecurringBill(template.id);
                        }
                      }}
                      title="Delete Template"
                      className="p-1.5 bg-white border border-slate-200 text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onGenerateBillsFromTemplates([template])}
                      className={`px-3 py-1.5 font-bold text-xs rounded-lg shadow-2xs transition-all flex items-center gap-1 cursor-pointer ${
                        isDue
                          ? 'bg-rose-600 hover:bg-rose-700 text-white'
                          : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5 fill-current text-amber-300" />
                      <span>Generate Now</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal for Creating / Editing Template */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-6 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-500/20 text-indigo-400 rounded-xl border border-indigo-500/30">
                  <Repeat className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold">
                    {editingTemplate ? 'Edit Recurring Bill Template' : 'Create Recurring Bill Template'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Define automated monthly orders, items, pricing, and scheduling day.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveTemplate} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Template Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Contract / Template Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Monthly Fixed Supply - Apex Polymers"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 font-medium"
                />
              </div>

              {/* Customer & Manufacturer Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Select Client / Customer <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={formCustomerId}
                    onChange={(e) => setFormCustomerId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium cursor-pointer"
                  >
                    <option value="">-- Choose Customer --</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.taxType.toUpperCase()} - {c.city || 'Valsad'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Select Manufacturer Supplier <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={formManufacturerId}
                    onChange={(e) => setFormManufacturerId(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium cursor-pointer"
                  >
                    <option value="">-- Choose Manufacturer --</option>
                    {manufacturers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.taxType.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Scheduling Settings */}
              <div className="bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100 space-y-4">
                <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-indigo-600" />
                  <span>Recurring Schedule & Frequency</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Billing Day of Month
                    </label>
                    <select
                      value={formDayOfMonth}
                      onChange={(e) => setFormDayOfMonth(Number(e.target.value))}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-bold cursor-pointer"
                    >
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                        <option key={day} value={day}>
                          {day}
                          {day === 1 ? 'st' : day === 2 ? 'nd' : day === 3 ? 'rd' : 'th'} of every month
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Frequency
                    </label>
                    <select
                      value={formFrequency}
                      onChange={(e) => setFormFrequency(e.target.value as any)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl font-bold cursor-pointer"
                    >
                      <option value="monthly">Monthly (12x/yr)</option>
                      <option value="bi_monthly">Bi-Monthly (6x/yr)</option>
                      <option value="quarterly">Quarterly (4x/yr)</option>
                      <option value="yearly">Yearly (1x/yr)</option>
                    </select>
                  </div>

                  <div className="flex items-center pt-5">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAutoGenerate}
                        onChange={(e) => setFormAutoGenerate(e.target.checked)}
                        className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                      />
                      <span className="text-xs font-bold text-slate-800">Prompt / Auto-generate</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Items Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Template Line Items & Pricing
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                {items.map((item, index) => (
                  <div key={item.id} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-500">Item #{index + 1}</span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Description</label>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) => handleItemChange(item.id, 'description', e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Bag Size / Specs</label>
                        <input
                          type="text"
                          placeholder="e.g. 16x24 (250G)"
                          value={item.bagSize || ''}
                          onChange={(e) => handleItemChange(item.id, 'bagSize', e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Sale Qty (kg/pcs)</label>
                        <input
                          type="number"
                          value={item.sellQty}
                          onChange={(e) => handleItemChange(item.id, 'sellQty', Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Sale Rate (₹)</label>
                        <input
                          type="number"
                          value={item.sellRate}
                          onChange={(e) => handleItemChange(item.id, 'sellRate', Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-bold text-emerald-700"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Mfg Cost Rate (₹)</label>
                        <input
                          type="number"
                          value={item.buyRate}
                          onChange={(e) => handleItemChange(item.id, 'buyRate', Number(e.target.value))}
                          className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-bold text-purple-700"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Line Total Sale</label>
                        <div className="px-3 py-1.5 text-xs bg-slate-100 rounded-lg font-black text-slate-800">
                          {formatCurrency(item.sellAmount)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Contract Terms / Remarks
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Monthly supply on 1st. Payment due within 15 days of invoice."
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none"
                />
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:text-slate-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
                >
                  {editingTemplate ? 'Update Recurring Template' : 'Save Recurring Template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
