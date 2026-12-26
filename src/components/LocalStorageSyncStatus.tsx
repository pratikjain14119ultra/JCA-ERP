import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Cloud,
  CheckCircle2,
  HardDrive,
  Lock,
  Download,
  Info,
  X,
  Database,
  RefreshCw,
  Globe,
  Smartphone,
  ExternalLink,
  Sparkles,
  Wrench,
  Layers,
} from 'lucide-react';
import { StorageDiagnosticsModal } from './StorageDiagnosticsModal';
import { notifyStorageSynced } from '../utils/storageSync';
import { CURRENT_APP_VERSION } from '../utils/VersionManager';

export { notifyStorageSynced };

export const LocalStorageSyncStatus: React.FC = () => {
  const [lastSyncedTime, setLastSyncedTime] = useState<Date>(() => {
    const saved = localStorage.getItem('jainam_last_storage_save_time');
    return saved ? new Date(saved) : new Date();
  });
  const [lastAction, setLastAction] = useState<string>('Auto-Saved to LocalStorage');
  const [timeAgoText, setTimeAgoText] = useState<string>('Just now');
  const [isFlashing, setIsFlashing] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState<boolean>(false);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);

  const lastSyncedTimeRef = useRef<Date>(lastSyncedTime);
  const flashTimerRef = useRef<any>(null);

  // Sync mode state: 'local' | 'cloud'
  const [syncMode, setSyncMode] = useState<'local' | 'cloud'>(() => {
    return (localStorage.getItem('jainam_sync_mode') as 'local' | 'cloud') || 'local';
  });

  const [simulatedCloudEndpoint, setSimulatedCloudEndpoint] = useState<string>(() => {
    return localStorage.getItem('jainam_cloud_endpoint') || '';
  });

  // Helper to format relative time
  const getRelativeTimeText = (date: Date) => {
    const now = new Date();
    const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffSec < 5) return 'Just now';
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const triggerFlash = (actionText?: string) => {
    const now = new Date();
    lastSyncedTimeRef.current = now;
    setLastSyncedTime(now);
    if (actionText) setLastAction(actionText);
    setTimeAgoText('Just now');
    setIsFlashing(true);

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setIsFlashing(false), 1600);
  };

  useEffect(() => {
    const handleSyncEvent = (e: any) => {
      triggerFlash(e.detail?.taskName);
    };

    const handleOfflineAction = (e: any) => {
      triggerFlash(e.detail?.summary);
    };

    const handleWindowStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith('jainam_')) {
        triggerFlash(`Tab Synced (${e.key.replace('jainam_', '')})`);
      }
    };

    const handleConflictResolved = (e: any) => {
      triggerFlash('Concurrent Tab Merged');
      setConflictNotice(e.detail?.summary || 'Reconciled simultaneous edits from another tab.');
      setTimeout(() => setConflictNotice(null), 8000);
    };

    window.addEventListener('jainam_storage_synced', handleSyncEvent);
    window.addEventListener('jainam_offline_action' as any, handleOfflineAction);
    window.addEventListener('storage', handleWindowStorage);
    window.addEventListener('jainam_storage_conflict_resolved' as any, handleConflictResolved);

    // Periodic timer to update "x time ago" display
    const interval = setInterval(() => {
      setTimeAgoText(getRelativeTimeText(lastSyncedTimeRef.current));
    }, 5000);

    return () => {
      window.removeEventListener('jainam_storage_synced', handleSyncEvent);
      window.removeEventListener('jainam_offline_action' as any, handleOfflineAction);
      window.removeEventListener('storage', handleWindowStorage);
      window.removeEventListener('jainam_storage_conflict_resolved' as any, handleConflictResolved);
      clearInterval(interval);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const handleToggleSyncMode = (mode: 'local' | 'cloud') => {
    setSyncMode(mode);
    localStorage.setItem('jainam_sync_mode', mode);
    notifyStorageSynced(`Changed Sync Mode to ${mode === 'local' ? 'Local Only' : 'Cloud Synced'}`);
  };

  const handleExportJsonBackup = () => {
    const backupData: Record<string, any> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('jainam_')) {
        try {
          backupData[key] = JSON.parse(localStorage.getItem(key) || '""');
        } catch (e) {
          backupData[key] = localStorage.getItem(key);
        }
      }
    }

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `JainamERP_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <>
      {/* Concurrent Multi-Tab Reconciliation Alert */}
      {conflictNotice && (
        <div className="fixed top-16 right-4 z-50 flex items-center gap-2 px-3 py-2 bg-indigo-900/90 text-indigo-100 border border-indigo-500 rounded-xl shadow-xl text-xs backdrop-blur-md animate-in fade-in slide-in-from-top-2">
          <Layers className="w-4 h-4 text-indigo-400 shrink-0 animate-pulse" />
          <div className="flex-1 font-medium">{conflictNotice}</div>
          <button
            type="button"
            onClick={() => setConflictNotice(null)}
            className="text-indigo-300 hover:text-white ml-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Navbar Sync Status Indicator Chip */}
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        className={`inline-flex items-center gap-2 px-2.5 py-1 text-xs font-bold rounded-lg border transition-all duration-300 select-none cursor-pointer ${
          isFlashing
            ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100 ring-2 ring-emerald-500/50 shadow-emerald-900/50 shadow-sm scale-102'
            : 'bg-slate-800/90 border-slate-700/80 hover:border-emerald-500/50 text-slate-200 hover:text-white'
        }`}
        title="Local Storage Sync Status: All data is saved safely in browser storage. Click to manage storage & backups."
      >
        {/* Pulse Dot Indicator */}
        <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
          <span
            className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-emerald-400"
          ></span>
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              isFlashing ? 'bg-emerald-300 ring-2 ring-emerald-200' : 'bg-emerald-500'
            }`}
          ></span>
        </span>

        {/* Sync Status Badge Text & Green Checkmark */}
        <div className="flex items-center gap-1.5 text-[11px] font-extrabold">
          <CheckCircle2 className={`w-3.5 h-3.5 text-emerald-400 shrink-0 ${isFlashing ? 'animate-bounce' : ''}`} />
          <span className="text-emerald-300">
            {isFlashing ? 'Saved to LocalStorage!' : 'Sync Status: Saved'}
          </span>

          <span className="hidden sm:inline text-slate-400 font-medium text-[10px]">
            • {timeAgoText}
          </span>
        </div>
      </button>

      {/* Data Security & Sync Info Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-xs font-sans animate-in fade-in duration-150">
          <div className="bg-[#FAF8F5] rounded-2xl max-w-2xl w-full shadow-2xl border border-[#DFD8CC] overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="bg-[#FAF7F2] text-stone-900 p-5 flex items-center justify-between shrink-0 border-b border-[#DFD8CC]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/10 text-amber-800 rounded-xl border border-amber-500/20">
                  <ShieldCheck className="w-6 h-6 text-amber-700" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-base text-stone-900 tracking-tight">
                      Data Storage & Sync Security
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        syncMode === 'local'
                          ? 'bg-amber-100 text-amber-900 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      }`}
                    >
                      {syncMode === 'local' ? 'Local Only' : 'Cloud Synced'}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 mt-0.5">
                    Managing browser persistence, privacy guarantees & deployment launch options
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-200/60 transition-colors cursor-pointer border border-[#DFD8CC]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-[#FAF8F5]">
              {/* Current Status Box */}
              <div
                className={`p-4 rounded-xl border ${
                  syncMode === 'local'
                    ? 'bg-amber-50/70 border-amber-200/90'
                    : 'bg-emerald-50/70 border-emerald-200/90'
                }`}
              >
                <div className="flex items-start gap-3">
                  {syncMode === 'local' ? (
                    <div className="p-2 bg-amber-100 text-amber-800 rounded-lg shrink-0 mt-0.5">
                      <Lock className="w-5 h-5" />
                    </div>
                  ) : (
                    <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg shrink-0 mt-0.5">
                      <Cloud className="w-5 h-5" />
                    </div>
                  )}

                  <div className="space-y-1">
                    <h4 className="font-extrabold text-stone-900 text-sm">
                      {syncMode === 'local'
                        ? '100% Private Local Storage Active'
                        : 'Remote Cloud Sync Mode Enabled'}
                    </h4>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      {syncMode === 'local'
                        ? 'Your GST bills, client ledgers, rate calculations, and catalog data are saved securely inside your browser local vault. No external server can read your confidential financial figures.'
                        : `Your sessions are prepared to sync with your remote cloud endpoint: ${simulatedCloudEndpoint}. Data changes automatically sync across connected browsers.`}
                    </p>
                    <div className="text-[11px] font-bold text-stone-500 pt-1">
                      Last Saved: {lastSyncedTime.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'medium' })} ({lastAction})
                    </div>
                  </div>
                </div>
              </div>

              {/* Mode Toggle Switch */}
              <div className="bg-[#FAF7F2] p-4 rounded-xl border border-[#DFD8CC] space-y-3">
                <h4 className="font-bold text-stone-800 text-xs uppercase tracking-wider">
                  Select System Storage Mode
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleSyncMode('local')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                      syncMode === 'local'
                        ? 'bg-white border-amber-600 ring-2 ring-amber-600/20 shadow-xs'
                        : 'bg-white/70 border-[#DFD8CC] hover:border-stone-400'
                    }`}
                  >
                    <HardDrive
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        syncMode === 'local' ? 'text-amber-600' : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="font-extrabold text-slate-900 text-xs flex items-center justify-between">
                        <span>Local Only (Browser Vault)</span>
                        {syncMode === 'local' && (
                          <CheckCircle2 className="w-4 h-4 text-amber-600" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Maximum data privacy. Zero network overhead. Works 100% offline.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleSyncMode('cloud')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                      syncMode === 'cloud'
                        ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs'
                        : 'bg-white/60 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <Cloud
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        syncMode === 'cloud' ? 'text-emerald-600' : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="font-extrabold text-slate-900 text-xs flex items-center justify-between">
                        <span>Synced (Cloud Connected)</span>
                        {syncMode === 'cloud' && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Multi-user central sync for factory admin & multi-device launch.
                      </p>
                    </div>
                  </button>
                </div>

                {syncMode === 'cloud' && (
                  <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">API Endpoint:</span>
                    <input
                      type="text"
                      value={simulatedCloudEndpoint}
                      onChange={(e) => {
                        setSimulatedCloudEndpoint(e.target.value);
                        localStorage.setItem('jainam_cloud_endpoint', e.target.value);
                      }}
                      className="flex-1 text-xs px-2.5 py-1 bg-white border border-slate-300 rounded-lg font-mono focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>

              {/* Data Backup & Diagnostics */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 bg-indigo-50/60 rounded-xl border border-indigo-100 flex flex-col justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg shrink-0">
                      <Database className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-slate-900 text-xs">
                        Safety Export JSON Backup
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Download offline JSON file containing all bills & stock.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleExportJsonBackup}
                    className="w-full py-2 px-3 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Backup JSON</span>
                  </button>
                </div>

                <div className="p-4 bg-slate-100/80 rounded-xl border border-slate-200 flex flex-col justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-stone-200 text-stone-800 rounded-lg shrink-0">
                      <Wrench className="w-5 h-5 text-amber-700" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-stone-900 text-xs">
                        Storage Diagnostics & Fix
                      </h4>
                      <p className="text-[11px] text-stone-500">
                        Scan localStorage keys & auto-fix corrupt JSON records.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsDiagnosticsOpen(true)}
                    className="w-full py-2 px-3 text-xs font-extrabold bg-[#EFECE6] hover:bg-[#E5DFD5] text-stone-900 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 border border-[#DFD8CC] shadow-2xs"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Run Diagnostics</span>
                  </button>
                </div>
              </div>

              {/* Software Launch & Auto-Update Guidance Box */}
              <div className="p-4 bg-[#FAF7F2] text-stone-800 rounded-xl border border-[#DFD8CC] space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-600" />
                  <h4 className="font-extrabold text-xs text-amber-800">
                    Launch & Auto-Update Architecture Guidance
                  </h4>
                </div>
                <p className="text-xs text-stone-600 leading-relaxed">
                  <strong>1. Desktop App (Recommended):</strong> Click <span className="text-amber-800 font-semibold">"Install App"</span> in top navigation. This installs Jainam ERP directly onto your desktop or mobile as a native standalone app without needing build tools.
                  <br />
                  <strong>2. Instant Web Updates:</strong> When hosted on Cloud Run or Web domain, any code updates you publish automatically reflect live for all users instantly upon refresh!
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-[#FAF7F2] p-4 border-t border-[#DFD8CC] flex items-center justify-between shrink-0">
              <span className="text-xs font-semibold text-stone-500">
                Jainam ERP Data Vault v{CURRENT_APP_VERSION}
              </span>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-xs font-extrabold bg-stone-800 hover:bg-stone-700 text-stone-50 rounded-xl transition-colors cursor-pointer border border-stone-700 shadow-2xs"
              >
                Close & Continue
              </button>
            </div>
          </div>
        </div>
      )}
      {/* STORAGE DIAGNOSTICS MODAL */}
      <StorageDiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
        onNotify={(msg) => notifyStorageSynced(msg)}
      />
    </>
  );
};
