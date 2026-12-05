import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  X,
  MessageSquare,
  Copy,
  Check,
  Send,
  AlertTriangle,
  Clock,
  Sparkles,
  Building2,
  Calendar,
  CalendarPlus,
  Phone,
  FileText,
  ShieldAlert,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate, getDaysOverdue } from '../utils/formatters';
import { normalizePhoneNumber, formatPhoneDisplay, getWhatsAppDirectLink } from '../utils/phoneUtils';
import { addScheduledReminder } from '../utils/reminderStorage';

interface SingleOverdueReminderModalProps {
  isOpen: boolean;
  onClose: () => void;
  bill: Bill | null;
  party?: Party | null;
}

export const SingleOverdueReminderModal: React.FC<SingleOverdueReminderModalProps> = ({
  isOpen,
  onClose,
  bill,
  party,
}) => {
  const [phone, setPhone] = useState('');
  const [templateType, setTemplateType] = useState<'standard' | 'polite' | 'urgent'>('standard');
  const [customNote, setCustomNote] = useState('');
  const [messageText, setMessageText] = useState('');
  const [copied, setCopied] = useState(false);
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [scheduleTime, setScheduleTime] = useState('10:00');
  const [scheduleSuccess, setScheduleSuccess] = useState<string | null>(null);

  const handleScheduleReminder = () => {
    if (!bill) return;
    const finalPhone = phone.trim() || bill.customerWhatsapp || '+919800000000';
    addScheduledReminder({
      customerId: bill.customerId,
      customerName: bill.customerName,
      phone: finalPhone,
      billId: bill.id,
      billNumber: bill.billNumber,
      amountDue: bill.customerBalanceDue,
      scheduledDate: scheduleDate,
      scheduledTime: scheduleTime,
      message: messageText,
      notes: customNote.trim() || undefined,
      status: 'pending',
    });
    setScheduleSuccess(`✓ Scheduled for ${formatDate(scheduleDate)} at ${scheduleTime}! Added to queue.`);
    setTimeout(() => {
      setScheduleSuccess(null);
      setIsScheduling(false);
      onClose();
    }, 1500);
  };

  // Sync phone and message text when bill/party changes
  useEffect(() => {
    if (bill) {
      const initialPhone =
        bill.customerWhatsapp ||
        party?.whatsappNumbers ||
        party?.phone ||
        '';
      setPhone(initialPhone);
      setCustomNote('');
      generateDraftText(bill, initialPhone, 'standard', '');
    }
  }, [bill, party]);

  const generateDraftText = (
    targetBill: Bill,
    phoneNumber: string,
    type: 'standard' | 'polite' | 'urgent',
    note: string
  ) => {
    const daysLate = getDaysOverdue(targetBill.dueDate);
    const formattedDueDate = formatDate(targetBill.dueDate);
    const formattedBillDate = formatDate(targetBill.date);

    let text = '';
    if (type === 'urgent') {
      const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
      let bankSection = '';
      try {
        const savedBank = JSON.parse(localStorage.getItem('jpack_company_bank_details') || '{}');
        if (savedBank?.bankName || savedBank?.accountNumber || savedBank?.upiId) {
          bankSection = `\nBank Details:\n• Account Name: ${savedBank.accountHolderName || companyName}`;
          if (savedBank.bankName) bankSection += `\n• Bank: ${savedBank.bankName}`;
          if (savedBank.accountNumber) bankSection += `\n• A/C No: ${savedBank.accountNumber}`;
          if (savedBank.ifscCode) bankSection += `\n• IFSC: ${savedBank.ifscCode}`;
          if (savedBank.upiId) bankSection += `\n• UPI ID: ${savedBank.upiId}`;
        }
      } catch {
        // ignore
      }

      text = `🚨 *URGENT PAYMENT REMINDER - ${companyName.toUpperCase()}*\n` +
`Dear *${targetBill.customerName}*,\n\n` +
`• Invoice No: #${targetBill.billNumber} (Dated: ${formattedBillDate})\n` +
`• Payment Due Date: ${formattedDueDate}
• Overdue Duration: 🔴 *${daysLate} Days Overdue*
• Total Invoice Amount: ${formatCurrency(targetBill.totalSaleAmount)}
• Total Paid Amount: ${formatCurrency(targetBill.customerPaidAmount || 0)}
• *REMAINING BALANCE DUE: ${formatCurrency(targetBill.customerBalanceDue)}*
${note ? `\n📝 *Additional Note:* ${note}` : ''}

Kindly settle the remaining balance of *${formatCurrency(targetBill.customerBalanceDue)}* immediately to prevent any dispatch delays.
${bankSection}

Thank you,
*${companyName}*`;
    } else if (type === 'polite') {
      const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
      text = `🙏 *GENTLE PAYMENT REMINDER - ${companyName.toUpperCase()}*
---------------------------------------------
Dear *${targetBill.customerName}*,

Greetings from ${companyName}! Hope you are doing well.

We would like to gently bring to your attention that payment for Invoice *#${targetBill.billNumber}* is past due date.

📄 *Payment Summary:*
• Invoice No: #${targetBill.billNumber} (${formattedBillDate})
• Due Date: ${formattedDueDate} (${daysLate > 0 ? `🔴 ${daysLate} Days Overdue` : 'Pending'})
• Bill Total: ${formatCurrency(targetBill.totalSaleAmount)}
• Received: ${formatCurrency(targetBill.customerPaidAmount || 0)}
• *BALANCE DUE: ${formatCurrency(targetBill.customerBalanceDue)}*
${note ? `\n📝 *Note:* ${note}` : ''}

We request you to kindly clear the balance of *${formatCurrency(targetBill.customerBalanceDue)}* at your earliest convenience. If payment has already been made, please disregard this message or reply with the transaction reference.

Warm regards,
*${companyName}*`;
    } else {
      const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
      let bankSection = '';
      try {
        const savedBank = JSON.parse(localStorage.getItem('jpack_company_bank_details') || '{}');
        if (savedBank?.bankName || savedBank?.accountNumber || savedBank?.upiId) {
          bankSection = `\nBank Details:\n• Account Name: ${savedBank.accountHolderName || companyName}`;
          if (savedBank.bankName) bankSection += `\n• Bank: ${savedBank.bankName}`;
          if (savedBank.accountNumber) bankSection += `\n• A/C No: ${savedBank.accountNumber}`;
          if (savedBank.ifscCode) bankSection += `\n• IFSC: ${savedBank.ifscCode}`;
          if (savedBank.upiId) bankSection += `\n• UPI ID: ${savedBank.upiId}`;
        }
      } catch {
        // ignore
      }
      text = `*OVERDUE PAYMENT REMINDER - ${companyName.toUpperCase()}*
---------------------------------------------
Dear *${targetBill.customerName}*,

This is a formal reminder regarding the unpaid balance for Invoice *#${targetBill.billNumber}*.

📄 *Invoice Breakdown:*
• Invoice No: #${targetBill.billNumber}
• Date: ${formattedBillDate} | Due Date: ${formattedDueDate}
• Status: 🔴 *${daysLate} Days Overdue*
• Invoice Value: ${formatCurrency(targetBill.totalSaleAmount)}
• Amount Received: ${formatCurrency(targetBill.customerPaidAmount || 0)}
• *REMAINING BALANCE DUE: ${formatCurrency(targetBill.customerBalanceDue)}*
${note ? `\n📝 *Note:* ${note}` : ''}

Please arrange the transfer of *${formatCurrency(targetBill.customerBalanceDue)}* at the earliest.
${bankSection}

Thank you for your cooperation!
--
*${companyName}*`;
    }

    setMessageText(text);
  };

  const handleTypeChange = (newType: 'standard' | 'polite' | 'urgent') => {
    setTemplateType(newType);
    if (bill) {
      generateDraftText(bill, phone, newType, customNote);
    }
  };

  const handleNoteChange = (newNote: string) => {
    setCustomNote(newNote);
    if (bill) {
      generateDraftText(bill, phone, templateType, newNote);
    }
  };

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(messageText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenWhatsApp = () => {
    const links = getWhatsAppDirectLink(phone, messageText);
    if (links.length > 0 && links[0].url) {
      window.open(links[0].url, '_blank');
    } else {
      const cleanDigits = normalizePhoneNumber(phone);
      const url = cleanDigits
        ? `https://wa.me/${cleanDigits}?text=${encodeURIComponent(messageText)}`
        : `https://wa.me/?text=${encodeURIComponent(messageText)}`;
      window.open(url, '_blank');
    }
  };

  if (!isOpen || !bill) return null;

  const daysOverdue = getDaysOverdue(bill.dueDate);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl max-w-2xl w-full shadow-2xl border border-[#DFD8CC] overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Header */}
        <div className="bg-[#FAF7F2] text-stone-900 px-6 py-4 flex items-center justify-between border-b border-[#DFD8CC]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-rose-500/10 text-rose-800 rounded-xl border border-rose-500/20">
              <MessageSquare className="w-5 h-5 text-rose-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base text-stone-900">
                  Send Overdue WhatsApp Reminder
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300">
                  {daysOverdue} Days Overdue
                </span>
              </div>
              <p className="text-xs text-stone-600 mt-0.5">
                Draft & send WhatsApp payment reminder for Bill #{bill.billNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer border border-[#DFD8CC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Bill Overview Summary Card */}
          <div className="bg-gradient-to-br from-rose-50 via-slate-50 to-amber-50 p-4 rounded-xl border border-rose-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-rose-200/60 pb-2">
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Customer</span>
                <h4 className="font-black text-slate-900 text-sm">{bill.customerName}</h4>
                {bill.customerCity && (
                  <span className="text-xs font-semibold text-slate-600">📍 {bill.customerCity}</span>
                )}
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Invoice Ref</span>
                <div className="font-extrabold text-indigo-900 text-sm">#{bill.billNumber}</div>
                <div className="text-xs text-slate-500">Date: {formatDate(bill.date)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
              <div className="bg-white/90 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-500 block uppercase">Due Date</span>
                <span className="font-bold text-rose-700">{formatDate(bill.dueDate)}</span>
              </div>
              <div className="bg-white/90 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-500 block uppercase">Total Sale</span>
                <span className="font-bold text-slate-800">{formatCurrency(bill.totalSaleAmount)}</span>
              </div>
              <div className="bg-white/90 p-2.5 rounded-lg border border-slate-200">
                <span className="text-[10px] font-semibold text-slate-500 block uppercase">Amount Received</span>
                <span className="font-bold text-emerald-700">{formatCurrency(bill.customerPaidAmount || 0)}</span>
              </div>
              <div className="bg-rose-100/80 p-2.5 rounded-lg border border-rose-300">
                <span className="text-[10px] font-bold text-rose-800 block uppercase">Balance Due</span>
                <span className="font-black text-rose-700 text-sm">{formatCurrency(bill.customerBalanceDue)}</span>
              </div>
            </div>
          </div>

          {/* Recipient Phone & Tone Selection */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Phone Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-indigo-600" />
                  WhatsApp Phone Number:
                </span>
                {phone && (
                  <span className="text-[10px] text-emerald-600 font-bold">
                    Formatted: {formatPhoneDisplay(phone)}
                  </span>
                )}
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 98250 12345 or +91 9825012345"
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-semibold text-slate-900"
              />
            </div>

            {/* Template Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Reminder Tone & Style:
              </label>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                {[
                  { id: 'standard', label: 'Standard' },
                  { id: 'polite', label: 'Gentle / Polite' },
                  { id: 'urgent', label: 'Urgent Notice' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTypeChange(t.id as any)}
                    className={`flex-1 py-1.5 px-2 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                      templateType === t.id
                        ? t.id === 'urgent'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : t.id === 'polite'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Custom Note Input */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Add Custom Note or Bank Details (Optional):
            </label>
            <input
              type="text"
              value={customNote}
              onChange={(e) => handleNoteChange(e.target.value)}
              placeholder="e.g. Please confirm NEFT UTR number once transferred, or send cheque to office"
              className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-800"
            />
          </div>

          {/* Message Preview Text Area */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                Drafted WhatsApp Message Preview (Editable):
              </label>
              <button
                type="button"
                onClick={handleCopyMessage}
                className="text-xs font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-600 font-bold">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              rows={8}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full text-xs font-mono p-3 bg-white text-stone-900 rounded-xl border border-[#DFD8CC] focus:outline-none focus:ring-2 focus:ring-amber-500/30 leading-relaxed shadow-2xs"
            />
          </div>
          {/* Schedule For Later Drawer/Section */}
          {isScheduling && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-3 animate-in fade-in duration-200">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarPlus className="w-4 h-4 text-amber-700" />
                  <span className="text-xs font-black text-amber-900">Schedule Reminder for Later Date</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsScheduling(false)}
                  className="text-xs text-amber-700 hover:text-amber-900 font-bold cursor-pointer"
                >
                  ✕ Close
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Scheduled Date:
                  </label>
                  <input
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full text-xs p-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Scheduled Time:
                  </label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full text-xs p-2 bg-white border border-slate-300 rounded-lg text-slate-800 font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleScheduleReminder}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <CalendarPlus className="w-3.5 h-3.5" />
                  <span>Confirm Schedule to Queue</span>
                </button>
              </div>
            </div>
          )}

          {scheduleSuccess && (
            <div className="p-3 bg-emerald-100 border border-emerald-300 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{scheduleSuccess}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {!isScheduling && (
              <button
                type="button"
                onClick={() => setIsScheduling(true)}
                className="px-3.5 py-2 text-xs font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
                title="Schedule this reminder for a future date into the queue"
              >
                <CalendarPlus className="w-4 h-4 text-amber-700" />
                <span>Schedule for Later</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyMessage}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-colors cursor-pointer flex items-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
              <span>{copied ? 'Copied' : 'Copy Message'}</span>
            </button>

            <button
              type="button"
              onClick={handleOpenWhatsApp}
              className="px-5 py-2 text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-all shadow-md hover:shadow-lg cursor-pointer flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>Send Overdue Reminder on WhatsApp</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
