import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  MessageSquare,
  X,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Phone,
  FileText,
  User,
  ExternalLink,
} from 'lucide-react';
import { ScheduledReminder } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { getWhatsAppDirectLink, formatPhoneDisplay } from '../utils/phoneUtils';
import {
  getScheduledReminders,
  deleteScheduledReminder,
  updateScheduledReminder,
} from '../utils/reminderStorage';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  customerId?: string;
  customerName?: string;
}

export const ScheduledRemindersListModal: React.FC<Props> = ({
  isOpen,
  onClose,
  customerId,
  customerName,
}) => {
  const [reminders, setReminders] = useState<ScheduledReminder[]>(() => {
    const all = getScheduledReminders();
    if (customerId) {
      return all.filter((r) => r.customerId === customerId);
    }
    return all;
  });

  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'sent' | 'cancelled'>('all');

  if (!isOpen) return null;

  const refreshList = () => {
    const all = getScheduledReminders();
    if (customerId) {
      setReminders(all.filter((r) => r.customerId === customerId));
    } else {
      setReminders(all);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('Are you sure you want to delete this scheduled reminder?')) {
      deleteScheduledReminder(id);
      refreshList();
    }
  };

  const handleSendWhatsAppNow = (reminder: ScheduledReminder) => {
    const waLinks = getWhatsAppDirectLink(reminder.phone, reminder.message);
    if (waLinks.length > 0 && waLinks[0].url) {
      window.open(waLinks[0].url, '_blank', 'noopener,noreferrer');
      updateScheduledReminder(reminder.id, {
        status: 'sent',
        sentAt: new Date().toISOString(),
      });
      refreshList();
    }
  };

  const handleMarkAsSent = (id: string) => {
    updateScheduledReminder(id, {
      status: 'sent',
      sentAt: new Date().toISOString(),
    });
    refreshList();
  };

  const filtered = reminders.filter((r) => {
    if (filterStatus === 'all') return true;
    return r.status === filterStatus;
  });

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-2xl w-full p-6 text-stone-800 border border-[#DFD8CC] my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#DFD8CC] mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-800 flex items-center justify-center border border-amber-500/20">
              <Calendar className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
                <span>Scheduled WhatsApp Reminders</span>
                {customerName && (
                  <span className="text-xs font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                    {customerName}
                  </span>
                )}
              </h3>
              <p className="text-xs text-stone-600">
                Manage upcoming, due, and sent automated payment notice reminders
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-200/60 transition-colors cursor-pointer border border-[#DFD8CC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Filter Bar */}
        <div className="flex items-center justify-between gap-2 mb-4 text-xs">
          <div className="flex items-center gap-1 bg-[#EFECE6] p-1 rounded-xl border border-[#DFD8CC]">
            <button
              type="button"
              onClick={() => setFilterStatus('all')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterStatus === 'all'
                  ? 'bg-white text-stone-900 shadow-2xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              All ({reminders.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('pending')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterStatus === 'pending'
                  ? 'bg-amber-500 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pending ({reminders.filter((r) => r.status === 'pending').length})
            </button>
            <button
              type="button"
              onClick={() => setFilterStatus('sent')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterStatus === 'sent'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sent ({reminders.filter((r) => r.status === 'sent').length})
            </button>
          </div>
        </div>

        {/* Reminders List */}
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-slate-200/80">
            <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="font-bold text-slate-600 text-sm">No scheduled reminders found</p>
            <p className="text-xs text-slate-400 mt-1">
              Click 'Schedule Reminder' next to an outstanding bill in the ledger to queue a notice.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
            {filtered.map((r) => {
              const isDueNow = r.status === 'pending' && r.scheduledDate <= todayStr;

              return (
                <div
                  key={r.id}
                  className={`p-4 rounded-2xl border transition-all ${
                    isDueNow
                      ? 'bg-amber-50/80 border-amber-300 shadow-xs'
                      : r.status === 'sent'
                      ? 'bg-emerald-50/40 border-emerald-200'
                      : 'bg-white border-slate-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-slate-900 text-sm">
                          {r.customerName}
                        </span>
                        {r.billNumber && (
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                            Bill #{r.billNumber}
                          </span>
                        )}
                        <span className="text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                          Due: {formatCurrency(r.amountDue)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{formatPhoneDisplay(r.phone)}</span>
                        </span>
                        <span className="flex items-center gap-1 font-bold text-slate-700">
                          <Calendar className="w-3 h-3 text-emerald-600" />
                          <span>
                            {formatDate(r.scheduledDate)} {r.scheduledTime && `@ ${r.scheduledTime}`}
                          </span>
                        </span>
                      </div>

                      {r.notes && (
                        <p className="text-[11px] text-slate-600 bg-slate-100/80 p-1.5 rounded-lg italic">
                          Note: {r.notes}
                        </p>
                      )}
                    </div>

                    {/* Status Badge */}
                    <div className="shrink-0 text-right">
                      {isDueNow ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-500 text-white px-2.5 py-1 rounded-full shadow-xs animate-pulse">
                          <AlertCircle className="w-3 h-3" /> Due Today!
                        </span>
                      ) : r.status === 'sent' ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Sent
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200">
                          <Clock className="w-3 h-3" /> Scheduled
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => handleSendWhatsAppNow(r)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl transition-colors cursor-pointer shadow-2xs text-[11px]"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Open WhatsApp & Send</span>
                    </button>

                    <div className="flex items-center gap-2">
                      {r.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleMarkAsSent(r.id)}
                          className="px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                        >
                          Mark as Sent
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(r.id)}
                        className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Delete Scheduled Reminder"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
