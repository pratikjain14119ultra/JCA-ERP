import React from 'react';
import { formatCurrency } from '../../utils/formatters';
import { FileText, MessageSquare, Printer, Trash2 } from 'lucide-react';
import { generateBillInvoicePdf } from '../../utils/pdfGenerator';

export interface BillDetailActionsProps {
  bill: any;
  customerPrintPreference: any;
  onClose: any;
  onOpenDeleteConfirm?: () => void;
  setIsA5PrintOpen: any;
  setShowWaModal: any;
}

export const BillDetailActions: React.FC<BillDetailActionsProps> = ({
  bill,
  customerPrintPreference,
  onClose,
  onOpenDeleteConfirm,
  setIsA5PrintOpen,
  setShowWaModal,
}) => {
  return (
    <>
        <div className="sticky bottom-0 z-30 bg-[#FAF7F2] text-stone-800 p-3 sm:p-3.5 -mx-6 -mb-6 mt-6 rounded-b-2xl border-t border-[#DFD8CC] shadow-lg flex flex-wrap items-center justify-between gap-2.5 no-print">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs min-w-0">
            <div className="hidden md:flex items-center gap-1.5 pr-3 border-r border-[#DFD8CC] shrink-0">
              <span className="text-stone-500 font-medium whitespace-nowrap">Invoice:</span>
              <span className="font-mono font-black text-amber-800 whitespace-nowrap tabular-nums">#{bill.billNumber}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-stone-500 whitespace-nowrap">Items:</span>
              <strong className="text-stone-800 tabular-nums">{bill.items?.length || 0}</strong>
            </div>
            <div className="flex items-center gap-1.5 pl-2 border-l border-[#DFD8CC] shrink-0">
              <span className="text-stone-500 whitespace-nowrap">Total:</span>
              <strong className="text-emerald-700 font-black whitespace-nowrap tabular-nums">{formatCurrency(bill.totalSaleAmount)}</strong>
            </div>
            {bill.isHistorical ? (
              <div className="flex items-center gap-1.5 pl-2 border-l border-[#DFD8CC] shrink-0">
                <span
                  className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 font-bold text-[11px] whitespace-nowrap"
                  title="Excluded from live balances"
                >
                  Historical
                </span>
              </div>
            ) : bill.customerBalanceDue > 0 ? (
              <div className="flex items-center gap-1.5 pl-2 border-l border-[#DFD8CC] shrink-0">
                <span className="text-stone-500 whitespace-nowrap">Due:</span>
                <strong className="text-rose-700 font-black whitespace-nowrap tabular-nums">{formatCurrency(bill.customerBalanceDue)}</strong>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
            {onOpenDeleteConfirm && (
              <button
                type="button"
                onClick={onOpenDeleteConfirm}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-white hover:bg-rose-50 text-rose-600 border border-rose-300 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap"
                title={`Delete Invoice #${bill.billNumber}`}
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>Delete Invoice</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowWaModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 whitespace-nowrap"
              title={`Share via WhatsApp Business API for Bill #${bill.billNumber}`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>Share via WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => setIsA5PrintOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 whitespace-nowrap"
              title={`Quick Print invoice (Alt+P) for ${bill.customerName} (Format: ${customerPrintPreference})`}
            >
              <Printer className="w-4 h-4 text-indigo-200 shrink-0" />
              <span>Quick Print</span>
              <kbd className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold bg-indigo-900/90 text-indigo-100 rounded border border-indigo-400/30 ml-0.5 shadow-2xs">
                Alt+P
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => generateBillInvoicePdf(bill)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              title="Download formatted Tax Invoice PDF"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-extrabold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
    </>
  );
};
