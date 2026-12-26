import React from 'react';
import { Camera, Check, CheckCircle, Edit3, Trash2, X } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getExpenseSeriesId } from '../../utils/seriesNumbering';

export interface ExpenseLedgerTableProps {
  categories: any;
  editingExpenseId: any;
  filteredExpenses: any;
  getCategoryIcon: any;
  getCategoryLabel: any;
  handleCancelInlineEdit: any;
  handleSaveInlineEdit: any;
  handleStartInlineEdit: any;
  handleToggleSelectAll: any;
  handleToggleSelectExpense: any;
  inlineAmount: any;
  inlineCategory: any;
  inlineNotes: any;
  isAllFilteredSelected: any;
  isSomeFilteredSelected: any;
  onDeleteExpense: any;
  onEditExpense?: (exp: any) => void;
  selectedExpenseIds: any;
  setInlineAmount: any;
  setInlineCategory: any;
  setInlineNotes: any;
  setIsScanModalOpen: any;
  setScanTargetExpense: any;
}

export const ExpenseLedgerTable: React.FC<ExpenseLedgerTableProps> = ({ categories, editingExpenseId, filteredExpenses, getCategoryIcon, getCategoryLabel, handleCancelInlineEdit, handleSaveInlineEdit, handleStartInlineEdit, handleToggleSelectAll, handleToggleSelectExpense, inlineAmount, inlineCategory, inlineNotes, isAllFilteredSelected, isSomeFilteredSelected, onDeleteExpense, onEditExpense, selectedExpenseIds, setInlineAmount, setInlineCategory, setInlineNotes, setIsScanModalOpen, setScanTargetExpense }) => {
  return (
    <>
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="px-4 py-2 bg-indigo-50/50 border-b border-slate-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-slate-600">
              <div className="flex items-center gap-1.5 font-medium">
                <Edit3 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span><strong>Fast Inline Corrections:</strong> Click on any Category badge or Amount value (or the pencil button) to modify records on the fly.</span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="py-3 px-4 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={isAllFilteredSelected && filteredExpenses.length > 0}
                        ref={(el) => {
                          if (el) {
                            el.indeterminate = isSomeFilteredSelected && !isAllFilteredSelected;
                          }
                        }}
                        onChange={handleToggleSelectAll}
                        className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                        title={isAllFilteredSelected ? "Deselect all visible expenses" : "Select all visible expenses"}
                      />
                    </th>
                    <th className="py-3 px-4">Voucher No</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Expense Particulars</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Recipient / Payee</th>
                    <th className="py-3 px-4">Payment Mode</th>
                    <th className="py-3 px-4">Notes / Remarks</th>
                    <th className="py-3 px-4">ITC GST</th>
                    <th className="py-3 px-4">Amount (₹)</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExpenses.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-8 text-center text-slate-400">
                        No expenses logged yet. Click "Record New Expense" to add your first expense entry.
                      </td>
                    </tr>
                  ) : (
                    filteredExpenses.map((exp) => {
                      const isSelected = selectedExpenseIds.includes(exp.id);
                      const isEditing = editingExpenseId === exp.id;

                      if (isEditing) {
                        return (
                          <tr
                            key={exp.id}
                            className="bg-indigo-50/90 border-y-2 border-indigo-500 shadow-xs animate-in fade-in duration-150"
                          >
                            <td className="py-3 px-4 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleSelectExpense(exp.id)}
                                className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                              />
                            </td>
                            <td className="py-3 px-4 font-bold text-slate-900">{exp.receiptRef || '-'}</td>
                            <td className="py-3 px-4">{formatDate(exp.date)}</td>
                            <td className="py-3 px-4 font-semibold text-slate-900">{exp.title}</td>
                            <td className="py-3 px-4 min-w-[170px]">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-black uppercase text-indigo-700">Category</span>
                                <select
                                  value={inlineCategory}
                                  onChange={(e: any) => setInlineCategory(e.target.value)}
                                  className="w-full text-xs p-1.5 font-bold border-2 border-indigo-500 rounded-lg bg-white text-slate-900 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
                                  autoFocus
                                >
                                  {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.label} {c.isCustom ? '(Custom)' : ''}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-slate-700">{exp.recipientName || '-'}</td>
                            <td className="py-3 px-4 capitalize font-medium text-slate-600">
                              {exp.paymentMode.replace('_', ' ')}
                            </td>
                            <td className="py-3 px-4 min-w-[160px]">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-black uppercase text-indigo-700">Notes / Remarks</span>
                                <input
                                  type="text"
                                  value={inlineNotes}
                                  onChange={(e) => setInlineNotes(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveInlineEdit(exp);
                                    if (e.key === 'Escape') handleCancelInlineEdit();
                                  }}
                                  className="w-full text-xs p-1 font-medium border-2 border-indigo-500 rounded-lg bg-white text-slate-900 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30"
                                  placeholder="Notes / Remarks"
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              {exp.isGstDeductible ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                  <CheckCircle className="w-3 h-3 text-emerald-600" />
                                  <span>₹{((Number(inlineAmount || 0) * (exp.gstRate || 0)) / 100).toFixed(2)} ({exp.gstRate}%)</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Non-GST</span>
                              )}
                            </td>
                            <td className="py-3 px-4 min-w-[130px]">
                              <div className="flex flex-col gap-0.5">
                                <span className="text-[9px] font-black uppercase text-indigo-700">Amount (₹)</span>
                                <div className="relative flex items-center">
                                  <span className="absolute left-2 text-xs font-bold text-indigo-600">₹</span>
                                  <input
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    value={inlineAmount}
                                    onChange={(e) => setInlineAmount(e.target.value ? parseFloat(e.target.value) : '')}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') handleSaveInlineEdit(exp);
                                      if (e.key === 'Escape') handleCancelInlineEdit();
                                    }}
                                    className="w-full text-xs pl-5 pr-2 py-1 font-extrabold border-2 border-indigo-500 rounded-lg bg-white text-slate-900 shadow-2xs focus:outline-hidden focus:ring-2 focus:ring-indigo-500/30"
                                    placeholder="Amount"
                                  />
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSaveInlineEdit(exp)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg transition-all shadow-2xs cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                                  title="Save Inline Edit (Press Enter)"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleCancelInlineEdit}
                                  className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg transition-all cursor-pointer flex items-center gap-1 text-[11px] font-bold"
                                  title="Cancel Edit (Press Esc)"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span>Cancel</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      }

                      return (
                        <tr
                          key={exp.id}
                          className={`transition-colors ${
                            isSelected ? 'bg-indigo-50/70 hover:bg-indigo-100/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-3 px-4 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectExpense(exp.id)}
                              className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold font-mono text-slate-900 whitespace-nowrap">{exp.receiptRef || '-'}</div>
                            {exp.vendorInvoiceNumber && (
                              <div className="text-[10px] text-slate-500 font-mono">Inv: {exp.vendorInvoiceNumber}</div>
                            )}
                            {(() => {
                              const sId = getExpenseSeriesId(exp);
                              return (
                                <span
                                  className={`inline-block mt-0.5 text-[9px] font-black px-1.5 py-0.5 rounded border ${
                                    sId === 'series_1'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : sId === 'series_2'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  }`}
                                >
                                  {sId === 'series_1' ? 'S1 · GST / ITC' : sId === 'series_2' ? 'S2 · No ITC' : 'S3 · Draft'}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">{formatDate(exp.date)}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{exp.title}</td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => handleStartInlineEdit(exp)}
                              className="group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-900 border border-slate-200/80 hover:border-indigo-200 transition-all cursor-pointer text-left"
                              title="Click to inline-edit category"
                            >
                              {getCategoryIcon(exp.category)}
                              <span>{getCategoryLabel(exp.category)}</span>
                              <Edit3 className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 opacity-60 group-hover:opacity-100 transition-all" />
                            </button>
                          </td>
                          <td className="py-3 px-4 text-slate-700">{exp.recipientName || '-'}</td>
                          <td className="py-3 px-4 capitalize font-medium text-slate-600">
                            {exp.paymentMode.replace('_', ' ')}
                          </td>
                          <td className="py-3 px-4 max-w-[200px]">
                            {exp.notes ? (
                              <span className="text-slate-700 text-xs font-medium block truncate" title={exp.notes}>
                                {exp.notes}
                              </span>
                            ) : (
                              <span className="text-slate-300 text-xs italic">-</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {exp.isGstDeductible && (exp.gstRate || 0) > 0 ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 whitespace-nowrap tabular-nums">
                                  <CheckCircle className="w-3 h-3 text-emerald-600" />
                                  <span>{formatCurrency(exp.gstAmount || 0)} ({exp.gstRate}%)</span>
                                </span>
                                <div className="text-[9px] text-slate-500 font-semibold">
                                  {exp.taxSupplyType === 'inter_state' ? 'IGST · ITC' : 'CGST+SGST · ITC'}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 whitespace-nowrap">
                                No ITC / Non-GST
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-extrabold text-slate-900">
                            <button
                              type="button"
                              onClick={() => handleStartInlineEdit(exp)}
                              className="group inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-indigo-50 hover:text-indigo-900 border border-transparent hover:border-indigo-200 transition-all cursor-pointer text-left font-extrabold"
                              title="Click to inline-edit amount"
                            >
                              <span>{formatCurrency(exp.amount)}</span>
                              <Edit3 className="w-3 h-3 text-slate-400 group-hover:text-indigo-600 opacity-0 group-hover:opacity-100 transition-all" />
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setScanTargetExpense(exp);
                                  setIsScanModalOpen(true);
                                }}
                                className={`p-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                                  exp.attachments && exp.attachments.length > 0
                                    ? 'text-emerald-800 bg-emerald-100 hover:bg-emerald-200 font-black text-[10px] px-2 border border-emerald-300 shadow-2xs'
                                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                                }`}
                                title={
                                  exp.attachments && exp.attachments.length > 0
                                    ? `${exp.attachments.length} receipt photo(s) attached. Click to view or scan more.`
                                    : 'Scan & Attach Receipt Photo using Camera'
                                }
                              >
                                <Camera className="w-4 h-4 text-emerald-600" />
                                {exp.attachments && exp.attachments.length > 0 && (
                                  <span>{exp.attachments.length}</span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => (onEditExpense ? onEditExpense(exp) : handleStartInlineEdit(exp))}
                                className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                title="Edit Voucher (Series, GST %, Amount)"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteExpense(exp.id)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Delete Expense Entry"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
    </>
  );
};
