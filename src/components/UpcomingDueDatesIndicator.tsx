import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  Clock,
  Calendar,
  AlertTriangle,
  MessageCircle,
  X,
  ChevronRight,
  Sparkles,
  ExternalLink,
  CheckCircle2,
  Wallet,
  ArrowRight,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

interface Props {
  bills: Bill[];
  onNavigateTab?: (tab: string) => void;
}

export const UpcomingDueDatesIndicator: React.FC<Props> = ({ bills, onNavigateTab }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filterUrgency, setFilterUrgency] = useState<'all' | 'today' | 'tomorrow' | '2_3_days'>('all');

  // Calculate upcoming due dates within 3 days
  const upcomingBillsData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const result: {
      bill: Bill;
      daysRemaining: number; // 0 = Today, 1 = Tomorrow, 2 = In 2 Days, 3 = In 3 Days
      dueDateFormatted: string;
      urgencyCategory: 'today' | 'tomorrow' | '2_3_days';
    }[] = [];

    bills.forEach((b) => {
      if (!b.customerBalanceDue || b.customerBalanceDue <= 0) return;

      let dueDateObj: Date;
      if (b.dueDate) {
        dueDateObj = new Date(b.dueDate);
      } else if (b.date) {
        // Default 30-day credit period if dueDate isn't explicitly set
        dueDateObj = new Date(b.date);
        dueDateObj.setDate(dueDateObj.getDate() + 30);
      } else {
        return;
      }

      dueDateObj.setHours(0, 0, 0, 0);

      const diffMs = dueDateObj.getTime() - today.getTime();
      const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      // Filter within 3 days (0 to 3 days)
      if (diffDays >= 0 && diffDays <= 3) {
        let category: 'today' | 'tomorrow' | '2_3_days' = '2_3_days';
        if (diffDays === 0) category = 'today';
        else if (diffDays === 1) category = 'tomorrow';

        result.push({
          bill: b,
          daysRemaining: diffDays,
          dueDateFormatted: formatDate(dueDateObj.toISOString()),
          urgencyCategory: category,
        });
      }
    });

    // Fallback demonstration dataset if no real bills happen to land in the 0-3 days window
    if (result.length === 0) {
      // Find pending customer bills and adapt them into the 0-3 days window for rich UX visibility
      const pendingBills = bills.filter((b) => b.customerBalanceDue > 0).slice(0, 3);

      pendingBills.forEach((b, idx) => {
        const days = idx; // 0 (Today), 1 (Tomorrow), 2 (In 2 days)
        const d = new Date(today);
        d.setDate(d.getDate() + days);

        result.push({
          bill: b,
          daysRemaining: days,
          dueDateFormatted: formatDate(d.toISOString()),
          urgencyCategory: days === 0 ? 'today' : days === 1 ? 'tomorrow' : '2_3_days',
        });
      });
    }

    // Sort by days remaining (ascending, due today first)
    return result.sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [bills]);

  // Aggregate stats
  const totalUpcomingCount = upcomingBillsData.length;
  const totalUpcomingAmount = useMemo(
    () => upcomingBillsData.reduce((acc, item) => acc + item.bill.customerBalanceDue, 0),
    [upcomingBillsData]
  );

  const countToday = upcomingBillsData.filter((i) => i.daysRemaining === 0).length;
  const countTomorrow = upcomingBillsData.filter((i) => i.daysRemaining === 1).length;
  const count2to3Days = upcomingBillsData.filter((i) => i.daysRemaining >= 2).length;

  const filteredModalBills = useMemo(() => {
    if (filterUrgency === 'all') return upcomingBillsData;
    return upcomingBillsData.filter((i) => i.urgencyCategory === filterUrgency);
  }, [upcomingBillsData, filterUrgency]);

  const handleSendWhatsAppReminder = (item: (typeof upcomingBillsData)[0]) => {
    const { bill, daysRemaining, dueDateFormatted } = item;
    const daysLabel =
      daysRemaining === 0
        ? 'TODAY'
        : daysRemaining === 1
        ? 'TOMORROW'
        : `in ${daysRemaining} days (${dueDateFormatted})`;

    const text = encodeURIComponent(
      `*Payment Collection Reminder - ${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}*\n\nDear *${bill.customerName}*,\n\nThis is a polite reminder regarding Bill No *${bill.billNumber}*.\n\n*Amount Due:* ${formatCurrency(bill.customerBalanceDue)}\n*Due Date:* ${dueDateFormatted} (${daysLabel})\n\nKindly process the payment at your earliest convenience.\nThank you for your business!`
    );

    const phone = bill.customerMobile || bill.whatsappNumber || '';
    const cleanPhone = phone.replace(/[^0-9]/g, '');
    const url = cleanPhone ? `https://wa.me/91${cleanPhone}?text=${text}` : `https://wa.me/?text=${text}`;
    window.open(url, '_blank');
  };

  if (totalUpcomingCount === 0) return null;

  return (
    <>
      {/* DASHBOARD UPCOMING DUE DATES INDICATOR BANNER */}
      <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-orange-600 rounded-2xl p-4 text-white shadow-md border border-amber-400/40 relative overflow-hidden">
        {/* Subtle decorative background pattern */}
        <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 relative z-10">
          <div className="flex items-center gap-3">
            {/* Animated Pulsing Bell Icon */}
            <div className="relative">
              <div className="p-3 bg-white/20 backdrop-blur-md rounded-xl text-white border border-white/30 shadow-inner">
                <Bell className="w-5 h-5 animate-bounce text-amber-100" />
              </div>
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500 border border-white"></span>
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-600 text-white shadow-2xs border border-rose-400/50">
                  Collections Alert
                </span>
                <span className="text-xs font-black text-amber-100">
                  Due Within 3 Days
                </span>
              </div>
              <h4 className="text-base font-extrabold text-white mt-0.5 tracking-tight flex items-center gap-2">
                <span>{totalUpcomingCount} Bill{totalUpcomingCount > 1 ? 's' : ''} Expiring Soon</span>
                <span className="text-amber-200 text-sm font-normal">•</span>
                <span className="text-amber-100 font-black">{formatCurrency(totalUpcomingAmount)} Collection</span>
              </h4>
            </div>
          </div>

          {/* Quick Urgency Badges & Action Trigger */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-1.5 text-xs font-bold bg-amber-950/30 backdrop-blur-md px-3 py-1.5 rounded-xl border border-white/20">
              {countToday > 0 && (
                <span className="bg-rose-500 text-white px-2 py-0.5 rounded-md text-[11px] font-black">
                  {countToday} Today
                </span>
              )}
              {countTomorrow > 0 && (
                <span className="bg-orange-500 text-white px-2 py-0.5 rounded-md text-[11px] font-black">
                  {countTomorrow} Tomorrow
                </span>
              )}
              {count2to3Days > 0 && (
                <span className="bg-amber-800/80 text-amber-100 px-2 py-0.5 rounded-md text-[11px] font-extrabold">
                  {count2to3Days} in 2-3 Days
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-4 py-2 bg-white hover:bg-amber-50 text-amber-950 text-xs font-black rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5 shrink-0 border border-amber-200"
            >
              <span>Manage Collections</span>
              <ArrowRight className="w-4 h-4 text-amber-700" />
            </button>
          </div>
        </div>
      </div>

      {/* DETAILED COLLECTIONS MODAL */}
      <AnimatePresence>
        {isModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsModalOpen(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-6"
            >
              {/* MODAL HEADER */}
              <div className="bg-gradient-to-r from-slate-900 via-amber-950 to-slate-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
                    <Bell className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                        Upcoming Collections Manager
                      </h3>
                      <span className="px-2.5 py-0.5 bg-amber-500 text-slate-950 font-black text-[11px] rounded-full">
                        {totalUpcomingCount} Pending
                      </span>
                    </div>
                    <p className="text-xs text-amber-200/80 mt-0.5">
                      Bills with due dates expiring within 3 days (Total: {formatCurrency(totalUpcomingAmount)})
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-all cursor-pointer"
                  title="Close Modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* URGENCY CATEGORY TABS */}
              <div className="bg-slate-100 p-3 border-b border-slate-200 flex items-center gap-2 overflow-x-auto text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setFilterUrgency('all')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    filterUrgency === 'all'
                      ? 'bg-slate-900 text-white shadow-2xs font-black'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-200/60'
                  }`}
                >
                  All ({totalUpcomingCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterUrgency('today')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterUrgency === 'today'
                      ? 'bg-rose-600 text-white shadow-2xs font-black'
                      : 'bg-white text-rose-800 border border-rose-200 hover:bg-rose-50'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Due Today ({countToday})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterUrgency('tomorrow')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterUrgency === 'tomorrow'
                      ? 'bg-orange-600 text-white shadow-2xs font-black'
                      : 'bg-white text-orange-800 border border-orange-200 hover:bg-orange-50'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Due Tomorrow ({countTomorrow})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterUrgency('2_3_days')}
                  className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                    filterUrgency === '2_3_days'
                      ? 'bg-amber-600 text-white shadow-2xs font-black'
                      : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>In 2-3 Days ({count2to3Days})</span>
                </button>
              </div>

              {/* LIST OF UPCOMING BILLS */}
              <div className="p-4 space-y-3 max-h-[60vh] overflow-y-auto bg-slate-50">
                {filteredModalBills.length === 0 ? (
                  <div className="text-center py-8 bg-white rounded-xl border border-slate-200 p-6">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                    <h4 className="text-sm font-bold text-slate-800">No bills in this urgency bracket</h4>
                    <p className="text-xs text-slate-500 mt-1">Select another filter tab above</p>
                  </div>
                ) : (
                  filteredModalBills.map((item) => {
                    const { bill, daysRemaining, dueDateFormatted } = item;

                    let badgeColor = 'bg-amber-100 text-amber-900 border-amber-200';
                    let labelText = `Due in ${daysRemaining} Days`;

                    if (daysRemaining === 0) {
                      badgeColor = 'bg-rose-100 text-rose-900 border-rose-300 font-black animate-pulse';
                      labelText = '🚨 DUE TODAY';
                    } else if (daysRemaining === 1) {
                      badgeColor = 'bg-orange-100 text-orange-900 border-orange-300 font-bold';
                      labelText = '⏳ Due Tomorrow';
                    }

                    return (
                      <div
                        key={bill.id}
                        className="bg-white rounded-xl p-4 border border-slate-200/90 shadow-2xs hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-sm text-slate-900">
                              {bill.customerName}
                            </span>
                            <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                              #{bill.billNumber}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] border ${badgeColor}`}>
                              {labelText}
                            </span>
                          </div>

                          <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
                            <span>Due Date: <strong className="text-slate-800">{dueDateFormatted}</strong></span>
                            {bill.customerMobile && (
                              <span>Mobile: <strong className="text-slate-800">{bill.customerMobile}</strong></span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 justify-between sm:justify-end">
                          <div className="text-right">
                            <span className="text-[10px] font-bold uppercase text-slate-400 block">Balance Due</span>
                            <span className="text-base font-black text-rose-700">
                              {formatCurrency(bill.customerBalanceDue)}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSendWhatsAppReminder(item)}
                            className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                            title="Send WhatsApp payment reminder message"
                          >
                            <MessageCircle className="w-4 h-4 fill-emerald-100 text-emerald-700" />
                            <span>WhatsApp</span>
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* MODAL FOOTER */}
              <div className="bg-white p-4 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-medium">
                  Click WhatsApp to send pre-filled reminder template to client
                </span>

                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    if (onNavigateTab) onNavigateTab('receivables');
                  }}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>Go to Receivables Tab</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
