import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { usePrintSettings, PaperSize } from '../hooks/usePrintSettings';
import { PrintPreviewModal } from './A5PrintInvoiceModal';
import {
  Printer,
  X,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  SkipForward,
  RotateCcw,
  CheckSquare,
  FileText,
  Sliders,
  Sparkles,
} from 'lucide-react';

interface BulkPrintQueueModalProps {
  isOpen: boolean;
  selectedBillIds: string[];
  bills: Bill[];
  onClose: () => void;
  onClearSelection?: () => void;
  onUpdateBill?: (updatedBill: Bill) => void;
}

export const BulkPrintQueueModal: React.FC<BulkPrintQueueModalProps> = ({
  isOpen,
  selectedBillIds,
  bills,
  onClose,
  onClearSelection,
  onUpdateBill,
}) => {
  const { paperSize: globalPaperSize } = usePrintSettings();
  const [queuePaperSize, setQueuePaperSize] = useState<PaperSize>('A4');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [autoPrintActive, setAutoPrintActive] = useState<boolean>(false);

  // Sync global paper size when modal opens
  useEffect(() => {
    if (isOpen) {
      setQueuePaperSize(globalPaperSize || 'A4');
      setCurrentIndex(0);
      setCompletedIds([]);
      setSkippedIds([]);
      setToastMessage(null);
      setAutoPrintActive(false);
    }
  }, [isOpen, globalPaperSize]);

  if (!isOpen || selectedBillIds.length === 0) return null;

  const billsToPrint = bills.filter((b) => selectedBillIds.includes(b.id));
  const totalBills = billsToPrint.length;
  const currentBill = billsToPrint[currentIndex];
  const isQueueComplete = currentIndex >= totalBills;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleNext = () => {
    if (currentIndex < totalBills) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    if (!currentBill) return;
    if (!skippedIds.includes(currentBill.id)) {
      setSkippedIds((prev) => [...prev, currentBill.id]);
    }
    showToast(`Skipped Invoice #${currentBill.billNumber}`);
    handleNext();
  };

  const handleRecordPrint = (format: 'A4' | 'A5') => {
    if (!currentBill) return;
    
    // Add to completed if not already present
    if (!completedIds.includes(currentBill.id)) {
      setCompletedIds((prev) => [...prev, currentBill.id]);
    }

    // Optional bill print history update (deduped within 60s, canonical printLogs key)
    if (onUpdateBill) {
      const existingLogs = Array.isArray((currentBill as any).printLogs)
        ? (currentBill as any).printLogs
        : Array.isArray((currentBill as any).printLog)
        ? (currentBill as any).printLog
        : [];
      const now = Date.now();
      const lastLog = existingLogs[0];
      const lastTs = lastLog?.loggedAtMs ? Number(lastLog.loggedAtMs) : 0;
      const isDuplicateBurst = lastLog && lastLog.format === format && lastTs > 0 && now - lastTs < 60_000;
      if (!isDuplicateBurst) {
        const d = new Date(now);
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yyyy = d.getFullYear();
        const hhmm = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
        const newLog = {
          id: `print-${now}-${Math.random().toString(36).substring(2, 6)}`,
          timestamp: `${dd}-${mm}-${yyyy}, ${hhmm}`,
          printedBy: 'System User (Bulk Queue)',
          format,
          loggedAtMs: now,
        };
        onUpdateBill({
          ...currentBill,
          printLogs: [newLog, ...existingLogs],
        });
      }
    }

    showToast(`Printed #${currentBill.billNumber} (${format})`);

    // Auto-advance after print
    setTimeout(() => {
      handleNext();
    }, 400);
  };

  const handleRestartQueue = () => {
    setCurrentIndex(0);
    setCompletedIds([]);
    setSkippedIds([]);
    showToast('Queue restarted from beginning');
  };

  // Progress percentage
  const progressPercent = Math.min(100, Math.round((currentIndex / totalBills) * 100));

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[100] flex flex-col bg-stone-900/40 backdrop-blur-xs overflow-hidden"
    >
      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[200] bg-emerald-700 text-white px-4 py-2 rounded-xl shadow-2xl font-bold text-xs flex items-center gap-2 border border-emerald-500 animate-bounce">
          <CheckCircle2 className="w-4 h-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP FLOATING CONTROL HEADER BAR */}
      <div className="bg-[#FAF7F2] border-b border-[#DDD5C7] text-stone-800 p-3 px-5 flex flex-wrap items-center justify-between gap-3 shadow-xs shrink-0 z-[150]">
        {/* Left: Queue Title & Counters */}
        <div className="flex items-center gap-3">
          <div className="p-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-700">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold text-stone-800 tracking-wide">
                Bulk Sequential Print Queue
              </h2>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-stone-100 text-stone-700 border border-[#E5DFD5]">
                {isQueueComplete ? 'Complete' : `Bill ${currentIndex + 1} of ${totalBills}`}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 flex items-center gap-2 mt-0.5">
              <span>Selected Total Value: <strong className="text-emerald-700 font-bold">{formatCurrency(billsToPrint.reduce((a, b) => a + b.totalSaleAmount, 0))}</strong></span>
              <span>•</span>
              <span className="text-stone-500">Global Preference: <strong className="text-amber-800 uppercase">{globalPaperSize}</strong></span>
            </p>
          </div>
        </div>

        {/* Center: Global / Queue Paper Size Selector & Auto-Print Toggle */}
        {!isQueueComplete && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 bg-[#F5EFE6] p-1.5 rounded-xl border border-[#E5DFD5]">
              <span className="text-[11px] font-bold text-stone-600 px-1 flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5 text-stone-500" />
                <span>Paper Size:</span>
              </span>
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-[#E5DFD5]">
                <button
                  type="button"
                  onClick={() => setQueuePaperSize('A4')}
                  className={`px-2.5 py-1 text-xs font-black rounded-md transition-all cursor-pointer ${
                    queuePaperSize === 'A4'
                      ? 'bg-stone-800 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  A4
                </button>
                <button
                  type="button"
                  onClick={() => setQueuePaperSize('A5')}
                  className={`px-2.5 py-1 text-xs font-black rounded-md transition-all cursor-pointer ${
                    queuePaperSize === 'A5'
                      ? 'bg-stone-800 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  A5
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextState = !autoPrintActive;
                setAutoPrintActive(nextState);
                if (nextState) {
                  showToast('Auto-print enabled for queued items');
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 border ${
                autoPrintActive
                  ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                  : 'bg-white hover:bg-stone-100 text-stone-700 border-[#E5DFD5]'
              }`}
              title="Toggle automatic sequential printing as queue advances"
            >
              <Sparkles className={`w-3.5 h-3.5 ${autoPrintActive ? 'text-amber-200' : 'text-stone-400'}`} />
              <span>{autoPrintActive ? 'Auto-Print ON' : 'Enable Auto-Print'}</span>
            </button>
          </div>
        )}

        {/* Right: Navigation & Controls */}
        <div className="flex items-center gap-2">
          {!isQueueComplete && (
            <>
              <button
                type="button"
                onClick={handlePrevious}
                disabled={currentIndex === 0}
                className="px-3 py-1.5 bg-white hover:bg-stone-100 disabled:opacity-40 text-stone-700 font-bold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1 border border-[#E5DFD5]"
                title="Go to previous bill in queue"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Prev</span>
              </button>

              <button
                type="button"
                onClick={handleSkip}
                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1 border border-amber-200"
                title="Skip this bill and advance to next"
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Skip</span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                disabled={currentIndex >= totalBills - 1}
                className="px-3 py-1.5 bg-stone-800 hover:bg-stone-900 disabled:opacity-40 text-white font-extrabold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1 shadow-xs"
                title="Advance to next bill without printing"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-stone-500 hover:text-stone-900 bg-white hover:bg-stone-100 rounded-xl transition-all cursor-pointer border border-[#E5DFD5] ml-1"
            title="Exit Bulk Print Queue"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* PROGRESS BAR */}
      <div className="w-full h-1.5 bg-[#EAE2D5] overflow-hidden shrink-0">
        <div
          className="h-full bg-gradient-to-r from-amber-600 via-stone-700 to-emerald-600 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* QUEUE MAIN CONTENT AREA */}
      <div className="flex-1 relative overflow-hidden flex flex-col items-center justify-center">
        {!isQueueComplete && currentBill ? (
          <div className="w-full h-full relative">
            <PrintPreviewModal
              key={`${currentBill.id}-${queuePaperSize}-${currentIndex}-${autoPrintActive}`}
              bill={currentBill}
              initialPaperSize={queuePaperSize}
              autoPrint={autoPrintActive}
              onClose={onClose}
              onRecordPrint={handleRecordPrint}
            />
          </div>
        ) : (
          /* QUEUE COMPLETED SUMMARY CARD */
          <div className="max-w-xl w-full mx-4 bg-[#FAF8F5] border border-[#E5DFD5] text-stone-800 rounded-3xl p-6 shadow-2xl space-y-6 animate-in zoom-in-95 duration-200 my-auto">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-extrabold text-stone-800">
                Bulk Print Queue Completed!
              </h3>
              <p className="text-xs text-stone-500">
                Processed all {totalBills} selected invoices sequentially using <strong className="text-stone-700 uppercase">{queuePaperSize}</strong> paper layout.
              </p>
            </div>

            {/* STATS SUMMARY BOX */}
            <div className="grid grid-cols-3 gap-3 bg-[#F5EFE6] p-4 rounded-2xl border border-[#E5DFD5] text-center">
              <div>
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">Total Selected</span>
                <span className="text-lg font-black text-stone-800">{totalBills}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">Printed</span>
                <span className="text-lg font-black text-emerald-700">{completedIds.length}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Skipped</span>
                <span className="text-lg font-black text-amber-700">{skippedIds.length}</span>
              </div>
            </div>

            {/* LIST OF PROCESSED BILLS */}
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {billsToPrint.map((b) => {
                const isDone = completedIds.includes(b.id);
                const isSkipped = skippedIds.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className="flex items-center justify-between p-2.5 bg-white rounded-xl border border-[#E5DFD5] text-xs shadow-xs"
                  >
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-stone-400" />
                      <span className="font-bold text-stone-800">#{b.billNumber}</span>
                      <span className="text-stone-500 truncate max-w-[160px]">{b.customerName}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-700">{formatCurrency(b.totalSaleAmount)}</span>
                      {isDone ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Printed
                        </span>
                      ) : isSkipped ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-amber-50 text-amber-700 border border-amber-200">
                          Skipped
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-stone-100 text-stone-500">
                          Pending
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* FOOTER ACTIONS */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E5DFD5]">
              <button
                type="button"
                onClick={handleRestartQueue}
                className="px-4 py-2 bg-white hover:bg-stone-100 text-stone-700 font-bold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 border border-[#E5DFD5]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart Queue</span>
              </button>

              {onClearSelection && (
                <button
                  type="button"
                  onClick={() => {
                    onClearSelection();
                    onClose();
                  }}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold rounded-xl text-xs transition-all cursor-pointer flex items-center gap-1.5 shadow-md"
                >
                  <CheckSquare className="w-4 h-4" />
                  <span>Done & Clear Selection</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
