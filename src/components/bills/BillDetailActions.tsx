import React from 'react';
import { formatCurrency } from '../../utils/formatters';
import { FileText, MessageSquare, Printer } from 'lucide-react';
import { generateBillInvoicePdf } from '../../utils/pdfGenerator';

export interface BillDetailActionsProps {
  bill: any;
  customerPrintPreference: any;
  onClose: any;
  setIsA5PrintOpen: any;
  setShowWaModal: any;
}

export const BillDetailActions: React.FC<BillDetailActionsProps> = ({ bill, customerPrintPreference, onClose, setIsA5PrintOpen, setShowWaModal }) => {
  return (
    <>
        <div className="sticky bottom-0 z-30 bg-[#FAF7F2] text-stone-800 p-3.5 -mx-6 -mb-6 mt-6 rounded-b-2xl border-t border-[#DFD8CC] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 text-xs min-w-0">
            <div className="hidden md:flex items-center gap-2 pr-3 border-r border-[#DFD8CC] shrink-0">
              <span className="text-stone-500 font-medium whitespace-nowrap">Invoice:</span>
              <span className="font-mono font-black text-amber-800 whitespace-nowrap tabular-nums">#{bill.billNumber}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-stone-500 whitespace-nowrap">Items:</span>
              <strong className="text-stone-800 tabular-nums">{bill.items?.length || 0}</strong>
            </div>
            <div className="flex items-center gap-2 pl-2 border-l border-[#DFD8CC] shrink-0">
              <span className="text-stone-500 whitespace-nowrap">Total:</span>
              <strong className="text-emerald-700 font-black whitespace-nowrap tabular-nums">{formatCurrency(bill.totalSaleAmount)}</strong>
            </div>
            {bill.isHistorical ? (
              <div className="flex items-center gap-2 pl-2 border-l border-[#DFD8CC] shrink-0">
                <span className="text-stone-500 whitespace-nowrap">Due:</span>
                <strong className="text-slate-600 font-bold whitespace-nowrap">Excluded (Historical)</strong>
              </div>
            ) : bill.customerBalanceDue > 0 ? (
              <div className="flex items-center gap-2 pl-2 border-l border-[#DFD8CC] shrink-0">
                <span className="text-stone-500 whitespace-nowrap">Due:</span>
                <strong className="text-rose-700 font-black whitespace-nowrap tabular-nums">{formatCurrency(bill.customerBalanceDue)}</strong>
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
            <button
              type="button"
              onClick={() => setShowWaModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Share via WhatsApp Business API for Bill #${bill.billNumber}`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Share via WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => setIsA5PrintOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Quick Print invoice (Alt+P) for ${bill.customerName} (Format: ${customerPrintPreference})`}
            >
              <Printer className="w-4 h-4 text-indigo-200" />
              <span>Quick Print</span>
              <kbd className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold bg-indigo-900/90 text-indigo-100 rounded border border-indigo-400/30 ml-0.5 shadow-2xs">
                Alt+P
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => generateBillInvoicePdf(bill)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl transition-colors cursor-pointer"
              title="Download formatted Tax Invoice PDF"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-extrabold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
    </>
  );
};
