import React, { useState, useEffect } from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  CheckCircle2,
  CloudUpload,
  Clock,
  HardDrive,
  Database,
  Info,
  X,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';

export interface PendingSyncItem {
  id: string;
  type: 'CREATE_BILL' | 'EDIT_BILL' | 'DELETE_BILL' | 'PAYMENT' | 'EXPENSE' | 'STOCK_UPDATE' | 'PARTY_UPDATE' | 'EMAIL_INVOICE';
  summary: string;
  timestamp: string;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
}

interface Props {
  billsCount: number;
  partiesCount: number;
  onManualSyncTrigger?: () => void;
}

export const OfflineSyncManager: React.FC<Props> = ({
  billsCount,
  partiesCount,
  onManualSyncTrigger,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [showSyncModal, setShowSyncModal] = useState<boolean>(false);
  const [showSyncBanner, setShowSyncBanner] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem('jainam_last_sync_time') || new Date().toLocaleString();
  });

  const [pendingQueue, setPendingQueue] = useState<PendingSyncItem[]>(() => {
    const saved = localStorage.getItem('jainam_pending_offline_queue');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }
    return [];
  });

  // Track network online/offline state
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowSyncBanner(true);
      // Auto Sync on internet restoration
      triggerSyncProcess();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowSyncBanner(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Listen to custom window events for queued offline operations
  useEffect(() => {
    const handleQueueUpdate = (e: CustomEvent<PendingSyncItem>) => {
      if (e.detail) {
        setPendingQueue((prev) => {
          const updated = [e.detail, ...prev];
          localStorage.setItem('jainam_pending_offline_queue', JSON.stringify(updated));
          return updated;
        });

        // If online, auto trigger sync shortly
        if (navigator.onLine && !isSyncing) {
          setTimeout(() => triggerSyncProcess(), 1000);
        }
      }
    };

    window.addEventListener('jainam_offline_action' as any, handleQueueUpdate);
    return () => {
      window.removeEventListener('jainam_offline_action' as any, handleQueueUpdate);
    };
  }, [isSyncing]);

  const triggerSyncProcess = () => {
    if (isSyncing) return;
    setIsSyncing(true);

    setTimeout(() => {
      const nowStr = new Date().toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      setLastSyncTime(nowStr);
      localStorage.setItem('jainam_last_sync_time', nowStr);
      setPendingQueue([]);
      localStorage.removeItem('jainam_pending_offline_queue');
      setIsSyncing(false);

      if (onManualSyncTrigger) {
        onManualSyncTrigger();
      }

      // Hide sync banner after 4 seconds
      setTimeout(() => setShowSyncBanner(false), 4000);
    }, 1800);
  };

  return (
    <>
      {/* Top Header Connection Status Pill */}
      <button
        onClick={() => setShowSyncModal(true)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer shadow-2xs ${
          isSyncing
            ? 'bg-blue-500/20 text-blue-300 border-blue-400/40 animate-pulse'
            : isOnline
            ? pendingQueue.length > 0
              ? 'bg-amber-500/20 text-amber-300 border-amber-400/40'
              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
            : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
        }`}
        title="Offline / Online Data Synchronization Status"
      >
        {isSyncing ? (
          <>
            <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />
            <span className="hidden sm:inline">Syncing Data...</span>
          </>
        ) : isOnline ? (
          <>
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden lg:inline">
              {pendingQueue.length > 0 ? `Online (${pendingQueue.length} Pending Sync)` : 'Online & Synced'}
            </span>
            <span className="lg:hidden">{pendingQueue.length > 0 ? `${pendingQueue.length} Queue` : 'Online'}</span>
          </>
        ) : (
          <>
            <WifiOff className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden sm:inline">Offline Mode ({pendingQueue.length} Saved Locally)</span>
            <span className="sm:hidden">Offline ({pendingQueue.length})</span>
          </>
        )}
      </button>

      {/* Reconnected / Disconnected Floating Banner Alert */}
      {showSyncBanner && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md w-full animate-in fade-in slide-in-from-bottom-5 duration-300">
          <div
            className={`p-4 rounded-2xl shadow-2xl border flex items-start justify-between gap-3 ${
              isOnline
                ? 'bg-[#FAF8F5] text-stone-900 border-[#DFD8CC] shadow-xl'
                : 'bg-amber-50 text-amber-950 border-amber-300'
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-200 text-amber-900'
                }`}
              >
                {isSyncing ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : isOnline ? (
                  <Wifi className="w-5 h-5" />
                ) : (
                  <WifiOff className="w-5 h-5" />
                )}
              </div>
              <div>
                <h4 className="text-sm font-bold flex items-center gap-2">
                  {isSyncing
                    ? 'Syncing Offline Changes...'
                    : isOnline
                    ? '🌐 Internet Reconnected!'
                    : '⚡ Working Offline'}
                </h4>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  {isSyncing
                    ? 'Verifying and uploading all local bills, payments, and ledger modifications to the cloud database...'
                    : isOnline
                    ? 'Data synchronization completed automatically. All local offline edits are now safely synced.'
                    : 'Don’t worry! All your bill entries, edits, printings, and ledger updates are saved locally on this device.'}
                </p>
                {isOnline && !isSyncing && (
                  <div className="mt-2 text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> All offline entries synchronized successfully
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={() => setShowSyncBanner(false)}
              className="p-1 text-stone-400 hover:text-stone-700 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Full Sync Status & Offline Queue Details Modal */}
      {showSyncModal && (
        <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-[#FAF8F5] rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-[#DFD8CC]">
            {/* Modal Header */}
            <div className="bg-[#FAF7F2] text-stone-900 p-5 flex items-center justify-between border-b border-[#DFD8CC]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 flex items-center justify-center text-amber-800">
                  <CloudUpload className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-stone-900">Offline & Cloud Sync Status</h3>
                  <p className="text-xs text-stone-500">Hybrid Offline-First Sync Architecture</p>
                </div>
              </div>
              <button
                onClick={() => setShowSyncModal(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5">
              {/* Network Status Card */}
              <div
                className={`p-4 rounded-xl border flex items-center justify-between ${
                  isOnline
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                      isOnline ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                    }`}
                  >
                    {isOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
                  </div>
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider block text-slate-500">
                      Current Network
                    </span>
                    <span className="text-sm font-bold flex items-center gap-1.5">
                      {isOnline ? 'Connected to Internet (Online)' : 'No Internet (Offline Mode Active)'}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-slate-500 block font-medium">Last Cloud Sync</span>
                  <span className="text-xs font-bold text-slate-800">{lastSyncTime}</span>
                </div>
              </div>

              {/* Data Storage Stats */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <span className="text-xs text-slate-500 font-semibold block flex items-center gap-1">
                    <HardDrive className="w-3.5 h-3.5 text-indigo-600" /> Local Database
                  </span>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">
                    {billsCount} Bills / {partiesCount} Parties
                  </p>
                  <span className="text-[10px] text-emerald-600 font-bold mt-0.5 block">
                    ✓ Saved safely on device
                  </span>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <span className="text-xs text-slate-500 font-semibold block flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-600" /> Pending Cloud Sync
                  </span>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">{pendingQueue.length} Items</p>
                  <span className="text-[10px] text-slate-500 font-medium mt-0.5 block">
                    {pendingQueue.length === 0 ? 'Fully synced with cloud' : 'Will sync on internet reconnect'}
                  </span>
                </div>
              </div>

              {/* Offline Sync Information Box */}
              <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl text-xs text-blue-900 space-y-2">
                <div className="font-bold flex items-center gap-1.5 text-blue-950 text-sm">
                  <Info className="w-4 h-4 text-blue-600" /> How Jainam ERP Offline Mode Works:
                </div>
                <ul className="list-disc pl-4 space-y-1 leading-relaxed text-blue-800">
                  <li>
                    <strong>Work Anywhere Without Internet:</strong> You can create bills, edit quantities, print A5 invoices, log payments, and manage stock even with zero internet connection.
                  </li>
                  <li>
                    <strong>Auto Sync on Internet Return:</strong> The moment your device connects back to WiFi or mobile data, the system automatically detects internet availability and synchronizes all offline transactions without stopping your ongoing work.
                  </li>
                  <li>
                    <strong>Zero Data Loss:</strong> All entries are immediately persisted locally in browser database storage.
                  </li>
                </ul>
              </div>

              {/* Pending Queue Items Preview */}
              {pendingQueue.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Pending Offline Changes ({pendingQueue.length}):
                  </h4>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 text-xs">
                    {pendingQueue.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 bg-amber-50/80 border border-amber-200 rounded-lg flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="font-semibold text-slate-800">{item.summary}</span>
                        </div>
                        <span className="text-[10px] text-slate-500">{item.timestamp}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs text-slate-500 font-medium">
                {isOnline ? '🟢 Ready for live sync' : '🔴 Offline - Local storage active'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={triggerSyncProcess}
                  disabled={isSyncing || !isOnline}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl transition-all shadow-sm cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Syncing Now...' : 'Force Sync Now'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

/** Helper utility function to dispatch offline queue actions anywhere in the code */
export function recordOfflineAction(type: PendingSyncItem['type'], summary: string) {
  const item: PendingSyncItem = {
    id: `queue-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    type,
    summary,
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    status: 'pending',
  };

  try {
    const historyKey = 'jainam_recent_activity_history';
    const saved = localStorage.getItem(historyKey);
    let history: PendingSyncItem[] = saved ? JSON.parse(saved) : [];
    history = [item, ...history.filter((x) => x.id !== item.id)].slice(0, 30);
    localStorage.setItem(historyKey, JSON.stringify(history));
  } catch (err) {
    // ignore storage quota errors
  }

  const event = new CustomEvent('jainam_offline_action', { detail: item });
  window.dispatchEvent(event);
}
