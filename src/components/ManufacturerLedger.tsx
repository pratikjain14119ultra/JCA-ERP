import React, { useState } from 'react';
import { Bill, Party, ManufacturerPayment, PaymentMode } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { validateGSTIN, openGSTPortalVerification } from '../utils/gstValidator';
import { formatPhoneDisplay, getWhatsAppDirectLink } from '../utils/phoneUtils';
import { generateManufacturerLedgerPdf } from '../utils/pdfGenerator';
import { notifyInvoicePrint } from './ChangesSavedToast';
import { LedgerDateRangePicker } from './LedgerDateRangePicker';
import { OpeningBalanceImportModal } from './OpeningBalanceImportModal';
import {
  Factory,
  Building2,
  QrCode,
  Plus,
  FileSpreadsheet,
  AlertTriangle,
  Phone,
  CheckCircle,
  Copy,
  MessageSquare,
  ExternalLink,
  Printer,
  Download,
  X,
  Pencil,
  Eye,
  Users,
  Search,
  Filter,
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface Props {
  bills: Bill[];
  parties: Party[];
  selectedManufacturerId?: string;
  onAddManufacturerPayment: (
    billId: string,
    payment: Omit<ManufacturerPayment, 'id'>
  ) => void;
  onAddParty?: (party: Party) => void;
  onSelectBill?: (bill: Bill) => void;
  onEditBill?: (bill: Bill) => void;
}

export const ManufacturerLedger: React.FC<Props> = ({
  bills,
  parties,
  selectedManufacturerId,
  onAddManufacturerPayment,
  onAddParty,
  onSelectBill,
  onEditBill,
}) => {
  const manufacturers = parties.filter((p) => p.type === 'manufacturer');
  const [selectedMfgId, setSelectedMfgId] = useState<string>(
    selectedManufacturerId || manufacturers[0]?.id || ''
  );

  React.useEffect(() => {
    if (selectedManufacturerId && manufacturers.some((m) => m.id === selectedManufacturerId)) {
      setSelectedMfgId(selectedManufacturerId);
    }
  }, [selectedManufacturerId, manufacturers]);

  // Transaction History Filters
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState<'all' | 'purchase' | 'payment' | 'opening'>('all');

  // Add Manufacturer Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMfgName, setNewMfgName] = useState('');
  const [newMfgShortName, setNewMfgShortName] = useState('');
  const [newMfgPhone, setNewMfgPhone] = useState('');
  const [newMfgCreditLimit, setNewMfgCreditLimit] = useState('');
  const [newMfgOpeningBal, setNewMfgOpeningBal] = useState('');
  const [newMfgOpeningType, setNewMfgOpeningType] = useState<'debit' | 'credit'>('credit');
  const [newMfgTaxType, setNewMfgTaxType] = useState<'gst' | 'non_gst'>('gst');
  const [newMfgPaymentModeType, setNewMfgPaymentModeType] = useState<'gst_bank' | 'direct_qr' | 'both'>('gst_bank');
  const [newMfgBankAccount, setNewMfgBankAccount] = useState('');
  const [newMfgIfsc, setNewMfgIfsc] = useState('');
  const [newMfgQrDetail, setNewMfgQrDetail] = useState('');
  const [showOpeningImportModal, setShowOpeningImportModal] = useState(false);

  // Payment Form Modal state
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentBillId, setPaymentBillId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('qr_code');
  const [paymentRef, setPaymentRef] = useState('');

  const selectedMfg =
    manufacturers.find((m) => m.id === selectedMfgId) || manufacturers[0];

  // Get all bills for this manufacturer
  const mfgBills = bills.filter(
    (b) =>
      b.manufacturerId === selectedMfgId ||
      b.manufacturerName.toLowerCase() === selectedMfg?.name.toLowerCase()
  );

  const selectedMfgModeType =
    selectedMfg?.paymentModeType || (selectedMfg?.taxPreference === 'non_gst' ? 'direct_qr' : 'gst_bank');
  const isDirectQr = selectedMfgModeType === 'direct_qr';
  const isHybridVendor = selectedMfgModeType === 'both';

  const openingBal = selectedMfg?.openingBalance || 0;
  const openingBalType = selectedMfg?.openingBalanceType || 'credit';

  // Critical Accounting Rule: exclude historical backfill bills from live Payables
  const liveMfgBills = mfgBills.filter((b) => !b.isHistorical);
  const totalCost = liveMfgBills.reduce((sum, b) => sum + b.totalCostAmount, 0);
  const totalPaid = liveMfgBills.reduce((sum, b) => sum + b.manufacturerPaidAmount, 0);
  const totalPayable = (openingBalType === 'credit' ? openingBal : -openingBal) + totalCost - totalPaid;

  // Build Chronological Ledger Entries
  interface LedgerEntry {
    date: string;
    type: 'purchase' | 'payment' | 'opening';
    refNo: string;
    credit: number; // Purchase Cost Billed by Mfg
    debit: number; // Payment Made to Mfg
    runningBalance: number;
    billId?: string;
    details: string;
    paymentMode?: string;
    paymentRefNo?: string;
  }

  const entries: LedgerEntry[] = [];

  // Opening balance entry
  if (openingBal > 0) {
    entries.push({
      date: '2026-04-01',
      type: 'opening',
      refNo: 'OPENING-BAL',
      credit: openingBalType === 'credit' ? openingBal : 0,
      debit: openingBalType === 'debit' ? openingBal : 0,
      runningBalance: 0,
      details: `Opening Balance B/F (${openingBalType.toUpperCase()})`,
      paymentMode: '-',
      paymentRefNo: '-',
    });
  }

  mfgBills.forEach((b) => {
    if (b.isHistorical) {
      entries.push({
        date: b.date,
        type: 'purchase',
        refNo: b.billNumber,
        credit: 0,
        debit: 0,
        runningBalance: 0,
        billId: b.id,
        details: `[Historical Backfill] Purchase Bill #${b.billNumber} (${formatCurrency(b.totalCostAmount)} · excluded from live payable)`,
        paymentMode: '-',
        paymentRefNo: 'HIST',
      });
      return;
    }

    // Add Purchase Credit
    entries.push({
      date: b.date,
      type: 'purchase',
      refNo: b.billNumber,
      credit: b.totalCostAmount,
      debit: 0,
      runningBalance: 0,
      billId: b.id,
      details: `Material Cost for Bill #${b.billNumber} (${b.items[0]?.description || 'Material'})`,
      paymentMode: '-',
      paymentRefNo: '-',
    });

    // Add Payments Debit
    b.manufacturerPayments.forEach((p) => {
      entries.push({
        date: p.date,
        type: 'payment',
        refNo: p.referenceNo || `PAY-${b.billNumber}`,
        credit: 0,
        debit: p.amount,
        runningBalance: 0,
        billId: b.id,
        details: `Paid via ${p.mode === 'qr_code' ? 'Direct QR / UPI' : 'GST Bank Account'} for ${b.billNumber}`,
        paymentMode: p.mode,
        paymentRefNo: p.referenceNo || '-',
      });
    });
  });

  // Sort by date ascending
  entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let bal = 0;
  entries.forEach((e) => {
    bal = bal + e.credit - e.debit;
    e.runningBalance = bal;
  });

  // Filter transactions for specific party history
  const filteredEntries = entries.filter((e) => {
    const q = ledgerSearchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      e.refNo.toLowerCase().includes(q) ||
      e.details.toLowerCase().includes(q) ||
      (e.paymentRefNo && e.paymentRefNo.toLowerCase().includes(q)) ||
      (e.paymentMode && e.paymentMode.toLowerCase().includes(q)) ||
      e.date.includes(q) ||
      (e.credit > 0 && e.credit.toString().includes(q)) ||
      (e.debit > 0 && e.debit.toString().includes(q));

    const matchesType =
      entryTypeFilter === 'all' || e.type === entryTypeFilter;

    const matchesStart = !startDate || e.date >= startDate;
    const matchesEnd = !endDate || e.date <= endDate;

    return matchesQuery && matchesType && matchesStart && matchesEnd;
  });

  // Quick Date Range Preset Handler
  const handleSetMfgDatePreset = (preset: 'this_month' | 'last_month' | 'this_fy' | 'all') => {
    const now = new Date();
    if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const yyyy = firstDay.getFullYear();
      const mm = String(firstDay.getMonth() + 1).padStart(2, '0');
      const dd = String(firstDay.getDate()).padStart(2, '0');
      
      const todayStr = now.toISOString().split('T')[0];
      setStartDate(`${yyyy}-${mm}-${dd}`);
      setEndDate(todayStr);
    } else if (preset === 'last_month') {
      const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(firstDayLastMonth.toISOString().split('T')[0]);
      setEndDate(lastDayLastMonth.toISOString().split('T')[0]);
    } else if (preset === 'this_fy') {
      const currentYear = now.getFullYear();
      const currentMonth = now.getMonth(); // 0 = Jan
      const fyStartYear = currentMonth >= 3 ? currentYear : currentYear - 1;
      setStartDate(`${fyStartYear}-04-01`);
      setEndDate(`${fyStartYear + 1}-03-31`);
    } else if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    }
  };

  const handleExportLedger = () => {
    const dataToExport = filteredEntries;
    if (dataToExport.length === 0) {
      alert('No transactions match the current filter criteria to export.');
      return;
    }

    const data = dataToExport.map((e) => ({
      Date: formatDate(e.date),
      'Ref / Bill #': e.refNo,
      'Transaction Type': e.type.toUpperCase(),
      Details: e.details,
      'Credit (Cost Billed INR)': e.credit || 0,
      'Debit (Paid INR)': e.debit || 0,
      'Running Balance Payable (INR)': e.runningBalance,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    const cleanName = (selectedMfg?.name || 'Manufacturer').replace(/[^a-zA-Z0-9\s]/g, '');
    const sheetName = `${cleanName.slice(0, 20)}_Ledger`;
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(
      wb,
      `${cleanName}_Filtered_Ledger_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(paymentAmount) || 0;
    if (!paymentBillId) return;

    onAddManufacturerPayment(paymentBillId, {
      date: new Date().toISOString().split('T')[0],
      amount: amt,
      mode: paymentMode,
      referenceNo: paymentRef,
    });

    setShowPaymentModal(false);
    setPaymentAmount('');
    setPaymentRef('');
  };

  const handleCreateMfgSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const id = `mfg-${Date.now()}`;
    const parsedLimit = parseFloat(newMfgCreditLimit);
    const creditLimitVal = !isNaN(parsedLimit) && parsedLimit >= 0 ? parsedLimit : undefined;

    const newMfg: Party = {
      id,
      name: newMfgName.trim() || 'Direct Factory',
      shortName: newMfgShortName.trim().toUpperCase() || undefined,
      type: 'manufacturer',
      phone: newMfgPhone.trim() || '',
      bankAccount: newMfgBankAccount.trim() || undefined,
      ifscCode: newMfgIfsc.trim().toUpperCase() || undefined,
      qrCodeDetail: newMfgQrDetail.trim() || undefined,
      paymentModeType: newMfgPaymentModeType,
      taxPreference: newMfgPaymentModeType === 'direct_qr' ? 'non_gst' : newMfgPaymentModeType === 'gst_bank' ? 'gst' : newMfgTaxType,
      preferredPaymentMode: newMfgPaymentModeType === 'direct_qr' ? 'qr_code' : 'bank_transfer',
      openingBalance: Math.max(0, parseFloat(newMfgOpeningBal) || 0),
      openingBalanceType: newMfgOpeningType,
      creditLimit: creditLimitVal,
    };

    if (onAddParty) {
      onAddParty(newMfg);
    }
    setSelectedMfgId(id);
    setShowAddModal(false);
    setNewMfgName('');
    setNewMfgShortName('');
    setNewMfgPhone('');
    setNewMfgCreditLimit('');
    setNewMfgOpeningBal('');
    setNewMfgOpeningType('credit');
    setNewMfgPaymentModeType('gst_bank');
    setNewMfgBankAccount('');
    setNewMfgIfsc('');
    setNewMfgQrDetail('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Manufacturer Selector Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
            <Factory className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Manufacturer / Supplier Ledger
            </span>
            <div className="flex items-center gap-3 mt-0.5">
              {manufacturers.length > 0 ? (
                <select
                  value={selectedMfgId}
                  onChange={(e) => setSelectedMfgId(e.target.value)}
                  className="text-lg font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1 focus:outline-none focus:ring-2 focus:ring-purple-500/20 cursor-pointer"
                >
                  {manufacturers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (
                      {m.paymentModeType === 'both'
                        ? 'Both: GST Bank + QR/Cash'
                        : m.taxPreference === 'gst'
                        ? 'GST Bank'
                        : 'Direct QR / Cash'}
                      )
                    </option>
                  ))}
                </select>
              ) : (
                <span className="text-sm font-semibold text-slate-500">No saved manufacturers yet</span>
              )}
              <button
                onClick={() => setShowAddModal(true)}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Manufacturer</span>
              </button>

              <button
                type="button"
                onClick={() => setShowOpeningImportModal(true)}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                title="Import Opening Balances (CSV/Excel)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#C87D4B]" />
                <span>Import Opening Balances</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              if (selectedMfg) {
                generateManufacturerLedgerPdf(selectedMfg, bills, filteredEntries, { startDate, endDate });
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white rounded-xl transition-colors cursor-pointer shadow-xs"
            title="Export formatted PDF statement of current filtered transaction table"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF Statement</span>
          </button>

          <button
            onClick={() => setShowPrintModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded-xl transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Preview</span>
          </button>

          <button
            onClick={handleExportLedger}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel</span>
          </button>

          {mfgBills.some((b) => b.manufacturerBalanceDue > 0) && (
            <button
              onClick={() => {
                const unpaidBill = mfgBills.find((b) => b.manufacturerBalanceDue > 0);
                if (unpaidBill) {
                  setPaymentBillId(unpaidBill.id);
                  setPaymentAmount(unpaidBill.manufacturerBalanceDue.toString());
                  setPaymentMode(isDirectQr ? 'qr_code' : 'bank_transfer');
                  setShowPaymentModal(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Record Payment to Mfg</span>
            </button>
          )}
        </div>
      </div>

      {/* Payment Channel Indicator & Summary Cards */}
      {selectedMfg && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Card 1: Channel & Direct QR Details */}
          <div
            className={`p-4 rounded-2xl border ${
              isHybridVendor
                ? 'bg-slate-50 border-slate-300 text-slate-900'
                : isDirectQr
                ? 'bg-purple-50/70 border-purple-200 text-purple-950'
                : 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider">Payment Channel</span>
              {isHybridVendor ? (
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-[#243333] text-white flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> Hybrid (GST + QR)
                </span>
              ) : isDirectQr ? (
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-purple-200 text-purple-900 flex items-center gap-1">
                  <QrCode className="w-3 h-3" /> Direct QR / Cash
                </span>
              ) : (
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> GST Bank Account
                </span>
              )}
            </div>
            <div className="mt-2 space-y-1.5 text-xs">
              <div className="font-extrabold text-sm text-slate-900 flex items-center justify-between">
                <span>{selectedMfg.name}</span>
                {selectedMfg.city && (
                  <span className="text-[10px] font-bold bg-white/80 px-2 py-0.5 rounded-md border border-slate-200">
                    📍 {selectedMfg.city}
                  </span>
                )}
              </div>

              {(isDirectQr || isHybridVendor) && (
                <div className="p-2 bg-white/90 rounded-lg border border-purple-200 mt-1 font-semibold text-purple-900 text-[11px] flex items-center justify-between gap-2">
                  <span className="truncate">
                    QR UPI: {selectedMfg.qrCodeDetail || 'Not saved yet'}
                  </span>
                  {selectedMfg.qrCodeDetail && (
                    <Copy
                      className="w-3.5 h-3.5 text-purple-600 cursor-pointer shrink-0"
                      onClick={() =>
                        navigator.clipboard.writeText(selectedMfg.qrCodeDetail || '')
                      }
                    />
                  )}
                </div>
              )}

              {(!isDirectQr || isHybridVendor) && (selectedMfg.bankAccount || selectedMfg.ifscCode) && (
                <div className="p-2 bg-white/90 rounded-lg border border-emerald-200 text-[11px] space-y-0.5">
                  <div className="font-bold text-slate-900 font-mono">
                    A/C: {selectedMfg.bankAccount || '—'}
                  </div>
                  {selectedMfg.ifscCode && (
                    <div className="text-[10px] text-emerald-800 font-mono font-semibold">
                      IFSC: {selectedMfg.ifscCode}
                    </div>
                  )}
                </div>
              )}

              {!isDirectQr && selectedMfg.gstin && (
                <div className="p-2 bg-white/90 rounded-xl border border-emerald-200 text-[11px] space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-slate-900 uppercase">GSTIN: {selectedMfg.gstin}</span>
                    <button
                      type="button"
                      onClick={() => openGSTPortalVerification(selectedMfg.gstin || '')}
                      className="text-[10px] text-emerald-800 hover:text-emerald-950 font-bold inline-flex items-center gap-0.5 cursor-pointer bg-emerald-100 px-1.5 py-0.5 rounded"
                    >
                      <ExternalLink className="w-3 h-3" /> Verify
                    </button>
                  </div>
                  {(() => {
                    const res = validateGSTIN(selectedMfg.gstin);
                    if (res.isValid) {
                      return <div className="text-[10px] text-emerald-700 font-bold">✓ {res.stateName} ({res.entityType})</div>;
                    } else {
                      return <div className="text-[10px] text-rose-600 font-bold">⚠️ {res.errorMessage}</div>;
                    }
                  })()}
                </div>
              )}

              {(selectedMfg.whatsappNumbers || selectedMfg.phone) && (
                <div className="pt-2 border-t border-purple-200/80 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span>Phone: {formatPhoneDisplay(selectedMfg.phone || selectedMfg.whatsappNumbers || '')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {getWhatsAppDirectLink(
                      selectedMfg.whatsappNumbers || selectedMfg.phone || '',
                      totalPayable > 0
                        ? `Dear ${selectedMfg.name},\n\nGreetings from *${localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP'}*!\n\nRegarding our manufacturer ledger, current balance payable to you is *${formatCurrency(totalPayable)}*.\n\nKindly share dispatch / payment settlement update.\n\nThank you!\n_${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}_`
                        : `Dear ${selectedMfg.name},\n\nGreetings from *${localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP'}*!\n\nRegarding manufacturing orders & account statement.\n\nThank you!\n_${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}_`
                    ).map((item, idx) => (
                      <a
                        key={idx}
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-emerald-700 hover:bg-emerald-600 text-white px-2.5 py-1 rounded-lg shadow-xs cursor-pointer transition-all"
                        title={`Send WhatsApp message to ${item.formattedNumber}`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-white" />
                        <span>WhatsApp ({item.formattedNumber})</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Total Purchases / Cost</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatCurrency(totalCost)}</div>
            <p className="text-[11px] text-slate-400 mt-1">{mfgBills.length} Bill Costings</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Total Paid to Mfg</span>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{formatCurrency(totalPaid)}</div>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">
              {totalCost > 0 ? `${((totalPaid / totalCost) * 100).toFixed(0)}% Cleared` : '0%'}
            </p>
          </div>

          <div
            className={`p-4 rounded-2xl border ${
              totalPayable > 0
                ? 'bg-rose-50/50 border-rose-200/80 text-rose-950'
                : 'bg-emerald-50/50 border-emerald-200/80 text-emerald-950'
            }`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider">Balance Payable</span>
            <div className="text-2xl font-extrabold mt-1">{formatCurrency(totalPayable)}</div>
            <p className="text-[11px] font-semibold mt-1">
              {totalPayable > 0 ? 'Pending Settlement' : 'Fully Settled'}
            </p>
          </div>
        </div>
      )}

      {/* Manufacturer Parties Directory & WhatsApp Shortcuts */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Users className="w-4 h-4 text-purple-600" />
              <span>Manufacturer Parties Directory ({manufacturers.length})</span>
            </h3>
            <p className="text-[11px] text-slate-500">Quick view vendor phone numbers & send pre-filled WhatsApp balance / order updates</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="py-2.5 px-4">Manufacturer / Vendor Name</th>
                <th className="py-2.5 px-4">City</th>
                <th className="py-2.5 px-4">Phone Number & WhatsApp</th>
                <th className="py-2.5 px-4 text-right">Net Payable Balance</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {manufacturers.map((mfg) => {
                const isSelected = mfg.id === selectedMfgId;
                const mfgBillsList = bills.filter(
                  (b) => !b.isHistorical && (b.manufacturerId === mfg.id || b.manufacturerName?.toLowerCase() === mfg.name.toLowerCase())
                );
                const mfgPurchases = mfgBillsList.reduce((s, b) => s + (b.totalCostAmount || 0), 0);
                const mfgPayments = mfgBillsList.reduce((s, b) => s + (b.manufacturerPaidAmount || 0), 0);
                const mfgOpening = mfg.openingBalance || 0;
                const mfgOpeningType = mfg.openingBalanceType || 'credit';
                const mfgNetPayable = (mfgOpeningType === 'credit' ? mfgOpening : -mfgOpening) + mfgPurchases - mfgPayments;
                const rawPhone = mfg.phone || mfg.whatsappNumbers || '';
                const phoneStr = formatPhoneDisplay(rawPhone);

                const mfgMsg = mfgNetPayable > 0
                  ? `Dear ${mfg.name},\n\nGreetings from *${localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP'}*!\n\nRegarding our manufacturing account, current balance payable to you is *${formatCurrency(mfgNetPayable)}*.\n\nKindly update on dispatch / order settlement status.\n\nThank you!\n_${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}_`
                  : `Dear ${mfg.name},\n\nGreetings from *${localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP'}*!\n\nRegarding manufacturing orders & account statement.\n\nThank you!\n_${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}_`;

                const waLinks = getWhatsAppDirectLink(mfg.whatsappNumbers || mfg.phone || '', mfgMsg);

                return (
                  <tr
                    key={mfg.id}
                    className={`hover:bg-slate-50/80 transition-colors ${isSelected ? 'bg-purple-50/40' : ''}`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{mfg.name}</span>
                        {mfg.shortName && (
                          <span className="text-[10px] font-extrabold bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded">
                            {mfg.shortName}
                          </span>
                        )}
                        {isSelected && (
                          <span className="text-[9px] font-extrabold bg-purple-600 text-white px-1.5 py-0.2 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">{mfg.gstin ? `GSTIN: ${mfg.gstin}` : 'Non-GST Vendor'}</div>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-700">{mfg.city ? `📍 ${mfg.city}` : '—'}</td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 flex items-center gap-1">
                          <Phone className="w-3 h-3 text-slate-400" />
                          <span>{phoneStr}</span>
                        </span>
                        {waLinks.map((item, idx) => (
                          <a
                            key={idx}
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-700 hover:bg-emerald-600 text-white px-2 py-0.5 rounded-md shadow-2xs transition-all cursor-pointer shrink-0"
                            title="Open pre-filled WhatsApp message draft"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-extrabold">
                      <span className={mfgNetPayable > 0 ? 'text-purple-700' : 'text-slate-600'}>
                        {formatCurrency(mfgNetPayable)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedMfgId(mfg.id)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-purple-700 text-white shadow-2xs'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {isSelected ? 'Viewing Ledger' : 'View Ledger'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <span>Manufacturer Party Ledger Statement</span>
              <span className="text-xs font-semibold bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-100">
                {filteredEntries.length} of {entries.length} Entries
              </span>
            </h3>
            <p className="text-xs text-slate-500">Credit = Cost Billed | Debit = Payment Made</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                if (selectedMfg) {
                  generateManufacturerLedgerPdf(selectedMfg, bills, filteredEntries, { startDate, endDate });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-purple-700 hover:bg-purple-800 text-white rounded-xl transition-colors cursor-pointer shadow-xs shrink-0"
              title="Export formatted PDF statement of current filtered transaction table"
            >
              <Download className="w-4 h-4" />
              <span>Export PDF Statement</span>
            </button>

            <button
              onClick={handleExportLedger}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-colors cursor-pointer shadow-xs shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar for Manufacturer Ledger Transactions */}
        <div className="p-3 bg-slate-50/90 border-b border-slate-200/80 space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search ref #, UTR, bill #, details, amount..."
                value={ledgerSearchQuery}
                onChange={(e) => setLedgerSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 text-slate-800 font-medium placeholder:text-slate-400"
              />
              {ledgerSearchQuery && (
                <button
                  type="button"
                  onClick={() => setLedgerSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-md cursor-pointer"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <select
                value={entryTypeFilter}
                onChange={(e) => setEntryTypeFilter(e.target.value as any)}
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20 font-bold text-slate-700"
              >
                <option value="all">All Transaction Types</option>
                <option value="purchase">Purchases / Cost (Credit)</option>
                <option value="payment">Payments Made (Debit)</option>
                <option value="opening">Opening Balance</option>
              </select>

              {(ledgerSearchQuery || startDate || endDate || entryTypeFilter !== 'all') && (
                <button
                  onClick={() => {
                    setLedgerSearchQuery('');
                    setStartDate('');
                    setEndDate('');
                    setEntryTypeFilter('all');
                  }}
                  className="px-3 py-2 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer shrink-0 font-bold flex items-center gap-1.5"
                  title="Reset All Filters"
                >
                  <X className="w-3.5 h-3.5 text-slate-500" />
                  <span>Reset All</span>
                </button>
              )}
            </div>
          </div>

          {/* Date Range Picker Component with Month & Quarter Isolators */}
          <LedgerDateRangePicker
            startDate={startDate}
            endDate={endDate}
            onDateChange={(start, end) => {
              setStartDate(start);
              setEndDate(end);
            }}
            accentColor="purple"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Ref / Bill #</th>
                <th className="py-3 px-4">Details</th>
                <th className="py-3 px-4 text-right text-purple-700">Credit (Cost Billed ₹)</th>
                <th className="py-3 px-4 text-right text-emerald-700">Debit (Paid ₹)</th>
                <th className="py-3 px-4 text-right">Balance Payable (₹)</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    No matching transactions found for this manufacturer party.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((e, idx) => {
                  const targetBill = e.billId ? bills.find((b) => b.id === e.billId) : null;
                  return (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-800">{formatDate(e.date)}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{e.refNo}</td>
                      <td className="py-3 px-4">{e.details}</td>
                      <td className="py-3 px-4 text-right font-bold text-purple-700">
                        {e.credit > 0 ? formatCurrency(e.credit) : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {e.debit > 0 ? formatCurrency(e.debit) : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-slate-900">
                        {formatCurrency(e.runningBalance)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {targetBill && (
                          <div className="flex items-center justify-end gap-1">
                            {onEditBill && (
                              <button
                                onClick={() => onEditBill(targetBill)}
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                                title="Edit Date, Number, Prices, Quantities or Costing"
                              >
                                <Pencil className="w-3 h-3 text-amber-600" />
                                <span>Edit</span>
                              </button>
                            )}
                            {onSelectBill && (
                              <button
                                onClick={() => onSelectBill(targetBill)}
                                className="p-1 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                title="View Bill Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-md w-full p-6 text-stone-800 border border-[#DFD8CC]">
            <h3 className="text-lg font-bold text-stone-900 mb-2">Record Payment to Manufacturer</h3>
            <p className="text-xs text-stone-500 mb-4">Select bill costing and enter payment reference</p>

            <form onSubmit={handlePaymentSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Bill Costing</label>
                <select
                  value={paymentBillId}
                  onChange={(e) => {
                    setPaymentBillId(e.target.value);
                    const b = mfgBills.find((mb) => mb.id === e.target.value);
                    if (b) setPaymentAmount(b.manufacturerBalanceDue.toString());
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  {mfgBills
                    .filter((b) => b.manufacturerBalanceDue > 0)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.billNumber} (Payable: {formatCurrency(b.manufacturerBalanceDue)})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount Paid (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-purple-700"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                >
                  <option value="qr_code">Direct QR Code / UPI (Paytm/GPay)</option>
                  <option value="bank_transfer">GST Bank Account Transfer</option>
                  <option value="cash">Direct Cash</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">UPI / Payment Ref #</label>
                <input
                  type="text"
                  placeholder="e.g. GPay-998811 / Bank UTR"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-medium rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Manufacturer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-md w-full p-6 text-stone-800 border border-[#DFD8CC]">
            <h3 className="text-lg font-bold text-stone-900 mb-1">+ Add New Manufacturer / Factory</h3>
            <p className="text-xs text-slate-500 mb-4">
              Create a new supplier entry in your Manufacturer Ledger.
            </p>

            <form onSubmit={handleCreateMfgSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Manufacturer / Factory Name</label>
                <input
                  type="text"
                  placeholder="e.g. Balaji Casting & Forging Pvt Ltd"
                  value={newMfgName}
                  onChange={(e) => setNewMfgName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-bold text-purple-900 mb-1">Short Name / Ledger Code</label>
                <input
                  type="text"
                  placeholder="e.g. BLJ, JP, SHREE"
                  value={newMfgShortName}
                  onChange={(e) => setNewMfgShortName(e.target.value)}
                  className="w-full px-3 py-2 bg-purple-50/50 border border-purple-200 rounded-xl font-extrabold text-purple-950 uppercase tracking-wider"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Phone Number</label>
                <input
                  type="text"
                  placeholder="e.g. +91 98900 54321"
                  value={newMfgPhone}
                  onChange={(e) => setNewMfgPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Assigned Credit Limit (₹)</span>
                  <span className="text-[10px] text-purple-700 font-extrabold">💳 Credit Limit</span>
                </label>
                <input
                  type="number"
                  step="1000"
                  placeholder="e.g. 100000 (Leave blank or 0 for no limit)"
                  value={newMfgCreditLimit}
                  onChange={(e) => setNewMfgCreditLimit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-purple-950 text-xs"
                />
                <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                  Maximum credit threshold for vendor purchases / liability.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Opening Balance (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 18500 (from Tally / Vyapar)"
                    value={newMfgOpeningBal}
                    onChange={(e) => setNewMfgOpeningBal(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dr / Cr</label>
                  <select
                    value={newMfgOpeningType}
                    onChange={(e) => setNewMfgOpeningType(e.target.value as 'debit' | 'credit')}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 text-xs cursor-pointer"
                  >
                    <option value="credit">Cr (Payable)</option>
                    <option value="debit">Dr (Advance)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block font-bold text-slate-700">Payment Type Preference</label>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setNewMfgPaymentModeType('gst_bank');
                      setNewMfgTaxType('gst');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-xl border cursor-pointer ${
                      newMfgPaymentModeType === 'gst_bank'
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    GST Bank
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMfgPaymentModeType('direct_qr');
                      setNewMfgTaxType('non_gst');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-xl border cursor-pointer ${
                      newMfgPaymentModeType === 'direct_qr'
                        ? 'bg-purple-700 text-white border-purple-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Direct QR / Cash
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNewMfgPaymentModeType('both');
                    }}
                    className={`py-2 px-1.5 text-[11px] font-bold rounded-xl border cursor-pointer ${
                      newMfgPaymentModeType === 'both'
                        ? 'bg-[#243333] text-white border-[#243333]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Both (Hybrid)
                  </button>
                </div>

                {(newMfgPaymentModeType === 'gst_bank' || newMfgPaymentModeType === 'both') && (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="GST Bank A/C #"
                      value={newMfgBankAccount}
                      onChange={(e) => setNewMfgBankAccount(e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl font-mono text-xs"
                    />
                    <input
                      type="text"
                      placeholder="IFSC Code"
                      value={newMfgIfsc}
                      onChange={(e) => setNewMfgIfsc(e.target.value.toUpperCase())}
                      className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl font-mono uppercase text-xs"
                    />
                  </div>
                )}

                {(newMfgPaymentModeType === 'direct_qr' || newMfgPaymentModeType === 'both') && (
                  <input
                    type="text"
                    placeholder="UPI / Direct QR ID (e.g. vendor@upi)"
                    value={newMfgQrDetail}
                    onChange={(e) => setNewMfgQrDetail(e.target.value)}
                    className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-medium rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-purple-700 hover:bg-purple-800 text-white font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  Save Manufacturer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manufacturer Statement Print / PDF Modal */}
      {showPrintModal && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPrintModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto"
        >
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-4xl w-full text-stone-800 border border-[#DFD8CC] my-4 flex flex-col max-h-[95vh] overflow-hidden">
            <div className="bg-[#FAF7F2] px-6 py-4 border-b border-[#DFD8CC] flex items-center justify-between no-print">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Printer className="w-5 h-5 text-purple-600" />
                  <span>Manufacturer Purchase & Payment Statement</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Official vendor ledger for {selectedMfg?.name} ({selectedMfg?.taxPreference === 'gst' ? 'GST Bank' : 'Direct QR/Cash'})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (selectedMfg) {
                      generateManufacturerLedgerPdf(selectedMfg, bills, filteredEntries, { startDate, endDate });
                    }
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Download PDF Summary</span>
                </button>
                <button
                  onClick={() => {
                    window.print();
                    notifyInvoicePrint(undefined, `Supplier statement for ${selectedMfg?.name || 'Manufacturer'} sent to printer dialog`);
                  }}
                  className="px-4 py-2 bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto bg-slate-100/80 flex-1 flex justify-center">
              <div
                id="printable-manufacturer-statement"
                className="printable-statement-sheet bg-white p-8 rounded-xl border border-slate-200 shadow-md max-w-3xl w-full text-xs font-sans text-slate-900 space-y-4"
              >
                <div className="border-b-2 border-[#243333] pb-4 flex justify-between items-start">
                  <div>
                    <h1 className="text-xl font-black text-[#243333] uppercase tracking-tight">
                      {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'JAINAM ERP'}
                    </h1>
                    <p className="text-[11px] text-slate-600 font-medium">
                      {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_subtitle')) || 'Trading & Commission Agent Statement'}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_address')) || 'Jainam Corp & Allied Services (JCA Services)'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold px-3 py-1 bg-purple-100 text-purple-950 rounded-lg uppercase">
                      MANUFACTURER LEDGER
                    </span>
                    <p className="text-[10px] text-slate-500 mt-1">Generated: {formatDate(new Date().toISOString())}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Manufacturer / Vendor:</span>
                    <strong className="text-sm font-black text-slate-900 block">{selectedMfg?.name}</strong>
                    <p className="text-slate-600 font-medium">{selectedMfg?.city || 'Gujarat Industrial Unit'}</p>
                    <p className="text-slate-600">GSTIN: {selectedMfg?.gstin || 'URP / Direct QR Vendor'}</p>
                    <p className="text-slate-600">Phone: {selectedMfg?.phone || 'N/A'}</p>
                  </div>
                  <div className="text-right flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Vendor Balance Summary:</span>
                      <p className="text-slate-700">Total Purchase Cost: <strong>{formatCurrency(totalCost)}</strong></p>
                      <p className="text-slate-700">Total Remitted / Paid: <strong>{formatCurrency(totalPaid)}</strong></p>
                    </div>
                    <div className="pt-2 border-t border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Net Balance Payable:</span>
                      <span className={`text-base font-black ${totalPayable > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {formatCurrency(totalPayable)} {totalPayable > 0 ? '(Cr - Payable)' : '(Cleared)'}
                      </span>
                    </div>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                  <thead>
                    <tr className="bg-stone-800 text-white font-extrabold uppercase text-[10px]">
                      <th className="p-2 border border-stone-700">Date</th>
                      <th className="p-2 border border-stone-700">Ref / Bill</th>
                      <th className="p-2 border border-stone-700">Particulars / Items</th>
                      <th className="p-2 border border-stone-700 text-right">Purchase (Cr ₹)</th>
                      <th className="p-2 border border-stone-700 text-right">Paid (Dr ₹)</th>
                      <th className="p-2 border border-stone-700 text-right">Payable Bal (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mfgBills.map((bill, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        <td className="p-2 border border-slate-300 font-mono font-bold whitespace-nowrap">{formatDate(bill.date)}</td>
                        <td className="p-2 border border-slate-300 font-mono font-bold text-purple-900">{bill.billNumber}</td>
                        <td className="p-2 border border-slate-300 text-slate-800">
                          {bill.items.map(i => i.description).filter(Boolean).join(', ') || 'Polythene Material Order'}
                        </td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-bold text-purple-900">
                          {formatCurrency(bill.totalCostAmount)}
                        </td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-bold text-emerald-900">
                          {formatCurrency(bill.manufacturerPaidAmount)}
                        </td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-black text-slate-900">
                          {formatCurrency(bill.manufacturerBalanceDue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="pt-4 border-t border-slate-300 flex justify-between items-end text-[10px] text-slate-600">
                  <div>
                    <p className="font-bold text-slate-800 uppercase">Verification Notice:</p>
                    <p>Accounts reconciled as per {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'Jainam ERP'} Trading Records.</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-800 mb-6">
                      For {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'JAINAM ERP'}
                    </p>
                    <p className="border-t border-slate-400 pt-1">Authorized Signatory</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <OpeningBalanceImportModal
        isOpen={showOpeningImportModal}
        onClose={() => setShowOpeningImportModal(false)}
        existingParties={parties}
        defaultType="manufacturer"
        onImportParties={(list) => {
          list.forEach((p) => onAddParty?.(p));
        }}
      />
    </div>
  );
};
