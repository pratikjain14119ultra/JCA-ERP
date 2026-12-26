import React, { useState } from 'react';
import { AlertTriangle, ArrowRight, Building2, Camera, CheckSquare, Clock, Copy, Crown, Download, Eye, ListPlus, Mail, MessageSquare, Pencil, Printer, QrCode, RotateCcw, Sparkles, Tag, Trash2, TrendingUp, Truck, Zap } from 'lucide-react';
import { formatCurrency, formatDate, getDaysOverdue, isOverdue } from '../../utils/formatters';
import { isSeries2EstimateBill } from '../../utils/seriesNumbering';
import { generateBillInvoicePdf } from '../../utils/pdfGenerator';

export interface BillsTableProps {
  agingBasis: any;
  approachingDueBillsList: any;
  filteredBills: any;
  handleQuickPay: any;
  handleSelectAllOverdue: any;
  highValueThreshold: any;
  isAllSelected: any;
  isSomeSelected: any;
  onDeleteBill: any;
  onDuplicateBill: any;
  onEditBill: any;
  onOpenBulkWhatsApp: any;
  onOpenRecentActions: any;
  onOpenTransportCopy?: (bill: any) => void;
  onSelectBill: any;
  overdueBillsInView: any;
  overdueBillsList: any;
  selectedBillIds: any;
  setPaymentStatusFilter: any;
  setSelectedBillForEmail: any;
  setSelectedBillForPrint: any;
  setSelectedBillForReminder: any;
  setSelectedBillIds: any;
  toggleSelectAll: any;
  toggleSelectBill: any;
  totalApproachingDueAmount: any;
  totalOverdueAmount: any;
}

export const BillsTable: React.FC<BillsTableProps> = ({ agingBasis, approachingDueBillsList, filteredBills, handleQuickPay, handleSelectAllOverdue, highValueThreshold, isAllSelected, isSomeSelected, onDeleteBill, onDuplicateBill, onEditBill, onOpenBulkWhatsApp, onOpenRecentActions, onOpenTransportCopy, onSelectBill, overdueBillsInView, overdueBillsList, selectedBillIds, setPaymentStatusFilter, setSelectedBillForEmail, setSelectedBillForPrint, setSelectedBillForReminder, setSelectedBillIds, toggleSelectAll, toggleSelectBill, totalApproachingDueAmount, totalOverdueAmount }) => {
  const [pendingDeleteBill, setPendingDeleteBill] = useState<any | null>(null);

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {/* Quick Selection Bar */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 px-4 py-2.5 bg-slate-50/80 border-b border-slate-200/80 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-extrabold text-slate-700 flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-indigo-600" />
              <span>Selection Tools:</span>
            </span>
            <button
              type="button"
              onClick={toggleSelectAll}
              className="px-2.5 py-1 text-[11px] font-extrabold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/90 rounded-lg transition-colors cursor-pointer shadow-2xs"
              title="Toggle select all visible bills"
            >
              {isAllSelected ? 'Deselect All' : `Select All (${filteredBills.length})`}
            </button>
            <button
              type="button"
              onClick={handleSelectAllOverdue}
              disabled={overdueBillsInView.length === 0}
              className={`px-2.5 py-1 text-[11px] font-black rounded-lg transition-all border flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                overdueBillsInView.length > 0
                  ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 active:scale-95'
                  : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
              }`}
              title="Automatically selects all bills where status is unpaid or partially_paid and due date is in the past"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-200" />
              <span>Select All Overdue</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-rose-950/40 text-rose-100 border border-rose-400/30">
                {overdueBillsInView.length}
              </span>
            </button>
            {onOpenRecentActions && (
              <button
                type="button"
                onClick={onOpenRecentActions}
                className="px-2.5 py-1 text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
                title="View Recent Actions & Revert Last 3 Bulk Operations"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                <span>Recent Actions (Undo)</span>
              </button>
            )}
          </div>
          {/* Visual Due Date Warning Alert Ribbon */}
          {(overdueBillsList.length > 0 || approachingDueBillsList.length > 0) && (
            <div className="bg-[#FAF8F5] text-stone-900 rounded-xl p-3.5 border border-rose-300 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-rose-100 text-rose-700 rounded-xl border border-rose-200 shrink-0">
                  <AlertTriangle className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-sm text-stone-900 flex items-center gap-1.5">
                      Critical Due Date Attention Required
                    </span>
                    {overdueBillsList.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white border border-rose-400/40">
                        {overdueBillsList.length} Overdue ({formatCurrency(totalOverdueAmount)})
                      </span>
                    )}
                    {approachingDueBillsList.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                        {approachingDueBillsList.length} Due Soon ({formatCurrency(totalApproachingDueAmount)})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-600 mt-0.5">
                    {overdueBillsList.length > 0
                      ? `${overdueBillsList.length} customer invoice(s) have passed their due dates. Follow up via WhatsApp or record incoming payments.`
                      : `${approachingDueBillsList.length} invoice(s) are due within the next 3 days.`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {overdueBillsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPaymentStatusFilter('overdue')}
                    className="px-3 py-1.5 text-xs font-black bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>View {overdueBillsList.length} Overdue</span>
                  </button>
                )}
                {approachingDueBillsList.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPaymentStatusFilter('due_soon')}
                    className="px-3 py-1.5 text-xs font-black bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>View {approachingDueBillsList.length} Due Soon</span>
                  </button>
                )}
                {onOpenBulkWhatsApp && overdueBillsList.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenBulkWhatsApp}
                    className="px-3 py-1.5 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5 border border-emerald-400/40"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Send Bulk WhatsApp</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {selectedBillIds.length > 0 && (
            <div className="flex items-center gap-2 text-[11px]">
              <span className="font-extrabold text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200/60">
                {selectedBillIds.length} of {filteredBills.length} Selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedBillIds([])}
                className="text-slate-500 hover:text-slate-700 font-bold underline cursor-pointer"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="py-3.5 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(input) => {
                      if (input) {
                        input.indeterminate = isSomeSelected && !isAllSelected;
                      }
                    }}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer"
                    title="Select / Deselect All Visible Bills"
                  />
                </th>
                <th className="py-3.5 px-4">Bill No & Date</th>
                <th className="py-3.5 px-4">Customer Sale</th>
                <th className="py-3.5 px-4">Item Details (Unit Conv)</th>
                <th className="py-3.5 px-4">Manufacturer Costing</th>
                <th className="py-3.5 px-4">Profit & Margin</th>
                <th className="py-3.5 px-4 text-center">Order Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    No matching bills found. Create a new bill or clear search filters.
                  </td>
                </tr>
              ) : (
                filteredBills.map((bill) => {
                  const firstItem = bill.items[0];
                  const isDirectQr = bill.manufacturerTaxType === 'non_gst';
                  const isSelected = selectedBillIds.includes(bill.id);
                  const billIsOverdue = !bill.isHistorical && isOverdue(bill.dueDate, bill.customerBalanceDue);
                  const daysLate = billIsOverdue ? getDaysOverdue(bill.dueDate) : 0;

                  // Approaching due check (within 3 days)
                  const daysUntilDue = (() => {
                    if (bill.isHistorical || !bill.dueDate || (bill.customerBalanceDue || 0) <= 0 || billIsOverdue) return null;
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const due = new Date(bill.dueDate);
                    due.setHours(0, 0, 0, 0);
                    const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                    return diffDays >= 0 && diffDays <= 3 ? diffDays : null;
                  })();
                  const billIsApproachingDue = daysUntilDue !== null;

                  return (
                    <tr
                      key={bill.id}
                      className={`transition-colors group ${
                        isSelected
                          ? 'bg-indigo-50/70 border-l-4 border-indigo-600'
                          : billIsOverdue
                          ? 'bg-rose-50/40 hover:bg-rose-100/50 border-l-4 border-rose-600'
                          : billIsApproachingDue
                          ? 'bg-amber-50/40 hover:bg-amber-100/50 border-l-4 border-amber-500'
                          : 'hover:bg-indigo-50/30'
                      }`}
                    >
                      {/* Selection Checkbox */}
                      <td className="py-3.5 px-3 w-10 text-center align-top">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectBill(bill.id)}
                          className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500 cursor-pointer mt-1"
                        />
                      </td>

                      {/* Bill No & Date */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 text-sm group-hover:text-indigo-600 transition-colors whitespace-nowrap tabular-nums">
                            {bill.billNumber}
                          </span>
                          {bill.isHistorical && (
                            <span
                              className="inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200"
                              title="Historical Backfill (Before Go-Live Date) — excluded from live balances & stock"
                            >
                              Historical
                            </span>
                          )}
                          {bill.totalSaleAmount >= highValueThreshold && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 text-amber-300 border border-purple-400/50 shadow-2xs cursor-help"
                              title={`High-Value Account (Total ${formatCurrency(bill.totalSaleAmount)} >= threshold ${formatCurrency(highValueThreshold)})`}
                            >
                              <Crown className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                              <span>High-Value</span>
                            </span>
                          )}
                          {bill.attachments && bill.attachments.length > 0 && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-extrabold px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200"
                              title={`${bill.attachments.length} scanned document/receipt attachment(s)`}
                            >
                              <Camera className="w-3 h-3 text-emerald-600" />
                              <span>{bill.attachments.length}</span>
                            </span>
                          )}
                          {billIsOverdue && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white shadow-2xs animate-pulse">
                              <AlertTriangle className="w-3 h-3" /> Overdue
                            </span>
                          )}
                          {billIsApproachingDue && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 border border-amber-400 shadow-2xs">
                              <Clock className="w-3 h-3 text-slate-950" /> {daysUntilDue === 0 ? 'Due Today' : `Due in ${daysUntilDue}d`}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap tabular-nums">
                          Date: {formatDate(bill.date)}
                        </div>
                        <div
                          className={`text-[11px] font-medium ${
                            billIsOverdue
                              ? 'text-rose-700 font-black'
                              : billIsApproachingDue
                              ? 'text-amber-800 font-black'
                              : 'text-slate-400'
                          }`}
                        >
                          Due: {formatDate(bill.dueDate)}
                          {billIsOverdue && daysLate > 0 && (
                            <span className="ml-1 text-[10px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded border border-rose-300">
                              ({daysLate}d late)
                            </span>
                          )}
                          {billIsApproachingDue && (
                            <span className="ml-1 text-[10px] font-black text-amber-900 bg-amber-100 px-1.5 py-0.2 rounded border border-amber-300">
                              ({daysUntilDue === 0 ? 'Today' : `in ${daysUntilDue}d`})
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer Sale */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900">{bill.customerName}</span>
                          {bill.customerCity && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-1.5 py-0.5 rounded-md">
                              📍 {bill.customerCity}
                            </span>
                          )}
                          {bill.transportName && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 px-1.5 py-0.5 rounded-md" title={`LR: ${bill.lrNumber || 'N/A'}`}>
                              🚚 {bill.transportName}
                            </span>
                          )}
                          {bill.category && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black bg-purple-50 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md shadow-2xs" title={`Product Category Tag: ${bill.category}`}>
                              <Tag className="w-3 h-3 text-purple-600" />
                              <span>{bill.category}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-0.5">
                          Total: {formatCurrency(bill.totalSaleAmount)}
                          <span className="text-[10px] text-slate-400 ml-1">
                            ({bill.customerTaxType === 'gst' ? 'GST 18%' : 'Non-GST'})
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          {billIsOverdue ? (
                            <div className="flex flex-col gap-1 items-start">
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-black bg-rose-600 text-white shadow-2xs inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> OVERDUE ({daysLate}d)
                              </span>
                              <button
                                type="button"
                                onClick={() => setSelectedBillForReminder(bill)}
                                className="inline-flex items-center gap-1 text-[10px] px-2 py-1 rounded-lg font-black bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer hover:scale-[1.02] active:scale-95 border border-emerald-500"
                                title="Recommended Action: Send personalized WhatsApp reminder with pre-filled outstanding balance details"
                              >
                                <Sparkles className="w-3 h-3 text-amber-300 animate-pulse" />
                                <MessageSquare className="w-3 h-3 text-white" />
                                <span>Recommended Action</span>
                              </button>
                            </div>
                          ) : bill.isHistorical ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">
                              Excluded (Historical)
                            </span>
                          ) : (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-bold whitespace-nowrap ${
                                bill.customerPaymentStatus === 'fully_paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : bill.customerPaymentStatus === 'overdue'
                                  ? 'bg-rose-100 text-rose-800'
                                  : bill.customerPaymentStatus === 'partially_paid'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {bill.customerPaymentStatus.replace('_', ' ').toUpperCase()}
                            </span>
                          )}
                          {bill.customerBalanceDue > 0 && (() => {
                            const refDateStr = agingBasis === 'due_date' ? (bill.dueDate || bill.date || bill.billDate) : (bill.date || bill.billDate || bill.dueDate);
                            let days = 0;
                            if (refDateStr) {
                              const d = new Date(refDateStr);
                              if (!isNaN(d.getTime())) {
                                const today = new Date();
                                today.setHours(0, 0, 0, 0);
                                days = Math.max(0, Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)));
                              }
                            }
                            let badgeStyle = 'bg-emerald-100 text-emerald-800 border-emerald-300 font-bold';
                            let tagText = '0-30d';
                            if (days > 90) {
                              badgeStyle = 'bg-rose-100 text-rose-900 border-rose-300 font-black';
                              tagText = '90+d';
                            } else if (days > 60) {
                              badgeStyle = 'bg-orange-100 text-orange-900 border-orange-300 font-extrabold';
                              tagText = '61-90d';
                            } else if (days > 30) {
                              badgeStyle = 'bg-amber-100 text-amber-900 border-amber-300 font-bold';
                              tagText = '31-60d';
                            }

                            return (
                              <span className="inline-flex items-center gap-1.5">
                                <span className="text-[10px] text-rose-600 font-extrabold">
                                  Due: {formatCurrency(bill.customerBalanceDue)}
                                </span>
                                <span className={`text-[9px] px-1.5 py-0.2 rounded border ${badgeStyle}`} title={`Outstanding Age: ${days} days`}>
                                  ⏳ {tagText} ({days}d)
                                </span>
                              </span>
                            );
                          })()}
                        </div>
                      </td>

                      {/* Item details & Unit Conversion */}
                      <td className="py-3.5 px-4 align-top max-w-xs">
                        {firstItem ? (
                          <div>
                            <div className="font-semibold text-slate-800 line-clamp-1">
                              {firstItem.description}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1">
                              <span>Bought: {firstItem.buyQty} {firstItem.buyUnit}</span>
                              <ArrowRight className="w-3 h-3 text-slate-400" />
                              <span>Sold: {firstItem.sellQty} {firstItem.sellUnit}</span>
                            </div>
                            <div className="text-[10px] text-indigo-600 font-medium mt-0.5">
                              Buy @ {formatCurrency(firstItem.buyRate)}/{firstItem.buyUnit} | Sell @ {formatCurrency(firstItem.sellRate)}/{firstItem.sellUnit}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>

                      {/* Manufacturer Costing */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-medium text-slate-800">{bill.manufacturerName}</div>
                        <div className="text-xs font-semibold text-slate-800 mt-0.5">
                          Cost: {formatCurrency(bill.totalCostAmount)}
                        </div>
                        <div className="mt-1 flex items-center gap-1">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                              isDirectQr
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {isDirectQr ? (
                              <>
                                <QrCode className="w-3 h-3" /> Direct QR / Cash
                              </>
                            ) : (
                              <>
                                <Building2 className="w-3 h-3" /> GST Bank Account
                              </>
                            )}
                          </span>
                          {bill.manufacturerBalanceDue > 0 && (
                            <span className="text-[10px] text-purple-700 font-semibold">
                              Payable: {formatCurrency(bill.manufacturerBalanceDue)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Profit & Margin */}
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-extrabold text-emerald-700 text-sm flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>{formatCurrency(bill.netProfit)}</span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className={`text-[10px] font-black px-1.5 py-0.2 rounded ${
                              bill.profitMarginPercent >= 15
                                ? 'bg-emerald-100 text-emerald-900'
                                : bill.profitMarginPercent >= 8
                                ? 'bg-indigo-100 text-indigo-900'
                                : bill.profitMarginPercent > 0
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-rose-100 text-rose-900'
                            }`}
                          >
                            {bill.profitMarginPercent}% Margin
                          </span>
                        </div>
                      </td>

                      {/* Order Status */}
                      <td className="py-3.5 px-4 align-top text-center">
                        <span
                          className={`text-[10px] px-2.5 py-1 rounded-full font-extrabold uppercase ${
                            bill.orderStatus === 'completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : bill.orderStatus === 'in_production'
                              ? 'bg-indigo-100 text-indigo-800'
                              : bill.orderStatus === 'delivered'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {bill.orderStatus.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 align-top text-right">
                        <div className="flex items-center justify-end gap-1 flex-wrap">
                          {bill.customerBalanceDue > 0 && (
                            <button
                              onClick={() => handleQuickPay(bill)}
                              className="px-2.5 py-1.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1 active:scale-95 border border-emerald-500 shrink-0"
                              title={`Quick Pay: Instantly log full customer payment of ${formatCurrency(bill.customerBalanceDue)} for Bill #${bill.billNumber}`}
                            >
                              <Zap className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                              <span>Quick Pay</span>
                            </button>
                          )}
                          {billIsOverdue ? (
                            <button
                              onClick={() => setSelectedBillForReminder(bill)}
                              className="px-2.5 py-1.5 text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 border border-emerald-500 rounded-xl transition-all cursor-pointer flex items-center gap-1.5 font-black text-xs shadow-md shrink-0 hover:scale-[1.02] active:scale-95 group"
                              title="Recommended Action: Send personalized WhatsApp message pre-filled with outstanding balance details"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse shrink-0" />
                              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                              <span className="whitespace-nowrap">Recommended Action</span>
                            </button>
                          ) : bill.customerBalanceDue > 0 ? (
                            <button
                              onClick={() => setSelectedBillForReminder(bill)}
                              className="p-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs"
                              title="Draft WhatsApp Payment Reminder"
                            >
                              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="hidden xl:inline">Reminder</span>
                            </button>
                          ) : null}
                          {onEditBill && (
                            <button
                              onClick={() => onEditBill(bill)}
                              className="p-1.5 text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer flex items-center gap-1 font-bold text-xs shadow-2xs"
                              title="Edit Bill (Date, Number, Items, Prices, Quantities, Costing)"
                            >
                              <Pencil className="w-3.5 h-3.5 text-amber-600" />
                              <span>Edit</span>
                            </button>
                          )}
                          {onDuplicateBill && (
                            <button
                              onClick={() => onDuplicateBill(bill)}
                              className="p-1.5 text-purple-700 hover:bg-purple-100 rounded-lg transition-colors cursor-pointer"
                              title="Duplicate / Reorder Bill (One-Click)"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => onSelectBill(bill)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => generateBillInvoicePdf(bill)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                            title="Download Tax Invoice PDF"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setSelectedBillForPrint(bill)}
                            className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Print Invoice Preview"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {onOpenTransportCopy && isSeries2EstimateBill(bill) && (
                            <button
                              type="button"
                              onClick={() => onOpenTransportCopy(bill)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer shrink-0"
                              title="Open standalone non-ledger Transport Copy / Delivery Challan Preview"
                            >
                              <Truck className="w-3.5 h-3.5 text-amber-700" />
                              <span>Transport Copy</span>
                            </button>
                          )}
                          <button
                            onClick={() => setSelectedBillForEmail(bill)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title={
                              bill.customerEmail
                                ? `Email Tax Invoice PDF to ${bill.customerEmail}`
                                : 'Email Tax Invoice PDF to Customer'
                            }
                          >
                            <Mail className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => toggleSelectBill(bill.id)}
                            className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-sky-600 text-white shadow-xs ring-2 ring-sky-300/50'
                                : 'text-sky-600 hover:bg-sky-50'
                            }`}
                            title={isSelected ? 'In Print Queue (Click to remove)' : 'Add to Sequential Print Queue'}
                          >
                            <ListPlus className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteBill(bill)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title={`Delete Invoice #${bill.billNumber}`}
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

      {/* Styled Delete Invoice Confirmation Modal */}
      {pendingDeleteBill && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/45 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-bill-dialog-title"
        >
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl border border-[#DFD8CC] p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-rose-100 rounded-2xl shrink-0">
                <Trash2 className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <h3 id="delete-bill-dialog-title" className="text-base font-extrabold text-slate-900">
                  Delete Invoice #{pendingDeleteBill.billNumber}?
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  This action cannot be undone.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-xl border border-slate-200">
              Delete invoice <strong className="font-mono text-slate-900">#{pendingDeleteBill.billNumber}</strong> for{' '}
              <strong className="text-slate-900">{pendingDeleteBill.customerName || pendingDeleteBill.manufacturerName || 'Party'}</strong> (
              <strong className="text-slate-900 tabular-nums">
                {formatCurrency(pendingDeleteBill.totalSaleAmount || pendingDeleteBill.totalCostAmount || 0)}
              </strong>
              )?
              <span className="block mt-1.5 text-[11px] text-slate-500">
                Any linked sale/purchase join rows will be removed automatically without deleting counterpart bills.
              </span>
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => setPendingDeleteBill(null)}
                className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const idToDelete = pendingDeleteBill.id;
                  setPendingDeleteBill(null);
                  onDeleteBill(idToDelete);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer shadow-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
