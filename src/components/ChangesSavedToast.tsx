import React, { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Printer, X } from 'lucide-react';

/** Global helper to trigger the 'Changes Saved' toast from anywhere in the application */
export function notifyChangesSaved(message: string = 'Changes Saved') {
  window.dispatchEvent(
    new CustomEvent('jainam_changes_saved', {
      detail: { message, timestamp: Date.now(), type: 'success' },
    })
  );
}

/** Global helper to trigger 'Print Command Sent' toast whenever an invoice or report is printed */
export function notifyInvoicePrint(billNumber?: string, subMessage?: string) {
  const message = billNumber
    ? `Print Command Sent for Invoice #${billNumber}`
    : 'Print Command Sent Successfully';
  const detailSub = subMessage || 'Sent to browser printer dialog';
  window.dispatchEvent(
    new CustomEvent('jainam_changes_saved', {
      detail: { message, subMessage: detailSub, type: 'print', timestamp: Date.now() },
    })
  );
}

export const ChangesSavedToast: React.FC = () => {
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    subMessage?: string;
    type?: 'success' | 'print';
  } | null>(null);

  useEffect(() => {
    const handleEvent = (e: Event) => {
      const customEvent = e as CustomEvent<{
        message?: string;
        subMessage?: string;
        type?: 'success' | 'print';
      }>;
      const message = customEvent.detail?.message || 'Changes Saved';
      const subMessage = customEvent.detail?.subMessage;
      const type = customEvent.detail?.type || 'success';
      const id = Date.now();
      setToast({ id, message, subMessage, type });
    };

    window.addEventListener('jainam_changes_saved', handleEvent);
    return () => window.removeEventListener('jainam_changes_saved', handleEvent);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const isPrint = toast?.type === 'print';

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          initial={{ opacity: 0, y: 20, scale: 0.92, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: 12, scale: 0.95, filter: 'blur(2px)' }}
          transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          className="fixed bottom-20 right-6 z-[120] bg-slate-900/95 text-white border border-slate-700/80 shadow-2xl rounded-2xl p-3.5 px-4 flex items-center gap-3.5 max-w-sm pointer-events-auto backdrop-blur-md"
        >
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs border ${
              isPrint
                ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/30'
                : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
            }`}
          >
            {isPrint ? (
              <Printer className="w-4 h-4 text-indigo-400 stroke-[2.5]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 stroke-[2.5]" />
            )}
          </div>
          <div className="flex flex-col pr-1 min-w-0">
            <span className="font-bold text-xs text-slate-100 tracking-wide truncate">
              {toast.message}
            </span>
            <span
              className={`text-[10px] font-semibold flex items-center gap-1 mt-0.5 ${
                isPrint ? 'text-indigo-300' : 'text-emerald-400'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                  isPrint ? 'bg-indigo-400' : 'bg-emerald-400'
                }`}
              ></span>
              {toast.subMessage || (isPrint ? 'Sent to browser printer dialog' : 'Data persisted locally')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors ml-auto cursor-pointer shrink-0"
            title="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
