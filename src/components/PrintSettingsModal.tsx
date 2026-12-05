import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Printer,
  X,
  Check,
  Building2,
  Landmark,
  Image as ImageIcon,
  Upload,
  Trash2,
  RotateCcw,
  Sparkles,
  FileText,
  FileBox,
  Eye,
  Sliders,
  QrCode,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';
import {
  usePrintSettings,
  PaperSize,
  CompanyBankDetails,
  DEFAULT_BANK_DETAILS,
} from '../hooks/usePrintSettings';
import { notifyChangesSaved } from './ChangesSavedToast';

interface PrintSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PrintSettingsModal: React.FC<PrintSettingsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    defaultPaperSize,
    setDefaultPaperSize,
    printTemplate,
    setPrintTemplate,
    thermalReceiptMode,
    setThermalReceiptMode,
    printCompanyLogo,
    setPrintCompanyLogo,
    includeBankDetails,
    setIncludeBankDetails,
    bankDetails,
    setBankDetails,
  } = usePrintSettings();

  const [companyLogo, setCompanyLogo] = useState<string | null>(() => {
    return typeof window !== 'undefined' ? localStorage.getItem('jainam_company_logo') : null;
  });

  const [companyTitle, setCompanyTitle] = useState<string>(() => {
    return typeof window !== 'undefined'
      ? localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP'
      : 'JAINAM ERP';
  });

  const [bankForm, setBankForm] = useState<CompanyBankDetails>(bankDetails);
  const [activeTab, setActiveTab] = useState<'general' | 'bank' | 'logo'>('general');
  const [saveToast, setSaveToast] = useState<boolean>(false);

  useEffect(() => {
    setBankForm(bankDetails);
  }, [bankDetails]);

  // Handle Logo Upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert('Logo image size should be less than 2MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const result = event.target?.result as string;
        setCompanyLogo(result);
        if (typeof window !== 'undefined') {
          localStorage.setItem('jainam_company_logo', result);
          window.dispatchEvent(new Event('storage'));
        }
        notifyChangesSaved('Company Logo Uploaded');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveLogo = () => {
    setCompanyLogo(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('jainam_company_logo');
      window.dispatchEvent(new Event('storage'));
    }
    notifyChangesSaved('Company Logo Removed');
  };

  const handleSaveBankDetails = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setBankDetails(bankForm);
    setSaveToast(true);
    notifyChangesSaved('Print Settings Saved');
    setTimeout(() => setSaveToast(false), 2500);
  };

  const handleResetDefaults = () => {
    setPrintCompanyLogo(true);
    setIncludeBankDetails(true);
    setDefaultPaperSize('A4');
    setPrintTemplate('professional');
    setThermalReceiptMode(false);
    setBankForm(DEFAULT_BANK_DETAILS);
    setBankDetails(DEFAULT_BANK_DETAILS);
    notifyChangesSaved('Reset to Default Print Configuration');
  };

  if (!isOpen) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] border border-[#E5DFD5] rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col text-slate-800 overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E0D7C8] flex items-center justify-between bg-[#F4EFE6] shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#EAE2D2] text-amber-900 rounded-xl border border-[#D5CBB8]">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
                <span>Invoice Print & Output Settings</span>
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                  Global Configuration
                </span>
              </h2>
              <p className="text-xs text-slate-600">
                Configure logo visibility, bank credentials, default paper size, and thermal modes for all invoices.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-[#EFEAE0] rounded-xl transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#E0D7C8] px-6 bg-[#EFEAE0] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'general'
                ? 'border-indigo-600 text-indigo-900 bg-[#FAF8F5]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>General Print Toggles</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bank')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'bank'
                ? 'border-indigo-600 text-indigo-900 bg-[#FAF8F5]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>Bank Account Details</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('logo')}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'logo'
                ? 'border-indigo-600 text-indigo-900 bg-[#FAF8F5]'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Company Logo & Branding</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'general' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Primary Toggles */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Document Layout Elements
                </h3>

                {/* Print Company Logo Toggle */}
                <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 flex items-start justify-between gap-4 shadow-2xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">Print Company Logo</span>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        printCompanyLogo ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {printCompanyLogo ? 'ENABLED' : 'HIDDEN'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      When enabled, your uploaded brand logo is rendered at the top of A4, A5, and Thermal invoices.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                    <input
                      type="checkbox"
                      checked={printCompanyLogo}
                      onChange={(e) => setPrintCompanyLogo(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-700"></div>
                  </label>
                </div>

                {/* Include Bank Details Toggle */}
                <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 flex items-start justify-between gap-4 shadow-2xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">Include Bank Details</span>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        includeBankDetails ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {includeBankDetails ? 'ENABLED' : 'HIDDEN'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      When enabled, bank account details (Bank, A/C No, IFSC, UPI ID) are printed at the bottom of all sales invoices.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                    <input
                      type="checkbox"
                      checked={includeBankDetails}
                      onChange={(e) => setIncludeBankDetails(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-700"></div>
                  </label>
                </div>

                {/* Invoice Print Template Style Selection */}
                <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">Invoice Template Style</span>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                      {printTemplate.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Choose the visual presentation and density profile applied across all printed invoices and estimates.
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPrintTemplate('compact')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        printTemplate === 'compact'
                          ? 'bg-[#FAF5EB] border-amber-500 ring-2 ring-amber-500/20 shadow-2xs text-amber-950'
                          : 'bg-[#FAF8F5] border-[#E0D7C8] text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <div className="font-black text-xs flex items-center justify-between">
                        <span>Compact</span>
                        {printTemplate === 'compact' && <Check className="w-3.5 h-3.5 text-amber-700" />}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                        Dense layout for multi-item single page printing with slim borders.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintTemplate('detailed')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        printTemplate === 'detailed'
                          ? 'bg-[#FAF5EB] border-amber-500 ring-2 ring-amber-500/20 shadow-2xs text-amber-950'
                          : 'bg-[#FAF8F5] border-[#E0D7C8] text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <div className="font-black text-xs flex items-center justify-between">
                        <span>Detailed</span>
                        {printTemplate === 'detailed' && <Check className="w-3.5 h-3.5 text-amber-700" />}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                        Comprehensive spec columns, HSN/SAC codes & tax itemization.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintTemplate('professional')}
                      className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                        printTemplate === 'professional'
                          ? 'bg-[#FAF5EB] border-amber-500 ring-2 ring-amber-500/20 shadow-2xs text-amber-950'
                          : 'bg-[#FAF8F5] border-[#E0D7C8] text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      <div className="font-black text-xs flex items-center justify-between">
                        <span>Professional</span>
                        {printTemplate === 'professional' && <Check className="w-3.5 h-3.5 text-amber-700" />}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                        Corporate theme with refined headers & signatures.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Default Paper Size */}
                <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 space-y-2 shadow-2xs">
                  <span className="font-bold text-sm text-slate-900 block">Default Page Size</span>
                  <p className="text-xs text-slate-500">
                    Select default sheet dimension when clicking Quick Print across all bills.
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setDefaultPaperSize('A4')}
                      className={`p-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        defaultPaperSize === 'A4'
                          ? 'bg-amber-700 text-white border-amber-700 shadow-2xs'
                          : 'bg-[#FAF8F5] text-slate-700 border-[#E0D7C8] hover:text-slate-900'
                      }`}
                    >
                      <FileText className="w-4 h-4" />
                      <span>A4 Full Page (210×297)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDefaultPaperSize('A5')}
                      className={`p-2.5 rounded-lg border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                        defaultPaperSize === 'A5'
                          ? 'bg-amber-700 text-white border-amber-700 shadow-2xs'
                          : 'bg-[#FAF8F5] text-slate-700 border-[#E0D7C8] hover:text-slate-900'
                      }`}
                    >
                      <FileBox className="w-4 h-4" />
                      <span>A5 Half Page (148×210)</span>
                    </button>
                  </div>
                </div>

                {/* 80mm Thermal Mode Toggle */}
                <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 flex items-start justify-between gap-4 shadow-2xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">80mm Thermal Receipt Mode</span>
                      {thermalReceiptMode && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      Formats all invoices for 80mm narrow POS roll printers automatically.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-1">
                    <input
                      type="checkbox"
                      checked={thermalReceiptMode}
                      onChange={(e) => setThermalReceiptMode(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-700"></div>
                  </label>
                </div>
              </div>

              {/* Right Column: Live Interactive Document Preview Card */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-amber-700" />
                    <span>Live Output Preview</span>
                  </h3>
                  <span className="text-[10px] font-bold text-amber-950 bg-[#EFEAE0] px-2 py-0.5 rounded border border-[#E0D7C8]">
                    Realtime Feedback
                  </span>
                </div>

                {/* Simulated Invoice Sheet */}
                <div
                  className={`bg-white text-slate-900 rounded-xl shadow-md transition-all font-sans ${
                    printTemplate === 'compact'
                      ? 'p-3 text-[9px] space-y-1.5 border border-slate-300'
                      : printTemplate === 'detailed'
                      ? 'p-4 text-[10px] space-y-2.5 border-2 border-slate-400'
                      : 'p-4 text-[10px] space-y-2.5 border border-slate-300'
                  }`}
                >
                  {/* Top Header */}
                  <div className={`border-b pb-2 flex items-start justify-between ${
                    printTemplate === 'detailed' ? 'border-slate-800' : 'border-slate-300'
                  }`}>
                    <div className="flex items-center gap-2">
                      {printCompanyLogo && companyLogo ? (
                        <img
                          src={companyLogo}
                          alt="Logo Preview"
                          className="h-8 max-w-[80px] object-contain border border-slate-200 rounded p-0.5 bg-white"
                        />
                      ) : printCompanyLogo ? (
                        <div className="h-8 px-2 rounded bg-amber-50 border border-dashed border-amber-300 text-amber-800 font-extrabold flex items-center text-[9px]">
                          [Brand Logo]
                        </div>
                      ) : null}
                      <div>
                        <div className={`font-extrabold text-slate-900 ${printTemplate === 'compact' ? 'text-[11px]' : 'text-xs'}`}>
                          {companyTitle}
                        </div>
                        <div className="text-[8px] text-slate-500">
                          {bankForm.branchName || 'GIDC Industrial Area'} • {bankForm.bankName || 'Configured via Bank Details'}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border ${
                        printTemplate === 'professional'
                          ? 'bg-amber-50 text-amber-900 border-amber-200'
                          : 'bg-slate-100 text-slate-800 border-slate-300'
                      }`}>
                        TAX INVOICE ({printTemplate.toUpperCase()})
                      </span>
                      <div className="text-[8.5px] font-bold text-slate-800 mt-0.5">Ref: JP-2627-001</div>
                    </div>
                  </div>

                  {/* Sample Items Table */}
                  <div className="border border-slate-200 rounded overflow-hidden">
                    <table className="w-full text-left text-[9px]">
                      <thead className="bg-slate-100 border-b border-slate-200 font-bold">
                        <tr>
                          <th className="p-1">Description</th>
                          {printTemplate === 'detailed' && <th className="p-1 text-center">HSN</th>}
                          <th className="p-1 text-center">Qty</th>
                          {printTemplate === 'detailed' && <th className="p-1 text-right">Rate</th>}
                          <th className="p-1 text-right">Amount (₹)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-slate-100">
                          <td className="p-1 font-semibold">
                            <div>HM-HDPE Poly Bags (12x18)</div>
                            {printTemplate === 'detailed' && <span className="text-[7.5px] text-slate-500">50 Microns | Virgin Natural</span>}
                          </td>
                          {printTemplate === 'detailed' && <td className="p-1 text-center font-mono text-[8px]">392321</td>}
                          <td className="p-1 text-center">200 kg</td>
                          {printTemplate === 'detailed' && <td className="p-1 text-right">₹180/kg</td>}
                          <td className="p-1 text-right font-bold">₹36,000</td>
                        </tr>
                        <tr>
                          <td className="p-1 font-semibold">
                            <div>LDPE Liner Pouches</div>
                            {printTemplate === 'detailed' && <span className="text-[7.5px] text-slate-500">40 Microns | Transparent</span>}
                          </td>
                          {printTemplate === 'detailed' && <td className="p-1 text-center font-mono text-[8px]">392321</td>}
                          <td className="p-1 text-center">150 kg</td>
                          {printTemplate === 'detailed' && <td className="p-1 text-right">₹190/kg</td>}
                          <td className="p-1 text-right font-bold">₹28,500</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  {/* Total Amount & Tax Breakdown */}
                  {printTemplate === 'detailed' ? (
                    <div className="bg-slate-50 p-1.5 rounded border border-slate-200 text-[8.5px] space-y-0.5">
                      <div className="flex justify-between text-slate-600">
                        <span>Taxable Subtotal:</span>
                        <span>₹64,500.00</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>CGST (9%) + SGST (9%):</span>
                        <span>₹11,610.00</span>
                      </div>
                      <div className="flex justify-between items-center font-bold text-slate-900 border-t border-slate-200 pt-0.5 text-[9.5px]">
                        <span>Grand Total (Incl. GST):</span>
                        <span className="font-black text-xs text-indigo-900">₹76,110.00</span>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-between items-center bg-slate-50 p-1.5 rounded border border-slate-200 font-bold text-[9.5px]">
                      <span>Grand Total:</span>
                      <span className="font-black text-slate-900 text-xs">₹64,500</span>
                    </div>
                  )}

                  {/* Live Bank Details Box */}
                  {includeBankDetails ? (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="border border-[#DDD6C8] bg-[#FAF8F5] p-2 rounded text-[8.5px] space-y-0.5 text-slate-800"
                    >
                      <div className="font-extrabold text-amber-950 flex items-center gap-1 border-b border-[#E0D7C8] pb-0.5">
                        <Landmark className="w-2.5 h-2.5 text-amber-700" />
                        <span>BANK PAYMENT DETAILS</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 pt-0.5">
                        <div>
                          <span className="text-slate-500 font-bold">Bank: </span>
                          <span className="font-semibold">{bankForm.bankName}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-bold">IFSC: </span>
                          <span className="font-semibold">{bankForm.ifscCode}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-slate-500 font-bold">A/C No: </span>
                          <span className="font-bold text-slate-900 font-mono">{bankForm.accountNumber}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-slate-500 font-bold">UPI ID: </span>
                          <span className="font-semibold text-emerald-800">{bankForm.upiId}</span>
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="p-2 rounded border border-dashed border-slate-200 text-center text-slate-400 text-[8px] italic">
                      [Bank Details section hidden per print settings]
                    </div>
                  )}

                  {/* Footer Signatures */}
                  <div className="flex justify-between items-end pt-1 text-[8px] text-slate-500 border-t border-slate-200">
                    <div>Customer Signature</div>
                    <div className="text-right font-bold text-slate-800">For {companyTitle}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'bank' && (
            <form onSubmit={handleSaveBankDetails} className="space-y-4">
              <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-amber-700" />
                    <h3 className="font-bold text-sm text-slate-900">Company Bank Account Credentials</h3>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeBankDetails}
                      onChange={(e) => setIncludeBankDetails(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-700"></div>
                  </label>
                </div>
                <p className="text-xs text-slate-500">
                  These bank coordinates appear on GST invoices, estimates, and customer payment receipts when "Include Bank Details" is enabled.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      value={bankForm.bankName}
                      onChange={(e) => setBankForm({ ...bankForm, bankName: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="e.g. HDFC Bank Ltd"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      value={bankForm.accountNumber}
                      onChange={(e) => setBankForm({ ...bankForm, accountNumber: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg px-3 py-2 text-xs text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="Enter Bank Account Number"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      value={bankForm.ifscCode}
                      onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value.toUpperCase() })}
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg px-3 py-2 text-xs text-slate-900 font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="Enter IFSC Code"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Branch Name / Location
                    </label>
                    <input
                      type="text"
                      value={bankForm.branchName}
                      onChange={(e) => setBankForm({ ...bankForm, branchName: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="Enter Branch Name / City"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Beneficiary / Account Holder Name
                    </label>
                    <input
                      type="text"
                      value={bankForm.accountHolderName}
                      onChange={(e) => setBankForm({ ...bankForm, accountHolderName: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="e.g. JAINAM ERP"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      UPI ID / VPA (For Instant QR Payments)
                    </label>
                    <input
                      type="text"
                      value={bankForm.upiId}
                      onChange={(e) => setBankForm({ ...bankForm, upiId: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder="e.g. yourcompany@bankupi"
                    />
                  </div>
                </div>

                <div className="pt-3 flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Bank Details</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {activeTab === 'logo' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E5DFD5] rounded-xl p-4 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-amber-700" />
                    <h3 className="font-bold text-sm text-slate-900">Company Logo & Branding</h3>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printCompanyLogo}
                      onChange={(e) => setPrintCompanyLogo(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-700"></div>
                  </label>
                </div>

                {/* Logo Preview and Upload */}
                <div className="flex flex-col sm:flex-row items-center gap-6 p-4 bg-[#FAF8F5] rounded-xl border border-[#E0D7C8]">
                  <div className="w-36 h-28 bg-white rounded-xl border-2 border-dashed border-[#DDD6C8] flex items-center justify-center p-2 shrink-0 overflow-hidden">
                    {companyLogo ? (
                      <img
                        src={companyLogo}
                        alt="Current Company Logo"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <div className="text-center text-slate-400 text-xs">
                        <ImageIcon className="w-8 h-8 mx-auto text-slate-400 mb-1" />
                        <span>No Logo Uploaded</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 w-full">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">Brand Logo File</h4>
                      <p className="text-[11px] text-slate-500">
                        Upload your high-resolution PNG, JPG, or SVG company logo (Max 2MB).
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="px-3.5 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload New Logo</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>

                      {companyLogo && (
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove Logo</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Company Name and Address in Header */}
                <div className="space-y-3 pt-2">
                  <label className="block text-xs font-bold text-slate-700">
                    Header Business Name
                  </label>
                  <input
                    type="text"
                    value={companyTitle}
                    onChange={(e) => {
                      setCompanyTitle(e.target.value);
                      if (typeof window !== 'undefined') {
                        localStorage.setItem('jainam_company_header_title', e.target.value);
                      }
                    }}
                    className="w-full bg-[#FAF8F5] border border-[#DDD6C8] rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
                    placeholder="e.g. JAINAM ERP"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-6 py-3.5 border-t border-[#E0D7C8] bg-[#F4EFE6] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer hover:bg-[#EAE2D2]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <div className="flex items-center gap-3">
            {saveToast && (
              <span className="text-xs text-emerald-800 font-bold flex items-center gap-1 animate-pulse">
                <Check className="w-3.5 h-3.5" />
                <span>Settings Saved!</span>
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer border border-[#DDD6C8]"
            >
              Close
            </button>

            <button
              type="button"
              onClick={() => {
                handleSaveBankDetails();
                onClose();
              }}
              className="px-5 py-2 bg-stone-800 hover:bg-stone-900 text-[#FAF8F5] text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer flex items-center gap-2 active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>Apply & Save</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
