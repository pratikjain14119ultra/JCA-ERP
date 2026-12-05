import React, { useState, useEffect } from 'react';
import {
  Activity,
  Clock,
  PlusCircle,
  FileEdit,
  Trash2,
  CreditCard,
  ReceiptIndianRupee,
  Package,
  UserCheck,
  RefreshCw,
  Trash,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  Zap,
} from 'lucide-react';
import { PendingSyncItem } from './OfflineSyncManager';

const STORAGE_KEY = 'jainam_recent_activity_history';
const QUEUE_KEY = 'jainam_pending_offline_queue';

const INITIAL_DEMO_ACTIVITIES: PendingSyncItem[] = [
  {
    id: 'demo-act-1',
    type: 'CREATE_BILL',
    summary: 'Created Invoice #JP-2026-089 for Arihant Fabrics',
    timestamp: '10:45 AM',
    status: 'synced',
  },
  {
    id: 'demo-act-2',
    type: 'PAYMENT',
    summary: 'Received Customer Payment ₹45,000 (Ref: HDFC UPI)',
    timestamp: '10:30 AM',
    status: 'synced',
  },
  {
    id: 'demo-act-3',
    type: 'EXPENSE',
    summary: 'Added Expense ₹2,400 (Factory Electrical Maintenance)',
    timestamp: '09:15 AM',
    status: 'synced',
  },
  {
    id: 'demo-act-4',
    type: 'STOCK_UPDATE',
    summary: 'Updated inventory for Poly Film Roll (350 Micron)',
    timestamp: 'Yesterday',
    status: 'synced',
  },
  {
    id: 'demo-act-5',
    type: 'PARTY_UPDATE',
    summary: 'Saved Party details for Vardhman Textiles (GSTIN Verified)',
    timestamp: 'Yesterday',
    status: 'synced',
  },
];

export const RecentActivityWidget: React.FC = () => {
  const [activities, setActivities] = useState<PendingSyncItem[]>(() => {
    try {
      const historyStr = localStorage.getItem(STORAGE_KEY);
      if (historyStr) {
        const parsed = JSON.parse(historyStr);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const queueStr = localStorage.getItem(QUEUE_KEY);
      if (queueStr) {
        const parsedQueue = JSON.parse(queueStr);
        if (Array.isArray(parsedQueue) && parsedQueue.length > 0) return parsedQueue;
      }
    } catch (e) {
      // ignore JSON errors
    }
    return INITIAL_DEMO_ACTIVITIES;
  });

  const [showAll, setShowAll] = useState<boolean>(false);

  // Sync state with custom event & localStorage
  const reloadActivities = () => {
    try {
      const historyStr = localStorage.getItem(STORAGE_KEY);
      if (historyStr) {
        const parsed = JSON.parse(historyStr);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setActivities(parsed);
          return;
        }
      }
      const queueStr = localStorage.getItem(QUEUE_KEY);
      if (queueStr) {
        const parsedQueue = JSON.parse(queueStr);
        if (Array.isArray(parsedQueue) && parsedQueue.length > 0) {
          setActivities(parsedQueue);
          return;
        }
      }
    } catch (e) {}
    setActivities(INITIAL_DEMO_ACTIVITIES);
  };

  useEffect(() => {
    const handleNewAction = (e: CustomEvent<PendingSyncItem>) => {
      if (e.detail) {
        setActivities((prev) => {
          const updated = [e.detail, ...prev.filter((x) => x.id !== e.detail.id)].slice(0, 30);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          } catch (err) {}
          return updated;
        });
      }
    };

    window.addEventListener('jainam_offline_action' as any, handleNewAction);
    return () => {
      window.removeEventListener('jainam_offline_action' as any, handleNewAction);
    };
  }, []);

  const handleClearHistory = () => {
    if (window.confirm('Clear recent activity log on this device?')) {
      setActivities([]);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const visibleItems = showAll ? activities : activities.slice(0, 5);

  const getActionConfig = (type: PendingSyncItem['type']) => {
    switch (type) {
      case 'CREATE_BILL':
        return {
          label: 'Bill Created',
          icon: PlusCircle,
          color: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
          badge: 'bg-emerald-100/80 text-emerald-800',
        };
      case 'EDIT_BILL':
        return {
          label: 'Bill Updated',
          icon: FileEdit,
          color: 'bg-amber-50 text-amber-700 border-amber-200/80',
          badge: 'bg-amber-100/80 text-amber-800',
        };
      case 'DELETE_BILL':
        return {
          label: 'Bill Deleted',
          icon: Trash2,
          color: 'bg-rose-50 text-rose-700 border-rose-200/80',
          badge: 'bg-rose-100/80 text-rose-800',
        };
      case 'PAYMENT':
        return {
          label: 'Payment Entry',
          icon: CreditCard,
          color: 'bg-teal-50 text-teal-700 border-teal-200/80',
          badge: 'bg-teal-100/80 text-teal-800',
        };
      case 'EXPENSE':
        return {
          label: 'Expense Logged',
          icon: ReceiptIndianRupee,
          color: 'bg-purple-50 text-purple-700 border-purple-200/80',
          badge: 'bg-purple-100/80 text-purple-800',
        };
      case 'STOCK_UPDATE':
        return {
          label: 'Stock Update',
          icon: Package,
          color: 'bg-sky-50 text-sky-700 border-sky-200/80',
          badge: 'bg-sky-100/80 text-sky-800',
        };
      case 'PARTY_UPDATE':
        return {
          label: 'Party Profile',
          icon: UserCheck,
          color: 'bg-indigo-50 text-indigo-700 border-indigo-200/80',
          badge: 'bg-indigo-100/80 text-indigo-800',
        };
      default:
        return {
          label: 'System Action',
          icon: Zap,
          color: 'bg-slate-50 text-slate-700 border-slate-200/80',
          badge: 'bg-slate-100 text-slate-800',
        };
    }
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs space-y-4">
      {/* Widget Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100 shadow-2xs">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">Recent Activity</h3>
              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Live Stream
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Compact scrollable snapshot of your latest edits and recorded offline actions
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {activities.length > 5 && (
            <button
              type="button"
              onClick={() => setShowAll(!showAll)}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition-all cursor-pointer border border-indigo-200/60 flex items-center gap-1"
            >
              <span>{showAll ? 'Show Top 5' : `View All (${activities.length})`}</span>
              <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showAll ? 'rotate-90' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={reloadActivities}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            title="Refresh activity history"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {activities.length > 0 && (
            <button
              type="button"
              onClick={handleClearHistory}
              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
              title="Clear activity log"
            >
              <Trash className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Scrollable List (Last 5 or All) */}
      {visibleItems.length === 0 ? (
        <div className="py-8 text-center space-y-2 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
          <Clock className="w-8 h-8 mx-auto text-slate-300" />
          <p className="text-xs font-bold text-slate-600">No Recent Activity Logged</p>
          <p className="text-[11px] text-slate-400">
            Actions like creating bills, logging payments, and editing parties will automatically appear here.
          </p>
        </div>
      ) : (
        <div className="max-h-64 overflow-y-auto pr-1 space-y-2.5 custom-scrollbar">
          {visibleItems.map((item, idx) => {
            const config = getActionConfig(item.type);
            const Icon = config.icon;

            return (
              <div
                key={item.id || idx}
                className="p-3 bg-slate-50/70 hover:bg-white hover:shadow-xs border border-slate-200/60 hover:border-slate-300 rounded-xl transition-all flex items-start justify-between gap-3 group"
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-xl shrink-0 border ${config.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md ${config.badge}`}
                      >
                        {config.label}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-300" />
                        {item.timestamp}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-800 leading-snug group-hover:text-slate-900">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-1 pt-0.5">
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60"
                    title="Saved locally & synced"
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Saved
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer Info Pill */}
      <div className="pt-2 flex items-center justify-between text-[11px] text-slate-500 font-medium border-t border-slate-100 flex-wrap gap-2">
        <span className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          <span>Showing last {visibleItems.length} recorded action(s)</span>
        </span>
        <span className="text-slate-400">All edits saved automatically to device storage</span>
      </div>
    </div>
  );
};
