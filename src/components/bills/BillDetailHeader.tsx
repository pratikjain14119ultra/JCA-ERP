import React from 'react';
import { AlertTriangle, Calendar, Check, CheckCircle2, ChevronDown, ChevronRight, Clock, Copy, CopyPlus, CreditCard, Download, Edit3, Eye, GitCommit, HelpCircle, History, Info, Mail, MessageSquare, Pencil, Printer, QrCode, ReceiptText, Search, Share2, ShieldCheck, Sparkles, Tag, Trash2, Truck, X, Zap } from 'lucide-react';
import { formatCurrency, formatDate, isOverdue } from '../../utils/formatters';
import { AnimatePresence, motion } from 'motion/react';
import { getGlobalBankDetails } from '../../hooks/usePrintSettings';
import { generateBillInvoicePdf } from '../../utils/pdfGenerator';
import { type OrderStatus } from '../../types';

export interface BillDetailHeaderProps {
  bill: any;
  cleanedPhoneDigits: any;
  copiedBillData: any;
  copiedBillNumber: any;
  copiedPaymentLinkToast: any;
  copiedWaSummary: any;
  customerPhoneNumber: any;
  customerPrintPreference: any;
  daysOverdue: any;
  handleCopyBillData: any;
  handleCopyBillNumber: any;
  handleCopyWhatsAppSummary: any;
  handleGeneratePaymentLink: any;
  handleNativePrint: any;
  handleOpenQuickPay: any;
  handlePrintReceipt: any;
  handleSaveQuickEdit: any;
  handleSetCustomerPrintPreference: any;
  handleShareEmail: any;
  handleSharePdf: any;
  handleShareToWhatsAppDirect: any;
  handleShareWhatsAppDirect: any;
  handleToggleQuickEdit: any;
  handleUpdateDueDate: any;
  handleUpdateOrderStatus: any;
  handleViewCustomerHistory: any;
  hasValidCustomerPhone: any;
  isGeneratingPaymentLink: any;
  isQuickEditing: any;
  isSharingPdf: any;
  itemSearchQuery: any;
  onClose: any;
  onDeleteBill: any;
  onDuplicateBill: any;
  onEditBill: any;
  orderStatusConfigs: any;
  parties: any;
  payeeNameInput: any;
  prefSaveStatus: any;
  printLogs: any;
  quickEditBillNumber: any;
  quickEditCustomerName: any;
  quickEditDate: any;
  quickEditDueDate: any;
  quickEditSavedToast: any;
  setAutoPrintRequested: any;
  setIsA5PrintOpen: any;
  setIsEmailModalOpen: any;
  setIsQuickEditing: any;
  setItemSearchQuery: any;
  setPaymentWaPhone: any;
  setQuickEditBillNumber: any;
  setQuickEditCustomerName: any;
  setQuickEditDate: any;
  setQuickEditDueDate: any;
  setShowAuditTrailModal: any;
  setShowDeleteConfirm: any;
  setShowDynamicUpiQrPopover: any;
  setShowEwayModal: any;
  setShowLegendBox: any;
  setShowPaymentLinkModal: any;
  setShowPaymentQRModal: any;
  setShowPrintReceiptModal: any;
  setShowStatusHelpModal: any;
  setShowWaModal: any;
  setShowWorkflowTimeline: any;
  sharePdfSuccessToast: any;
  showDynamicUpiQrPopover: any;
  showLegendBox: any;
  showStatusHelpModal: any;
  showWorkflowTimeline: any;
  toInputDateFormat: any;
  upiVpaInput: any;
}

export const BillDetailHeader: React.FC<BillDetailHeaderProps> = ({ bill, cleanedPhoneDigits, copiedBillData, copiedBillNumber, copiedPaymentLinkToast, copiedWaSummary, customerPhoneNumber, customerPrintPreference, daysOverdue, handleCopyBillData, handleCopyBillNumber, handleCopyWhatsAppSummary, handleGeneratePaymentLink, handleNativePrint, handleOpenQuickPay, handlePrintReceipt, handleSaveQuickEdit, handleSetCustomerPrintPreference, handleShareEmail, handleSharePdf, handleShareToWhatsAppDirect, handleShareWhatsAppDirect, handleToggleQuickEdit, handleUpdateDueDate, handleUpdateOrderStatus, handleViewCustomerHistory, hasValidCustomerPhone, isGeneratingPaymentLink, isQuickEditing, isSharingPdf, itemSearchQuery, onClose, onDeleteBill, onDuplicateBill, onEditBill, orderStatusConfigs, parties, payeeNameInput, prefSaveStatus, printLogs, quickEditBillNumber, quickEditCustomerName, quickEditDate, quickEditDueDate, quickEditSavedToast, setAutoPrintRequested, setIsA5PrintOpen, setIsEmailModalOpen, setIsQuickEditing, setItemSearchQuery, setPaymentWaPhone, setQuickEditBillNumber, setQuickEditCustomerName, setQuickEditDate, setQuickEditDueDate, setShowAuditTrailModal, setShowDeleteConfirm, setShowDynamicUpiQrPopover, setShowEwayModal, setShowLegendBox, setShowPaymentLinkModal, setShowPaymentQRModal, setShowPrintReceiptModal, setShowStatusHelpModal, setShowWaModal, setShowWorkflowTimeline, sharePdfSuccessToast, showDynamicUpiQrPopover, showLegendBox, showStatusHelpModal, showWorkflowTimeline, toInputDateFormat, upiVpaInput }) => {
  return (
    <>
        <div className="bill-detail-modal-header flex flex-col md:flex-row md:items-start justify-between pb-4 border-b border-slate-100 gap-3">
          <div className="flex-1 min-w-0">
            {isQuickEditing ? (
              <div className="bg-amber-50/90 border border-amber-200/90 p-3 rounded-2xl space-y-2.5 my-1 shadow-2xs no-print">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-extrabold text-amber-900 shrink-0">Bill #:</label>
                    <input
                      type="text"
                      value={quickEditBillNumber}
                      onChange={(e) => setQuickEditBillNumber(e.target.value)}
                      className="px-2.5 py-1 text-xs font-extrabold border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 w-32 shadow-2xs"
                      placeholder="Bill #"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-extrabold text-amber-900 shrink-0">Customer:</label>
                    <input
                      type="text"
                      value={quickEditCustomerName}
                      onChange={(e) => setQuickEditCustomerName(e.target.value)}
                      className="px-2.5 py-1 text-xs font-bold border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 w-48 shadow-2xs"
                      placeholder="Customer Name"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/60">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] font-bold text-amber-900 shrink-0">Date:</label>
                      <input
                        type="date"
                        value={quickEditDate}
                        onChange={(e) => setQuickEditDate(e.target.value)}
                        className="px-2 py-1 text-xs font-medium border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 shadow-2xs"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] font-bold text-amber-900 shrink-0">Due Date:</label>
                      <input
                        type="date"
                        value={quickEditDueDate}
                        onChange={(e) => setQuickEditDueDate(e.target.value)}
                        className="px-2 py-1 text-xs font-medium border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 shadow-2xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSaveQuickEdit}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-extrabold shadow-2xs transition-all cursor-pointer active:scale-95"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQuickEditing(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-xl font-bold text-slate-900">
                      Bill {bill.billNumber}
                    </h2>
                    <button
                      type="button"
                      onClick={handleCopyBillNumber}
                      className={`no-print inline-flex items-center gap-1 px-2 py-1 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                        copiedBillNumber
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-emerald-200'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/90 hover:border-indigo-300 hover:text-indigo-600'
                      }`}
                      title={`Copy Bill #${bill.billNumber} to clipboard`}
                      aria-label="Copy bill reference number"
                    >
                      {copiedBillNumber ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                          <span className="text-[11px]">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-[11px]">Copy #</span>
                        </>
                      )}
                    </button>
                    {/* Prominent Printer Icon Button next to Bill Number */}
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPrintRequested(false);
                        setIsA5PrintOpen(true);
                      }}
                      className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-black rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-2xs hover:shadow-xs transition-all cursor-pointer border border-blue-700/60"
                      title={`Preview & Print Bill #${bill.billNumber} (${customerPrintPreference})`}
                      aria-label={`Print Bill #${bill.billNumber}`}
                    >
                      <Printer className="w-3.5 h-3.5 text-blue-100" />
                      <span>Print</span>
                    </button>
                  </div>

                  {/* Order Status Badge with Smooth CSS Transition Animation */}
                  <span
                    className={`no-print inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs transition-all duration-500 ease-in-out ${
                      (orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).badgeClass
                    }`}
                    title={`Current Order Status: ${(orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).label}`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full transition-colors duration-500 ease-in-out ${
                        (orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).dotClass
                      }`}
                    />
                    <span>{(orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).label}</span>
                  </span>

                  {/* 'Workflow Progress' Visual Stepper (Replacing Order Status Badge) */}
                  <div className="no-print inline-flex items-center gap-1 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-slate-50 border border-slate-200/90 p-1.5 rounded-2xl shadow-2xs max-w-full overflow-x-auto">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1.5 hidden sm:inline-block border-r border-slate-200/80 mr-0.5">
                      Workflow Progress
                    </span>
                    <div className="flex items-center gap-1">
                      {[
                        { key: 'pending' as OrderStatus, label: 'Pending', stepNum: 1 },
                        { key: 'in_production' as OrderStatus, label: 'In Production', stepNum: 2 },
                        { key: 'dispatched' as OrderStatus, label: 'Dispatched', stepNum: 3 },
                        { key: 'delivered' as OrderStatus, label: 'Delivered', stepNum: 4 },
                      ].map((step, idx) => {
                        const orderMap: Record<string, number> = {
                          pending: 0,
                          in_production: 1,
                          dispatched: 2,
                          delivered: 3,
                          completed: 3,
                          cancelled: -1,
                        };
                        const currentIdx = orderMap[bill.orderStatus] ?? 0;
                        const isCompleted = currentIdx > idx && bill.orderStatus !== 'cancelled';
                        const isActive = (currentIdx === idx || (bill.orderStatus === 'completed' && step.key === 'delivered')) && bill.orderStatus !== 'cancelled';
                        const isCancelled = bill.orderStatus === 'cancelled';

                        return (
                          <React.Fragment key={step.key}>
                            {idx > 0 && (
                              <ChevronRight
                                className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                                  isCompleted || isActive ? 'text-indigo-400' : 'text-slate-300'
                                }`}
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => handleUpdateOrderStatus(step.key)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-black transition-all duration-500 ease-in-out cursor-pointer active:scale-95 ${
                                isActive
                                  ? 'bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-300'
                                  : isCompleted
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200/90 hover:bg-emerald-200/80'
                                  : isCancelled
                                  ? 'bg-slate-100 text-slate-400 opacity-60 hover:opacity-100'
                                  : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                              title={`Set order status to ${step.label}`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-black shrink-0 transition-all duration-500 ease-in-out ${
                                  isActive
                                    ? 'bg-white text-indigo-700'
                                    : isCompleted
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {isCompleted ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : step.stepNum}
                              </span>
                              <span className="whitespace-nowrap">{step.label}</span>
                            </button>
                          </React.Fragment>
                        );
                      })}

                      {/* Cancelled badge or action */}
                      {bill.orderStatus === 'cancelled' ? (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus('pending')}
                          className="ml-1 px-2.5 py-1 text-xs font-black bg-rose-100 text-rose-800 border border-rose-300 rounded-xl hover:bg-rose-200 transition-all cursor-pointer shadow-2xs"
                          title="Order Cancelled - Click to reactivate order"
                        >
                          Cancelled ↺
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus('cancelled')}
                          className="ml-1 text-[10px] font-bold text-slate-400 hover:text-rose-600 hover:bg-rose-50 px-1.5 py-0.5 rounded-lg transition-colors cursor-pointer"
                          title="Mark Order as Cancelled"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Printable Static Badge View for Printouts */}
                  <span
                    className={`hidden print:inline-flex text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase border ${
                      (orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).badgeClass
                    }`}
                  >
                    {(orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).label}
                  </span>

                  {/* Dynamic Payment Status Badge */}
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs transition-all no-print ${
                      bill.customerBalanceDue <= 0 || bill.customerPaymentStatus === 'fully_paid'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : bill.customerPaymentStatus === 'overdue' || (bill.dueDate && new Date(bill.dueDate) < new Date() && bill.customerBalanceDue > 0)
                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                        : bill.paidByCustomer > 0 || bill.customerPaymentStatus === 'partially_paid'
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-slate-100 text-slate-800 border-slate-300'
                    }`}
                    title={`Payment Status: ${
                      bill.customerBalanceDue <= 0 || bill.customerPaymentStatus === 'fully_paid'
                        ? 'Fully Paid'
                        : bill.customerPaymentStatus === 'overdue' || (bill.dueDate && new Date(bill.dueDate) < new Date() && bill.customerBalanceDue > 0)
                        ? 'Overdue'
                        : bill.paidByCustomer > 0 || bill.customerPaymentStatus === 'partially_paid'
                        ? 'Partially Paid'
                        : 'Unpaid'
                    }`}
                  >
                    {bill.customerBalanceDue <= 0 || bill.customerPaymentStatus === 'fully_paid' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Paid In Full</span>
                      </>
                    ) : bill.customerPaymentStatus === 'overdue' || (bill.dueDate && new Date(bill.dueDate) < new Date() && bill.customerBalanceDue > 0) ? (
                      <>
                        <Clock className="w-3.5 h-3.5 text-rose-600" />
                        <span>Payment Overdue</span>
                      </>
                    ) : bill.paidByCustomer > 0 || bill.customerPaymentStatus === 'partially_paid' ? (
                      <>
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Partially Paid</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5 text-slate-600" />
                        <span>Unpaid</span>
                      </>
                    )}
                  </span>

                  {/* Product Category Tag Badge */}
                  {bill.category && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-purple-100 text-purple-900 border border-purple-300 shadow-2xs">
                      <Tag className="w-3.5 h-3.5 text-purple-700" />
                      <span>{bill.category}</span>
                    </span>
                  )}

                  {/* Quick Pay Button Badge for Unpaid/Partial Balance */}
                  {bill.customerBalanceDue > 0 && (
                    <button
                      type="button"
                      onClick={handleOpenQuickPay}
                      className="group inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500 hover:border-emerald-300 shadow-2xs hover:shadow-md -translate-y-0 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ease-out cursor-pointer active:scale-95 no-print"
                      title={`Quick Pay remaining balance: ${formatCurrency(bill.customerBalanceDue)}`}
                    >
                      <Zap className="w-3.5 h-3.5 fill-emerald-100 text-emerald-100 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-200" />
                      <span>Quick Pay</span>
                      <span className="px-1.5 py-0.2 bg-emerald-950/40 group-hover:bg-emerald-950/60 text-emerald-100 rounded-full text-[10px] font-mono transition-colors duration-200">
                        {formatCurrency(bill.customerBalanceDue)}
                      </span>
                    </button>
                  )}

                  {/* Status Definition Legend Info Icon & Popover */}
                  <div className="relative no-print inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => setShowStatusHelpModal(!showStatusHelpModal)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/90 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                      title="Click to view status badge definitions & business workflow guidance"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
                      <span className="hidden sm:inline">Status Info</span>
                    </button>

                    {/* Status Legend Popover Definitions */}
                    <AnimatePresence>
                      {showStatusHelpModal && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setShowStatusHelpModal(false)}
                          />
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 5 }}
                            transition={{ duration: 0.15 }}
                            className="absolute left-0 top-8 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200/90 p-4 z-50 text-slate-800"
                          >
                            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-100">
                              <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                                  <Info className="w-4 h-4" />
                                </div>
                                <h4 className="text-sm font-black text-slate-900">
                                  Status Badge Definitions
                                </h4>
                              </div>
                              <button
                                type="button"
                                onClick={() => setShowStatusHelpModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="space-y-4 max-h-[60vh] overflow-y-auto text-xs pr-1">
                              {/* Order Delivery Statuses */}
                              <div>
                                <h5 className="font-extrabold uppercase tracking-wider text-[10px] text-slate-400 mb-2">
                                  Order Delivery Statuses (ऑर्डर की स्थिति)
                                </h5>
                                <div className="space-y-2">
                                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/80">
                                    <div className="font-bold text-amber-900 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                                      <span>Pending (लंबित)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Bill created; items pending packing or dispatch from store.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200/80">
                                    <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                                      <span>In Progress (प्रोसेस में)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Items actively packed, loaded or in-transit to customer.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200/80">
                                    <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                      <span>Completed (पूरा हुआ)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Goods successfully delivered; order lifecycle finished.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-slate-100 border border-slate-200">
                                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-slate-500" />
                                      <span>Cancelled (रद्द)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Bill voided or order cancelled before completion.
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* Payment Statuses */}
                              <div>
                                <h5 className="font-extrabold uppercase tracking-wider text-[10px] text-slate-400 mb-2">
                                  Customer Payment Statuses (भुगतान की स्थिति)
                                </h5>
                                <div className="space-y-2">
                                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200/80">
                                    <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Paid In Full (पूर्ण भुगतान)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Balance due is ₹0. Full payment received and recorded.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/80">
                                    <div className="font-bold text-amber-900 flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                                      <span>Partially Paid (आंशिक भुगतान)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Part payment received; remaining balance is pending.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200/80">
                                    <div className="font-bold text-rose-900 flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-rose-600" />
                                      <span>Payment Overdue (समयातीत)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Payment due date has passed with an unpaid balance.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-slate-100 border border-slate-200">
                                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-slate-600" />
                                      <span>Unpaid (अदत्त / बकाया)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      No payments recorded yet for this invoice.
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>

                  {printLogs.length > 0 ? (
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase bg-amber-100 text-amber-900 border border-amber-300/80 flex items-center gap-1 shadow-2xs">
                      <Printer className="w-3 h-3 text-amber-700" />
                      <span>Printed {printLogs.length}x</span>
                    </span>
                  ) : (
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200/80 flex items-center gap-1">
                      <Printer className="w-3 h-3 text-emerald-600" />
                      <span>Not Printed</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Customer:</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    {bill.customerName}
                    {hasValidCustomerPhone ? (
                      <a
                        href={`https://api.whatsapp.com/send?phone=${cleanedPhoneDigits.length === 10 ? '91' + cleanedPhoneDigits : cleanedPhoneDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-extrabold border border-emerald-300 transition-all shadow-2xs hover:shadow-xs active:scale-95 no-print"
                        title={`WhatsApp contact verified (${customerPhoneNumber}). Click to launch chat.`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg className="w-3 h-3 fill-emerald-600 shrink-0" viewBox="0 0 24 24">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347z"/>
                          <path d="M12 0C5.373 0 0 5.373 0 12c0 2.119.553 4.11 1.519 5.84L0 24l6.336-1.498C8.01 23.418 9.948 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.82 0-3.532-.486-5.013-1.336l-.359-.205-3.727.882.903-3.633-.23-.365C2.695 15.827 2 13.985 2 12 2s10 4.486 10 10-4.486 10-10 10z"/>
                        </svg>
                        <span>{customerPhoneNumber}</span>
                      </a>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-400 text-[10px] font-medium border border-slate-200 no-print"
                        title="No valid WhatsApp phone number found on file for this customer"
                      >
                        <MessageSquare className="w-2.5 h-2.5 text-slate-400" />
                        <span>No WA</span>
                      </span>
                    )}
                  </span>
                  <span>•</span>
                  <span>Date: {formatDate(bill.date)}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span>Payment Due Date: {formatDate(bill.dueDate)}</span>
                    {daysOverdue > 0 && bill.customerBalanceDue > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black border border-rose-300 no-print animate-pulse"
                        title={`Payment is ${daysOverdue} ${daysOverdue === 1 ? 'day' : 'days'} overdue (${formatCurrency(bill.customerBalanceDue)} outstanding balance due)`}
                      >
                        <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                        <span>{daysOverdue} {daysOverdue === 1 ? 'Day' : 'Days'} Overdue</span>
                      </span>
                    )}
                  </span>
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            {/* Set Payment Due Date Input Control */}
            <div className="relative no-print inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 pl-2.5 pr-1.5 py-1 rounded-xl transition-all shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-extrabold text-slate-700 whitespace-nowrap">
                Due Date:
              </span>
              <input
                type="date"
                value={toInputDateFormat(bill.dueDate)}
                onChange={(e) => handleUpdateDueDate(e.target.value)}
                className="bg-white text-slate-900 text-xs font-bold px-2 py-0.5 rounded-lg border border-slate-300/90 shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                title="Set or modify payment due date"
              />
              {daysOverdue > 0 && bill.customerBalanceDue > 0 && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold border border-rose-200 shrink-0"
                  title={`Payment is ${daysOverdue} ${daysOverdue === 1 ? 'day' : 'days'} overdue!`}
                >
                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                  <span>{daysOverdue}d Overdue</span>
                </span>
              )}
            </div>

            {/* Quick Item Search Bar */}
            <div className="relative no-print inline-flex items-center">
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-3.5 h-3.5" />
              </div>
              <input
                type="text"
                value={itemSearchQuery}
                onChange={(e) => setItemSearchQuery(e.target.value)}
                placeholder="Search items by description or size..."
                className="pl-8 pr-7 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100/80 focus:bg-white text-slate-800 placeholder-slate-400 rounded-xl border border-slate-200/90 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44 sm:w-56 transition-all shadow-2xs"
                title="Filter items in this bill by description, size, micron gauge, or material"
              />
              {itemSearchQuery && (
                <button
                  type="button"
                  onClick={() => setItemSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-2 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Clear item search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Status Update Dropdown Menu */}
            <div className="relative no-print inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 pl-2.5 pr-1.5 py-1 rounded-xl transition-all shadow-2xs">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-xs font-extrabold text-slate-700 whitespace-nowrap">
                Quick Status:
              </span>
              <select
                value={bill.orderStatus}
                onChange={(e) => handleUpdateOrderStatus(e.target.value as OrderStatus)}
                className="bg-white text-slate-900 text-xs font-black px-2.5 py-1 rounded-lg border border-slate-300/90 shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                title="Change order status directly from header"
              >
                <option value="pending">Pending</option>
                <option value="in_production">In Production</option>
                <option value="dispatched">Dispatched</option>
                <option value="delivered">Delivered</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {/* Quick Edit Toggle Switch */}
            <button
              type="button"
              onClick={handleToggleQuickEdit}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                isQuickEditing
                  ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 ring-2 ring-amber-300/80 shadow-amber-200'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/90'
              }`}
              title={isQuickEditing ? 'Exit Quick Edit mode' : 'Toggle Quick Edit mode to edit bill details inline'}
            >
              <Edit3 className={`w-3.5 h-3.5 ${isQuickEditing ? 'text-white' : 'text-amber-600'}`} />
              <span>Quick Edit</span>
              <span
                className={`relative inline-flex items-center h-4 w-7 rounded-full transition-colors duration-200 ease-in-out ${
                  isQuickEditing ? 'bg-amber-900' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block w-3 h-3 transform rounded-full bg-white transition-transform duration-200 ease-in-out ${
                    isQuickEditing ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            {/* Order Workflow Timeline Stepper Toggle Button */}
            <button
              type="button"
              onClick={() => setShowWorkflowTimeline(!showWorkflowTimeline)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                showWorkflowTimeline
                  ? 'bg-purple-600 hover:bg-purple-700 text-white border-purple-700 shadow-purple-200 ring-2 ring-purple-300/80'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200/90'
              }`}
              title="Toggle Order Workflow Timeline visual progress stepper (Pending > In Production > Dispatched > Delivered)"
            >
              <GitCommit className={`w-3.5 h-3.5 ${showWorkflowTimeline ? 'text-white' : 'text-purple-600'}`} />
              <span>Workflow Timeline</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showWorkflowTimeline ? 'rotate-180' : ''}`} />
            </button>

            {/* Copy Bill Data Text Summary Button */}
            <button
              type="button"
              onClick={handleCopyBillData}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                copiedBillData
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-emerald-200'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/90'
              }`}
              title="Copy formatted bill summary (number, items, totals, payment status) to clipboard for quick sharing"
            >
              {copiedBillData ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                  <span>Copied Summary!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-600" />
                  <span>Copy Data</span>
                </>
              )}
            </button>

            {/* View Customer History Button */}
            <button
              type="button"
              onClick={handleViewCustomerHistory}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-slate-800 hover:bg-slate-900 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Navigate to Client Ledgers for ${bill.customerName}`}
            >
              <History className="w-3.5 h-3.5 text-slate-300" />
              <span>View Customer History</span>
            </button>

            {/* Dynamic UPI QR Code Popover Button */}
            <div className="relative inline-block no-print">
              <button
                type="button"
                onClick={() => setShowDynamicUpiQrPopover(!showDynamicUpiQrPopover)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-xs active:scale-95 ${
                  showDynamicUpiQrPopover
                    ? 'bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                }`}
                title={`Generate dynamic UPI QR code for Bill #${bill.billNumber} balance (${formatCurrency(bill.customerBalanceDue)}) using external QR API`}
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-100" />
                <span>Dynamic UPI QR</span>
              </button>

              {showDynamicUpiQrPopover && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-left">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <div>
                      <h4 className="text-xs font-black text-slate-800">Dynamic UPI QR Code</h4>
                      <p className="text-[10px] text-slate-500 font-medium">Bill #{bill.billNumber} • {bill.customerName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowDynamicUpiQrPopover(false)}
                      className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
                      title="Close QR preview"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="bg-emerald-50/70 rounded-xl p-2.5 border border-emerald-100/90 text-center mb-3">
                    <div className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider mb-0.5">Outstanding Balance Due</div>
                    <div className="text-lg font-black text-emerald-700">{formatCurrency(bill.customerBalanceDue)}</div>
                  </div>

                  <div className="flex justify-center mb-2 bg-white p-2 border border-slate-200/90 rounded-xl shadow-2xs">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                        `upi://pay?pa=${encodeURIComponent(getGlobalBankDetails().upiId || upiVpaInput || '')}&pn=${encodeURIComponent(getGlobalBankDetails().accountHolderName || payeeNameInput || 'Jainam ERP')}&am=${bill.customerBalanceDue || 0}&cu=INR&tn=${encodeURIComponent(`Bill #${bill.billNumber}`)}`
                      )}&color=0f172a&bgcolor=ffffff&margin=1`}
                      alt={`UPI Scan & Pay QR Code for ${formatCurrency(bill.customerBalanceDue)}`}
                      className="w-44 h-44 rounded-lg object-contain"
                      loading="eager"
                    />
                  </div>

                  <div className="text-center text-[10px] font-semibold text-slate-500 mb-3">
                    Scan using GPay, PhonePe, Paytm, or any BHIM UPI app
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDynamicUpiQrPopover(false);
                        setShowPaymentQRModal(true);
                      }}
                      className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold text-center transition-all shadow-xs active:scale-95 cursor-pointer"
                    >
                      Full Screen & Print
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Print QR for Payment Button */}
            <button
              type="button"
              onClick={() => setShowPaymentQRModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Generate and print scan-to-pay UPI QR Code for Bill #${bill.billNumber} outstanding balance (${formatCurrency(bill.customerBalanceDue)})`}
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-100" />
              <span>Print QR for Payment</span>
            </button>

            {/* Share to WhatsApp Button */}
            <button
              type="button"
              onClick={handleShareToWhatsAppDirect}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 border border-emerald-500/60"
              title={`Share Bill #${bill.billNumber} details with total amount (${formatCurrency(bill.totalSaleAmount)}), party name (${bill.customerName}), and client ledger link directly to WhatsApp`}
            >
              <svg className="w-3.5 h-3.5 fill-current text-white shrink-0" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347z"/>
                <path d="M12 0C5.373 0 0 5.373 0 12c0 2.119.553 4.11 1.519 5.84L0 24l6.336-1.498C8.01 23.418 9.948 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.82 0-3.532-.486-5.013-1.336l-.359-.205-3.727.882.903-3.633-.23-.365C2.695 15.827 2 13.985 2 12 2s10 4.486 10 10-4.486 10-10 10z"/>
              </svg>
              <span>Share to WhatsApp</span>
            </button>

            {/* Share via Email Button */}
            <button
              type="button"
              onClick={handleShareEmail}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Share Bill #${bill.billNumber} details via email client (mailto)`}
            >
              <Mail className="w-3.5 h-3.5 text-sky-100" />
              <span>Share via Email</span>
            </button>

            {/* Legend Info Icon Toggle Button */}
            <button
              type="button"
              onClick={() => setShowLegendBox(!showLegendBox)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                showLegendBox
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700 shadow-indigo-200 ring-2 ring-indigo-300/80'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200/90'
              }`}
              title="Toggle collapsable status badge legend explaining displayed status colors"
            >
              <Info className={`w-3.5 h-3.5 ${showLegendBox ? 'text-white' : 'text-indigo-600'}`} />
              <span>Legend</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showLegendBox ? 'rotate-180' : ''}`} />
            </button>

            {quickEditSavedToast && (
              <span className="text-xs px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl font-bold animate-in fade-in duration-150">
                Header Saved!
              </span>
            )}

            {/* Dedicated View Audit Trail Button */}
            <button
              type="button"
              onClick={() => setShowAuditTrailModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`View complete chronological, immutable audit trail and change history for Bill #${bill.billNumber}`}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>View Audit Trail</span>
            </button>

            {/* Dedicated Duplicate Bill Button */}
            {onDuplicateBill && (
              <button
                type="button"
                onClick={() => {
                  onDuplicateBill(bill);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
                title="Duplicate this bill to pre-fill a new BillForm"
              >
                <CopyPlus className="w-3.5 h-3.5 text-indigo-100" />
                <span>Duplicate Bill</span>
              </button>
            )}

            {/* Dedicated Edit Bill Button */}
            {onEditBill && (
              <button
                type="button"
                onClick={() => {
                  onEditBill(bill);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-amber-500 hover:bg-amber-600 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
                title="Open full BillForm to edit items, prices, customer details, or taxes"
              >
                <Pencil className="w-4 h-4 text-amber-100" />
                <span>Edit Bill</span>
              </button>
            )}

            {/* Destructive Delete Bill Button */}
            {onDeleteBill && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
                title={`Delete Bill #${bill.billNumber}`}
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Delete Bill</span>
              </button>
            )}

            {/* A4 / A5 Print Format Toggle Switch */}
            <div className="no-print inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 px-2.5 py-1.5 rounded-xl transition-all shadow-2xs">
              <Printer className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-extrabold text-slate-700 whitespace-nowrap">
                Layout:
              </span>
              <button
                type="button"
                onClick={() => handleSetCustomerPrintPreference(customerPrintPreference === 'A4' ? 'A5' : 'A4')}
                className="inline-flex items-center gap-1.5 focus:outline-none cursor-pointer group"
                title={`Current print layout: ${customerPrintPreference}. Click to switch to ${customerPrintPreference === 'A4' ? 'A5' : 'A4'} format.`}
                aria-label="Toggle print layout between A4 and A5"
              >
                <span className={`text-xs font-black transition-colors ${customerPrintPreference === 'A4' ? 'text-indigo-600' : 'text-slate-400'}`}>
                  A4
                </span>
                <span
                  className={`relative inline-flex items-center h-4 w-7 rounded-full transition-colors duration-200 ease-in-out ${
                    customerPrintPreference === 'A5' ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block w-3 h-3 transform rounded-full bg-white transition-transform duration-200 ease-in-out ${
                      customerPrintPreference === 'A5' ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                <span className={`text-xs font-black transition-colors ${customerPrintPreference === 'A5' ? 'text-indigo-600' : 'text-slate-400'}`}>
                  A5
                </span>
              </button>
            </div>

            {/* Dedicated Print Preview Overlay Button */}
            <button
              type="button"
              onClick={() => {
                setAutoPrintRequested(false);
                setIsA5PrintOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black rounded-xl border border-indigo-300 bg-gradient-to-r from-indigo-50 to-blue-50 hover:from-indigo-100 hover:to-blue-100 text-indigo-800 transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Open Dedicated Print Preview Overlay: Toggle between A4 and A5 layouts and preview final invoice before printing (Alt+P)`}
            >
              <Eye className="w-4 h-4 text-indigo-600" />
              <span>Print Preview</span>
              <span className="px-1.5 py-0.2 rounded font-mono text-[10px] font-bold bg-indigo-200/80 text-indigo-900 border border-indigo-300/80">
                {customerPrintPreference}
              </span>
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.2 text-[9px] font-mono rounded border ml-0.5 bg-white text-indigo-700 border-indigo-200">
                Alt+P
              </kbd>
            </button>

            {prefSaveStatus && (
              <span className="text-xs px-2.5 py-1 bg-indigo-100 text-indigo-800 border border-indigo-300 rounded-xl font-bold animate-in fade-in duration-150">
                {prefSaveStatus}
              </span>
            )}

            {/* Quick Print Icon Button */}
            <button
              type="button"
              onClick={() => {
                if (customerPrintPreference === 'A5') {
                  handlePrintReceipt();
                } else {
                  handleNativePrint();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Quick Print: Directly trigger browser print dialog for Bill #${bill.billNumber} (${customerPrintPreference})`}
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>Quick Print</span>
            </button>

            {/* Dedicated Print Bill Button (Opens Print Preview Studio) */}
            <button
              type="button"
              onClick={() => {
                setAutoPrintRequested(false);
                setIsA5PrintOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Preview & Print Bill #${bill.billNumber} (${customerPrintPreference}) - Toggle A4/A5 before sending to printer`}
            >
              <Printer className="w-4 h-4 text-blue-100" />
              <span>Print ({customerPrintPreference})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const customer = parties?.find((p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase());
                generateBillInvoicePdf(bill, customer || undefined);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title="Generate & download clean, standardized Tax Invoice PDF for professional sharing"
            >
              <Download className="w-4 h-4 text-emerald-200" />
              <span>Export to PDF</span>
            </button>

            {/* Share PDF Icon Button */}
            <button
              type="button"
              onClick={handleSharePdf}
              disabled={isSharingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-teal-600 hover:bg-teal-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
              title={`Share Bill #${bill.billNumber} PDF directly via native Web Share API or File System Access API`}
            >
              <Share2 className={`w-4 h-4 text-teal-100 ${isSharingPdf ? 'animate-spin' : ''}`} />
              <span>{isSharingPdf ? 'Preparing PDF...' : 'Share PDF'}</span>
            </button>

            {/* Dedicated Email Invoice PDF Button */}
            <button
              type="button"
              onClick={() => setIsEmailModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Email Tax Invoice #${bill.billNumber} PDF to customer via integrated mail service API or client mailto link`}
            >
              <Mail className="w-4 h-4 text-indigo-100" />
              <span>Email Invoice</span>
              {bill.customerEmail && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
              )}
            </button>

            {sharePdfSuccessToast && (
              <span className="text-xs px-2.5 py-1 bg-teal-100 text-teal-800 border border-teal-300 rounded-xl font-bold animate-in fade-in duration-150">
                PDF Ready / Shared!
              </span>
            )}

            {/* Generate Payment Link Button */}
            <button
              type="button"
              onClick={handleGeneratePaymentLink}
              disabled={isGeneratingPaymentLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
              title={`Generate & copy unique Razorpay/UPI online payment link for Bill #${bill.billNumber} (${formatCurrency(
                bill.customerBalanceDue !== undefined && bill.customerBalanceDue > 0
                  ? bill.customerBalanceDue
                  : bill.totalSaleAmount
              )})`}
            >
              <CreditCard className={`w-4 h-4 text-purple-200 ${isGeneratingPaymentLink ? 'animate-pulse' : ''}`} />
              <span>{isGeneratingPaymentLink ? 'Generating...' : 'Payment Link'}</span>
            </button>

            {copiedPaymentLinkToast && (
              <span className="text-xs px-2.5 py-1 bg-violet-100 text-violet-800 border border-violet-300 rounded-xl font-bold animate-in fade-in duration-150 flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                <span>Link Copied!</span>
              </span>
            )}
            {onDuplicateBill && (
              <button
                onClick={() => {
                  onDuplicateBill(bill);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl transition-colors cursor-pointer"
                title="Duplicate / Reorder this Invoice with a new bill number"
              >
                <Copy className="w-4 h-4 text-purple-700" />
                <span>Duplicate Order</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShareWhatsAppDirect}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 ${
                isOverdue(bill.dueDate, bill.customerBalanceDue)
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 ring-2 ring-emerald-400 border border-emerald-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
              title={`Share Bill #${bill.billNumber} directly via WhatsApp with pre-filled outstanding balance details (${formatCurrency(bill.customerBalanceDue)})`}
            >
              {isOverdue(bill.dueDate, bill.customerBalanceDue) && (
                <Sparkles className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
              )}
              <MessageSquare className="w-4 h-4 text-emerald-100 shrink-0" />
              <span>
                {isOverdue(bill.dueDate, bill.customerBalanceDue)
                  ? 'Recommended Action: WhatsApp'
                  : 'Share via WhatsApp'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopyWhatsAppSummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300/90 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Copy clean, WhatsApp-formatted bill summary text (items, customer, totals, & UPI) to clipboard"
            >
              {copiedWaSummary ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-emerald-800 font-black">Summary Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Copy WhatsApp Summary</span>
                </>
              )}
            </button>
            <button
              onClick={() => setShowWaModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-colors cursor-pointer shadow-2xs"
              title={`Generate pre-filled WhatsApp Business API reminder link for Bill #${bill.billNumber}`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp Reminder</span>
            </button>
            <button
              onClick={() => setShowPaymentQRModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 border border-emerald-500"
              title={`Generate dynamic NPCI UPI payment QR code for Bill #${bill.billNumber} outstanding balance (${formatCurrency(bill.customerBalanceDue || bill.totalSaleAmount)})`}
            >
              <QrCode className="w-4 h-4 text-emerald-200" />
              <span>Generate UPI Payment QR</span>
            </button>
            <button
              onClick={() => setShowAuditTrailModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Open dedicated modal window showing chronological, immutable history of all changes made to this bill"
            >
              <History className="w-4 h-4 text-emerald-400" />
              <span>View Audit Trail</span>
            </button>
            <button
              onClick={() => {
                if (bill) {
                  setPaymentWaPhone(bill.customerWhatsapp || bill.customerPhone || '');
                }
                setShowPaymentLinkModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title={`Generate UPI payment deep-link for Bill #${bill.billNumber} balance (${formatCurrency(bill.customerBalanceDue)})`}
            >
              <QrCode className="w-4 h-4 text-indigo-200" />
              <span>Generate Payment Link</span>
            </button>
            <button
              onClick={() => setShowEwayModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 rounded-xl transition-colors cursor-pointer"
              title="Generate E-Way Bill Govt Payload & Transport Slip"
            >
              <Truck className="w-4 h-4 text-amber-600" />
              <span>E-Way Bill</span>
            </button>
            <button
              onClick={() => setShowPrintReceiptModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-teal-600 hover:bg-teal-500 text-white rounded-xl transition-all cursor-pointer shadow-xs hover:shadow-sm"
              title="Generate clean simplified receipt view suppressing all buttons and navigation elements"
            >
              <ReceiptText className="w-4 h-4 text-teal-200" />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Collapsible Order Workflow Timeline Visual Progress Stepper */}
          <AnimatePresence>
            {showWorkflowTimeline && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden workflow-timeline-stepper w-full no-print"
              >
                <div className="bg-gradient-to-r from-purple-50/90 via-indigo-50/70 to-slate-50/90 border border-purple-200/80 p-3.5 rounded-2xl space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-purple-200/60 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1 bg-purple-600 text-white rounded-md">
                        <GitCommit className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="font-extrabold uppercase tracking-wider text-[11px] text-purple-950 block">
                          Order Workflow Progress Timeline
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Click any stage below to update order status instantly
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowWorkflowTimeline(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
                      title="Close timeline"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Stepper Pipeline Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { key: 'pending' as OrderStatus, stepNum: 1, label: 'Pending', desc: 'Order logged & awaiting' },
                      { key: 'in_production' as OrderStatus, stepNum: 2, label: 'In Production', desc: 'Job card / production' },
                      { key: 'dispatched' as OrderStatus, stepNum: 3, label: 'Dispatched', desc: 'Out for delivery' },
                      { key: 'delivered' as OrderStatus, stepNum: 4, label: 'Delivered', desc: 'Order delivered & complete' },
                    ].map((step, idx) => {
                      const orderMap: Record<string, number> = {
                        pending: 0,
                        in_production: 1,
                        dispatched: 2,
                        delivered: 3,
                        completed: 3,
                        cancelled: -1,
                      };
                      const currentIdx = orderMap[bill.orderStatus] ?? 0;
                      const stepIdx = step.stepNum - 1;
                      const isCompleted = currentIdx > stepIdx && bill.orderStatus !== 'cancelled';
                      const isActive = (currentIdx === stepIdx || (bill.orderStatus === 'completed' && step.key === 'delivered')) && bill.orderStatus !== 'cancelled';
                      const isCancelled = bill.orderStatus === 'cancelled';

                      return (
                        <button
                          key={step.key}
                          type="button"
                          onClick={() => handleUpdateOrderStatus(step.key)}
                          className={`relative text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group active:scale-95 ${
                            isActive
                              ? 'bg-white border-purple-500 shadow-md ring-2 ring-purple-300'
                              : isCompleted
                              ? 'bg-emerald-50/80 border-emerald-300 hover:bg-emerald-100/80'
                              : isCancelled
                              ? 'bg-rose-50/60 border-rose-200'
                              : 'bg-white/80 border-slate-200 hover:bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-extrabold transition-colors ${
                                isActive
                                  ? 'bg-purple-600 text-white shadow-xs'
                                  : isCompleted
                                  ? 'bg-emerald-600 text-white'
                                  : isCancelled
                                  ? 'bg-rose-200 text-rose-800'
                                  : 'bg-slate-200 text-slate-600 group-hover:bg-purple-100 group-hover:text-purple-700'
                              }`}
                            >
                              {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : step.stepNum}
                            </span>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 font-extrabold text-[9px]">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse" />
                                Current
                              </span>
                            )}
                          </div>

                          <div>
                            <span
                              className={`font-extrabold text-xs block ${
                                isActive
                                  ? 'text-purple-950'
                                  : isCompleted
                                  ? 'text-emerald-950'
                                  : 'text-slate-800'
                              }`}
                            >
                              {step.label}
                            </span>
                            <span className="text-[10px] text-slate-500 line-clamp-1 block font-medium">
                              {step.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Collapsible Status Badge Legend Box */}
          <AnimatePresence>
            {showLegendBox && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden status-badge-legend-bar w-full no-print"
              >
                <div className="bg-slate-50/90 border border-slate-200/80 p-3 rounded-2xl space-y-2 text-xs text-slate-700 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="p-1 bg-indigo-100 text-indigo-700 rounded-md">
                        <Info className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-800">
                        Status Badge & Color Legend
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLegendBox(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
                      title="Close legend"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-extrabold border border-emerald-300/80 text-[10px]" title="Green indicates paid invoices or completed delivery orders">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Green = Paid / Completed</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-900 font-extrabold border border-indigo-300/80 text-[10px]" title="Indigo indicates active production or orders in-transit">
                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                      <span>Indigo = In Progress</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-extrabold border border-amber-300/80 text-[10px]" title="Amber indicates partially paid balances or pending orders">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span>Amber = Partial / Pending</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 font-extrabold border border-rose-300/80 text-[10px]" title="Rose indicates overdue unpaid customer invoices">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      <span>Rose = Overdue</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-extrabold border border-slate-300/80 text-[10px]" title="Gray indicates unpaid invoices or cancelled orders">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      <span>Gray = Unpaid / Cancelled</span>
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
    </>
  );
};
