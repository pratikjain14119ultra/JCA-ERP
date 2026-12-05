import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  MessageSquare,
  X,
  Send,
  CheckCircle2,
  FileText,
  User,
  Phone,
  AlertCircle,
  Zap,
  Sparkles,
} from 'lucide-react';
import { Party, Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { formatPhoneDisplay, getWhatsAppDirectLink } from '../utils/phoneUtils';
import { addScheduledReminder } from '../utils/reminderStorage';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customer: Party;
  bills: Bill[];
  initialBillId?: string;
  onReminderScheduled?: () => void;
}

export const ScheduleReminderModal: React.FC<Props> = ({
  isOpen,
  onClose,
  customer,
  bills,
  initialBillId,
  onReminderScheduled,
}) => {
  // Filter customer's outstanding bills
  const outstandingBills = bills.filter(
    (b) => (b.customerId === customer.id || b.customerName === customer.name) && b.customerBalanceDue > 0
  );

  const [selectedBillId, setSelectedBillId] = useState<string>(
    initialBillId || (outstandingBills.length > 0 ? outstandingBills[0].id : '')
  );

  const rawPhone = customer.whatsappNumbers || customer.phone || '';
  const [phoneNumber, setPhoneNumber] = useState<string>(rawPhone);

  // Default date: tomorrow
  const getTomorrowDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  };

  const [scheduledDate, setScheduledDate] = useState<string>(getTomorrowDate());
  const [scheduledTime, setScheduledTime] = useState<string>('10:00');
  const [notes, setNotes] = useState<string>('');
  const [isSuccess, setIsSuccess] = useState<boolean>(false);

  // Selected Bill object
  const selectedBill = outstandingBills.find((b) => b.id === selectedBillId);
  const totalCustomerBalance = outstandingBills.reduce((sum, b) => sum + b.customerBalanceDue, 0);

  // Generate WhatsApp Message Draft
  const generateDefaultMessage = () => {
    const custName = customer.name;
    const companyTitle = (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'Jainam ERP';
    let bankLine = '';
    try {
      const rawBank = typeof window !== 'undefined' ? localStorage.getItem('jpack_company_bank_details') : null;
      if (rawBank) {
        const b = JSON.parse(rawBank);
        const parts = [
          b.bankName ? `• Bank Name: ${b.bankName}` : '',
          b.accountHolderName ? `• Account Name: ${b.accountHolderName}` : '',
          b.accountNumber ? `• Account No: ${b.accountNumber}` : '',
          b.ifscCode ? `• IFSC Code: ${b.ifscCode}` : '',
          b.upiId ? `• UPI ID: ${b.upiId}` : '',
        ].filter(Boolean);
        if (parts.length > 0) bankLine = `\n\n💳 *Payment Bank Details:*\n${parts.join('\n')}`;
      }
    } catch {
      // ignore
    }

    if (selectedBill) {
      return `Dear ${custName},\n\nGreetings from *${companyTitle}*!\n\nThis is a friendly reminder regarding pending Invoice *#${selectedBill.billNumber}* issued on ${formatDate(selectedBill.date)}.\n\n📌 *Bill Summary:*\n• Invoice No: #${selectedBill.billNumber}\n• Total Amount: ${formatCurrency(selectedBill.totalSaleAmount)}\n• Balance Due: *${formatCurrency(selectedBill.customerBalanceDue)}*${bankLine}\n\nKindly clear the outstanding payment at your earliest convenience. Thank you for your continued partnership!\n\nBest regards,\n_${companyTitle}_`;
    } else {
      return `Dear ${custName},\n\nGreetings from *${companyTitle}*!\n\nThis is a friendly reminder regarding your current total outstanding balance of *${formatCurrency(totalCustomerBalance)}* across ${outstandingBills.length} pending invoice(s).${bankLine}\n\nKindly arrange to clear the pending dues at your earliest convenience.\n\nThank you for your business!\n_${companyTitle}_`;
    }
  };

  const [message, setMessage] = useState<string>(generateDefaultMessage());

  // Re-generate message if selected bill changes
  useEffect(() => {
    setMessage(generateDefaultMessage());
  }, [selectedBillId]);

  if (!isOpen) return null;

  const handleQuickPresetDate = (daysAhead: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    setScheduledDate(d.toISOString().split('T')[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim()) {
      alert('Please enter or verify the customer phone / WhatsApp number.');
      return;
    }
    if (!scheduledDate) {
      alert('Please select a valid scheduled date.');
      return;
    }

    const amount = selectedBill ? selectedBill.customerBalanceDue : totalCustomerBalance;

    addScheduledReminder({
      customerId: customer.id,
      customerName: customer.name,
      phone: phoneNumber.trim(),
      billId: selectedBill ? selectedBill.id : undefined,
      billNumber: selectedBill ? selectedBill.billNumber : undefined,
      amountDue: amount,
      scheduledDate,
      scheduledTime,
      message,
      status: 'pending',
      notes: notes.trim() || undefined,
    });

    setIsSuccess(true);
    if (onReminderScheduled) {
      onReminderScheduled();
    }

    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1500);
  };

  const handleSendNowDirectly = () => {
    const waLinks = getWhatsAppDirectLink(phoneNumber || rawPhone, message);
    if (waLinks.length > 0 && waLinks[0].url) {
      window.open(waLinks[0].url, '_blank', 'noopener,noreferrer');
    } else {
      alert('Could not format WhatsApp link for provided phone number.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 text-slate-800 border border-slate-100 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center border border-emerald-200 shadow-2xs">
              <Calendar className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <span>Schedule WhatsApp Payment Reminder</span>
                <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                  Automated Queue
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Pre-schedule a payment notice to trigger automatically on a future date
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isSuccess ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto border border-emerald-200 animate-bounce">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h4 className="text-lg font-extrabold text-slate-900">Reminder Scheduled Successfully!</h4>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              WhatsApp reminder for <span className="font-bold text-slate-800">{customer.name}</span> has been queued for <span className="font-bold text-emerald-700">{formatDate(scheduledDate)}</span>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            {/* Customer & Bill Information */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <User className="w-3 h-3 text-indigo-600" /> Customer Account
                </span>
                <span className="text-xs font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                  Total Due: {formatCurrency(totalCustomerBalance)}
                </span>
              </div>
              <div className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <span>{customer.name}</span>
                {customer.city && (
                  <span className="text-[10px] font-bold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded">
                    📍 {customer.city}
                  </span>
                )}
              </div>

              {/* Target Bill Dropdown */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Select Target Outstanding Invoice
                </label>
                <select
                  value={selectedBillId}
                  onChange={(e) => setSelectedBillId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="">
                    📋 All Outstanding Bills Summary ({formatCurrency(totalCustomerBalance)})
                  </option>
                  {outstandingBills.map((b) => (
                    <option key={b.id} value={b.id}>
                      Bill #{b.billNumber} — Due: {formatCurrency(b.customerBalanceDue)} (Issued {formatDate(b.date)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Recipient Phone & WhatsApp Number */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp Phone Number</span>
              </label>
              <input
                type="text"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="e.g. 98250 12345 or +91 9825012345"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Formatted as: {formatPhoneDisplay(phoneNumber)}
              </p>
            </div>

            {/* Scheduled Date & Time Picker with Preset Chips */}
            <div className="space-y-2">
              <label className="block text-[11px] font-bold text-slate-700 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Scheduled Trigger Date & Time</span>
                </span>
                <span className="text-[10px] text-indigo-600 font-semibold">Future Trigger Date</span>
              </label>

              {/* Quick Preset Date Buttons */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleQuickPresetDate(1)}
                  className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 rounded-lg text-[10px] font-bold border border-indigo-200 transition-colors cursor-pointer"
                >
                  ⚡ Tomorrow (+1 Day)
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPresetDate(3)}
                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 rounded-lg text-[10px] font-bold border border-amber-200 transition-colors cursor-pointer"
                >
                  🗓️ +3 Days
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickPresetDate(7)}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-[10px] font-bold border border-emerald-200 transition-colors cursor-pointer"
                >
                  📅 +7 Days (Next Week)
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    required
                  />
                </div>
                <div>
                  <div className="relative">
                    <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="time"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Editable Message Draft Preview */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-slate-700 flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WhatsApp Reminder Message Text</span>
                </label>
                <button
                  type="button"
                  onClick={() => setMessage(generateDefaultMessage())}
                  className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-0.5 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" /> Reset Template
                </button>
              </div>
              <textarea
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-[11px] leading-relaxed text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            {/* Internal Note / Remark */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Internal Reminder Note (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Promised to pay by cheque after stock check"
                className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700"
              />
            </div>

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleSendNowDirectly}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-xl text-xs border border-emerald-200 transition-colors cursor-pointer"
                title="Send WhatsApp message right now immediately without waiting"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-600" />
                <span>Send Now</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs shadow-md transition-all cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Schedule Reminder</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
