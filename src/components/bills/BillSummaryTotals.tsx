import React from 'react';
import { AlertCircle, Calculator, FileText, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { VoiceMicButton } from '../VoiceMicButton';
import { type OrderStatus } from '../../types';
import { BillAttachmentsSection } from './BillAttachmentsSection';

export interface BillSummaryTotalsProps {
  activeCustomerCreditLimit: any;
  attachmentError: any;
  attachmentInputRef: any;
  attachments: any;
  billSeries?: any;
  creditLimitExceededBy: any;
  custAdvance: any;
  custName: any;
  formatFileSize: any;
  handleAttachmentFiles: any;
  isCreditLimitExceeded: any;
  isDraggingAttachments: any;
  isPdfAttachment: any;
  mfgAdvance: any;
  netProfit: any;
  notes: any;
  orderStatus: any;
  profitMarginPercent: any;
  projectedCustomerBalance: any;
  roundOff?: any;
  setAttachmentError: any;
  setAttachments: any;
  setCustAdvance: any;
  setIsDraggingAttachments: any;
  setIsScanModalOpen: any;
  setMfgAdvance: any;
  setNotes: any;
  setOrderStatus: any;
  setRoundOff?: any;
  setViewingAttachment: any;
  subtotalCost: any;
  subtotalSale: any;
  totalCostAmount: any;
  totalSaleAmount: any;
}

export const BillSummaryTotals: React.FC<BillSummaryTotalsProps> = ({ activeCustomerCreditLimit, attachmentError, attachmentInputRef, attachments, billSeries, creditLimitExceededBy, custAdvance, custName, formatFileSize, handleAttachmentFiles, isCreditLimitExceeded, isDraggingAttachments, isPdfAttachment, mfgAdvance, netProfit, notes, orderStatus, profitMarginPercent, projectedCustomerBalance, roundOff = 0, setAttachmentError, setAttachments, setCustAdvance, setIsDraggingAttachments, setIsScanModalOpen, setMfgAdvance, setNotes, setOrderStatus, setRoundOff, setViewingAttachment, subtotalCost, subtotalSale, totalCostAmount, totalSaleAmount }) => {
  const isSeries2 = billSeries === 'series_2';
  return (
    <>
          <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl border border-emerald-100/80">
                  <Calculator className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm text-slate-900 tracking-tight">Summary Totals</h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Calculated financial totals, live P&L margin, advances, order lifecycle, remarks, and receipt attachments
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-[11px] font-black text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                  Net Profit: {formatCurrency(netProfit)} ({profitMarginPercent}%)
                </span>
              </div>
            </div>

            {/* Live P&L and Totals Summary Card */}
            <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-4 rounded-xl shadow-md space-y-3">
              <div className="flex items-center justify-between border-b border-indigo-900 pb-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  <span className="font-bold text-sm">Calculated Bill P&L</span>
                </div>
                <span className="text-xs font-bold text-emerald-400 bg-emerald-500/20 px-3 py-1 rounded-full">
                  Margin: {profitMarginPercent}%
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">
                    {isSeries2 ? 'Grand Total (Estimate)' : 'Total Customer Sale'}
                  </span>
                  <p className="text-lg font-extrabold text-white">{formatCurrency(totalSaleAmount)}</p>
                  {!isSeries2 && (
                    <p className="text-[10px] text-slate-400">Excl GST: {formatCurrency(subtotalSale)}</p>
                  )}
                  {isSeries2 && (
                    <p className="text-[10px] text-amber-300 font-semibold">Subtotal: {formatCurrency(subtotalSale)}</p>
                  )}
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Total Mfg Cost</span>
                  <p className="text-lg font-extrabold text-slate-200">{formatCurrency(totalCostAmount)}</p>
                  {!isSeries2 && (
                    <p className="text-[10px] text-slate-400">Excl GST: {formatCurrency(subtotalCost)}</p>
                  )}
                </div>

                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Net Profit</span>
                  <p className="text-lg font-extrabold text-emerald-400">{formatCurrency(netProfit)}</p>
                </div>
              </div>
              {setRoundOff && (
                <div className="pt-2 border-t border-indigo-900/80 flex items-center justify-between gap-3 text-xs">
                  <label className="text-slate-300 font-semibold">Round Off (±₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={roundOff}
                    onChange={(e) => setRoundOff(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className="w-28 px-2.5 py-1 bg-white/10 border border-white/20 rounded-lg text-white font-mono font-bold text-right focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>

            {/* Advances & Order Status */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Customer Advance Paid (₹)</label>
                <input
                  type="number"
                  value={custAdvance}
                  onChange={(e) => setCustAdvance(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Advance Paid to Mfg (₹)</label>
                <input
                  type="number"
                  value={mfgAdvance}
                  onChange={(e) => setMfgAdvance(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Order Status</label>
                <select
                  value={orderStatus}
                  onChange={(e) => setOrderStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold cursor-pointer"
                >
                  <option value="pending">Pending Client Order</option>
                  <option value="in_production">In Production at Mfg</option>
                  <option value="delivered">Delivered to Client</option>
                  <option value="completed">Completed & Settled</option>
                </select>
              </div>
            </div>

            {/* Additional Notes & Voice Dictation */}
            <div className="space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-bold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Internal Remarks & Delivery Notes</span>
                </label>
                <VoiceMicButton
                  onTranscript={(spokenText) => setNotes((prev) => (prev ? `${prev} ${spokenText}` : spokenText))}
                  title="Dictate internal bill notes via Speech-to-Text"
                  size="sm"
                />
              </div>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add special instructions, PO references, or dictate notes via voice..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
            </div>

            {/* Scanned Receipts & Physical Document Attachments */}
              <BillAttachmentsSection
                attachmentError={attachmentError}
                attachmentInputRef={attachmentInputRef}
                attachments={attachments}
                formatFileSize={formatFileSize}
                handleAttachmentFiles={handleAttachmentFiles}
                isDraggingAttachments={isDraggingAttachments}
                isPdfAttachment={isPdfAttachment}
                setAttachmentError={setAttachmentError}
                setAttachments={setAttachments}
                setIsDraggingAttachments={setIsDraggingAttachments}
                setIsScanModalOpen={setIsScanModalOpen}
                setViewingAttachment={setViewingAttachment}
              />

            {isCreditLimitExceeded && (
              <div className="p-3.5 bg-rose-50 border border-rose-300 rounded-2xl flex items-center justify-between text-xs text-rose-950 shadow-xs">
                <div className="flex items-center gap-2.5">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  <div>
                    <span className="font-black text-rose-800 uppercase tracking-wide">⚠️ Credit Risk Warning: </span>
                    <span className="font-medium text-slate-800">
                      This bill will breach <strong>{custName}</strong>'s credit limit of <strong>{formatCurrency(activeCustomerCreditLimit)}</strong> by <strong className="text-rose-700">{formatCurrency(creditLimitExceededBy)}</strong> (Projected total balance: {formatCurrency(projectedCustomerBalance)}).
                    </span>
                  </div>
                </div>
                <span className="text-[10px] font-black uppercase bg-rose-200 text-rose-900 px-2.5 py-1 rounded-lg shrink-0 border border-rose-300">
                  Warning Active
                </span>
              </div>
            )}
          </div>
    </>
  );
};
