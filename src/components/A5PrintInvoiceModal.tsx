import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bill } from '../types';
import { formatCurrency, formatDate, amountToWordsIndian } from '../utils/formatters';
import { getEffectiveGstBreakdown, computeProfitAndMargin } from '../utils/billingMath';
import { getCustomerPrintPreference, saveCustomerPrintPreference } from '../utils/printPreferenceManager';
import { usePrintSettings, getGlobalThermalReceiptMode } from '../hooks/usePrintSettings';
import { notifyInvoicePrint } from './ChangesSavedToast';
import { PrintSettingsModal } from './PrintSettingsModal';
import { EmailInvoiceModal } from './EmailInvoiceModal';
import {
  Printer,
  X,
  FileText,
  Lock,
  FileBox,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sliders,
  Check,
  Maximize2,
  Copy,
  Settings,
  Landmark,
  Image as ImageIcon,
  Eye,
  Sparkles,
  Scaling,
  Mail,
} from 'lucide-react';

export interface PrintPreviewModalProps {
  bill: Bill | null;
  initialPrintMode?: 'customer' | 'internal';
  initialPaperSize?: 'A5' | 'A4';
  initialOrientation?: 'landscape' | 'portrait';
  initialThermalMode?: boolean;
  autoPrint?: boolean;
  onClose: () => void;
  onRecordPrint?: (format: 'A4' | 'A5') => void;
  onSaveCustomerPreference?: (format: 'A4' | 'A5') => void;
}

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  bill,
  initialPrintMode = 'customer',
  initialPaperSize,
  initialOrientation = 'landscape',
  initialThermalMode,
  autoPrint = false,
  onClose,
  onRecordPrint,
  onSaveCustomerPreference,
}) => {
  const {
    printCompanyLogo,
    includeBankDetails,
    bankDetails,
    printTemplate,
    setPrintTemplate,
  } = usePrintSettings();

  const [printMode, setPrintMode] = useState<'customer' | 'internal'>(initialPrintMode);
  const [paperSize, setPaperSize] = useState<'A5' | 'A4'>(() => {
    if (initialPaperSize) return initialPaperSize;
    if (bill?.customerId || bill?.customerName) {
      return getCustomerPrintPreference(bill.customerId, bill.customerName);
    }
    return 'A5';
  });
  const [paperOrientation, setPaperOrientation] = useState<'landscape' | 'portrait'>(initialOrientation);
  const [isThermal, setIsThermal] = useState<boolean>(() => {
    if (initialThermalMode !== undefined) return initialThermalMode;
    return getGlobalThermalReceiptMode();
  });
  const [copyStamp, setCopyStamp] = useState<'none' | 'original' | 'duplicate' | 'triplicate'>('none');
  const [zoomScale, setZoomScale] = useState<number>(0.95);
  const [isSavedAsDefault, setIsSavedAsDefault] = useState(false);
  const [isPrintSettingsModalOpen, setIsPrintSettingsModalOpen] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);

  const handleSaveAsDefaultPreference = () => {
    if (!bill) return;
    saveCustomerPrintPreference(bill.customerId, bill.customerName, paperSize);
    if (onSaveCustomerPreference) {
      onSaveCustomerPreference(paperSize);
    }
    setIsSavedAsDefault(true);
    setTimeout(() => setIsSavedAsDefault(false), 3000);
  };

  const companyLogo = typeof window !== 'undefined' ? localStorage.getItem('jainam_company_logo') : null;
  const headerTitle = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP';
  const headerSubtitle = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_subtitle') || 'Jainam Corp & Allied Services (JCA Services)') : 'Jainam Corp & Allied Services (JCA Services)';
  const headerAddress = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_address') || '') : '';
  const companyGstin = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_gstin') || '') : '';

  // Keyboard Shortcuts (Esc to Close, Ctrl+P or Enter to Print, Alt+P or Alt+A to Toggle A4/A5)
  useEffect(() => {
    if (!bill) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        handlePrint();
      } else if (e.altKey && (e.key.toLowerCase() === 'p' || e.key.toLowerCase() === 'a')) {
        e.preventDefault();
        setIsThermal(false);
        setPaperSize((prev) => (prev === 'A4' ? 'A5' : 'A4'));
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handlePrint();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bill, paperSize, paperOrientation, printMode, printTemplate, isThermal, onClose]);

  // Immediate Auto Print on Mount if autoPrint prop is true (ref-guarded against StrictMode double-fire)
  const autoPrintFiredRef = React.useRef<string | null>(null);
  const isPrintingRef = React.useRef(false);

  useEffect(() => {
    if (bill && autoPrint && autoPrintFiredRef.current !== bill.id) {
      autoPrintFiredRef.current = bill.id;
      const timer = setTimeout(() => {
        handlePrint();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [bill?.id, autoPrint]);

  if (!bill) return null;

  const handlePrint = () => {
    if (isPrintingRef.current) return;
    isPrintingRef.current = true;
    try {
      onRecordPrint?.(paperSize);

    // Dynamic styles based on chosen template
    let templatePrintCss = '';
    if (printTemplate === 'compact') {
      templatePrintCss = `
        .printable-invoice-sheet {
          font-size: 10px !important;
          line-height: 1.15 !important;
        }
        .printable-invoice-sheet table th,
        .printable-invoice-sheet table td {
          padding: 2px 4px !important;
          font-size: 9.5px !important;
        }
        .printable-invoice-sheet .invoice-header {
          padding-bottom: 2px !important;
          margin-bottom: 2px !important;
        }
        .printable-invoice-sheet .section-divider {
          margin-top: 2px !important;
          margin-bottom: 2px !important;
        }
      `;
    } else if (printTemplate === 'detailed') {
      templatePrintCss = `
        .printable-invoice-sheet {
          font-size: 11px !important;
          line-height: 1.3 !important;
        }
        .printable-invoice-sheet table th,
        .printable-invoice-sheet table td {
          padding: 4px 6px !important;
          font-size: 10.5px !important;
        }
        .printable-invoice-sheet table th {
          background-color: #f8fafc !important;
          font-weight: 800 !important;
          letter-spacing: 0.025em !important;
        }
      `;
    } else {
      // professional (default)
      templatePrintCss = `
        .printable-invoice-sheet {
          font-size: 11px !important;
          line-height: 1.25 !important;
        }
        .printable-invoice-sheet table th {
          background-color: #f1f5f9 !important;
          font-weight: 800 !important;
        }
        .printable-invoice-sheet table th,
        .printable-invoice-sheet table td {
          padding: 3.5px 5px !important;
        }
      `;
    }

    // Inject custom style tag for printable page size, orientation & template
    const existingStyle = document.getElementById('dynamic-print-paper-size');
    if (existingStyle) {
      existingStyle.remove();
    }
    const style = document.createElement('style');
    style.id = 'dynamic-print-paper-size';
    style.innerHTML = `
      @media print {
        @page {
          size: ${isThermal ? '80mm auto' : `${paperSize.toLowerCase()} ${paperOrientation}`};
          margin: ${isThermal ? '2mm' : '4mm'};
        }
        body {
          margin: 0 !important;
          padding: 0 !important;
          background: white !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .no-print {
          display: none !important;
        }
        .printable-invoice-sheet {
          box-shadow: none !important;
          border: none !important;
          margin: 0 auto !important;
          padding: ${isThermal ? '2mm !important' : '0 !important'};
          width: ${isThermal ? '80mm !important' : '100% !important'};
          max-width: ${isThermal ? '80mm !important' : 'none !important'};
          transform: none !important;
        }
        ${templatePrintCss}
      }
    `;
    document.head.appendChild(style);

      window.print();
      notifyInvoicePrint(bill.billNumber, `Sent to printer (${paperSize} ${paperOrientation} • ${printTemplate.toUpperCase()})`);
    } finally {
      setTimeout(() => {
        isPrintingRef.current = false;
      }, 1000);
    }
  };

  const isA4 = paperSize === 'A4';
  const isLandscape = paperOrientation === 'landscape';
  const effectiveGst = getEffectiveGstBreakdown(bill);
  const effectiveProfit = computeProfitAndMargin(bill);
  const isNonGst = !effectiveGst.gstEnabled;
  const hasBankInfo = Boolean(
    (bankDetails.bankName || '').trim() ||
    (bankDetails.accountNumber || '').trim() ||
    (bankDetails.ifscCode || '').trim()
  );

  // Paper Dimensions for Preview Container
  const sheetWidth = isThermal ? '80mm' : isA4 ? (isLandscape ? '297mm' : '210mm') : (isLandscape ? '210mm' : '148mm');
  const sheetMinHeight = isThermal ? 'auto' : isA4 ? (isLandscape ? '210mm' : '297mm') : (isLandscape ? '148mm' : '210mm');

  const formatEstimateDate = (rawDate?: string) => {
    if (!rawDate) return '-';
    const m = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return formatDate(rawDate);
  };

  const formatRefNo = (rawNum: string) => {
    if (isNonGst) return rawNum || bill.billNumber || bill.masterRefNo || 'EST-001';
    if (!rawNum) return 'JP-2627-001';
    const digitsMatch = rawNum.match(/\d+$/);
    if (digitsMatch) {
      const numVal = parseInt(digitsMatch[0], 10);
      return `JP-2627-${String(numVal).padStart(3, '0')}`;
    }
    return rawNum.startsWith('JP-2627-') ? rawNum : `JP-2627-${rawNum}`;
  };

  // Calculate totals for Non-GST Estimate summary
  const totalQty = bill.items.reduce((acc, item) => acc + (Number(item.sellQty) || 0), 0);
  const mainUnit = bill.items[0]?.sellUnit || 'pcs';

  // Pad items table to appropriate rows depending on paper size & orientation
  const displayRows = [...bill.items];
  const minRows = isA4
    ? isLandscape ? 8 : 12
    : isLandscape ? (isNonGst ? 5 : 5) : (isNonGst ? 8 : 7);

  while (displayRows.length < minRows) {
    displayRows.push({
      id: `blank-${displayRows.length}`,
      description: '',
      sellQty: 0,
      sellUnit: '',
      sellRate: 0,
      sellAmount: 0,
      isBlank: true,
    } as any);
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex flex-col bg-stone-900/40 backdrop-blur-md p-2 sm:p-4 overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl shadow-2xl w-full max-w-7xl mx-auto flex flex-col h-full border border-[#DFD8CC] overflow-hidden text-stone-800"
      >
        {/* Top Control Bar / Toolbar */}
        <div className="bg-[#FAF7F2] px-4 sm:px-6 py-3 border-b border-[#DFD8CC] flex flex-wrap items-center justify-between gap-3 shrink-0 no-print">
          {/* Left Title & Invoice Metadata */}
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-700 text-white rounded-xl shadow-xs">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-stone-900 tracking-tight">
                  Invoice Print Preview Studio
                </h2>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                  {paperSize} {paperOrientation === 'landscape' ? '↔ Landscape' : '↕ Portrait'}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 flex items-center gap-1.5 font-medium">
                <span className="font-bold text-stone-800">Bill #{bill.billNumber}</span>
                <span>•</span>
                <span className="text-stone-700 truncate max-w-[180px]">{bill.customerName}</span>
                <span>•</span>
                <span>{formatDate(bill.date)}</span>
              </p>
            </div>
          </div>

          {/* Center: Dedicated A4 vs A5 Layout & Orientation Selectors */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Primary Segmented Layout Selector (A4 vs A5 vs Thermal) */}
            <div className="flex items-center p-1 bg-[#F5F2EB] rounded-xl border border-[#DFD8CC] shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setIsThermal(false);
                  setPaperSize('A4');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                  !isThermal && paperSize === 'A4'
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md ring-1 ring-blue-400'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                title={
                  paperOrientation === 'landscape'
                    ? 'A4 Standard Full Sheet Landscape (297 × 210 mm) - Standard Corporate Tax Invoice'
                    : 'A4 Standard Full Sheet Portrait (210 × 297 mm) - Standard Corporate Tax Invoice'
                }
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>A4 Layout</span>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-black/30 text-blue-100 font-bold hidden sm:inline tabular-nums whitespace-nowrap">
                  {paperOrientation === 'landscape' ? '297×210' : '210×297'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsThermal(false);
                  setPaperSize('A5');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                  !isThermal && paperSize === 'A5'
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md ring-1 ring-indigo-400'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                title={
                  paperOrientation === 'landscape'
                    ? 'A5 Compact Half Sheet Landscape (210 × 148 mm) - Fast Dispatch & Packaging Slip'
                    : 'A5 Compact Half Sheet Portrait (148 × 210 mm) - Fast Dispatch & Packaging Slip'
                }
              >
                <FileBox className="w-3.5 h-3.5 shrink-0" />
                <span>A5 Layout</span>
                <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-black/30 text-indigo-100 font-bold hidden sm:inline tabular-nums whitespace-nowrap">
                  {paperOrientation === 'landscape' ? '210×148' : '148×210'}
                </span>
              </button>

              <div className="h-4 w-px bg-slate-700/80 my-auto mx-0.5" />

              <button
                type="button"
                onClick={() => setIsThermal(!isThermal)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                  isThermal
                    ? 'bg-amber-500 text-slate-950 font-black shadow-md ring-1 ring-amber-400'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                title="Toggle 80mm Narrow Column Thermal POS Receipt Printer Mode"
              >
                <Printer className="w-3 h-3 shrink-0" />
                <span>80mm</span>
              </button>
            </div>

            {/* Paper Orientation Selector */}
            {!isThermal && (
              <div className="flex items-center p-1 bg-[#F5F2EB] rounded-xl border border-[#DFD8CC] text-xs font-bold shadow-2xs">
                <button
                  type="button"
                  onClick={() => setPaperOrientation('portrait')}
                  className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                    paperOrientation === 'portrait'
                      ? 'bg-amber-700 text-white font-black shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Portrait Orientation (Vertical ↕)"
                >
                  <span>↕ Portrait</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPaperOrientation('landscape')}
                  className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                    paperOrientation === 'landscape'
                      ? 'bg-amber-700 text-white font-black shadow-xs'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                  title="Landscape Orientation (Horizontal ↔)"
                >
                  <span>↔ Landscape</span>
                </button>
              </div>
            )}

            {/* Copy Mode Toggle (Customer vs Internal File Copy) */}
            <div className="flex items-center bg-[#F5F2EB] p-1 rounded-xl border border-[#DFD8CC] text-xs font-bold shadow-2xs">
              <button
                type="button"
                onClick={() => setPrintMode('customer')}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  printMode === 'customer'
                    ? 'bg-emerald-700 text-white shadow-xs font-black'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
                title="Customer Copy (Clean Invoice / Estimate without internal cost)"
              >
                <FileText className="w-3 h-3" />
                <span>Customer</span>
              </button>

              <button
                type="button"
                onClick={() => setPrintMode('internal')}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  printMode === 'internal'
                    ? 'bg-amber-800 text-white shadow-xs font-black'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
                title="File Copy (Includes Confidential Manufacturing Costing Breakdown)"
              >
                <Lock className="w-3 h-3 text-amber-300" />
                <span>File (+Cost)</span>
              </button>
            </div>
          </div>

          {/* Right Controls: Zoom, Settings, Save Default & Primary Print Action */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 bg-[#F5F2EB] px-2 py-1 rounded-xl border border-[#DFD8CC] text-xs">
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))))}
                className="p-1 text-stone-500 hover:text-stone-900 rounded cursor-pointer"
                title="Zoom Out (-)"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(zoomScale === 1.0 ? 0.8 : 1.0)}
                className="text-[11px] font-mono text-amber-900 w-11 text-center font-bold hover:text-stone-900 cursor-pointer"
                title="Click to toggle between 100% and 80%"
              >
                {Math.round(zoomScale * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                title="Zoom In (+)"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (paperSize === 'A4') {
                    setZoomScale(paperOrientation === 'landscape' ? 0.75 : 0.65);
                  } else {
                    setZoomScale(paperOrientation === 'landscape' ? 0.9 : 0.8);
                  }
                }}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer ml-0.5 text-[10px] font-bold"
                title="Fit Page to Screen"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(0.95)}
                className="p-1 text-slate-400 hover:text-white rounded cursor-pointer"
                title="Reset Zoom to 95%"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>

            {/* Save Preference Button */}
            <button
              type="button"
              onClick={handleSaveAsDefaultPreference}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border ${
                isSavedAsDefault
                  ? 'bg-emerald-600 text-white border-emerald-500 font-black shadow-xs'
                  : 'bg-slate-800 text-indigo-300 hover:text-white hover:bg-slate-700 border-slate-700'
              }`}
              title={`Remember ${paperSize} as default print preference for ${bill.customerName}`}
            >
              {isSavedAsDefault ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                  <span>Saved Default!</span>
                </>
              ) : (
                <>
                  <Sliders className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span className="hidden xl:inline">Save {paperSize} Default</span>
                </>
              )}
            </button>

            {/* Print Settings Config */}
            <button
              type="button"
              onClick={() => setIsPrintSettingsModalOpen(true)}
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
              title="Open Print Settings (Logo, Bank Details, Template)"
            >
              <Settings className="w-4 h-4 text-indigo-400" />
            </button>

            {/* PRIMARY ACTION: Send to Printer */}
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-2 active:scale-95 ring-1 ring-emerald-400/50"
              title={`Send ${paperSize} ${paperOrientation} layout to printer (Ctrl+P / Enter)`}
            >
              <Printer className="w-4 h-4 text-emerald-100" />
              <span>Send to Printer ({paperSize})</span>
              <kbd className="hidden sm:inline-block px-1.5 py-0.2 text-[9px] font-mono bg-emerald-950/70 text-emerald-200 rounded border border-emerald-500/30">
                Ctrl+P
              </kbd>
            </button>

            {/* Email Invoice PDF Button */}
            <button
              type="button"
              onClick={() => setIsEmailModalOpen(true)}
              className="px-3.5 py-2 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5 active:scale-95"
              title="Email Tax Invoice PDF to customer via mail service API or mailto link"
            >
              <Mail className="w-4 h-4 text-indigo-200" />
              <span className="hidden sm:inline">Email PDF</span>
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-200 rounded-xl transition-colors cursor-pointer border border-transparent hover:border-[#DFD8CC]"
              title="Close Preview (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Preview Canvas */}
        <div className="pt-5 pb-20 px-4 overflow-y-auto overflow-x-auto flex-1 min-h-0 flex flex-col items-center bg-[#EFECE6] custom-scrollbar">
          {/* Live Layout Guidance Banner */}
          <div
            style={{ maxWidth: sheetWidth }}
            className="w-full mb-3 px-4 py-2.5 rounded-xl border border-[#DFD8CC] bg-[#FAF8F5] text-stone-800 text-xs shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse shrink-0" />
              <div>
                <span className="text-stone-500">Layout Format: </span>
                <span className="font-extrabold text-stone-900">
                  {isThermal
                    ? '80mm POS Thermal Receipt Roll'
                    : `${paperSize} ${paperOrientation === 'portrait' ? 'Portrait (Vertical)' : 'Landscape (Horizontal)'} (${sheetWidth} × ${sheetMinHeight})`}
                </span>
                <span className="text-stone-400 mx-2 hidden md:inline">•</span>
                <span className="text-stone-600 hidden md:inline">
                  {paperSize === 'A4'
                    ? 'Full-page corporate tax invoice with complete tax schedules'
                    : 'Compact half-sheet format optimized for fast packaging dispatch'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
              <button
                type="button"
                onClick={() => {
                  setIsThermal(false);
                  setPaperSize(paperSize === 'A4' ? 'A5' : 'A4');
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-black bg-indigo-950/90 hover:bg-indigo-900 text-indigo-300 border border-indigo-700/60 transition-all cursor-pointer"
                title={`Toggle layout between A4 and A5 (Alt+P)`}
              >
                Switch to {paperSize === 'A4' ? 'A5 (Half Sheet)' : 'A4 (Full Sheet)'}
              </button>
            </div>
          </div>
          
          {/* Mode Info Bar */}
          <div
            style={{ maxWidth: sheetWidth }}
            className={`w-full mb-3 px-3.5 py-2 rounded-xl border flex items-center justify-between text-xs font-bold transition-all no-print ${
              printMode === 'internal'
                ? 'bg-purple-950/90 text-purple-200 border-purple-800/80 shadow-sm'
                : 'bg-emerald-950/90 text-emerald-200 border-emerald-800/80 shadow-sm'
            }`}
          >
            <div className="flex items-center gap-2">
              {printMode === 'internal' ? (
                <Lock className="w-4 h-4 text-amber-300 shrink-0" />
              ) : (
                <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <span>
                {printMode === 'internal'
                  ? '🔒 FILE COPY (+ COST) MODE: Includes internal manufacturer costing breakdown at bottom.'
                  : '📄 CUSTOMER COPY MODE: Clean customer invoice/estimate without internal cost details.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPrintMode(printMode === 'internal' ? 'customer' : 'internal')}
              className="underline text-[11px] font-extrabold cursor-pointer ml-2 hover:opacity-80 shrink-0"
            >
              Switch to {printMode === 'internal' ? 'Customer Copy' : 'File Copy (+ Cost)'}
            </button>
          </div>

          {/* Scalable Printable Sheet Container */}
          <div
            style={{
              transform: `scale(${zoomScale})`,
              transformOrigin: 'top center',
              transition: 'transform 0.15s ease-out',
            }}
            className="w-full flex justify-center pt-2 pb-10 mb-6"
          >
            <div
              id="printable-invoice-sheet"
              className={`printable-invoice-sheet bg-white text-slate-900 border border-slate-300 shadow-2xl mx-auto font-sans leading-tight relative ${
                isThermal ? 'p-2 text-[10px] w-[80mm]' : isA4 ? 'p-8 text-xs space-y-3' : 'p-4 sm:p-5 text-[11px] space-y-3'
              }`}
              style={{
                width: sheetWidth,
                minHeight: sheetMinHeight,
              }}
            >
              {/* Optional Copy Stamp */}
              {copyStamp !== 'none' && !isThermal && (
                <div className="absolute top-3 right-4 z-10 border-2 border-slate-900 text-slate-900 font-black text-[10px] uppercase px-2 py-0.5 rounded tracking-wider bg-slate-50 opacity-80">
                  {copyStamp === 'original'
                    ? 'ORIGINAL FOR RECIPIENT'
                    : copyStamp === 'duplicate'
                    ? 'DUPLICATE FOR TRANSPORTER'
                    : 'TRIPLICATE FOR SUPPLIER'}
                </div>
              )}

              {/* 80mm THERMAL RECEIPT LAYOUT */}
              {isThermal ? (
                <div className="font-mono text-[10px] leading-tight space-y-2 text-black w-full px-0.5">
                  {/* Company Centered Header */}
                  <div className="text-center space-y-0.5 border-b border-dashed border-slate-800 pb-2">
                    {printCompanyLogo && companyLogo && (
                      <img
                        src={companyLogo}
                        alt="Logo"
                        className="h-8 mx-auto object-contain mb-1"
                      />
                    )}
                    <h1 className="font-extrabold text-xs uppercase tracking-tight text-black">
                      {headerTitle}
                    </h1>
                    <p className="text-[9px] text-black font-semibold">
                      {headerSubtitle}
                    </p>
                    {headerAddress && (
                      <p className="text-[8px] text-black leading-tight">
                        {headerAddress}
                      </p>
                    )}
                    {companyGstin && (
                      <p className="text-[8px] font-bold text-black mt-0.5">
                        GSTIN: {companyGstin}
                      </p>
                    )}
                  </div>

                  {/* Receipt Type & Designation */}
                  <div className="text-center py-1 border-b border-dashed border-slate-800">
                    <div className="font-black text-xs uppercase tracking-wider text-black">
                      *** {isNonGst ? 'ESTIMATE RECEIPT' : (printMode === 'customer' ? 'TAX INVOICE' : 'FILE COPY RECEIPT')} ***
                    </div>
                    {copyStamp !== 'none' && (
                      <div className="text-[8px] font-black uppercase tracking-widest mt-0.5 text-black">
                        [{copyStamp.toUpperCase()} COPY]
                      </div>
                    )}
                  </div>

                  {/* Bill & Customer Metadata */}
                  <div className="text-[9px] space-y-0.5 border-b border-dashed border-slate-800 pb-1.5 text-black">
                    <div className="flex justify-between font-bold">
                      <span>Ref No:</span>
                      <span className="font-black">{formatRefNo(bill.masterRefNo || bill.billNumber)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date:</span>
                      <span className="font-bold">{formatDate(bill.date)}</span>
                    </div>
                    <div className="pt-1">
                      <span className="font-bold uppercase block text-[8px] text-slate-700">Customer / Billed To:</span>
                      <div className="font-black text-[10px] text-black">{bill.customerName}</div>
                      {bill.customerCity && <div>City: {bill.customerCity}</div>}
                      {bill.customerAddress && <div className="text-[8px]">{bill.customerAddress}</div>}
                      {bill.customerGstin && <div className="font-bold">GSTIN: {bill.customerGstin}</div>}
                      {bill.customerWhatsapp && <div>Mob: {bill.customerWhatsapp}</div>}
                    </div>
                    {(bill.transportName || bill.lrNumber) && (
                      <div className="pt-0.5 text-[8px]">
                        {bill.transportName && <div>Trans: {bill.transportName}</div>}
                        {bill.lrNumber && <div>LR No: {bill.lrNumber}</div>}
                      </div>
                    )}
                  </div>

                  {/* Line Items Section (80mm Narrow Column Layout) */}
                  <div className="space-y-1.5 border-b border-dashed border-slate-800 pb-2">
                    <div className="font-black text-[9px] flex justify-between border-b border-slate-900 pb-0.5 uppercase text-black">
                      <span>Item Details</span>
                      <span>Amount (₹)</span>
                    </div>

                    {bill.items.map((item, idx) => {
                      const sizeText = item.bagSize ? ` Size: ${item.bagSize}"` : '';
                      const micronText = item.micronGauge ? ` (${item.micronGauge})` : '';
                      const rateTypeText = item.sellUnit === 'pcs' ? '/Pc' : item.sellUnit === 'kg' ? '/Kg' : `/${item.sellUnit}`;

                      return (
                        <div key={item.id || idx} className="text-[9px] space-y-0.5">
                          <div className="font-bold text-black flex justify-between">
                            <span>{idx + 1}. {item.description}</span>
                          </div>
                          {(sizeText || micronText || item.materialType) && (
                            <div className="text-[8px] text-slate-800 font-semibold pl-2">
                              {item.materialType ? `${item.materialType} ` : ''}{sizeText}{micronText}
                            </div>
                          )}
                          <div className="flex justify-between text-[8.5px] text-slate-900 pl-2">
                            <span>{item.sellQty} {item.sellUnit || 'pcs'} × {formatCurrency(item.sellRate)}{rateTypeText}</span>
                            <span className="font-black">{formatCurrency(Math.round(item.sellAmount))}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Totals & Tax Summary */}
                  <div className="space-y-1 text-[9px] border-b border-dashed border-slate-800 pb-2 text-black">
                    {bill.stereoDyeSale && bill.stereoDyeSale > 0 ? (
                      <div className="flex justify-between">
                        <span>Cylinder / Stereo Fee:</span>
                        <span className="font-bold">{formatCurrency(bill.stereoDyeSale)}</span>
                      </div>
                    ) : null}

                    {!isNonGst && (
                      <>
                        <div className="flex justify-between">
                          <span>Subtotal:</span>
                          <span className="font-bold">{formatCurrency(effectiveGst.subtotalSale)}</span>
                        </div>
                        {effectiveGst.taxSupplyType === 'inter_state' ? (
                          <div className="flex justify-between">
                            <span>IGST ({effectiveGst.gstRate}%):</span>
                            <span className="font-bold">{formatCurrency(effectiveGst.igstAmount)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between">
                              <span>CGST ({effectiveGst.halfRate}%):</span>
                              <span className="font-bold">{formatCurrency(effectiveGst.cgstAmount)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>SGST ({effectiveGst.halfRate}%):</span>
                              <span className="font-bold">{formatCurrency(effectiveGst.sgstAmount)}</span>
                            </div>
                          </>
                        )}
                      </>
                    )}
                    {effectiveGst.roundOff !== 0 && (
                      <div className="flex justify-between">
                        <span>Round Off:</span>
                        <span className="font-bold">{effectiveGst.roundOff > 0 ? '+' : ''}{formatCurrency(effectiveGst.roundOff)}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-[11px] font-black border-t-2 border-b-2 border-slate-900 py-1 my-1">
                      <span>GRAND TOTAL:</span>
                      <span>{formatCurrency(effectiveGst.totalSaleAmount)}</span>
                    </div>

                    <div className="flex justify-between text-[8px] font-bold">
                      <span>Total Items / Qty:</span>
                      <span>{bill.items.length} items ({totalQty} {mainUnit})</span>
                    </div>

                    <div className="flex justify-between text-[8px]">
                      <span>Payment Status:</span>
                      <span className="font-black uppercase">{bill.orderStatus.replace('_', ' ')}</span>
                    </div>
                  </div>

                  {/* Internal File Copy Section for 80mm */}
                  {printMode === 'internal' && (
                    <div className="bg-purple-50 p-1.5 rounded border border-dashed border-purple-800 text-[8px] space-y-1">
                      <div className="font-black text-purple-950 uppercase border-b border-purple-300 pb-0.5">
                        🔒 FILE COPY — MFG COSTING
                      </div>
                      <div>
                        <span className="font-bold">Mfg:</span> {bill.manufacturerName || 'Direct'}
                      </div>
                      <div className="flex justify-between">
                        <span>Mfg Buy Cost:</span>
                        <span className="font-black text-purple-900">{formatCurrency(bill.totalCostAmount || 0)}</span>
                      </div>
                      <div className="flex justify-between font-black text-emerald-900 pt-0.5 border-t border-purple-200">
                        <span>Net Profit:</span>
                        <span>{formatCurrency(bill.netProfit)} ({bill.profitMarginPercent}%)</span>
                      </div>
                    </div>
                  )}

                  {/* Thermal Receipt Footer Message */}
                  <div className="text-center text-[8px] pt-1 space-y-0.5 text-black">
                    <p className="font-bold uppercase">*** THANK YOU FOR YOUR BUSINESS ***</p>
                    <p className="text-[7.5px] text-slate-700">80mm Thermal Receipt • Computer Generated</p>
                  </div>
                </div>
              ) : (
                /* Standard Full Sheet Layout */
                <>
                  {/* Company / Estimate Header */}
                  {isNonGst ? (
                /* NON-GST ESTIMATE LAYOUT */
                <div className="flex flex-col justify-between h-full space-y-4">
                  <div>
                    {/* Header */}
                    <div className="border-b-2 border-slate-900 pb-2.5 flex justify-between items-end">
                      <div>
                        <div className="text-xl font-extrabold text-slate-900 tracking-wide">
                          {bill.customerName}
                        </div>
                        {bill.customerCity && (
                          <div className="text-sm font-bold text-slate-700 mt-0.5">
                            {bill.customerCity}
                          </div>
                        )}
                        {bill.customerAddress && (
                          <div className="text-xs text-slate-600 mt-0.5">
                            {bill.customerAddress}
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <div className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                          ESTIMATE
                        </div>
                        <div className="text-xs font-bold text-slate-900 mt-1 font-mono">
                          Ref/No: {formatRefNo(bill.billNumber || bill.masterRefNo || '')}
                        </div>
                        <div className="text-xs text-slate-700 font-semibold mt-0.5 font-mono">
                          Date: {formatEstimateDate(bill.date)}
                        </div>
                      </div>
                    </div>

                    {/* Item Table */}
                    <div className="border-2 border-slate-900 rounded-xs overflow-hidden mt-4">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 border-b-2 border-slate-900 font-bold text-slate-900 uppercase text-xs">
                          <tr>
                            <th className="p-2 border-r border-slate-900 text-center w-10">Sr.</th>
                            <th className="p-2 border-r border-slate-900">Description</th>
                            <th className="p-2 border-r border-slate-900 text-center w-28">Quantity</th>
                            <th className="p-2 border-r border-slate-900 text-right w-20">Rate</th>
                            <th className="p-2 text-right w-24">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-300 text-slate-900">
                          {displayRows.map((item, idx) => {
                            const isBlank = (item as any).isBlank;
                            const sizeText = item.bagSize ? ` Size: ${item.bagSize}"` : '';
                            const micronText = item.micronGauge ? ` (${item.micronGauge})` : '';
                            const rateTypeText = item.sellUnit === 'pcs' ? '/ Pc' : item.sellUnit === 'kg' ? '/ Kg' : `/${item.sellUnit}`;
                            
                            return (
                              <tr key={item.id || idx} className="h-8 text-xs font-semibold">
                                <td className="p-1.5 border-r border-slate-400 text-center font-bold">
                                  {isBlank ? '\u00A0' : idx + 1}
                                </td>
                                <td className="p-1.5 border-r border-slate-400 font-extrabold text-slate-900">
                                  {isBlank ? '\u00A0' : (
                                    <div>
                                      <span>{item.description}</span>
                                      {(sizeText || micronText || item.materialType) && (
                                        <div className="text-[10px] text-indigo-900 font-bold tracking-tight">
                                          {item.materialType ? `${item.materialType} | ` : ''}
                                          {sizeText}{micronText}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="p-1.5 border-r border-slate-400 text-center font-bold">
                                  {isBlank ? '\u00A0' : `${item.sellQty} ${item.sellUnit || 'pcs'}`}
                                </td>
                                <td className="p-1.5 border-r border-slate-400 text-right font-medium">
                                  {isBlank ? '\u00A0' : `${formatCurrency(item.sellRate)} ${rateTypeText}`}
                                </td>
                                <td className="p-1.5 text-right font-black text-slate-900">
                                  {isBlank ? '\u00A0' : Math.round(item.sellAmount).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        {/* Bottom Table Summary Row */}
                        <tfoot className="border-t-2 border-slate-900 font-bold text-xs bg-slate-50 text-slate-900">
                          {bill.stereoDyeSale && bill.stereoDyeSale > 0 ? (
                            <tr className="border-b border-slate-300">
                              <td colSpan={3} className="p-1.5 text-right font-bold text-slate-700">
                                Printing Cylinder / Stereo Die Charge:
                              </td>
                              <td colSpan={2} className="p-1.5 text-right font-black text-slate-900">
                                {formatCurrency(bill.stereoDyeSale)}
                              </td>
                            </tr>
                          ) : null}
                          <tr>
                            <td colSpan={2} className="p-2 border-r border-slate-900 font-black text-slate-900 text-sm">
                              Total Quantity
                            </td>
                            <td className="p-2 border-r border-slate-900 text-center font-black text-slate-900 text-sm">
                              {totalQty} {mainUnit}
                            </td>
                            <td className="p-2 border-r border-slate-900 text-right font-black text-slate-900 text-sm">
                              Grand Total ₹
                            </td>
                            <td className="p-2 text-right font-black text-base text-slate-900">
                              {Math.round(bill.totalSaleAmount).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Estimate Total in Words */}
                    <div className="mt-2.5 p-1.5 bg-slate-50 border border-slate-900 rounded-xs text-[10px] text-slate-800">
                      <span className="font-bold text-slate-600">Total in Words: </span>
                      <span className="font-black text-slate-950 uppercase">{amountToWordsIndian(Math.round(bill.totalSaleAmount))}</span>
                    </div>
                  </div>

                  {/* INTERNAL FILE COPY WITH MANUFACTURING COSTING BELOW IF INTERNAL MODE */}
                  {printMode === 'internal' && (
                    <div className="border-2 border-dashed border-purple-800 p-3 rounded-xs bg-purple-50/80 space-y-2 text-xs">
                      <div className="flex justify-between items-center border-b border-purple-300 pb-1">
                        <span className="font-extrabold text-purple-950 uppercase flex items-center gap-1.5 text-xs">
                          <Lock className="w-3.5 h-3.5 text-purple-700" /> FILE COPY — MANUFACTURING COSTING BREAKDOWN
                        </span>
                        <span className="font-extrabold px-2 py-0.5 rounded bg-purple-200 text-purple-950 text-[10px]">
                          Confidential (Internal Only)
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-600 font-bold block">Manufacturer Ledger:</span>
                          <span className="font-black text-slate-900 text-sm">
                            {bill.manufacturerName || 'Self / Direct Manufacturing'} {bill.manufacturerShortName ? `[${bill.manufacturerShortName}]` : ''}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-600 font-bold block">Total Mfg Cost:</span>
                          <span className="font-black text-purple-900 text-sm">{formatCurrency(bill.totalCostAmount || 0)}</span>
                        </div>
                      </div>

                      {/* Line Items Mfg Buy Rates */}
                      <div className="bg-white/80 p-1.5 rounded border border-purple-200 text-[11px] font-semibold space-y-1">
                        <div className="font-bold text-purple-900 border-b border-purple-100 pb-0.5 flex justify-between">
                          <span>Item Buy Rates (Mfg Cost)</span>
                          <span>Buy Qty × Rate = Buy Amount</span>
                        </div>
                        {bill.items.map((item, i) => (
                          <div key={item.id || i} className="flex justify-between text-slate-800">
                            <span className="font-bold">{item.description || `Item #${i + 1}`}:</span>
                            <span>
                              {item.buyQty} {item.buyUnit || 'kg'} @ {formatCurrency(item.buyRate)}/{item.buyUnit || 'kg'} = <strong className="text-purple-900">{formatCurrency(Math.round(item.buyAmount))}</strong>
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-1 pt-1 border-t border-purple-300 text-center font-black text-xs">
                        <div className="bg-indigo-50 p-1 rounded text-indigo-900">Sale (Pre-GST): {formatCurrency(effectiveProfit.taxableSale)}</div>
                        <div className="bg-purple-100 p-1 rounded text-purple-950">Cost (Pre-GST): {formatCurrency(effectiveProfit.taxableCost)}</div>
                        <div className={`p-1 rounded ${effectiveProfit.netProfit < 0 ? 'bg-rose-100 text-rose-900' : 'bg-emerald-100 text-emerald-950'}`}>
                          Net Profit: {formatCurrency(effectiveProfit.netProfit)} ({effectiveProfit.profitMarginPercent}%)
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Plain Estimate Signature Block */}
                  <div className="flex justify-between items-end pt-8 pb-1 text-xs font-bold text-slate-700">
                    <div className="w-36 border-t border-slate-500 pt-1 text-center">
                      Received Goods
                    </div>
                    <div className="w-36 border-t border-slate-500 pt-1 text-center">
                      Signature
                    </div>
                  </div>
                </div>
              ) : (
                /* GST TAX INVOICE LAYOUT */
                <div className="space-y-3">
                  <div className="border-b-2 border-slate-800 pb-2 flex justify-between items-start gap-3">
                    <div className="flex items-start gap-3">
                      {printCompanyLogo && companyLogo && (
                        <img
                          src={companyLogo}
                          alt="Company Logo"
                          className="h-12 w-auto max-w-[120px] object-contain shrink-0 mt-0.5"
                        />
                      )}
                      <div>
                        <h1 className="text-base font-extrabold uppercase tracking-wide text-slate-900">
                          {headerTitle}
                        </h1>
                        <p className="text-[10px] text-slate-600 font-medium">
                          {headerSubtitle}
                        </p>
                        {headerAddress && (
                          <p className="text-[9px] text-slate-500">
                            {headerAddress}
                          </p>
                        )}
                        {companyGstin && (
                          <p className="text-[9px] font-bold text-slate-700">
                            GSTIN: {companyGstin}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="inline-block px-2 py-0.5 text-[10px] font-extrabold uppercase border border-slate-800 rounded-xs bg-slate-50">
                        {printMode === 'internal'
                          ? 'FILE COPY (WITH COST)'
                          : effectiveGst.gstEnabled
                          ? 'TAX INVOICE'
                          : 'ESTIMATE'}
                      </span>
                      <div className="mt-1 font-bold text-xs text-slate-900">
                        Ref/No: {formatRefNo(bill.masterRefNo || bill.billNumber)}
                      </div>
                      <div className="text-[10px] text-slate-600">
                        Date: {formatDate(bill.date)}
                      </div>
                    </div>
                  </div>

                  {/* Customer Details Box */}
                  <div className="grid grid-cols-2 gap-2 border border-slate-300 p-2 rounded-xs bg-slate-50/50 text-[10px]">
                    <div className={printMode === 'customer' && !bill.transportName && !bill.lrNumber ? 'col-span-2' : ''}>
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">Billed To (Customer):</span>
                      <div className="font-extrabold text-slate-900 text-xs">
                        {bill.customerName} {bill.customerCity ? `(${bill.customerCity})` : ''}
                      </div>
                      {bill.customerAddress && (
                        <div className="text-slate-700 font-medium text-[9px] mt-0.5 leading-tight">
                          📍 {bill.customerAddress}
                        </div>
                      )}
                      {bill.customerGstin && (
                        <div className="text-slate-800 font-bold text-[9px] mt-0.5">
                          GSTIN: <span className="uppercase">{bill.customerGstin}</span>
                        </div>
                      )}
                      {bill.customerWhatsapp && (
                        <div className="text-emerald-800 font-semibold text-[9px]">
                          WhatsApp: {bill.customerWhatsapp}
                        </div>
                      )}
                    </div>

                    {(printMode === 'internal' || bill.transportName || bill.lrNumber) && (
                      <div className="text-right border-l border-slate-200 pl-2">
                        {printMode === 'internal' && (
                          <>
                            <span className="text-[9px] uppercase font-bold text-slate-500 block">Dispatch & Payment:</span>
                            <div className="font-bold text-slate-800 capitalize">Status: {bill.orderStatus.replace('_', ' ')}</div>
                            <div className="text-slate-600">Due Date: {formatDate(bill.dueDate)}</div>
                          </>
                        )}
                        {bill.transportName && <div className="text-slate-600">Transport: {bill.transportName}</div>}
                        {bill.lrNumber && <div className="text-slate-600">LR No: {bill.lrNumber}</div>}
                      </div>
                    )}
                  </div>

                  {/* Line Items Table */}
                  <div className="border border-slate-300 rounded-xs overflow-hidden">
                    <table className="w-full text-left text-[10px] border-collapse">
                      <thead className="bg-slate-100 border-b border-slate-300 font-bold text-slate-800 uppercase">
                        <tr>
                          <th className="p-1.5 border-r border-slate-200 text-center w-6">#</th>
                          <th className="p-1.5 border-r border-slate-200">Item Description</th>
                          <th className="p-1.5 border-r border-slate-200 text-right">Qty</th>
                          <th className="p-1.5 border-r border-slate-200 text-center">Unit</th>
                          <th className="p-1.5 border-r border-slate-200 text-right">Rate</th>
                          <th className="p-1.5 text-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-slate-800">
                        {displayRows.map((item, idx) => {
                          const isBlank = (item as any).isBlank;
                          const sizeText = item.bagSize ? ` Size: ${item.bagSize}"` : '';
                          const micronText = item.micronGauge ? ` (${item.micronGauge})` : '';
                          const rateTypeText = item.sellUnit === 'pcs' ? '/ Pc' : item.sellUnit === 'kg' ? '/ Kg' : `/${item.sellUnit}`;

                          return (
                            <tr key={item.id || idx} className="h-7">
                              <td className="p-1.5 border-r border-slate-200 text-center font-bold">
                                {isBlank ? '\u00A0' : idx + 1}
                              </td>
                              <td className="p-1.5 border-r border-slate-200 font-bold">
                                {isBlank ? '\u00A0' : (
                                  <div>
                                    <span>{item.description}</span>
                                    {(sizeText || micronText || item.materialType) && (
                                      <div className="text-[9px] text-indigo-900 font-bold">
                                        {item.materialType ? `${item.materialType} | ` : ''}
                                        {sizeText}{micronText}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="p-1.5 border-r border-slate-200 text-right font-bold">
                                {isBlank ? '\u00A0' : item.sellQty}
                              </td>
                              <td className="p-1.5 border-r border-slate-200 text-center font-medium">
                                {isBlank ? '\u00A0' : item.sellUnit}
                              </td>
                              <td className="p-1.5 border-r border-slate-200 text-right">
                                {isBlank ? '\u00A0' : `${formatCurrency(item.sellRate)} ${rateTypeText}`}
                              </td>
                              <td className="p-1.5 text-right font-bold">
                                {isBlank ? '\u00A0' : formatCurrency(item.sellAmount)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Sales Totals & Bank Details Summary */}
                  <div className="flex justify-between items-start text-[10px] pt-1 gap-3">
                    <div className="w-1/2 space-y-1.5">
                      <div className="font-bold text-slate-800 underline">Terms & Conditions:</div>
                      <ol className="list-decimal list-inside text-[8.5px] text-slate-600 space-y-0.5">
                        <li>Goods once sold will not be taken back.</li>
                        <li>Interest @18% p.a. charged on overdue payments.</li>
                        <li>Subject to Valsad Jurisdiction only.</li>
                      </ol>

                      {/* Bank Details Box — hidden when bank fields are empty or on ESTIMATE copies */}
                      {includeBankDetails && effectiveGst.gstEnabled && hasBankInfo && (
                        <div className="border border-slate-300 bg-slate-50 p-2 rounded-xs text-[8.5px] space-y-0.5 text-slate-800 mt-1">
                          <div className="font-extrabold text-slate-900 flex items-center gap-1 border-b border-slate-200 pb-0.5 uppercase">
                            <Landmark className="w-2.5 h-2.5 text-indigo-700" />
                            <span>Bank Account Details</span>
                          </div>
                          <div className="grid grid-cols-2 gap-x-2 pt-0.5">
                            {bankDetails.bankName?.trim() && (
                              <div>
                                <span className="text-slate-500 font-bold">Bank: </span>
                                <span className="font-semibold">{bankDetails.bankName}</span>
                              </div>
                            )}
                            {bankDetails.ifscCode?.trim() && (
                              <div>
                                <span className="text-slate-500 font-bold">IFSC: </span>
                                <span className="font-semibold">{bankDetails.ifscCode}</span>
                              </div>
                            )}
                            {bankDetails.accountNumber?.trim() && (
                              <div className="col-span-2">
                                <span className="text-slate-500 font-bold">A/C No: </span>
                                <span className="font-bold text-slate-950 font-mono">{bankDetails.accountNumber}</span>
                              </div>
                            )}
                            {bankDetails.branchName?.trim() && (
                              <div className="col-span-2">
                                <span className="text-slate-500 font-bold">Branch: </span>
                                <span>{bankDetails.branchName}</span>
                              </div>
                            )}
                            {bankDetails.upiId?.trim() && (
                              <div className="col-span-2">
                                <span className="text-slate-500 font-bold">UPI ID: </span>
                                <span className="font-semibold text-emerald-800">{bankDetails.upiId}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="w-5/12 border border-slate-300 p-2 rounded-xs space-y-1 bg-slate-50 tabular-nums">
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span className="font-bold">{formatCurrency(effectiveGst.subtotalSale)}</span>
                      </div>
                      {effectiveGst.gstEnabled && effectiveGst.gstAmountSale > 0 && (
                        effectiveGst.taxSupplyType === 'inter_state' ? (
                          <div className="flex justify-between text-slate-700 text-[9px]">
                            <span>IGST ({effectiveGst.gstRate.toFixed(1)}%):</span>
                            <span className="font-semibold">{formatCurrency(effectiveGst.igstAmount)}</span>
                          </div>
                        ) : (
                          <>
                            <div className="flex justify-between text-slate-700 text-[9px]">
                              <span>CGST ({effectiveGst.halfRate.toFixed(1)}%):</span>
                              <span className="font-semibold">{formatCurrency(effectiveGst.cgstAmount)}</span>
                            </div>
                            <div className="flex justify-between text-slate-700 text-[9px]">
                              <span>SGST ({effectiveGst.halfRate.toFixed(1)}%):</span>
                              <span className="font-semibold">{formatCurrency(effectiveGst.sgstAmount)}</span>
                            </div>
                          </>
                        )
                      )}
                      {effectiveGst.roundOff !== 0 && (
                        <div className="flex justify-between text-slate-700 text-[9px]">
                          <span>Round Off:</span>
                          <span className="font-semibold">
                            {effectiveGst.roundOff > 0 ? '+' : ''}{formatCurrency(effectiveGst.roundOff)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-xs font-black border-t-2 border-slate-900 pt-1 text-slate-900">
                        <span>Grand Total:</span>
                        <span>{formatCurrency(effectiveGst.totalSaleAmount)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Amount Chargeable in Words */}
                  <div className="border border-slate-300 bg-slate-50/90 p-1.5 rounded-xs text-[9px] text-slate-800 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-600">Amount Chargeable (in words): </span>
                      <span className="font-extrabold text-slate-950 uppercase">{amountToWordsIndian(Math.round(bill.totalSaleAmount))}</span>
                    </div>
                    <span className="text-[8px] font-mono text-slate-500 font-bold">E. & O.E.</span>
                  </div>

                  {/* MODE 2: INTERNAL FILE COPY WITH MANUFACTURING COSTING BELOW FOR GST */}
                  {printMode === 'internal' && (
                    <div className="border-2 border-dashed border-purple-800 p-3 rounded-xs bg-purple-50/80 space-y-2 text-xs">
                      <div className="flex justify-between items-center border-b border-purple-300 pb-1">
                        <span className="font-extrabold text-purple-950 uppercase flex items-center gap-1.5 text-xs">
                          <Lock className="w-3.5 h-3.5 text-purple-700" /> FILE COPY — MANUFACTURING COSTING BREAKDOWN
                        </span>
                        <span className="font-extrabold px-2 py-0.5 rounded bg-purple-200 text-purple-950 text-[10px]">
                          Confidential (Internal Only)
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-slate-600 font-bold block">Manufacturer Ledger:</span>
                          <span className="font-black text-slate-900 text-sm">
                            {bill.manufacturerName || 'Self / Direct Manufacturing'} {bill.manufacturerShortName ? `[${bill.manufacturerShortName}]` : ''}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-slate-600 font-bold block">Total Mfg Cost:</span>
                          <span className="font-black text-purple-900 text-sm">{formatCurrency(bill.totalCostAmount || 0)}</span>
                        </div>
                      </div>

                      {/* Line Items Mfg Buy Rates */}
                      <div className="bg-white/80 p-1.5 rounded border border-purple-200 text-[11px] font-semibold space-y-1">
                        <div className="font-bold text-purple-900 border-b border-purple-100 pb-0.5 flex justify-between">
                          <span>Item Buy Rates (Mfg Cost)</span>
                          <span>Buy Qty × Rate = Buy Amount</span>
                        </div>
                        {bill.items.map((item, i) => (
                          <div key={item.id || i} className="flex justify-between text-slate-800">
                            <span className="font-bold">{item.description || `Item #${i + 1}`}:</span>
                            <span>
                              {item.buyQty} {item.buyUnit || 'kg'} @ {formatCurrency(item.buyRate)}/{item.buyUnit || 'kg'} = <strong className="text-purple-900">{formatCurrency(Math.round(item.buyAmount))}</strong>
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-1 pt-1 border-t border-purple-300 text-center font-black text-xs">
                        <div className="bg-indigo-50 p-1 rounded text-indigo-900">Sale: {formatCurrency(bill.totalSaleAmount)}</div>
                        <div className="bg-purple-100 p-1 rounded text-purple-950">Cost: {formatCurrency(bill.totalCostAmount)}</div>
                        <div className="bg-emerald-100 p-1 rounded text-emerald-950">Net Profit: {formatCurrency(bill.netProfit)} ({bill.profitMarginPercent}%)</div>
                      </div>
                    </div>
                  )}

                  {/* Signature Block for GST */}
                  <div className="flex justify-between items-end pt-4 text-[9px] text-slate-600">
                    <div>
                      <div>Customer Signature</div>
                      <div className="h-6"></div>
                      <div className="border-t border-slate-400 w-24 text-center text-[8px]">Received Goods</div>
                    </div>

                    <div className="text-right">
                      <div className="font-bold text-slate-800">For {headerTitle}</div>
                      <div className="h-6"></div>
                      <div className="border-t border-slate-400 w-32 text-center text-[8px] font-bold">Authorized Signatory</div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>

        {/* Sticky Footer Status Bar */}
        <div className="sticky bottom-0 z-20 bg-[#FAF7F2] text-stone-800 px-6 py-3 border-t border-[#DFD8CC] flex items-center justify-between shadow-lg shrink-0 no-print">
          <div className="text-xs text-stone-500 font-medium hidden sm:flex items-center gap-3 min-w-0">
            <span className="font-mono font-bold text-stone-800 whitespace-nowrap tabular-nums">
              #{bill.billNumber}
            </span>
            <span>•</span>
            <span className="whitespace-nowrap">Press <kbd className="px-1.5 py-0.5 bg-[#F5F2EB] border border-[#DFD8CC] rounded text-[11px] font-mono text-stone-700">Esc</kbd> to exit preview</span>
            <span>•</span>
            <span className="whitespace-nowrap">Press <kbd className="px-1.5 py-0.5 bg-[#F5F2EB] border border-[#DFD8CC] rounded text-[11px] font-mono text-stone-700">Ctrl + P</kbd> to trigger browser print</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold rounded-xl transition-colors cursor-pointer border border-[#DFD8CC] flex items-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span>Close (Esc)</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-6 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-2 active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>Print {paperSize} {isLandscape ? 'Landscape' : 'Portrait'} Now</span>
            </button>
          </div>
        </div>

        {/* Global Print Settings Modal */}
        <AnimatePresence>
          {isPrintSettingsModalOpen && (
            <PrintSettingsModal
              isOpen={isPrintSettingsModalOpen}
              onClose={() => setIsPrintSettingsModalOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Email Invoice PDF Modal */}
        <AnimatePresence>
          {isEmailModalOpen && (
            <EmailInvoiceModal
              isOpen={isEmailModalOpen}
              onClose={() => setIsEmailModalOpen(false)}
              bill={bill}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};

// Re-export aliases for backward compatibility and dedicated overlay naming
export const PrintPreviewOverlay = PrintPreviewModal;
export const A5PrintInvoiceModal = PrintPreviewModal;
export type PrintPreviewOverlayProps = PrintPreviewModalProps;
