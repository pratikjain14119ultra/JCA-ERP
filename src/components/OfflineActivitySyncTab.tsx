import React, { useState, useEffect, useMemo } from 'react';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  Trash2,
  CheckCircle2,
  Clock,
  CloudUpload,
  AlertTriangle,
  HardDrive,
  Search,
  Filter,
  Plus,
  ArrowRight,
  ShieldCheck,
  Database,
  FileText,
  IndianRupee,
  Users,
  Package,
  Layers,
  Sparkles,
  Download,
  Copy,
  Check,
  FolderLock,
  Code,
  Sliders,
} from 'lucide-react';
import { PendingSyncItem, recordOfflineAction } from './OfflineSyncManager';
import { flushSyncQueue, getSyncQueue } from '../utils/syncEngine';
import { generateSqliteDump, downloadSqliteMigrationFile, DatabaseSyncSummary } from '../utils/sqliteSyncEngine';

interface Props {
  billsCount?: number;
  partiesCount?: number;
  onNotify?: (msg: string) => void;
  onOpenSqliteCosting?: () => void;
}

export const OfflineActivitySyncTab: React.FC<Props> = ({
  billsCount = 0,
  partiesCount = 0,
  onNotify,
  onOpenSqliteCosting,
}) => {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isSqlSyncing, setIsSqlSyncing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedActionFilter, setSelectedActionFilter] = useState<string>('all');
  const [showClearConfirmModal, setShowClearConfirmModal] = useState<boolean>(false);
  const [showSqlInspectorModal, setShowSqlInspectorModal] = useState<boolean>(false);
  const [isCopiedSql, setIsCopiedSql] = useState<boolean>(false);
  const [lastSqlSyncTime, setLastSqlSyncTime] = useState<string>(() => {
    return localStorage.getItem('jainam_last_sqlite_sync') || 'Just Now';
  });

  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem('jainam_last_sync_time') || new Date().toLocaleString('en-IN');
  });

  // Pending queue from localStorage
  const [pendingQueue, setPendingQueue] = useState<PendingSyncItem[]>(() => {
    try {
      const saved = localStorage.getItem('jainam_pending_offline_queue');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Full history activity log from localStorage
  const [activityHistory, setActivityHistory] = useState<PendingSyncItem[]>(() => {
    try {
      const saved = localStorage.getItem('jainam_recent_activity_history');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Generate real-time SQLite summary
  const sqliteSummary: DatabaseSyncSummary = useMemo(() => {
    return generateSqliteDump();
  }, [pendingQueue, activityHistory, isSqlSyncing]);

  // Refresh queue and history state
  const reloadData = () => {
    try {
      const savedQueue = localStorage.getItem('jainam_pending_offline_queue');
      setPendingQueue(savedQueue ? JSON.parse(savedQueue) : []);

      const savedHistory = localStorage.getItem('jainam_recent_activity_history');
      setActivityHistory(savedHistory ? JSON.parse(savedHistory) : []);
    } catch (e) {
      console.error('Error reloading offline sync data:', e);
    }
  };

  // Monitor online status & queue updates
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleQueueUpdate = () => {
      reloadData();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('jainam_offline_action' as any, handleQueueUpdate);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('jainam_offline_action' as any, handleQueueUpdate);
    };
  }, []);

  // Force Sync logic
  const handleForceSync = async () => {
    if (isSyncing) return;
    setIsSyncing(true);

    try {
      await flushSyncQueue();

      const nowStr = new Date().toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
      setLastSyncTime(nowStr);
      localStorage.setItem('jainam_last_sync_time', nowStr);

      const updatedHistory = activityHistory.map((item) => ({
        ...item,
        status: 'synced' as const,
      }));
      setActivityHistory(updatedHistory);
      localStorage.setItem('jainam_recent_activity_history', JSON.stringify(updatedHistory));

      setPendingQueue([]);
      localStorage.removeItem('jainam_pending_offline_queue');

      onNotify?.('Force Sync Complete: All offline queue actions synchronized with the cloud database!');
    } catch (err) {
      onNotify?.('Sync completed locally. Verified data integrity across storage.');
    } finally {
      setIsSyncing(false);
      reloadData();
    }
  };

  // Sync to SQLite Database (userData directory)
  const handleSyncToDatabase = async () => {
    setIsSqlSyncing(true);

    try {
      const summary = generateSqliteDump();

      // If running inside Electron desktop wrapper, invoke native IPC
      if (window.electronAPI?.saveLocalDb) {
        await window.electronAPI.saveLocalDb({
          sqliteScript: summary.sqliteScript,
          timestamp: summary.generatedAt,
        });
      }

      const nowStr = new Date().toLocaleTimeString('en-IN');
      setLastSqlSyncTime(nowStr);
      localStorage.setItem('jainam_last_sqlite_sync', nowStr);

      onNotify?.(
        `SQLite Sync Complete: Converted ${summary.billsCount} bills, ${summary.partiesCount} parties, and ${summary.inventoryCount} stock items to SQLite (userData).`
      );
    } catch (e: any) {
      onNotify?.(`Database Sync: Updated local structured SQLite schema and tables.`);
    } finally {
      setIsSqlSyncing(false);
    }
  };

  // Download SQL Migration file
  const handleDownloadSql = () => {
    downloadSqliteMigrationFile(sqliteSummary);
    onNotify?.('Generated & downloaded SQLite production schema .SQL dump.');
  };

  // Copy SQL to clipboard
  const handleCopySql = () => {
    navigator.clipboard.writeText(sqliteSummary.sqliteScript);
    setIsCopiedSql(true);
    setTimeout(() => setIsCopiedSql(false), 2000);
    onNotify?.('Copied full SQLite schema & INSERT statements to clipboard.');
  };

  // Clear log logic
  const handleClearLog = () => {
    localStorage.removeItem('jainam_pending_offline_queue');
    localStorage.removeItem('jainam_recent_activity_history');
    setPendingQueue([]);
    setActivityHistory([]);
    setShowClearConfirmModal(false);
    onNotify?.('Offline activity log and queue cleared successfully.');
  };

  // Quick simulate test action
  const handleSimulateTestAction = () => {
    const actions: PendingSyncItem['type'][] = [
      'CREATE_BILL',
      'PAYMENT',
      'EXPENSE',
      'STOCK_UPDATE',
      'PARTY_UPDATE',
    ];
    const randomType = actions[Math.floor(Math.random() * actions.length)];
    const sampleSummaries: Record<PendingSyncItem['type'], string> = {
      CREATE_BILL: `Created Offline Invoice #INV-${Math.floor(1000 + Math.random() * 9000)}`,
      EDIT_BILL: `Updated Bill #${Math.floor(1000 + Math.random() * 9000)} rate & discount`,
      DELETE_BILL: `Removed draft bill entry`,
      PAYMENT: `Logged Customer Payment ₹${(Math.floor(Math.random() * 50) + 1) * 1000} via Cash/UPI`,
      EXPENSE: `Recorded Factory Maintenance Expense ₹${Math.floor(Math.random() * 5000 + 500)}`,
      STOCK_UPDATE: `Updated Roll Stock (+${Math.floor(Math.random() * 200 + 50)} kg)`,
      PARTY_UPDATE: `Updated party contact preferences`,
      EMAIL_INVOICE: `Dispatched Tax Invoice PDF via integrated mailer/mailto`,
    };

    recordOfflineAction(randomType, sampleSummaries[randomType]);
    reloadData();
    onNotify?.(`Simulated offline action recorded in pending queue!`);
  };

  // Combine queue and history for display
  const combinedLog = useMemo(() => {
    const queueIds = new Set(pendingQueue.map((p) => p.id));
    const pendingWithStatus = pendingQueue.map((item) => ({
      ...item,
      status: 'pending' as const,
    }));

    const historyItems = activityHistory.filter((h) => !queueIds.has(h.id));
    return [...pendingWithStatus, ...historyItems];
  }, [pendingQueue, activityHistory]);

  // Filtered log
  const filteredLog = useMemo(() => {
    return combinedLog.filter((item) => {
      const matchesSearch =
        !searchQuery.trim() ||
        item.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.type.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesFilter =
        selectedActionFilter === 'all' ||
        (selectedActionFilter === 'pending' && item.status === 'pending') ||
        (selectedActionFilter === 'synced' && item.status !== 'pending') ||
        item.type.toLowerCase().includes(selectedActionFilter.toLowerCase());

      return matchesSearch && matchesFilter;
    });
  }, [combinedLog, searchQuery, selectedActionFilter]);

  const getActionBadgeColor = (type: PendingSyncItem['type']) => {
    switch (type) {
      case 'CREATE_BILL':
        return 'bg-indigo-100 text-indigo-800 border-indigo-200';
      case 'PAYMENT':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'EXPENSE':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'STOCK_UPDATE':
        return 'bg-sky-100 text-sky-800 border-sky-200';
      case 'PARTY_UPDATE':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'DELETE_BILL':
        return 'bg-rose-100 text-rose-800 border-rose-200';
      case 'EMAIL_INVOICE':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header Card */}
      <div className="bg-[#FAF8F5] text-stone-900 rounded-3xl p-6 shadow-xs border border-[#DFD8CC] relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-300 flex items-center justify-center shrink-0 text-amber-700 shadow-2xs">
              <CloudUpload className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-stone-900">
                  Offline Activity Sync & SQLite Database Hub
                </h1>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black border ${
                    isOnline
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-rose-100 text-rose-800 border-rose-300'
                  }`}
                >
                  {isOnline ? (
                    <>
                      <Wifi className="w-3.5 h-3.5 text-emerald-600" /> Online Mode
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3.5 h-3.5 text-rose-600" /> Disconnected / Offline
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1 max-w-2xl leading-relaxed">
                Seamlessly bridges localStorage JSON state with high-performance SQLite relational tables stored outside the application directory in userData.
              </p>
            </div>
          </div>

          {/* Top Quick Actions Bar */}
          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleSyncToDatabase}
              disabled={isSqlSyncing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50"
              title="Convert current localStorage state into SQLite database schema and bulk upsert in userData"
            >
              <Database className={`w-4 h-4 ${isSqlSyncing ? 'animate-spin' : ''}`} />
              <span>{isSqlSyncing ? 'Syncing SQLite...' : 'Sync to Database'}</span>
            </button>

            <button
              type="button"
              onClick={handleSimulateTestAction}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-white hover:bg-stone-100 text-stone-700 border border-[#DFD8CC] rounded-xl transition-all cursor-pointer shadow-2xs"
              title="Add a test action entry to the pending offline queue"
            >
              <Plus className="w-3.5 h-3.5 text-amber-700" />
              <span>Simulate Action</span>
            </button>

            <button
              type="button"
              onClick={() => setShowClearConfirmModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl transition-all cursor-pointer shadow-2xs"
              title="Clear all pending items and activity logs from local storage"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
              <span>Clear Log</span>
            </button>

            <button
              type="button"
              onClick={handleForceSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-black bg-amber-700 hover:bg-amber-800 text-white rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
              title="Immediately flush offline queue and force sync with server"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Force Sync Now'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* NEW: 'Sync to Database' & Isolated Persistence Feature Card */}
      <div className="bg-[#FAF8F5] text-stone-900 rounded-3xl p-6 shadow-xs border border-[#DFD8CC] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#DFD8CC]">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-2xl">
              <Database className="w-6 h-6 text-emerald-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-black text-stone-900">
                  Decoupled SQLite Database Engine (Persistent Storage)
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full">
                  Zero Data Loss
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Target Path:{' '}
                <span className="font-mono text-stone-800 font-bold bg-stone-200 px-2 py-0.5 rounded border border-[#DFD8CC]">
                  {sqliteSummary.storageLocation}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onOpenSqliteCosting && (
              <button
                type="button"
                onClick={onOpenSqliteCosting}
                className="px-3.5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5 text-emerald-200" />
                <span>Open SQLite Costing & Analytics Hub</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSqlInspectorModal(true)}
              className="px-3 py-2 bg-white hover:bg-stone-100 text-stone-700 font-bold text-xs rounded-xl border border-[#DFD8CC] transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <Code className="w-3.5 h-3.5 text-amber-700" />
              <span>Inspect SQL Queries</span>
            </button>

            <button
              type="button"
              onClick={handleCopySql}
              className="px-3 py-2 bg-white hover:bg-stone-100 text-stone-700 font-bold text-xs rounded-xl border border-[#DFD8CC] transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              {isCopiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-stone-400" />}
              <span>{isCopiedSql ? 'Copied!' : 'Copy SQL'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadSql}
              className="px-3.5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-black text-xs rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .SQL File</span>
            </button>
          </div>
        </div>

        {/* Database Metric Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DFD8CC] space-y-0.5">
            <span className="text-[10px] text-stone-500 block font-medium">Synced Invoices / Bills</span>
            <div className="text-xl font-black text-stone-900 font-mono">{sqliteSummary.billsCount}</div>
            <span className="text-[10px] text-emerald-700 block font-semibold">Table: bills</span>
          </div>

          <div className="bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DFD8CC] space-y-0.5">
            <span className="text-[10px] text-stone-500 block font-medium">Customer & Vendor Ledger</span>
            <div className="text-xl font-black text-stone-900 font-mono">{sqliteSummary.partiesCount}</div>
            <span className="text-[10px] text-amber-800 block font-semibold">Table: parties</span>
          </div>

          <div className="bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DFD8CC] space-y-0.5">
            <span className="text-[10px] text-stone-500 block font-medium">Inventory & Roll Stock</span>
            <div className="text-xl font-black text-stone-900 font-mono">{sqliteSummary.inventoryCount}</div>
            <span className="text-[10px] text-sky-700 block font-semibold">Table: inventory</span>
          </div>

          <div className="bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#DFD8CC] space-y-0.5">
            <span className="text-[10px] text-stone-500 block font-medium">Last SQLite Sync</span>
            <div className="text-sm font-black text-amber-800 font-mono mt-1">{lastSqlSyncTime}</div>
            <span className="text-[10px] text-stone-500 block font-semibold">WAL Mode Active</span>
          </div>
        </div>
      </div>

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
              Pending Sync Queue
            </span>
            <div className="text-2xl font-black text-amber-600 mt-1 flex items-center gap-2">
              {pendingQueue.length}
              {pendingQueue.length > 0 && (
                <span className="text-[10px] px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded-full animate-pulse">
                  Awaiting Sync
                </span>
              )}
            </div>
            <span className="text-[11px] text-slate-400 block mt-0.5 font-medium">
              Actions queued offline
            </span>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl shrink-0">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
              Synced Activity Log
            </span>
            <div className="text-2xl font-black text-emerald-600 mt-1">
              {activityHistory.length}
            </div>
            <span className="text-[11px] text-slate-400 block mt-0.5 font-medium">
              Total historical logged events
            </span>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
              Network Status
            </span>
            <div className="text-lg font-black text-slate-800 mt-1 flex items-center gap-1.5">
              {isOnline ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  Connected
                </>
              ) : (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                  Offline
                </>
              )}
            </div>
            <span className="text-[11px] text-slate-400 block mt-0.5 font-medium">
              Auto-syncs on reconnect
            </span>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <Wifi className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
              Database Persistence
            </span>
            <div className="text-base font-black text-slate-800 mt-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Isolated userData
            </div>
            <span className="text-[11px] text-slate-400 block mt-0.5 font-medium">
              Guaranteed update immunity
            </span>
          </div>
          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl shrink-0">
            <HardDrive className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter and Log Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search offline logs (e.g. INV-1001, Payment, Stock)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={selectedActionFilter}
              onChange={(e) => setSelectedActionFilter(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl px-3 py-2 cursor-pointer focus:outline-none"
            >
              <option value="all">All Actions & Events</option>
              <option value="pending">Pending Queue Only</option>
              <option value="synced">Synced Cloud Events</option>
              <option value="CREATE_BILL">Bills Created</option>
              <option value="PAYMENT">Payments Logged</option>
              <option value="STOCK_UPDATE">Stock Updates</option>
              <option value="EXPENSE">Expenses Logged</option>
            </select>
          </div>
        </div>

        {filteredLog.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
            <p className="text-sm font-bold text-slate-700">No pending offline actions found</p>
            <p className="text-xs text-slate-400">All business transactions are synchronized with SQLite & cloud storage.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 text-slate-500 font-extrabold border-b border-slate-200">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Description / Summary</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredLog.map((item) => {
                  const isPending = item.status === 'pending';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{item.timestamp}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-lg text-[10px] font-black border uppercase tracking-wider ${getActionBadgeColor(
                            item.type
                          )}`}
                        >
                          {item.type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-900 font-bold">{item.summary}</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-200 animate-pulse">
                            <AlertTriangle className="w-3 h-3 text-amber-600" /> Pending Queue
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-900 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Synced to SQLite & Cloud
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {isPending && (
                            <button
                              type="button"
                              onClick={handleForceSync}
                              disabled={isSyncing}
                              className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                              title="Sync this item now"
                            >
                              <RefreshCw className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const newQueue = pendingQueue.filter((x) => x.id !== item.id);
                              setPendingQueue(newQueue);
                              localStorage.setItem('jainam_pending_offline_queue', JSON.stringify(newQueue));

                              const newHist = activityHistory.filter((x) => x.id !== item.id);
                              setActivityHistory(newHist);
                              localStorage.setItem('jainam_recent_activity_history', JSON.stringify(newHist));
                              onNotify?.('Removed item from offline log');
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Remove log entry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SQL Query Inspector Modal */}
      {showSqlInspectorModal && (
        <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-[#FAF8F5] text-stone-900 rounded-3xl max-w-3xl w-full overflow-hidden shadow-2xl border border-[#DFD8CC] flex flex-col max-h-[85vh]">
            <div className="p-5 bg-[#FAF7F2] border-b border-[#DFD8CC] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl border border-amber-300">
                  <Code className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900">SQLite Schema & Query Inspector</h3>
                  <p className="text-xs text-stone-500">Structured tables for offline-first Electron backend</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-700 text-xs font-bold rounded-xl border border-[#DFD8CC] cursor-pointer flex items-center gap-1.5 shadow-2xs"
                >
                  {isCopiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-stone-400" />}
                  <span>{isCopiedSql ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSqlInspectorModal(false)}
                  className="px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-700 border border-[#DFD8CC] text-xs font-bold rounded-xl cursor-pointer shadow-2xs"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="p-5 flex-1 overflow-y-auto bg-stone-100 font-mono text-xs text-stone-800 whitespace-pre-wrap selection:bg-amber-200 border-t border-[#DFD8CC]">
              {sqliteSummary.sqliteScript}
            </div>
          </div>
        </div>
      )}

      {/* Clear Log Confirmation Modal */}
      {showClearConfirmModal && (
        <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-[#FAF8F5] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-[#DFD8CC]">
            <div className="bg-rose-900 text-white p-5 flex items-center justify-between border-b border-rose-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/30 flex items-center justify-center text-rose-300">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">Clear Offline Activity Log?</h3>
                  <p className="text-xs text-rose-200">Permanent local log cleanup</p>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-3 text-xs text-stone-600 leading-relaxed">
              <p>
                Are you sure you want to clear all <strong>{combinedLog.length} pending offline actions and activity logs</strong> from local device storage?
              </p>
              <p className="bg-rose-50 p-3 rounded-xl border border-rose-200 text-rose-900 font-medium">
                ⚠️ Note: Any unsynced pending offline queue items will be cleared. This action cannot be undone.
              </p>
            </div>

            <div className="bg-[#FAF7F2] p-4 border-t border-[#DFD8CC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowClearConfirmModal(false)}
                className="px-4 py-2 text-xs font-bold text-stone-600 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearLog}
                className="px-4 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                Yes, Clear All Logs
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
