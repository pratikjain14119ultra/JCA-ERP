import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { usePrintSettings, PaperSize } from '../hooks/usePrintSettings';
import { notifyInvoicePrint } from './ChangesSavedToast';
import {
  Printer,
  X,
  FileText,
  Copy,
  Landmark,
  Building2,
  CheckCircle2,
  Sliders,
  Sparkles,
  Layers,
} from 'lucide-react';

interface SingleBatchPrintModalProps {
  isOpen: boolean;
  selectedBillIds: string[];
  bills: Bill[];
  onClose: () => void;
  onRecordPrint?: (count: number) => void;
}

export const SingleBatchPrintModal: React.FC<SingleBatchPrintModalProps> = ({
  isOpen,
  selectedBillIds,
  bills,
  onClose,
  onRecordPrint,
}) => {
  const {
    paperSize: globalPaperSize,
    printCompanyLogo,
    includeBankDetails,
    bankDetails,
    printTemplate,
    setPrintTemplate,
  } = usePrintSettings();

  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [paperOrientation, setPaperOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [copyStamp, setCopyStamp] = useState<'none' | 'original' | 'duplicate' | 'triplicate'>('none');
  const [includeTerms, setIncludeTerms] = useState<boolean>(true);

  useEffect(() => {
    if (isOpen) {
      setPaperSize(globalPaperSize || 'A4');
    }
  }, [isOpen, globalPaperSize]);

  if (!isOpen || selectedBillIds.length === 0) return null;

  const selectedBills = bills.filter((b) => selectedBillIds.includes(b.id));
  const totalAmount = selectedBills.reduce((acc, b) => acc + (b.totalSaleAmount || 0), 0);
  const totalBalanceDue = selectedBills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

  const companyLogo = typeof window !== 'undefined' ? localStorage.getItem('jainam_company_logo') : null;
  const headerTitle = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP';
  const headerSubtitle = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_subtitle') || 'Jainam Corp & Allied Services (JCA Services)') : 'Jainam Corp & Allied Services (JCA Services)';
  const headerAddress = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_address') || '') : '';

  const handlePrintBatch = () => {
    // Inject dynamic print stylesheet
    const existingStyle = document.getElementById('dynamic-batch-print-styles');
    if (existingStyle) {
      existingStyle.remove();
    }

    const style = document.createElement('style');
    style.id = 'dynamic-batch-print-styles';
    style.innerHTML = `
      @media print {
        @page {
          size: ${paperSize.toLowerCase()} ${paperOrientation};
          margin: 6mm 8mm;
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
        .batch-print-container {
          display: block !important;
          width: 100% !important;
          background: white !important;
        }
        .batch-invoice-sheet {
          box-shadow: none !important;
          border: 1px solid #cbd5e1 !important;
          margin: 0 auto !important;
          padding: 12px 16px !important;
          width: 100% !important;
          max-width: none !important;
          page-break-after: always !important;
          break-after: page !important;
        }
        .batch-invoice-sheet:last-child {
          page-break-after: auto !important;
          break-after: auto !important;
        }
      }
    `;
    document.head.appendChild(style);

    window.print();
    onRecordPrint?.(selectedBills.length);
    notifyInvoicePrint(
      `${selectedBills.length} Invoices`,
      `Batch print executed (${paperSize} ${paperOrientation} • ${selectedBills.length} documents)`
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[120] flex flex-col bg-slate-950/85 backdrop-blur-md overflow-hidden"
    >
      {/* Top Header Bar */}
      <div className="bg-slate-900 border-b border-indigo-500/30 text-white p-3.5 px-5 flex flex-wrap items-center justify-between gap-3 shadow-xl shrink-0 z-20">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-sky-600 rounded-xl text-white shadow-md">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-black text-sm sm:text-base text-white tracking-tight">
                Single Batch Print Document Generator
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-500 text-slate-950 shadow-xs">
                {selectedBills.length} Invoices Selected
              </span>
              <span className="text-xs font-bold text-slate-300">
                Total Value: <strong className="text-emerald-400 font-extrabold">{formatCurrency(totalAmount)}</strong>
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Generates a single continuous multi-page print document with automatic page breaks between each bill.
            </p>
          </div>
        </div>

        {/* Quick Toolbar Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Paper Size */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1 text-xs">
            <span className="text-[11px] font-bold text-slate-400 px-1.5">Size:</span>
            {(['A4', 'A5'] as PaperSize[]).map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setPaperSize(size)}
                className={`px-2.5 py-1 rounded-lg font-black transition-all cursor-pointer ${
                  paperSize === size
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                {size}
              </button>
            ))}
          </div>

          {/* Orientation */}
          <div className="flex items-center gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1 text-xs">
            {(['portrait', 'landscape'] as const).map((orient) => (
              <button
                key={orient}
                type="button"
                onClick={() => setPaperOrientation(orient)}
                className={`px-2 py-1 rounded-lg font-bold capitalize transition-all cursor-pointer ${
                  paperOrientation === orient
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                {orient}
              </button>
            ))}
          </div>

          {/* Copy Stamp */}
          <select
            value={copyStamp}
            onChange={(e) => setCopyStamp(e.target.value as any)}
            className="text-xs font-bold bg-slate-800 text-slate-200 border border-slate-700 rounded-xl px-2.5 py-1.5 outline-none cursor-pointer hover:bg-slate-700"
            title="Stamp watermark"
          >
            <option value="none">No Watermark</option>
            <option value="original">ORIGINAL FOR RECIPIENT</option>
            <option value="duplicate">DUPLICATE FOR TRANSPORTER</option>
            <option value="triplicate">TRIPLICATE FOR SUPPLIER</option>
          </select>

          {/* Main Print Button */}
          <button
            type="button"
            onClick={handlePrintBatch}
            className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-slate-950 font-black text-xs rounded-xl shadow-lg hover:shadow-emerald-500/20 active:scale-95 transition-all flex items-center gap-2 cursor-pointer border border-emerald-300/40"
          >
            <Printer className="w-4 h-4 text-slate-950" />
            <span>Print Batch ({selectedBills.length} Invoices)</span>
          </button>

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            title="Close batch print preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Scrollable Preview Area */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-950 flex flex-col items-center gap-8 batch-print-container">
        {selectedBills.map((bill, index) => {
          const isGst = bill.customerTaxType === 'gst';
          return (
            <div
              key={bill.id}
              className={`bg-white text-slate-900 rounded-xl shadow-2xl p-6 sm:p-8 border border-slate-200 w-full max-w-4xl batch-invoice-sheet relative transition-all ${
                paperOrientation === 'landscape' ? 'max-w-5xl' : 'max-w-4xl'
              }`}
            >
              {/* Batch Sequence Page Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 mb-4 no-print text-xs text-slate-500">
                <span className="font-black text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-100">
                  Invoice {index + 1} of {selectedBills.length}
                </span>
                <span className="font-bold text-slate-600">
                  Ref: {bill.masterRefNo || bill.billNumber} • Buyer: {bill.customerName}
                </span>
              </div>

              {/* Watermark Copy Stamp if active */}
              {copyStamp !== 'none' && (
                <div className="absolute top-4 right-4 z-0 text-[10px] font-black uppercase text-indigo-900 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                  {copyStamp === 'original'
                    ? 'Original For Recipient'
                    : copyStamp === 'duplicate'
                    ? 'Duplicate For Transporter'
                    : 'Triplicate For Supplier'}
                </div>
              )}

              {/* Company Header */}
              <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-3 mb-3">
                <div className="flex items-center gap-3">
                  {printCompanyLogo && companyLogo ? (
                    <img
                      src={companyLogo}
                      alt="Company Logo"
                      className="w-12 h-12 object-contain rounded-lg border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="p-2 bg-[#243333] text-[#C87D4B] border border-[#C87D4B]/40 rounded-xl font-black text-base shrink-0">
                      JE
                    </div>
                  )}
                  <div>
                    <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight uppercase">
                      {headerTitle}
                    </h1>
                    {headerSubtitle && <p className="text-[11px] font-bold text-slate-600">{headerSubtitle}</p>}
                    {headerAddress && <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{headerAddress}</p>}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="px-2.5 py-0.5 bg-slate-900 text-white font-black text-[11px] uppercase tracking-wider rounded">
                    {isGst ? 'TAX INVOICE' : 'SUPPLY BILL'}
                  </span>
                  <div className="text-sm font-black text-slate-900 mt-1">
                    #{bill.billNumber}
                  </div>
                  <div className="text-[11px] font-bold text-slate-600">
                    Date: {formatDate(bill.date)}
                  </div>
                  {bill.dueDate && (
                    <div className="text-[10px] font-semibold text-rose-700">
                      Due: {formatDate(bill.dueDate)}
                    </div>
                  )}
                </div>
              </div>

              {/* Buyer & Transport Info Grid */}
              <div className="grid grid-cols-2 gap-4 text-xs mb-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 block mb-0.5">
                    Billed To (Customer):
                  </span>
                  <div className="font-black text-slate-900 text-sm">{bill.customerName}</div>
                  {bill.customerAddress && <div className="text-slate-600 text-[11px]">{bill.customerAddress}</div>}
                  {bill.customerCity && <div className="text-slate-600 text-[11px]">City: {bill.customerCity}</div>}
                  {bill.customerGstin && (
                    <div className="font-mono text-[11px] font-bold text-indigo-900 mt-0.5">
                      GSTIN: {bill.customerGstin}
                    </div>
                  )}
                </div>

                <div className="text-right sm:text-left">
                  <span className="text-[10px] font-extrabold uppercase text-slate-500 block mb-0.5">
                    Dispatch & Transport:
                  </span>
                  <div className="font-bold text-slate-800 text-xs">
                    Transport: {bill.transportName || 'Direct Delivery / Local'}
                  </div>
                  {bill.lrNumber && (
                    <div className="text-slate-600 text-[11px]">LR / Bilty No: {bill.lrNumber}</div>
                  )}
                  {bill.paymentMode && (
                    <div className="text-slate-600 text-[11px] capitalize">Mode: {bill.paymentMode}</div>
                  )}
                  {bill.masterRefNo && (
                    <div className="text-slate-600 text-[11px]">Order Ref: {bill.masterRefNo}</div>
                  )}
                </div>
              </div>

              {/* Items Table */}
              <div className="overflow-x-auto mb-3">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white font-black text-[11px]">
                      <th className="py-2 px-2.5 w-8 text-center">#</th>
                      <th className="py-2 px-2.5">Item Description</th>
                      <th className="py-2 px-2.5">Size / Gauge</th>
                      <th className="py-2 px-2.5 text-right">Quantity</th>
                      <th className="py-2 px-2.5 text-right">Rate</th>
                      <th className="py-2 px-2.5 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 border-b border-slate-200">
                    {bill.items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-2 px-2.5 text-center text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-2.5 font-bold text-slate-900">{item.description}</td>
                        <td className="py-2 px-2.5 text-slate-600">
                          {item.bagSize || 'Standard'} {item.micronGauge ? `• ${item.micronGauge}G` : ''}
                        </td>
                        <td className="py-2 px-2.5 text-right font-semibold text-slate-800">
                          {item.sellQty} {item.sellUnit}
                        </td>
                        <td className="py-2 px-2.5 text-right text-slate-700">
                          {formatCurrency(item.sellRate)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-bold text-slate-900">
                          {formatCurrency(item.sellQty * item.sellRate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals & Bank Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs mb-3">
                <div>
                  {includeBankDetails && (bankDetails.bankName || bankDetails.accountNumber || bankDetails.ifscCode || bankDetails.upiId) && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-[11px]">
                      <div className="font-extrabold text-slate-800 flex items-center gap-1 mb-1">
                        <Landmark className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Bank Remittance Details</span>
                      </div>
                      {bankDetails.bankName && <div className="text-slate-600 font-semibold">Bank: {bankDetails.bankName}</div>}
                      {bankDetails.accountNumber && <div className="text-slate-600 font-mono font-bold">A/C: {bankDetails.accountNumber}</div>}
                      {bankDetails.ifscCode && <div className="text-slate-600 font-mono font-bold">IFSC: {bankDetails.ifscCode}</div>}
                      {bankDetails.upiId && <div className="text-slate-600 font-mono text-[10px]">UPI: {bankDetails.upiId}</div>}
                    </div>
                  )}
                </div>

                <div className="space-y-1 text-right text-xs">
                  <div className="flex justify-between py-0.5 text-slate-600">
                    <span>Taxable Subtotal:</span>
                    <span className="font-semibold text-slate-800">{formatCurrency(bill.totalSaleAmount * (isGst ? 0.8475 : 1))}</span>
                  </div>
                  {isGst && (
                    <div className="flex justify-between py-0.5 text-slate-600">
                      <span>GST (18% Output):</span>
                      <span className="font-semibold text-slate-800">{formatCurrency(bill.totalSaleAmount * 0.1525)}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-1 text-sm font-black border-t-2 border-slate-900 text-slate-900 pt-1">
                    <span>Grand Total:</span>
                    <span className="text-base text-indigo-950">{formatCurrency(bill.totalSaleAmount)}</span>
                  </div>
                  <div className="flex justify-between py-0.5 text-[11px] font-bold text-slate-600">
                    <span>Paid Received:</span>
                    <span className="text-emerald-700">{formatCurrency(bill.customerPaidAmount || 0)}</span>
                  </div>
                  <div className="flex justify-between py-0.5 text-[11px] font-black text-rose-700">
                    <span>Balance Due:</span>
                    <span>{formatCurrency(bill.customerBalanceDue || 0)}</span>
                  </div>
                </div>
              </div>

              {/* Signatory & Footer */}
              <div className="flex items-end justify-between pt-4 border-t border-slate-200 text-[10px] text-slate-500">
                <div>
                  <p className="font-semibold">Terms & Conditions:</p>
                  <p>1. Goods once sold will not be taken back.</p>
                  <p>2. Subject to local jurisdiction only.</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-800">For {headerTitle}</p>
                  <div className="h-10"></div>
                  <p className="border-t border-slate-400 pt-1 font-semibold text-slate-700">
                    Authorized Signatory
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
};
