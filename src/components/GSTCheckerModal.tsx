import React, { useState } from 'react';
import { motion } from 'motion/react';
import { validateGSTIN, openGSTPortalVerification, GST_STATE_CODES } from '../utils/gstValidator';
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  X,
  Search,
  ShieldCheck,
  FileSpreadsheet,
  FileText,
  Download,
  Calendar,
  TrendingUp,
  ReceiptIndianRupee,
  ArrowUpRight,
  ArrowDownRight,
  Printer,
  Sparkles,
} from 'lucide-react';
import { Bill, Expense } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  generateGstMonthlySummaryPdf,
  exportGstMonthlySummaryCsv,
  GstSummaryExportData,
} from '../utils/pdfGenerator';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  initialGstin?: string;
  onApplyGstin?: (gstin: string, stateName?: string) => void;
  bills?: Bill[];
  expenses?: Expense[];
}

export const GSTCheckerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  initialGstin = '',
  onApplyGstin,
  bills = [],
  expenses = [],
}) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'verify'>('summary');
  const [inputGstin, setInputGstin] = useState(initialGstin);

  // Month selector state defaulting to current year-month (e.g. "2026-08")
  const getCurrentYearMonth = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  const [selectedYearMonth, setSelectedYearMonth] = useState<string>(getCurrentYearMonth);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const result = validateGSTIN(inputGstin);

  const companyGstin = typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_gstin') || '') : '';

  if (!isOpen) return null;

  // Month label formatter (e.g., "2026-08" -> "August 2026")
  const formatMonthLabel = (ym: string) => {
    if (!ym) return '';
    const [yearStr, monthStr] = ym.split('-');
    const year = parseInt(yearStr, 10);
    const monthIdx = parseInt(monthStr, 10) - 1;
    if (isNaN(year) || isNaN(monthIdx)) return ym;
    const d = new Date(year, monthIdx, 1);
    return d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
  };

  // Helper date checker for YYYY-MM
  const isDateInMonth = (dateStr: string, ymKey: string) => {
    if (!dateStr) return false;
    if (dateStr.startsWith(ymKey)) return true;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return false;
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}` === ymKey;
  };

  // Filtered Sales Bills (GSTR-1) for selected month (live bills only)
  const monthlySalesBills = bills.filter(
    (b) => !b.isHistorical && isDateInMonth(b.date, selectedYearMonth) && (b.customerTaxType === 'gst' || (b.gstAmountSale || 0) > 0)
  );

  // Filtered Purchase Bills (GSTR-3B) for selected month (live bills only)
  const monthlyPurchaseBills = bills.filter(
    (b) => !b.isHistorical && isDateInMonth(b.date, selectedYearMonth) && (b.manufacturerTaxType === 'gst' || (b.gstAmountCost || 0) > 0)
  );

  // Filtered Expenses (ITC) for selected month
  const monthlyExpenses = expenses.filter(
    (e) => isDateInMonth(e.date, selectedYearMonth) && (e.isGstDeductible || (e.gstAmount || 0) > 0)
  );

  // Metrics
  const totalTaxableSales = monthlySalesBills.reduce((acc, b) => acc + (b.subtotalSale || 0), 0);
  const totalOutputGst = monthlySalesBills.reduce((acc, b) => acc + (b.gstAmountSale || 0), 0);
  const totalSalesValue = monthlySalesBills.reduce((acc, b) => acc + (b.totalSaleAmount || 0), 0);

  const totalTaxablePurchases = monthlyPurchaseBills.reduce((acc, b) => acc + (b.subtotalCost || 0), 0);
  const totalInputGstCost = monthlyPurchaseBills.reduce((acc, b) => acc + (b.gstAmountCost || 0), 0);
  const totalPurchaseValue = monthlyPurchaseBills.reduce((acc, b) => acc + (b.totalCostAmount || 0), 0);

  const totalExpenseInputGst = monthlyExpenses.reduce((acc, e) => acc + (e.gstAmount || 0), 0);

  const totalInputTaxCredit = totalInputGstCost + totalExpenseInputGst;
  const netGstLiability = totalOutputGst - totalInputTaxCredit;

  const exportData: GstSummaryExportData = {
    monthLabel: formatMonthLabel(selectedYearMonth),
    yearMonthKey: selectedYearMonth,
    salesBills: monthlySalesBills,
    purchaseBills: monthlyPurchaseBills,
    expenses: monthlyExpenses,
    summaryMetrics: {
      totalTaxableSales,
      totalOutputGst,
      totalSalesValue,
      totalTaxablePurchases,
      totalInputGstCost,
      totalPurchaseValue,
      totalExpenseInputGst,
      totalInputTaxCredit,
      netGstLiability,
    },
  };

  const handleExportPdf = () => {
    generateGstMonthlySummaryPdf(exportData);
    triggerSuccessToast(`PDF Report downloaded for ${formatMonthLabel(selectedYearMonth)}`);
  };

  const handleExportCsv = () => {
    exportGstMonthlySummaryCsv(exportData);
    triggerSuccessToast(`CSV Data downloaded for ${formatMonthLabel(selectedYearMonth)}`);
  };

  const triggerSuccessToast = (msg: string) => {
    setExportMessage(msg);
    setTimeout(() => setExportMessage(null), 4000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 font-sans"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]"
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-500/30 shrink-0">
              <ShieldCheck className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight flex items-center gap-2">
                <span>GST Tax Hub & Automated Monthly Return Summary</span>
              </h3>
              <p className="text-xs text-indigo-200 mt-0.5">
                GSTR-1 & GSTR-3B tax calculations, structure verification & printer-friendly exports
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="bg-slate-100/80 px-5 pt-3 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex space-x-2 text-xs font-bold text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('summary')}
              className={`pb-2.5 px-3.5 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'summary'
                  ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                  : 'hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
              <span>Monthly GST Summary & Exporter</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('verify')}
              className={`pb-2.5 px-3.5 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'verify'
                  ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                  : 'hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              <Search className="w-4 h-4 text-indigo-600" />
              <span>GSTIN Auto-Checker & Verification</span>
            </button>
          </div>

          {companyGstin && (
            <div className="hidden sm:block pb-2 text-[11px] font-bold text-slate-500">
              GSTIN: <span className="text-slate-800 font-mono">{companyGstin}</span>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {exportMessage && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{exportMessage}</span>
            </div>
          )}

          {/* TAB 1: MONTHLY GST SUMMARY & EXPORTER */}
          {activeTab === 'summary' && (
            <div className="space-y-5">
              {/* Month Picker & Export Action Bar */}
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 block tracking-wider">
                      Select Reporting Month
                    </label>
                    <div className="flex items-center gap-2 mt-0.5">
                      <input
                        type="month"
                        value={selectedYearMonth}
                        onChange={(e) => setSelectedYearMonth(e.target.value)}
                        className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-slate-900 outline-none focus:border-indigo-600 shadow-2xs cursor-pointer"
                      />
                      <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">
                        {formatMonthLabel(selectedYearMonth)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Export Buttons */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="px-4 py-2 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Export Printer PDF</span>
                  </button>
                </div>
              </div>

              {/* GST Financial Overview Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Outward Sales (GSTR-1) */}
                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-emerald-900 uppercase tracking-wider flex items-center gap-1">
                      <ArrowUpRight className="w-4 h-4 text-emerald-600" /> Outward Sales (GSTR-1)
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 bg-emerald-200/80 text-emerald-950 rounded-full">
                      {monthlySalesBills.length} Bills
                    </span>
                  </div>

                  <div>
                    <div className="text-xl font-black text-emerald-950">
                      {formatCurrency(totalOutputGst)}
                    </div>
                    <span className="text-[11px] text-emerald-800 font-semibold block mt-0.5">
                      18% Output Sales GST Payable
                    </span>
                  </div>

                  <div className="pt-2 border-t border-emerald-200/80 text-xs text-emerald-900 space-y-0.5 font-medium">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Taxable Sales:</span>
                      <span className="font-bold">{formatCurrency(totalTaxableSales)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Total Gross Sales:</span>
                      <span className="font-bold">{formatCurrency(totalSalesValue)}</span>
                    </div>
                  </div>
                </div>

                {/* Inward Purchases & ITC (GSTR-3B) */}
                <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl flex flex-col justify-between space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold text-blue-900 uppercase tracking-wider flex items-center gap-1">
                      <ArrowDownRight className="w-4 h-4 text-blue-600" /> Input Tax Credit (GSTR-3B)
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 bg-blue-200/80 text-blue-950 rounded-full">
                      {monthlyPurchaseBills.length + monthlyExpenses.length} Records
                    </span>
                  </div>

                  <div>
                    <div className="text-xl font-black text-blue-950">
                      {formatCurrency(totalInputTaxCredit)}
                    </div>
                    <span className="text-[11px] text-blue-800 font-semibold block mt-0.5">
                      Total Input Tax Credit (ITC)
                    </span>
                  </div>

                  <div className="pt-2 border-t border-blue-200/80 text-xs text-blue-900 space-y-0.5 font-medium">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Purchase ITC (18%):</span>
                      <span className="font-bold">{formatCurrency(totalInputGstCost)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Expense ITC:</span>
                      <span className="font-bold">{formatCurrency(totalExpenseInputGst)}</span>
                    </div>
                  </div>
                </div>

                {/* Net GST Liability */}
                <div
                  className={`p-4 rounded-xl border flex flex-col justify-between space-y-3 ${
                    netGstLiability >= 0
                      ? 'bg-amber-50/80 border-amber-200'
                      : 'bg-indigo-50/80 border-indigo-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wider ${
                        netGstLiability >= 0 ? 'text-amber-900' : 'text-indigo-900'
                      }`}
                    >
                      {netGstLiability >= 0 ? 'Net GST Liability Payable' : 'Excess ITC Carry Forward'}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                        netGstLiability >= 0
                          ? 'bg-amber-200/80 text-amber-950'
                          : 'bg-indigo-200/80 text-indigo-950'
                      }`}
                    >
                      {netGstLiability >= 0 ? 'Payable' : 'Credit'}
                    </span>
                  </div>

                  <div>
                    <div
                      className={`text-xl font-black ${
                        netGstLiability >= 0 ? 'text-amber-950' : 'text-indigo-950'
                      }`}
                    >
                      {formatCurrency(Math.abs(netGstLiability))}
                    </div>
                    <span
                      className={`text-[11px] font-semibold block mt-0.5 ${
                        netGstLiability >= 0 ? 'text-amber-800' : 'text-indigo-800'
                      }`}
                    >
                      Output GST - Total Input Tax Credit
                    </span>
                  </div>

                  <div
                    className={`pt-2 border-t text-xs space-y-0.5 font-medium ${
                      netGstLiability >= 0
                        ? 'border-amber-200/80 text-amber-900'
                        : 'border-indigo-200/80 text-indigo-900'
                    }`}
                  >
                    <div className="flex justify-between">
                      <span className="text-slate-600">Estimated CGST (9%):</span>
                      <span className="font-bold">{formatCurrency(Math.abs(netGstLiability) / 2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Estimated SGST (9%):</span>
                      <span className="font-bold">{formatCurrency(Math.abs(netGstLiability) / 2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Detailed Tables Preview Section */}
              <div className="space-y-4">
                {/* Outward Sales Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                  <div className="bg-slate-900 text-white p-3 flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2">
                      <ReceiptIndianRupee className="w-4 h-4 text-emerald-400" />
                      <span>Outward Sales Invoices (GSTR-1) - {monthlySalesBills.length} Invoices</span>
                    </span>
                    <span className="text-[11px] font-mono text-emerald-300">
                      Output GST: {formatCurrency(totalOutputGst)}
                    </span>
                  </div>

                  {monthlySalesBills.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No GST sales invoices recorded for {formatMonthLabel(selectedYearMonth)}.
                    </div>
                  ) : (
                    <div className="max-h-48 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-100 text-slate-700 font-extrabold sticky top-0 border-b border-slate-200">
                          <tr>
                            <th className="p-2.5">Date</th>
                            <th className="p-2.5">Bill No</th>
                            <th className="p-2.5">Customer Name</th>
                            <th className="p-2.5">GSTIN</th>
                            <th className="p-2.5 text-right">Taxable (₹)</th>
                            <th className="p-2.5 text-right">GST 18% (₹)</th>
                            <th className="p-2.5 text-right">Total (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {monthlySalesBills.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                              <td className="p-2.5 text-slate-600 font-medium">{b.date}</td>
                              <td className="p-2.5 font-mono font-extrabold text-indigo-700">{b.billNumber}</td>
                              <td className="p-2.5 font-bold text-slate-900">{b.customerName}</td>
                              <td className="p-2.5 font-mono text-[11px] text-slate-500">{b.customerGstin || 'URP'}</td>
                              <td className="p-2.5 text-right font-medium">{formatCurrency(b.subtotalSale || 0)}</td>
                              <td className="p-2.5 text-right font-bold text-emerald-700">
                                {formatCurrency(b.gstAmountSale || 0)}
                              </td>
                              <td className="p-2.5 text-right font-extrabold text-slate-900">
                                {formatCurrency(b.totalSaleAmount || 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Inward Purchases Table */}
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                  <div className="bg-slate-800 text-white p-3 flex items-center justify-between text-xs font-bold">
                    <span className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-blue-400" />
                      <span>Inward Purchase Cost Invoices (GSTR-3B Credit) - {monthlyPurchaseBills.length} Invoices</span>
                    </span>
                    <span className="text-[11px] font-mono text-blue-300">
                      Input ITC: {formatCurrency(totalInputGstCost)}
                    </span>
                  </div>

                  {monthlyPurchaseBills.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      No GST purchase invoices recorded for {formatMonthLabel(selectedYearMonth)}.
                    </div>
                  ) : (
                    <div className="max-h-44 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-100 text-slate-700 font-extrabold sticky top-0 border-b border-slate-200">
                          <tr>
                            <th className="p-2.5">Date</th>
                            <th className="p-2.5">Bill No</th>
                            <th className="p-2.5">Manufacturer Name</th>
                            <th className="p-2.5">GSTIN</th>
                            <th className="p-2.5 text-right">Taxable Cost (₹)</th>
                            <th className="p-2.5 text-right">Input GST (₹)</th>
                            <th className="p-2.5 text-right">Total Cost (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {monthlyPurchaseBills.map((b) => (
                            <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                              <td className="p-2.5 text-slate-600 font-medium">{b.date}</td>
                              <td className="p-2.5 font-mono font-bold text-slate-700">{b.billNumber}</td>
                              <td className="p-2.5 font-bold text-slate-900">{b.manufacturerName}</td>
                              <td className="p-2.5 font-mono text-[11px] text-slate-500">
                                {b.manufacturerGstin || 'URP'}
                              </td>
                              <td className="p-2.5 text-right font-medium">{formatCurrency(b.subtotalCost || 0)}</td>
                              <td className="p-2.5 text-right font-bold text-blue-700">
                                {formatCurrency(b.gstAmountCost || 0)}
                              </td>
                              <td className="p-2.5 text-right font-extrabold text-slate-900">
                                {formatCurrency(b.totalCostAmount || 0)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: GSTIN VERIFICATION */}
          {activeTab === 'verify' && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Enter or Paste GSTIN (15 Digits)
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={inputGstin}
                    onChange={(e) => setInputGstin(e.target.value.toUpperCase())}
                    placeholder="Enter 15-character GSTIN"
                    maxLength={15}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-base font-extrabold tracking-widest uppercase text-slate-900 outline-none transition-all shadow-inner"
                  />
                  <Search className="w-5 h-5 absolute left-3 top-3.5 text-slate-400" />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  Standard 15-character format: 2-digit State Code (e.g. 24 for Gujarat, 27 for Maharashtra) + 10-char PAN + 1 Entity + Z + Checksum.
                </p>
              </div>

              {/* Validation Result Box */}
              {inputGstin.length > 0 && (
                <div
                  className={`p-4 rounded-xl border transition-all ${
                    result.isValid
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                      : 'bg-rose-50/80 border-rose-200 text-rose-950'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {result.isValid ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    )}
                    <div className="flex-1">
                      <div className="font-extrabold text-sm flex items-center justify-between">
                        <span>{result.isValid ? 'Valid GSTIN Structure' : 'Invalid GSTIN'}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white shadow-2xs border border-slate-200">
                          {result.formattedGstin.length}/15 chars
                        </span>
                      </div>

                      {result.isValid ? (
                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                            <span className="text-[10px] text-slate-400 uppercase font-bold block">
                              State Name
                            </span>
                            <span className="font-extrabold text-slate-900">
                              📍 {result.stateName} ({result.stateCode})
                            </span>
                          </div>
                          <div className="bg-white/80 p-2 rounded-lg border border-emerald-100">
                            <span className="text-[10px] text-slate-400 uppercase font-bold block">
                              Entity Type
                            </span>
                            <span className="font-extrabold text-slate-900">
                              🏢 {result.entityType}
                            </span>
                          </div>
                          <div className="bg-white/80 p-2 rounded-lg border border-emerald-100 col-span-2">
                            <span className="text-[10px] text-slate-400 uppercase font-bold block">
                              Associated PAN Number
                            </span>
                            <span className="font-extrabold text-slate-900 font-mono tracking-wider">
                              💳 {result.panNumber}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs font-semibold text-rose-800 mt-1">{result.errorMessage}</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Quick GST State Lookup Table Toggle */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 text-xs text-slate-700">
                <span className="font-extrabold text-slate-900 block mb-1">State Code Guidelines:</span>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-bold text-slate-600">
                  <span className="bg-white px-2 py-0.5 rounded border border-slate-200">24 = Gujarat</span>
                  <span className="bg-white px-2 py-0.5 rounded border border-slate-200">27 = Maharashtra</span>
                  <span className="bg-white px-2 py-0.5 rounded border border-slate-200">07 = Delhi</span>
                  <span className="bg-white px-2 py-0.5 rounded border border-slate-200">26 = DNH & Daman</span>
                  <span className="bg-white px-2 py-0.5 rounded border border-slate-200">08 = Rajasthan</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          {activeTab === 'summary' ? (
            <>
              <div className="text-xs text-slate-500 font-medium">
                Showing GST metrics for <strong className="text-slate-800">{formatMonthLabel(selectedYearMonth)}</strong>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3.5 py-2.5 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <Download className="w-4 h-4 text-emerald-600" />
                  <span>Download CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-xs flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <Printer className="w-4 h-4" />
                  <span>Download Printer-Friendly PDF</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openGSTPortalVerification(inputGstin)}
                className="w-full sm:w-auto px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 text-xs font-bold rounded-xl border border-indigo-200 flex items-center justify-center gap-2 cursor-pointer transition-all"
              >
                <ExternalLink className="w-4 h-4 text-indigo-600" />
                <span>Cross-Check on Official Govt GST Portal</span>
              </button>

              {onApplyGstin && result.isValid && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyGstin(result.formattedGstin, result.stateName);
                    onClose();
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Use This GSTIN</span>
                </button>
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
