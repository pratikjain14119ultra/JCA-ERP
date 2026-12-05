import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RotateCcw,
  Trash2,
  CheckCircle2,
  X,
  Clock,
  AlertTriangle,
  History,
  Database,
  FileText,
  IndianRupee,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  RecentAction,
  getStoredRecentActions,
  getUndoableRecentActions,
  isActionUndoable,
  markRecentActionAsUndone,
  clearRecentActionsHistory,
  getRelativeTimeSpan,
  MAX_UNDOABLE_COUNT,
} from '../utils/recentActionsManager';
import { AppStateSnapshotData } from '../utils/snapshotManager';
import { recordAuditLog } from '../utils/auditLogger';

export interface RecentActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestoreSnapshot: (snapshotData: AppStateSnapshotData, actionTitle: string) => void;
  onOpenFullDataRecovery?: () => void;
}

export const RecentActionsModal: React.FC<RecentActionsModalProps> = ({
  isOpen,
  onClose,
  onRestoreSnapshot,
  onOpenFullDataRecovery,
}) => {
  const [actions, setActions] = useState<RecentAction[]>(() => getStoredRecentActions());
  const [expandedActionId, setExpandedActionId] = useState<string | null>(null);
  const [confirmUndoAction, setConfirmUndoAction] = useState<RecentAction | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'undoable' | 'undone'>('all');

  // Listen to live updates from other components
  useEffect(() => {
    const handleUpdate = () => {
      setActions(getStoredRecentActions());
    };
    window.addEventListener('recent_bulk_actions_updated', handleUpdate);
    return () => window.removeEventListener('recent_bulk_actions_updated', handleUpdate);
  }, []);

  // Sync on modal open
  useEffect(() => {
    if (isOpen) {
      setActions(getStoredRecentActions());
      setConfirmUndoAction(null);
      setShowClearConfirm(false);
    }
  }, [isOpen]);

  const undoableList = useMemo(() => getUndoableRecentActions(), [actions]);
  const undoableCount = undoableList.length;

  const filteredActions = useMemo(() => {
    if (filterType === 'undoable') {
      return actions.filter((a) => !a.isUndone && isActionUndoable(a.id));
    }
    if (filterType === 'undone') {
      return actions.filter((a) => a.isUndone);
    }
    return actions;
  }, [actions, filterType]);

  if (!isOpen) return null;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const handleExecuteUndo = (action: RecentAction) => {
    if (!action || !action.snapshotData) return;

    // Apply the restoration callback to React state & localStorage
    onRestoreSnapshot(action.snapshotData, action.title);

    // Mark action as undone
    markRecentActionAsUndone(action.id);
    setActions(getStoredRecentActions());
    setConfirmUndoAction(null);

    // Audit log
    recordAuditLog(
      'DATA_RESTORE',
      'System',
      `Undone bulk operation: "${action.title}" (${action.affectedCount} items). Restored snapshot from ${action.displayTime}.`,
      action.id,
      { actionId: action.id, actionType: action.actionType, affectedCount: action.affectedCount },
      'Super Admin',
      'warning'
    );
  };

  const handleClearHistory = () => {
    clearRecentActionsHistory();
    setActions([]);
    setShowClearConfirm(false);
    recordAuditLog(
      'SYSTEM_CONFIG',
      'System',
      'Cleared recent bulk actions history log.',
      undefined,
      undefined,
      'Super Admin',
      'info'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl border border-[#DFD8CC] shadow-2xl max-w-3xl w-full overflow-hidden my-6 flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-5 bg-[#FAF7F2] text-stone-900 flex items-center justify-between border-b border-[#DFD8CC] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl border border-amber-300">
              <RotateCcw className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-stone-900">Recent Actions & Bulk Undo</h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300">
                  Undo Window: Last {MAX_UNDOABLE_COUNT} Actions
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Automatically revert recent bulk operations (Bulk Delete, Bulk Mark as Paid) by restoring pre-action state snapshots.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-700 bg-stone-200/50 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Informational Guidance Banner */}
        <div className="px-5 py-3 bg-indigo-50/80 border-b border-indigo-100 flex items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 text-indigo-950 font-medium">
            <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              <strong>Zero Data Loss Guard:</strong> Each bulk operation automatically preserves a complete pre-action snapshot. You can undo up to the last <strong>{MAX_UNDOABLE_COUNT} bulk actions</strong> anytime.
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-bold text-slate-600">Active Undoable:</span>
            <span className={`px-2 py-0.5 rounded-full text-xs font-black font-mono ${
              undoableCount > 0
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-200 text-slate-600'
            }`}>
              {undoableCount} / {MAX_UNDOABLE_COUNT}
            </span>
          </div>
        </div>

        {/* Filter Tabs & Quick Actions Bar */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setFilterType('all')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterType === 'all'
                  ? 'bg-stone-800 text-stone-100 shadow-2xs'
                  : 'bg-white text-stone-600 hover:bg-stone-200 border border-[#DFD8CC]'
              }`}
            >
              All Actions ({actions.length})
            </button>

            <button
              type="button"
              onClick={() => setFilterType('undoable')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                filterType === 'undoable'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              <span>Undoable Now ({undoableCount})</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterType('undone')}
              className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                filterType === 'undone'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-white text-slate-600 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              Restored / Undone ({actions.filter((a) => a.isUndone).length})
            </button>
          </div>

          {actions.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="text-[11px] font-bold text-slate-500 hover:text-rose-600 transition-colors cursor-pointer flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Log</span>
            </button>
          )}
        </div>

        {/* Clear Log Confirmation Alert */}
        {showClearConfirm && (
          <div className="p-3.5 mx-5 mt-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between gap-3 text-xs animate-in fade-in">
            <div className="flex items-center gap-2 text-rose-950 font-semibold">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Are you sure you want to clear the recent actions history log?</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearHistory}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold cursor-pointer"
              >
                Clear History
              </button>
            </div>
          </div>
        )}

        {/* Confirmation Modal for Specific Undo Execution */}
        {confirmUndoAction && (
          <div className="p-4 mx-5 my-3 bg-amber-50 border border-amber-300 rounded-2xl shadow-sm space-y-3 animate-in fade-in">
            <div className="flex items-center gap-2 text-amber-950 font-black text-sm">
              <RotateCcw className="w-5 h-5 text-amber-600 shrink-0 animate-spin-reverse" />
              <span>Confirm Snapshot Restoration for: {confirmUndoAction.title}</span>
            </div>

            <p className="text-xs text-amber-900 leading-relaxed font-medium">
              This action will revert your database back to the snapshot captured on{' '}
              <strong>{confirmUndoAction.displayTime}</strong> ({getRelativeTimeSpan(confirmUndoAction.timestamp)}).
              All <strong>{confirmUndoAction.affectedCount} record(s)</strong> and associated ledger balance dues will be restored exactly as they were before this operation.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-200">
              <button
                type="button"
                onClick={() => setConfirmUndoAction(null)}
                className="px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleExecuteUndo(confirmUndoAction)}
                className="px-4 py-1.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white rounded-xl text-xs font-black transition-all shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Confirm & Restore Previous State</span>
              </button>
            </div>
          </div>
        )}

        {/* Main List */}
        <div className="p-5 overflow-y-auto flex-1 space-y-3.5">
          {filteredActions.length === 0 ? (
            <div className="text-center py-12 px-4 space-y-3 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 mx-auto flex items-center justify-center">
                <History className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-800">No Recent Bulk Actions Recorded</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
                  When you perform bulk actions such as Bulk Delete or Bulk Mark as Paid, they will appear here with automatic pre-action snapshots for instant 1-click rollback.
                </p>
              </div>
            </div>
          ) : (
            filteredActions.map((action) => {
              const undoable = !action.isUndone && isActionUndoable(action.id);
              const undoRank = undoableList.findIndex((a) => a.id === action.id) + 1;
              const isExpanded = expandedActionId === action.id;

              return (
                <div
                  key={action.id}
                  className={`rounded-2xl border transition-all ${
                    action.isUndone
                      ? 'bg-slate-50/80 border-slate-200 opacity-80'
                      : undoable
                      ? 'bg-white border-indigo-200 shadow-sm hover:border-indigo-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                          action.isUndone
                            ? 'bg-emerald-100 text-emerald-800'
                            : action.actionType === 'bulk_delete_bills'
                            ? 'bg-rose-100 text-rose-700'
                            : action.actionType === 'bulk_mark_paid'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        {action.isUndone ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : action.actionType === 'bulk_delete_bills' ? (
                          <Trash2 className="w-5 h-5" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5" />
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-sm font-extrabold text-slate-900">{action.title}</h4>

                          {action.isUndone ? (
                            <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Restored (Undone)</span>
                            </span>
                          ) : undoable ? (
                            <span className="px-2 py-0.5 bg-indigo-100 text-indigo-800 rounded-md text-[10px] font-black uppercase tracking-wider flex items-center gap-1 border border-indigo-200">
                              <RotateCcw className="w-3 h-3 text-indigo-600" />
                              <span>Undoable (#{undoRank} of {MAX_UNDOABLE_COUNT})</span>
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-md text-[10px] font-black uppercase tracking-wider">
                              Snapshot Stored
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600">{action.description}</p>

                        <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap pt-0.5">
                          <span className="flex items-center gap-1 font-medium">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{action.displayTime}</span>
                            <span className="text-slate-400">({getRelativeTimeSpan(action.timestamp)})</span>
                          </span>

                          {action.totalAmount && action.totalAmount > 0 && (
                            <span className="font-extrabold text-indigo-700 flex items-center gap-0.5">
                              <span>Total Value:</span>
                              <span>{formatCurrency(action.totalAmount)}</span>
                            </span>
                          )}

                          <span className="font-semibold text-slate-600">
                            {action.affectedCount} affected record{action.affectedCount !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {action.itemSummaries && action.itemSummaries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedActionId(isExpanded ? null : action.id)}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <span>{isExpanded ? 'Hide Items' : 'View Items'}</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-500" />}
                        </button>
                      )}

                      {!action.isUndone && (
                        <button
                          type="button"
                          onClick={() => setConfirmUndoAction(action)}
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
                            undoable
                              ? 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black shadow-amber-500/20 active:scale-95 border border-amber-300'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                          }`}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Undo Bulk Action</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Expanded Item Breakdown Table */}
                  {isExpanded && action.itemSummaries && action.itemSummaries.length > 0 && (
                    <div className="px-4 pb-4 pt-1 border-t border-slate-100 bg-slate-50/60 rounded-b-2xl animate-in fade-in">
                      <span className="text-[10px] font-extrabold uppercase text-slate-500 block mb-1.5">
                        Itemized Record Breakdown ({action.itemSummaries.length})
                      </span>
                      <div className="border border-slate-200 rounded-xl overflow-hidden text-xs bg-white">
                        <table className="w-full text-left border-collapse text-[11px]">
                          <thead className="bg-slate-100 text-slate-600 font-extrabold uppercase text-[10px] border-b border-slate-200">
                            <tr>
                              <th className="py-1.5 px-3">Record / Bill</th>
                              <th className="py-1.5 px-3">Party Name</th>
                              <th className="py-1.5 px-3">Date</th>
                              <th className="py-1.5 px-3 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                            {action.itemSummaries.map((item, idx) => (
                              <tr key={item.id || idx} className="hover:bg-slate-50">
                                <td className="py-1.5 px-3 font-mono font-bold text-slate-900">{item.label}</td>
                                <td className="py-1.5 px-3 truncate max-w-[160px]">{item.partyName || 'N/A'}</td>
                                <td className="py-1.5 px-3 text-slate-500">{item.date || 'N/A'}</td>
                                <td className="py-1.5 px-3 text-right font-mono font-bold text-slate-900">
                                  {item.amount ? formatCurrency(item.amount) : '-'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Database className="w-4 h-4 text-indigo-600" />
            <span>
              Looking for point-in-time full database backups?{' '}
              {onOpenFullDataRecovery && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullDataRecovery();
                  }}
                  className="text-indigo-600 hover:text-indigo-800 font-bold underline cursor-pointer inline-flex items-center gap-0.5 ml-1"
                >
                  <span>Open System Snapshots</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-amber-700 hover:bg-amber-800 text-white font-extrabold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
};
