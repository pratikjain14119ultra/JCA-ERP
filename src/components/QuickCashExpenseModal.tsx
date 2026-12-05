import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Wallet,
  X,
  Plus,
  Coffee,
  Package,
  Wrench,
  Car,
  FileText,
  Users,
  CheckCircle2,
  IndianRupee,
  Sparkles,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Clock,
  Send,
} from 'lucide-react';
import { PettyCashCategory, PettyCashEntry } from './DailyPettyCashWidget';
import { formatCurrency } from '../utils/formatters';

interface QuickCashExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

const STORAGE_KEY_ENTRIES = 'jpack_petty_cash_entries_v2';

const CATEGORY_PRESETS: {
  category: PettyCashCategory;
  label: string;
  icon: any;
  defaultAmounts: number[];
  color: string;
}[] = [
  {
    category: 'tea_snacks',
    label: 'Tea & Snacks',
    icon: Coffee,
    defaultAmounts: [50, 100, 200],
    color: 'bg-amber-50 text-amber-900 border-amber-200',
  },
  {
    category: 'courier',
    label: 'Courier & Post',
    icon: Package,
    defaultAmounts: [150, 300, 500],
    color: 'bg-indigo-50 text-indigo-900 border-indigo-200',
  },
  {
    category: 'conveyance',
    label: 'Rickshaw & Freight',
    icon: Car,
    defaultAmounts: [100, 200, 500],
    color: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
  {
    category: 'maintenance',
    label: 'Shop Repairs',
    icon: Wrench,
    defaultAmounts: [200, 500, 1000],
    color: 'bg-rose-50 text-rose-900 border-rose-200',
  },
  {
    category: 'stationery',
    label: 'Stationery',
    icon: FileText,
    defaultAmounts: [100, 250, 500],
    color: 'bg-sky-50 text-sky-900 border-sky-200',
  },
  {
    category: 'staff_welfare',
    label: 'Staff Welfare',
    icon: Users,
    defaultAmounts: [200, 500, 1000],
    color: 'bg-purple-50 text-purple-900 border-purple-200',
  },
];

export const QuickCashExpenseModal: React.FC<QuickCashExpenseModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
}) => {
  const getTodayString = () => new Date().toISOString().split('T')[0];

  const [type, setType] = useState<'expense' | 'refill'>('expense');
  const [category, setCategory] = useState<PettyCashCategory>('tea_snacks');
  const [amount, setAmount] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [paidTo, setPaidTo] = useState<string>('');
  const [date, setDate] = useState<string>(getTodayString());
  const [feedback, setFeedback] = useState<string | null>(null);

  const saveEntry = (
    amtNum: number,
    cat: PettyCashCategory,
    desc: string,
    paidToPerson?: string,
    entryType: 'expense' | 'refill' = type
  ) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const newEntry: PettyCashEntry = {
      id: `petty-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date,
      time: timeStr,
      timestamp: Date.now(),
      type: entryType,
      category: entryType === 'refill' ? 'cash_refill' : cat,
      amount: amtNum,
      description: desc || (entryType === 'refill' ? 'Cash Drawer Refill' : 'Daily Cash Expense'),
      paidToOrBy: paidToPerson,
      voucherNo: `PC-${Math.floor(1000 + Math.random() * 9000)}`,
    };

    try {
      const existing = localStorage.getItem(STORAGE_KEY_ENTRIES);
      const entriesList: PettyCashEntry[] = existing ? JSON.parse(existing) : [];
      entriesList.unshift(newEntry);
      localStorage.setItem(STORAGE_KEY_ENTRIES, JSON.stringify(entriesList));

      // Trigger custom window event so PettyCash widget re-syncs state immediately
      window.dispatchEvent(new Event('petty_cash_updated'));

      const toastMsg =
        entryType === 'expense'
          ? `✓ Logged ${formatCurrency(amtNum)} cash expense (${desc || cat})`
          : `✓ Refilled ${formatCurrency(amtNum)} cash into drawer`;

      if (onSuccessToast) {
        onSuccessToast(toastMsg);
      } else {
        setFeedback(toastMsg);
        setTimeout(() => setFeedback(null), 2500);
      }

      // Reset form & close modal
      setAmount('');
      setDescription('');
      setPaidTo('');
      onClose();
    } catch (e) {
      console.error('Error saving cash expense:', e);
    }
  };

  const handlePresetClick = (cat: PettyCashCategory, amt: number, label: string) => {
    saveEntry(amt, cat, label, '', 'expense');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmt = parseFloat(amount);
    if (isNaN(numAmt) || numAmt <= 0) return;
    saveEntry(numAmt, category, description, paidTo, type);
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-xs animate-in fade-in duration-200 no-print">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl flex flex-col overflow-hidden"
        >
          {/* Modal Header */}
          <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white p-4 sm:p-5 flex items-center justify-between gap-4 border-b border-slate-800 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30 shrink-0">
                <Wallet className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
                  <span>Log Cash Expense / Refill</span>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full font-bold">
                    Quick Entry
                  </span>
                </h2>
                <p className="text-xs text-slate-300 font-medium mt-0.5">
                  Record daily minor shop overheads, tea, courier, or cash drawer refills instantly
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Close Modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Feedback banner */}
          {feedback && (
            <div className="p-3 bg-emerald-600 text-white font-extrabold text-xs text-center flex items-center justify-center gap-2 animate-in slide-in-from-top duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-200" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Content Body */}
          <div className="p-4 sm:p-5 overflow-y-auto space-y-5 bg-slate-50/50 max-h-[75vh]">
            {/* 1-Click Fast Presets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>1-Click Frequent Presets</span>
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Click chip to log instantly</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {CATEGORY_PRESETS.map((p) => {
                  const IconComp = p.icon;
                  return (
                    <div
                      key={p.category}
                      className={`p-2.5 rounded-xl border ${p.color} shadow-2xs space-y-1.5`}
                    >
                      <div className="flex items-center gap-1.5 font-bold text-xs">
                        <IconComp className="w-3.5 h-3.5 shrink-0" />
                        <span>{p.label}</span>
                      </div>
                      <div className="flex items-center gap-1 flex-wrap">
                        {p.defaultAmounts.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={() => handlePresetClick(p.category, amt, `${p.label} (${formatCurrency(amt)})`)}
                            className="px-2.5 py-1 bg-white hover:bg-slate-900 hover:text-white text-slate-800 text-xs font-black rounded-lg border border-slate-200/90 shadow-2xs transition-all cursor-pointer active:scale-95"
                          >
                            +{formatCurrency(amt)}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative border-t border-slate-200 pt-3">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-slate-100 px-3 py-0.5 text-[10px] font-black uppercase text-slate-500 rounded-full border border-slate-200">
                OR CUSTOM ENTRY
              </span>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              {/* Type Toggle: Expense (-) vs Refill (+) */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setType('expense')}
                  className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    type === 'expense'
                      ? 'bg-rose-600 text-white shadow-2xs font-extrabold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowDownRight className="w-4 h-4 text-rose-200" />
                  <span>Cash Out / Expense (-)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setType('refill')}
                  className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                    type === 'refill'
                      ? 'bg-emerald-600 text-white shadow-2xs font-extrabold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ArrowUpRight className="w-4 h-4 text-emerald-200" />
                  <span>Cash In / Drawer Refill (+)</span>
                </button>
              </div>

              {/* Amount & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="e.g. 250"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-sm font-black bg-slate-50 border border-slate-300 rounded-xl focus:border-amber-600 focus:outline-none text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:border-amber-600 focus:outline-none text-slate-800"
                    />
                  </div>
                </div>
              </div>

              {/* Category selector (if expense) */}
              {type === 'expense' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Expense Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PettyCashCategory)}
                    className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl focus:border-amber-600 focus:outline-none text-slate-800"
                  >
                    <option value="tea_snacks">☕ Tea, Coffee & Snacks</option>
                    <option value="courier">📦 Courier & SpeedPost</option>
                    <option value="conveyance">🛺 Rickshaw, Taxi & Local Freight</option>
                    <option value="maintenance">🛠️ Shop Repair & Maintenance</option>
                    <option value="stationery">📝 Paper & Office Stationery</option>
                    <option value="staff_welfare">👥 Staff Welfare & Advance</option>
                    <option value="repairs">🔧 Machinery Minor Repairs</option>
                    <option value="other">📌 Other Misc Cash Expenses</option>
                  </select>
                </div>
              )}

              {/* Description & Paid To */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Description / Note
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Tea for client meeting"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:border-amber-600 focus:outline-none text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Paid To / Received From
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Raju Tea Stall"
                    value={paidTo}
                    onChange={(e) => setPaidTo(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-300 rounded-xl focus:border-amber-600 focus:outline-none text-slate-800"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className={`w-full py-2.5 rounded-xl font-extrabold text-xs text-white transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer ${
                  type === 'expense'
                    ? 'bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700'
                    : 'bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>
                  {type === 'expense' ? 'Save Cash Expense Record' : 'Save Cash Refill Entry'}
                </span>
              </button>
            </form>
          </div>

          {/* Modal Footer */}
          <div className="bg-slate-100 p-3.5 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0 text-xs font-medium text-slate-600">
            <span>Entry immediately syncs with Daily Petty Cash Drawer</span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 font-bold bg-white hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
