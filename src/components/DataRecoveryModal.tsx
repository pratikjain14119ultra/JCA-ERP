import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  DataSnapshot,
  getAutoSnapshots,
  saveAutoSnapshot,
  deleteSnapshotById,
  clearAutoSnapshots,
  AppStateSnapshotData,
  HIDDEN_SNAPSHOTS_KEY,
} from '../utils/snapshotManager';
import {
  RotateCcw,
  ShieldAlert,
  Clock,
  CheckCircle2,
  X,
  Eye,
  Trash2,
  FileText,
  Users,
  Package,
  Building2,
  Truck,
  Sparkles,
  Database,
  AlertTriangle,
  History,
  Layers,
} from 'lucide-react';

interface Props {
  currentAppData: AppStateSnapshotData;
  onRestoreSnapshotData: (snapshot: DataSnapshot) => void;
  onClose: () => void;
}

export const DataRecoveryModal: React.FC<Props> = ({
  currentAppData,
  onRestoreSnapshotData,
  onClose,
}) => {
  const [snapshots, setSnapshots] = useState<DataSnapshot[]>([]);
  const [previewSnapshot, setPreviewSnapshot] = useState<DataSnapshot | null>(null);
  const [confirmSnapshot, setConfirmSnapshot] = useState<DataSnapshot | null>(null);
  const [restoredSuccessMsg, setRestoredSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    loadSnapshots();
  }, []);

  const loadSnapshots = () => {
    const list = getAutoSnapshots();
    setSnapshots(list);
  };

  // Keyboard Escape listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmSnapshot) {
          setConfirmSnapshot(null);
        } else if (previewSnapshot) {
          setPreviewSnapshot(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmSnapshot, previewSnapshot, onClose]);

  const handleCreateInstantSnapshot = () => {
    const updated = saveAutoSnapshot(
      'Manual Checkpoint Auto-Save',
      currentAppData
    );
    setSnapshots(updated);
    setRestoredSuccessMsg('Created fresh auto-saved snapshot successfully!');
    setTimeout(() => setRestoredSuccessMsg(null), 3000);
  };

  const handleExecuteRestore = (snap: DataSnapshot) => {
    onRestoreSnapshotData(snap);
    setConfirmSnapshot(null);
    setRestoredSuccessMsg(
      `Successfully restored ${snap.counts.bills} bills and ${snap.counts.parties} parties from snapshot (${snap.displayDate})!`
    );
    setTimeout(() => {
      setRestoredSuccessMsg(null);
    }, 4000);
  };

  const handleDeleteSnapshot = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = deleteSnapshotById(id);
    setSnapshots(updated);
    if (previewSnapshot?.id === id) setPreviewSnapshot(null);
  };

  const handleClearAllSnapshots = () => {
    if (window.confirm('Are you sure you want to clear all 3 auto-saved snapshots?')) {
      clearAutoSnapshots();
      setSnapshots([]);
      setPreviewSnapshot(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-3xl w-full p-6 text-stone-800 border border-[#DFD8CC] my-6 relative"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#DFD8CC]">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-800 rounded-xl shadow-2xs">
              <RotateCcw className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-stone-900">
                  Recover Deleted Data
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded-full">
                  Auto-Snapshot Storage
                </span>
              </div>
              <p className="text-xs text-stone-600">
                Retrieve & restore the last 3 auto-saved snapshots from browser key{' '}
                <code className="bg-stone-200/70 text-stone-800 px-1 py-0.5 rounded font-mono font-bold text-[11px] border border-stone-300">
                  {HIDDEN_SNAPSHOTS_KEY}
                </code>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCreateInstantSnapshot}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 text-xs border border-emerald-300 shadow-2xs"
              title="Create a fresh snapshot right now"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
              <span>Instant Auto-Save</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 text-stone-400 hover:text-stone-700 rounded-xl hover:bg-stone-200/60 transition-colors cursor-pointer border border-[#DFD8CC]"
              title="Close (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Restore Success Toast Notification */}
        {restoredSuccessMsg && (
          <div className="mt-4 p-3 bg-emerald-600 text-white font-bold rounded-xl shadow-md flex items-center gap-2.5 text-xs animate-bounce">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{restoredSuccessMsg}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="py-5 space-y-5 text-xs">
          {/* Information Callout */}
          <div className="bg-[#FAF7F2] text-stone-800 p-4 rounded-xl space-y-1.5 border border-[#DFD8CC] shadow-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-amber-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <History className="w-4 h-4 text-amber-700" />
                Automatic Safety Backups (Last 3 Snapshots)
              </span>
              <span className="text-[10px] font-mono text-stone-500 font-bold">
                {snapshots.length} / 3 Snapshots Active
              </span>
            </div>
            <p className="text-stone-600 leading-relaxed text-[11.5px]">
              Every time you delete or modify key records (bills, client ledgers, expenses, or inventory), Jainam ERP automatically preserves a complete state snapshot in a hidden browser storage key. You can roll back to any of the 3 auto-saved checkpoints below at any time.
            </p>
          </div>

          {/* Snapshots List */}
          {snapshots.length === 0 ? (
            <div className="bg-slate-50 border-2 border-dashed border-slate-200 p-8 rounded-2xl text-center space-y-3">
              <div className="w-12 h-12 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mx-auto">
                <Database className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800">No Auto-Saved Snapshots Found Yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                  Snapshots are automatically captured whenever data is deleted, imported, or reset. Click below to take your first auto-saved snapshot now.
                </p>
              </div>
              <button
                onClick={handleCreateInstantSnapshot}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-all shadow-sm cursor-pointer inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>Create First Snapshot Now</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 px-1">
                <span>Select Snapshot to Recover Data:</span>
                {snapshots.length > 0 && (
                  <button
                    onClick={handleClearAllSnapshots}
                    className="text-rose-600 hover:text-rose-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear All Snapshots</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {snapshots.map((snap, index) => {
                  const isLatest = index === 0;
                  return (
                    <div
                      key={snap.id}
                      className={`border rounded-2xl p-4 transition-all space-y-3 relative ${
                        isLatest
                          ? 'bg-indigo-50/40 border-indigo-200 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      {/* Top Bar of Card */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 text-[10px] font-extrabold rounded-full uppercase tracking-wider ${
                              isLatest
                                ? 'bg-indigo-600 text-white'
                                : index === 1
                                ? 'bg-slate-700 text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isLatest ? '1st Most Recent' : index === 1 ? '2nd Snapshot' : '3rd Snapshot'}
                          </span>

                          <span className="font-bold text-slate-900 text-xs">
                            {snap.triggerReason}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-slate-500 font-semibold text-[11px]">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{snap.displayDate}</span>
                        </div>
                      </div>

                      {/* Counts Grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                        <div className="bg-white border border-slate-200/80 rounded-xl p-2 text-center space-y-0.5">
                          <span className="text-[10px] text-slate-400 font-semibold block">Bills</span>
                          <span className="text-sm font-black text-indigo-700">{snap.counts.bills}</span>
                        </div>

                        <div className="bg-white border border-slate-200/80 rounded-xl p-2 text-center space-y-0.5">
                          <span className="text-[10px] text-slate-400 font-semibold block">Parties</span>
                          <span className="text-sm font-black text-slate-800">{snap.counts.parties}</span>
                        </div>

                        <div className="bg-white border border-slate-200/80 rounded-xl p-2 text-center space-y-0.5">
                          <span className="text-[10px] text-slate-400 font-semibold block">Stock</span>
                          <span className="text-sm font-black text-emerald-700">{snap.counts.inventory}</span>
                        </div>

                        <div className="bg-white border border-slate-200/80 rounded-xl p-2 text-center space-y-0.5">
                          <span className="text-[10px] text-slate-400 font-semibold block">Expenses</span>
                          <span className="text-sm font-black text-purple-700">{snap.counts.expenses}</span>
                        </div>

                        <div className="bg-white border border-slate-200/80 rounded-xl p-2 text-center space-y-0.5">
                          <span className="text-[10px] text-slate-400 font-semibold block">Challans</span>
                          <span className="text-sm font-black text-blue-700">{snap.counts.deliveryChallans}</span>
                        </div>

                        <div className="bg-white border border-slate-200/80 rounded-xl p-2 text-center space-y-0.5">
                          <span className="text-[10px] text-slate-400 font-semibold block">Notes</span>
                          <span className="text-sm font-black text-amber-700">{snap.counts.creditDebitNotes}</span>
                        </div>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewSnapshot(previewSnapshot?.id === snap.id ? null : snap)
                          }
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 text-xs"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500" />
                          <span>
                            {previewSnapshot?.id === snap.id ? 'Hide Preview' : 'Preview Data Breakdown'}
                          </span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => handleDeleteSnapshot(snap.id, e)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete this snapshot"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmSnapshot(snap)}
                            className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5 text-xs"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Restore Data from Snapshot</span>
                          </button>
                        </div>
                      </div>

                      {/* Collapsible Preview Panel */}
                      {previewSnapshot?.id === snap.id && (
                        <div className="mt-3 p-3 bg-[#FAF7F2] text-stone-800 rounded-xl space-y-2 border border-[#DFD8CC] animate-fade-in text-xs">
                          <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-1.5">
                            <span className="font-bold text-amber-800 flex items-center gap-1.5">
                              <Layers className="w-3.5 h-3.5 text-amber-700" />
                              Snapshot Content Preview
                            </span>
                            <span className="text-[10px] text-stone-500 font-mono">
                              ID: {snap.id}
                            </span>
                          </div>

                          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                            <div>
                              <span className="font-bold text-stone-600 text-[11px] block mb-1">
                                Sample Bills ({snap.data.bills.length}):
                              </span>
                              {snap.data.bills.length === 0 ? (
                                <p className="text-stone-500 text-[11px] italic">No bills in this snapshot</p>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                  {snap.data.bills.slice(0, 6).map((b) => (
                                    <div
                                      key={b.id}
                                      className="bg-white p-2 rounded-lg border border-[#DFD8CC] text-[11px] space-y-0.5 shadow-2xs"
                                    >
                                      <div className="flex justify-between font-bold text-stone-900">
                                        <span>{b.billNumber}</span>
                                        <span className="text-emerald-700">₹{b.totalSaleAmount?.toLocaleString('en-IN')}</span>
                                      </div>
                                      <div className="text-stone-500 truncate">
                                        {b.customerName} ({b.date})
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div>
                              <span className="font-bold text-stone-600 text-[11px] block mb-1">
                                Sample Parties ({snap.data.parties.length}):
                              </span>
                              {snap.data.parties.length === 0 ? (
                                <p className="text-stone-500 text-[11px] italic">No parties in this snapshot</p>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {snap.data.parties.slice(0, 8).map((p) => (
                                    <span
                                      key={p.id}
                                      className="px-2 py-0.5 bg-white border border-[#DFD8CC] rounded text-[10px] font-medium text-stone-700 shadow-2xs"
                                    >
                                      {p.name} ({p.type})
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-4 border-t border-[#DFD8CC] flex items-center justify-between">
          <span className="text-xs text-stone-500 font-medium">
            Press <kbd className="px-1.5 py-0.5 bg-[#FAF7F2] border border-[#DFD8CC] rounded text-[11px] font-mono">Esc</kbd> to close
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-50 font-bold rounded-xl transition-all shadow-xs cursor-pointer text-xs border border-stone-700"
          >
            Close Window
          </button>
        </div>

        {/* Confirmation Modal Overlay */}
        {confirmSnapshot && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
            <div className="bg-[#FAF8F5] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-[#DFD8CC] animate-scale-up">
              <div className="flex items-center gap-3 text-rose-600">
                <div className="p-3 bg-rose-100 rounded-xl">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-stone-900">
                    Confirm Data Restoration
                  </h3>
                  <p className="text-xs text-stone-500">
                    This action will restore your ledger to this checkpoint.
                  </p>
                </div>
              </div>

              <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs space-y-1.5 text-rose-900">
                <p className="font-bold">
                  Snapshot Date: {confirmSnapshot.displayDate}
                </p>
                <p>
                  Reason: <span className="font-semibold">{confirmSnapshot.triggerReason}</span>
                </p>
                <ul className="list-disc list-inside space-y-0.5 font-semibold text-rose-800 pt-1">
                  <li>{confirmSnapshot.counts.bills} Bills</li>
                  <li>{confirmSnapshot.counts.parties} Parties</li>
                  <li>{confirmSnapshot.counts.inventory} Stock Inventory items</li>
                  <li>{confirmSnapshot.counts.expenses} Expense logs</li>
                </ul>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed font-medium">
                Are you sure you want to replace your active database with the records from this snapshot?
              </p>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmSnapshot(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleExecuteRestore(confirmSnapshot)}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1.5 text-xs"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Confirm & Restore Now</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
