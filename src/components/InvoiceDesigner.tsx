import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Printer,
  Sliders,
  FileText,
  Check,
  RotateCcw,
  Sparkles,
  Layers,
  Palette,
  Eye,
  Download,
  Landmark,
  ShieldCheck,
  Building2,
  Phone,
  Mail,
  MapPin,
  QrCode,
  CheckCircle2,
  Copy,
  ChevronDown,
  Layout,
  Maximize2,
  ZoomIn,
  ZoomOut,
  X,
  CreditCard,
  ExternalLink,
  HelpCircle,
  Share2,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';

interface InvoiceDesignerProps {
  bills: Bill[];
  parties: Party[];
  onSelectBill?: (bill: Bill) => void;
}

export interface InvoiceDesignConfig {
  paperSize: 'A4' | 'A5';
  orientation: 'portrait' | 'landscape';
  themeColor: 'slate' | 'indigo' | 'emerald' | 'amber' | 'blue';
  headerLayout: 'centered' | 'split';
  companyName: string;
  companySubtitle: string;
  companyAddress: string;
  companyPhone: string;
  companyEmail: string;
  companyGstin: string;
  showLogo: boolean;
  showBankDetails: boolean;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branchName: string;
  upiId: string;
  showUpiQr: boolean;
  qrAmountMode: 'balance_due' | 'total_amount';
  showPackagingSpecs: boolean;
  showHsnCode: boolean;
  showDyeCode: boolean;
  showMicronGauge: boolean;
  showBagDimensions: boolean;
  showTaxBreakup: boolean;
  showCustomerSignature: boolean;
  showAuthorizedSignature: boolean;
  watermarkStamp: 'none' | 'original' | 'duplicate' | 'triplicate';
  termsAndConditions: string;
  invoiceTitle: string;
}

const DEFAULT_CONFIG: InvoiceDesignConfig = {
  paperSize: 'A4',
  orientation: 'portrait',
  themeColor: 'indigo',
  headerLayout: 'split',
  companyName: 'JAINAM ERP',
  companySubtitle: 'Industrial Flexible Packaging, Pouches & Material Supplies',
  companyAddress: '',
  companyPhone: '',
  companyEmail: '',
  companyGstin: '',
  showLogo: true,
  showBankDetails: true,
  bankName: '',
  accountNumber: '',
  ifscCode: '',
  branchName: '',
  upiId: '',
  showUpiQr: true,
  qrAmountMode: 'balance_due',
  showPackagingSpecs: true,
  showHsnCode: true,
  showDyeCode: true,
  showMicronGauge: true,
  showBagDimensions: true,
  showTaxBreakup: true,
  showCustomerSignature: true,
  showAuthorizedSignature: true,
  watermarkStamp: 'none',
  termsAndConditions: '1. Goods once sold will not be taken back.\n2. Interest @ 18% p.a. will be charged for delayed payment beyond due date.\n3. Subject to Jamnagar Jurisdiction only.',
  invoiceTitle: 'TAX INVOICE',
};

export const InvoiceDesigner: React.FC<InvoiceDesignerProps> = ({ bills, parties, onSelectBill }) => {
  // Load initial config and restore user's last used print format from localStorage
  const [config, setConfig] = useState<InvoiceDesignConfig>(() => {
    let base = DEFAULT_CONFIG;
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('jainam_invoice_designer_config');
        if (saved) {
          base = { ...DEFAULT_CONFIG, ...JSON.parse(saved) };
        }
        // Check explicitly remembered last format
        const lastFormat = localStorage.getItem('jainam_last_print_format');
        if (lastFormat === 'A4-portrait' || lastFormat === 'A4') {
          base.paperSize = 'A4';
          base.orientation = 'portrait';
        } else if (lastFormat === 'A5-landscape' || lastFormat === 'A5') {
          base.paperSize = 'A5';
          base.orientation = 'landscape';
        } else if (lastFormat === 'A4-landscape') {
          base.paperSize = 'A4';
          base.orientation = 'landscape';
        } else if (lastFormat === 'A5-portrait') {
          base.paperSize = 'A5';
          base.orientation = 'portrait';
        }
      } catch (e) {
        console.error('Failed to load invoice designer config from localStorage', e);
      }
    }
    return base;
  });

  const [selectedBillId, setSelectedBillId] = useState<string>(() => {
    return bills.length > 0 ? bills[0].id : '';
  });

  const [activeTab, setActiveTab] = useState<'layout' | 'header' | 'columns' | 'bank' | 'terms'>('layout');
  const [isSavedNotice, setIsSavedNotice] = useState(false);
  const [isPreviewOverlayOpen, setIsPreviewOverlayOpen] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [copiedUpi, setCopiedUpi] = useState(false);

  // Selected bill or mock fallback
  const currentBill = bills.find((b) => b.id === selectedBillId) || bills[0] || {
    id: 'demo-bill-1',
    billNumber: 'INV-2026-0042',
    date: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
    customerName: 'Shree Ram Polyfab Pvt Ltd',
    customerCity: 'Ahmedabad, Gujarat',
    customerGstin: '24AAECS8271P1ZT',
    customerTaxType: 'gst',
    items: [
      {
        id: '1',
        description: 'LDPE Milky White Printed Shopping Bags (Side Gusseted)',
        bagSize: '16x24x300',
        micronGauge: '75 Micron (300G)',
        materialType: 'LDPE Milky',
        dyeCode: 'DYE-JP-08',
        buyUnit: 'kg',
        sellUnit: 'kg',
        buyQty: 500,
        sellQty: 500,
        conversionFactor: 1,
        sellRate: 185,
        sellAmount: 92500,
        buyRate: 155,
        buyAmount: 77500,
      },
      {
        id: '2',
        description: 'HDPE D-Cut Handle Carry Bags (Anmol Brand Print)',
        bagSize: '12x18',
        micronGauge: '50 Micron (200G)',
        materialType: 'HDPE Virgin',
        dyeCode: 'DYE-JP-12',
        buyUnit: 'pcs',
        sellUnit: 'pcs',
        buyQty: 10000,
        sellQty: 10000,
        conversionFactor: 1,
        sellRate: 2.85,
        sellAmount: 28500,
        buyRate: 2.2,
        buyAmount: 22000,
      },
    ],
    subtotalSale: 121000,
    gstAmountSale: 21780,
    totalSaleAmount: 142780,
    subtotalCost: 99500,
    gstAmountCost: 17910,
    totalCostAmount: 117410,
    netProfit: 25370,
    profitMarginPercent: 18,
    customerPaidAmount: 50000,
    customerBalanceDue: 92780,
    customerPaymentStatus: 'partially_paid',
    transportName: 'Shreeji Goods Transport (LR: SG-88912)',
  };

  // Synchronize orientation when toggling format and remember in localStorage
  const handleSelectFormat = (paperSize: 'A4' | 'A5', orientation: 'portrait' | 'landscape') => {
    const updated = { ...config, paperSize, orientation };
    setConfig(updated);
    try {
      localStorage.setItem('jainam_last_print_format', `${paperSize}-${orientation}`);
      localStorage.setItem('jainam_invoice_designer_config', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveConfig = () => {
    try {
      localStorage.setItem('jainam_invoice_designer_config', JSON.stringify(config));
      localStorage.setItem('jainam_last_print_format', `${config.paperSize}-${config.orientation}`);
      setIsSavedNotice(true);
      setTimeout(() => setIsSavedNotice(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_CONFIG);
    try {
      localStorage.setItem('jainam_invoice_designer_config', JSON.stringify(DEFAULT_CONFIG));
      localStorage.setItem('jainam_last_print_format', 'A4-portrait');
      setIsSavedNotice(true);
      setTimeout(() => setIsSavedNotice(false), 2500);
    } catch (e) {
      console.error(e);
    }
  };

  // Trigger print with dynamic @page injection
  const handlePrint = (customFormat?: { size: 'A4' | 'A5'; orient: 'portrait' | 'landscape' }) => {
    const size = customFormat?.size || config.paperSize;
    const orient = customFormat?.orient || config.orientation;

    try {
      localStorage.setItem('jainam_last_print_format', `${size}-${orient}`);
    } catch (e) {
      console.error(e);
    }

    // Dynamic @page rule injection
    let styleEl = document.getElementById('dynamic-invoice-print-style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'dynamic-invoice-print-style';
      document.head.appendChild(styleEl);
    }
    styleEl.innerHTML = `@media print { @page { size: ${size} ${orient}; margin: ${size === 'A5' ? '5mm' : '8mm'}; } }`;

    document.body.classList.remove(
      'print-a4-portrait',
      'print-a5-landscape',
      'print-a4-landscape',
      'print-a5-portrait'
    );
    document.body.classList.add(`print-${size.toLowerCase()}-${orient.toLowerCase()}`);

    window.print();
  };

  // Color mappings
  const themeColors = {
    indigo: {
      primary: 'bg-indigo-700',
      text: 'text-indigo-800',
      border: 'border-indigo-700',
      lightBg: 'bg-indigo-50',
      badge: 'bg-indigo-100 text-indigo-800',
    },
    slate: {
      primary: 'bg-slate-800',
      text: 'text-slate-800',
      border: 'border-slate-800',
      lightBg: 'bg-slate-100',
      badge: 'bg-slate-200 text-slate-800',
    },
    emerald: {
      primary: 'bg-emerald-700',
      text: 'text-emerald-800',
      border: 'border-emerald-700',
      lightBg: 'bg-emerald-50',
      badge: 'bg-emerald-100 text-emerald-800',
    },
    amber: {
      primary: 'bg-amber-700',
      text: 'text-amber-800',
      border: 'border-amber-700',
      lightBg: 'bg-amber-50',
      badge: 'bg-amber-100 text-amber-800',
    },
    blue: {
      primary: 'bg-blue-700',
      text: 'text-blue-800',
      border: 'border-blue-700',
      lightBg: 'bg-blue-50',
      badge: 'bg-blue-100 text-blue-800',
    },
  };

  const activeTheme = themeColors[config.themeColor] || themeColors.indigo;

  // Dynamic Pay Now amount calculation
  const payNowAmount =
    config.qrAmountMode === 'balance_due'
      ? Number(currentBill.customerBalanceDue) > 0
        ? Number(currentBill.customerBalanceDue)
        : Number(currentBill.totalSaleAmount)
      : Number(currentBill.totalSaleAmount);

  const dynamicUpiUrl = `upi://pay?pa=${config.upiId}&pn=${encodeURIComponent(
    config.companyName
  )}&am=${payNowAmount.toFixed(2)}&cu=INR&tn=Invoice-${encodeURIComponent(currentBill.billNumber)}`;

  const handleCopyUpiLink = () => {
    navigator.clipboard.writeText(dynamicUpiUrl);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  const isA5Landscape = config.paperSize === 'A5' && config.orientation === 'landscape';
  const isA4Portrait = config.paperSize === 'A4' && config.orientation === 'portrait';

  // Shared Printable Sheet Component
  const renderInvoiceSheet = (isOverlay = false) => {
    const isA5 = config.paperSize === 'A5';
    const isLandscape = config.orientation === 'landscape';

    return (
      <div
        className={`bg-white text-slate-900 shadow-2xl border border-slate-300 transition-all printable-area relative overflow-hidden ${
          isOverlay
            ? 'mx-auto'
            : 'w-full'
        } ${
          isA5 && isLandscape
            ? 'print-page-a5-landscape max-w-[820px] min-h-[500px] p-4 sm:p-6 text-[11px]'
            : isA5 && !isLandscape
            ? 'print-page-a5-portrait max-w-[560px] min-h-[720px] p-4 sm:p-6 text-[11px]'
            : !isA5 && isLandscape
            ? 'print-page-a4-landscape max-w-[1020px] min-h-[680px] p-6 sm:p-8 text-xs'
            : 'print-page-a4-portrait max-w-[800px] min-h-[850px] p-6 sm:p-8 text-xs'
        }`}
        style={
          isOverlay
            ? {
                transform: `scale(${previewZoom})`,
                transformOrigin: 'top center',
              }
            : {}
        }
      >
        {/* Copy Stamp Watermark if selected */}
        {config.watermarkStamp !== 'none' && (
          <div className="absolute top-4 right-4 pointer-events-none z-10 select-none">
            <span className="px-3 py-1 text-[10px] font-black uppercase tracking-widest border-2 border-slate-400/80 text-slate-500 rounded bg-white/90">
              {config.watermarkStamp === 'original'
                ? 'ORIGINAL FOR RECIPIENT'
                : config.watermarkStamp === 'duplicate'
                ? 'DUPLICATE FOR TRANSPORTER'
                : 'TRIPLICATE FOR SUPPLIER'}
            </span>
          </div>
        )}

        {/* Header Section */}
        <div
          className={`border-b-2 ${activeTheme.border} ${
            isA5 && isLandscape ? 'pb-2.5 mb-2.5' : 'pb-4 mb-4'
          } ${
            config.headerLayout === 'centered'
              ? 'text-center'
              : 'flex flex-col sm:flex-row sm:items-start justify-between gap-3'
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              <h1
                className={`font-black tracking-tight ${
                  isA5 && isLandscape ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                } ${activeTheme.text}`}
              >
                {config.companyName}
              </h1>
              <span className="text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                GST Registered
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-bold text-slate-600 mt-0.5">
              {config.companySubtitle}
            </p>
            <p className="text-[9px] sm:text-[10px] text-slate-500 max-w-lg mt-0.5 leading-tight">
              {config.companyAddress}
            </p>
            <div className="flex items-center gap-3 text-[9px] sm:text-[10px] text-slate-600 font-medium mt-1 flex-wrap">
              <span>
                <strong>Phone:</strong> {config.companyPhone}
              </span>
              <span>
                <strong>Email:</strong> {config.companyEmail}
              </span>
              <span>
                <strong>GSTIN:</strong> <span className="font-mono font-bold">{config.companyGstin}</span>
              </span>
            </div>
          </div>

          <div
            className={`${
              config.headerLayout === 'centered' ? 'mt-2' : 'text-left sm:text-right shrink-0'
            }`}
          >
            <div
              className={`inline-block px-3 py-0.5 rounded font-black text-[11px] sm:text-xs uppercase tracking-wider text-white ${activeTheme.primary}`}
            >
              {config.invoiceTitle}
            </div>
            <div className="mt-1.5 text-[10px] sm:text-[11px] font-mono text-slate-700 space-y-0.5">
              <div>
                <strong>Invoice #:</strong> <span className="font-bold">{currentBill.billNumber}</span>
              </div>
              <div>
                <strong>Date:</strong> {formatDate(currentBill.date)}
              </div>
              <div>
                <strong>Due Date:</strong> {formatDate(currentBill.dueDate)}
              </div>
            </div>
          </div>
        </div>

        {/* Bill To & Dispatch Details */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-slate-200 ${
            isA5 && isLandscape ? 'pb-2.5 mb-2.5' : 'pb-4 mb-4'
          }`}
        >
          <div className="bg-slate-50/90 p-2.5 rounded-xl border border-slate-200">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-0.5">
              Billed To (Buyer)
            </span>
            <div className="font-black text-slate-900 text-xs sm:text-sm">
              {currentBill.customerName}
            </div>
            <div className="text-slate-600 text-[10px] mt-0.5">{currentBill.customerCity}</div>
            <div className="text-slate-700 text-[10px] font-mono mt-0.5">
              <strong>GSTIN:</strong> {currentBill.customerGstin || '24AAECS8271P1ZT'}
            </div>
          </div>

          <div className="bg-slate-50/90 p-2.5 rounded-xl border border-slate-200 text-[10px]">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block mb-0.5">
              Transport & Dispatch
            </span>
            <div className="font-bold text-slate-800">
              {currentBill.transportName || 'Direct Road Transport (LR: SG-88912)'}
            </div>
            <div className="text-slate-600 mt-0.5">
              <strong>Place of Supply:</strong> Gujarat (24) &nbsp;|&nbsp; <strong>Terms:</strong> 15 Days Net
            </div>
            <div className="text-slate-600">
              <strong>Reverse Charge (RCM):</strong> No &nbsp;|&nbsp; <strong>State Code:</strong> 24
            </div>
          </div>
        </div>

        {/* Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[10px] sm:text-xs">
            <thead>
              <tr
                className={`${activeTheme.lightBg} border-y-2 ${activeTheme.border} text-slate-800 font-extrabold`}
              >
                <th className="py-1.5 px-2 text-center w-7">#</th>
                <th className="py-1.5 px-2">Item Description & Specifications</th>
                {config.showHsnCode && <th className="py-1.5 px-2 text-center">HSN</th>}
                <th className="py-1.5 px-2 text-right">Qty</th>
                <th className="py-1.5 px-2 text-right">Rate</th>
                <th className="py-1.5 px-2 text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {currentBill.items.map((item, idx) => (
                <tr key={item.id || idx} className="hover:bg-slate-50/50">
                  <td className="py-1.5 px-2 text-center font-bold text-slate-500">{idx + 1}</td>
                  <td className="py-1.5 px-2">
                    <div className="font-bold text-slate-900">{item.description}</div>
                    {config.showPackagingSpecs && (
                      <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] text-slate-500 font-mono mt-0.5 flex-wrap">
                        {config.showBagDimensions && item.bagSize && (
                          <span className="bg-slate-100 px-1 py-0.5 rounded border border-slate-200">
                            Size: {item.bagSize}
                          </span>
                        )}
                        {config.showMicronGauge && item.micronGauge && (
                          <span className="bg-slate-100 px-1 py-0.5 rounded border border-slate-200">
                            Gauge: {item.micronGauge}
                          </span>
                        )}
                        {config.showDyeCode && item.dyeCode && (
                          <span className="bg-amber-50 text-amber-800 px-1 py-0.5 rounded border border-amber-200 font-bold">
                            Dye: {item.dyeCode}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  {config.showHsnCode && (
                    <td className="py-1.5 px-2 text-center font-mono text-slate-600">392321</td>
                  )}
                  <td className="py-1.5 px-2 text-right font-mono font-bold text-slate-800">
                    {item.sellQty} {item.sellUnit}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono text-slate-700">
                    ₹{item.sellRate.toFixed(2)}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono font-black text-slate-900">
                    ₹{item.sellAmount.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Calculations & Totals */}
        <div
          className={`border-t-2 border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 ${
            isA5 && isLandscape ? 'mt-2.5 pt-2' : 'mt-4 pt-3'
          }`}
        >
          {/* Bank & Pay Now Dynamic QR on Left */}
          <div>
            {config.showBankDetails && (
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex items-start justify-between gap-2.5">
                <div className="space-y-0.5 text-[9px] sm:text-[10px]">
                  <span className="font-black text-slate-800 uppercase tracking-wider block mb-0.5 flex items-center gap-1">
                    <Landmark className="w-3 h-3 text-indigo-600" />
                    Bank Remittance Details
                  </span>
                  <div>
                    <strong>Bank:</strong> {config.bankName}
                  </div>
                  <div>
                    <strong>A/C No:</strong>{' '}
                    <span className="font-mono font-bold text-slate-900">{config.accountNumber}</span>
                  </div>
                  <div>
                    <strong>IFSC:</strong> <span className="font-mono font-bold">{config.ifscCode}</span>
                  </div>
                  <div>
                    <strong>Branch:</strong> {config.branchName}
                  </div>
                  <div>
                    <strong>UPI ID:</strong>{' '}
                    <span className="font-mono font-bold text-indigo-700">{config.upiId}</span>
                  </div>
                </div>

                {config.showUpiQr && (
                  <div className="text-center shrink-0">
                    <div className="p-1 bg-white border border-slate-300 rounded-lg shadow-2xs">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=85x85&data=${encodeURIComponent(
                          dynamicUpiUrl
                        )}`}
                        alt="Pay Now UPI QR"
                        className={isA5 && isLandscape ? 'w-14 h-14' : 'w-16 h-16'}
                        loading="lazy"
                      />
                    </div>
                    <span className="text-[8px] font-black text-indigo-700 uppercase block mt-0.5">
                      Pay ₹{payNowAmount.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[7px] text-slate-500 font-bold block">
                      {config.qrAmountMode === 'balance_due' ? 'Balance Due' : 'Total Amount'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Totals Summary on Right */}
          <div className="space-y-1 text-[10px] sm:text-xs font-mono">
            <div className="flex justify-between py-0.5 border-b border-slate-200">
              <span className="text-slate-600 font-sans">Taxable Subtotal:</span>
              <span className="font-bold text-slate-900">
                ₹{currentBill.subtotalSale.toLocaleString('en-IN')}
              </span>
            </div>

            {config.showTaxBreakup && (
              <>
                <div className="flex justify-between py-0.5 text-slate-600">
                  <span className="font-sans">CGST (9%):</span>
                  <span>₹{(currentBill.gstAmountSale / 2).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between py-0.5 text-slate-600">
                  <span className="font-sans">SGST (9%):</span>
                  <span>₹{(currentBill.gstAmountSale / 2).toLocaleString('en-IN')}</span>
                </div>
              </>
            )}

            <div
              className={`flex justify-between p-1.5 sm:p-2 rounded-xl text-white font-black text-xs sm:text-sm ${activeTheme.primary}`}
            >
              <span className="font-sans">Grand Total:</span>
              <span>₹{Math.round(currentBill.totalSaleAmount).toLocaleString('en-IN')}</span>
            </div>

            {/* Paid / Outstanding Balance Due Banner */}
            <div className="pt-1 flex items-center justify-between text-[10px] text-slate-600">
              <span>Paid: ₹{(currentBill.customerPaidAmount || 0).toLocaleString('en-IN')}</span>
              <span className="font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                Balance Due: ₹{(currentBill.customerBalanceDue || 0).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* Terms and Signatures */}
        <div
          className={`border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[9px] sm:text-[10px] text-slate-600 ${
            isA5 && isLandscape ? 'mt-2.5 pt-2' : 'mt-5 pt-3'
          }`}
        >
          <div className="sm:col-span-2">
            <span className="font-black text-slate-800 uppercase block mb-0.5">Terms & Conditions:</span>
            <p className="whitespace-pre-line leading-relaxed text-slate-500">
              {config.termsAndConditions}
            </p>
          </div>

          {config.showAuthorizedSignature && (
            <div className="text-center sm:text-right flex flex-col justify-end pt-2">
              <span className="text-slate-500 font-bold block mb-6 sm:mb-8 text-[9px]">
                For {config.companyName}
              </span>
              <div className="border-t border-slate-400 pt-1 font-bold text-slate-800 text-[10px]">
                Authorized Signatory
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Banner & Format Selector Toolbar (no-print) */}
      <div className="bg-[#FAF7F2] text-stone-900 rounded-3xl p-6 shadow-xs border border-[#DFD8CC] flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3.5">
          <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-800 rounded-2xl">
            <Layout className="w-6 h-6 text-amber-700" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-black text-stone-900 tracking-tight">
                Enterprise Invoice Designer & Print Formatter
              </h2>
              <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
                A4 & A5 Print Ready
              </span>
            </div>
            <p className="text-xs text-stone-600 mt-0.5">
              Switch between Portrait (A4) and Landscape (A5) formats, embed balance due Pay Now QR codes, and preview before printing.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Format Quick Selector Switcher */}
          <div className="bg-[#EFECE6] p-1 rounded-2xl border border-[#DFD8CC] flex items-center gap-1 shadow-2xs">
            <button
              type="button"
              onClick={() => handleSelectFormat('A4', 'portrait')}
              className={`px-3 py-1.5 rounded-xl font-black text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                isA4Portrait
                  ? 'bg-stone-800 text-stone-50 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
              }`}
              title="A4 Portrait standard format (210 × 297 mm)"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Portrait (A4)</span>
            </button>

            <button
              type="button"
              onClick={() => handleSelectFormat('A5', 'landscape')}
              className={`px-3 py-1.5 rounded-xl font-black text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                isA5Landscape
                  ? 'bg-stone-800 text-stone-50 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
              }`}
              title="A5 Landscape compact format (210 × 148 mm)"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Landscape (A5)</span>
            </button>
          </div>

          {/* Bill selector dropdown */}
          <select
            value={selectedBillId}
            onChange={(e) => setSelectedBillId(e.target.value)}
            className="bg-white border border-[#DFD8CC] text-stone-900 text-xs font-bold rounded-xl px-3 py-2 cursor-pointer shadow-2xs"
          >
            {bills.map((b) => (
              <option key={b.id} value={b.id}>
                {b.billNumber} - {b.customerName} (₹{Math.round(b.totalSaleAmount).toLocaleString('en-IN')})
              </option>
            ))}
          </select>

          {/* Real-time Print Preview Button */}
          <button
            type="button"
            onClick={() => setIsPreviewOverlayOpen(true)}
            className="px-3.5 py-2 bg-[#EFECE6] hover:bg-[#E5DFD5] text-stone-800 font-bold text-xs rounded-xl border border-[#DFD8CC] transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
            title="Open real-time full-screen print preview"
          >
            <Eye className="w-4 h-4 text-indigo-400" />
            <span>Print Preview</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-2.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all cursor-pointer flex items-center gap-1"
            title="Reset to factory default print settings"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleSaveConfig}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-xs rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-1.5"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{isSavedNotice ? 'Saved!' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => handlePrint()}
            className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            <span>Print ({config.paperSize} {config.orientation === 'portrait' ? 'Port.' : 'Land.'})</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Control Panel (Left) & Live Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Config Panel (no-print) */}
        <div className="lg:col-span-5 space-y-4 no-print">
          {/* Navigation Sub-Tabs */}
          <div className="bg-white p-1.5 rounded-2xl border border-slate-200/80 shadow-2xs flex items-center gap-1 overflow-x-auto text-xs font-bold text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('layout')}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'layout' ? 'bg-indigo-600 text-white shadow-xs' : 'hover:bg-slate-100'
              }`}
            >
              Paper & Mode
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('header')}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'header' ? 'bg-indigo-600 text-white shadow-xs' : 'hover:bg-slate-100'
              }`}
            >
              Header & Brand
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('columns')}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'columns' ? 'bg-indigo-600 text-white shadow-xs' : 'hover:bg-slate-100'
              }`}
            >
              Columns & Specs
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('bank')}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'bank' ? 'bg-indigo-600 text-white shadow-xs' : 'hover:bg-slate-100'
              }`}
            >
              Bank & 'Pay Now' QR
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('terms')}
              className={`px-3 py-1.5 rounded-xl transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'terms' ? 'bg-indigo-600 text-white shadow-xs' : 'hover:bg-slate-100'
              }`}
            >
              Terms & Stamps
            </button>
          </div>

          {/* Config Controls Container */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs text-xs space-y-4 max-h-[75vh] overflow-y-auto">
            {/* TAB 1: Layout & Theme */}
            {activeTab === 'layout' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                    1. Paper Format & Orientation
                  </h3>
                  <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                    Saved in Storage
                  </span>
                </div>

                {/* Primary Presets: Portrait (A4) vs Landscape (A5) */}
                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">
                    Primary Print Preset Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectFormat('A4', 'portrait')}
                      className={`p-3 rounded-xl border text-left font-bold transition-all cursor-pointer flex items-center justify-between ${
                        isA4Portrait
                          ? 'border-indigo-600 bg-indigo-50/90 text-indigo-950 ring-2 ring-indigo-500/30'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-black flex items-center gap-1.5">
                          <span>Portrait (A4)</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                          210 × 297 mm &bull; Full Sheet
                        </div>
                      </div>
                      {isA4Portrait && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectFormat('A5', 'landscape')}
                      className={`p-3 rounded-xl border text-left font-bold transition-all cursor-pointer flex items-center justify-between ${
                        isA5Landscape
                          ? 'border-indigo-600 bg-indigo-50/90 text-indigo-950 ring-2 ring-indigo-500/30'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-black flex items-center gap-1.5">
                          <span>Landscape (A5)</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-normal mt-0.5">
                          210 × 148 mm &bull; Compact Half
                        </div>
                      </div>
                      {isA5Landscape && <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />}
                    </button>
                  </div>
                </div>

                {/* Granular Size & Orientation Controls */}
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                  <div className="text-[11px] font-bold text-slate-700">Custom Paper Dimensions</div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Paper Size</label>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => handleSelectFormat('A4', config.orientation)}
                          className={`py-1.5 rounded-lg border text-center font-bold text-xs cursor-pointer ${
                            config.paperSize === 'A4'
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          A4
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectFormat('A5', config.orientation)}
                          className={`py-1.5 rounded-lg border text-center font-bold text-xs cursor-pointer ${
                            config.paperSize === 'A5'
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          A5
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">Orientation</label>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => handleSelectFormat(config.paperSize, 'portrait')}
                          className={`py-1.5 rounded-lg border text-center font-bold text-xs cursor-pointer ${
                            config.orientation === 'portrait'
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          Portrait
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectFormat(config.paperSize, 'landscape')}
                          className={`py-1.5 rounded-lg border text-center font-bold text-xs cursor-pointer ${
                            config.orientation === 'landscape'
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-700'
                          }`}
                        >
                          Landscape
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1.5">Theme Accent Color</label>
                  <div className="grid grid-cols-5 gap-2">
                    {[
                      { id: 'indigo', label: 'Indigo', bg: 'bg-indigo-700' },
                      { id: 'slate', label: 'Slate', bg: 'bg-slate-800' },
                      { id: 'emerald', label: 'Emerald', bg: 'bg-emerald-700' },
                      { id: 'amber', label: 'Amber', bg: 'bg-amber-700' },
                      { id: 'blue', label: 'Blue', bg: 'bg-blue-700' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setConfig({ ...config, themeColor: c.id as any })}
                        className={`p-2 rounded-xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          config.themeColor === c.id
                            ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/30'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full ${c.bg}`} />
                        <span className="text-[10px] font-bold text-slate-700">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Invoice Document Title</label>
                  <input
                    type="text"
                    value={config.invoiceTitle}
                    onChange={(e) => setConfig({ ...config, invoiceTitle: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                    placeholder="TAX INVOICE / BILL OF SUPPLY"
                  />
                </div>
              </div>
            )}

            {/* TAB 2: Header & Brand */}
            {activeTab === 'header' && (
              <div className="space-y-3">
                <h3 className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-indigo-600" />
                  2. Company Branding & Header
                </h3>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Company Name</label>
                  <input
                    type="text"
                    value={config.companyName}
                    onChange={(e) => setConfig({ ...config, companyName: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-black text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tagline / Subtitle</label>
                  <input
                    type="text"
                    value={config.companySubtitle}
                    onChange={(e) => setConfig({ ...config, companySubtitle: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Factory / Office Address</label>
                  <textarea
                    rows={2}
                    value={config.companyAddress}
                    onChange={(e) => setConfig({ ...config, companyAddress: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Company Phone</label>
                    <input
                      type="text"
                      value={config.companyPhone}
                      onChange={(e) => setConfig({ ...config, companyPhone: e.target.value })}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">GSTIN</label>
                    <input
                      type="text"
                      value={config.companyGstin}
                      onChange={(e) => setConfig({ ...config, companyGstin: e.target.value })}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Header Style</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, headerLayout: 'split' })}
                      className={`px-3 py-1.5 rounded-xl border text-center font-bold transition-all cursor-pointer ${
                        config.headerLayout === 'split'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      Split (Left Brand / Right Meta)
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfig({ ...config, headerLayout: 'centered' })}
                      className={`px-3 py-1.5 rounded-xl border text-center font-bold transition-all cursor-pointer ${
                        config.headerLayout === 'centered'
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      Centered Header
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Columns & Specs */}
            {activeTab === 'columns' && (
              <div className="space-y-3">
                <h3 className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-indigo-600" />
                  3. Flexible Packaging Line Item Columns
                </h3>

                <div className="space-y-2 pt-1">
                  {[
                    { key: 'showPackagingSpecs', label: 'Packaging Specifications Block' },
                    { key: 'showBagDimensions', label: 'Bag Size / Dimensions (e.g. 16×24)' },
                    { key: 'showMicronGauge', label: 'Micron & Gauge Thickness (e.g. 75 Micron)' },
                    { key: 'showDyeCode', label: 'Cylinder / Printing Dye Code (e.g. DYE-08)' },
                    { key: 'showHsnCode', label: 'HSN / SAC Code Column (392321)' },
                    { key: 'showTaxBreakup', label: 'Detailed CGST / SGST Tax Breakdown' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 hover:bg-slate-100/80 transition-colors cursor-pointer"
                    >
                      <span className="font-bold text-slate-700">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean((config as any)[item.key])}
                        onChange={(e) => setConfig({ ...config, [item.key]: e.target.checked })}
                        className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: Bank & 'Pay Now' Dynamic QR */}
            {activeTab === 'bank' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <Landmark className="w-3.5 h-3.5 text-indigo-600" />
                    4. Bank Details & Dynamic 'Pay Now' QR Code
                  </h3>
                </div>

                <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <span className="font-bold text-slate-700">Display Bank Details Box</span>
                  <input
                    type="checkbox"
                    checked={config.showBankDetails}
                    onChange={(e) => setConfig({ ...config, showBankDetails: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                  />
                </label>

                {config.showBankDetails && (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Bank Name</label>
                      <input
                        type="text"
                        value={config.bankName}
                        onChange={(e) => setConfig({ ...config, bankName: e.target.value })}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Account Number</label>
                        <input
                          type="text"
                          value={config.accountNumber}
                          onChange={(e) => setConfig({ ...config, accountNumber: e.target.value })}
                          className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">IFSC Code</label>
                        <input
                          type="text"
                          value={config.ifscCode}
                          onChange={(e) => setConfig({ ...config, ifscCode: e.target.value })}
                          className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-800"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Branch Name</label>
                      <input
                        type="text"
                        value={config.branchName}
                        onChange={(e) => setConfig({ ...config, branchName: e.target.value })}
                        className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700"
                      />
                    </div>

                    {/* DYNAMIC PAY NOW QR CODE CONTROLS */}
                    <div className="pt-3 border-t border-slate-200 space-y-2.5 bg-indigo-50/50 p-3 rounded-xl border">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-indigo-900 text-xs flex items-center gap-1.5">
                          <QrCode className="w-4 h-4 text-indigo-600" />
                          Dynamic 'Pay Now' QR Code Integration
                        </span>
                        <label className="relative inline-flex items-center cursor-pointer">
                          <input
                            type="checkbox"
                            checked={config.showUpiQr}
                            onChange={(e) => setConfig({ ...config, showUpiQr: e.target.checked })}
                            className="sr-only peer"
                          />
                          <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                      </div>

                      {config.showUpiQr && (
                        <div className="space-y-2 pt-1">
                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              Receiver UPI ID / VPA
                            </label>
                            <input
                              type="text"
                              value={config.upiId}
                              onChange={(e) => setConfig({ ...config, upiId: e.target.value })}
                              className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl font-mono font-bold text-slate-800"
                              placeholder="e.g. yourcompany@bankupi"
                            />
                          </div>

                          <div>
                            <label className="block font-bold text-slate-700 mb-1">
                              QR Code Amount Mode
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={() => setConfig({ ...config, qrAmountMode: 'balance_due' })}
                                className={`p-2 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                                  config.qrAmountMode === 'balance_due'
                                    ? 'border-indigo-600 bg-white text-indigo-900 shadow-2xs ring-2 ring-indigo-500/20'
                                    : 'border-slate-200 bg-slate-50 text-slate-700'
                                }`}
                              >
                                <div className="text-xs font-black">Current Balance Due</div>
                                <div className="text-[10px] text-slate-500 font-mono">
                                  ₹{(currentBill.customerBalanceDue || currentBill.totalSaleAmount).toLocaleString('en-IN')}
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => setConfig({ ...config, qrAmountMode: 'total_amount' })}
                                className={`p-2 rounded-xl border text-left font-bold transition-all cursor-pointer ${
                                  config.qrAmountMode === 'total_amount'
                                    ? 'border-indigo-600 bg-white text-indigo-900 shadow-2xs ring-2 ring-indigo-500/20'
                                    : 'border-slate-200 bg-slate-50 text-slate-700'
                                }`}
                              >
                                <div className="text-xs font-black">Total Invoice Amount</div>
                                <div className="text-[10px] text-slate-500 font-mono">
                                  ₹{Math.round(currentBill.totalSaleAmount).toLocaleString('en-IN')}
                                </div>
                              </button>
                            </div>
                          </div>

                          {/* UPI Payload Preview & Copy */}
                          <div className="bg-white p-2 rounded-lg border border-slate-200 flex items-center justify-between gap-2">
                            <span className="text-[9px] font-mono text-slate-500 truncate">
                              {dynamicUpiUrl}
                            </span>
                            <button
                              type="button"
                              onClick={handleCopyUpiLink}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold rounded flex items-center gap-1 shrink-0 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: Terms & Legal */}
            {activeTab === 'terms' && (
              <div className="space-y-3">
                <h3 className="font-black text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                  5. Terms, Watermark Stamps & Signatures
                </h3>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Watermark Copy Stamp</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: 'none', label: 'None' },
                      { id: 'original', label: 'Original for Buyer' },
                      { id: 'duplicate', label: 'Duplicate for Transporter' },
                      { id: 'triplicate', label: 'Triplicate for Supplier' },
                    ].map((stamp) => (
                      <button
                        key={stamp.id}
                        type="button"
                        onClick={() => setConfig({ ...config, watermarkStamp: stamp.id as any })}
                        className={`px-2.5 py-1.5 rounded-lg border text-center font-bold text-[11px] transition-all cursor-pointer ${
                          config.watermarkStamp === stamp.id
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-900 font-black'
                            : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {stamp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Terms & Conditions Text</label>
                  <textarea
                    rows={4}
                    value={config.termsAndConditions}
                    onChange={(e) => setConfig({ ...config, termsAndConditions: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-700 text-xs"
                  />
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                    <span className="font-bold text-slate-700">Show Customer Signature Box</span>
                    <input
                      type="checkbox"
                      checked={config.showCustomerSignature}
                      onChange={(e) => setConfig({ ...config, showCustomerSignature: e.target.checked })}
                      className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                    <span className="font-bold text-slate-700">Show Authorized Signatory Stamp Box</span>
                    <input
                      type="checkbox"
                      checked={config.showAuthorizedSignature}
                      onChange={(e) => setConfig({ ...config, showAuthorizedSignature: e.target.checked })}
                      className="w-4 h-4 text-indigo-600 rounded cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Workspace Sheet Preview */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-2 px-1 text-xs text-slate-500 no-print">
            <span className="font-bold">
              Live Preview: <strong className="text-slate-800">{config.paperSize} ({config.orientation})</strong>
            </span>
            <button
              type="button"
              onClick={() => setIsPreviewOverlayOpen(true)}
              className="text-indigo-600 hover:text-indigo-800 font-bold flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full Screen Print Preview</span>
            </button>
          </div>

          {/* Render the printable invoice sheet */}
          {renderInvoiceSheet(false)}
        </div>
      </div>

      {/* REAL-TIME PRINT PREVIEW OVERLAY MODAL */}
      <AnimatePresence>
        {isPreviewOverlayOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex flex-col no-print"
          >
            {/* Top Toolbar */}
            <div className="bg-[#FAF7F2] border-b border-[#DFD8CC] px-6 py-3.5 text-stone-900 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-500/10 text-amber-800 border border-amber-500/20 rounded-xl">
                  <Eye className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h3 className="font-black text-sm tracking-tight text-stone-900 flex items-center gap-2">
                    <span>Print Preview & Paper Inspection</span>
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-stone-200/80 text-stone-800 border border-stone-300">
                      {config.paperSize} {config.orientation}
                    </span>
                  </h3>
                  <p className="text-[11px] text-stone-600">
                    Exact paper simulation prior to sending job to the system printer.
                  </p>
                </div>
              </div>

              {/* Format Switcher inside Preview */}
              <div className="flex items-center gap-2 flex-wrap">
                <div className="bg-[#EFECE6] p-1 rounded-xl border border-[#DFD8CC] flex items-center gap-1 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => handleSelectFormat('A4', 'portrait')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      isA4Portrait ? 'bg-stone-800 text-stone-50 shadow-xs' : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                    }`}
                  >
                    <span>Portrait (A4)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectFormat('A5', 'landscape')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                      isA5Landscape ? 'bg-stone-800 text-stone-50 shadow-xs' : 'text-stone-600 hover:text-stone-900 hover:bg-stone-200/60'
                    }`}
                  >
                    <span>Landscape (A5)</span>
                  </button>
                </div>

                {/* Zoom Controls */}
                <div className="bg-[#EFECE6] p-1 rounded-xl border border-[#DFD8CC] flex items-center gap-1 text-stone-800 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}
                    className="p-1.5 hover:bg-stone-200 rounded-lg cursor-pointer text-stone-600 hover:text-stone-900"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono font-bold px-1.5 min-w-[44px] text-center text-stone-900">
                    {Math.round(previewZoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
                    className="p-1.5 hover:bg-stone-200 rounded-lg cursor-pointer text-stone-600 hover:text-stone-900"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewZoom(1)}
                    className="px-2 py-1 text-[10px] font-bold hover:bg-stone-200 rounded-lg cursor-pointer text-stone-700 hover:text-stone-900"
                  >
                    100%
                  </button>
                </div>

                {/* Print Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    setIsPreviewOverlayOpen(false);
                    setTimeout(() => handlePrint(), 150);
                  }}
                  className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-stone-50 font-black text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-2 border border-stone-700"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Now</span>
                </button>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setIsPreviewOverlayOpen(false)}
                  className="p-2 bg-[#EFECE6] hover:bg-[#E5DFD5] text-stone-600 hover:text-stone-900 rounded-xl border border-[#DFD8CC] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Preview Sheet Viewport */}
            <div className="flex-1 overflow-auto p-6 sm:p-12 flex justify-center items-start bg-[#EFECE6]">
              {renderInvoiceSheet(true)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
