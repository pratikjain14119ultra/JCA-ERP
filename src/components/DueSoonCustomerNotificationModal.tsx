import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Clock,
  MessageSquare,
  Copy,
  Check,
  Search,
  X,
  AlertCircle,
  Calendar,
  Send,
  Sparkles,
  Phone,
  MapPin,
  FileText,
  IndianRupee,
  ExternalLink,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

interface DueSoonCustomerNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  onSelectBill?: (bill: Bill) => void;
}

export const DueSoonCustomerNotificationModal: React.FC<DueSoonCustomerNotificationModalProps> = ({
  isOpen,
  onClose,
  bills = [],
  onOpenBulkWhatsApp,
  onSelectBill,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'today' | 'tomorrow' | 'soon'>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Compute bills due within 3 days
  const dueSoonBills = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return bills
      .filter((b) => {
        const balance = b.customerBalanceDue ?? 0;
        if (balance <= 0 || b.customerPaymentStatus === 'fully_paid') return false;
        if (!b.dueDate) return false;

        const dueDate = new Date(b.dueDate);
        dueDate.setHours(0, 0, 0, 0);

        const diffTime = dueDate.getTime() - today.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

        // Approaching due date within 3 days (0 = today, 1 = tomorrow, 2 = 2 days, 3 = 3 days, or <= 0 overdue)
        return diffDays >= 0 && diffDays <= 3;
      })
      .map((b) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const dueDate = new Date(b.dueDate!);
        dueDate.setHours(0, 0, 0, 0);
        const diffTime = dueDate.getTime() - today.getTime();
        const daysLeft = Math.round(diffTime / (1000 * 60 * 60 * 24));

        let statusTag = 'Due Soon';
        let badgeColor = 'bg-amber-100 text-amber-900 border-amber-300';

        if (daysLeft === 0) {
          statusTag = 'DUE TODAY!';
          badgeColor = 'bg-rose-100 text-rose-900 border-rose-300 animate-pulse';
        } else if (daysLeft === 1) {
          statusTag = 'Due Tomorrow';
          badgeColor = 'bg-orange-100 text-orange-900 border-orange-300';
        } else if (daysLeft === 2) {
          statusTag = 'Due in 2 Days';
          badgeColor = 'bg-amber-100 text-amber-900 border-amber-300';
        } else if (daysLeft === 3) {
          statusTag = 'Due in 3 Days';
          badgeColor = 'bg-yellow-100 text-yellow-900 border-yellow-300';
        } else if (daysLeft < 0) {
          statusTag = `Overdue by ${Math.abs(daysLeft)}d`;
          badgeColor = 'bg-rose-100 text-rose-900 border-rose-300';
        }

        return {
          bill: b,
          daysLeft,
          statusTag,
          badgeColor,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [bills]);

  // Filtered items
  const filteredItems = useMemo(() => {
    return dueSoonBills.filter(({ bill, daysLeft }) => {
      if (filterMode === 'today' && daysLeft !== 0) return false;
      if (filterMode === 'tomorrow' && daysLeft !== 1) return false;
      if (filterMode === 'soon' && daysLeft < 2) return false;

      if (!search.trim()) return true;
      const q = search.toLowerCase().trim();
      return (
        bill.customerName.toLowerCase().includes(q) ||
        bill.billNumber.toLowerCase().includes(q) ||
        (bill.customerCity && bill.customerCity.toLowerCase().includes(q)) ||
        (bill.customerWhatsapp && bill.customerWhatsapp.includes(q))
      );
    });
  }, [dueSoonBills, filterMode, search]);

  if (!isOpen) return null;

  const totalDueSoonAmount = dueSoonBills.reduce(
    (sum, item) => sum + (item.bill.customerBalanceDue || 0),
    0
  );

  const handleSendWhatsApp = (item: typeof dueSoonBills[0]) => {
    const { bill, daysLeft } = item;
    const phone = (bill.customerWhatsapp || '').replace(/\D/g, '');

    const timeString =
      daysLeft === 0
        ? 'TODAY'
        : daysLeft === 1
        ? 'TOMORROW'
        : `in ${daysLeft} days (${formatDate(bill.dueDate!)})`;

    const companyTitle = localStorage.getItem('jainam_company_header_title') || 'Jainam ERP';
    const message = `*PAYMENT REMINDER - ${companyTitle.toUpperCase()}* 🙏

Dear *${bill.customerName}*,

Greetings from ${companyTitle}! This is a gentle reminder that payment for Invoice *#${bill.billNumber}* is due *${timeString}*.

📄 *Invoice Details:*
• Invoice #: ${bill.billNumber}
• Invoice Date: ${formatDate(bill.date)}
• Total Amount: ${formatCurrency(bill.totalSaleAmount || 0)}
• *Balance Due:* ${formatCurrency(bill.customerBalanceDue || 0)}
• Due Date: ${formatDate(bill.dueDate!)}

Kindly initiate the payment at your earliest convenience to avoid any delay in your upcoming order dispatches.

💳 *UPI Payment / Bank Details:*
Available on request or scan our official QR code.

Thank you for your valued business!
_${companyTitle} Admin_`;

    const encoded = encodeURIComponent(message);
    const url = phone
      ? `https://api.whatsapp.com/send?phone=${phone.startsWith('91') ? phone : '91' + phone}&text=${encoded}`
      : `https://api.whatsapp.com/send?text=${encoded}`;

    window.open(url, '_blank');
  };

  const handleCopyMessage = (item: typeof dueSoonBills[0]) => {
    const { bill, daysLeft } = item;
    const timeString =
      daysLeft === 0
        ? 'TODAY'
        : daysLeft === 1
        ? 'TOMORROW'
        : `in ${daysLeft} days (${formatDate(bill.dueDate!)})`;

    const text = `Payment Reminder - Invoice #${bill.billNumber} of ${formatCurrency(
      bill.customerBalanceDue || 0
    )} for ${bill.customerName} is due ${timeString}. Please process payment. Thank you!`;

    navigator.clipboard.writeText(text);
    setCopiedId(bill.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs animate-fadeIn">
      <div className="bg-[#FAF8F5] rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-[#DFD8CC] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 text-white p-4.5 flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-md text-white border border-white/30 shadow-xs">
              <Bell className="w-6 h-6 animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-white">
                  Notify Customer: Due-Date Alert Monitor
                </h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-black bg-white text-amber-900 shadow-xs">
                  {dueSoonBills.length} Bills Approaching Due
                </span>
              </div>
              <p className="text-xs text-amber-100 font-medium">
                Automated background check scanned {bills.length} bills — {dueSoonBills.length} items due within 3 days (Total: {formatCurrency(totalDueSoonAmount)})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-amber-100 hover:text-white hover:bg-white/20 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Action Bar & Filters */}
        <div className="p-4 bg-amber-50/50 border-b border-amber-200/80 space-y-3 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search customer, bill #, city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-8 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-2xs"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  filterMode === 'all'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-amber-100 border border-slate-200'
                }`}
              >
                All ({dueSoonBills.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('today')}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  filterMode === 'today'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white text-rose-800 hover:bg-rose-50 border border-rose-200'
                }`}
              >
                Due Today ({dueSoonBills.filter((i) => i.daysLeft === 0).length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('tomorrow')}
                className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                  filterMode === 'tomorrow'
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'bg-white text-orange-800 hover:bg-orange-50 border border-orange-200'
                }`}
              >
                Due Tomorrow ({dueSoonBills.filter((i) => i.daysLeft === 1).length})
              </button>
            </div>

            {/* Bulk WhatsApp Action */}
            {onOpenBulkWhatsApp && dueSoonBills.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const billIds = dueSoonBills.map((i) => i.bill.id);
                  onOpenBulkWhatsApp(billIds);
                  onClose();
                }}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Bulk WhatsApp All ({dueSoonBills.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Content List */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3 bg-slate-50/50">
          {filteredItems.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-slate-300 space-y-2">
              <Check className="w-10 h-10 text-emerald-500 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800">No Bills Due Within 3 Days</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                All receivables are either settled or due beyond the 3-day window. Great job staying on top of payment follow-ups!
              </p>
            </div>
          ) : (
            filteredItems.map((item) => {
              const { bill, daysLeft, statusTag, badgeColor } = item;
              const isCopied = copiedId === bill.id;

              return (
                <div
                  key={bill.id}
                  className="bg-white p-4 rounded-xl border border-slate-200 hover:border-amber-400 hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 group"
                >
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border uppercase ${badgeColor}`}>
                        {statusTag}
                      </span>
                      <h4
                        onClick={() => {
                          onSelectBill?.(bill);
                          onClose();
                        }}
                        className="font-extrabold text-slate-900 text-sm hover:text-amber-600 cursor-pointer transition-colors truncate flex items-center gap-1.5"
                      >
                        <span>{bill.customerName}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </h4>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 font-medium">
                      <span className="flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded text-slate-800 font-bold">
                        <FileText className="w-3.5 h-3.5 text-slate-500" />
                        Bill #{bill.billNumber}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        Due Date: <strong className="text-slate-900">{formatDate(bill.dueDate!)}</strong>
                      </span>
                      {bill.customerCity && (
                        <span className="flex items-center gap-1 text-slate-500">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {bill.customerCity}
                        </span>
                      )}
                      {bill.customerWhatsapp && (
                        <span className="flex items-center gap-1 text-slate-500">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          {bill.customerWhatsapp}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    <div className="text-right">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Balance Due</span>
                      <span className="font-black text-rose-600 text-base">
                        {formatCurrency(bill.customerBalanceDue || 0)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(item)}
                        className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                        title="Copy text reminder"
                      >
                        {isCopied ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSendWhatsApp(item)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                        title="Send Instant WhatsApp Due Date Reminder"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-[#FAF7F2] border-t border-[#DFD8CC] flex items-center justify-between text-xs text-stone-600 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-700" />
            <span>Automated Due-Date Monitor continuously checks bills in background.</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-100 font-bold rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
