import React from 'react';
import { Camera, Eye, ReceiptIndianRupee, Sparkles, Trash2 } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';
import { GST_RATE_OPTIONS, round2, type TaxSupplyType } from '../../utils/billingMath';
import { PURCHASE_SERIES_META, type BillSeriesId } from '../../utils/seriesNumbering';

export interface ExpenseFormModalProps {
  amount: any;
  autoCategorizeExpenseText: any;
  bills: any;
  categories: any;
  category: any;
  editingExpenseIdModal?: string | null;
  expenseAttachments: any;
  expenses: any;
  getBillMetadataExpenseSuggestions: any;
  gstRate: any;
  handleSaveExpense: any;
  isAddExpenseOpen: any;
  isGstDeductible: any;
  notes: any;
  onChangePurchaseGstRate?: (rate: number) => void;
  onSelectPurchaseSeries?: (series: BillSeriesId) => void;
  onTogglePurchaseGst?: (enabled: boolean) => void;
  paymentMode: any;
  purchaseSeries?: BillSeriesId;
  purchaseSeriesSnapshot?: any;
  purchaseTaxSupplyType?: TaxSupplyType;
  receiptRef: any;
  recipientName: any;
  selectedAutoFillBillId: any;
  setAmount: any;
  setCategory: any;
  setExpenseAttachments: any;
  setGstRate: any;
  setIsAddExpenseOpen: any;
  setIsGstDeductible: any;
  setIsScanModalOpen: any;
  setNotes: any;
  setPaymentMode: any;
  setPurchaseTaxSupplyType?: (val: TaxSupplyType) => void;
  setReceiptRef: any;
  setRecipientName: any;
  setScanTargetExpense: any;
  setSelectedAutoFillBillId: any;
  setTitle: any;
  setVendorInvoiceNumber?: (val: string) => void;
  setViewingAttachment: any;
  title: any;
  vendorInvoiceNumber?: string;
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({
  amount,
  autoCategorizeExpenseText,
  bills,
  categories,
  category,
  editingExpenseIdModal,
  expenseAttachments,
  expenses,
  getBillMetadataExpenseSuggestions,
  gstRate,
  handleSaveExpense,
  isAddExpenseOpen,
  isGstDeductible,
  notes,
  onChangePurchaseGstRate,
  onSelectPurchaseSeries,
  onTogglePurchaseGst,
  paymentMode,
  purchaseSeries = 'series_2',
  purchaseSeriesSnapshot,
  purchaseTaxSupplyType = 'intra_state',
  receiptRef,
  recipientName,
  selectedAutoFillBillId,
  setAmount,
  setCategory,
  setExpenseAttachments,
  setGstRate,
  setIsAddExpenseOpen,
  setIsGstDeductible,
  setIsScanModalOpen,
  setNotes,
  setPaymentMode,
  setPurchaseTaxSupplyType,
  setReceiptRef,
  setRecipientName,
  setScanTargetExpense,
  setSelectedAutoFillBillId,
  setTitle,
  setVendorInvoiceNumber,
  setViewingAttachment,
  title,
  vendorInvoiceNumber = '',
}) => {
  const numAmount = Number(amount) || 0;
  const effectiveGstOn = Boolean(isGstDeductible && purchaseSeries !== 'series_2' && Number(gstRate) > 0);
  const totalGst = effectiveGstOn ? round2((numAmount * Number(gstRate)) / 100) : 0;
  const cgst = purchaseTaxSupplyType === 'intra_state' ? round2(totalGst / 2) : 0;
  const sgst = purchaseTaxSupplyType === 'intra_state' ? round2(totalGst - cgst) : 0;
  const igst = purchaseTaxSupplyType === 'inter_state' ? totalGst : 0;
  const grandTotal = round2(numAmount + totalGst);

  const handleToggle = (enabled: boolean) => {
    if (onTogglePurchaseGst) {
      onTogglePurchaseGst(enabled);
    } else {
      setIsGstDeductible(enabled);
      setGstRate(enabled ? (Number(gstRate) > 0 ? Number(gstRate) : 18) : 0);
    }
  };

  const handleRateChange = (rate: number) => {
    if (onChangePurchaseGstRate) {
      onChangePurchaseGstRate(rate);
    } else {
      if (rate <= 0) {
        setIsGstDeductible(false);
        setGstRate(0);
      } else {
        setIsGstDeductible(true);
        setGstRate(rate);
      }
    }
  };

  return (
    <>
      {isAddExpenseOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 space-y-4 my-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {editingExpenseIdModal ? 'Edit Purchase / Expense Voucher' : 'Record Purchase / Expense Voucher'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Bidirectional Series 1 (ITC Eligible) ↔ Series 2 (No ITC) ↔ Series 3 (Draft)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddExpenseOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              {/* Purchase 3-Series Auto-Routing Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['series_1', 'series_2', 'series_3'] as BillSeriesId[]).map((sId) => {
                  const meta = PURCHASE_SERIES_META[sId];
                  const active = purchaseSeries === sId;
                  const nextNo = purchaseSeriesSnapshot?.[sId]?.nextAuto || `${meta.defaultPrefix}001`;
                  const colorCls =
                    sId === 'series_1'
                      ? active
                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                        : 'bg-emerald-50/60 text-emerald-900 border-emerald-200 hover:bg-emerald-50'
                      : sId === 'series_2'
                      ? active
                        ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                        : 'bg-amber-50/60 text-amber-900 border-amber-200 hover:bg-amber-50'
                      : active
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-indigo-50/60 text-indigo-900 border-indigo-200 hover:bg-indigo-50';
                  return (
                    <button
                      key={`exp-series-${sId}`}
                      type="button"
                      onClick={() => {
                        if (onSelectPurchaseSeries) {
                          onSelectPurchaseSeries(sId);
                        } else {
                          handleToggle(sId === 'series_1');
                        }
                      }}
                      className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${colorCls}`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-black truncate">{meta.label}</div>
                        <div className={`text-[10px] font-medium truncate ${active ? 'text-white/85' : 'text-slate-500'}`}>
                          {meta.itcLabel}
                        </div>
                      </div>
                      <span
                        className={`text-[9px] font-mono font-black px-1.5 py-0.5 rounded shrink-0 ${
                          active ? 'bg-black/20 text-white' : 'bg-white text-slate-800 border border-slate-200'
                        }`}
                      >
                        {nextNo}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Smart Auto-Fill from Bill Metadata */}
              {!editingExpenseIdModal && (
                <div className="bg-indigo-50/70 p-3 rounded-2xl border border-indigo-100 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-indigo-900">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                      Auto-Fill Metadata from Sales / Purchase Bill:
                    </span>
                    {selectedAutoFillBillId && (
                      <button
                        type="button"
                        onClick={() => setSelectedAutoFillBillId('')}
                        className="text-[10px] text-indigo-600 hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <select
                    value={selectedAutoFillBillId}
                    onChange={(e) => {
                      const billId = e.target.value;
                      setSelectedAutoFillBillId(billId);
                      if (billId) {
                        const foundBill = bills.find((b: any) => b.id === billId);
                        if (foundBill) {
                          const sug = getBillMetadataExpenseSuggestions([foundBill], expenses)[0];
                          if (sug) {
                            setTitle(sug.suggestedTitle);
                            setCategory(sug.suggestedCategory);
                            setAmount(sug.suggestedAmount);
                            setRecipientName(sug.recipientName);
                            setVendorInvoiceNumber?.(sug.receiptRef);
                          } else {
                            setTitle(`Expense for Bill #${foundBill.billNumber} (${foundBill.customerName})`);
                            setRecipientName(foundBill.transportName || foundBill.manufacturerName || foundBill.customerName);
                            setVendorInvoiceNumber?.(`BILL-${foundBill.billNumber}`);
                          }
                        }
                      }
                    }}
                    className="w-full text-xs p-2 border border-indigo-200 rounded-xl bg-white font-medium text-slate-800"
                  >
                    <option value="">-- Choose a Bill to Auto-Fill Category &amp; Metadata --</option>
                    {bills.map((b: any) => (
                      <option key={b.id} value={b.id}>
                        Bill #{b.billNumber} - {b.customerName} ({formatCurrency(b.totalSaleAmount || b.grandTotalSale || 0)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Expense / Purchase Particulars
                </label>
                <input
                  type="text"
                  placeholder="e.g. Staff Monthly Salary, Shreeji Transport Freight, Machine Oil"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-hidden focus:border-slate-400"
                />
                {title.trim().length > 3 && (() => {
                  const autoCat = autoCategorizeExpenseText(title);
                  if (!autoCat.label) return null;
                  return (
                    <div className="mt-1.5 flex items-center justify-between text-[11px] bg-slate-100 p-2 rounded-xl border border-slate-200">
                      <span className="text-slate-600 font-medium">
                        Smart Category Detected: <strong className="text-slate-900">{autoCat.label}</strong> ({autoCat.confidence}% match)
                      </span>
                      {category !== autoCat.category && (
                        <button
                          type="button"
                          onClick={() => setCategory(autoCat.category)}
                          className="px-2 py-0.5 text-[10px] font-bold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 cursor-pointer"
                        >
                          Apply Category
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e: any) => setCategory(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50 font-semibold"
                  >
                    {categories.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.label} {c.isCustom ? '(Custom)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Taxable Amount (Pre-GST ₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 5000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold focus:outline-hidden tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
                  <select
                    value={paymentMode}
                    onChange={(e: any) => setPaymentMode(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl bg-slate-50"
                  >
                    <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                    <option value="qr_code">QR Code / UPI Direct</option>
                    <option value="cash">Petty Cash</option>
                    <option value="cheque">Cheque</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Vendor / Payee Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh (Staff), Shreeji Transport"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Bidirectional Apply GST / ITC Eligibility Card */}
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-slate-800 uppercase tracking-wide">
                      Apply GST:
                    </span>
                    <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => handleToggle(true)}
                        className={`px-3 py-1 rounded-md text-xs font-black cursor-pointer ${
                          effectiveGstOn ? 'bg-emerald-700 text-white' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        ON · Series 1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggle(false)}
                        className={`px-3 py-1 rounded-md text-xs font-black cursor-pointer ${
                          !effectiveGstOn ? 'bg-amber-600 text-white' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        OFF · Series 2
                      </button>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      effectiveGstOn
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {effectiveGstOn ? 'ITC Eligible (GSTR-2B / 3B)' : 'No ITC / Non-GST Purchase'}
                  </span>
                </div>

                {effectiveGstOn && (
                  <div className="space-y-2 pt-1 border-t border-slate-200">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-700">GST %:</span>
                        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5">
                          {GST_RATE_OPTIONS.map((rate) => (
                            <button
                              key={`exp-rate-${rate}`}
                              type="button"
                              onClick={() => handleRateChange(rate)}
                              className={`px-2 py-0.5 text-[11px] font-bold rounded cursor-pointer tabular-nums ${
                                Number(gstRate) === rate
                                  ? 'bg-emerald-700 text-white'
                                  : 'text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {rate}%
                            </button>
                          ))}
                        </div>
                      </div>

                      {setPurchaseTaxSupplyType && (
                        <select
                          value={purchaseTaxSupplyType}
                          onChange={(e) => setPurchaseTaxSupplyType(e.target.value as TaxSupplyType)}
                          className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-[11px] font-bold text-slate-900 cursor-pointer"
                        >
                          <option value="intra_state">CGST + SGST (Gujarat / Intra-State)</option>
                          <option value="inter_state">IGST (Inter-State)</option>
                        </select>
                      )}
                    </div>

                    {numAmount > 0 && (
                      <div className="bg-white rounded-xl border border-emerald-200 p-2.5 text-[11px] space-y-1 tabular-nums">
                        <div className="flex justify-between text-slate-600">
                          <span>Taxable Value</span>
                          <span className="font-bold text-slate-900">{formatCurrency(numAmount)}</span>
                        </div>
                        {purchaseTaxSupplyType === 'inter_state' ? (
                          <div className="flex justify-between text-emerald-700">
                            <span>Input IGST ({gstRate}%)</span>
                            <span className="font-bold">{formatCurrency(igst)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between text-emerald-700">
                              <span>Input CGST ({Number(gstRate) / 2}%)</span>
                              <span className="font-bold">{formatCurrency(cgst)}</span>
                            </div>
                            <div className="flex justify-between text-emerald-700">
                              <span>Input SGST ({Number(gstRate) / 2}%)</span>
                              <span className="font-bold">{formatCurrency(sgst)}</span>
                            </div>
                          </>
                        )}
                        <div className="flex justify-between font-black text-slate-900 pt-1 border-t border-slate-100">
                          <span>Total Voucher Value (Incl. ITC GST)</span>
                          <span>{formatCurrency(grandTotal)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Internal Serial # ({PURCHASE_SERIES_META[purchaseSeries].defaultPrefix}XXX)
                  </label>
                  <input
                    type="text"
                    placeholder={purchaseSeriesSnapshot?.[purchaseSeries]?.nextAuto || 'PUR-2627-001'}
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Vendor Invoice #</label>
                  <input
                    type="text"
                    placeholder="e.g. SUP/26-27/104"
                    value={vendorInvoiceNumber}
                    onChange={(e) => setVendorInvoiceNumber?.(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Notes</label>
                  <input
                    type="text"
                    placeholder="Optional details"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Camera Scanning Attachment Box */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-1 bg-emerald-600 text-white rounded-lg">
                      <Camera className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="font-extrabold text-slate-800 text-xs flex items-center gap-1.5">
                        <span>Physical Receipt / Bill Photos</span>
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded-full border border-emerald-200">
                          {expenseAttachments.length} Scanned
                        </span>
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setScanTargetExpense(null);
                      setIsScanModalOpen(true);
                    }}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Scan with Camera</span>
                  </button>
                </div>

                {expenseAttachments.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {expenseAttachments.map((att: any) => (
                      <div key={att.id} className="relative group bg-white border border-slate-200 rounded-lg p-1">
                        <img src={att.url} alt={att.name} className="w-full h-16 object-cover rounded bg-slate-900" />
                        <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingAttachment(att)}
                            className="p-1 bg-white text-slate-800 rounded shadow-xs cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpenseAttachments((prev: any[]) => prev.filter((a) => a.id !== att.id))}
                            className="p-1 bg-rose-600 text-white rounded shadow-xs cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-2 text-center text-[11px] text-slate-400 italic bg-white/60 rounded border border-dashed border-slate-200">
                    No receipt photo scanned yet. Snap physical receipt using device camera.
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddExpenseOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md cursor-pointer"
                >
                  {editingExpenseIdModal ? 'Update Purchase / Expense' : 'Save Purchase / Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
