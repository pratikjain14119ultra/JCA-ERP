import React from 'react';
import { Camera, Eye, ReceiptIndianRupee, Sparkles, Trash2 } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

export interface ExpenseFormModalProps {
  amount: any;
  autoCategorizeExpenseText: any;
  bills: any;
  categories: any;
  category: any;
  expenseAttachments: any;
  expenses: any;
  getBillMetadataExpenseSuggestions: any;
  gstRate: any;
  handleSaveExpense: any;
  isAddExpenseOpen: any;
  isGstDeductible: any;
  notes: any;
  paymentMode: any;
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
  setReceiptRef: any;
  setRecipientName: any;
  setScanTargetExpense: any;
  setSelectedAutoFillBillId: any;
  setTitle: any;
  setViewingAttachment: any;
  title: any;
}

export const ExpenseFormModal: React.FC<ExpenseFormModalProps> = ({ amount, autoCategorizeExpenseText, bills, categories, category, expenseAttachments, expenses, getBillMetadataExpenseSuggestions, gstRate, handleSaveExpense, isAddExpenseOpen, isGstDeductible, notes, paymentMode, receiptRef, recipientName, selectedAutoFillBillId, setAmount, setCategory, setExpenseAttachments, setGstRate, setIsAddExpenseOpen, setIsGstDeductible, setIsScanModalOpen, setNotes, setPaymentMode, setReceiptRef, setRecipientName, setScanTargetExpense, setSelectedAutoFillBillId, setTitle, setViewingAttachment, title }) => {
  return (
    <>
      {isAddExpenseOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-base">Record Business Expense Voucher</h3>
              </div>
              <button
                onClick={() => setIsAddExpenseOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              {/* Smart Auto-Fill from Bill Metadata */}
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
                      const foundBill = bills.find((b) => b.id === billId);
                      if (foundBill) {
                        const sug = getBillMetadataExpenseSuggestions([foundBill], expenses)[0];
                        if (sug) {
                          setTitle(sug.suggestedTitle);
                          setCategory(sug.suggestedCategory);
                          setAmount(sug.suggestedAmount);
                          setRecipientName(sug.recipientName);
                          setReceiptRef(sug.receiptRef);
                        } else {
                          setTitle(`Expense for Bill #${foundBill.billNumber} (${foundBill.customerName})`);
                          setRecipientName(foundBill.transportName || foundBill.manufacturerName || foundBill.customerName);
                          setReceiptRef(`BILL-${foundBill.billNumber}`);
                        }
                      }
                    }
                  }}
                  className="w-full text-xs p-2 border border-indigo-200 rounded-xl bg-white font-medium text-slate-800"
                >
                  <option value="">-- Choose a Bill to Auto-Fill Category & Metadata --</option>
                  {bills.map((b) => (
                    <option key={b.id} value={b.id}>
                      Bill #{b.billNumber} - {b.customerName} ({formatCurrency(b.grandTotalSale)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Expense Title / Particulars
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
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label} {c.isCustom ? '(Custom)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 5000"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value ? parseFloat(e.target.value) : '')}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl font-bold focus:outline-hidden"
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">Recipient / Payee Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh (Staff), Shreeji Transport"
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Claim Input Tax Credit (ITC GST)?</span>
                  <input
                    type="checkbox"
                    checked={isGstDeductible}
                    onChange={(e) => setIsGstDeductible(e.target.checked)}
                    className="w-4 h-4 rounded-md text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                {isGstDeductible && (
                  <div className="flex items-center gap-3 pt-1">
                    <span className="text-xs text-slate-600">GST Tax Rate:</span>
                    <select
                      value={gstRate}
                      onChange={(e) => setGstRate(parseFloat(e.target.value))}
                      className="text-xs p-1.5 border border-slate-200 rounded-lg bg-white font-bold text-emerald-700"
                    >
                      <option value={18}>18% GST</option>
                      <option value={12}>12% GST</option>
                      <option value={5}>5% GST</option>
                    </select>
                    {amount && (
                      <span className="text-xs font-bold text-emerald-600">
                        = ₹{((Number(amount) * gstRate) / 100).toFixed(2)} ITC
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Voucher / Receipt Ref No</label>
                  <input
                    type="text"
                    placeholder="e.g. VCH-001 / Bill #"
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    className="w-full text-xs p-2.5 border border-slate-200 rounded-xl"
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
                    {expenseAttachments.map((att, idx) => (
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
                            onClick={() => setExpenseAttachments((prev) => prev.filter((a) => a.id !== att.id))}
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
                  Save Expense Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
