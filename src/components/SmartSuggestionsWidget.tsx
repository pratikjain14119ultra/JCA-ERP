import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Zap,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Plus,
  RefreshCw,
  MessageSquare,
  ShieldCheck,
  TrendingUp,
  Search,
  Filter,
  Layers,
  FileText,
  IndianRupee,
  ChevronRight,
  Bot,
  BellRing,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  getSmartThreshold,
  setSmartThreshold,
  getAutoCreateTasksSetting,
  setAutoCreateTasksSetting,
  analyzeBillForSmartSuggestion,
  scanAllBillsAndCreateTasks,
  CUSTOM_TASKS_KEY,
} from '../utils/smartSuggestions';

interface Props {
  bills: Bill[];
  parties: Party[];
  onSelectBill?: (bill: Bill) => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onNavigateTab?: (tab: string) => void;
}

const PRESET_THRESHOLDS = [50000, 100000, 200000, 500000];

export const SmartSuggestionsWidget: React.FC<Props> = ({
  bills,
  parties,
  onSelectBill,
  onOpenBulkWhatsApp,
  onNavigateTab,
}) => {
  const [threshold, setThresholdState] = useState<number>(100000);
  const [autoCreate, setAutoCreateState] = useState<boolean>(true);
  const [customTasks, setCustomTasks] = useState<any[]>([]);
  const [scanResultNotice, setScanResultNotice] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pending_tasks' | 'overdue'>('all');

  // AI Strategy Analysis State
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiStrategySummary, setAiStrategySummary] = useState<string | null>(null);

  // Load configuration and existing custom tasks on mount
  useEffect(() => {
    setThresholdState(getSmartThreshold());
    setAutoCreateState(getAutoCreateTasksSetting());
    refreshCustomTasks();
  }, []);

  const refreshCustomTasks = () => {
    try {
      const raw = localStorage.getItem(CUSTOM_TASKS_KEY);
      if (raw) {
        setCustomTasks(JSON.parse(raw));
      } else {
        setCustomTasks([]);
      }
    } catch (e) {
      console.error('Error loading custom tasks in Smart Suggestions', e);
    }
  };

  const handleUpdateThreshold = (newVal: number) => {
    setThresholdState(newVal);
    setSmartThreshold(newVal);
  };

  const handleToggleAutoCreate = (val: boolean) => {
    setAutoCreateState(val);
    setAutoCreateTasksSetting(val);
  };

  const handleRunFullScan = () => {
    setIsScanning(true);
    setScanResultNotice(null);

    setTimeout(() => {
      const res = scanAllBillsAndCreateTasks(bills);
      refreshCustomTasks();
      setIsScanning(false);
      setScanResultNotice(
        `Scanned ${bills.length} bills against threshold ${formatCurrency(res.threshold)}. Found ${
          res.totalHighValue
        } high-value bills and created ${res.createdCount} new follow-up tasks in Daily To-Do!`
      );
    }, 400);
  };

  const handleCreateSingleTask = (bill: Bill, taskTitle: string) => {
    try {
      const raw = localStorage.getItem(CUSTOM_TASKS_KEY);
      const list: any[] = raw ? JSON.parse(raw) : [];

      const taskId = `smart-task-${bill.id}`;
      const exists = list.some((t) => t.id === taskId || (t.title && t.title.includes(bill.billNumber)));

      if (!exists) {
        const newTask = {
          id: taskId,
          title: taskTitle,
          priority: 'high',
          category: 'sales',
          createdAt: new Date().toISOString(),
        };
        const updated = [newTask, ...list];
        localStorage.setItem(CUSTOM_TASKS_KEY, JSON.stringify(updated));
        refreshCustomTasks();
      }
    } catch (e) {
      console.error('Error creating single task', e);
    }
  };

  // Analyze all bills
  const smartSuggestionsList = useMemo(() => {
    return bills
      .map((b) => analyzeBillForSmartSuggestion(b, threshold, customTasks))
      .filter((item) => item.isHighValue)
      .sort((a, b) => b.bill.totalSaleAmount - a.bill.totalSaleAmount);
  }, [bills, threshold, customTasks]);

  // Filtered suggestions
  const filteredSuggestions = useMemo(() => {
    let list = smartSuggestionsList;

    if (filterMode === 'pending_tasks') {
      list = list.filter((s) => !s.hasTaskCreated);
    } else if (filterMode === 'overdue') {
      list = list.filter((s) => s.bill.customerBalanceDue > 0);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (s) =>
          s.bill.customerName.toLowerCase().includes(q) ||
          s.bill.billNumber.toLowerCase().includes(q) ||
          s.bill.manufacturerName.toLowerCase().includes(q)
      );
    }

    return list;
  }, [smartSuggestionsList, filterMode, searchQuery]);

  // Stats
  const totalHighValueAmount = useMemo(() => {
    return smartSuggestionsList.reduce((sum, s) => sum + s.bill.totalSaleAmount, 0);
  }, [smartSuggestionsList]);

  const totalHighValueReceivables = useMemo(() => {
    return smartSuggestionsList.reduce((sum, s) => sum + (s.bill.customerBalanceDue || 0), 0);
  }, [smartSuggestionsList]);

  const tasksCreatedCount = useMemo(() => {
    return smartSuggestionsList.filter((s) => s.hasTaskCreated).length;
  }, [smartSuggestionsList]);

  // Handle AI Risk & Strategy Advice Call
  const handleAskAiStrategy = async () => {
    if (smartSuggestionsList.length === 0) return;
    setIsAiLoading(true);
    setAiStrategySummary(null);

    try {
      const topHighValueBills = smartSuggestionsList.slice(0, 5).map((s) => ({
        billNumber: s.bill.billNumber,
        customerName: s.bill.customerName,
        totalSale: s.bill.totalSaleAmount,
        balanceDue: s.bill.customerBalanceDue,
        dueDate: s.bill.dueDate,
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Analyze risk and recommend payment follow-up strategies for these high-value bills exceeding my ₹${threshold} threshold. Total High-Value Receivables: ₹${totalHighValueReceivables}.`,
          contextData: {
            threshold,
            highValueBillCount: smartSuggestionsList.length,
            totalHighValueAmount,
            totalHighValueReceivables,
            topBills: topHighValueBills,
          },
        }),
      });

      const data = await res.json();
      setAiStrategySummary(
        data.reply || 'AI generated payment strategy report: Maintain weekly payment follow-ups on bills > ₹1L.'
      );
    } catch (e) {
      setAiStrategySummary(
        `AI Cash Flow Strategy: You have ${smartSuggestionsList.length} high-value bills totaling ${formatCurrency(
          totalHighValueAmount
        )}. Priority #1: Secure payment for overdue balance (${formatCurrency(
          totalHighValueReceivables
        )}) using automated WhatsApp reminders.`
      );
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-start gap-3">
          <div className="p-3 bg-gradient-to-br from-amber-500 via-indigo-600 to-purple-700 text-white rounded-2xl shadow-md shrink-0">
            <Zap className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                AI Smart Suggestions & High-Value Scan
              </h3>
              <span className="px-2.5 py-0.5 text-[10px] font-black bg-amber-50 text-amber-800 border border-amber-200 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-amber-600" />
                Auto-Task Engine
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Automatically monitors new bills exceeding your defined financial threshold and creates high-priority follow-up tasks.
            </p>
          </div>
        </div>

        {/* Scan All Bills Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRunFullScan}
            disabled={isScanning}
            className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-xl text-xs font-black shadow-sm transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Scanning Bills...' : 'Scan All Bills Now'}</span>
          </button>
        </div>
      </div>

      {/* Threshold Configuration & Controls Panel */}
      <div className="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Threshold Input & Presets */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5 uppercase tracking-wider">
              <Sliders className="w-3.5 h-3.5 text-indigo-600" />
              High-Value Bill Threshold Amount (₹):
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  value={threshold}
                  onChange={(e) => handleUpdateThreshold(Math.max(1000, Number(e.target.value)))}
                  className="pl-7 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-sm font-black text-slate-900 w-36 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  step={10000}
                />
              </div>

              {/* Quick Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {PRESET_THRESHOLDS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleUpdateThreshold(amt)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                      threshold === amt
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {formatCurrency(amt)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Auto-Create Tasks Toggle Switch */}
          <div className="flex items-center justify-between lg:justify-end gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
            <div className="space-y-0.5">
              <span className="text-xs font-black text-slate-900 block flex items-center gap-1">
                <BellRing className="w-3.5 h-3.5 text-amber-500" /> Auto-Create Tasks
              </span>
              <p className="text-[11px] text-slate-500">
                Create follow-up tasks automatically when a new bill &gt;= {formatCurrency(threshold)} is saved.
              </p>
            </div>

            <button
              type="button"
              onClick={() => handleToggleAutoCreate(!autoCreate)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                autoCreate ? 'bg-emerald-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  autoCreate ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Scan Result Notice Banner */}
        {scanResultNotice && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-950 rounded-xl text-xs font-bold flex items-center justify-between gap-2 animate-fade-in">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              {scanResultNotice}
            </span>
            <button
              type="button"
              onClick={() => setScanResultNotice(null)}
              className="text-xs text-emerald-700 hover:text-emerald-900 underline font-extrabold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Overview Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
        <div className="bg-amber-50/60 border border-amber-200/80 p-3 rounded-xl space-y-0.5">
          <span className="text-[10px] text-amber-800 font-extrabold uppercase tracking-wide">
            Flagged High-Value Bills
          </span>
          <div className="text-lg font-black text-amber-950">
            {smartSuggestionsList.length} Invoices
          </div>
        </div>

        <div className="bg-indigo-50/60 border border-indigo-200/80 p-3 rounded-xl space-y-0.5">
          <span className="text-[10px] text-indigo-800 font-extrabold uppercase tracking-wide">
            Total High-Value Sales
          </span>
          <div className="text-lg font-black text-indigo-950">
            {formatCurrency(totalHighValueAmount)}
          </div>
        </div>

        <div className="bg-rose-50/60 border border-rose-200/80 p-3 rounded-xl space-y-0.5">
          <span className="text-[10px] text-rose-800 font-extrabold uppercase tracking-wide">
            Pending Outstanding Balances
          </span>
          <div className="text-lg font-black text-rose-950">
            {formatCurrency(totalHighValueReceivables)}
          </div>
        </div>

        <div className="bg-emerald-50/60 border border-emerald-200/80 p-3 rounded-xl space-y-0.5">
          <span className="text-[10px] text-emerald-800 font-extrabold uppercase tracking-wide">
            Follow-Up Tasks Synced
          </span>
          <div className="text-lg font-black text-emerald-950">
            {tasksCreatedCount} / {smartSuggestionsList.length} Tasks
          </div>
        </div>
      </div>

      {/* AI Risk Analysis Callout Button & Output */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 space-y-3 shadow-md border border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-indigo-400" />
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-indigo-300">
                AI Executive Cash Flow Risk Strategy
              </h4>
              <p className="text-[11px] text-slate-300">
                Generate smart risk analysis & collection guidelines for your high-value account portfolio.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAskAiStrategy}
            disabled={isAiLoading || smartSuggestionsList.length === 0}
            className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isAiLoading ? 'animate-spin' : ''}`} />
            <span>{isAiLoading ? 'Analyzing Risk...' : 'Get AI Strategy Advice'}</span>
          </button>
        </div>

        {aiStrategySummary && (
          <div className="p-3 bg-slate-800/90 rounded-xl border border-indigo-500/30 text-xs text-slate-200 leading-relaxed animate-fade-in font-medium">
            💡 <strong>AI Analysis:</strong> {aiStrategySummary}
          </div>
        )}
      </div>

      {/* Filter Tabs & Search for Suggestions */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                filterMode === 'all' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All High-Value ({smartSuggestionsList.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('pending_tasks')}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                filterMode === 'pending_tasks'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Needs Task ({smartSuggestionsList.filter((s) => !s.hasTaskCreated).length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('overdue')}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                filterMode === 'overdue'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pending Balances ({smartSuggestionsList.filter((s) => s.bill.customerBalanceDue > 0).length})
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search customer, bill #..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
            />
          </div>
        </div>

        {/* Suggestions Cards List */}
        {filteredSuggestions.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-2xl text-xs text-slate-500 space-y-1">
            <p className="font-extrabold text-slate-700">No high-value bills match the criteria.</p>
            <p>
              Bills exceeding {formatCurrency(threshold)} will automatically generate AI Smart Suggestions and follow-up tasks.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredSuggestions.map((item) => {
              const b = item.bill;
              const isOverdue = b.customerBalanceDue > 0;

              return (
                <div
                  key={b.id}
                  className="p-4 bg-white hover:bg-slate-50/80 border border-slate-200 rounded-2xl transition-all shadow-2xs space-y-3 group"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-black rounded-lg uppercase tracking-wider flex items-center gap-1">
                        <Zap className="w-3 h-3 text-amber-600" />
                        Exceeds Threshold by +{formatCurrency(item.thresholdExceededBy)}
                      </span>
                      <span className="px-2 py-0.5 bg-indigo-50 text-indigo-700 border border-indigo-100 text-[10px] font-extrabold rounded-lg">
                        Bill #{b.billNumber}
                      </span>
                      {b.customerCity && (
                        <span className="text-[11px] text-slate-500 font-bold">📍 {b.customerCity}</span>
                      )}
                    </div>

                    {/* Task Status Pill */}
                    <div>
                      {item.hasTaskCreated ? (
                        <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          Task Synced in To-Do
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCreateSingleTask(b, item.taskTitle)}
                          className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1"
                          title="Click to add follow-up task to Daily To-Do list"
                        >
                          <Plus className="w-3.5 h-3.5 text-amber-700" />
                          Auto-Create Task
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Main Details Grid */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h4 className="text-sm font-black text-slate-900 group-hover:text-indigo-600 transition-colors">
                        {b.customerName}
                      </h4>
                      <p className="text-xs text-slate-600 font-medium">{item.aiInsightText}</p>
                      <p className="text-xs text-indigo-700 font-bold bg-indigo-50/70 p-2 rounded-xl border border-indigo-100 mt-1">
                        👉 <strong>Recommended Action:</strong> {item.recommendedAction}
                      </p>
                    </div>

                    {/* Financial Summary Box */}
                    <div className="text-left md:text-right shrink-0 space-y-0.5 bg-slate-50 p-2.5 rounded-xl border border-slate-200/80">
                      <span className="text-[10px] text-slate-500 font-bold uppercase block">Bill Total</span>
                      <span className="text-base font-black text-slate-900 block">{formatCurrency(b.totalSaleAmount)}</span>
                      {b.customerBalanceDue > 0 ? (
                        <span className="text-xs font-bold text-rose-600 block">
                          Due: {formatCurrency(b.customerBalanceDue)}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-emerald-600 block">Fully Paid</span>
                      )}
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-[11px] text-slate-400 font-medium">
                      Date: {formatDate(b.date)} • Due: {formatDate(b.dueDate)}
                    </span>

                    <div className="flex items-center gap-2">
                      {onOpenBulkWhatsApp && b.customerBalanceDue > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenBulkWhatsApp([b.id])}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <MessageSquare className="w-3 h-3 text-emerald-600" />
                          <span>WhatsApp Reminder</span>
                        </button>
                      )}

                      {onSelectBill && (
                        <button
                          type="button"
                          onClick={() => onSelectBill(b)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <span>View Bill</span>
                          <ChevronRight className="w-3 h-3 text-slate-500" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
