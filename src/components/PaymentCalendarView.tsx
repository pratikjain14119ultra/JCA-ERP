import React, { useState, useMemo } from 'react';
import { Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Building2,
  ArrowRight,
  X,
  Filter,
  IndianRupee,
  Info,
} from 'lucide-react';

interface Props {
  bills: Bill[];
  onSelectBill: (bill: Bill) => void;
  onNewBill?: () => void;
}

export const PaymentCalendarView: React.FC<Props> = ({ bills, onSelectBill, onNewBill }) => {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  // Navigation handlers
  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(today.toISOString().split('T')[0]);
  };

  // Month Title
  const monthTitle = currentDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  // Map bills by dueDate (YYYY-MM-DD)
  const billsByDueDate = useMemo(() => {
    const map: Record<string, Bill[]> = {};
    bills.forEach((b) => {
      if (!b.dueDate) return;
      // standard YYYY-MM-DD
      const dateKey = b.dueDate.split('T')[0];
      if (!map[dateKey]) {
        map[dateKey] = [];
      }
      map[dateKey].push(b);
    });
    return map;
  }, [bills]);

  // Calendar Days Calculation
  const calendarGrid = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const lastDayOfMonth = new Date(year, month + 1, 0);

    // Day of week index (0 = Sun, 1 = Mon, ..., 6 = Sat)
    const startingDayOfWeek = firstDayOfMonth.getDay();
    const totalDays = lastDayOfMonth.getDate();

    const gridDays: {
      date: Date;
      dateStr: string;
      isCurrentMonth: boolean;
      isToday: boolean;
      billsDue: Bill[];
    }[] = [];

    const todayStr = new Date().toISOString().split('T')[0];

    // Previous month padding days
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const pDate = new Date(year, month - 1, prevMonthLastDay - i);
      const dateStr = pDate.toISOString().split('T')[0];
      gridDays.push({
        date: pDate,
        dateStr,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        billsDue: billsByDueDate[dateStr] || [],
      });
    }

    // Current month days
    for (let day = 1; day <= totalDays; day++) {
      const cDate = new Date(year, month, day);
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      gridDays.push({
        date: cDate,
        dateStr,
        isCurrentMonth: true,
        isToday: dateStr === todayStr,
        billsDue: billsByDueDate[dateStr] || [],
      });
    }

    // Next month padding days to complete 35 or 42 grid cells
    const remainingCells = (7 - (gridDays.length % 7)) % 7;
    for (let i = 1; i <= remainingCells; i++) {
      const nDate = new Date(year, month + 1, i);
      const dateStr = nDate.toISOString().split('T')[0];
      gridDays.push({
        date: nDate,
        dateStr,
        isCurrentMonth: false,
        isToday: dateStr === todayStr,
        billsDue: billsByDueDate[dateStr] || [],
      });
    }

    return gridDays;
  }, [year, month, billsByDueDate]);

  // Selected date bills
  const selectedDateBills = selectedDateStr ? billsByDueDate[selectedDateStr] || [] : [];

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
      {/* Calendar Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-500/15 text-indigo-600 rounded-xl">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
              <span>{monthTitle} Payment Calendar</span>
              <span className="text-[10px] font-extrabold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full border border-indigo-200">
                Due Date Perspective
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              Interactive timeline showing invoice due dates and collection targets
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={goToToday}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold rounded-xl transition-all cursor-pointer"
          >
            Today
          </button>
          <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={prevMonth}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition-all cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition-all cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50/80 p-2.5 rounded-xl border border-slate-200/80 text-slate-600">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-bold text-slate-700">Status Colors:</span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span className="text-[11px] font-medium">Unpaid / Overdue</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-[11px] font-medium">Partially Paid</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-medium">Fully Paid</span>
          </span>
        </div>

        <span className="text-[11px] text-slate-400 italic">
          Click any date cell to view detailed due invoices
        </span>
      </div>

      {/* Main Grid + Sidebar Split */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Calendar Grid (3 Cols on lg) */}
        <div className="lg:col-span-3 space-y-1">
          {/* Day Headers */}
          <div className="grid grid-cols-7 text-center font-black text-[11px] text-slate-400 uppercase tracking-wider pb-1">
            {dayNames.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Grid Cells */}
          <div className="grid grid-cols-7 gap-1 bg-slate-200 p-1 rounded-2xl border border-slate-200">
            {calendarGrid.map((cell) => {
              const hasBills = cell.billsDue.length > 0;
              const isSelected = selectedDateStr === cell.dateStr;

              // Total due on this day
              const totalAmountDue = cell.billsDue.reduce(
                (sum, b) => sum + (b.customerBalanceDue || 0),
                0
              );

              const hasUnpaid = cell.billsDue.some((b) => b.paymentStatus === 'UNPAID');
              const hasPartial = cell.billsDue.some((b) => b.paymentStatus === 'PARTIAL');

              let badgeBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
              if (hasUnpaid) {
                badgeBg = 'bg-rose-50 text-rose-700 border-rose-200';
              } else if (hasPartial) {
                badgeBg = 'bg-amber-50 text-amber-700 border-amber-200';
              }

              return (
                <div
                  key={cell.dateStr}
                  onClick={() => setSelectedDateStr(cell.dateStr)}
                  className={`min-h-[78px] p-1.5 rounded-xl transition-all cursor-pointer flex flex-col justify-between ${
                    cell.isCurrentMonth ? 'bg-white' : 'bg-slate-50/70 text-slate-300'
                  } ${
                    cell.isToday
                      ? 'ring-2 ring-indigo-600 bg-indigo-50/30 font-bold'
                      : ''
                  } ${
                    isSelected
                      ? 'ring-2 ring-indigo-500 bg-indigo-50/60 shadow-xs'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  {/* Date Header inside cell */}
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-black ${
                        cell.isToday
                          ? 'w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px]'
                          : cell.isCurrentMonth
                          ? 'text-slate-800'
                          : 'text-slate-300'
                      }`}
                    >
                      {cell.date.getDate()}
                    </span>

                    {hasBills && (
                      <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded-full bg-stone-800 text-stone-100">
                        {cell.billsDue.length}
                      </span>
                    )}
                  </div>

                  {/* Bill Summaries inside cell */}
                  {hasBills ? (
                    <div className="space-y-1 mt-1">
                      <div
                        className={`text-[10px] font-extrabold px-1 py-0.5 rounded border truncate ${badgeBg}`}
                        title={`${cell.billsDue.length} bills due: ${formatCurrency(
                          totalAmountDue
                        )}`}
                      >
                        {formatCurrency(totalAmountDue)}
                      </div>
                      <div className="hidden sm:block text-[9px] text-slate-500 truncate font-semibold">
                        {cell.billsDue[0].customerName}
                        {cell.billsDue.length > 1 && ` +${cell.billsDue.length - 1}`}
                      </div>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-200 select-none">-</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sidebar: Details for Selected Date */}
        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/90 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between border-b border-slate-200 pb-2 mb-3">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800">
                  {selectedDateStr ? formatDate(selectedDateStr) : 'Select a Date'}
                </h4>
                <p className="text-[10px] text-slate-400">
                  {selectedDateBills.length} Invoice{selectedDateBills.length === 1 ? '' : 's'} Due
                </p>
              </div>

              {selectedDateStr && (
                <button
                  type="button"
                  onClick={() => setSelectedDateStr(null)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {!selectedDateStr ? (
              <div className="text-center py-8 text-slate-400 space-y-2">
                <Info className="w-8 h-8 mx-auto opacity-40 text-indigo-500" />
                <p className="text-xs font-bold text-slate-600">Click Any Date Cell</p>
                <p className="text-[11px] text-slate-400">
                  Select a calendar day to inspect upcoming invoice collection targets.
                </p>
              </div>
            ) : selectedDateBills.length === 0 ? (
              <div className="text-center py-8 text-slate-400 space-y-2 bg-white/70 rounded-xl border border-dashed border-slate-200">
                <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 opacity-80" />
                <p className="text-xs font-bold text-slate-700">No Bills Due on This Date</p>
                <p className="text-[11px] text-slate-400">
                  No pending client balances scheduled for collection on {formatDate(selectedDateStr)}.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                {selectedDateBills.map((bill) => (
                  <div
                    key={bill.id}
                    onClick={() => onSelectBill(bill)}
                    className="p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-400 hover:shadow-xs transition-all cursor-pointer group space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-black text-slate-900 text-xs group-hover:text-indigo-600">
                        #{bill.billNumber}
                      </span>
                      <span
                        className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${
                          bill.paymentStatus === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : bill.paymentStatus === 'PARTIAL'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {bill.paymentStatus}
                      </span>
                    </div>

                    <p className="text-xs font-bold text-slate-700 truncate">{bill.customerName}</p>

                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                      <span className="text-slate-400">Balance Due:</span>
                      <span className="font-extrabold text-slate-900">
                        {formatCurrency(bill.customerBalanceDue)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {onNewBill && (
            <button
              type="button"
              onClick={onNewBill}
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>+ Create Invoice for Date</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
