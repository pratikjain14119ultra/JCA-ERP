import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RotateCcw,
  CheckCircle2,
  Trash2,
  X,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { RecentAction, markRecentActionAsUndone } from '../utils/recentActionsManager';
import { AppStateSnapshotData } from '../utils/snapshotManager';
import { recordAuditLog } from '../utils/auditLogger';

export interface RecentBulkActionToastProps {
  onRestoreSnapshot: (snapshotData: AppStateSnapshotData, actionTitle: string) => void;
  onOpenRecentActionsModal: () => void;
}

export const RecentBulkActionToast: React.FC<RecentBulkActionToastProps> = ({
  onRestoreSnapshot,
  onOpenRecentActionsModal,
}) => {
  const [activeAction, setActiveAction] = useState<RecentAction | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(20);
  const [isUndone, setIsUndone] = useState(false);

  useEffect(() => {
    const handleToastEvent = (e: any) => {
      const action = e.detail?.action as RecentAction;
      if (action) {
        setActiveAction(action);
        setRemainingSeconds(20);
        setIsUndone(false);
      }
    };

    window.addEventListener('bulk_action_toast_notify', handleToastEvent);
    return () => window.removeEventListener('bulk_action_toast_notify', handleToastEvent);
  }, []);

  // Countdown timer
  useEffect(() => {
    if (!activeAction || isUndone) return;

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setActiveAction(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [activeAction, isUndone]);

  if (!activeAction) return null;

  const handleUndo = () => {
    if (!activeAction.snapshotData) return;

    onRestoreSnapshot(activeAction.snapshotData, activeAction.title);
    markRecentActionAsUndone(activeAction.id);
    setIsUndone(true);

    recordAuditLog(
      'DATA_RESTORE',
      'System',
      `Undid bulk action directly from Toast: "${activeAction.title}"`,
      activeAction.id,
      { actionId: activeAction.id },
      'Super Admin',
      'warning'
    );

    setTimeout(() => {
      setActiveAction(null);
    }, 3000);
  };

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-md w-full pointer-events-auto">
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.95 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="bg-slate-900 text-white rounded-2xl p-4 shadow-2xl border border-indigo-500/40 backdrop-blur-md space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                  isUndone
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : activeAction.actionType === 'bulk_delete_bills'
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                }`}
              >
                {isUndone ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : activeAction.actionType === 'bulk_delete_bills' ? (
                  <Trash2 className="w-5 h-5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5" />
                )}
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-white">
                    {isUndone ? '✓ Bulk Action Reverted!' : activeAction.title}
                  </span>
                  {!isUndone && (
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {remainingSeconds}s
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-300 mt-0.5">
                  {isUndone
                    ? 'Previous state snapshot restored successfully. Data recovered.'
                    : activeAction.description}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveAction(null)}
              className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Action Row */}
          {!isUndone ? (
            <div className="flex items-center justify-between pt-1 border-t border-slate-800 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveAction(null);
                  onOpenRecentActionsModal();
                }}
                className="text-[11px] font-bold text-indigo-300 hover:text-indigo-200 flex items-center gap-1 cursor-pointer"
              >
                <span>View Recent Actions (3)</span>
                <ExternalLink className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={handleUndo}
                className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 rounded-xl text-xs font-black transition-all shadow-md flex items-center gap-1.5 cursor-pointer active:scale-95 border border-amber-300"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Undo Action</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs text-emerald-300 pt-1 border-t border-slate-800">
              <span className="flex items-center gap-1 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>All records restored.</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveAction(null);
                  onOpenRecentActionsModal();
                }}
                className="text-indigo-300 hover:underline text-[11px] font-bold cursor-pointer"
              >
                Open Actions Log →
              </button>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
