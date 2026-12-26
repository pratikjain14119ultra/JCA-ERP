import React from 'react';
import { AlertTriangle, CheckCircle2, IndianRupee, Users } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export interface BillsSummaryCardsProps {
  bills: any;
  filteredBills: any;
  totalFilteredAmount: any;
  totalFilteredDue: any;
  totalFilteredPaid: any;
}

export const BillsSummaryCards: React.FC<BillsSummaryCardsProps> = ({ bills, filteredBills, totalFilteredAmount, totalFilteredDue, totalFilteredPaid }) => {
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Stat 1: Filtered Invoices Count */}
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
              Filtered Invoices
            </span>
            <div className="text-lg font-black text-slate-900 mt-0.5">
              {filteredBills.length}{' '}
              <span className="text-xs font-bold text-slate-400">/ {bills.length}</span>
            </div>
          </div>
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 2: Total Value */}
        <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl border border-[#E5DFD5] shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 block">
              Total Value
            </span>
            <div className="text-base sm:text-lg font-black text-stone-900 mt-0.5 truncate">
              {formatCurrency(totalFilteredAmount)}
            </div>
          </div>
          <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl border border-amber-200 shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 3: Total Balance Due */}
        <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl border border-rose-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700 block">
              Total Balance Due
            </span>
            <div className="text-base sm:text-lg font-black text-rose-700 mt-0.5 truncate">
              {formatCurrency(totalFilteredDue)}
            </div>
          </div>
          <div className="p-2.5 bg-rose-100 text-rose-700 rounded-xl border border-rose-200 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        {/* Stat 4: Total Received */}
        <div className="bg-[#FAF8F5] text-stone-800 p-3.5 rounded-2xl border border-emerald-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
              Total Received
            </span>
            <div className="text-base sm:text-lg font-black text-emerald-800 mt-0.5 truncate">
              {formatCurrency(totalFilteredPaid)}
            </div>
          </div>
          <div className="p-2.5 bg-emerald-100 text-emerald-700 rounded-xl border border-emerald-200 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>
    </>
  );
};
