import React from 'react';
import { Building2, CheckCircle, CheckCircle2, Download, History, MessageSquare, Plus, QrCode } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { computeProfitAndMargin, getEffectiveGstBreakdown, getEffectivePurchaseGstBreakdown } from '../../utils/billingMath';
import { generatePaymentReceiptPdf } from '../../utils/pdfGenerator';
import { type PaymentMode } from '../../types';

export interface BillDetailPaymentsProps {
  autoSettleMfg: any;
  bill: any;
  combinedPaymentsList: any;
  custAmount: any;
  custMode: any;
  custRef: any;
  handleCustSubmit: any;
  handleMfgSubmit: any;
  isDirectQr: any;
  mfgAmount: any;
  mfgMode: any;
  mfgRef: any;
  parties: any;
  paymentHistoryFilter: any;
  setAutoSettleMfg: any;
  setCustAmount: any;
  setCustMode: any;
  setCustRef: any;
  setMfgAmount: any;
  setMfgMode: any;
  setMfgRef: any;
  setPaymentHistoryFilter: any;
  setPaymentWaPhone: any;
  setShowCustPaymentForm: any;
  setShowMfgPaymentForm: any;
  setShowPaymentLinkModal: any;
  setShowWaModal: any;
  showCustPaymentForm: any;
  showMfgPaymentForm: any;
}

export const BillDetailPayments: React.FC<BillDetailPaymentsProps> = ({ autoSettleMfg, bill, combinedPaymentsList, custAmount, custMode, custRef, handleCustSubmit, handleMfgSubmit, isDirectQr, mfgAmount, mfgMode, mfgRef, parties, paymentHistoryFilter, setAutoSettleMfg, setCustAmount, setCustMode, setCustRef, setMfgAmount, setMfgMode, setMfgRef, setPaymentHistoryFilter, setPaymentWaPhone, setShowCustPaymentForm, setShowMfgPaymentForm, setShowPaymentLinkModal, setShowWaModal, showCustPaymentForm, showMfgPaymentForm }) => {
  const effectiveGst = getEffectiveGstBreakdown(bill);
  const effectivePurchaseGst = getEffectivePurchaseGstBreakdown(bill);
  const effectiveProfit = computeProfitAndMargin(bill);
  return (
    <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Column 1: Customer Sales & Payments */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
              <div className="pb-2 border-b border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400">Customer Account</span>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5 flex-wrap">
                      <span>{bill.customerName}</span>
                      {bill.customerCity && (
                        <span className="text-[10px] font-extrabold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-md">
                          📍 {bill.customerCity}
                        </span>
                      )}
                    </h3>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700">
                    {bill.customerTaxType === 'gst' ? 'GST Invoice' : 'Non-GST'}
                  </span>
                </div>

                {/* Additional Official GST & Contact Details */}
                <div className="mt-2 text-xs space-y-0.5 text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                  {bill.customerAddress && (
                    <div>🏢 <strong>Address:</strong> {bill.customerAddress}</div>
                  )}
                  {bill.customerGstin && (
                    <div className="font-bold text-slate-800">
                      🆔 <strong>GSTIN:</strong> <span className="text-indigo-900 uppercase">{bill.customerGstin}</span>
                    </div>
                  )}
                  {bill.customerEmail && (
                    <div>✉️ <strong>Email:</strong> {bill.customerEmail}</div>
                  )}
                  {bill.customerWhatsapp && (
                    <div className="text-emerald-700 font-medium flex items-center justify-between gap-2 pt-0.5">
                      <span>📱 <strong>WhatsApp:</strong> {bill.customerWhatsapp}</span>
                      <button
                        type="button"
                        onClick={() => setShowWaModal(true)}
                        className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 rounded shadow-2xs transition-colors cursor-pointer"
                        title="Generate pre-filled WhatsApp Business API reminder link"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>API Link</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal Sale:</span>
                  <span className="font-semibold tabular-nums">{formatCurrency(effectiveGst.subtotalSale)}</span>
                </div>
                {effectiveGst.gstEnabled && effectiveGst.gstAmountSale > 0 && (
                  effectiveGst.taxSupplyType === 'inter_state' ? (
                    <div className="flex justify-between">
                      <span>IGST ({effectiveGst.gstRate}%):</span>
                      <span className="font-semibold tabular-nums">{formatCurrency(effectiveGst.igstAmount)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span>CGST ({effectiveGst.halfRate}%):</span>
                        <span className="font-semibold tabular-nums">{formatCurrency(effectiveGst.cgstAmount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>SGST ({effectiveGst.halfRate}%):</span>
                        <span className="font-semibold tabular-nums">{formatCurrency(effectiveGst.sgstAmount)}</span>
                      </div>
                    </>
                  )
                )}
                {effectiveGst.roundOff !== 0 && (
                  <div className="flex justify-between">
                    <span>Round Off:</span>
                    <span className="font-semibold tabular-nums">
                      {effectiveGst.roundOff > 0 ? '+' : ''}{formatCurrency(effectiveGst.roundOff)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-100">
                  <span>Total Sale Billed:</span>
                  <span>{formatCurrency(bill.totalSaleAmount)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-emerald-700">
                  <span>Total Received:</span>
                  <span>{formatCurrency(bill.customerPaidAmount)}</span>
                </div>
                <div className={`flex justify-between text-sm font-extrabold p-2 rounded-lg tabular-nums ${bill.isHistorical ? 'text-slate-700 bg-slate-100' : 'text-rose-700 bg-rose-50'}`}>
                  <span>Balance Due:</span>
                  <span className="whitespace-nowrap">{bill.isHistorical ? 'Excluded (Historical)' : formatCurrency(bill.customerBalanceDue)}</span>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentWaPhone(bill.customerWhatsapp || bill.customerPhone || '');
                      setShowPaymentLinkModal(true);
                    }}
                    className="w-full py-2 px-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-extrabold text-xs rounded-xl shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                  >
                    <QrCode className="w-3.5 h-3.5 text-indigo-200" />
                    <span>Generate UPI Payment Link</span>
                  </button>
                </div>
              </div>

              {/* Customer Payments List */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-slate-500">Customer Payments Received</h4>
                  {bill.customerBalanceDue > 0 && !showCustPaymentForm && (
                    <button
                      onClick={() => {
                        setCustAmount(bill.customerBalanceDue.toString());
                        setShowCustPaymentForm(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      <Plus className="w-3.5 h-3.5" /> + Add Payment
                    </button>
                  )}
                </div>

                {showCustPaymentForm && (
                  <form onSubmit={handleCustSubmit} className="bg-slate-50 p-3 rounded-xl border border-slate-200 mb-3 space-y-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500">Amount Received (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={custAmount}
                        onChange={(e) => setCustAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">Mode</label>
                        <select
                          value={custMode}
                          onChange={(e) => setCustMode(e.target.value as PaymentMode)}
                          className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="bank_transfer">Bank / NEFT / RTGS</option>
                          <option value="qr_code">QR Code / UPI</option>
                          <option value="cash">Cash</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">Ref / Cheque #</label>
                        <input
                          type="text"
                          value={custRef}
                          onChange={(e) => setCustRef(e.target.value)}
                          placeholder="Ref / UPI ID"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    {/* Contra Auto Settlement Option */}
                    {bill.manufacturerBalanceDue > 0 && (
                      <div className="p-2 bg-indigo-50/70 rounded-lg border border-indigo-200/80 flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="autoSettleMfg"
                          checked={autoSettleMfg}
                          onChange={(e) => setAutoSettleMfg(e.target.checked)}
                          className="w-4 h-4 text-indigo-600 rounded border-indigo-300 focus:ring-indigo-500 cursor-pointer"
                        />
                        <label htmlFor="autoSettleMfg" className="text-[11px] font-bold text-indigo-950 cursor-pointer">
                          ⚡ Auto-Transfer & Settle Manufacturer PO ({formatCurrency(bill.manufacturerBalanceDue)} due)
                        </label>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowCustPaymentForm(false)}
                        className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-indigo-600 text-white font-bold rounded-lg text-xs"
                      >
                        Save Receipt
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {bill.customerPayments.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No payments received yet.</p>
                  ) : (
                    bill.customerPayments.map((p) => (
                      <div key={p.id} className="p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-bold text-slate-800">{formatCurrency(p.amount)}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatDate(p.date)} • {p.mode.replace('_', ' ')} {p.referenceNo ? `(${p.referenceNo})` : ''}
                          </div>
                        </div>
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Column 2: Manufacturer Costing & Payments */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-400">Manufacturer Account</span>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
                    <span>{bill.manufacturerName}</span>
                    {bill.manufacturerShortName && (
                      <span className="text-xs font-extrabold bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded-md">
                        [{bill.manufacturerShortName}]
                      </span>
                    )}
                  </h3>
                </div>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                    isDirectQr ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isDirectQr ? <><QrCode className="w-3 h-3" /> Direct QR / Cash</> : <><Building2 className="w-3 h-3" /> GST Bank Account</>}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal Cost (Pre-GST):</span>
                  <span className="font-semibold tabular-nums">{formatCurrency(effectivePurchaseGst.subtotalCost)}</span>
                </div>
                {effectivePurchaseGst.gstEnabled && effectivePurchaseGst.gstAmountCost > 0 ? (
                  effectivePurchaseGst.taxSupplyType === 'inter_state' ? (
                    <div className="flex justify-between text-emerald-800">
                      <span>Input IGST ({effectivePurchaseGst.gstRate}% · ITC):</span>
                      <span className="font-semibold tabular-nums">{formatCurrency(effectivePurchaseGst.igstAmount)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-emerald-800">
                        <span>Input CGST ({effectivePurchaseGst.halfRate}% · ITC):</span>
                        <span className="font-semibold tabular-nums">{formatCurrency(effectivePurchaseGst.cgstAmount)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-800">
                        <span>Input SGST ({effectivePurchaseGst.halfRate}% · ITC):</span>
                        <span className="font-semibold tabular-nums">{formatCurrency(effectivePurchaseGst.sgstAmount)}</span>
                      </div>
                    </>
                  )
                ) : (
                  <div className="flex justify-between text-amber-800 text-[11px]">
                    <span>Tax Status:</span>
                    <span className="font-bold">No ITC / Non-GST Purchase</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-100">
                  <span>Total Cost Billed:</span>
                  <span className="tabular-nums">{formatCurrency(bill.totalCostAmount)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-emerald-700">
                  <span>Total Paid to Mfg:</span>
                  <span>{formatCurrency(bill.manufacturerPaidAmount)}</span>
                </div>
                <div className={`flex justify-between text-sm font-extrabold p-2 rounded-lg tabular-nums ${bill.isHistorical ? 'text-slate-700 bg-slate-100' : 'text-purple-900 bg-purple-50'}`}>
                  <span>Balance Payable:</span>
                  <span className="whitespace-nowrap">{bill.isHistorical ? 'Excluded (Historical)' : formatCurrency(bill.manufacturerBalanceDue)}</span>
                </div>
              </div>

              {/* Manufacturer Payments List */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-slate-500">Payments Made to Manufacturer</h4>
                  {bill.manufacturerBalanceDue > 0 && !showMfgPaymentForm && (
                    <button
                      onClick={() => {
                        setMfgAmount(bill.manufacturerBalanceDue.toString());
                        setMfgMode(isDirectQr ? 'qr_code' : 'bank_transfer');
                        setShowMfgPaymentForm(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-900"
                    >
                      <Plus className="w-3.5 h-3.5" /> + Record Payment
                    </button>
                  )}
                </div>

                {showMfgPaymentForm && (
                  <form onSubmit={handleMfgSubmit} className="bg-purple-50/60 p-3 rounded-xl border border-purple-200 mb-3 space-y-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500">Amount Paid (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={mfgAmount}
                        onChange={(e) => setMfgAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">Payment Channel</label>
                        <select
                          value={mfgMode}
                          onChange={(e) => setMfgMode(e.target.value as PaymentMode)}
                          className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                        >
                          <option value="qr_code">Direct QR Code / UPI</option>
                          <option value="bank_transfer">GST Bank Account</option>
                          <option value="cash">Cash</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">UPI / Bank Ref #</label>
                        <input
                          type="text"
                          value={mfgRef}
                          onChange={(e) => setMfgRef(e.target.value)}
                          placeholder="GPay / PhonePe Ref"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowMfgPaymentForm(false)}
                        className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-purple-700 text-white font-bold rounded-lg text-xs"
                      >
                        Save Payment
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {bill.manufacturerPayments.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No payments recorded to mfg yet.</p>
                  ) : (
                    bill.manufacturerPayments.map((p) => (
                      <div key={p.id} className="p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-bold text-slate-800">{formatCurrency(p.amount)}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatDate(p.date)} • {p.mode.replace('_', ' ')} {p.referenceNo ? `(${p.referenceNo})` : ''}
                          </div>
                        </div>
                        <CheckCircle className="w-4 h-4 text-purple-600" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Payment History & Transparent Reconciliation Section */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500 text-white rounded-xl shadow-2xs">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>Payment History & Reconciliation Ledger</span>
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                      {(bill.customerPayments?.length || 0) + (bill.manufacturerPayments?.length || 0)} Total Transaction{(bill.customerPayments?.length || 0) + (bill.manufacturerPayments?.length || 0) === 1 ? '' : 's'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Detailed audit trail of incoming customer receipts and outgoing manufacturer settlements with transaction references
                  </p>
                </div>
              </div>

              {/* Filter Buttons */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPaymentHistoryFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    paymentHistoryFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Transactions
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentHistoryFilter('customer')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    paymentHistoryFilter === 'customer'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Customer Receipts ({bill.customerPayments?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentHistoryFilter('manufacturer')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    paymentHistoryFilter === 'manufacturer'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mfg Settlements ({bill.manufacturerPayments?.length || 0})
                </button>
              </div>
            </div>

            {/* Reconciliation Summary Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <div className="flex items-center justify-between p-2.5 bg-emerald-50/70 border border-emerald-100 rounded-lg">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-800">Total Customer Receipts</div>
                  <div className="text-sm font-black text-emerald-900 mt-0.5">{formatCurrency(bill.customerPaidAmount || 0)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-emerald-700 font-semibold">Balance Due</div>
                  <div className="text-xs font-bold text-emerald-900 tabular-nums whitespace-nowrap">
                    {bill.isHistorical ? 'Excluded (Historical)' : formatCurrency(bill.customerBalanceDue || 0)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-purple-50/70 border border-purple-100 rounded-lg">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-purple-800">Total Mfg Settlements</div>
                  <div className="text-sm font-black text-purple-900 mt-0.5 tabular-nums">{formatCurrency(bill.manufacturerPaidAmount || 0)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-purple-700 font-semibold">Payable Left</div>
                  <div className="text-xs font-bold text-purple-900 tabular-nums whitespace-nowrap">
                    {bill.isHistorical ? 'Excluded (Historical)' : formatCurrency(bill.manufacturerBalanceDue || 0)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-indigo-50/70 border border-indigo-100 rounded-lg">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-indigo-800">Net Retained Cash Flow</div>
                  <div className="text-sm font-black text-indigo-900 mt-0.5">
                    {formatCurrency((bill.customerPaidAmount || 0) - (bill.manufacturerPaidAmount || 0))}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-indigo-700 font-semibold">Net Billed Profit</div>
                  <div className={`text-xs font-bold tabular-nums whitespace-nowrap ${effectiveProfit.netProfit < 0 ? 'text-rose-700' : 'text-emerald-800'}`}>
                    {formatCurrency(effectiveProfit.netProfit)}
                  </div>
                </div>
              </div>
            </div>

            {/* Detailed Transaction List Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100/80 uppercase text-[10px] font-extrabold text-slate-500 tracking-wider">
                  <tr>
                    <th className="px-3.5 py-2.5">Date</th>
                    <th className="px-3.5 py-2.5">Party / Transaction Type</th>
                    <th className="px-3.5 py-2.5">Payment Mode</th>
                    <th className="px-3.5 py-2.5">Reference / UTR #</th>
                    <th className="px-3.5 py-2.5 text-right">Amount</th>
                    <th className="px-3.5 py-2.5 text-center">Status</th>
                    <th className="px-3.5 py-2.5 text-center">Receipt Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {combinedPaymentsList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-400 italic">
                        No payments recorded for this bill yet.
                      </td>
                    </tr>
                  ) : (
                    combinedPaymentsList.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                          {formatDate(p.date)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                p.type === 'customer'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}
                            >
                              {p.type === 'customer' ? 'Customer Receipt' : 'Mfg Payment'}
                            </span>
                            <span className="font-bold text-slate-900">{p.partyName}</span>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 capitalize text-slate-600 font-medium whitespace-nowrap">
                          {p.mode.replace('_', ' ')}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 font-mono text-[11px]">
                          {p.referenceNo ? (
                            <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200 font-bold text-slate-800">
                              {p.referenceNo}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">N/A</span>
                          )}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-extrabold whitespace-nowrap ${
                            p.type === 'customer' ? 'text-emerald-700' : 'text-purple-700'
                          }`}
                        >
                          {p.type === 'customer' ? '+' : '-'}{formatCurrency(p.amount)}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-extrabold">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Cleared
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                          {p.type === 'customer' ? (
                            <button
                              type="button"
                              onClick={() => {
                                const customerParty = parties?.find(
                                  (party) => party.id === bill.customerId || party.name.toLowerCase() === bill.customerName.toLowerCase()
                                );
                                const origPayment = bill.customerPayments?.find((cp) => cp.id === p.id) || {
                                  id: p.id,
                                  date: p.date,
                                  amount: p.amount,
                                  mode: p.mode as PaymentMode,
                                  referenceNo: p.referenceNo,
                                };
                                generatePaymentReceiptPdf(bill, origPayment, customerParty);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg inline-flex items-center gap-1 transition-all shadow-2xs cursor-pointer active:scale-95"
                              title="Download official PDF payment confirmation receipt"
                            >
                              <Download className="w-3 h-3 text-emerald-600" />
                              <span>Receipt PDF</span>
                            </button>
                          ) : (
                            <span className="text-slate-400 text-[10px] italic">Vendor Debit</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
    </>
  );
};
