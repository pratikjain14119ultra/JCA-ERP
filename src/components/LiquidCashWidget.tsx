import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Wallet,
  Building2,
  ArrowUpRight,
  ArrowDownRight,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Edit2,
  Check,
  X,
  ExternalLink,
  ReceiptIndianRupee,
  RefreshCw,
  Scale,
  CreditCard,
  Layers,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency } from '../utils/formatters';

interface Props {
  bills: Bill[];
  parties?: Party[];
  onNavigateTab?: (tab: string) => void;
  onSelectBill?: (bill: Bill) => void;
}

const BANK_BALANCE_KEY = 'jpack_bank_manual_opening_balance';

export const LiquidCashWidget: React.FC<Props> = ({
  bills,
  parties = [],
  onNavigateTab,
  onSelectBill,
}) => {
  // Configurable base bank balance (allows user to calibrate to actual current bank passbook)
  const [openingBalance, setOpeningBalance] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BANK_BALANCE_KEY);
      return saved !== null ? Number(saved) : 0;
    } catch {
      return 0;
    }
  });

  const [isEditingBalance, setIsEditingBalance] = useState(false);
  const [tempBalance, setTempBalance] = useState(String(openingBalance));

  const handleSaveBalance = () => {
    const val = parseFloat(tempBalance) || 0;
    setOpeningBalance(val);
    localStorage.setItem(BANK_BALANCE_KEY, String(val));
    setIsEditingBalance(false);
  };

  // 1. Calculate Real-time System Inflows (Customer Payments received in system)
  const totalInflowsRecorded = useMemo(() => {
    return bills.reduce((sum, b) => {
      if (b.isHistorical) return sum;
      const payments = b.customerPayments || [];
      const paymentSum = payments.reduce((pSum, p) => pSum + (p.amount || 0), 0);
      return sum + (paymentSum > 0 ? paymentSum : (b.customerPaidAmount || 0));
    }, 0);
  }, [bills]);

  // 2. Calculate Real-time System Outflows (Mfg payouts recorded in system)
  const totalOutflowsRecorded = useMemo(() => {
    return bills.reduce((sum, b) => {
      if (b.isHistorical) return sum;
      const mfgPayments = b.manufacturerPayments || [];
      const paymentSum = mfgPayments.reduce((pSum, p) => pSum + (p.amount || 0), 0);
      return sum + (paymentSum > 0 ? paymentSum : (b.manufacturerPaidAmount || 0));
    }, 0);
  }, [bills]);

  // 3. Calculated Current Working Bank Balance
  const currentBankBalance = useMemo(() => {
    return Math.max(0, openingBalance + totalInflowsRecorded - totalOutflowsRecorded);
  }, [openingBalance, totalInflowsRecorded, totalOutflowsRecorded]);

  // 4. Pending Receivables (Customer Balances)
  const pendingReceivablesBills = useMemo(() => {
    return bills.filter((b) => (b.customerBalanceDue || 0) > 0);
  }, [bills]);

  const totalReceivables = useMemo(() => {
    return pendingReceivablesBills.reduce((sum, b) => sum + (b.customerBalanceDue || 0), 0);
  }, [pendingReceivablesBills]);

  // Overdue portion
  const overdueReceivables = useMemo(() => {
    const nowStr = new Date().toISOString().split('T')[0];
    return pendingReceivablesBills
      .filter((b) => b.dueDate && b.dueDate < nowStr)
      .reduce((sum, b) => sum + (b.customerBalanceDue || 0), 0);
  }, [pendingReceivablesBills]);

  // 5. Outstanding Payables (Manufacturer Balances)
  const pendingPayablesBills = useMemo(() => {
    return bills.filter((b) => (b.manufacturerBalanceDue || 0) > 0);
  }, [bills]);

  const totalPayables = useMemo(() => {
    return pendingPayablesBills.reduce((sum, b) => sum + (b.manufacturerBalanceDue || 0), 0);
  }, [pendingPayablesBills]);

  // 6. Net Liquid Position = (Bank Balance + Pending Receivables) - Outstanding Payables
  const totalLiquidAssets = currentBankBalance + totalReceivables;
  const netLiquidRunway = totalLiquidAssets - totalPayables;

  // Breakdown ratio
  const totalVolume = totalReceivables + totalPayables;
  const receivablesPct = totalVolume > 0 ? Math.round((totalReceivables / totalVolume) * 100) : 50;

  return (
    <div
      id="liquid-cash-widget"
      className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-gradient-to-tr from-emerald-600 to-teal-700 text-white rounded-2xl shadow-xs">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-lg font-black text-slate-900 tracking-tight">
                Liquid Cash & Working Capital
              </h3>
              <span className="px-2.5 py-0.5 text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-600" />
                Live Liquidity Overview
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Consolidated snapshot of current bank balance, pending receivables, and short-term vendor payables.
            </p>
          </div>
        </div>

        {/* Link / Trigger for Bank Statement Importer */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('bank-importer')}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs hover:shadow-md active:scale-95"
              title="Upload PDF or Excel Bank Statement to auto-reconcile customer payments"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Bank Statement Importer</span>
            </button>
          )}

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('bank-reconciliation')}
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              title="View Complete Bank Reconciliation Report"
            >
              <Scale className="w-3.5 h-3.5 text-slate-600" />
              <span className="hidden sm:inline">Reconciliation</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Core Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Total Bank Balance */}
        <div className="bg-[#FAF8F5] text-stone-900 rounded-2xl p-4.5 border border-[#DFD8CC] space-y-3 relative overflow-hidden flex flex-col justify-between shadow-xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-emerald-700" />
                Current Bank Balance
              </span>
              <button
                type="button"
                onClick={() => {
                  setTempBalance(String(openingBalance));
                  setIsEditingBalance(!isEditingBalance);
                }}
                className="text-stone-600 hover:text-stone-900 p-1 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer text-[10px] font-bold flex items-center gap-1 border border-[#DFD8CC]"
                title="Calibrate Opening Balance"
              >
                <Edit2 className="w-3 h-3 text-stone-600" />
                <span>Adjust</span>
              </button>
            </div>

            {isEditingBalance ? (
              <div className="pt-2 space-y-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-stone-500">₹</span>
                  <input
                    type="number"
                    value={tempBalance}
                    onChange={(e) => setTempBalance(e.target.value)}
                    className="w-full bg-white border border-[#DFD8CC] rounded-lg px-2.5 py-1 text-sm font-bold text-stone-900 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    placeholder="Enter opening balance"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveBalance}
                    className="p-1.5 bg-emerald-700 text-white rounded-lg hover:bg-emerald-600 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingBalance(false)}
                    className="p-1.5 bg-stone-200 text-stone-700 rounded-lg hover:bg-stone-300 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[9px] text-stone-500">
                  Calibrated base balance before inflows & payouts
                </p>
              </div>
            ) : (
              <div>
                <div className="text-2xl sm:text-3xl font-black text-emerald-800 tracking-tight">
                  {formatCurrency(currentBankBalance)}
                </div>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Base (₹{openingBalance.toLocaleString('en-IN')}) + System Net Cash
                </p>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[#DFD8CC] flex items-center justify-between text-[10px] text-stone-600 font-medium">
            <span>Inflows: +{formatCurrency(totalInflowsRecorded)}</span>
            <span>Outflows: -{formatCurrency(totalOutflowsRecorded)}</span>
          </div>
        </div>

        {/* Card 2: Pending Receivables */}
        <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4.5 space-y-3 flex flex-col justify-between hover:border-emerald-300 transition-colors shadow-2xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-950 flex items-center gap-1.5">
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-700" />
                Pending Receivables
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                {pendingReceivablesBills.length} Invoices
              </span>
            </div>

            <div className="text-2xl sm:text-3xl font-black text-emerald-950 tracking-tight">
              {formatCurrency(totalReceivables)}
            </div>

            {overdueReceivables > 0 ? (
              <div className="flex items-center gap-1 text-[11px] text-rose-700 font-bold mt-1">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>{formatCurrency(overdueReceivables)} overdue past due date</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-[11px] text-emerald-700 font-bold mt-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>All receivables currently within terms</span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-emerald-200/80 flex items-center justify-between text-[11px]">
            <span className="text-emerald-800 font-medium">Customer Inflow Buffer</span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('client-ledgers')}
                className="font-bold text-emerald-900 hover:text-emerald-700 flex items-center gap-0.5 cursor-pointer text-[10px]"
              >
                <span>View Ledgers</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Card 3: Outstanding Payables */}
        <div className="bg-rose-50/50 border border-rose-200 rounded-2xl p-4.5 space-y-3 flex flex-col justify-between hover:border-rose-300 transition-colors shadow-2xs">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-rose-950 flex items-center gap-1.5">
                <ArrowDownRight className="w-3.5 h-3.5 text-rose-700" />
                Outstanding Payables
              </span>
              <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-200">
                {pendingPayablesBills.length} Factory POs
              </span>
            </div>

            <div className="text-2xl sm:text-3xl font-black text-rose-950 tracking-tight">
              {formatCurrency(totalPayables)}
            </div>

            <p className="text-[11px] text-rose-800 font-medium mt-1">
              Committed manufacturing & supplier costs
            </p>
          </div>

          <div className="pt-2 border-t border-rose-200/80 flex items-center justify-between text-[11px]">
            <span className="text-rose-800 font-medium">Vendor Outflow Dues</span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('manufacturer-ledgers')}
                className="font-bold text-rose-900 hover:text-rose-700 flex items-center gap-0.5 cursor-pointer text-[10px]"
              >
                <span>View Factory Dues</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Net Liquid Position Banner & Runway Bar */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-black uppercase text-slate-600">
              Net Liquid Working Capital Position
            </span>
            <span
              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                netLiquidRunway >= 0
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : 'bg-rose-100 text-rose-800 border border-rose-200'
              }`}
            >
              {netLiquidRunway >= 0 ? 'Surplus Liquidity' : 'Deficit Exposure'}
            </span>
          </div>
          <div className="text-xl font-black text-slate-900">
            {netLiquidRunway >= 0 ? `+ ${formatCurrency(netLiquidRunway)}` : `- ${formatCurrency(Math.abs(netLiquidRunway))}`}
          </div>
          <p className="text-[10px] text-slate-500">
            (Total Bank Balance ₹{Math.round(currentBankBalance).toLocaleString('en-IN')} + Receivables ₹{Math.round(totalReceivables).toLocaleString('en-IN')}) − Payables ₹{Math.round(totalPayables).toLocaleString('en-IN')}
          </p>
        </div>

        {/* Action Link to Statement Importer */}
        <div className="w-full md:w-auto shrink-0 flex items-center gap-2">
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('bank-importer')}
              className="w-full md:w-auto px-4 py-2 bg-white hover:bg-slate-100 text-indigo-700 border border-indigo-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
              <span>Import Bank Passbook</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
