import React from 'react';
import { AlertCircle, Calculator, FileText, TrendingUp } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { GST_RATE_OPTIONS, type TaxSupplyType } from '../../utils/billingMath';
import { VoiceMicButton } from '../VoiceMicButton';
import { type OrderStatus } from '../../types';
import { BillAttachmentsSection } from './BillAttachmentsSection';

export interface BillSummaryTotalsProps {
  activeCustomerCreditLimit: any;
  attachmentError: any;
  attachmentInputRef: any;
  attachments: any;
  billSeries?: any;
  cgstAmount?: number;
  creditLimitExceededBy: any;
  custAdvance: any;
  custName: any;
  formatFileSize: any;
  gstAmountCost?: number;
  gstAmountSale?: number;
  gstEnabled?: boolean;
  gstRatePercent?: number;
  handleAttachmentFiles: any;
  igstAmount?: number;
  isCreditLimitExceeded: any;
  isDraggingAttachments: any;
  isPdfAttachment: any;
  itcEligible?: boolean;
  mfgAdvance: any;
  netProfit: any;
  notes: any;
  onChangeGstRate?: (rate: number) => void;
  onChangePurchaseGstRate?: (rate: number) => void;
  onChangePurchaseTaxSupplyType?: (supplyType: TaxSupplyType) => void;
  onChangeTaxSupplyType?: (supplyType: TaxSupplyType) => void;
  onToggleGst?: (enabled: boolean) => void;
  onTogglePurchaseGst?: (enabled: boolean) => void;
  orderStatus: any;
  profitMarginPercent: any;
  projectedCustomerBalance: any;
  purchaseCgstAmount?: number;
  purchaseGstEnabled?: boolean;
  purchaseGstRatePercent?: number;
  purchaseIgstAmount?: number;
  purchaseSeries?: any;
  purchaseSgstAmount?: number;
  purchaseTaxSupplyType?: TaxSupplyType;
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
  sgstAmount?: number;
  subtotalCost: any;
  subtotalSale: any;
  taxSupplyType?: TaxSupplyType;
  totalCostAmount: any;
  totalSaleAmount: any;
}

export const BillSummaryTotals: React.FC<BillSummaryTotalsProps> = ({
  activeCustomerCreditLimit,
  attachmentError,
  attachmentInputRef,
  attachments,
  billSeries,
  cgstAmount = 0,
  creditLimitExceededBy,
  custAdvance,
  custName,
  formatFileSize,
  gstAmountCost = 0,
  gstAmountSale = 0,
  gstEnabled,
  gstRatePercent = 18,
  handleAttachmentFiles,
  igstAmount = 0,
  isCreditLimitExceeded,
  isDraggingAttachments,
  isPdfAttachment,
  itcEligible,
  mfgAdvance,
  netProfit,
  notes,
  onChangeGstRate,
  onChangePurchaseGstRate,
  onChangePurchaseTaxSupplyType,
  onChangeTaxSupplyType,
  onToggleGst,
  onTogglePurchaseGst,
  orderStatus,
  profitMarginPercent,
  projectedCustomerBalance,
  purchaseCgstAmount = 0,
  purchaseGstEnabled,
  purchaseGstRatePercent = 18,
  purchaseIgstAmount = 0,
  purchaseSeries,
  purchaseSgstAmount = 0,
  purchaseTaxSupplyType = 'intra_state',
  roundOff = 0,
  setAttachmentError,
  setAttachments,
  setCustAdvance,
  setIsDraggingAttachments,
  setIsScanModalOpen,
  setMfgAdvance,
  setNotes,
  setOrderStatus,
  setRoundOff,
  setViewingAttachment,
  sgstAmount = 0,
  subtotalCost,
  subtotalSale,
  taxSupplyType = 'intra_state',
  totalCostAmount,
  totalSaleAmount,
}) => {
  const isGstActive = gstEnabled !== undefined ? gstEnabled && billSeries !== 'series_2' : billSeries !== 'series_2';
  const isPurchaseGstActive =
    purchaseGstEnabled !== undefined ? purchaseGstEnabled && purchaseSeries !== 'series_2' : purchaseSeries !== 'series_2';
  const halfRate = gstRatePercent / 2;
  const purchaseHalfRate = purchaseGstRatePercent / 2;
  const isProfitNegative = Number(netProfit) < 0;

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
                Apply GST toggle, slab selector, intra/inter-state split, live P&amp;L, advances, and attachments
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span
              className={`text-[11px] font-black border px-3 py-1 rounded-full tabular-nums whitespace-nowrap ${
                isProfitNegative
                  ? 'text-rose-800 bg-rose-50 border-rose-200'
                  : 'text-emerald-800 bg-emerald-50 border-emerald-200'
              }`}
            >
              Net Profit: {formatCurrency(netProfit)} ({profitMarginPercent}%)
            </span>
          </div>
        </div>

        {/* Interactive Sale GST Control Bar (Bidirectional Sync with Sales Series 1 / Series 2) */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-black text-slate-800 uppercase tracking-wide text-[11px]">
              Sale GST:
            </span>
            <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => onToggleGst?.(true)}
                className={`px-3 py-1 rounded-md text-xs font-black transition-all cursor-pointer ${
                  isGstActive
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                ON · Series 1
              </button>
              <button
                type="button"
                onClick={() => onToggleGst?.(false)}
                className={`px-3 py-1 rounded-md text-xs font-black transition-all cursor-pointer ${
                  !isGstActive
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                OFF · Series 2
              </button>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                isGstActive
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {isGstActive ? 'TAX INVOICE (JP-2627-XXX)' : 'ESTIMATE (EST-XXX)'}
            </span>
          </div>

          {isGstActive && (
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-1.5">
                <label className="font-bold text-slate-700 text-[11px] whitespace-nowrap">
                  GST %:
                </label>
                <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                  {GST_RATE_OPTIONS.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => onChangeGstRate?.(rate)}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold tabular-nums transition-all cursor-pointer ${
                        gstRatePercent === rate
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {rate}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <label className="font-bold text-slate-700 text-[11px] whitespace-nowrap">
                  Tax Type:
                </label>
                <select
                  value={taxSupplyType}
                  onChange={(e) => onChangeTaxSupplyType?.(e.target.value as TaxSupplyType)}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="intra_state">CGST + SGST (Gujarat / Intra-State)</option>
                  <option value="inter_state">IGST (Inter-State)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Independent Manufacturer / Purchase GST Control Bar */}
        {onTogglePurchaseGst && (
          <div className="bg-purple-50/50 border border-purple-200/80 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="font-black text-purple-950 uppercase tracking-wide text-[11px]">
                Purchase / Mfg GST:
              </span>
              <div className="inline-flex rounded-lg border border-purple-300 bg-white p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => onTogglePurchaseGst(true)}
                  className={`px-3 py-1 rounded-md text-xs font-black transition-all cursor-pointer ${
                    isPurchaseGstActive
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  ON · Series 1
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePurchaseGst(false)}
                  className={`px-3 py-1 rounded-md text-xs font-black transition-all cursor-pointer ${
                    !isPurchaseGstActive
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  OFF · Series 2
                </button>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                  isPurchaseGstActive && (itcEligible ?? true)
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {isPurchaseGstActive ? 'ITC Eligible (PUR-2627-XXX)' : 'No ITC / Non-GST (PUR-NGST-XXX)'}
              </span>
            </div>

            {isPurchaseGstActive && (
              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <label className="font-bold text-purple-900 text-[11px] whitespace-nowrap">
                    Input GST %:
                  </label>
                  <div className="inline-flex rounded-lg border border-purple-300 bg-white p-0.5">
                    {GST_RATE_OPTIONS.map((rate) => (
                      <button
                        key={`mfg-gst-${rate}`}
                        type="button"
                        onClick={() => onChangePurchaseGstRate?.(rate)}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold tabular-nums transition-all cursor-pointer ${
                          purchaseGstRatePercent === rate
                            ? 'bg-purple-700 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-purple-50'
                        }`}
                      >
                        {rate}%
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="font-bold text-purple-900 text-[11px] whitespace-nowrap">
                    Tax Type:
                  </label>
                  <select
                    value={purchaseTaxSupplyType}
                    onChange={(e) => onChangePurchaseTaxSupplyType?.(e.target.value as TaxSupplyType)}
                    className="px-2.5 py-1.5 bg-white border border-purple-300 rounded-lg text-[11px] font-bold text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="intra_state">CGST + SGST (Gujarat / Intra-State)</option>
                    <option value="inter_state">IGST (Inter-State)</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Live P&L and Totals Summary Card */}
        <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white p-4 rounded-xl shadow-md space-y-3">
          <div className="flex items-center justify-between border-b border-indigo-900 pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              <span className="font-bold text-sm">Calculated Bill P&amp;L</span>
            </div>
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full tabular-nums ${
                isProfitNegative
                  ? 'text-rose-300 bg-rose-500/20'
                  : 'text-emerald-400 bg-emerald-500/20'
              }`}
            >
              Margin: {profitMarginPercent}%
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">
                {isGstActive ? 'Grand Total (Incl. GST)' : 'Grand Total (Estimate)'}
              </span>
              <p className="text-lg font-extrabold text-white tabular-nums">{formatCurrency(totalSaleAmount)}</p>
              <p className="text-[10px] text-amber-300 font-semibold tabular-nums">
                Taxable Subtotal: {formatCurrency(subtotalSale)}
              </p>
            </div>

            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">Total Mfg Cost</span>
              <p className="text-lg font-extrabold text-slate-200 tabular-nums">{formatCurrency(totalCostAmount)}</p>
              <p className="text-[10px] text-slate-400 tabular-nums">
                Pre-GST Cost: {formatCurrency(subtotalCost)}
              </p>
            </div>

            <div>
              <span className="text-slate-400 text-[10px] uppercase font-bold">Net Billed Profit (Pre-GST)</span>
              <p
                className={`text-lg font-extrabold tabular-nums ${
                  isProfitNegative ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {formatCurrency(netProfit)}
              </p>
              <p className="text-[10px] text-slate-400">
                Sale − Mfg Cost (incl. Stereo Die)
              </p>
            </div>
          </div>

          {/* Itemized Tax Breakdown (Sale & Purchase strictly independent) */}
          <div className="pt-2 border-t border-indigo-900/80 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs tabular-nums">
            <div className="space-y-1.5">
              <div className="text-[10px] font-black uppercase tracking-wider text-indigo-300">
                Customer Sale ({isGstActive ? 'TAX INVOICE' : 'ESTIMATE'})
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Taxable Subtotal</span>
                <span className="font-bold text-white">{formatCurrency(subtotalSale)}</span>
              </div>

              {isGstActive && gstAmountSale > 0 && (
                taxSupplyType === 'inter_state' ? (
                  <div className="flex justify-between text-indigo-200">
                    <span>Output IGST ({gstRatePercent}%)</span>
                    <span className="font-bold">{formatCurrency(igstAmount || gstAmountSale)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-indigo-200">
                      <span>Output CGST ({halfRate}%)</span>
                      <span className="font-bold">{formatCurrency(cgstAmount)}</span>
                    </div>
                    <div className="flex justify-between text-indigo-200">
                      <span>Output SGST ({halfRate}%)</span>
                      <span className="font-bold">{formatCurrency(sgstAmount)}</span>
                    </div>
                  </>
                )
              )}

              {setRoundOff && (
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <label className="text-slate-300 font-semibold">Round Off (±₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={roundOff}
                    onChange={(e) => setRoundOff(parseFloat(e.target.value) || 0)}
                    placeholder="0.00"
                    className="w-24 px-2 py-0.5 bg-white/10 border border-white/20 rounded-md text-white font-mono font-bold text-right focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}

              <div className="flex justify-between text-sm font-black text-white pt-1.5 border-t border-indigo-800/80">
                <span>{isGstActive ? 'Grand Total (TAX INVOICE)' : 'Grand Total (ESTIMATE)'}</span>
                <span>{formatCurrency(totalSaleAmount)}</span>
              </div>
            </div>

            <div className="space-y-1.5 md:border-l md:border-indigo-900/80 md:pl-4">
              <div className="text-[10px] font-black uppercase tracking-wider text-purple-300">
                Manufacturer Purchase ({isPurchaseGstActive ? 'ITC Eligible' : 'No ITC / Non-GST'})
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Pre-GST Mfg Cost</span>
                <span className="font-bold text-white">{formatCurrency(subtotalCost)}</span>
              </div>

              {isPurchaseGstActive && gstAmountCost > 0 && (
                purchaseTaxSupplyType === 'inter_state' ? (
                  <div className="flex justify-between text-emerald-200">
                    <span>Input IGST ({purchaseGstRatePercent}% ITC)</span>
                    <span className="font-bold">{formatCurrency(purchaseIgstAmount || gstAmountCost)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-emerald-200">
                      <span>Input CGST ({purchaseHalfRate}% ITC)</span>
                      <span className="font-bold">{formatCurrency(purchaseCgstAmount)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-200">
                      <span>Input SGST ({purchaseHalfRate}% ITC)</span>
                      <span className="font-bold">{formatCurrency(purchaseSgstAmount)}</span>
                    </div>
                  </>
                )
              )}

              <div className="flex justify-between text-sm font-black text-white pt-1.5 border-t border-indigo-800/80">
                <span>{isPurchaseGstActive ? 'Total Purchase (Incl. ITC GST)' : 'Total Purchase (Non-GST)'}</span>
                <span>{formatCurrency(totalCostAmount)}</span>
              </div>
              <div className="text-[10px] text-amber-300 font-semibold">
                Net Profit excludes both Output GST &amp; Input ITC (Pre-GST only).
              </div>
            </div>
          </div>
        </div>

        {/* Advances & Order Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Customer Advance Paid (₹)</label>
            <input
              type="number"
              value={custAdvance}
              onChange={(e) => setCustAdvance(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold tabular-nums"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Advance Paid to Mfg (₹)</label>
            <input
              type="number"
              value={mfgAdvance}
              onChange={(e) => setMfgAdvance(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-bold tabular-nums"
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
              <option value="completed">Completed &amp; Settled</option>
            </select>
          </div>
        </div>

        {/* Additional Notes & Voice Dictation */}
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <label className="font-bold text-slate-700 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-indigo-600" />
              <span>Internal Remarks &amp; Delivery Notes</span>
            </label>
            <VoiceMicButton
              onTranscript={(spokenText) => setNotes((prev: string) => (prev ? `${prev} ${spokenText}` : spokenText))}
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
                <span className="font-black text-rose-800 uppercase tracking-wide">Credit Risk Warning: </span>
                <span className="font-medium text-slate-800">
                  This bill will breach <strong>{custName}</strong>&apos;s credit limit of <strong>{formatCurrency(activeCustomerCreditLimit)}</strong> by <strong className="text-rose-700">{formatCurrency(creditLimitExceededBy)}</strong> (Projected total balance: {formatCurrency(projectedCustomerBalance)}).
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
