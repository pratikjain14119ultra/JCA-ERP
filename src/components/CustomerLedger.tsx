import React, { useState } from 'react';
import { Bill, Party, CustomerPayment, PaymentMode } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { validateGSTIN, openGSTPortalVerification } from '../utils/gstValidator';
import { formatPhoneDisplay, getWhatsAppDirectLink } from '../utils/phoneUtils';
import { generateCustomerLedgerPdf } from '../utils/pdfGenerator';
import { notifyInvoicePrint } from './ChangesSavedToast';
import { LedgerDateRangePicker } from './LedgerDateRangePicker';
import { getGlobalBankDetails } from '../hooks/usePrintSettings';
import { OpeningBalanceImportModal } from './OpeningBalanceImportModal';
import {
  Users,
  Search,
  Plus,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  Building2,
  MessageSquare,
  ShieldCheck,
  ExternalLink,
  Printer,
  Download,
  X,
  FileText,
  Pencil,
  Eye,
  Landmark,
  RefreshCw,
  Link,
  Check,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  History,
  TrendingUp,
  TrendingDown,
  Calendar,
  Filter,
  CreditCard,
  ReceiptIndianRupee,
  RotateCcw,
  Zap,
  Banknote,
  ChevronUp,
  ChevronDown,
  IndianRupee,
  Send,
} from 'lucide-react';

import * as XLSX from 'xlsx';
import { ScheduleReminderModal } from './ScheduleReminderModal';
import { ScheduledRemindersListModal } from './ScheduledRemindersListModal';
import { getScheduledReminders, getDueReminders } from '../utils/reminderStorage';


interface Props {
  bills: Bill[];
  parties: Party[];
  selectedCustomerId?: string;
  onAddCustomerPayment: (billId: string, payment: Omit<CustomerPayment, 'id'>) => void;
  onAddParty?: (party: Party) => void;
  onSelectBill?: (bill: Bill) => void;
  onEditBill?: (bill: Bill) => void;
}

export const CustomerLedger: React.FC<Props> = ({
  bills,
  parties,
  selectedCustomerId,
  onAddCustomerPayment,
  onAddParty,
  onSelectBill,
  onEditBill,
}) => {
  const customers = parties.filter((p) => p.type === 'customer');
  const [selectedCustId, setSelectedCustId] = useState<string>(selectedCustomerId || customers[0]?.id || '');

  React.useEffect(() => {
    if (selectedCustomerId && customers.some((c) => c.id === selectedCustomerId)) {
      setSelectedCustId(selectedCustomerId);
    }
  }, [selectedCustomerId, customers]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCityFilter, setSelectedCityFilter] = useState<string>('all');
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Transaction History Filters
  const [ledgerSearchQuery, setLedgerSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState<'all' | 'invoice' | 'receipt' | 'opening'>('all');

  // Add / Edit Customer Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingParty, setEditingParty] = useState<Party | null>(null);
  const [newCustName, setNewCustName] = useState('');
  const [newCustCity, setNewCustCity] = useState('Valsad');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustWhatsapp, setNewCustWhatsapp] = useState('');
  const [newCustGstin, setNewCustGstin] = useState('');
  const [newCustTaxType, setNewCustTaxType] = useState<'gst' | 'non_gst'>('gst');
  const [newCustCreditLimit, setNewCustCreditLimit] = useState('');
  const [newCustOpeningBal, setNewCustOpeningBal] = useState('');
  const [newCustOpeningType, setNewCustOpeningType] = useState<'debit' | 'credit'>('debit');
  const [showOpeningImportModal, setShowOpeningImportModal] = useState(false);

  const handleOpenEditCustomerModal = (cust: Party) => {
    setEditingParty(cust);
    setNewCustName(cust.name || '');
    setNewCustCity(cust.city || 'Valsad');
    setNewCustAddress(cust.address || '');
    setNewCustEmail(cust.email || '');
    setNewCustPhone(cust.phone || '');
    setNewCustWhatsapp(cust.whatsappNumbers || cust.phone || '');
    setNewCustGstin(cust.gstin || '');
    setNewCustTaxType(cust.taxPreference || 'gst');
    setNewCustCreditLimit(cust.creditLimit !== undefined ? cust.creditLimit.toString() : '');
    setNewCustOpeningBal(cust.openingBalance !== undefined ? cust.openingBalance.toString() : '');
    setNewCustOpeningType(cust.openingBalanceType || 'debit');
    setShowAddModal(true);
  };

  const handleOpenAddCustomerModal = () => {
    setEditingParty(null);
    setNewCustName('');
    setNewCustCity('Valsad');
    setNewCustAddress('');
    setNewCustEmail('');
    setNewCustPhone('');
    setNewCustWhatsapp('');
    setNewCustGstin('');
    setNewCustTaxType('gst');
    setNewCustCreditLimit('');
    setNewCustOpeningBal('');
    setNewCustOpeningType('debit');
    setShowAddModal(true);
  };

  // Available Cities
  const availableCities = Array.from(
    new Set([
      ...customers.map((c) => c.city).filter(Boolean),
      ...bills.map((b) => b.customerCity).filter(Boolean),
      'Valsad', 'Vyara', 'Chikhli', 'Navsari', 'Silvassa', 'Bilimora', 'Buhari', 'Kamrej'
    ])
  ) as string[];

  // Filtered customer list for dropdown
  const filteredCustomers = customers.filter((c) => {
    if (selectedCityFilter === 'all') return true;
    return (c.city || '').toLowerCase() === selectedCityFilter.toLowerCase();
  });

  // Schedule WhatsApp Payment Reminder State
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [scheduleModalBillId, setScheduleModalBillId] = useState('');
  const [isRemindersListOpen, setIsRemindersListOpen] = useState(false);
  const [scheduledRemindersCount, setScheduledRemindersCount] = useState(() => getScheduledReminders().length);
  const [dueRemindersCount, setDueRemindersCount] = useState(() => getDueReminders().length);

  const refreshRemindersState = () => {
    setScheduledRemindersCount(getScheduledReminders().length);
    setDueRemindersCount(getDueReminders().length);
  };

  // Payment Form Modal state
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentBillId, setPaymentBillId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('bank_transfer');
  const [paymentRef, setPaymentRef] = useState('');

  // Bank Sync Modal state & scanning engine
  const [showBankSyncModal, setShowBankSyncModal] = useState(false);
  const [bankSearchQuery, setBankSearchQuery] = useState('');
  const [linkedTxIds, setLinkedTxIds] = useState<string[]>([]);
  const [txBillOverrides, setTxBillOverrides] = useState<Record<string, string>>({});
  const [pastedBankText, setPastedBankText] = useState('');
  const [showPasteArea, setShowPasteArea] = useState(false);

  // Floating Quick Pay State & Functions
  const [isQuickPayOpen, setIsQuickPayOpen] = useState(false);
  const [quickPayMode, setQuickPayMode] = useState<PaymentMode>('cash');
  const [quickPaySuccessToast, setQuickPaySuccessToast] = useState<string | null>(null);
  const [quickPayScope, setQuickPayScope] = useState<'current' | 'all'>('current');

  const handleQuickPayBill = (bill: Bill, mode: PaymentMode = quickPayMode) => {
    if (!bill || bill.customerBalanceDue <= 0) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const refNo =
      mode === 'cash'
        ? `CASH-${Date.now().toString().slice(-6)}`
        : mode === 'qr_code'
        ? `UPI-${Date.now().toString().slice(-6)}`
        : `BANK-${Date.now().toString().slice(-6)}`;

    onAddCustomerPayment(bill.id, {
      date: todayStr,
      amount: bill.customerBalanceDue,
      mode: mode,
      referenceNo: refNo,
      notes: `Instant Quick Pay (${mode.replace('_', ' ').toUpperCase()}) Received on ${todayStr}`,
    });

    const modeLabel =
      mode === 'cash'
        ? 'Cash Received'
        : mode === 'qr_code'
        ? 'UPI / QR Received'
        : 'Bank Payment Received';

    setQuickPaySuccessToast(
      `✓ ${modeLabel} for Bill #${bill.billNumber} (${formatCurrency(bill.customerBalanceDue)}) recorded!`
    );

    setTimeout(() => {
      setQuickPaySuccessToast(null);
    }, 3500);
  };

  const handleQuickPayAll = (billsToPay: Bill[]) => {
    const unpaid = billsToPay.filter((b) => b.customerBalanceDue > 0);
    if (unpaid.length === 0) return;

    const todayStr = new Date().toISOString().split('T')[0];
    let totalPaid = 0;

    unpaid.forEach((b, idx) => {
      totalPaid += b.customerBalanceDue;
      onAddCustomerPayment(b.id, {
        date: todayStr,
        amount: b.customerBalanceDue,
        mode: quickPayMode,
        referenceNo: `QUICK-${quickPayMode.toUpperCase()}-${Date.now().toString().slice(-4)}-${idx}`,
        notes: `Batch Quick Pay (${quickPayMode.toUpperCase()}) Received on ${todayStr}`,
      });
    });

    setQuickPaySuccessToast(
      `✓ Marked ${unpaid.length} bill(s) as ${quickPayMode.replace('_', ' ').toUpperCase()} Received (Total ${formatCurrency(totalPaid)})!`
    );

    setTimeout(() => {
      setQuickPaySuccessToast(null);
    }, 4000);
  };

  // Interface for Bank Transaction
  interface BankTransaction {
    id: string;
    date: string;
    narration: string;
    amount: number;
    utr: string;
    mode: PaymentMode;
    matchedCustomer?: Party;
    matchedBills: Bill[];
    suggestedBillId?: string;
  }

  // Compute scanned bank feed transactions
  const bankTransactions = React.useMemo(() => {
    const txList: BankTransaction[] = [];

    // 1. Generate realistic incoming bank credits for customers with unpaid bills
    const unpaidBills = bills.filter((b) => b.customerBalanceDue > 0);

    unpaidBills.forEach((b, index) => {
      const cust = customers.find(
        (c) => c.id === b.customerId || c.name.toLowerCase() === b.customerName.toLowerCase()
      );

      const custNameClean = (cust?.name || b.customerName).toUpperCase();
      const cityClean = (cust?.city || b.customerCity || '').toUpperCase();

      txList.push({
        id: `btx-gen-${b.id}-${index}`,
        date: new Date().toISOString().split('T')[0],
        narration: `NEFT-CR-N32080${index + 1}-${custNameClean}${cityClean ? `-${cityClean}` : ''}-INV#${b.billNumber}`,
        amount: b.customerBalanceDue,
        utr: `NEFT-2026080${index + 1}-982${100 + index}`,
        mode: 'bank_transfer',
        matchedCustomer: cust || ({ id: b.customerId, name: b.customerName, type: 'customer' } as Party),
        matchedBills: [b],
        suggestedBillId: b.id,
      });
    });

    // 2. Parse pasted text if any (e.g. pasted SMS or statement)
    if (pastedBankText.trim()) {
      const lines = pastedBankText.split('\n').filter((l) => l.trim().length > 0);
      lines.forEach((line, idx) => {
        const lineUpper = line.toUpperCase();
        const matched = customers.find(
          (c) =>
            lineUpper.includes(c.name.toUpperCase()) ||
            c.name.split(' ').some((w) => w.length > 3 && lineUpper.includes(w.toUpperCase()))
        );

        const amountMatch = line.match(/(?:Rs\.?|INR|₹|\s)([\d,]+(?:\.\d{2})?)/i);
        const parsedAmt = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : 10000;

        const refMatch = line.match(/(?:Ref|UTR|Txn|ID)[:\s]*([A-Z0-9]+)/i);
        const extractedRef = refMatch ? refMatch[1] : `SMS-${Date.now()}-${idx}`;

        const custUnpaidBills = matched
          ? bills.filter(
              (b) =>
                (b.customerId === matched.id || b.customerName.toLowerCase() === matched.name.toLowerCase()) &&
                b.customerBalanceDue > 0
            )
          : [];

        txList.unshift({
          id: `btx-paste-${idx}`,
          date: new Date().toISOString().split('T')[0],
          narration: `[Pasted Text] ${line.trim()}`,
          amount: parsedAmt,
          utr: extractedRef,
          mode: lineUpper.includes('UPI') ? 'qr_code' : 'bank_transfer',
          matchedCustomer: matched,
          matchedBills: custUnpaidBills,
          suggestedBillId: custUnpaidBills[0]?.id,
        });
      });
    }

    return txList;
  }, [bills, customers, pastedBankText]);

  // Filter bank transactions by search query
  const filteredBankTx = bankTransactions.filter((tx) => {
    if (!bankSearchQuery.trim()) return true;
    const q = bankSearchQuery.toLowerCase();
    return (
      tx.narration.toLowerCase().includes(q) ||
      tx.utr.toLowerCase().includes(q) ||
      tx.amount.toString().includes(q) ||
      (tx.matchedCustomer?.name || '').toLowerCase().includes(q)
    );
  });

  const handleLinkBankTx = (tx: BankTransaction) => {
    const targetBillId = txBillOverrides[tx.id] || tx.suggestedBillId || tx.matchedBills[0]?.id;
    if (!targetBillId) {
      alert('Please select an outstanding bill to link this transaction to.');
      return;
    }

    onAddCustomerPayment(targetBillId, {
      date: tx.date,
      amount: tx.amount,
      mode: tx.mode,
      referenceNo: tx.utr,
      notes: `Bank Sync: ${tx.narration}`,
    });

    setLinkedTxIds((prev) => [...prev, tx.id]);
  };

  const handleLinkAllMatched = () => {
    let count = 0;
    filteredBankTx.forEach((tx) => {
      if (!linkedTxIds.includes(tx.id)) {
        const targetBillId = txBillOverrides[tx.id] || tx.suggestedBillId || tx.matchedBills[0]?.id;
        if (targetBillId) {
          onAddCustomerPayment(targetBillId, {
            date: tx.date,
            amount: tx.amount,
            mode: tx.mode,
            referenceNo: tx.utr,
            notes: `Bank Sync Auto-Match: ${tx.narration}`,
          });
          setLinkedTxIds((prev) => [...prev, tx.id]);
          count++;
        }
      }
    });

    if (count > 0) {
      alert(`Successfully linked ${count} matched bank transaction(s) to customer bills!`);
    } else {
      alert('No unlinked matched transactions available to link.');
    }
  };

  const selectedCustomer = customers.find((c) => c.id === selectedCustId) || customers[0];

  // Get all bills belonging to this customer
  const custBills = bills.filter(
    (b) =>
      b.customerId === selectedCustId ||
      b.customerName.toLowerCase() === selectedCustomer?.name.toLowerCase()
  );

  const unpaidCustomerBills = custBills.filter((b) => !b.isHistorical && b.customerBalanceDue > 0);
  const allUnpaidBills = bills.filter((b) => !b.isHistorical && b.customerBalanceDue > 0);

  const openingBal = selectedCustomer?.openingBalance || 0;
  const openingBalType = selectedCustomer?.openingBalanceType || 'debit';

  // Critical Accounting Rule: exclude historical backfill bills from live Receivables/Balance
  const liveCustBills = custBills.filter((b) => !b.isHistorical);
  const totalBilled = liveCustBills.reduce((sum, b) => sum + b.totalSaleAmount, 0);
  const totalReceived = liveCustBills.reduce((sum, b) => sum + b.customerPaidAmount, 0);
  const totalBalanceDue = (openingBalType === 'debit' ? openingBal : -openingBal) + totalBilled - totalReceived;
  const overdueCount = liveCustBills.filter((b) => b.customerPaymentStatus === 'overdue').length;

  // Build Chronological Ledger Entries
  interface LedgerEntry {
    date: string;
    type: 'invoice' | 'receipt' | 'opening';
    refNo: string;
    debit: number; // Invoice Sale Amount
    credit: number; // Payment Received
    runningBalance: number;
    billId?: string;
    details: string;
    paymentMode?: string;
    paymentRefNo?: string;
  }

  const entries: LedgerEntry[] = [];

  // Push Opening Balance entry if present
  if (openingBal > 0) {
    entries.push({
      date: '2026-04-01', // Start of financial year
      type: 'opening',
      refNo: 'OPENING-BAL',
      debit: openingBalType === 'debit' ? openingBal : 0,
      credit: openingBalType === 'credit' ? openingBal : 0,
      runningBalance: 0,
      details: `Opening Balance B/F (${openingBalType.toUpperCase()})`,
      paymentMode: '-',
      paymentRefNo: '-',
    });
  }

  custBills.forEach((b) => {
    if (b.isHistorical) {
      // Historical backfill bills stay visible & searchable without affecting live running balance
      entries.push({
        date: b.date,
        type: 'invoice',
        refNo: b.billNumber,
        debit: 0,
        credit: 0,
        runningBalance: 0,
        billId: b.id,
        details: `[Historical Backfill] Sales Bill #${b.billNumber} (${formatCurrency(b.totalSaleAmount)} · excluded from live balance)`,
        paymentMode: '-',
        paymentRefNo: 'HIST',
      });
      return;
    }

    // Add Invoice Debit
    entries.push({
      date: b.date,
      type: 'invoice',
      refNo: b.billNumber,
      debit: b.totalSaleAmount,
      credit: 0,
      runningBalance: 0,
      billId: b.id,
      details: `Sales Bill #${b.billNumber} (${b.items[0]?.description || 'Material'})`,
      paymentMode: '-',
      paymentRefNo: '-',
    });

    // Add Receipts Credit
    b.customerPayments.forEach((p) => {
      entries.push({
        date: p.date,
        type: 'receipt',
        refNo: p.referenceNo || `RCPT-${b.billNumber}`,
        debit: 0,
        credit: p.amount,
        runningBalance: 0,
        billId: b.id,
        details: `Payment Received via ${(p.mode || 'bank_transfer').replace('_', ' ').toUpperCase()} for Bill #${b.billNumber}`,
        paymentMode: (p.mode || 'bank_transfer').replace('_', ' ').toUpperCase(),
        paymentRefNo: p.referenceNo || '-',
      });
    });
  });

  // Sort by date ascending and calculate running balance
  entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  let bal = 0;
  entries.forEach((e) => {
    bal = bal + e.debit - e.credit;
    e.runningBalance = bal;
  });

  // Last 5 Transactions for Recent Engagement Timeline
  const last5Transactions = React.useMemo(() => {
    return [...entries]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 5);
  }, [entries]);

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
      (e.debit > 0 && e.debit.toString().includes(q)) ||
      (e.credit > 0 && e.credit.toString().includes(q));

    const matchesType =
      entryTypeFilter === 'all' || e.type === entryTypeFilter;

    const matchesStart = !startDate || e.date >= startDate;
    const matchesEnd = !endDate || e.date <= endDate;

    return matchesQuery && matchesType && matchesStart && matchesEnd;
  });

  // Date Range Summary Metrics for Customer Ledger Header
  const filteredTotalSales = React.useMemo(() => {
    return filteredEntries
      .filter((e) => e.type === 'invoice')
      .reduce((sum, e) => sum + e.debit, 0);
  }, [filteredEntries]);

  const filteredTotalReceived = React.useMemo(() => {
    return filteredEntries
      .filter((e) => e.type === 'receipt')
      .reduce((sum, e) => sum + e.credit, 0);
  }, [filteredEntries]);

  const filteredOutstandingBalance = React.useMemo(() => {
    const totalDebits = filteredEntries.reduce((sum, e) => sum + e.debit, 0);
    const totalCredits = filteredEntries.reduce((sum, e) => sum + e.credit, 0);
    return totalDebits - totalCredits;
  }, [filteredEntries]);

  // Quick Date Range Preset Handler
  const handleSetCustomerDatePreset = (preset: 'this_month' | 'last_month' | 'this_fy' | 'all') => {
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

  // Export Selected Customer Full Transaction History to CSV
  const handleExportCSV = () => {
    if (!selectedCustomer) {
      alert('No customer selected to export.');
      return;
    }

    const dataToExport = entries; // Full transaction history for the selected customer

    if (dataToExport.length === 0) {
      alert('No transaction history found for the selected customer.');
      return;
    }

    const customerName = selectedCustomer.name || 'Customer';
    const city = selectedCustomer.city || '';
    const phone = selectedCustomer.phone || selectedCustomer.whatsappNumbers || '';
    const gstin = selectedCustomer.gstin || 'N/A';

    let csv = `\uFEFF`; // UTF-8 BOM for Excel / spreadsheet viewer compatibility
    csv += `CUSTOMER TRANSACTION HISTORY & STATEMENT OF ACCOUNT\n`;
    csv += `Customer Name,"${customerName.replace(/"/g, '""')}"\n`;
    csv += `City,"${city.replace(/"/g, '""')}"\n`;
    csv += `Phone / Contact,"${phone.replace(/"/g, '""')}"\n`;
    csv += `GSTIN,"${gstin.replace(/"/g, '""')}"\n`;
    csv += `Export Date,${new Date().toLocaleDateString('en-IN')}\n`;
    csv += `Total Billed (INR),${totalBilled.toFixed(2)}\n`;
    csv += `Total Received (INR),${totalReceived.toFixed(2)}\n`;
    csv += `Net Balance Due (INR),${totalBalanceDue.toFixed(2)}\n\n`;

    // Transaction History Table Header
    csv += `Transaction Date,Type,Bill / Ref Number,Details,Payment Mode,Payment / Txn Reference No,Debit Billed (INR),Credit Received (INR),Running Balance Due (INR)\n`;

    dataToExport.forEach((e) => {
      const formattedDate = formatDate(e.date);
      const typeLabel = e.type === 'invoice' ? 'INVOICE' : e.type === 'receipt' ? 'PAYMENT RECEIPT' : 'OPENING BALANCE';
      const ref = (e.refNo || '').replace(/"/g, '""');
      const details = (e.details || '').replace(/"/g, '""');
      const payMode = (e.paymentMode || '-').replace(/"/g, '""');
      const payRef = (e.paymentRefNo || (e.type === 'receipt' ? e.refNo : '-') || '-').replace(/"/g, '""');
      const debitVal = (e.debit || 0).toFixed(2);
      const creditVal = (e.credit || 0).toFixed(2);
      const balVal = (e.runningBalance || 0).toFixed(2);

      csv += `"${formattedDate}","${typeLabel}","${ref}","${details}","${payMode}","${payRef}",${debitVal},${creditVal},${balVal}\n`;
    });

    // Dedicated Payments Received Breakdown Section
    const allPayments: {
      paymentDate: string;
      billNumber: string;
      amount: number;
      mode: string;
      referenceNo: string;
      notes: string;
    }[] = [];

    custBills.forEach((b) => {
      b.customerPayments.forEach((p) => {
        allPayments.push({
          paymentDate: p.date,
          billNumber: b.billNumber,
          amount: p.amount,
          mode: p.mode ? p.mode.replace('_', ' ').toUpperCase() : 'N/A',
          referenceNo: p.referenceNo || 'N/A',
          notes: p.notes || '-',
        });
      });
    });

    if (allPayments.length > 0) {
      csv += `\n\n--- PAYMENTS RECEIVED BREAKDOWN ---\n`;
      csv += `Payment Date,Bill Number,Payment Amount (INR),Payment Mode,Reference / UTR Number,Notes\n`;

      allPayments.sort((a, b) => new Date(a.paymentDate).getTime() - new Date(b.paymentDate).getTime());

      allPayments.forEach((p) => {
        csv += `"${formatDate(p.paymentDate)}","${p.billNumber.replace(/"/g, '""')}",${p.amount.toFixed(2)},"${p.mode}","${p.referenceNo.replace(/"/g, '""')}","${p.notes.replace(/"/g, '""')}"\n`;
      });
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanFileName = customerName.replace(/[^a-zA-Z0-9]/g, '_');
    link.setAttribute('download', `${cleanFileName}_Full_Ledger_History_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Export Filtered Ledger to Excel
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
      'Payment Mode': e.paymentMode || '-',
      'Reference / UTR #': e.paymentRefNo || e.refNo || '-',
      'Debit (Billed INR)': e.debit || 0,
      'Credit (Paid INR)': e.credit || 0,
      'Running Balance Due (INR)': e.runningBalance,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    const cleanName = (selectedCustomer?.name || 'Customer').replace(/[^a-zA-Z0-9\s]/g, '');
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

    onAddCustomerPayment(paymentBillId, {
      date: new Date().toISOString().split('T')[0],
      amount: amt,
      mode: paymentMode,
      referenceNo: paymentRef,
    });

    setShowPaymentModal(false);
    setPaymentAmount('');
    setPaymentRef('');
  };

  const handleCreateCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const id = editingParty ? editingParty.id : `cust-${Date.now()}`;
    const parsedLimit = parseFloat(newCustCreditLimit);
    const creditLimitVal = !isNaN(parsedLimit) && parsedLimit >= 0 ? parsedLimit : undefined;

    const newCustomer: Party = {
      ...(editingParty || {}),
      id,
      name: newCustName.trim() || 'General Customer',
      type: 'customer',
      city: newCustCity.trim() || 'Valsad',
      address: newCustAddress.trim(),
      email: newCustEmail.trim(),
      phone: newCustPhone.trim() || '+91 90000 00000',
      whatsappNumbers: newCustWhatsapp.trim() || newCustPhone.trim(),
      gstin: newCustGstin.trim().toUpperCase(),
      taxPreference: newCustTaxType,
      preferredPaymentMode: editingParty?.preferredPaymentMode || 'bank_transfer',
      openingBalance: Math.max(0, parseFloat(newCustOpeningBal) || 0),
      openingBalanceType: newCustOpeningType,
      creditLimit: creditLimitVal,
    };

    if (onAddParty) {
      onAddParty(newCustomer);
    }
    setSelectedCustId(id);
    setShowAddModal(false);
    setEditingParty(null);
    setNewCustName('');
    setNewCustAddress('');
    setNewCustEmail('');
    setNewCustPhone('');
    setNewCustWhatsapp('');
    setNewCustGstin('');
    setNewCustCreditLimit('');
    setNewCustOpeningBal('');
    setNewCustOpeningType('debit');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Customer Selector Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Client Party Ledger</span>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 mt-1">
              {/* City Filter */}
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedCityFilter}
                  onChange={(e) => {
                    const city = e.target.value;
                    setSelectedCityFilter(city);
                    const matchingCust = customers.find(
                      (c) => city === 'all' || (c.city || '').toLowerCase() === city.toLowerCase()
                    );
                    if (matchingCust) setSelectedCustId(matchingCust.id);
                  }}
                  className="text-xs font-extrabold text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-xl px-2.5 py-1 focus:outline-none cursor-pointer"
                >
                  <option value="all">📍 All Cities ({customers.length} Accounts)</option>
                  {availableCities.map((city) => {
                    const count = customers.filter(
                      (c) => (c.city || '').toLowerCase() === city.toLowerCase()
                    ).length;
                    return (
                      <option key={city} value={city}>
                        📍 {city} ({count} Accounts)
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Customer Selector */}
              {filteredCustomers.length > 0 ? (
                <div className="flex items-center gap-2">
                  <select
                    value={selectedCustId}
                    onChange={(e) => setSelectedCustId(e.target.value)}
                    className="text-base font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 cursor-pointer"
                  >
                    {filteredCustomers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.city ? `(${c.city})` : ''}
                      </option>
                    ))}
                  </select>
                  {selectedCustomer?.city && (
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold bg-indigo-600 text-white px-2.5 py-1 rounded-lg shadow-xs">
                      📍 {selectedCustomer.city}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-1 rounded-lg">
                  No accounts in {selectedCityFilter}
                </span>
              )}

              <button
                onClick={handleOpenAddCustomerModal}
                className="inline-flex items-center gap-1 px-3 py-1 text-xs font-bold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Customer</span>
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
            onClick={() => setShowBankSyncModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-xl transition-all cursor-pointer shadow-xs hover:shadow-sm"
            title="Scan recent bank transactions for matching customer names and auto-link payments"
          >
            <Landmark className="w-4 h-4" />
            <span>Sync from Bank</span>
          </button>

          <button
            onClick={() => setShowPrintModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-black bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-xl transition-all cursor-pointer shadow-sm border border-indigo-500/30"
            title="Generate printable A4 account statement for the selected customer, showing a history of bills and payments"
          >
            <Printer className="w-4 h-4 text-indigo-200" />
            <span>Print A4 Statement</span>
          </button>

          <button
            onClick={() => {
              if (selectedCustomer) {
                generateCustomerLedgerPdf(selectedCustomer, bills, filteredEntries, { startDate, endDate });
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-colors cursor-pointer shadow-xs"
            title="Export formatted PDF statement of current filtered ledger"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-teal-600 hover:bg-teal-700 text-white rounded-xl transition-colors cursor-pointer shadow-xs"
            title="Download CSV file of selected customer's full transaction history"
          >
            <FileText className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            onClick={handleExportLedger}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Export Excel</span>
          </button>

          {custBills.some((b) => b.customerBalanceDue > 0) && (
            <button
              onClick={() => {
                const unpaidBill = custBills.find((b) => b.customerBalanceDue > 0);
                if (unpaidBill) {
                  setPaymentBillId(unpaidBill.id);
                  setPaymentAmount(unpaidBill.customerBalanceDue.toString());
                  setShowPaymentModal(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors shadow-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Record Payment Receipt</span>
            </button>
          )}
        </div>
      </div>

      {/* Due Reminders Banner */}
      {dueRemindersCount > 0 && (
        <div className="bg-amber-50 border border-amber-300 p-3 rounded-2xl flex items-center justify-between shadow-xs text-amber-950">
          <div className="flex items-center gap-2.5 text-xs">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shrink-0 animate-pulse">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <span className="font-extrabold text-sm block">
                {dueRemindersCount} Scheduled WhatsApp Payment Reminder(s) Due Today!
              </span>
              <span className="text-[11px] text-amber-800">
                Pre-scheduled payment notices are ready to be dispatched via WhatsApp to outstanding customers.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsRemindersListOpen(true)}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs rounded-xl transition-colors cursor-pointer shadow-2xs shrink-0 flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Open & Send Due Reminders</span>
          </button>
        </div>
      )}

      {/* Customer Contact & Summary Cards */}
      {selectedCustomer && (

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Customer Details & GST Info</span>
              <button
                type="button"
                onClick={() => handleOpenEditCustomerModal(selectedCustomer)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2 py-0.5 rounded-md transition-colors cursor-pointer"
                title="Edit customer details & credit limit"
              >
                <Pencil className="w-3 h-3" />
                <span>Edit</span>
              </button>
            </div>
            <div className="mt-2 space-y-1.5 text-xs text-slate-700">
              <div className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5 flex-wrap">
                <span>{selectedCustomer.name}</span>
                {selectedCustomer.city && (
                  <span className="text-[10px] font-extrabold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-md">
                    📍 {selectedCustomer.city}
                  </span>
                )}
              </div>

              {selectedCustomer.address && (
                <div className="text-[11px] text-slate-600 font-medium leading-relaxed">
                  🏢 {selectedCustomer.address}
                </div>
              )}

              {selectedCustomer.gstin ? (
                <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 text-[11px] space-y-1">
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1 text-slate-800">
                      <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      GSTIN: <span className="text-indigo-900 uppercase font-extrabold">{selectedCustomer.gstin}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => openGSTPortalVerification(selectedCustomer.gstin || '')}
                      className="text-[10px] text-indigo-600 hover:text-indigo-800 font-bold inline-flex items-center gap-0.5 cursor-pointer bg-indigo-50 px-1.5 py-0.5 rounded"
                      title="Cross-check on Govt GST Portal"
                    >
                      <ExternalLink className="w-3 h-3" /> Verify
                    </button>
                  </div>
                  {(() => {
                    const res = validateGSTIN(selectedCustomer.gstin);
                    if (res.isValid) {
                      return (
                        <div className="text-[10px] font-bold text-emerald-700 flex items-center justify-between">
                          <span>✓ {res.stateName} | {res.entityType}</span>
                        </div>
                      );
                    } else {
                      return <div className="text-[10px] font-bold text-rose-600">⚠️ {res.errorMessage}</div>;
                    }
                  })()}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 font-medium italic">No GSTIN registered (Non-GST / Retail)</div>
              )}

              {selectedCustomer.email && (
                <div className="text-[11px] text-indigo-600 font-medium truncate">
                  ✉️ {selectedCustomer.email}
                </div>
              )}

              {(selectedCustomer.whatsappNumbers || selectedCustomer.phone) && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
                    <span>Phone: {formatPhoneDisplay(selectedCustomer.phone || selectedCustomer.whatsappNumbers || '')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {getWhatsAppDirectLink(
                      selectedCustomer.whatsappNumbers || selectedCustomer.phone || '',
                      (() => {
                        const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
                        const bank = getGlobalBankDetails();
                        const bankLines = [
                          bank.bankName ? `• Bank Name: ${bank.bankName}` : '',
                          bank.accountHolderName ? `• Account Name: ${bank.accountHolderName}` : '',
                          bank.accountNumber ? `• Account No: ${bank.accountNumber}` : '',
                          bank.ifscCode ? `• IFSC Code: ${bank.ifscCode}` : '',
                          bank.upiId ? `• UPI ID: ${bank.upiId}` : '',
                        ].filter(Boolean);
                        const bankBlock = bankLines.length > 0 ? `\n\n💳 *Payment Bank Details:*\n${bankLines.join('\n')}` : '';
                        return totalBalanceDue > 0
                          ? `Dear ${selectedCustomer.name},\n\nGreetings from *${companyName}*!\n\nThis is a friendly reminder that your current outstanding account balance due is *${formatCurrency(totalBalanceDue)}* across ${custBills.filter(b => b.customerBalanceDue > 0).length} invoice(s).${bankBlock}\n\nKindly clear the pending balance at your earliest convenience.\n\nThank you for your business!\n_${companyName}_`
                          : `Dear ${selectedCustomer.name},\n\nGreetings from *${companyName}*!\n\nYour account statement is up to date with zero pending balance. Thank you for your continued business!\n\n_${companyName}_`;
                      })()
                    ).map((item, idx) => (
                      <a
                        key={idx}
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1 rounded-lg shadow-xs cursor-pointer transition-all"
                        title={`Open pre-filled WhatsApp chat with ${item.formattedNumber}`}
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-white" />
                        <span>WhatsApp ({item.formattedNumber})</span>
                      </a>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t border-slate-100">
                    {totalBalanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setScheduleModalBillId('');
                          setIsScheduleModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 text-[11px] font-extrabold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 px-2.5 py-1 rounded-lg shadow-2xs cursor-pointer transition-all"
                        title="Pre-schedule a WhatsApp payment reminder message for a future date"
                      >
                        <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Schedule Reminder</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsRemindersListOpen(true)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition-all cursor-pointer border border-slate-200/60"
                      title="View all queued & scheduled WhatsApp payment reminders"
                    >
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>Scheduled ({scheduledRemindersCount})</span>
                    </button>
                  </div>
                </div>
              )}

            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Total Sales Billed</span>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">{formatCurrency(totalBilled)}</div>
            <p className="text-[11px] text-slate-400 mt-1">{custBills.length} Bill(s) Total</p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Total Received</span>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">{formatCurrency(totalReceived)}</div>
            <p className="text-[11px] text-emerald-600 font-semibold mt-1">
              {totalBilled > 0 ? `${((totalReceived / totalBilled) * 100).toFixed(0)}% Collected` : '0%'}
            </p>
          </div>

          <div
            className={`p-4 rounded-2xl border ${
              totalBalanceDue > 0
                ? 'bg-rose-50/50 border-rose-200/80 text-rose-950'
                : 'bg-emerald-50/50 border-emerald-200/80 text-emerald-950'
            }`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wider">Outstanding Balance Due</span>
            <div className="text-2xl font-extrabold mt-1">{formatCurrency(totalBalanceDue)}</div>
            {overdueCount > 0 ? (
              <p className="text-[11px] font-bold text-rose-700 flex items-center gap-1 mt-1">
                <AlertTriangle className="w-3.5 h-3.5" /> {overdueCount} Overdue Bill(s)
              </p>
            ) : (
              <p className="text-[11px] font-semibold text-emerald-700 mt-1">Accounts Current</p>
            )}
          </div>

          {/* Credit Limit & Risk Health Card */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Credit Limit</span>
                <button
                  type="button"
                  onClick={() => handleOpenEditCustomerModal(selectedCustomer)}
                  className="text-[10px] text-indigo-600 font-bold hover:underline cursor-pointer flex items-center gap-0.5"
                >
                  <Pencil className="w-2.5 h-2.5" />
                  <span>{selectedCustomer.creditLimit ? 'Edit' : '+ Set'}</span>
                </button>
              </div>
              <div className="text-xl font-black text-slate-900 mt-1">
                {selectedCustomer.creditLimit ? formatCurrency(selectedCustomer.creditLimit) : 'No Limit Set'}
              </div>
              {selectedCustomer.creditLimit ? (
                <div className="mt-2 space-y-1.5">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-500">Available Credit:</span>
                    <span className={selectedCustomer.creditLimit - totalBalanceDue < 0 ? 'text-rose-600 font-black' : 'text-emerald-600 font-black'}>
                      {formatCurrency(selectedCustomer.creditLimit - totalBalanceDue)}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        totalBalanceDue > selectedCustomer.creditLimit
                          ? 'bg-rose-500'
                          : (totalBalanceDue / selectedCustomer.creditLimit) > 0.8
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((totalBalanceDue / selectedCustomer.creditLimit) * 100))}%`
                      }}
                    />
                  </div>
                  {totalBalanceDue > selectedCustomer.creditLimit && (
                    <div className="text-[10px] font-extrabold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200 flex items-center gap-1 mt-1">
                      <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                      <span>Exceeds by {formatCurrency(totalBalanceDue - selectedCustomer.creditLimit)}</span>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-400 font-medium mt-1">Unrestricted credit limit</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recent Engagement Timeline (Last 5 Transactions for Selected Party) */}
      {selectedCustomer && (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                <History className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm tracking-tight flex items-center gap-2">
                  <span>Recent Engagement Timeline</span>
                  <span className="text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                    Last {last5Transactions.length} Transactions
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Quick activity overview of recent engagement for <span className="font-bold text-slate-800">{selectedCustomer.name}</span>
                </p>
              </div>
            </div>

            {last5Transactions.length > 0 && (
              <span className="text-[11px] font-bold text-slate-500 bg-slate-50 px-3 py-1 rounded-lg border border-slate-200/80 self-start sm:self-auto">
                Most Recent: {formatDate(last5Transactions[0].date)}
              </span>
            )}
          </div>

          {last5Transactions.length === 0 ? (
            <div className="p-6 text-center bg-slate-50/50 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500 italic">
              No recent sales or payment transactions logged for this account yet.
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-8 space-y-3.5 before:absolute before:left-2.5 sm:before:left-3.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-slate-200">
              {last5Transactions.map((tx, idx) => {
                const targetBill = bills.find((b) => b.id === tx.billId || b.billNumber === tx.refNo);

                return (
                  <div key={`${tx.refNo}-${tx.date}-${idx}`} className="relative group">
                    {/* Timeline Node Badge */}
                    <div
                      className={`absolute -left-6 sm:-left-8 top-1.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center ring-4 ring-white shadow-2xs ${
                        tx.type === 'invoice'
                          ? 'bg-indigo-600 text-white'
                          : tx.type === 'receipt'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-700 text-white'
                      }`}
                    >
                      {tx.type === 'invoice' ? (
                        <FileText className="w-3.5 h-3.5" />
                      ) : tx.type === 'receipt' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Building2 className="w-3.5 h-3.5" />
                      )}
                    </div>

                    {/* Timeline Transaction Card */}
                    <div className="bg-slate-50/70 hover:bg-slate-50 rounded-xl border border-slate-200/90 p-3.5 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] font-mono font-bold text-slate-500 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {formatDate(tx.date)}
                          </span>

                          <span
                            className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                              tx.type === 'invoice'
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                : tx.type === 'receipt'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {tx.type === 'invoice'
                              ? `Sales Invoice #${tx.refNo}`
                              : tx.type === 'receipt'
                              ? `Payment Receipt`
                              : `Opening Balance`}
                          </span>

                          <span className="text-[10px] text-slate-400 font-mono font-medium">
                            Ref: {tx.refNo}
                          </span>
                        </div>

                        <p className="text-xs font-semibold text-slate-800 leading-snug">
                          {tx.details}
                        </p>
                      </div>

                      {/* Amount & Direct Bill Inspection Link */}
                      <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 shrink-0">
                        <div className="text-left sm:text-right">
                          <div className="text-sm font-black flex items-center gap-1">
                            {tx.type === 'invoice' ? (
                              <span className="text-indigo-950 flex items-center gap-0.5">
                                <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
                                +{formatCurrency(tx.debit)}
                              </span>
                            ) : tx.type === 'receipt' ? (
                              <span className="text-emerald-700 flex items-center gap-0.5">
                                <TrendingDown className="w-3.5 h-3.5 text-emerald-600" />
                                -{formatCurrency(tx.credit)}
                              </span>
                            ) : (
                              <span className="text-slate-800">{formatCurrency(tx.debit || tx.credit)}</span>
                            )}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400">
                            Running Bal: {formatCurrency(tx.runningBalance)}
                          </div>
                        </div>

                        {targetBill && onSelectBill && (
                          <button
                            type="button"
                            onClick={() => onSelectBill(targetBill)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-indigo-50 text-indigo-700 border border-slate-200 hover:border-indigo-300 rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1 shrink-0"
                            title="Inspect full bill details"
                          >
                            <Eye className="w-3 h-3 text-indigo-600" />
                            <span>View</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Client Parties Directory with WhatsApp Reminder Shortcuts */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Client Party Accounts Directory ({filteredCustomers.length})</span>
            </h3>
            <p className="text-[11px] text-slate-500">Quick view phone numbers & open pre-filled WhatsApp balance reminders</p>
          </div>
          <div className="text-xs text-slate-500 font-medium">
            Showing {selectedCityFilter === 'all' ? 'All Cities' : selectedCityFilter}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="py-2.5 px-4">Party / Customer Name</th>
                <th className="py-2.5 px-4">City</th>
                <th className="py-2.5 px-4">Phone Number & WhatsApp</th>
                <th className="py-2.5 px-4 text-right">Outstanding Balance</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCustomers.map((cust) => {
                const isSelected = cust.id === selectedCustId;
                const partyBills = bills.filter(
                  (b) => !b.isHistorical && (b.customerId === cust.id || b.customerName.toLowerCase() === cust.name.toLowerCase())
                );
                const partyBilled = partyBills.reduce((s, b) => s + b.totalSaleAmount, 0);
                const partyPaid = partyBills.reduce((s, b) => s + b.customerPaidAmount, 0);
                const partyOpening = cust.openingBalance || 0;
                const partyOpeningType = cust.openingBalanceType || 'debit';
                const partyDue = (partyOpeningType === 'debit' ? partyOpening : -partyOpening) + partyBilled - partyPaid;
                const unpaidCount = partyBills.filter((b) => b.customerBalanceDue > 0).length;
                const rawPhone = cust.phone || cust.whatsappNumbers || '';
                const phoneStr = formatPhoneDisplay(rawPhone);

                const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
                const bank = getGlobalBankDetails();
                const partyBankLines = [
                  bank.bankName ? `• Bank: ${bank.bankName}` : '',
                  bank.accountNumber ? `• Account No: ${bank.accountNumber}` : '',
                  bank.ifscCode ? `• IFSC Code: ${bank.ifscCode}` : '',
                  bank.upiId ? `• UPI ID: ${bank.upiId}` : '',
                ].filter(Boolean);
                const partyBankBlock = partyBankLines.length > 0 ? `\n\n💳 *Payment Remittance Details:*\n${partyBankLines.join('\n')}` : '';

                const reminderDraft = partyDue > 0
                  ? `Dear ${cust.name},\n\nGreetings from *${companyName}*!\n\nThis is a friendly reminder regarding your outstanding account balance of *${formatCurrency(partyDue)}* across ${unpaidCount > 0 ? unpaidCount : 'pending'} invoice(s).${partyBankBlock}\n\nKindly clear the balance at your earliest convenience.\n\nThank you!\n_${companyName}_`
                  : `Dear ${cust.name},\n\nGreetings from *${companyName}*!\n\nYour account statement is up to date with zero pending balance. Thank you!\n_${companyName}_`;

                const waLinks = getWhatsAppDirectLink(cust.whatsappNumbers || cust.phone || '', reminderDraft);

                return (
                  <tr
                    key={cust.id}
                    className={`hover:bg-slate-50/80 transition-colors ${isSelected ? 'bg-indigo-50/40' : ''}`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{cust.name}</span>
                        {isSelected && (
                          <span className="text-[9px] font-extrabold bg-indigo-600 text-white px-1.5 py-0.2 rounded">
                            Active
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">{cust.gstin ? `GSTIN: ${cust.gstin}` : 'Non-GST'}</div>
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-700">📍 {cust.city || '-'}</td>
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
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 rounded-md shadow-2xs transition-all cursor-pointer shrink-0"
                            title="Open pre-filled WhatsApp pending balance reminder draft"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                        ))}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-extrabold">
                      <span className={partyDue > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                        {formatCurrency(partyDue)}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        onClick={() => setSelectedCustId(cust.id)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-600 text-white shadow-2xs'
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
              <span>Statement of Account (Chronological Ledger)</span>
              <span className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-100">
                {filteredEntries.length} of {entries.length} Entries
              </span>
            </h3>
            <p className="text-xs text-slate-500">Debit = Bill Issued | Credit = Payment Received</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowPrintModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-xl transition-all cursor-pointer shadow-xs shrink-0 border border-indigo-500/30"
              title="Generate printable A4 account statement for the selected customer, showing a history of bills and payments"
            >
              <Printer className="w-4 h-4 text-indigo-200" />
              <span>Print A4 Statement</span>
            </button>

            <button
              onClick={() => {
                if (selectedCustomer) {
                  generateCustomerLedgerPdf(selectedCustomer, bills, filteredEntries, { startDate, endDate });
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white rounded-xl transition-colors cursor-pointer shadow-xs shrink-0"
              title="Export formatted PDF statement of current filtered ledger"
            >
              <Download className="w-4 h-4" />
              <span>Export PDF Statement</span>
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold bg-teal-600 hover:bg-teal-500 text-white rounded-xl transition-colors cursor-pointer shadow-xs shrink-0"
              title="Download CSV file of selected customer's full transaction history"
            >
              <FileText className="w-4 h-4" />
              <span>Export CSV</span>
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

        {/* Filter Toolbar for Ledger Transactions */}
        <div className="p-3 bg-slate-50/90 border-b border-slate-200/80 space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search ref #, UTR, bill #, details, amount..."
                value={ledgerSearchQuery}
                onChange={(e) => setLedgerSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-slate-800 font-medium placeholder:text-slate-400"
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
                className="px-3 py-2 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-bold text-slate-700"
              >
                <option value="all">All Transaction Types</option>
                <option value="invoice">Invoices Only (Debit)</option>
                <option value="receipt">Receipts Only (Credit)</option>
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
            accentColor="indigo"
          />
        </div>

        {/* Date Range Filter Summary Header */}
        <div className="p-3.5 bg-[#FAF8F5] border-b border-[#E5DFD5] text-stone-800 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-amber-100 text-amber-800 rounded-lg border border-amber-200">
                <TrendingUp className="w-4 h-4" />
              </div>
              <div>
                <h4 className="font-extrabold text-xs uppercase tracking-wider text-stone-900 flex items-center gap-2">
                  <span>Filtered Date Range Summary</span>
                  {(startDate || endDate || entryTypeFilter !== 'all' || ledgerSearchQuery) && (
                    <span className="text-[10px] font-extrabold normal-case px-2 py-0.2 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                      Active Filter
                    </span>
                  )}
                </h4>
                <p className="text-[11px] text-slate-400">
                  {startDate && endDate
                    ? `Period: ${formatDate(startDate)} to ${formatDate(endDate)}`
                    : startDate
                    ? `From ${formatDate(startDate)} onwards`
                    : endDate
                    ? `Up to ${formatDate(endDate)}`
                    : 'Showing totals across all recorded transactions'}
                </p>
              </div>
            </div>
            <div className="text-[10px] font-mono font-bold text-slate-300 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60 self-start sm:self-auto">
              {filteredEntries.length} matching transaction(s)
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Total Sales */}
            <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Total Sales
                </span>
                <span className="text-lg font-black text-indigo-200 tracking-tight block mt-0.5">
                  {formatCurrency(filteredTotalSales)}
                </span>
                <span className="text-[10px] text-slate-400">Sales Invoices (Debit)</span>
              </div>
              <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-300 flex items-center justify-center font-bold shrink-0 border border-indigo-500/30">
                <FileText className="w-4 h-4" />
              </div>
            </div>

            {/* Total Received */}
            <div className="bg-slate-800/70 p-3 rounded-xl border border-slate-700/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Total Received
                </span>
                <span className="text-lg font-black text-emerald-300 tracking-tight block mt-0.5">
                  {formatCurrency(filteredTotalReceived)}
                </span>
                <span className="text-[10px] text-emerald-400/90 font-medium">Payment Credits</span>
              </div>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold shrink-0 border border-emerald-500/30">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>

            {/* Outstanding Balance */}
            <div
              className={`p-3 rounded-xl border flex items-center justify-between ${
                filteredOutstandingBalance > 0
                  ? 'bg-rose-950/40 border-rose-800/70 text-rose-100'
                  : filteredOutstandingBalance < 0
                  ? 'bg-emerald-950/40 border-emerald-800/70 text-emerald-100'
                  : 'bg-slate-800/70 border-slate-700/80 text-slate-200'
              }`}
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-80 block">
                  Outstanding Balance
                </span>
                <span className="text-lg font-black tracking-tight block mt-0.5">
                  {formatCurrency(filteredOutstandingBalance)}
                </span>
                <span className="text-[10px] opacity-80">
                  {filteredOutstandingBalance > 0
                    ? 'Net Balance Receivable'
                    : filteredOutstandingBalance < 0
                    ? 'Advance Balance Received'
                    : 'Account Fully Settled'}
                </span>
              </div>
              <div
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold shrink-0 border ${
                  filteredOutstandingBalance > 0
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}
              >
                <Building2 className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-slate-500 uppercase tracking-wider text-[11px] font-bold">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Ref / Bill #</th>
                <th className="py-3 px-4">Transaction Details</th>
                <th className="py-3 px-4 text-right text-rose-700">Debit (Billed ₹)</th>
                <th className="py-3 px-4 text-right text-emerald-700">Credit (Paid ₹)</th>
                <th className="py-3 px-4 text-right">Balance Due (₹)</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-400">
                    No matching transactions found for this customer party.
                  </td>
                </tr>
              ) : (
                filteredEntries.map((e, idx) => {
                  const targetBill = e.billId ? bills.find((b) => b.id === e.billId) : null;
                  const rowPhone = selectedCustomer?.whatsappNumbers || selectedCustomer?.phone || targetBill?.customerPhone || '';
                  const rowReminderText = targetBill
                    ? (() => {
                        const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
                        const bank = getGlobalBankDetails();
                        const bankLines = [
                          bank.bankName ? `• Bank Name: ${bank.bankName}` : '',
                          bank.accountNumber ? `• Account No: ${bank.accountNumber}` : '',
                          bank.ifscCode ? `• IFSC Code: ${bank.ifscCode}` : '',
                          bank.upiId ? `• UPI ID: ${bank.upiId}` : '',
                        ].filter(Boolean);
                        const bankBlock = bankLines.length > 0 ? `\n💳 *Payment Details:*\n${bankLines.join('\n')}\n` : '';
                        return `Dear ${selectedCustomer?.name || targetBill.customerName},\n\nGreetings from *${companyName}*!\n\nThis is a payment reminder for invoice *#${targetBill.masterRefNo || targetBill.billNumber}* dated ${formatDate(targetBill.date)}.\n\n• Invoice Total: *${formatCurrency(targetBill.totalAmount)}*\n• Balance Due: *${formatCurrency(targetBill.customerBalanceDue)}*\n${targetBill.dueDate ? `• Due Date: *${formatDate(targetBill.dueDate)}*\n` : ''}${bankBlock}\nKindly clear the pending balance at your earliest convenience. Thank you!\n_${companyName}_`;
                      })()
                    : '';
                  const rowWaLinks = targetBill ? getWhatsAppDirectLink(rowPhone, rowReminderText) : [];
                  const rowWaUrl = rowWaLinks.length > 0 ? rowWaLinks[0].url : `https://wa.me/?text=${encodeURIComponent(rowReminderText)}`;

                  return (
                    <tr key={idx} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-800">{formatDate(e.date)}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{e.refNo}</td>
                      <td className="py-3 px-4">{e.details}</td>
                      <td className="py-3 px-4 text-right font-bold text-rose-700">
                        {e.debit > 0 ? formatCurrency(e.debit) : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {e.credit > 0 ? formatCurrency(e.credit) : '-'}
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold text-slate-900">
                        {formatCurrency(e.runningBalance)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {targetBill && (
                          <div className="flex items-center justify-end gap-1 flex-wrap sm:flex-nowrap">
                            {targetBill.customerBalanceDue > 0 && (
                              <>
                                <a
                                  href={rowWaUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() => {
                                    notifyInvoicePrint(
                                      targetBill.billNumber,
                                      `WhatsApp payment reminder launched for ${selectedCustomer?.name || targetBill.customerName}`
                                    );
                                  }}
                                  className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-lg text-[10px] flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0"
                                  title={`Open pre-filled WhatsApp payment reminder for Bill #${targetBill.billNumber} (Due: ${formatCurrency(targetBill.customerBalanceDue)})`}
                                >
                                  <MessageSquare className="w-3 h-3 text-white fill-white/20" />
                                  <span>Remind via WhatsApp</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleQuickPayBill(targetBill, 'cash')}
                                  className="px-2 py-1 bg-amber-600 hover:bg-amber-500 text-white font-extrabold rounded-lg text-[10px] flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0"
                                  title={`Instantly mark Bill #${targetBill.billNumber} as Cash Received (${formatCurrency(targetBill.customerBalanceDue)})`}
                                >
                                  <Zap className="w-3 h-3 text-amber-200 fill-amber-200" />
                                  <span>Cash Pay</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setScheduleModalBillId(targetBill.id);
                                    setIsScheduleModalOpen(true);
                                  }}
                                  className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-extrabold rounded-lg text-[10px] flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0"
                                  title={`Pre-schedule a WhatsApp payment reminder message for Bill #${targetBill.billNumber}`}
                                >
                                  <Calendar className="w-3 h-3 text-indigo-600" />
                                  <span>Schedule</span>
                                </button>
                              </>
                            )}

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
            <h3 className="text-lg font-bold text-stone-900 mb-2">Record Customer Payment Receipt</h3>
            <p className="text-xs text-stone-500 mb-4">Select bill and enter received amount</p>

            <form onSubmit={handlePaymentSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Bill</label>
                <select
                  value={paymentBillId}
                  onChange={(e) => {
                    setPaymentBillId(e.target.value);
                    const b = custBills.find((cb) => cb.id === e.target.value);
                    if (b) setPaymentAmount(b.customerBalanceDue.toString());
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  {custBills
                    .filter((b) => b.customerBalanceDue > 0)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.billNumber} (Due: {formatCurrency(b.customerBalanceDue)})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount Received (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-emerald-700"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Mode</label>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                >
                  <option value="bank_transfer">Bank Transfer / NEFT / RTGS</option>
                  <option value="qr_code">QR Code / UPI</option>
                  <option value="cash">Cash</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ref / UTR Number</label>
                <input
                  type="text"
                  placeholder="e.g. UTR112233 / Bank Ref"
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
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs"
                >
                  Save Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-md w-full p-6 text-stone-800 border border-[#DFD8CC]">
            <h3 className="text-lg font-bold text-stone-900 mb-1">
              {editingParty ? '✏️ Edit Customer & Credit Limit' : '+ Add New Customer'}
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              {editingParty ? `Update account parameters and credit limit for ${editingParty.name}.` : 'Create a new client entry in your Party Ledger.'}
            </p>

            <form onSubmit={handleCreateCustomerSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Customer / Company Name</label>
                <input
                  type="text"
                  placeholder="e.g. Kohinoor Farsan"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900"
                  autoFocus
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700">City / Location</label>
                  <span className="text-[10px] text-indigo-600 font-bold">📍 City Dropdown</span>
                </div>
                <div className="space-y-1.5">
                  <select
                    value={['Surat', 'Valsad', 'Vyara', 'Chikhli', 'Navsari', 'Silvassa', 'Bilimora', 'Buhari', 'Kamrej', 'Vapi', 'Daman', 'Jamnagar', 'Rajkot', 'Mumbai', 'Ahmedabad'].includes(newCustCity) ? newCustCity : 'other'}
                    onChange={(e) => {
                      if (e.target.value !== 'other') {
                        setNewCustCity(e.target.value);
                      } else {
                        setNewCustCity('');
                      }
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 cursor-pointer text-xs"
                  >
                    <option value="">-- Select City / Location --</option>
                    {['Surat', 'Valsad', 'Vyara', 'Chikhli', 'Navsari', 'Silvassa', 'Bilimora', 'Buhari', 'Kamrej', 'Vapi', 'Daman', 'Jamnagar', 'Rajkot', 'Mumbai', 'Ahmedabad'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="other">+ Type Other City...</option>
                  </select>
                  {(!['Surat', 'Valsad', 'Vyara', 'Chikhli', 'Navsari', 'Silvassa', 'Bilimora', 'Buhari', 'Kamrej', 'Vapi', 'Daman', 'Jamnagar', 'Rajkot', 'Mumbai', 'Ahmedabad'].includes(newCustCity) || newCustCity === '') && (
                    <input
                      type="text"
                      placeholder="Type custom city name..."
                      value={newCustCity}
                      onChange={(e) => setNewCustCity(e.target.value)}
                      className="w-full px-3 py-1.5 bg-indigo-50/50 border border-indigo-200 rounded-xl font-bold text-slate-900 text-xs"
                    />
                  )}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Billing / Dispatch Address</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Shop No. 4, MG Road, Opp S.T. Stand, Valsad - 396001"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-xs resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Primary Phone</label>
                  <input
                    type="text"
                    placeholder="+91 98250 12345"
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                    <span>WhatsApp No(s)</span>
                    <span className="text-[9px] text-emerald-600 font-extrabold">📱 Multiple ok</span>
                  </label>
                  <input
                    type="text"
                    placeholder="+91 98250 12345, +91 94261 11223"
                    value={newCustWhatsapp}
                    onChange={(e) => setNewCustWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Email ID</label>
                  <input
                    type="email"
                    placeholder="billing@company.com"
                    value={newCustEmail}
                    onChange={(e) => setNewCustEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">GSTIN Number</label>
                  <input
                    type="text"
                    placeholder="Enter 15-digit GSTIN"
                    value={newCustGstin}
                    onChange={(e) => setNewCustGstin(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold uppercase text-xs tracking-wider"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                  <span>Assigned Credit Limit (₹)</span>
                  <span className="text-[10px] text-indigo-600 font-extrabold">💳 Credit Risk Limit</span>
                </label>
                <input
                  type="number"
                  step="1000"
                  placeholder="e.g. 100000 (Leave blank or 0 for no limit)"
                  value={newCustCreditLimit}
                  onChange={(e) => setNewCustCreditLimit(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-indigo-900 text-xs"
                />
                <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                  System will flag warnings when new bills exceed customer&apos;s total limit.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">Opening Balance (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 25000 (from Tally / Vyapar)"
                    value={newCustOpeningBal}
                    onChange={(e) => setNewCustOpeningBal(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Dr / Cr</label>
                  <select
                    value={newCustOpeningType}
                    onChange={(e) => setNewCustOpeningType(e.target.value as 'debit' | 'credit')}
                    className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 text-xs cursor-pointer"
                  >
                    <option value="debit">Dr (Receivable)</option>
                    <option value="credit">Cr (Advance)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Tax / Invoice Preference</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNewCustTaxType('gst')}
                    className={`flex-1 py-2 font-bold rounded-xl border ${
                      newCustTaxType === 'gst'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    GST (18%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewCustTaxType('non_gst')}
                    className={`flex-1 py-2 font-bold rounded-xl border ${
                      newCustTaxType === 'non_gst'
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Non-GST / Bill
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingParty(null);
                  }}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-medium rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-xs cursor-pointer"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Statement Print / PDF Modal */}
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
                  <Printer className="w-5 h-5 text-indigo-600" />
                  <span>Customer Statement Print Preview</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Official account ledger for {selectedCustomer?.name} {selectedCustomer?.city ? `(${selectedCustomer.city})` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (selectedCustomer) {
                      generateCustomerLedgerPdf(selectedCustomer, bills, filteredEntries, { startDate, endDate });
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
                    notifyInvoicePrint(undefined, `Customer statement for ${selectedCustomer?.name || 'Customer'} sent to printer dialog`);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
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
                id="printable-customer-statement"
                className="printable-statement-sheet bg-white p-8 rounded-xl border border-slate-200 shadow-md max-w-3xl w-full text-xs font-sans text-slate-900 space-y-4"
              >
                <div className="border-b-2 border-[#243333] pb-4 flex justify-between items-start">
                  <div>
                    <h1 className="text-xl font-black text-[#243333] uppercase tracking-tight">
                      {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'JAINAM ERP'}
                    </h1>
                    <p className="text-[11px] text-slate-600 font-medium">
                      {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_subtitle')) || 'Polythene Bags, HM-HDPE, LDPE & Flexible Packaging Solutions'}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {(typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_address')) || 'Jainam Corp & Allied Services (JCA Services)'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-extrabold px-3 py-1 bg-[#243333]/10 text-[#243333] rounded-lg uppercase">
                      ACCOUNT STATEMENT
                    </span>
                    <p className="text-[10px] text-slate-500 mt-1">Generated: {formatDate(new Date().toISOString())}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Statement To (Client):</span>
                    <strong className="text-sm font-black text-slate-900 block">{selectedCustomer?.name}</strong>
                    <p className="text-slate-600 font-medium">{selectedCustomer?.address || selectedCustomer?.city || '-'}</p>
                    <p className="text-slate-600">GSTIN: {selectedCustomer?.gstin || 'URP / Non-GST'}</p>
                    <p className="text-slate-600">Ph: {selectedCustomer?.whatsappNumbers || selectedCustomer?.phone}</p>
                  </div>
                  <div className="text-right flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">Statement Summary:</span>
                      <p className="text-slate-700">Total Invoiced: <strong>{formatCurrency(totalBilled)}</strong></p>
                      <p className="text-slate-700">Total Payments: <strong>{formatCurrency(totalReceived)}</strong></p>
                    </div>
                    <div className="pt-2 border-t border-slate-200">
                      <span className="text-[10px] font-bold text-slate-500 uppercase block">Total Outstanding Balance:</span>
                      <span className={`text-base font-black ${totalBalanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {formatCurrency(totalBalanceDue)} {totalBalanceDue > 0 ? '(Dr - Due)' : '(Cleared)'}
                      </span>
                    </div>
                  </div>
                </div>

                <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                  <thead>
                    <tr className="bg-stone-800 text-white font-extrabold uppercase text-[10px]">
                      <th className="p-2 border border-stone-700">Date</th>
                      <th className="p-2 border border-stone-700">Ref / Bill No</th>
                      <th className="p-2 border border-stone-700">Particulars / Details</th>
                      <th className="p-2 border border-stone-700 text-right">Invoiced (Dr ₹)</th>
                      <th className="p-2 border border-stone-700 text-right">Received (Cr ₹)</th>
                      <th className="p-2 border border-stone-700 text-right">Balance (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry, idx) => (
                      <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70'}>
                        <td className="p-2 border border-slate-300 font-mono font-bold whitespace-nowrap">{formatDate(entry.date)}</td>
                        <td className="p-2 border border-slate-300 font-mono font-bold text-indigo-900">{entry.refNo}</td>
                        <td className="p-2 border border-slate-300 text-slate-800">{entry.details}</td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-bold text-rose-900">
                          {entry.debit > 0 ? formatCurrency(entry.debit) : '-'}
                        </td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-bold text-emerald-900">
                          {entry.credit > 0 ? formatCurrency(entry.credit) : '-'}
                        </td>
                        <td className="p-2 border border-slate-300 text-right font-mono font-black text-slate-900">
                          {formatCurrency(entry.runningBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="pt-4 border-t border-slate-300 flex justify-between items-end text-[10px] text-slate-600">
                  <div>
                    {(() => {
                      const b = getGlobalBankDetails();
                      if (!b.bankName && !b.accountNumber && !b.upiId) {
                        return <p className="text-slate-500 italic">Bank coordinates configurable under Settings → Print & Bank Details.</p>;
                      }
                      return (
                        <>
                          <p className="font-bold text-slate-800 uppercase">Payment Bank Details for Remittance:</p>
                          {(b.bankName || b.accountNumber || b.ifscCode) && (
                            <p>
                              {[b.bankName ? `Bank: ${b.bankName}` : '', b.accountNumber ? `A/C: ${b.accountNumber}` : '', b.ifscCode ? `IFSC: ${b.ifscCode}` : ''].filter(Boolean).join(' • ')}
                            </p>
                          )}
                          {b.upiId && <p>UPI ID: {b.upiId}</p>}
                        </>
                      );
                    })()}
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

      {/* Bank Statement Sync & Keyword Matching Modal */}
      {showBankSyncModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-4xl w-full p-6 text-stone-800 border border-[#DFD8CC] space-y-4 my-8">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-100 text-indigo-700 rounded-xl">
                  <Landmark className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>Bank Statement Sync & Auto-Reconciliation</span>
                    <span className="text-[10px] font-extrabold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full border border-indigo-200 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-indigo-600" />
                      Keyword Scanner
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Auto-scans incoming bank credits for customer names and links payments directly to open bills
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBankSyncModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Controls Bar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
              {/* Search filter */}
              <div className="md:col-span-2 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={bankSearchQuery}
                  onChange={(e) => setBankSearchQuery(e.target.value)}
                  placeholder="Filter narrations, UTR, customer name, or amount..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 font-medium"
                />
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasteArea(!showPasteArea)}
                  className="px-3 py-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl transition-colors cursor-pointer"
                >
                  {showPasteArea ? 'Hide Paste Tool' : '📋 Paste Bank Text'}
                </button>
                <button
                  type="button"
                  onClick={handleLinkAllMatched}
                  className="px-3 py-1.5 text-xs font-extrabold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Link className="w-3.5 h-3.5" />
                  <span>Link All Matched</span>
                </button>
              </div>
            </div>

            {/* Optional Paste Bank Statement Area */}
            {showPasteArea && (
              <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-indigo-950 text-xs">
                    Paste Raw Bank SMS or Statement Lines:
                  </label>
                  <span className="text-[10px] text-indigo-700 font-medium">
                    Auto-scans customer names & amounts in real-time
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={pastedBankText}
                  onChange={(e) => setPastedBankText(e.target.value)}
                  placeholder="e.g. Credit INR 35,000.00 on 01-AUG via NEFT from MAHESH PAPER (Ref: N08202611)..."
                  className="w-full p-2 text-xs bg-white border border-indigo-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                />
              </div>
            )}

            {/* Transaction Feeds Table / List */}
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {filteredBankTx.length === 0 ? (
                <div className="p-8 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  No bank transactions match your search filter.
                </div>
              ) : (
                filteredBankTx.map((tx) => {
                  const isLinked = linkedTxIds.includes(tx.id);
                  const selectedBillId = txBillOverrides[tx.id] || tx.suggestedBillId || tx.matchedBills[0]?.id;

                  return (
                    <div
                      key={tx.id}
                      className={`p-3.5 rounded-xl border transition-all text-xs flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                        isLinked
                          ? 'bg-emerald-50/60 border-emerald-200/80'
                          : tx.matchedCustomer
                          ? 'bg-white border-indigo-200 shadow-2xs hover:border-indigo-300'
                          : 'bg-slate-50 border-slate-200 opacity-80'
                      }`}
                    >
                      {/* Left: Transaction details */}
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-bold">
                            {formatDate(tx.date)}
                          </span>
                          <span className="font-mono text-[10px] bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded font-bold border border-indigo-200">
                            UTR: {tx.utr}
                          </span>
                          <span className="font-black text-emerald-700 text-sm">
                            +{formatCurrency(tx.amount)}
                          </span>
                        </div>

                        <p className="font-mono text-xs font-bold text-slate-800 break-all leading-tight">
                          {tx.narration}
                        </p>

                        {/* Keyword Match Badge */}
                        {tx.matchedCustomer ? (
                          <div className="flex items-center gap-2 pt-1 flex-wrap">
                            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-md border border-emerald-300">
                              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                              Matched Client: {tx.matchedCustomer.name}
                            </span>

                            {tx.matchedBills.length > 0 ? (
                              <div className="flex items-center gap-1.5 text-[11px]">
                                <span className="text-slate-500 font-medium">Link to:</span>
                                <select
                                  value={selectedBillId || ''}
                                  onChange={(e) =>
                                    setTxBillOverrides((prev) => ({ ...prev, [tx.id]: e.target.value }))
                                  }
                                  disabled={isLinked}
                                  className="px-2 py-0.5 bg-white border border-slate-300 rounded-md font-bold text-slate-800 focus:outline-none disabled:bg-slate-100 cursor-pointer"
                                >
                                  {tx.matchedBills.map((b) => (
                                    <option key={b.id} value={b.id}>
                                      Bill #{b.billNumber} (Due: {formatCurrency(b.customerBalanceDue)})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : (
                              <span className="text-[10px] text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded">
                                No open bills due for this customer
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 font-medium italic">
                            No matching customer keyword detected in narration
                          </span>
                        )}
                      </div>

                      {/* Right: Action */}
                      <div className="shrink-0 flex items-center justify-end">
                        {isLinked ? (
                          <span className="inline-flex items-center gap-1 text-xs font-black bg-emerald-600 text-white px-3 py-1.5 rounded-xl shadow-2xs">
                            <Check className="w-4 h-4" />
                            <span>Linked as Payment</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleLinkBankTx(tx)}
                            disabled={!tx.matchedCustomer || tx.matchedBills.length === 0}
                            className={`inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-extrabold rounded-xl transition-all cursor-pointer shadow-2xs ${
                              tx.matchedCustomer && tx.matchedBills.length > 0
                                ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                            }`}
                          >
                            <Link className="w-3.5 h-3.5" />
                            <span>Link Payment</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Summary */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium text-[11px]">
                Showing {filteredBankTx.length} bank transaction lines • {linkedTxIds.length} Linked
              </span>
              <button
                type="button"
                onClick={() => setShowBankSyncModal(false)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING QUICK PAY TOGGLE & HUB PANEL */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2">
        {/* Toast Notification */}
        {quickPaySuccessToast && (
          <div className="bg-[#FAF8F5] text-emerald-800 font-extrabold text-xs px-4 py-3 rounded-2xl shadow-xl border border-[#DFD8CC] flex items-center gap-2 animate-bounce">
            <Zap className="w-4 h-4 text-amber-600 fill-amber-600 shrink-0" />
            <span>{quickPaySuccessToast}</span>
          </div>
        )}

        {/* Expanded Panel */}
        {isQuickPayOpen && (
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-emerald-200/90 p-4 text-slate-800 w-80 sm:w-96 space-y-3 mb-2 animate-in fade-in slide-in-from-bottom-4 duration-200 max-h-[75vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg">
                  <Zap className="w-4 h-4 text-emerald-600 fill-emerald-600" />
                </div>
                <div>
                  <h4 className="font-black text-slate-900 text-xs uppercase tracking-wider">
                    Quick Pay Hub
                  </h4>
                  <p className="text-[10px] text-slate-500 font-medium">
                    1-Click Cash & Receipt Settlement
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsQuickPayOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scope Switcher & Payment Mode Toggle */}
            <div className="space-y-2">
              <div className="flex items-center justify-between bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setQuickPayScope('current')}
                  className={`flex-1 py-1 px-2 rounded-lg transition-all cursor-pointer ${
                    quickPayScope === 'current'
                      ? 'bg-white text-emerald-950 shadow-2xs font-extrabold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  This Party ({unpaidCustomerBills.length})
                </button>
                <button
                  type="button"
                  onClick={() => setQuickPayScope('all')}
                  className={`flex-1 py-1 px-2 rounded-lg transition-all cursor-pointer ${
                    quickPayScope === 'all'
                      ? 'bg-white text-emerald-950 shadow-2xs font-extrabold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Unpaid ({allUnpaidBills.length})
                </button>
              </div>

              {/* Payment Mode Selector */}
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 px-0.5">
                <span>Default Mode:</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setQuickPayMode('cash')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-all cursor-pointer border ${
                      quickPayMode === 'cash'
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    💵 Cash
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPayMode('qr_code')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-all cursor-pointer border ${
                      quickPayMode === 'qr_code'
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    📱 UPI
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPayMode('bank_transfer')}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold transition-all cursor-pointer border ${
                      quickPayMode === 'bank_transfer'
                        ? 'bg-slate-800 text-white border-slate-900 shadow-2xs'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}
                  >
                    🏦 Bank
                  </button>
                </div>
              </div>
            </div>

            {/* List of Unpaid Bills */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {(quickPayScope === 'current' ? unpaidCustomerBills : allUnpaidBills).length === 0 ? (
                <div className="text-center py-6 bg-emerald-50/60 rounded-xl border border-emerald-100 text-xs text-emerald-800 font-bold space-y-1">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600 mx-auto" />
                  <p>All Invoices Paid Up!</p>
                  <p className="text-[10px] text-emerald-600 font-normal">
                    No pending balance due for {quickPayScope === 'current' ? selectedCustomer?.name : 'any customer'}.
                  </p>
                </div>
              ) : (
                (quickPayScope === 'current' ? unpaidCustomerBills : allUnpaidBills).map((bill) => (
                  <div
                    key={bill.id}
                    className="p-2.5 bg-slate-50 hover:bg-slate-100/80 rounded-xl border border-slate-200/90 transition-all flex items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-black text-slate-900 text-xs">
                          Bill #{bill.billNumber}
                        </span>
                        {quickPayScope === 'all' && (
                          <span className="text-[10px] font-bold text-slate-600 truncate max-w-[110px]">
                            • {bill.customerName}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500">
                        Due: <strong className="text-rose-700">{formatCurrency(bill.customerBalanceDue)}</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleQuickPayBill(bill, quickPayMode)}
                      className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-lg text-xs transition-all cursor-pointer shadow-xs flex items-center gap-1 shrink-0"
                      title={`Instantly record ${quickPayMode.toUpperCase()} payment for Bill #${bill.billNumber}`}
                    >
                      <Zap className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                      <span>
                        {quickPayMode === 'cash' ? 'Cash Received' : quickPayMode === 'qr_code' ? 'UPI Received' : 'Bank Received'}
                      </span>
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Batch Action Footer */}
            {(quickPayScope === 'current' ? unpaidCustomerBills : allUnpaidBills).length > 1 && (
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleQuickPayAll(quickPayScope === 'current' ? unpaidCustomerBills : allUnpaidBills)}
                  className="w-full py-2 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-black rounded-xl text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>
                    Mark All ({quickPayScope === 'current' ? unpaidCustomerBills.length : allUnpaidBills.length}) as {quickPayMode.replace('_', ' ').toUpperCase()} Received
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Floating Trigger Button */}
        <button
          type="button"
          onClick={() => setIsQuickPayOpen(!isQuickPayOpen)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl font-black text-xs transition-all cursor-pointer shadow-xl hover:shadow-2xl ring-4 border transform hover:scale-105 ${
            isQuickPayOpen
              ? 'bg-stone-800 text-white border-stone-700 ring-stone-200'
              : unpaidCustomerBills.length > 0
              ? 'bg-amber-600 hover:bg-amber-700 text-white border-amber-500 ring-amber-100'
              : 'bg-stone-700 text-white border-stone-600 ring-stone-200'
          }`}
          title="Toggle Floating Quick Pay Hub"
        >
          <div className="relative flex items-center justify-center">
            <Zap className={`w-4 h-4 ${unpaidCustomerBills.length > 0 ? 'text-amber-300 fill-amber-300 animate-pulse' : 'text-slate-300'}`} />
          </div>
          <span>Quick Pay</span>

          {(unpaidCustomerBills.length > 0 || allUnpaidBills.length > 0) && (
            <span className="bg-amber-400 text-slate-950 font-black text-[10px] px-2 py-0.5 rounded-full shadow-2xs">
              {unpaidCustomerBills.length}
            </span>
          )}

          {isQuickPayOpen ? (
            <ChevronDown className="w-4 h-4 text-slate-300" />
          ) : (
            <ChevronUp className="w-4 h-4 text-emerald-100" />
          )}
        </button>
      </div>

      {selectedCustomer && isScheduleModalOpen && (
        <ScheduleReminderModal
          isOpen={isScheduleModalOpen}
          onClose={() => {
            setIsScheduleModalOpen(false);
            refreshRemindersState();
          }}
          customer={selectedCustomer}
          bills={bills}
          initialBillId={scheduleModalBillId}
          onReminderScheduled={refreshRemindersState}
        />
      )}

      {isRemindersListOpen && (
        <ScheduledRemindersListModal
          isOpen={isRemindersListOpen}
          onClose={() => {
            setIsRemindersListOpen(false);
            refreshRemindersState();
          }}
          customerId={selectedCustomer?.id}
          customerName={selectedCustomer?.name}
        />
      )}

      <OpeningBalanceImportModal
        isOpen={showOpeningImportModal}
        onClose={() => setShowOpeningImportModal(false)}
        existingParties={parties}
        defaultType="customer"
        onImportParties={(list) => {
          list.forEach((p) => onAddParty?.(p));
        }}
      />

    </div>
  );
};

