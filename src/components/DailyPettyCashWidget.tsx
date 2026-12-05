import React, { useState, useEffect, useMemo } from 'react';
import {
  Wallet,
  Plus,
  Minus,
  Coffee,
  Package,
  Wrench,
  FileText,
  Car,
  Users,
  AlertCircle,
  Download,
  Calendar,
  Search,
  Trash2,
  Edit2,
  TrendingDown,
  TrendingUp,
  CheckCircle2,
  IndianRupee,
  ArrowDownRight,
  ArrowUpRight,
  RefreshCw,
  Sparkles,
  X,
  PlusCircle,
} from 'lucide-react';
import { formatCurrency } from '../utils/formatters';

export type PettyCashCategory =
  | 'tea_snacks'
  | 'courier'
  | 'maintenance'
  | 'stationery'
  | 'conveyance'
  | 'staff_welfare'
  | 'repairs'
  | 'cash_refill'
  | 'other';

export interface PettyCashEntry {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM AM/PM
  timestamp: number;
  type: 'expense' | 'refill';
  category: PettyCashCategory;
  amount: number;
  description: string;
  paidToOrBy?: string;
  voucherNo?: string;
}

const STORAGE_KEY_ENTRIES = 'jpack_petty_cash_entries_v2';
const STORAGE_KEY_OPENING_BAL = 'jpack_petty_cash_opening_bal_v2';

const CATEGORY_MAP: Record<PettyCashCategory, { label: string; icon: any; color: string; bg: string }> = {
  tea_snacks: { label: 'Tea & Snacks', icon: Coffee, color: 'text-amber-700', bg: 'bg-amber-100' },
  courier: { label: 'Courier & Post', icon: Package, color: 'text-indigo-700', bg: 'bg-indigo-100' },
  maintenance: { label: 'Shop Maintenance', icon: Wrench, color: 'text-blue-700', bg: 'bg-blue-100' },
  stationery: { label: 'Printing & Stationery', icon: FileText, color: 'text-purple-700', bg: 'bg-purple-100' },
  conveyance: { label: 'Auto / Taxi Travel', icon: Car, color: 'text-emerald-700', bg: 'bg-emerald-100' },
  staff_welfare: { label: 'Staff Refreshments', icon: Users, color: 'text-pink-700', bg: 'bg-pink-100' },
  repairs: { label: 'Minor Hardware Repairs', icon: Wrench, color: 'text-orange-700', bg: 'bg-orange-100' },
  cash_refill: { label: 'Cash Added to Drawer', icon: PlusCircle, color: 'text-emerald-800', bg: 'bg-emerald-200' },
  other: { label: 'Miscellaneous', icon: Wallet, color: 'text-slate-700', bg: 'bg-slate-200' },
};

const getTodayString = () => new Date().toISOString().split('T')[0];

const INITIAL_DEMO_ENTRIES: PettyCashEntry[] = [
  {
    id: 'petty-demo-1',
    date: getTodayString(),
    time: '09:30 AM',
    timestamp: Date.now() - 3600000 * 4,
    type: 'refill',
    category: 'cash_refill',
    amount: 2000,
    description: 'Daily Morning Cash Drawer Allocation',
    paidToOrBy: 'Main Cashier',
    voucherNo: 'PC-REF-001',
  },
  {
    id: 'petty-demo-2',
    date: getTodayString(),
    time: '11:15 AM',
    timestamp: Date.now() - 3600000 * 2,
    type: 'expense',
    category: 'tea_snacks',
    amount: 80,
    description: 'Tea & Biscuits for Factory Visitors',
    paidToOrBy: 'Chai Vendor',
    voucherNo: 'PC-EXP-001',
  },
  {
    id: 'petty-demo-3',
    date: getTodayString(),
    time: '01:45 PM',
    timestamp: Date.now() - 1800000,
    type: 'expense',
    category: 'courier',
    amount: 150,
    description: 'DTDC Speed Post for Sample Bag Dispatch',
    paidToOrBy: 'DTDC Courier',
    voucherNo: 'PC-EXP-002',
  },
];

export const DailyPettyCashWidget: React.FC = () => {
  const [entries, setEntries] = useState<PettyCashEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ENTRIES);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error loading petty cash entries:', e);
    }
    return INITIAL_DEMO_ENTRIES;
  });

  const [openingBalances, setOpeningBalances] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_OPENING_BAL);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.error('Error loading opening balances:', e);
    }
    return { [getTodayString()]: 1000 };
  });

  const [selectedDate, setSelectedDate] = useState<string>(getTodayString());
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Form Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [formType, setFormType] = useState<'expense' | 'refill'>('expense');
  const [formCategory, setFormCategory] = useState<PettyCashCategory>('tea_snacks');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formPaidTo, setFormPaidTo] = useState<string>('');
  const [formVoucherNo, setFormVoucherNo] = useState<string>('');

  // Editing Opening Balance
  const [isEditingOpening, setIsEditingOpening] = useState(false);
  const [tempOpeningVal, setTempOpeningVal] = useState<string>('');

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Save entries & notify
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_ENTRIES, JSON.stringify(entries));
      window.dispatchEvent(new Event('jpack_petty_cash_updated'));
    } catch (e) {
      console.error('Failed to save petty cash entries:', e);
    }
  }, [entries]);

  // Save opening balances
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_OPENING_BAL, JSON.stringify(openingBalances));
    } catch (e) {
      console.error('Failed to save opening balances:', e);
    }
  }, [openingBalances]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Current selected day's opening balance
  const currentOpeningBal = openingBalances[selectedDate] ?? 1000;

  // Entries filtered by selected date
  const selectedDateEntries = useMemo(() => {
    return entries.filter((e) => e.date === selectedDate);
  }, [entries, selectedDate]);

  // Filtered entries by search & category
  const filteredEntries = useMemo(() => {
    return selectedDateEntries.filter((e) => {
      const matchesCategory = categoryFilter === 'all' || e.category === categoryFilter;
      const matchesSearch =
        searchQuery === '' ||
        e.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (e.paidToOrBy && e.paidToOrBy.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (e.voucherNo && e.voucherNo.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesCategory && matchesSearch;
    });
  }, [selectedDateEntries, categoryFilter, searchQuery]);

  // Totals for selected date
  const dayStats = useMemo(() => {
    let totalRefill = 0;
    let totalExpense = 0;

    selectedDateEntries.forEach((e) => {
      if (e.type === 'refill') totalRefill += e.amount;
      else totalExpense += e.amount;
    });

    const runningBalance = currentOpeningBal + totalRefill - totalExpense;

    return {
      totalRefill,
      totalExpense,
      runningBalance,
    };
  }, [selectedDateEntries, currentOpeningBal]);

  // Opening Balance Handler
  const handleSaveOpeningBalance = () => {
    const num = parseFloat(tempOpeningVal);
    if (isNaN(num) || num < 0) {
      alert('Please enter a valid positive opening balance.');
      return;
    }
    setOpeningBalances((prev) => ({ ...prev, [selectedDate]: num }));
    setIsEditingOpening(false);
    showToast(`Updated opening balance for ${selectedDate} to ${formatCurrency(num)}`);
  };

  // Add / Update Entry
  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(formAmount);
    if (isNaN(amt) || amt <= 0) {
      alert('Please enter a valid amount greater than 0.');
      return;
    }

    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    if (editingEntryId) {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === editingEntryId
            ? {
                ...item,
                type: formType,
                category: formType === 'refill' ? 'cash_refill' : formCategory,
                amount: amt,
                description: formDescription || (formType === 'refill' ? 'Cash Added' : CATEGORY_MAP[formCategory].label),
                paidToOrBy: formPaidTo,
                voucherNo: formVoucherNo,
              }
            : item
        )
      );
      showToast('Petty cash record updated!');
    } else {
      const newEntry: PettyCashEntry = {
        id: `petty-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        date: selectedDate,
        time: timeStr,
        timestamp: Date.now(),
        type: formType,
        category: formType === 'refill' ? 'cash_refill' : formCategory,
        amount: amt,
        description: formDescription || (formType === 'refill' ? 'Cash Refill' : CATEGORY_MAP[formCategory].label),
        paidToOrBy: formPaidTo,
        voucherNo: formVoucherNo || `PC-${Math.floor(1000 + Math.random() * 9000)}`,
      };
      setEntries((prev) => [newEntry, ...prev]);
      showToast(
        formType === 'expense'
          ? `✓ Logged ${formatCurrency(amt)} petty expense (${CATEGORY_MAP[formCategory].label})`
          : `✓ Added ${formatCurrency(amt)} cash to drawer`
      );
    }

    resetForm();
    setIsModalOpen(false);
  };

  const handleQuickAddPreset = (category: PettyCashCategory, defaultAmt: number, label: string) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const isRefill = category === 'cash_refill';

    const newEntry: PettyCashEntry = {
      id: `petty-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date: selectedDate,
      time: timeStr,
      timestamp: Date.now(),
      type: isRefill ? 'refill' : 'expense',
      category: category,
      amount: defaultAmt,
      description: label,
      voucherNo: `PC-${Math.floor(1000 + Math.random() * 9000)}`,
    };

    setEntries((prev) => [newEntry, ...prev]);
    showToast(`✓ Quick logged: ${label} (${formatCurrency(defaultAmt)})`);
  };

  const handleDeleteEntry = (id: string) => {
    if (confirm('Are you sure you want to delete this petty cash record?')) {
      setEntries((prev) => prev.filter((e) => e.id !== id));
      showToast('Record deleted.');
    }
  };

  const handleEditEntry = (entry: PettyCashEntry) => {
    setEditingEntryId(entry.id);
    setFormType(entry.type);
    setFormCategory(entry.category);
    setFormAmount(entry.amount.toString());
    setFormDescription(entry.description);
    setFormPaidTo(entry.paidToOrBy || '');
    setFormVoucherNo(entry.voucherNo || '');
    setIsModalOpen(true);
  };

  const resetForm = () => {
    setEditingEntryId(null);
    setFormType('expense');
    setFormCategory('tea_snacks');
    setFormAmount('');
    setFormDescription('');
    setFormPaidTo('');
    setFormVoucherNo('');
  };

  // CSV Export
  const handleExportCsv = () => {
    const rows: (string | number)[][] = [];
    rows.push(['DAILY PETTY CASH REGISTER']);
    rows.push([`Date: ${selectedDate}`]);
    rows.push([`Opening Balance: ${formatCurrency(currentOpeningBal)}`]);
    rows.push([`Cash Added Today: ${formatCurrency(dayStats.totalRefill)}`]);
    rows.push([`Expenses Today: ${formatCurrency(dayStats.totalExpense)}`]);
    rows.push([`Running Closing Balance: ${formatCurrency(dayStats.runningBalance)}`]);
    rows.push([]);
    rows.push(['Voucher No', 'Time', 'Type', 'Category', 'Description', 'Paid To/By', 'Amount (₹)']);

    selectedDateEntries.forEach((e) => {
      rows.push([
        e.voucherNo || '-',
        e.time,
        e.type.toUpperCase(),
        CATEGORY_MAP[e.category]?.label || e.category,
        e.description,
        e.paidToOrBy || '-',
        e.type === 'expense' ? -e.amount : e.amount,
      ]);
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Petty_Cash_Register_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden p-5 space-y-5">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="bg-stone-800 text-emerald-300 font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-xl border border-stone-700 flex items-center justify-between animate-fade-in">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toastMsg}</span>
          </span>
          <button onClick={() => setToastMsg(null)} className="text-stone-400 hover:text-white cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Widget Header & Date Selector */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-amber-500 to-amber-600 text-white rounded-2xl shadow-sm">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-slate-900 uppercase tracking-wider">
                Daily Petty Cash Tracker
              </h3>
              <span className="bg-amber-100 text-amber-900 font-extrabold text-[10px] px-2 py-0.5 rounded-full border border-amber-300">
                Minor Shop Expenses
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Track tea, courier, small maintenance & running daily cash drawer balance
            </p>
          </div>
        </div>

        {/* Date Selector & Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto justify-start md:justify-end">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <Calendar className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-1" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-slate-800 font-extrabold outline-none px-1 cursor-pointer"
            />
            {selectedDate !== getTodayString() && (
              <button
                type="button"
                onClick={() => setSelectedDate(getTodayString())}
                className="bg-white text-indigo-700 px-2 py-0.5 rounded-lg text-[10px] font-black shadow-2xs hover:bg-indigo-50 transition-colors ml-1 cursor-pointer"
              >
                Today
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer text-xs font-bold flex items-center gap-1.5"
            title="Download Daily Petty Cash CSV"
          >
            <Download className="w-4 h-4 text-slate-600" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              resetForm();
              setIsModalOpen(true);
            }}
            className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-xl text-xs font-black transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Cash Entry</span>
          </button>
        </div>
      </div>

      {/* Top Running Balance & Summary Display */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Card 1: Running Daily Cash Balance */}
        <div
          className={`p-4 rounded-2xl border shadow-2xs space-y-1 transition-all ${
            dayStats.runningBalance < 300
              ? 'bg-gradient-to-br from-rose-50 to-amber-50 border-rose-300/80'
              : 'bg-gradient-to-br from-emerald-50/90 via-teal-50/60 to-slate-50 border-emerald-300/80'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider">
            <span className={dayStats.runningBalance < 300 ? 'text-rose-900' : 'text-emerald-950'}>
              Running Cash Balance
            </span>
            {dayStats.runningBalance < 300 && (
              <span className="text-[10px] font-extrabold text-rose-800 bg-rose-200 px-1.5 py-0.5 rounded-full animate-pulse">
                Low Balance
              </span>
            )}
          </div>
          <div
            className={`text-2xl font-black ${
              dayStats.runningBalance < 0
                ? 'text-rose-700'
                : dayStats.runningBalance < 300
                ? 'text-amber-800'
                : 'text-emerald-950'
            }`}
          >
            {formatCurrency(dayStats.runningBalance)}
          </div>
          <p className="text-[10px] text-slate-600 font-medium">
            Cash available in petty drawer for {selectedDate === getTodayString() ? 'Today' : selectedDate}
          </p>
        </div>

        {/* Card 2: Opening Balance */}
        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-1 relative">
          <div className="flex items-center justify-between text-xs font-bold text-slate-700">
            <span>Opening Balance</span>
            <button
              type="button"
              onClick={() => {
                setTempOpeningVal(currentOpeningBal.toString());
                setIsEditingOpening(true);
              }}
              className="text-[10px] font-black text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
            >
              Edit
            </button>
          </div>

          {isEditingOpening ? (
            <div className="flex items-center gap-1.5 mt-1">
              <input
                type="number"
                value={tempOpeningVal}
                onChange={(e) => setTempOpeningVal(e.target.value)}
                className="w-24 px-2 py-1 border border-indigo-400 rounded-lg text-xs font-extrabold outline-none bg-white"
                placeholder="₹ Amount"
              />
              <button
                type="button"
                onClick={handleSaveOpeningBalance}
                className="px-2 py-1 bg-indigo-600 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => setIsEditingOpening(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="text-xl font-black text-slate-900">{formatCurrency(currentOpeningBal)}</div>
          )}

          <p className="text-[10px] text-slate-500 font-medium">Start-of-day drawer cash allocation</p>
        </div>

        {/* Card 3: Total Cash Refill (+ In) */}
        <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-200/80 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
            <span>Cash Added Today</span>
            <ArrowDownRight className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-black text-emerald-900">+{formatCurrency(dayStats.totalRefill)}</div>
          <p className="text-[10px] text-emerald-700 font-medium">Replenishments from main drawer / bank</p>
        </div>

        {/* Card 4: Total Minor Expenses (- Out) */}
        <div className="p-4 bg-rose-50/50 rounded-2xl border border-rose-200/80 space-y-1">
          <div className="flex items-center justify-between text-xs font-bold text-rose-900">
            <span>Minor Expenses</span>
            <ArrowUpRight className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-black text-rose-900">-{formatCurrency(dayStats.totalExpense)}</div>
          <p className="text-[10px] text-rose-700 font-medium">
            {selectedDateEntries.filter((e) => e.type === 'expense').length} petty expense voucher(s)
          </p>
        </div>
      </div>

      {/* 1-Click Quick Add Presets Bar */}
      <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
            <span>1-Click Quick Petty Log Presets:</span>
          </span>
          <span className="text-[10px] text-slate-500 font-medium">Instantly log standard shop vouchers</span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => handleQuickAddPreset('tea_snacks', 50, 'Tea & Biscuits')}
            className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-950 rounded-xl text-xs font-extrabold border border-amber-300/80 flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-2xs"
          >
            <Coffee className="w-3.5 h-3.5 text-amber-700" />
            <span>☕ Tea/Coffee (₹50)</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAddPreset('courier', 120, 'Courier Dispatch')}
            className="px-2.5 py-1.5 bg-indigo-100 hover:bg-indigo-200 text-indigo-950 rounded-xl text-xs font-extrabold border border-indigo-300/80 flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-2xs"
          >
            <Package className="w-3.5 h-3.5 text-indigo-700" />
            <span>📦 Courier (₹120)</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAddPreset('maintenance', 100, 'Shop Cleaning & Wipes')}
            className="px-2.5 py-1.5 bg-blue-100 hover:bg-blue-200 text-blue-950 rounded-xl text-xs font-extrabold border border-blue-300/80 flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-2xs"
          >
            <Wrench className="w-3.5 h-3.5 text-blue-700" />
            <span>🧹 Cleaning (₹100)</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAddPreset('conveyance', 150, 'Auto/Taxi Fare')}
            className="px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-950 rounded-xl text-xs font-extrabold border border-emerald-300/80 flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-2xs"
          >
            <Car className="w-3.5 h-3.5 text-emerald-700" />
            <span>🚗 Auto Fare (₹150)</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAddPreset('cash_refill', 1000, 'Drawer Cash Replenishment')}
            className="px-2.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer shrink-0 shadow-2xs ml-auto"
          >
            <PlusCircle className="w-3.5 h-3.5 text-amber-300" />
            <span>💵 Refill Cash (+₹1,000)</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar for Daily Ledger */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search vouchers, paid to..."
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs outline-none focus:border-indigo-500 font-medium"
          />
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-full pb-1 text-xs">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
              categoryFilter === 'all'
                ? 'bg-stone-800 text-stone-100 font-extrabold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All ({selectedDateEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('tea_snacks')}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
              categoryFilter === 'tea_snacks'
                ? 'bg-amber-600 text-white font-extrabold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            ☕ Tea & Snacks
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('courier')}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
              categoryFilter === 'courier'
                ? 'bg-amber-800 text-white font-extrabold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            📦 Courier
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('cash_refill')}
            className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer whitespace-nowrap ${
              categoryFilter === 'cash_refill'
                ? 'bg-emerald-600 text-white font-extrabold'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            💵 Cash Added
          </button>
        </div>
      </div>

      {/* Daily Ledger Table */}
      <div className="border border-[#DFD8CC] rounded-2xl overflow-hidden shadow-2xs">
        <div className="bg-[#FAF7F2] text-stone-900 border-b border-[#DFD8CC] px-4 py-2.5 text-xs font-black flex items-center justify-between">
          <span className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-amber-700" />
            <span>Petty Cash Ledger — {selectedDate}</span>
          </span>
          <span className="text-[10px] text-stone-500 font-normal">
            Running Balance Updates Live per Voucher
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600 divide-y divide-slate-100">
            <thead className="bg-slate-50 text-[10px] font-black text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Voucher / Time</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Description / Paid To</th>
                <th className="py-2.5 px-3 text-right">Cash In (₹)</th>
                <th className="py-2.5 px-3 text-right">Expense Out (₹)</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">
                    No petty cash records found for {selectedDate}. Click "Record Cash Entry" above to add your first voucher!
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const catInfo = CATEGORY_MAP[entry.category] || CATEGORY_MAP.other;
                  const Icon = catInfo.icon;

                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-extrabold text-slate-900 text-xs">{entry.voucherNo || 'VOUCHER'}</div>
                        <div className="text-[10px] text-slate-400">{entry.time}</div>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black ${catInfo.bg} ${catInfo.color}`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{catInfo.label}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-800 text-xs">{entry.description}</div>
                        {entry.paidToOrBy && (
                          <div className="text-[10px] text-slate-500">Party: {entry.paidToOrBy}</div>
                        )}
                      </td>

                      <td className="py-3 px-3 text-right font-extrabold text-emerald-700">
                        {entry.type === 'refill' ? `+${formatCurrency(entry.amount)}` : '-'}
                      </td>

                      <td className="py-3 px-3 text-right font-extrabold text-rose-700">
                        {entry.type === 'expense' ? `-${formatCurrency(entry.amount)}` : '-'}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleEditEntry(entry)}
                            className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                            title="Edit Record"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(entry.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {/* Record / Edit Petty Cash Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-[#FAF8F5] rounded-2xl max-w-md w-full p-6 space-y-5 border border-[#DFD8CC] shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#DFD8CC]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-800 rounded-xl">
                  <Wallet className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-base font-black text-stone-900">
                    {editingEntryId ? 'Edit Petty Cash Entry' : 'Record New Petty Cash Entry'}
                  </h3>
                  <p className="text-xs text-stone-500">Minor shop expense or cash drawer refill</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="space-y-4 text-xs">
              {/* Type Switcher */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl font-bold">
                <button
                  type="button"
                  onClick={() => setFormType('expense')}
                  className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                    formType === 'expense'
                      ? 'bg-rose-600 text-white font-extrabold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🔴 Minor Expense (Out)
                </button>
                <button
                  type="button"
                  onClick={() => setFormType('refill')}
                  className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
                    formType === 'refill'
                      ? 'bg-emerald-600 text-white font-extrabold shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  🟢 Add Cash (In)
                </button>
              </div>

              {/* Amount Input */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700">Amount (₹) *</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  placeholder="e.g. 150"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 font-extrabold text-sm"
                />
              </div>

              {/* Category (If Expense) */}
              {formType === 'expense' && (
                <div className="space-y-1">
                  <label className="font-extrabold text-slate-700">Expense Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as PettyCashCategory)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 font-bold"
                  >
                    <option value="tea_snacks">☕ Tea, Coffee & Snacks</option>
                    <option value="courier">📦 Courier, Speed Post & Shipping</option>
                    <option value="maintenance">🧹 Shop Cleaning & Supplies</option>
                    <option value="stationery">📝 Printing & Paper Stationery</option>
                    <option value="conveyance">🚗 Conveyance / Auto Fare</option>
                    <option value="staff_welfare">👥 Staff Welfare & Refreshments</option>
                    <option value="repairs">🔧 Minor Repairs & Electrician</option>
                    <option value="other">💵 Miscellaneous Minor Expense</option>
                  </select>
                </div>
              )}

              {/* Description */}
              <div className="space-y-1">
                <label className="font-extrabold text-slate-700">Description / Note *</label>
                <input
                  type="text"
                  required
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder={
                    formType === 'expense' ? 'e.g. Tea for DTDC Delivery Agent' : 'e.g. Replenishment from Main Cash'
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-indigo-500 font-medium"
                />
              </div>

              {/* Paid To / Paid By */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-600">Paid To / By (Optional)</label>
                  <input
                    type="text"
                    value={formPaidTo}
                    onChange={(e) => setFormPaidTo(e.target.value)}
                    placeholder="e.g. Tea Vendor"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-medium text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-600">Voucher No (Optional)</label>
                  <input
                    type="text"
                    value={formVoucherNo}
                    onChange={(e) => setFormVoucherNo(e.target.value)}
                    placeholder="Auto generated"
                    className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-medium text-xs"
                  />
                </div>
              </div>

              {/* Modal Actions */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-extrabold rounded-xl transition-colors shadow-xs cursor-pointer"
                >
                  {editingEntryId ? 'Update Record' : 'Save Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
