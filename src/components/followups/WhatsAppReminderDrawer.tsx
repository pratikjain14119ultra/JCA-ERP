import React from 'react';
import { Check, CheckCircle2, ChevronUp, Clock, Copy, Edit3, ExternalLink, Eye, Flame, MessageSquare, Send, Zap } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';

export interface WhatsAppReminderDrawerProps {
  section: 'urgent_tab' | 'batch_modal';
  activeSubTab?: any;
  copiedId?: any;
  copyToClipboard?: any;
  editingDraftId?: any;
  expandedUrgentBillId?: any;
  filteredUrgent30Bills?: any;
  formatPhoneForWhatsApp?: any;
  generateCustomerReminderText?: any;
  generateUrgent30ReminderText?: any;
  getDaysOverdue?: any;
  getPartyPhone?: any;
  handleOpenWhatsAppWeb?: any;
  handleToggleTriggeredStatus?: any;
  handleTriggerNextPending?: any;
  onOpenBulkWhatsApp?: any;
  overdue30Bills?: any;
  selectedBillsList?: any;
  sentBatchIds?: any;
  setEditingDraftId?: any;
  setExpandedUrgentBillId?: any;
  setLocationFilter?: any;
  setSearchQuery?: any;
  setSentBatchIds?: any;
  setShowBatchModal?: any;
  setSingleClickSuccessToast?: any;
  setUrgentMessageDrafts?: any;
  setUrgentStatusFilter?: any;
  setWaTargetMode?: any;
  showBatchModal?: any;
  totalOverdue30Amount?: any;
  totalSelectedBalance?: any;
  triggeredWaBillIds?: any;
  urgentMessageDrafts?: any;
  urgentStatusFilter?: any;
  waTargetMode?: any;
}

export const WhatsAppReminderDrawer: React.FC<WhatsAppReminderDrawerProps> = ({ section, activeSubTab, copiedId, copyToClipboard, editingDraftId, expandedUrgentBillId, filteredUrgent30Bills, formatPhoneForWhatsApp, generateCustomerReminderText, generateUrgent30ReminderText, getDaysOverdue, getPartyPhone, handleOpenWhatsAppWeb, handleToggleTriggeredStatus, handleTriggerNextPending, onOpenBulkWhatsApp, overdue30Bills, selectedBillsList, sentBatchIds, setEditingDraftId, setExpandedUrgentBillId, setLocationFilter, setSearchQuery, setSentBatchIds, setShowBatchModal, setSingleClickSuccessToast, setUrgentMessageDrafts, setUrgentStatusFilter, setWaTargetMode, showBatchModal, totalOverdue30Amount, totalSelectedBalance, triggeredWaBillIds, urgentMessageDrafts, urgentStatusFilter, waTargetMode }) => {
  return (
    <>
{section === 'urgent_tab' && (
  <>
      {activeSubTab === 'urgent_overdue_30' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Header Action & Automation Banner */}
          <div className="bg-gradient-to-r from-rose-950 via-slate-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-rose-600/40 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="p-3.5 bg-rose-600/30 text-rose-400 rounded-2xl border border-rose-500/40 shrink-0">
                  <Flame className="w-7 h-7 animate-pulse text-rose-500" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
                      <span>Urgent WhatsApp Escalation Engine</span>
                      <span className="px-2 py-0.5 text-xs font-black bg-rose-600 text-white rounded-md uppercase tracking-wider">
                        &gt;30 Days Overdue
                      </span>
                    </h3>
                  </div>
                  <p className="text-xs text-rose-200/90 mt-1 max-w-2xl leading-relaxed">
                    Auto-compiles formal trade escalation notices with itemized invoice breakdown, bank wire &amp; UPI coordinates.
                    Single-click trigger automatically launches WhatsApp Web with pre-filled customer message.
                  </p>
                </div>
              </div>

              {/* Quick Launch & Target Mode Selector */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                {/* Target Mode Toggle */}
                <div className="bg-slate-900/90 border border-slate-700/80 p-1 rounded-xl flex items-center text-xs">
                  <button
                    type="button"
                    onClick={() => setWaTargetMode('web')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      waTargetMode === 'web'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Opens directly in web.whatsapp.com for desktop browser users"
                  >
                    WhatsApp Web
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaTargetMode('direct')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      waTargetMode === 'direct'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Opens via wa.me protocol (prompts to open Desktop App or mobile)"
                  >
                    wa.me Protocol
                  </button>
                </div>

                {/* Single-Click Trigger Next Button */}
                <button
                  type="button"
                  id="trigger-next-whatsapp-web-btn"
                  onClick={handleTriggerNextPending}
                  disabled={filteredUrgent30Bills.length === 0}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 ring-2 ring-emerald-500/30"
                  title="Single-click trigger: Automatically open WhatsApp Web for the next pending overdue bill"
                >
                  <Zap className="w-4 h-4 text-emerald-200 fill-emerald-200" />
                  <span>Single-Click: Open Next in {waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'}</span>
                </button>
              </div>
            </div>

            {/* Metrics & Progress Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-rose-500/20 text-xs">
              <div className="bg-slate-900/70 p-3 rounded-xl border border-rose-500/20">
                <span className="text-slate-400 text-[11px] font-semibold block">Total Critical Invoices</span>
                <span className="text-lg font-black text-white">{overdue30Bills.length} Bills</span>
                <span className="text-[10px] text-rose-400 font-bold block mt-0.5">Exceeding 30 days credit</span>
              </div>
              <div className="bg-slate-900/70 p-3 rounded-xl border border-rose-500/20">
                <span className="text-slate-400 text-[11px] font-semibold block">Total Critical Receivables</span>
                <span className="text-lg font-black text-rose-400">{formatCurrency(totalOverdue30Amount)}</span>
                <span className="text-[10px] text-slate-400 font-medium block mt-0.5">High-priority recovery pool</span>
              </div>
              <div className="bg-slate-900/70 p-3 rounded-xl border border-rose-500/20 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-[11px] font-semibold">Session Trigger Progress</span>
                    <span className="font-extrabold text-emerald-400">
                      {Object.keys(triggeredWaBillIds).length} of {overdue30Bills.length} Sent
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 mt-2 overflow-hidden border border-slate-700">
                    <div
                      className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${overdue30Bills.length > 0 ? (Object.keys(triggeredWaBillIds).length / overdue30Bills.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                  <span>Pending: {Math.max(0, overdue30Bills.length - Object.keys(triggeredWaBillIds).length)}</span>
                  {onOpenBulkWhatsApp && overdue30Bills.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenBulkWhatsApp(overdue30Bills.map((b) => b.id))}
                      className="text-emerald-400 hover:text-emerald-300 underline font-bold cursor-pointer"
                    >
                      Bulk WhatsApp Queue →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Filter & Status Sub-bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="font-bold text-slate-700">Filter Reminders:</span>
              <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setUrgentStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    urgentStatusFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({overdue30Bills.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentStatusFilter('pending')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    urgentStatusFilter === 'pending'
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pending ({overdue30Bills.filter((b) => !triggeredWaBillIds[b.id]).length})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentStatusFilter('triggered')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    urgentStatusFilter === 'triggered'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Triggered ({overdue30Bills.filter((b) => triggeredWaBillIds[b.id]).length})
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <span className="text-slate-500 font-medium">
                Showing <strong>{filteredUrgent30Bills.length}</strong> overdue reminders
              </span>
              {filteredUrgent30Bills.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allText = filteredUrgent30Bills
                      .map((b) => {
                        const rawPhone = b.customerWhatsapp || getPartyPhone(b.customerName);
                        return `• ${b.customerName} (${rawPhone}) - Bill #${b.billNumber}: ${formatCurrency(b.customerBalanceDue)} (${getDaysOverdue(b.dueDate)}d overdue)`;
                      })
                      .join('\n');
                    navigator.clipboard.writeText(allText);
                    setSingleClickSuccessToast(`Copied summary of ${filteredUrgent30Bills.length} urgent bills to clipboard!`);
                    setTimeout(() => setSingleClickSuccessToast(null), 3000);
                  }}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                  title="Copy concise list of all urgent overdue customers and balances"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy List</span>
                </button>
              )}
            </div>
          </div>

          {/* List of Automatically Generated Urgent Reminders */}
          {filteredUrgent30Bills.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-base font-extrabold text-slate-900">
                {overdue30Bills.length === 0
                  ? 'No Invoices Over 30 Days Overdue!'
                  : 'No Reminders Match Current Filters'}
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                {overdue30Bills.length === 0
                  ? 'Outstanding receivables are under control. All active customer invoices are within acceptable payment aging.'
                  : 'Try adjusting the search query, location filter, or switching between Pending/Triggered tabs.'}
              </p>
              {overdue30Bills.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setUrgentStatusFilter('all');
                    setSearchQuery('');
                    setLocationFilter('all');
                  }}
                  className="mt-4 px-4 py-2 bg-slate-900 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredUrgent30Bills.map((b) => {
                const days = getDaysOverdue(b.dueDate);
                const rawPhone = b.customerWhatsapp || getPartyPhone(b.customerName);
                const cleanPhone = formatPhoneForWhatsApp(rawPhone);
                const isTriggered = !!triggeredWaBillIds[b.id];
                const triggeredTime = triggeredWaBillIds[b.id];
                const reminderText = urgentMessageDrafts[b.id] || generateUrgent30ReminderText(b);
                const isExpanded = expandedUrgentBillId === b.id;
                const isEditing = editingDraftId === b.id;

                return (
                  <div
                    key={b.id}
                    className={`bg-white rounded-2xl border transition-all p-5 shadow-xs ${
                      isTriggered
                        ? 'border-emerald-300/80 bg-emerald-50/20'
                        : 'border-rose-200 hover:border-rose-400'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                      {/* Left: Customer & Invoice Details */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="text-base font-black text-slate-900 tracking-tight">
                            {b.customerName}
                          </h4>
                          {b.customerCity && (
                            <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                              📍 {b.customerCity}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white shadow-2xs">
                            <Flame className="w-3.5 h-3.5 text-rose-200 animate-pulse" />
                            <span>{days} Days Overdue</span>
                          </span>

                          {isTriggered ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Opened at {triggeredTime}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Action Pending</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap">
                          <span>
                            Bill: <strong className="text-slate-900 font-mono">#{b.billNumber}</strong>
                          </span>
                          <span>•</span>
                          <span>Bill Date: {formatDate(b.date)}</span>
                          <span>•</span>
                          <span>
                            Due Date:{' '}
                            <strong className="text-rose-700 font-semibold">{formatDate(b.dueDate)}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            WhatsApp Phone:{' '}
                            <strong className="text-emerald-700 font-mono">+{cleanPhone}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Middle: Financials */}
                      <div className="flex items-center gap-6 shrink-0 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80">
                        <div>
                          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                            Invoice Total
                          </span>
                          <span className="text-xs font-bold text-slate-700">
                            {formatCurrency(b.totalSaleAmount)}
                          </span>
                        </div>
                        <div className="border-l border-slate-200 pl-4">
                          <span className="text-[10px] text-rose-700 font-bold uppercase tracking-wider block flex items-center gap-1">
                            <span>Balance Due</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-ping" />
                          </span>
                          <span className="text-base font-black text-rose-700">
                            {formatCurrency(b.customerBalanceDue)}
                          </span>
                        </div>
                      </div>

                      {/* Right: Single-Click WhatsApp Web Trigger Action */}
                      <div className="flex items-center gap-2 w-full lg:w-auto justify-end">
                        <button
                          type="button"
                          onClick={(e) => handleOpenWhatsAppWeb(b, e)}
                          id={`trigger-wa-web-btn-${b.id}`}
                          className={`w-full lg:w-auto px-5 py-2.5 font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 text-white ${
                            isTriggered
                              ? 'bg-emerald-700 hover:bg-emerald-600 ring-2 ring-emerald-400/50'
                              : 'bg-emerald-600 hover:bg-emerald-500 ring-2 ring-emerald-500/30 shadow-emerald-900/20'
                          }`}
                          title={`Single-click trigger: Open ${waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'} directly for #${b.billNumber}`}
                        >
                          <Send className="w-4 h-4 text-emerald-100" />
                          <span>
                            {isTriggered
                              ? `Re-open in ${waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'}`
                              : `⚡ Open in ${waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'}`}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedUrgentBillId(isExpanded ? null : b.id)}
                          className="p-2.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer border border-slate-200 shrink-0"
                          title="Preview or edit generated WhatsApp message text"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Auto-Generated Message Preview & Editor */}
                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-200 text-xs space-y-3 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-700 flex items-center gap-1.5">
                            <MessageSquare className="w-4 h-4 text-emerald-600" />
                            <span>Auto-Generated WhatsApp Reminder Text (Ready to Send):</span>
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(reminderText);
                                copyToClipboard(reminderText, `msg-${b.id}`);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === `msg-${b.id}` ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-700">Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Copy Text</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingDraftId(isEditing ? null : b.id)}
                              className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                              <span>{isEditing ? 'Done Editing' : 'Customize Draft'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleToggleTriggeredStatus(b.id, e)}
                              className="px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                            >
                              {isTriggered ? 'Mark as Unsent' : 'Mark as Sent Manually'}
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <textarea
                            value={reminderText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUrgentMessageDrafts((prev) => ({ ...prev, [b.id]: val }));
                            }}
                            rows={8}
                            className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                          />
                        ) : (
                          <div className="p-3.5 bg-slate-950 text-slate-100 font-mono text-[11px] rounded-xl whitespace-pre-wrap leading-relaxed border border-slate-800 shadow-inner max-h-64 overflow-y-auto">
                            {reminderText}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            Target URL Preview:{' '}
                            <code className="text-emerald-700 font-mono text-[10px]">
                              {waTargetMode === 'web'
                                ? `https://web.whatsapp.com/send?phone=${cleanPhone}&text=...`
                                : `https://wa.me/${cleanPhone}?text=...`}
                            </code>
                          </span>

                          <button
                            type="button"
                            onClick={(e) => handleOpenWhatsAppWeb(b, e)}
                            className="font-black text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                          >
                            Launch in {waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'} Now →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
  </>
)}
{section === 'batch_modal' && (
  <>
      {showBatchModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-5 border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col justify-between">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-xs">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Batch WhatsApp Reminders ({selectedBillsList.length} Selected)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Send personalized WhatsApp payment reminders to multiple customers in one batch action
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Summary Stat Badge */}
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-emerald-950">Total Selected Receivables:</span>
                <span className="text-sm font-black text-emerald-700">{formatCurrency(totalSelectedBalance)}</span>
              </div>
              <div className="text-[11px] font-bold text-emerald-800">
                {sentBatchIds.length} / {selectedBillsList.length} Reminders Opened
              </div>
            </div>

            {/* Client Items List */}
            <div className="overflow-y-auto space-y-3 pr-1 max-h-[55vh]">
              {selectedBillsList.map((b, idx) => {
                const days = getDaysOverdue(b.dueDate);
                const phone = getPartyPhone(b.customerName);
                const waPhone = formatPhoneForWhatsApp(phone);
                const reminderText = generateCustomerReminderText(b);
                const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(reminderText)}`;
                const isSent = sentBatchIds.includes(b.id);

                return (
                  <div
                    key={b.id}
                    className={`p-4 rounded-xl border transition-all space-y-3 ${
                      isSent
                        ? 'bg-emerald-50/50 border-emerald-300'
                        : 'bg-slate-50 border-slate-200/90 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-700 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-extrabold text-slate-900 text-sm">{b.customerName}</span>
                          <p className="text-slate-500 text-[11px]">
                            Bill #{b.billNumber} • Phone: <strong className="text-slate-700">{phone}</strong> • Due: {formatDate(b.dueDate)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <div className="text-right">
                          <span className="font-black text-rose-600 text-sm block">
                            {formatCurrency(b.customerBalanceDue)}
                          </span>
                          {days > 0 && (
                            <span className="text-[10px] text-rose-700 font-bold">
                              {days} days overdue
                            </span>
                          )}
                        </div>

                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            if (!sentBatchIds.includes(b.id)) {
                              setSentBatchIds((prev) => [...prev, b.id]);
                            }
                          }}
                          className={`px-3.5 py-2 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                            isSent
                              ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{isSent ? 'Sent / Re-open' : 'Send WhatsApp'}</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      </div>
                    </div>

                    {/* Pre-filled Message Accordion / Textbox */}
                    <div className="bg-white p-3 rounded-lg border border-slate-200/80 text-[11px] font-sans text-slate-700 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-slate-500">
                        <span>Personalized Message Draft:</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(reminderText, b.id)}
                          className="text-indigo-600 hover:text-indigo-800 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedId === b.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <p className="whitespace-pre-wrap bg-slate-50 p-2 rounded border border-slate-100 text-[11px] leading-relaxed">
                        {reminderText}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                Clicking <strong>Send WhatsApp</strong> opens WhatsApp with pre-filled reminder text for each customer.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    selectedBillsList.forEach((b, index) => {
                      setTimeout(() => {
                        const phone = getPartyPhone(b.customerName);
                        const waPhone = formatPhoneForWhatsApp(phone);
                        const reminderText = generateCustomerReminderText(b);
                        const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(reminderText)}`;
                        window.open(waLink, '_blank');
                        if (!sentBatchIds.includes(b.id)) {
                          setSentBatchIds((prev) => [...prev, b.id]);
                        }
                      }, index * 400);
                    });
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Open All Selected WhatsApp Tabs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
  </>
)}
    </>
  );
};
