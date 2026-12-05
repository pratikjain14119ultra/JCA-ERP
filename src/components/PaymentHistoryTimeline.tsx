import React, { useState } from 'react';
import { Bill, CustomerPayment, ManufacturerPayment, PaymentMode } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { generatePaymentReceiptPdf } from '../utils/pdfGenerator';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Building2,
  QrCode,
  IndianRupee,
  TrendingUp,
  AlertCircle,
  Calendar,
  ChevronRight,
  ShieldCheck,
  Zap,
  ArrowUpRight,
  ArrowDownLeft,
  Download,
} from 'lucide-react';

interface Props {
  bill: Bill;
}

interface PaymentTimelineEvent {
  id: string;
  type: 'creation' | 'payment';
  date: string;
  title: string;
  amount: number;
  runningTotalPaid: number;
  runningBalanceDue: number;
  mode?: string;
  referenceNo?: string;
  statusBadge: {
    label: string;
    bgClass: string;
    textClass: string;
    borderClass: string;
  };
}

export const PaymentHistoryTimeline: React.FC<Props> = ({ bill }) => {
  const [activeSide, setActiveSide] = useState<'customer' | 'manufacturer'>('customer');

  // Selected Ledger Details
  const isCustomer = activeSide === 'customer';
  const partyName = isCustomer ? bill.customerName : bill.manufacturerName;
  const totalAmount = isCustomer ? bill.totalSaleAmount : bill.totalCostAmount;
  const totalPaid = isCustomer ? bill.customerPaidAmount : bill.manufacturerPaidAmount;
  const balanceDue = isCustomer ? bill.customerBalanceDue : bill.manufacturerBalanceDue;
  const rawPayments = isCustomer ? bill.customerPayments : bill.manufacturerPayments;

  // Percentage calculation
  const progressPercent = totalAmount > 0 ? Math.min(100, Math.round((totalPaid / totalAmount) * 100)) : 0;

  // Status overall badge
  const getOverallStatusBadge = () => {
    if (totalPaid >= totalAmount && totalAmount > 0) {
      return { label: 'FULLY SETTLED', bg: 'bg-emerald-500/15', text: 'text-emerald-700', border: 'border-emerald-300' };
    }
    if (totalPaid > 0) {
      return { label: 'PARTIALLY PAID', bg: 'bg-amber-500/15', text: 'text-amber-700', border: 'border-amber-300' };
    }
    return { label: 'PAYMENT PENDING', bg: 'bg-rose-500/15', text: 'text-rose-700', border: 'border-rose-300' };
  };

  const overallStatus = getOverallStatusBadge();

  // Sort payments chronologically (oldest to newest)
  const sortedPayments = [...(rawPayments || [])].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  // Construct chronological events list
  const timelineEvents: PaymentTimelineEvent[] = [];

  // Event 0: Bill Issued
  timelineEvents.push({
    id: `event-creation-${bill.id}`,
    type: 'creation',
    date: bill.date,
    title: isCustomer ? `Invoice Issued #${bill.billNumber}` : `PO Issued to ${bill.manufacturerName}`,
    amount: totalAmount,
    runningTotalPaid: 0,
    runningBalanceDue: totalAmount,
    statusBadge: {
      label: 'BILL ISSUED',
      bgClass: 'bg-slate-100',
      textClass: 'text-slate-700',
      borderClass: 'border-slate-200',
    },
  });

  // Calculate cumulative balances for each payment
  let cumulativePaid = 0;
  sortedPayments.forEach((p, idx) => {
    cumulativePaid += p.amount;
    const currentBalance = Math.max(0, totalAmount - cumulativePaid);
    const isFinalPayment = currentBalance === 0 || idx === sortedPayments.length - 1 && cumulativePaid >= totalAmount;

    let badgeLabel = 'PARTIAL PAYMENT';
    let badgeBg = 'bg-sky-50';
    let badgeText = 'text-sky-700';
    let badgeBorder = 'border-sky-200';

    if (idx === 0 && cumulativePaid < totalAmount) {
      badgeLabel = 'ADVANCE / DEPOSIT';
      badgeBg = 'bg-indigo-50';
      badgeText = 'text-indigo-700';
      badgeBorder = 'border-indigo-200';
    } else if (isFinalPayment) {
      badgeLabel = 'FINAL SETTLEMENT';
      badgeBg = 'bg-emerald-50';
      badgeText = 'text-emerald-700';
      badgeBorder = 'border-emerald-200';
    }

    if (p.referenceNo?.includes('CONTRA')) {
      badgeLabel = 'CONTRA TRANSFERRED';
      badgeBg = 'bg-purple-50';
      badgeText = 'text-purple-700';
      badgeBorder = 'border-purple-200';
    }

    timelineEvents.push({
      id: p.id || `p-${idx}`,
      type: 'payment',
      date: p.date,
      title: isCustomer ? `Payment Received from ${partyName}` : `Payment Made to ${partyName}`,
      amount: p.amount,
      runningTotalPaid: cumulativePaid,
      runningBalanceDue: currentBalance,
      mode: p.mode,
      referenceNo: p.referenceNo,
      statusBadge: {
        label: badgeLabel,
        bgClass: badgeBg,
        textClass: badgeText,
        borderClass: badgeBorder,
      },
    });
  });

  const getModeLabel = (mode?: string) => {
    if (!mode) return 'Payment';
    switch (mode) {
      case 'bank_transfer':
        return 'Bank / NEFT / RTGS';
      case 'qr_code':
        return 'UPI / QR Code';
      case 'cash':
        return 'Cash';
      case 'cheque':
        return 'Cheque';
      default:
        return mode.replace('_', ' ').toUpperCase();
    }
  };

  return (
    <div className="bg-slate-50/80 rounded-2xl p-4 border border-slate-200/90 space-y-4">
      {/* Header & Account Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-600/10 text-indigo-600 rounded-xl">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
              <span>Payment History & Settlement Timeline</span>
              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${overallStatus.bg} ${overallStatus.text} ${overallStatus.border}`}>
                {overallStatus.label} ({progressPercent}%)
              </span>
            </h4>
            <p className="text-[11px] text-slate-500">
              Chronological ledger tracking payments against total bill amount
            </p>
          </div>
        </div>

        {/* Side Selector Tabs */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveSide('customer')}
            className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              isCustomer
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Customer Ledger
          </button>
          <button
            type="button"
            onClick={() => setActiveSide('manufacturer')}
            className={`px-3 py-1 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
              !isCustomer
                ? 'bg-purple-700 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            Manufacturer PO
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-extrabold uppercase text-slate-400">Total Billed</span>
          <p className="text-base font-black text-slate-900">{formatCurrency(totalAmount)}</p>
          <span className="text-[10px] text-slate-400 font-medium">100% Target Balance</span>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-extrabold uppercase text-emerald-600 flex items-center gap-1">
            <ArrowDownLeft className="w-3 h-3" />
            {isCustomer ? 'Total Received' : 'Total Paid'}
          </span>
          <p className="text-base font-black text-emerald-700">{formatCurrency(totalPaid)}</p>
          <span className="text-[10px] text-emerald-600 font-bold">{progressPercent}% Settled</span>
        </div>

        <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-extrabold uppercase text-rose-500 flex items-center gap-1">
            <ArrowUpRight className="w-3 h-3" />
            Remaining Balance
          </span>
          <p className="text-base font-black text-rose-700">{formatCurrency(balanceDue)}</p>
          <span className="text-[10px] text-rose-500 font-bold">{100 - progressPercent}% Outstanding</span>
        </div>
      </div>

      {/* Visual Progress Bar with Segments */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200/90 space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
          <span>Settlement Progress Bar</span>
          <span className="text-slate-900">
            {formatCurrency(totalPaid)} / {formatCurrency(totalAmount)} ({progressPercent}%)
          </span>
        </div>

        {/* Bar Container */}
        <div className="w-full h-4 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/80 flex">
          {/* Segmented Payment Blocks */}
          {sortedPayments.length === 0 ? (
            <div
              className="h-full bg-slate-200 text-[9px] font-extrabold text-slate-400 text-center flex items-center justify-center transition-all"
              style={{ width: '100%' }}
            >
              0% Paid
            </div>
          ) : (
            sortedPayments.map((p, idx) => {
              const segPercent = totalAmount > 0 ? (p.amount / totalAmount) * 100 : 0;
              const colorHue =
                idx % 4 === 0
                  ? 'bg-emerald-500'
                  : idx % 4 === 1
                  ? 'bg-teal-500'
                  : idx % 4 === 2
                  ? 'bg-sky-500'
                  : 'bg-indigo-500';

              return (
                <div
                  key={p.id || idx}
                  className={`h-full ${colorHue} transition-all border-r border-white/50 first:rounded-l-full last:rounded-r-full group relative cursor-pointer`}
                  style={{ width: `${Math.max(2, segPercent)}%` }}
                  title={`${p.date}: ${formatCurrency(p.amount)} (${Math.round(segPercent)}%)`}
                >
                  <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-stone-800 text-stone-100 text-[10px] font-bold px-2 py-0.5 rounded-lg border border-stone-700 shadow-md whitespace-nowrap pointer-events-none z-10">
                    {formatCurrency(p.amount)} ({formatDate(p.date)})
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
          <span>{formatCurrency(0)} (Start)</span>
          <span className="font-bold text-slate-600">
            {sortedPayments.length} Payment Event{sortedPayments.length === 1 ? '' : 's'}
          </span>
          <span>{formatCurrency(totalAmount)} (Target)</span>
        </div>
      </div>

      {/* Chronological Timeline Events Vertical Tree */}
      <div className="space-y-3 pt-1">
        <h5 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          Chronological Event Log ({timelineEvents.length} Milestones)
        </h5>

        <div className="relative pl-4 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
          {timelineEvents.map((event, index) => {
            const isCreation = event.type === 'creation';

            return (
              <div key={event.id} className="relative flex items-start gap-3 group">
                {/* Timeline Dot Icon */}
                <div
                  className={`absolute -left-4 top-1.5 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-transform group-hover:scale-125 z-10 ${
                    isCreation
                      ? 'bg-slate-700 border-white text-white'
                      : event.runningBalanceDue === 0
                      ? 'bg-emerald-600 border-white text-white'
                      : 'bg-indigo-600 border-white text-white'
                  }`}
                >
                  {isCreation ? (
                    <div className="w-1.5 h-1.5 bg-white rounded-full" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                </div>

                {/* Event Card Content */}
                <div
                  className={`flex-1 p-3.5 rounded-xl border transition-all text-xs shadow-2xs ${
                    isCreation
                      ? 'bg-white border-slate-200'
                      : 'bg-white border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-black text-slate-900 text-sm">{event.title}</span>
                      <span
                        className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${event.statusBadge.bgClass} ${event.statusBadge.textClass} ${event.statusBadge.borderClass}`}
                      >
                        {event.statusBadge.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-slate-400 font-medium text-[11px]">
                      <span>{formatDate(event.date)}</span>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        {isCreation ? 'Initial Total Bill' : 'Amount Paid'}
                      </span>
                      <span
                        className={`font-black text-sm ${
                          isCreation ? 'text-slate-800' : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(event.amount)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Cumulative Paid
                      </span>
                      <span className="font-bold text-slate-700">
                        {formatCurrency(event.runningTotalPaid)}
                      </span>
                    </div>

                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">
                        Remaining Balance
                      </span>
                      <span
                        className={`font-black ${
                          event.runningBalanceDue === 0 ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {formatCurrency(event.runningBalanceDue)}
                      </span>
                    </div>
                  </div>

                  {/* Payment Metadata (Mode & Ref) */}
                  {!isCreation && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                      <div className="flex items-center gap-3">
                        {event.mode && (
                          <span className="flex items-center gap-1 font-semibold text-slate-700">
                            <CreditCard className="w-3 h-3 text-indigo-500" />
                            {getModeLabel(event.mode)}
                          </span>
                        )}
                        {event.referenceNo && (
                          <span className="font-mono bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-slate-800 font-bold">
                            Ref: {event.referenceNo}
                          </span>
                        )}
                      </div>

                      {isCustomer && (
                        <button
                          type="button"
                          onClick={() => {
                            const originalPayment = bill.customerPayments?.find((cp) => cp.id === event.id) || {
                              id: event.id,
                              date: event.date,
                              amount: event.amount,
                              mode: (event.mode as PaymentMode) || 'bank_transfer',
                              referenceNo: event.referenceNo,
                            };
                            generatePaymentReceiptPdf(bill, originalPayment);
                          }}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[11px] rounded-lg border border-emerald-300 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer active:scale-95 ml-auto"
                          title="Download official PDF confirmation receipt for this customer payment"
                        >
                          <Download className="w-3 h-3 text-emerald-600" />
                          <span>Download Receipt PDF</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
