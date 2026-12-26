import React from 'react';
import { AlertTriangle, CheckCircle2, CheckSquare, Clock, Copy, ExternalLink, Factory, FileSpreadsheet, Flame, MessageSquare, PhoneCall, Send, Sparkles, X } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { type Party } from '../../types';

export interface FollowUpTableProps {
  activeSubTab: any;
  activeTemplateId: any;
  autoCleanupToast: any;
  copiedId: any;
  copyToClipboard: any;
  customerUnpaidBills: any;
  formatPhoneForWhatsApp: any;
  generateCustomerReminderText: any;
  generateMfgInquiryText: any;
  getDaysOverdue: any;
  getPartyPhone: any;
  handleRunCleanup: any;
  handleSelectAll: any;
  onOpenBulkWhatsApp: any;
  overdue30Bills: any;
  overdue7Bills: any;
  parties: any;
  pendingMfgBills: any;
  selectedBillIds: any;
  setActiveSubTab: any;
  setActiveTemplateId: any;
  setAutoCleanupToast: any;
  setAutoFollowupEnabled: any;
  setIsStatementModalOpen: any;
  setSelectedBillIds: any;
  setShowBatchModal: any;
  setShowCleanupBanner: any;
  setStatementParty: any;
  showCleanupBanner: any;
  staleProductionOrders: any;
  toggleSelectBill: any;
  totalOverdue30Amount: any;
  totalOverdue7Amount: any;
  totalSelectedBalance: any;
}

export const FollowUpTable: React.FC<FollowUpTableProps> = ({ activeSubTab, activeTemplateId, autoCleanupToast, copiedId, copyToClipboard, customerUnpaidBills, formatPhoneForWhatsApp, generateCustomerReminderText, generateMfgInquiryText, getDaysOverdue, getPartyPhone, handleRunCleanup, handleSelectAll, onOpenBulkWhatsApp, overdue30Bills, overdue7Bills, parties, pendingMfgBills, selectedBillIds, setActiveSubTab, setActiveTemplateId, setAutoCleanupToast, setAutoFollowupEnabled, setIsStatementModalOpen, setSelectedBillIds, setShowBatchModal, setShowCleanupBanner, setStatementParty, showCleanupBanner, staleProductionOrders, toggleSelectBill, totalOverdue30Amount, totalOverdue7Amount, totalSelectedBalance }) => {
  return (
    <>
      {activeSubTab === 'customer_payments' && (
        <div className="space-y-4">
          {/* Urgent Overdue (>30 Days) Spotlight Alert Banner */}
          {overdue30Bills.length > 0 && (
            <div className="bg-gradient-to-r from-rose-950 via-slate-900 to-rose-900 text-white rounded-2xl p-4 shadow-sm border border-rose-500/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/40 shrink-0">
                  <Flame className="w-5 h-5 animate-pulse text-rose-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-black text-white">
                      🚨 {overdue30Bills.length} Invoices are Over 30 Days Overdue ({formatCurrency(totalOverdue30Amount)})
                    </h4>
                    <span className="px-2 py-0.5 text-[10px] font-black bg-rose-600 text-white rounded-full">
                      Immediate Action Required
                    </span>
                  </div>
                  <p className="text-xs text-rose-200 mt-0.5">
                    Critical credit risk. Automatically generate formal escalation WhatsApp reminders with 1-click WhatsApp Web launch.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('urgent_overdue_30')}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer w-full md:w-auto shrink-0"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Open Urgent Reminders Hub ({overdue30Bills.length})</span>
                </button>
              </div>
            </div>
          )}
          {/* >7 DAYS OVERDUE AUTOMATED WHATSAPP TEMPLATES BANNER */}
          <div className="bg-gradient-to-r from-emerald-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-md border border-emerald-500/30 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-2xl border border-emerald-500/30 shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-white tracking-tight">
                      Automated WhatsApp Follow-Up Engine (&gt;7 Days Overdue)
                    </h3>
                    <span className="px-2.5 py-0.5 text-xs font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded-full">
                      {overdue7Bills.length} Invoices &gt;7 Days Overdue
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Select a high-conversion automated template to send personalized WhatsApp reminders to customers past their 7-day credit period.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const overdue7Ids = overdue7Bills.map((b) => b.id);
                    setSelectedBillIds(overdue7Ids);
                  }}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-extrabold rounded-xl border border-slate-700 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                  <span>Select All &gt;7d ({overdue7Bills.length})</span>
                </button>

                <button
                  type="button"
                  disabled={overdue7Bills.length === 0}
                  onClick={() => {
                    const overdue7Ids = overdue7Bills.map((b) => b.id);
                    if (onOpenBulkWhatsApp) {
                      onOpenBulkWhatsApp(overdue7Ids);
                    } else {
                      setSelectedBillIds(overdue7Ids);
                      setShowBatchModal(true);
                    }
                  }}
                  className={`px-4 py-2 text-xs font-black rounded-xl transition-all shadow-md flex items-center gap-2 ${
                    overdue7Bills.length > 0
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  <span>Send WhatsApp to All &gt;7 Days Overdue ({overdue7Bills.length})</span>
                </button>
              </div>
            </div>

            {/* Template Chooser Bar */}
            <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-emerald-400 uppercase text-[11px] tracking-wider">
                  Select Automated Template:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTemplateId('auto_followup_3d');
                      setAutoFollowupEnabled(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'auto_followup_3d'
                        ? 'bg-amber-400 text-slate-950 shadow-xs ring-2 ring-amber-300'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>⚡ Auto Follow-up (&gt;3d)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('formal_7d')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'formal_7d'
                        ? 'bg-emerald-500 text-slate-950 shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>📋 Formal Notice (&gt;7 Days)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('urgent_escalation')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'urgent_escalation'
                        ? 'bg-rose-500 text-white shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>🚨 Urgent Escalation Notice</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('friendly_upi')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'friendly_upi'
                        ? 'bg-indigo-500 text-white shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>📲 Quick UPI Reminder</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('standard')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'standard'
                        ? 'bg-slate-200 text-slate-900 shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>📝 Standard Reminder</span>
                  </button>
                </div>
              </div>

              <div className="text-[11px] font-mono text-emerald-300/80">
                &gt;7d Total Due: <strong className="text-white">{formatCurrency(totalOverdue7Amount)}</strong>
              </div>
            </div>
          </div>

          {customerUnpaidBills.length > 0 && (
            <div className="bg-emerald-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm border border-emerald-800">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="flex items-center gap-2 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-emerald-100 rounded-xl text-xs font-bold transition-colors cursor-pointer border border-emerald-700"
                >
                  <input
                    type="checkbox"
                    checked={
                      customerUnpaidBills.length > 0 &&
                      selectedBillIds.length === customerUnpaidBills.length
                    }
                    onChange={handleSelectAll}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                  <span>Select All ({customerUnpaidBills.length})</span>
                </button>
                <div className="text-xs">
                  <span className="font-extrabold text-white">
                    {selectedBillIds.length} Selected
                  </span>
                  {selectedBillIds.length > 0 && (
                    <span className="text-emerald-200 ml-2 font-medium">
                      (Total Overdue: {formatCurrency(totalSelectedBalance)})
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={selectedBillIds.length === 0}
                onClick={() => {
                  if (onOpenBulkWhatsApp) {
                    onOpenBulkWhatsApp(selectedBillIds);
                  } else {
                    setShowBatchModal(true);
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shadow-xs ${
                  selectedBillIds.length > 0
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                    : 'bg-emerald-950 text-emerald-700 cursor-not-allowed border border-emerald-800'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>Send Bulk WhatsApp Reminders ({selectedBillIds.length})</span>
              </button>
            </div>
          )}

          {customerUnpaidBills.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">No Outstanding Payment Follow-ups!</h3>
              <p className="text-xs text-slate-500">All customer invoices in this view are fully settled.</p>
            </div>
          ) : (
            customerUnpaidBills.map((b) => {
              const days = getDaysOverdue(b.dueDate);
              const phone = getPartyPhone(b.customerName);
              const waPhone = formatPhoneForWhatsApp(phone);
              const reminderText = generateCustomerReminderText(b);
              const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(reminderText)}`;
              const isSelected = selectedBillIds.includes(b.id);

              return (
                <div
                  key={b.id}
                  className={`bg-white rounded-2xl border p-5 shadow-xs transition-colors space-y-4 ${
                    isSelected
                      ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/10'
                      : 'border-slate-200/80 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectBill(b.id)}
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0 mt-1"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-slate-900 text-base">{b.customerName}</span>
                          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                            Bill #{b.billNumber}
                          </span>
                        {days > 7 ? (
                          <span className="text-xs font-black text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> {days} Days Overdue (&gt;7d Urgent)
                          </span>
                        ) : days > 0 ? (
                          <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-rose-200">
                            <Clock className="w-3 h-3" /> {days} Days Overdue
                          </span>
                        ) : days === 0 ? (
                          <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            Due Today
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                            Upcoming
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                        <span>Invoice Date: {formatDate(b.date)}</span>
                        <span>•</span>
                        <span>Due Date: {formatDate(b.dueDate)}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1.5 font-bold text-slate-700">
                          <PhoneCall className="w-3 h-3 text-slate-400" />
                          <span>{phone}</span>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 rounded-md shadow-2xs transition-all cursor-pointer ml-1"
                            title="Open pre-filled WhatsApp pending balance reminder draft"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-500">Balance Due</div>
                    <div className="text-xl font-extrabold text-rose-600">
                      {formatCurrency(b.customerBalanceDue)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Total Sale: {formatCurrency(b.totalSaleAmount)}
                    </div>
                  </div>
                </div>

                  {/* Pre-written WhatsApp Message Preview Box */}
                  <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-emerald-900 font-bold flex-wrap gap-2">
                      <span className="flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          Auto-Generated WhatsApp Message (
                          {activeTemplateId === 'auto_followup_3d'
                            ? 'Auto-Followup >3d Notice'
                            : activeTemplateId === 'formal_7d'
                            ? 'Formal >7d Notice'
                            : activeTemplateId === 'urgent_escalation'
                            ? 'Urgent Escalation'
                            : activeTemplateId === 'friendly_upi'
                            ? 'Quick UPI Reminder'
                            : 'Standard'}
                          )
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        {days > 7 && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 bg-rose-100 text-rose-900 border border-rose-300 rounded-md">
                            ⚡ &gt;7d Automated Template
                          </span>
                        )}
                        <span className="text-[11px] text-emerald-700">Ready to Send</span>
                      </div>
                    </div>

                    <pre className="text-xs font-sans text-slate-800 whitespace-pre-wrap bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs leading-relaxed max-h-36 overflow-y-auto">
                      {reminderText}
                    </pre>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => {
                          const matchedParty = parties.find((p) => p.name.toLowerCase() === b.customerName.toLowerCase()) || {
                            id: b.customerId,
                            name: b.customerName,
                            type: 'customer',
                            phone,
                            preferredPaymentMode: 'bank_transfer',
                            taxPreference: 'gst',
                          };
                          setStatementParty(matchedParty as Party);
                          setIsStatementModalOpen(true);
                        }}
                        className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>View Attachment Table Format</span>
                      </button>

                      <button
                        onClick={() => copyToClipboard(reminderText, b.id)}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>{copiedId === b.id ? 'Copied!' : 'Copy Text'}</span>
                      </button>

                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send via WhatsApp</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUBTAB 2: MANUFACTURER PENDING ORDERS */}
      {activeSubTab === 'mfg_orders' && (
        <div className="space-y-4">
          {/* Toast Notification for Cleanup */}
          {autoCleanupToast && (
            <div className="bg-emerald-950 text-emerald-200 border border-emerald-500/80 p-4 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{autoCleanupToast}</span>
              </div>
              <button
                type="button"
                onClick={() => setAutoCleanupToast(null)}
                className="text-emerald-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STALE ORDER AUTO-CLEANUP HELPER BANNER */}
          {staleProductionOrders.length > 0 && showCleanupBanner && (
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 border border-amber-500/40 shadow-xl space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-700/80">
                <div className="flex items-start gap-3">
                  <div className="p-3 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-2xl shrink-0">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-white flex items-center gap-2">
                        <span>Auto-Cleanup Helper Active</span>
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        14+ Days Fully Paid
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-black border border-emerald-500/30">
                        {staleProductionOrders.length} Order{staleProductionOrders.length > 1 ? 's' : ''} Ready for Cleanup
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Found {staleProductionOrders.length} order(s) currently marked as <code className="text-amber-300 font-mono bg-slate-800 px-1.5 py-0.5 rounded">in_production</code> whose associated bills have been fully paid for over 14 days. Move them to <code className="text-emerald-300 font-mono bg-slate-800 px-1.5 py-0.5 rounded">completed</code> status to reduce clutter in your FollowUpHub.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRunCleanup()}
                    className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 text-xs font-black rounded-xl transition-all shadow-lg cursor-pointer flex items-center gap-2 hover:scale-[1.02]"
                  >
                    <Sparkles className="w-4 h-4 fill-slate-950" />
                    <span>Move All {staleProductionOrders.length} to 'Completed'</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCleanupBanner(false)}
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                    title="Dismiss cleanup banner"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Stale Items Preview Grid */}
              <div className="bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Eligible Orders for Auto-Completion ({staleProductionOrders.length}):</span>
                  <span className="text-slate-400 text-[10px] lowercase">paid threshold &ge; 14 days</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto pr-1">
                  {staleProductionOrders.map((item) => (
                    <div
                      key={item.bill.id}
                      className="p-3 bg-slate-900 border border-slate-700/80 rounded-xl flex items-center justify-between gap-2 text-xs hover:border-amber-500/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-white truncate">{item.bill.customerName}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>Bill #{item.bill.billNumber}</span>
                          <span>•</span>
                          <span className="text-emerald-400 font-bold">Paid {item.daysPaid}d ago</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRunCleanup([item.bill.id])}
                        className="px-2.5 py-1 text-[10px] font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Move this bill to Completed"
                      >
                        Complete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {pendingMfgBills.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-indigo-500 mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">No Pending Manufacturer Production Orders!</h3>
              <p className="text-xs text-slate-500">All purchase orders are dispatched or completed.</p>
            </div>
          ) : (
            pendingMfgBills.map((b) => {
              const phone = getPartyPhone(b.manufacturerName);
              const waPhone = formatPhoneForWhatsApp(phone);
              const inquiryText = generateMfgInquiryText(b);
              const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(inquiryText)}`;
              const staleMatch = staleProductionOrders.find((s) => s.bill.id === b.id);

              return (
                <div
                  key={b.id}
                  className={`bg-white rounded-2xl border p-5 shadow-xs transition-colors space-y-4 ${
                    staleMatch ? 'border-amber-300 ring-2 ring-amber-400/30' : 'border-slate-200/80 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-slate-900 text-base">{b.manufacturerName}</span>
                        <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-100">
                          Bill #{b.billNumber}
                        </span>
                        <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 uppercase">
                          Status: {b.orderStatus.replace('_', ' ')}
                        </span>
                        {staleMatch && (
                          <span className="text-xs font-extrabold text-amber-950 bg-amber-200 border border-amber-400 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                            <Sparkles className="w-3.5 h-3.5 text-amber-800" /> Fully Paid {staleMatch.daysPaid}d ago (14d Auto-Cleanable)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                        <span>Customer Order: <strong className="text-slate-800">{b.customerName}</strong></span>
                        <span>•</span>
                        <span>Target Date: {formatDate(b.dueDate)}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1.5 font-bold text-slate-700">
                          <PhoneCall className="w-3 h-3 text-slate-400" />
                          <span>{phone}</span>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-0.5 rounded-md shadow-2xs transition-all cursor-pointer ml-1"
                            title="Open pre-filled WhatsApp order inquiry draft"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-500">Mfg Total Cost</div>
                      <div className="text-xl font-extrabold text-purple-800">
                        {formatCurrency(b.totalCostAmount)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Paid: {formatCurrency(b.manufacturerPaidAmount)}
                      </div>
                    </div>
                  </div>

                  {/* Pre-written Manufacturer WhatsApp Inquiry Box */}
                  <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-indigo-900 font-bold">
                      <span className="flex items-center gap-1.5">
                        <Factory className="w-3.5 h-3.5 text-indigo-600" />
                        Auto-Generated Manufacturer Dispatch Inquiry Message
                      </span>
                      <span className="text-[11px] text-indigo-700">Ready to Send</span>
                    </div>

                    <pre className="text-xs font-sans text-slate-800 whitespace-pre-wrap bg-white p-3 rounded-lg border border-indigo-100 shadow-2xs leading-relaxed max-h-36 overflow-y-auto">
                      {inquiryText}
                    </pre>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {staleMatch && (
                        <button
                          type="button"
                          onClick={() => handleRunCleanup([b.id])}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                          title="Auto-Clean: Move order to Completed status"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                          <span>Auto-Complete Order</span>
                        </button>
                      )}

                      <button
                        onClick={() => copyToClipboard(inquiryText, b.id)}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>{copiedId === b.id ? 'Copied!' : 'Copy Text'}</span>
                      </button>

                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Inquire on WhatsApp</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </>
  );
};
