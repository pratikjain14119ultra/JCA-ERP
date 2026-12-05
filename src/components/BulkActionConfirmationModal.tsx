import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Trash2,
  CheckCircle2,
  X,
  ShieldAlert,
  FileText,
  Users,
  IndianRupee,
  Lock,
  Database,
  Info,
} from 'lucide-react';

export interface BulkActionItem {
  id: string;
  label: string; // e.g. Bill Number
  date?: string;
  partyName?: string;
  amount: number;
  balanceDue?: number;
  status?: string;
  details?: string;
}

export interface BulkActionConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  actionType: 'delete_bills' | 'mark_bills_paid' | 'custom';
  title: string;
  subtitle?: string;
  items: BulkActionItem[];
  typeConfirmationPhrase?: string; // e.g., "DELETE" or "CONFIRM"
  onConfirm: () => void;
}

export const BulkActionConfirmationModal: React.FC<BulkActionConfirmationModalProps> = ({
  isOpen,
  onClose,
  actionType,
  title,
  subtitle,
  items,
  typeConfirmationPhrase = actionType === 'delete_bills' ? 'DELETE' : 'CONFIRM',
  onConfirm,
}) => {
  const [typedConfirmation, setTypedConfirmation] = useState('');
  const [showItemDetails, setShowItemDetails] = useState(true);

  if (!isOpen) return null;

  // Calculate Aggregates
  const totalCount = items.length;
  const totalValue = items.reduce((sum, item) => sum + (item.amount || 0), 0);
  const totalBalanceDue = items.reduce((sum, item) => sum + (item.balanceDue || 0), 0);
  const uniquePartiesCount = new Set(
    items.map((i) => i.partyName?.trim().toLowerCase()).filter(Boolean)
  ).size;

  const isDelete = actionType === 'delete_bills';
  const isPaid = actionType === 'mark_bills_paid';

  const isConfirmationValid =
    !typeConfirmationPhrase ||
    typedConfirmation.trim().toUpperCase() === typeConfirmationPhrase.toUpperCase();

  const handleExecute = () => {
    if (!isConfirmationValid) return;
    onConfirm();
    setTypedConfirmation('');
    onClose();
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden my-8"
      >
        {/* Header */}
        <div
          className={`p-5 text-white flex items-center justify-between ${
            isDelete
              ? 'bg-gradient-to-r from-rose-900 via-rose-800 to-slate-900'
              : 'bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`p-2.5 rounded-xl border ${
                isDelete
                  ? 'bg-rose-500/20 border-rose-400/30 text-rose-300'
                  : 'bg-indigo-500/20 border-indigo-400/30 text-indigo-300'
              }`}
            >
              {isDelete ? (
                <Trash2 className="w-6 h-6 text-rose-300" />
              ) : isPaid ? (
                <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-6 h-6 text-amber-300" />
              )}
            </div>
            <div>
              <h2 className="text-lg font-black tracking-tight text-white">{title}</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                {subtitle ||
                  (isDelete
                    ? 'Review the records and ledger impact before permanent removal.'
                    : 'Review updated financial values and customer ledger balances.')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Key Metric Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-0.5">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 flex items-center gap-1">
                <FileText className="w-3 h-3 text-slate-400" />
                <span>Affected Records</span>
              </span>
              <div className="text-base font-black text-slate-900">{totalCount} Bills</div>
              <span className="text-[10px] text-slate-500">Selected for action</span>
            </div>

            <div className="p-3 bg-indigo-50/60 border border-indigo-200/80 rounded-xl space-y-0.5">
              <span className="text-[10px] font-extrabold uppercase text-indigo-700 flex items-center gap-1">
                <IndianRupee className="w-3 h-3 text-indigo-600" />
                <span>Total Value</span>
              </span>
              <div className="text-base font-black text-indigo-900">{formatCurrency(totalValue)}</div>
              <span className="text-[10px] text-indigo-600 font-medium">Cumulative sale total</span>
            </div>

            <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl space-y-0.5">
              <span className="text-[10px] font-extrabold uppercase text-amber-700 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-amber-600" />
                <span>Balance Impact</span>
              </span>
              <div className="text-base font-black text-amber-900">{formatCurrency(totalBalanceDue)}</div>
              <span className="text-[10px] text-amber-600 font-medium">Outstanding due</span>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-0.5">
              <span className="text-[10px] font-extrabold uppercase text-slate-500 flex items-center gap-1">
                <Users className="w-3 h-3 text-slate-400" />
                <span>Parties Involved</span>
              </span>
              <div className="text-base font-black text-slate-900">{uniquePartiesCount} Customers</div>
              <span className="text-[10px] text-slate-500">Distinct party ledgers</span>
            </div>
          </div>

          {/* Ledger Consistency & Audit Impact Warning */}
          <div
            className={`p-4 rounded-xl border text-xs space-y-2.5 ${
              isDelete
                ? 'bg-rose-50 border-rose-200 text-rose-950'
                : 'bg-amber-50 border-amber-200 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2 font-black text-sm">
              <ShieldAlert className={`w-4.5 h-4.5 ${isDelete ? 'text-rose-600' : 'text-amber-600'}`} />
              <span>
                {isDelete
                  ? 'Critical Warning: Potential Impact on Ledger Consistency'
                  : 'Ledger Update Notice'}
              </span>
            </div>

            <ul className="space-y-1.5 pl-5 list-disc text-slate-800 leading-relaxed font-medium">
              {isDelete ? (
                <>
                  <li>
                    <strong>Customer Ledger Accounts:</strong> Deleting these {totalCount} bills will subtract{' '}
                    <strong className="text-rose-700">{formatCurrency(totalValue)}</strong> from overall sales metrics and alter remaining balance dues by{' '}
                    <strong className="text-rose-700">{formatCurrency(totalBalanceDue)}</strong>.
                  </li>
                  <li>
                    <strong>Tax & GST Filings:</strong> Invoice sequence numbers and monthly GSTR-1 tax liabilities calculated for these bills will be permanently removed.
                  </li>
                  <li>
                    <strong>Payment History:</strong> Any linked customer payment entries attached to these bills will be unlinked or removed.
                  </li>
                </>
              ) : (
                <>
                  <li>
                    <strong>Customer Balances set to ₹0:</strong> Customer balance due of{' '}
                    <strong className="text-emerald-700">{formatCurrency(totalBalanceDue)}</strong> across {totalCount} bills will be marked as fully cleared.
                  </li>
                  <li>
                    <strong>Auto Payment Entries:</strong> Automatic bulk payment receipts will be logged for each bill into party ledgers.
                  </li>
                </>
              )}
            </ul>

            <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2 text-[11px] text-slate-600 font-semibold">
              <Database className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>
                <strong>Safety Snapshot Guard:</strong> An automated JSON state snapshot will be auto-saved right before execution, enabling emergency data recovery from Settings.
              </span>
            </div>
          </div>

          {/* Record Breakdown Table Toggle */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-slate-800 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                <span>Selected Records Breakdown ({totalCount})</span>
              </span>
              <button
                type="button"
                onClick={() => setShowItemDetails(!showItemDetails)}
                className="text-indigo-600 hover:text-indigo-800 font-bold text-[11px] cursor-pointer"
              >
                {showItemDetails ? 'Collapse Table ▲' : 'Expand Table ▼'}
              </button>
            </div>

            {showItemDetails && (
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto text-xs">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-100 sticky top-0 text-[10px] font-extrabold text-slate-600 uppercase tracking-wider border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3">Bill / Record</th>
                      <th className="py-2 px-3">Date</th>
                      <th className="py-2 px-3">Customer / Party</th>
                      <th className="py-2 px-3 text-right">Amount</th>
                      <th className="py-2 px-3 text-right">Balance Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800 font-medium text-[11px]">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2 px-3 font-bold font-mono text-slate-900">{item.label}</td>
                        <td className="py-2 px-3 text-slate-500">{item.date || 'N/A'}</td>
                        <td className="py-2 px-3 truncate max-w-[140px]">{item.partyName || 'Cash Sale'}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold">{formatCurrency(item.amount)}</td>
                        <td className="py-2 px-3 text-right font-mono text-amber-700 font-bold">
                          {formatCurrency(item.balanceDue || 0)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-xs text-slate-900">
                    <tr>
                      <td colSpan={3} className="py-2 px-3 text-right font-extrabold">Total Impact:</td>
                      <td className="py-2 px-3 text-right font-mono text-indigo-700 font-black">{formatCurrency(totalValue)}</td>
                      <td className="py-2 px-3 text-right font-mono text-amber-800 font-black">{formatCurrency(totalBalanceDue)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>

          {/* Typing Safeguard Input */}
          {typeConfirmationPhrase && (
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <label className="block text-xs font-bold text-slate-800">
                To confirm this bulk action, type{' '}
                <span className="font-mono bg-slate-200 text-slate-900 px-1.5 py-0.5 rounded font-black">
                  {typeConfirmationPhrase}
                </span>{' '}
                below:
              </label>
              <input
                type="text"
                value={typedConfirmation}
                onChange={(e) => setTypedConfirmation(e.target.value)}
                placeholder={`Type "${typeConfirmationPhrase}" to enable button`}
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs rounded-xl border border-slate-300 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!isConfirmationValid}
            onClick={handleExecute}
            className={`px-5 py-2.5 rounded-xl font-extrabold text-xs text-white transition-all shadow-md flex items-center gap-2 cursor-pointer ${
              !isConfirmationValid
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                : isDelete
                ? 'bg-rose-600 hover:bg-rose-500 shadow-rose-600/20 active:scale-98'
                : 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-600/20 active:scale-98'
            }`}
          >
            {isDelete ? <Trash2 className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            <span>
              {isDelete
                ? `Confirm & Delete ${totalCount} Bills`
                : isPaid
                ? `Confirm & Mark ${totalCount} as Paid`
                : `Confirm Bulk Action (${totalCount})`}
            </span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
