import React, { useState, useEffect } from 'react';
import {
  Building2,
  Upload,
  FileCheck2,
  AlertCircle,
  AlertTriangle,
  Check,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Layers,
  Sparkles,
  Bot,
  CheckCircle2,
  Zap,
  HelpCircle,
  Search,
  BookMarked,
  Save,
  X,
  FileText,
  UserCheck,
  CheckSquare,
  Sliders,
  Filter,
  ArrowDownLeft,
  ArrowUpRight,
  User,
  ShoppingBag,
  Building,
  Tag,
  CheckSquare2,
  Plus,
  Trash2,
  Edit3,
  Settings2,
  FolderPlus,
  SlidersHorizontal,
  Scale,
  ArrowUpDown,
  TrendingUp,
  TrendingDown,
  CalendarClock,
  FileDiff,
  AlertOctagon,
  ArrowLeftRight,
} from 'lucide-react';
import { Party, Bill, CustomerPayment, BankTransaction } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { VoiceMicButton } from './VoiceMicButton';
import * as XLSX from 'xlsx';

export const STANDARD_EXPENSE_CATEGORIES = [
  'Software & Cloud Services',
  'Office Supplies & Stationery',
  'Travel & Conveyance',
  'Utilities & Electricity',
  'Food, Meals & Entertainment',
  'Salaries & Staff Wages',
  'Freight & Transportation',
  'Rent & Premises Maintenance',
  'Professional & Legal Fees',
  'Advertising & Marketing',
  'Bank Charges & Interest',
  'Raw Materials & Packaging',
  'Customer Sales Revenue',
  'Miscellaneous Expense',
] as const;

export interface BillMatchWarning {
  isMatch: boolean;
  matchedBill?: Bill;
  matchType: 'exact_payment' | 'bill_details' | 'utr_duplicate' | 'fully_paid_bill';
  warningMessage: string;
  matchedBillNumber?: string;
  matchedCustomerName?: string;
  matchedDate?: string;
  matchedAmount?: number;
  isFullyPaid?: boolean;
}

export interface ExtendedBankTx extends BankTransaction {
  aiMatchScore?: number; // 0 to 100
  aiMatchReason?: string;
  aiSuggestedBillId?: string;
  aiSuggestedPartyName?: string;
  partyType?: 'customer' | 'supplier' | 'both';
  category?: string; // Expense Category or Revenue Account
  matchedRuleId?: string;
  billMatchWarning?: BillMatchWarning | null;
}

export const checkExistingBillMatch = (
  txn: { date: string; amount: number; description: string; referenceNo: string },
  bills: Bill[],
  parties: Party[]
): BillMatchWarning | null => {
  if (!txn || !txn.amount) return null;
  const descLower = (txn.description || '').toLowerCase();
  const cleanDesc = descLower.replace(/[^a-z0-9]/g, '');
  const refKey = (txn.referenceNo || '').trim().toLowerCase();

  // 1. Check if UTR/Ref or payment details match an existing customer payment logged on any bill
  for (const bill of bills) {
    for (const payment of bill.customerPayments || []) {
      const pRef = payment.referenceNo?.trim().toLowerCase();

      // Match UTR/Ref
      if (refKey && pRef && pRef === refKey) {
        return {
          isMatch: true,
          matchedBill: bill,
          matchType: 'utr_duplicate',
          warningMessage: `Duplicate UTR Reference: Payment of ${formatCurrency(payment.amount)} with Ref "${payment.referenceNo}" is already recorded on Invoice #${bill.billNumber} (${bill.customerName}) on ${payment.date}.`,
          matchedBillNumber: bill.billNumber,
          matchedCustomerName: bill.customerName,
          matchedDate: payment.date,
          matchedAmount: payment.amount,
          isFullyPaid: bill.customerPaymentStatus === 'fully_paid' || bill.customerBalanceDue <= 0,
        };
      }

      // Exact payment amount & date match on this bill
      if (payment.amount === txn.amount && payment.date === txn.date) {
        return {
          isMatch: true,
          matchedBill: bill,
          matchType: 'exact_payment',
          warningMessage: `Duplicate Payment Entry: Payment of ${formatCurrency(payment.amount)} dated ${payment.date} already exists on Invoice #${bill.billNumber} (${bill.customerName}).`,
          matchedBillNumber: bill.billNumber,
          matchedCustomerName: bill.customerName,
          matchedDate: payment.date,
          matchedAmount: payment.amount,
          isFullyPaid: bill.customerPaymentStatus === 'fully_paid' || bill.customerBalanceDue <= 0,
        };
      }
    }
  }

  // 2. Check if Transaction Date, Amount, Description match an existing Bill in the system
  for (const bill of bills) {
    const rawBillNum = bill.billNumber.toLowerCase();
    const cleanBillNum = rawBillNum.replace(/[^a-z0-9]/g, '');
    const custNameLower = bill.customerName.toLowerCase();
    const cleanCustName = custNameLower.replace(/[^a-z0-9]/g, '');

    const hasBillNum = cleanBillNum.length >= 3 && cleanDesc.includes(cleanBillNum);
    const hasCustName = cleanCustName.length >= 3 && (descLower.includes(custNameLower) || cleanDesc.includes(cleanCustName));

    const amountMatchesTotal = Math.abs(bill.totalSaleAmount - txn.amount) < 1;
    const amountMatchesDue = Math.abs(bill.customerBalanceDue - txn.amount) < 1;

    // Date comparison (exact date match or due date match)
    const exactDateMatch = bill.date === txn.date || bill.dueDate === txn.date;

    const isFullyPaid = bill.customerPaymentStatus === 'fully_paid' || bill.customerBalanceDue <= 0;

    // Case A: Invoice # in description AND Amount matches total or balance due
    if (hasBillNum && (amountMatchesTotal || amountMatchesDue)) {
      return {
        isMatch: true,
        matchedBill: bill,
        matchType: isFullyPaid ? 'fully_paid_bill' : 'bill_details',
        warningMessage: `Matches Existing Bill #${bill.billNumber} (${bill.customerName}): Invoice Date ${bill.date}, Total ${formatCurrency(bill.totalSaleAmount)}${isFullyPaid ? ' — ALREADY FULLY PAID' : ` (Balance Due: ${formatCurrency(bill.customerBalanceDue)})`}.`,
        matchedBillNumber: bill.billNumber,
        matchedCustomerName: bill.customerName,
        matchedDate: bill.date,
        matchedAmount: bill.totalSaleAmount,
        isFullyPaid,
      };
    }

    // Case B: Customer Name in description AND Amount matches total AND Date matches
    if (hasCustName && amountMatchesTotal && exactDateMatch) {
      return {
        isMatch: true,
        matchedBill: bill,
        matchType: isFullyPaid ? 'fully_paid_bill' : 'bill_details',
        warningMessage: `Matches Existing Bill #${bill.billNumber} (${bill.customerName}): Exact Date (${bill.date}) & Amount (${formatCurrency(bill.totalSaleAmount)})${isFullyPaid ? ' — ALREADY FULLY PAID' : ''}.`,
        matchedBillNumber: bill.billNumber,
        matchedCustomerName: bill.customerName,
        matchedDate: bill.date,
        matchedAmount: bill.totalSaleAmount,
        isFullyPaid,
      };
    }

    // Case C: Date + Amount match AND (Description has customer or bill match)
    if (amountMatchesTotal && exactDateMatch && (hasCustName || hasBillNum)) {
      return {
        isMatch: true,
        matchedBill: bill,
        matchType: isFullyPaid ? 'fully_paid_bill' : 'bill_details',
        warningMessage: `Existing Bill Match: Invoice #${bill.billNumber} for ${bill.customerName} on ${bill.date} (${formatCurrency(bill.totalSaleAmount)}).`,
        matchedBillNumber: bill.billNumber,
        matchedCustomerName: bill.customerName,
        matchedDate: bill.date,
        matchedAmount: bill.totalSaleAmount,
        isFullyPaid,
      };
    }
  }

  return null;
};

export interface SystemPaymentRecord {
  id: string;
  billId: string;
  billNumber: string;
  customerId: string;
  customerName: string;
  amount: number;
  date: string;
  referenceNo?: string;
  mode: string;
  notes?: string;
}

export interface ReconciliationItem {
  id: string;
  status: 'reconciled' | 'amount_mismatch' | 'date_mismatch' | 'unrecorded_in_system' | 'unmatched_system_payment';
  systemPayment?: SystemPaymentRecord;
  bankTx?: ExtendedBankTx;
  amountDiff?: number; // bankTx.amount - systemPayment.amount
  dateDiffDays?: number; // bankTx date vs systemPayment date
  discrepancyReason: string;
}

export function computeReconciliationSummary(
  parsedTxns: ExtendedBankTx[],
  bills: Bill[],
  parties: Party[]
) {
  // 1. Gather all system customer payments
  const systemPayments: SystemPaymentRecord[] = [];
  bills.forEach((b) => {
    (b.customerPayments || []).forEach((p) => {
      systemPayments.push({
        id: p.id,
        billId: b.id,
        billNumber: b.billNumber,
        customerId: b.customerId,
        customerName: b.customerName,
        amount: p.amount,
        date: p.date,
        referenceNo: p.referenceNo,
        mode: p.mode,
        notes: p.notes,
      });
    });
  });

  // 2. Filter bank credit / deposit transactions
  const creditTxns = parsedTxns.filter((t) => t.type === 'credit');

  const usedSystemPaymentIds = new Set<string>();
  const usedBankTxIds = new Set<string>();
  const items: ReconciliationItem[] = [];

  // Matcher loop: pair up creditTxns and systemPayments
  creditTxns.forEach((tx) => {
    let matchedPay: SystemPaymentRecord | undefined;

    // Strategy 1: Reference No / UTR match
    if (tx.referenceNo && tx.referenceNo.trim().length > 2) {
      const cleanRef = tx.referenceNo.trim().toLowerCase();
      matchedPay = systemPayments.find(
        (sp) =>
          !usedSystemPaymentIds.has(sp.id) &&
          sp.referenceNo &&
          sp.referenceNo.trim().toLowerCase() === cleanRef
      );
    }

    if (!matchedPay && tx.description) {
      const descLower = tx.description.toLowerCase();
      matchedPay = systemPayments.find(
        (sp) =>
          !usedSystemPaymentIds.has(sp.id) &&
          sp.referenceNo &&
          sp.referenceNo.trim().length > 2 &&
          descLower.includes(sp.referenceNo.trim().toLowerCase())
      );
    }

    // Strategy 2: Bill ID match
    if (!matchedPay && (tx.matchedBillId || tx.aiSuggestedBillId)) {
      const targetBillId = tx.matchedBillId || tx.aiSuggestedBillId;
      matchedPay = systemPayments.find(
        (sp) => !usedSystemPaymentIds.has(sp.id) && sp.billId === targetBillId
      );
    }

    // Strategy 3: Customer ID + Amount match
    if (!matchedPay && tx.matchedPartyId) {
      matchedPay = systemPayments.find(
        (sp) =>
          !usedSystemPaymentIds.has(sp.id) &&
          sp.customerId === tx.matchedPartyId &&
          Math.abs(sp.amount - tx.amount) < 1
      );
    }

    if (matchedPay) {
      usedSystemPaymentIds.add(matchedPay.id);
      usedBankTxIds.add(tx.id);

      const amountDiff = tx.amount - matchedPay.amount;
      const bDate = new Date(tx.date).getTime();
      const sDate = new Date(matchedPay.date).getTime();
      const dateDiffDays = isNaN(bDate) || isNaN(sDate) ? 0 : Math.round((bDate - sDate) / (1000 * 60 * 60 * 24));

      const isAmtDiff = Math.abs(amountDiff) >= 0.01;
      const isDateDiff = Math.abs(dateDiffDays) > 2;

      let status: ReconciliationItem['status'] = 'reconciled';
      let discrepancyReason = '';

      if (!isAmtDiff && !isDateDiff) {
        status = 'reconciled';
        discrepancyReason = 'Fully Reconciled — Exact Amount & Date Match';
      } else if (isAmtDiff && isDateDiff) {
        status = 'amount_mismatch';
        discrepancyReason = `Amount Mismatch (${amountDiff > 0 ? '+' : ''}${formatCurrency(amountDiff)}) & Date Offset (${Math.abs(dateDiffDays)} days)`;
      } else if (isAmtDiff) {
        status = 'amount_mismatch';
        discrepancyReason = `Amount Discrepancy: Bank Deposit ${formatCurrency(tx.amount)} vs System Payment ${formatCurrency(matchedPay.amount)} (Diff: ${amountDiff > 0 ? '+' : ''}${formatCurrency(amountDiff)})`;
      } else {
        status = 'date_mismatch';
        discrepancyReason = `Date Discrepancy: Bank recorded on ${tx.date} vs System payment date ${matchedPay.date} (${Math.abs(dateDiffDays)} day(s) offset)`;
      }

      items.push({
        id: `recon-pair-${tx.id}-${matchedPay.id}`,
        status,
        systemPayment: matchedPay,
        bankTx: tx,
        amountDiff,
        dateDiffDays,
        discrepancyReason,
      });
    } else {
      // Unrecorded in system
      items.push({
        id: `recon-bank-${tx.id}`,
        status: 'unrecorded_in_system',
        bankTx: tx,
        discrepancyReason: `Bank deposit of ${formatCurrency(tx.amount)} received on ${tx.date}, but no matching Customer Payment recorded in System.`,
      });
    }
  });

  // System payments not matched in bank statement
  systemPayments.forEach((sp) => {
    if (!usedSystemPaymentIds.has(sp.id)) {
      items.push({
        id: `recon-system-${sp.id}`,
        status: 'unmatched_system_payment',
        systemPayment: sp,
        discrepancyReason: `Customer Payment of ${formatCurrency(sp.amount)} recorded on ${sp.date} (#${sp.billNumber}), but missing in Bank Statement.`,
      });
    }
  });

  const totalSystemPaymentsAmount = systemPayments.reduce((acc, p) => acc + p.amount, 0);
  const totalBankCreditsAmount = creditTxns.reduce((acc, t) => acc + t.amount, 0);

  const reconciledCount = items.filter((i) => i.status === 'reconciled').length;
  const amountMismatchCount = items.filter((i) => i.status === 'amount_mismatch').length;
  const dateMismatchCount = items.filter((i) => i.status === 'date_mismatch').length;
  const unrecordedInSystemCount = items.filter((i) => i.status === 'unrecorded_in_system').length;
  const unmatchedSystemPaymentCount = items.filter((i) => i.status === 'unmatched_system_payment').length;

  const totalDiscrepancyCount = amountMismatchCount + dateMismatchCount + unrecordedInSystemCount + unmatchedSystemPaymentCount;

  return {
    reconciliationItems: items,
    totalSystemPaymentsCount: systemPayments.length,
    totalSystemPaymentsAmount,
    totalBankCreditsCount: creditTxns.length,
    totalBankCreditsAmount,
    reconciledCount,
    amountMismatchCount,
    dateMismatchCount,
    unrecordedInSystemCount,
    unmatchedSystemPaymentCount,
    totalDiscrepancyCount,
  };
}

export interface CustomMatchingRule {
  id: string;
  keyword: string;
  partyId?: string;
  partyName?: string;
  partyType?: 'customer' | 'supplier';
  billId?: string;
  category?: string; // e.g. "Software & Cloud Services", "Office Supplies & Stationery"
  txType?: 'debit' | 'credit' | 'all';
}

export const DEFAULT_SMART_PRESET_RULES: Omit<CustomMatchingRule, 'id'>[] = [
  { keyword: 'google cloud', category: 'Software & Cloud Services', txType: 'debit' },
  { keyword: 'office depot', category: 'Office Supplies & Stationery', txType: 'debit' },
  { keyword: 'aws', category: 'Software & Cloud Services', txType: 'debit' },
  { keyword: 'uber', category: 'Travel & Conveyance', txType: 'debit' },
  { keyword: 'swiggy', category: 'Food, Meals & Entertainment', txType: 'debit' },
  { keyword: 'zomato', category: 'Food, Meals & Entertainment', txType: 'debit' },
  { keyword: 'electricity', category: 'Utilities & Electricity', txType: 'debit' },
  { keyword: 'bluedart', category: 'Freight & Transportation', txType: 'debit' },
  { keyword: 'petrol', category: 'Travel & Conveyance', txType: 'debit' },
  { keyword: 'razorpay', category: 'Bank Charges & Interest', txType: 'debit' },
];

interface BankStatementImporterProps {
  parties: Party[];
  bills: Bill[];
  onAddCustomerPayment: (billId: string, payment: Omit<CustomerPayment, 'id'>) => void;
}

export const BankStatementImporter: React.FC<BankStatementImporterProps> = ({
  parties,
  bills,
  onAddCustomerPayment,
}) => {
  const [pasteText, setPasteText] = useState('');
  const [parsedTxns, setParsedTxns] = useState<ExtendedBankTx[]>(() => {
    try {
      const stored = localStorage.getItem('jainam_bank_last_imported_txns');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn('Failed to load cached bank transactions', e);
    }
    return [];
  });

  useEffect(() => {
    if (parsedTxns.length > 0) {
      try {
        localStorage.setItem('jainam_bank_last_imported_txns', JSON.stringify(parsedTxns));
      } catch (e) {
        console.warn('Failed to save bank txns to local storage', e);
      }
    }
  }, [parsedTxns]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAiMatching, setIsAiMatching] = useState(false);
  const [postedCount, setPostedCount] = useState(0);

  // Table View & Threshold Filters
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(80);
  const [activeTabFilter, setActiveTabFilter] = useState<'all' | 'needs_review' | 'matched' | 'duplicate_warnings' | 'posted'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Bulk Selection & Bulk Action state
  const [selectedTxIds, setSelectedTxIds] = useState<string[]>([]);
  const [bulkPartyId, setBulkPartyId] = useState<string>('');

  // Manual Assistance Modal State
  const [assistingTx, setAssistingTx] = useState<ExtendedBankTx | null>(null);
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [selectedBillId, setSelectedBillId] = useState<string>('');
  const [selectedAssistCategory, setSelectedAssistCategory] = useState<string>('');
  const [ruleKeyword, setRuleKeyword] = useState<string>('');
  const [saveRuleCheckbox, setSaveRuleCheckbox] = useState<boolean>(true);

  const handleAssistMapping = (tx: ExtendedBankTx) => {
    setAssistingTx(tx);
    setSelectedPartyId(tx.matchedPartyId || '');
    setSelectedBillId(tx.matchedBillId || tx.aiSuggestedBillId || '');
    setSelectedAssistCategory(tx.category || '');
    setRuleKeyword(tx.description ? tx.description.slice(0, 15) : '');
  };

  // Smart Rules Manager Modal State
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [ruleFormKeyword, setRuleFormKeyword] = useState('');
  const [ruleFormCategory, setRuleFormCategory] = useState('');
  const [ruleFormPartyId, setRuleFormPartyId] = useState('');
  const [ruleFormTxType, setRuleFormTxType] = useState<'all' | 'debit' | 'credit'>('all');
  const [ruleSearchTerm, setRuleSearchTerm] = useState('');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // Reconciliation Summary Modal & Filter State
  const [isReconciliationModalOpen, setIsReconciliationModalOpen] = useState(false);
  const [reconciliationFilter, setReconciliationFilter] = useState<
    'all' | 'discrepancies' | 'amount_mismatch' | 'date_mismatch' | 'unrecorded_in_system' | 'unmatched_system_payment' | 'reconciled'
  >('all');
  const [reconciliationSearch, setReconciliationSearch] = useState('');

  // Calculate reactive reconciliation metrics
  const reconSummary = computeReconciliationSummary(parsedTxns, bills, parties);

  // Saved Learned Matching Rules from localStorage
  const [customRules, setCustomRules] = useState<CustomMatchingRule[]>(() => {
    try {
      const stored = localStorage.getItem('jainam_bank_matching_rules');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Save rules to localStorage
  const saveCustomRule = (
    keyword: string,
    partyId?: string,
    partyName?: string,
    partyType?: 'customer' | 'supplier',
    billId?: string,
    category?: string,
    txType: 'debit' | 'credit' | 'all' = 'all'
  ) => {
    if (!keyword.trim()) return;
    const cleanKw = keyword.trim().toLowerCase();
    const newRule: CustomMatchingRule = {
      id: editingRuleId || `rule-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      keyword: cleanKw,
      partyId: partyId || undefined,
      partyName: partyName || undefined,
      partyType,
      billId: billId || undefined,
      category: category || undefined,
      txType,
    };

    setCustomRules((prev) => {
      const filtered = prev.filter((r) => r.keyword !== cleanKw && r.id !== editingRuleId);
      const updated = [newRule, ...filtered];
      localStorage.setItem('jainam_bank_matching_rules', JSON.stringify(updated));
      return updated;
    });

    setEditingRuleId(null);
  };

  const removeCustomRule = (ruleId: string) => {
    setCustomRules((prev) => {
      const updated = prev.filter((r) => r.id !== ruleId);
      localStorage.setItem('jainam_bank_matching_rules', JSON.stringify(updated));
      return updated;
    });
  };

  // Populate preset rules with 1 click
  const handleLoadDefaultPresets = () => {
    setCustomRules((prev) => {
      const existingKws = new Set(prev.map((r) => r.keyword.toLowerCase()));
      const newPresets: CustomMatchingRule[] = DEFAULT_SMART_PRESET_RULES.filter(
        (p) => !existingKws.has(p.keyword.toLowerCase())
      ).map((p, idx) => ({
        ...p,
        id: `preset-${Date.now()}-${idx}`,
      }));

      const updated = [...newPresets, ...prev];
      localStorage.setItem('jainam_bank_matching_rules', JSON.stringify(updated));
      return updated;
    });
  };

  // Categorize parties
  const customerParties = parties.filter((p) => p.type === 'customer' || p.type === 'both');
  const supplierParties = parties.filter((p) => p.type === 'supplier' || p.type === 'both');

  // Extract existing UTR references to flag duplicates
  const existingUtrs = new Set(
    bills.flatMap((b) => b.customerPayments || []).map((p) => p.referenceNo?.trim().toLowerCase()).filter(Boolean)
  );

  // AI Auto-Match Engine logic with Smart Rules Integration & Expense Category Assignment
  const analyzeAndMatchTx = (
    rowStr: string,
    amount: number,
    txType: 'credit' | 'debit' = 'credit'
  ): {
    matchedParty?: Party;
    matchedBill?: Bill;
    suggestedCategory?: string;
    matchedRuleId?: string;
    score: number;
    reason: string;
  } => {
    const textLower = rowStr.toLowerCase();
    const openBills = bills.filter((b) => b.customerBalanceDue > 0);

    // 0. Check Learned Custom / Smart Rules First
    for (const rule of customRules) {
      const kw = rule.keyword.toLowerCase().trim();
      const ruleTxType = rule.txType || 'all';
      if (ruleTxType !== 'all' && ruleTxType !== txType) continue;

      if (kw && textLower.includes(kw)) {
        const foundParty = rule.partyId ? parties.find((p) => p.id === rule.partyId) : undefined;
        const foundBill = rule.billId ? openBills.find((b) => b.id === rule.billId) : undefined;

        const partyName = foundParty?.name || rule.partyName;
        const details: string[] = [];
        if (rule.category) details.push(`Category: ${rule.category}`);
        if (partyName) details.push(`Party: ${partyName}`);

        return {
          matchedParty: foundParty,
          matchedBill: foundBill || (foundParty ? openBills.find((b) => b.customerId === foundParty.id && Math.abs(b.customerBalanceDue - amount) < 1) : undefined),
          suggestedCategory: rule.category,
          matchedRuleId: rule.id,
          score: 98,
          reason: `⚡ Smart Rule: Matches "${rule.keyword.toUpperCase()}" ${details.length ? `(${details.join(' • ')})` : ''}`,
        };
      }
    }

    let bestParty: Party | undefined = undefined;
    let bestBill: Bill | undefined = undefined;
    let highestScore = 0;
    let reasons: string[] = [];

    // Target relevant parties based on transaction type (credit = customer receipts, debit = vendor payments)
    const candidateParties = txType === 'debit' ? (supplierParties.length ? supplierParties : parties) : (customerParties.length ? customerParties : parties);

    // 1. Party Name / Keyword Scanning
    for (const party of candidateParties) {
      const nameLower = party.name.toLowerCase();
      const words = nameLower.split(' ').filter((w) => w.length >= 3);

      let partyMatchScore = 0;
      if (textLower.includes(nameLower)) {
        partyMatchScore = 55; // Exact party name match
      } else if (words.some((w) => textLower.includes(w))) {
        partyMatchScore = 35; // Partial word match
      }

      if (partyMatchScore > 0) {
        // Find open bills for this party if customer
        const partyBills = openBills.filter(
          (b) => b.customerId === party.id || b.customerName.toLowerCase() === party.name.toLowerCase()
        );

        for (const bill of partyBills) {
          let currentScore = partyMatchScore;
          let currentReasons: string[] = [`Party: ${party.name}`];

          // Amount matching
          if (Math.abs(bill.customerBalanceDue - amount) < 1) {
            currentScore += 35; // Exact balance due match
            currentReasons.push(`Exact Due Balance (${formatCurrency(bill.customerBalanceDue)})`);
          } else if (Math.abs(bill.totalSaleAmount - amount) < 1) {
            currentScore += 25; // Exact total bill match
            currentReasons.push(`Exact Bill Total (${formatCurrency(bill.totalSaleAmount)})`);
          } else if (amount <= bill.customerBalanceDue) {
            currentScore += 10; // Partial payment capability
            currentReasons.push('Partial Payment');
          }

          // Bill number matching
          const cleanBillNum = bill.billNumber.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (cleanBillNum && textLower.includes(cleanBillNum)) {
            currentScore += 20;
            currentReasons.push(`Invoice #${bill.billNumber} in narration`);
          }

          if (currentScore > highestScore) {
            highestScore = currentScore;
            bestParty = party;
            bestBill = bill;
            reasons = currentReasons;
          }
        }

        // If no open bill found but party matched
        if (partyBills.length === 0 && partyMatchScore > highestScore) {
          highestScore = partyMatchScore;
          bestParty = party;
          reasons = [`Party: ${party.name} (${party.type === 'supplier' ? 'Supplier' : 'Customer'})`];
        }
      }
    }

    // 2. Global Bill Search if no party was found yet
    if (!bestParty) {
      for (const bill of openBills) {
        let currentScore = 0;
        let currentReasons: string[] = [];

        // Check bill number in narration
        const cleanBillNum = bill.billNumber.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (cleanBillNum && textLower.includes(cleanBillNum)) {
          currentScore += 45;
          currentReasons.push(`Invoice #${bill.billNumber}`);
        }

        // Check amount match
        if (Math.abs(bill.customerBalanceDue - amount) < 1) {
          currentScore += 40;
          currentReasons.push(`Exact Balance Due (${formatCurrency(bill.customerBalanceDue)})`);
        }

        if (currentScore > highestScore && currentScore >= 40) {
          highestScore = currentScore;
          bestBill = bill;
          const foundCust = parties.find((c) => c.id === bill.customerId || c.name === bill.customerName);
          bestParty = foundCust || ({ id: bill.customerId, name: bill.customerName, type: 'customer' } as Party);
          reasons = currentReasons;
        }
      }
    }

    const finalScore = Math.min(100, Math.max(0, highestScore));
    const reasonText = reasons.length > 0 ? reasons.join(' • ') : 'Low confidence — Select Quick Match party below';

    return {
      matchedParty: bestParty,
      matchedBill: bestBill,
      score: finalScore,
      reason: reasonText,
    };
  };

  // Handle File Upload (Excel, CSV, or PDF)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    const fileName = file.name.toLowerCase();

    if (fileName.endsWith('.pdf')) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const rawText = evt.target?.result as string;
          const lines = rawText
            .split(/\r?\n/)
            .filter((l) => l.trim().length > 10 && (/\d+/.test(l) || /upi|neft|rtgs|imps|credit|debit|dep/i.test(l)));

          if (lines.length > 0) {
            parseRows(lines);
          } else {
            alert('PDF text extracted! You can also copy and paste the bank statement text directly into Option B.');
            setPasteText(rawText);
          }
        } catch (err) {
          console.error('Error reading PDF:', err);
          alert('Could not auto-extract text from PDF. Please copy the bank statement text and paste into Option B below.');
        } finally {
          setIsProcessing(false);
        }
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const bstr = evt.target?.result;
          const wb = XLSX.read(bstr, { type: 'binary' });
          const wsname = wb.SheetNames[0];
          const ws = wb.Sheets[wsname];
          const rows: any[] = XLSX.utils.sheet_to_json(ws, { header: 1 });

          parseRows(rows);
        } catch (err) {
          console.error('Error parsing bank statement file:', err);
          alert('Error reading Excel/CSV file. Ensure file format is valid .xlsx or .csv');
        } finally {
          setIsProcessing(false);
        }
      };
      reader.readAsBinaryString(file);
    }
  };

  // Parse rows or text lines
  const parseRows = (rows: any[]) => {
    const list: ExtendedBankTx[] = [];

    rows.forEach((row, idx) => {
      if (idx === 0) return; // skip header
      const rowStr = Array.isArray(row) ? row.join(' ') : String(row);
      if (!rowStr.trim()) return;

      // Extract date
      const dateMatch = rowStr.match(/\d{2}[-/.]\d{2}[-/.]\d{2,4}/);
      const date = dateMatch ? dateMatch[0] : new Date().toISOString().slice(0, 10);

      // Debit vs Credit detection
      const isDebit = /dr\b|debit|withdrawal|paid to|sent to/i.test(rowStr) && !/cr\b|credit|received/i.test(rowStr);
      const txType = isDebit ? 'debit' : 'credit';

      // Amounts
      const amounts = rowStr.match(/₹?\s?\d+[\d,]*\.\d{2}|\b\d{3,7}\b/g);
      let amount = 0;
      if (amounts) {
        const parsedAmts = amounts.map((a) => parseFloat(a.replace(/[^0-9.]/g, ''))).filter((a) => a > 0);
        if (parsedAmts.length > 0) {
          amount = Math.max(...parsedAmts);
        }
      }

      if (amount <= 0) return;

      // UTR / Reference
      const utrMatch = rowStr.match(/UTR[A-Z0-9]+|NEFT[A-Z0-9]+|UPI\/\d+|IMPS\/\d+|\b\d{12}\b/i);
      const referenceNo = utrMatch ? utrMatch[0] : `REF-${Date.now()}-${idx}`;

      // Duplicate Check
      const refKey = referenceNo.trim().toLowerCase();
      const isDuplicate = existingUtrs.has(refKey) || list.some((t) => t.referenceNo.trim().toLowerCase() === refKey);

      // Run AI Match analysis
      const matchRes = analyzeAndMatchTx(rowStr, amount, txType);

      list.push({
        id: `bt-${Date.now()}-${idx}`,
        date,
        description: rowStr.slice(0, 140),
        amount,
        type: txType,
        referenceNo,
        matchedPartyId: matchRes.matchedParty?.id,
        matchedPartyName: matchRes.matchedParty?.name,
        matchedBillId: matchRes.matchedBill?.id,
        category: matchRes.suggestedCategory,
        matchedRuleId: matchRes.matchedRuleId,
        aiMatchScore: matchRes.score,
        aiMatchReason: matchRes.reason,
        aiSuggestedBillId: matchRes.matchedBill?.id,
        aiSuggestedPartyName: matchRes.matchedParty?.name,
        partyType: matchRes.matchedParty?.type as any,
        isDuplicate,
        status: isDuplicate ? 'ignored' : 'pending',
      });
    });

    setParsedTxns(list);
    setSelectedTxIds([]);
  };

  const handlePasteParse = () => {
    if (!pasteText.trim()) return;
    const lines = pasteText.split('\n');
    parseRows(lines);
  };

  // Run or re-run AI Auto-Match across all parsed transactions
  const handleAiAutoMatchAll = () => {
    setIsAiMatching(true);
    setTimeout(() => {
      setParsedTxns((prev) =>
        prev.map((t) => {
          const res = analyzeAndMatchTx(t.description, t.amount, t.type);
          return {
            ...t,
            matchedPartyId: res.matchedParty?.id || t.matchedPartyId,
            matchedPartyName: res.matchedParty?.name || t.matchedPartyName,
            matchedBillId: res.matchedBill?.id || t.matchedBillId,
            category: res.suggestedCategory || t.category,
            matchedRuleId: res.matchedRuleId || t.matchedRuleId,
            aiMatchScore: res.score,
            aiMatchReason: res.reason,
            aiSuggestedBillId: res.matchedBill?.id || t.aiSuggestedBillId,
            aiSuggestedPartyName: res.matchedParty?.name || t.aiSuggestedPartyName,
            partyType: (res.matchedParty?.type as any) || t.partyType,
          };
        })
      );
      setIsAiMatching(false);
    }, 400);
  };

  // Re-evaluate current transactions against active Smart Rules
  const handleReapplyRules = () => {
    let matchCount = 0;
    setParsedTxns((prev) =>
      prev.map((t) => {
        const res = analyzeAndMatchTx(t.description, t.amount, t.type);
        if (res.suggestedCategory || res.matchedParty) matchCount++;
        return {
          ...t,
          matchedPartyId: res.matchedParty?.id || t.matchedPartyId,
          matchedPartyName: res.matchedParty?.name || t.matchedPartyName,
          matchedBillId: res.matchedBill?.id || t.matchedBillId,
          category: res.suggestedCategory || t.category,
          matchedRuleId: res.matchedRuleId || t.matchedRuleId,
          aiMatchScore: Math.max(res.score, t.aiMatchScore || 0),
          aiMatchReason: res.reason || t.aiMatchReason,
          aiSuggestedBillId: res.matchedBill?.id || t.aiSuggestedBillId,
          aiSuggestedPartyName: res.matchedParty?.name || t.aiSuggestedPartyName,
          partyType: (res.matchedParty?.type as any) || t.partyType,
        };
      })
    );
    alert(`⚡ Smart Rules Engine complete! Re-evaluated loaded statement against ${customRules.length} rule(s). Auto-categorized ${matchCount} row(s).`);
  };

  // Handle inline Expense Category update
  const handleInlineCategoryChange = (txId: string, category: string) => {
    setParsedTxns((prev) =>
      prev.map((t) => (t.id === txId ? { ...t, category } : t))
    );
  };

  // Inline Quick Match selection for Party
  const handleQuickMatchParty = (txId: string, partyId: string) => {
    const selectedParty = parties.find((p) => p.id === partyId);
    if (!selectedParty) {
      // Clear match
      setParsedTxns((prev) =>
        prev.map((t) =>
          t.id === txId
            ? {
                ...t,
                matchedPartyId: undefined,
                matchedPartyName: undefined,
                matchedBillId: undefined,
                aiSuggestedBillId: undefined,
                aiSuggestedPartyName: undefined,
                aiMatchScore: 0,
                aiMatchReason: 'Manual Unmatched',
              }
            : t
        )
      );
      return;
    }

    // Auto find open bill for this party if customer
    const partyBills = bills.filter((b) => b.customerId === partyId && b.customerBalanceDue > 0);
    const suggestedBill = partyBills[0];

    setParsedTxns((prev) =>
      prev.map((t) => {
        if (t.id === txId) {
          return {
            ...t,
            matchedPartyId: selectedParty.id,
            matchedPartyName: selectedParty.name,
            matchedBillId: suggestedBill?.id,
            aiSuggestedBillId: suggestedBill?.id,
            aiSuggestedPartyName: selectedParty.name,
            partyType: selectedParty.type as any,
            aiMatchScore: 100, // Manually verified
            aiMatchReason: `User Verified: ${selectedParty.name}${suggestedBill ? ` (#${suggestedBill.billNumber})` : ''}`,
          };
        }
        return t;
      })
    );
  };

  // Inline Quick Match selection for Bill
  const handleQuickMatchBill = (txId: string, billId: string) => {
    const selectedBill = bills.find((b) => b.id === billId);
    setParsedTxns((prev) =>
      prev.map((t) => {
        if (t.id === txId) {
          return {
            ...t,
            matchedBillId: billId || undefined,
            aiSuggestedBillId: billId || undefined,
            aiMatchReason: selectedBill
              ? `Linked Invoice #${selectedBill.billNumber} (Due ${formatCurrency(selectedBill.customerBalanceDue)})`
              : t.aiMatchReason,
          };
        }
        return t;
      })
    );
  };

  // Toggle selection for a single transaction row
  const toggleSelectTx = (id: string) => {
    setSelectedTxIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Select/Deselect all visible non-posted transactions
  const toggleSelectAll = (selectableIds: string[]) => {
    const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedTxIds.includes(id));
    if (allSelected) {
      setSelectedTxIds((prev) => prev.filter((id) => !selectableIds.includes(id)));
    } else {
      setSelectedTxIds((prev) => Array.from(new Set([...prev, ...selectableIds])));
    }
  };

  // Bulk Apply Quick Match Party to all selected rows
  const handleBulkApplyParty = () => {
    if (!bulkPartyId) {
      alert('Please select a party account from the dropdown to apply in bulk.');
      return;
    }
    if (selectedTxIds.length === 0) {
      alert('Please select at least one row using the checkboxes.');
      return;
    }

    const partyObj = parties.find((p) => p.id === bulkPartyId);
    if (!partyObj) return;

    setParsedTxns((prev) =>
      prev.map((t) => {
        if (selectedTxIds.includes(t.id) && t.status !== 'posted') {
          // Auto link open invoice if available
          const partyBills = bills.filter((b) => b.customerId === partyObj.id && b.customerBalanceDue > 0);
          const suggestedBill = partyBills[0];

          return {
            ...t,
            matchedPartyId: partyObj.id,
            matchedPartyName: partyObj.name,
            matchedBillId: suggestedBill?.id,
            aiSuggestedBillId: suggestedBill?.id,
            aiSuggestedPartyName: partyObj.name,
            partyType: partyObj.type as any,
            aiMatchScore: 100,
            aiMatchReason: `Bulk Quick Match: Assigned ${partyObj.name}${suggestedBill ? ` (#${suggestedBill.billNumber})` : ''}`,
          };
        }
        return t;
      })
    );

    alert(`Successfully applied "${partyObj.name}" Quick Match party assignment to ${selectedTxIds.length} selected transaction(s)!`);
  };

  // Bulk Post Selected Payments
  const handleBulkPostSelected = () => {
    const eligible = parsedTxns.filter(
      (t) => selectedTxIds.includes(t.id) && t.status === 'pending' && (t.matchedBillId || t.aiSuggestedBillId)
    );

    if (eligible.length === 0) {
      alert('None of the selected rows have a linked invoice or party ready to post. Use Quick Match first.');
      return;
    }

    let count = 0;
    eligible.forEach((t) => {
      const targetBillId = t.matchedBillId || t.aiSuggestedBillId;
      if (targetBillId) {
        onAddCustomerPayment(targetBillId, {
          date: t.date,
          amount: t.amount,
          mode: 'bank_transfer',
          referenceNo: t.referenceNo,
          notes: `Bulk Bank Import Payment: ${t.description}`,
        });
        count++;
      }
    });

    setParsedTxns((prev) =>
      prev.map((t) =>
        eligible.some((e) => e.id === t.id) ? { ...t, status: 'posted' } : t
      )
    );
    setPostedCount((prev) => prev + count);
    setSelectedTxIds([]);
    alert(`Successfully posted ${count} selected payment(s) to ledger!`);
  };

  // Open Assistance Modal for a specific transaction
  const openAssistModal = (tx: ExtendedBankTx) => {
    setAssistingTx(tx);
    setSelectedPartyId(tx.matchedPartyId || '');
    setSelectedBillId(tx.aiSuggestedBillId || tx.matchedBillId || '');
    setSelectedAssistCategory(tx.category || '');

    // Auto extract a sensible keyword from description
    const words = tx.description
      .split(/[\s/*,.-]+/)
      .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !['credit', 'debit', 'inr', 'transfer', 'neft', 'rtgs', 'imps', 'by', 'deposit', 'upi', 'bank'].includes(w.toLowerCase()));
    setRuleKeyword(words[0] ? words.slice(0, 2).join(' ') : tx.description.slice(0, 18));
    setSaveRuleCheckbox(true);
  };

  // Handle Manual Assistance Submit from modal
  const handleSaveAssistMapping = () => {
    if (!assistingTx) return;
    if (!selectedPartyId && !selectedAssistCategory) {
      alert('Please select either a Party / Account or an Expense Category to map this transaction.');
      return;
    }

    const partyObj = parties.find((p) => p.id === selectedPartyId);
    const billObj = bills.find((b) => b.id === selectedBillId);

    if (saveRuleCheckbox && ruleKeyword.trim()) {
      saveCustomRule(
        ruleKeyword,
        partyObj?.id,
        partyObj?.name,
        partyObj?.type as any,
        billObj?.id,
        selectedAssistCategory || undefined,
        assistingTx.type
      );
    }

    setParsedTxns((prev) =>
      prev.map((t) => {
        if (t.id === assistingTx.id) {
          const reasons = [];
          if (partyObj) reasons.push(`Party: ${partyObj.name}`);
          if (selectedAssistCategory) reasons.push(`Category: ${selectedAssistCategory}`);

          return {
            ...t,
            matchedPartyId: partyObj?.id || t.matchedPartyId,
            matchedPartyName: partyObj?.name || t.matchedPartyName,
            matchedBillId: billObj?.id || t.matchedBillId,
            category: selectedAssistCategory || t.category,
            aiSuggestedBillId: billObj?.id || t.aiSuggestedBillId,
            aiSuggestedPartyName: partyObj?.name || t.aiSuggestedPartyName,
            partyType: (partyObj?.type as any) || t.partyType,
            aiMatchScore: 100,
            aiMatchReason: `User Mapped: ${reasons.join(' • ')}${billObj ? ` (#${billObj.billNumber})` : ''}`,
          };
        }
        return t;
      })
    );

    if (selectedBillId) {
      handlePostSingle(assistingTx, selectedBillId);
    }

    setAssistingTx(null);
  };

  // Batch post all transactions meeting the confidence threshold
  const handleBatchPostHighConfidence = () => {
    const eligible = parsedTxns.filter(
      (t) =>
        t.status === 'pending' &&
        !t.isDuplicate &&
        (t.aiSuggestedBillId || t.matchedBillId) &&
        (t.aiMatchScore || 0) >= confidenceThreshold
    );

    if (eligible.length === 0) {
      alert(`No pending transactions found with AI Confidence ≥ ${confidenceThreshold}% ready for posting.`);
      return;
    }

    let count = 0;
    eligible.forEach((t) => {
      const targetBillId = t.aiSuggestedBillId || t.matchedBillId;
      if (targetBillId) {
        onAddCustomerPayment(targetBillId, {
          date: t.date,
          amount: t.amount,
          mode: 'bank_transfer',
          referenceNo: t.referenceNo,
          notes: `AI Auto-Match (${t.aiMatchScore}% Confidence): ${t.description}`,
        });
        count++;
      }
    });

    setParsedTxns((prev) =>
      prev.map((t) =>
        eligible.some((e) => e.id === t.id) ? { ...t, status: 'posted' } : t
      )
    );
    setPostedCount((prev) => prev + count);
    alert(`Successfully posted ${count} verified payment(s) to ledger!`);
  };

  const handlePostSingle = (txn: ExtendedBankTx, targetBillId: string) => {
    if (!targetBillId) return;

    const warning = checkExistingBillMatch(txn, bills, parties);
    if (warning && warning.isMatch) {
      const confirmPost = window.confirm(
        `⚠️ DUPLICATE ENTRY WARNING:\n\nThis transaction matches an existing bill/payment in your system:\n${warning.warningMessage}\n\nDo you still want to post this payment?`
      );
      if (!confirmPost) return;
    }

    onAddCustomerPayment(targetBillId, {
      date: txn.date,
      amount: txn.amount,
      mode: 'bank_transfer',
      referenceNo: txn.referenceNo,
      notes: `Bank Auto-Import: ${txn.description}`,
    });

    setParsedTxns((prev) =>
      prev.map((t) => (t.id === txn.id ? { ...t, status: 'posted' } : t))
    );
    setPostedCount((prev) => prev + 1);
  };

  // Filtered transactions list for the table
  const filteredTxns = parsedTxns.filter((t) => {
    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchQuery =
        t.description.toLowerCase().includes(q) ||
        t.referenceNo.toLowerCase().includes(q) ||
        (t.matchedPartyName && t.matchedPartyName.toLowerCase().includes(q)) ||
        t.amount.toString().includes(q);
      if (!matchQuery) return false;
    }

    // Tab filter
    if (activeTabFilter === 'needs_review') {
      return t.status === 'pending' && ((t.aiMatchScore || 0) < confidenceThreshold || !t.matchedPartyId);
    }
    if (activeTabFilter === 'matched') {
      return t.status === 'pending' && (t.aiMatchScore || 0) >= confidenceThreshold && Boolean(t.matchedPartyId);
    }
    if (activeTabFilter === 'duplicate_warnings') {
      const w = checkExistingBillMatch(t, bills, parties);
      return Boolean(w && w.isMatch);
    }
    if (activeTabFilter === 'posted') {
      return t.status === 'posted';
    }
    return true; // 'all'
  });

  const pendingCount = parsedTxns.filter((t) => t.status === 'pending').length;
  const needsReviewCount = parsedTxns.filter(
    (t) => t.status === 'pending' && ((t.aiMatchScore || 0) < confidenceThreshold || !t.matchedPartyId)
  ).length;
  const matchedHighCount = parsedTxns.filter(
    (t) => t.status === 'pending' && (t.aiMatchScore || 0) >= confidenceThreshold && Boolean(t.matchedPartyId)
  ).length;
  const duplicateWarningCount = parsedTxns.filter((t) => {
    const w = checkExistingBillMatch(t, bills, parties);
    return Boolean(w && w.isMatch);
  }).length;

  const selectableVisibleIds = filteredTxns.filter((t) => t.status !== 'posted').map((t) => t.id);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-md shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2 flex-wrap">
                <span>Bank Statement Auto-Importer & AI Verification Table</span>
                <span className="text-[10px] font-extrabold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-indigo-400" />
                  Bulk Quick Match & AI Classification
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Upload or paste bank statements (.xlsx, .csv, .pdf) & bulk select rows to assign Quick Match party accounts
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setIsReconciliationModalOpen(true)}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs shadow-md transition-all cursor-pointer"
          >
            <Scale className="w-4 h-4 text-emerald-200" />
            <span>Reconciliation Summary</span>
            {reconSummary.totalDiscrepancyCount > 0 ? (
              <span className="bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-full text-[10px] shadow-xs">
                {reconSummary.totalDiscrepancyCount} Discrepanc{reconSummary.totalDiscrepancyCount === 1 ? 'y' : 'ies'}
              </span>
            ) : (
              <span className="bg-emerald-950 text-emerald-300 font-black px-2 py-0.5 rounded-full text-[10px] border border-emerald-500/30">
                Reconciled
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setRuleFormKeyword('');
              setRuleFormCategory('');
              setRuleFormPartyId('');
              setRuleFormTxType('all');
              setEditingRuleId(null);
              setIsRulesModalOpen(true);
            }}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs shadow-md transition-all cursor-pointer"
          >
            <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
            <span>Smart Mapping Rules</span>
            <span className="bg-indigo-950 text-indigo-200 font-black px-2 py-0.5 rounded-full text-[10px] border border-indigo-500/30">
              {customRules.length} Active
            </span>
          </button>

          <div className="flex items-center gap-2 bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200 text-xs text-emerald-800 font-bold shadow-2xs">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Duplicate Guard Active</span>
          </div>
        </div>
      </div>

      {/* Option A & B Upload / Paste Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Upload File Box */}
        <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#DFD8CC] space-y-3 shadow-2xs">
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-700" />
            <span>Option A: Upload Statement (PDF, XLSX, CSV)</span>
          </h3>
          <p className="text-xs text-stone-600">
            Upload statement downloaded from HDFC, ICICI, SBI, Axis, Kotak, or any bank.
          </p>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#DFD8CC] hover:border-amber-600 bg-white hover:bg-stone-50 rounded-xl p-5 cursor-pointer transition-all shadow-2xs">
            <Upload className="w-7 h-7 text-amber-700 mb-1" />
            <span className="text-xs font-semibold text-stone-900">Click to Choose File (PDF / Excel / CSV)</span>
            <span className="text-[11px] text-stone-500 mt-0.5">.pdf, .xlsx, .xls, .csv files supported</span>
            <input type="file" accept=".pdf, .xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        {/* Paste / Voice Text Box */}
        <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#DFD8CC] space-y-3 shadow-2xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-700" />
              <span>Option B: Paste or Dictate Bank Text</span>
            </h3>
            <VoiceMicButton
              onTranscript={(spokenText) => setPasteText((prev) => (prev ? `${prev}\n${spokenText}` : spokenText))}
              title="Dictate bank statement entries using speech-to-text"
            />
          </div>

          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste or dictate bank statement rows e.g. Credit INR 35,000 on 01-AUG from MAHESH PAPER (UTR: N08202611)..."
            className="w-full h-20 bg-white border border-[#DFD8CC] rounded-xl p-2.5 text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 font-mono shadow-2xs"
          />

          <button
            onClick={handlePasteParse}
            disabled={!pasteText.trim()}
            className="w-full py-2 bg-stone-800 hover:bg-stone-700 disabled:bg-stone-200 disabled:text-stone-400 text-stone-50 text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer border border-stone-700"
          >
            Parse & Extract Transactions
          </button>
        </div>
      </div>

      {/* Saved Learned Matching Rules Panel */}
      {customRules.length > 0 && (
        <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#DFD8CC] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5 uppercase tracking-wider">
              <BookMarked className="w-4 h-4 text-amber-700" />
              <span>Learned Account Matching Rules ({customRules.length})</span>
            </span>
            <span className="text-[10px] text-stone-500">Rules auto-apply during AI scanning</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {customRules.map((r) => (
              <span
                key={r.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200"
              >
                <span className="font-mono text-amber-300 font-bold">"{r.keyword}"</span>
                <span className="text-slate-400">➔</span>
                <span className="font-bold text-white">{r.partyName}</span>
                <button
                  type="button"
                  onClick={() => removeCustomRule(r.id)}
                  className="text-slate-500 hover:text-rose-400 ml-1 cursor-pointer"
                  title="Remove rule"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ================= RECONCILIATION SUMMARY HIGHLIGHT BANNER ================= */}
      {(parsedTxns.length > 0 || reconSummary.totalSystemPaymentsCount > 0) && (
        <div className="p-5 rounded-2xl bg-[#FAF8F5] border border-[#E5DFD5] text-stone-800 shadow-sm space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-700 border border-emerald-500/30 shrink-0">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-stone-800 flex items-center gap-2 flex-wrap">
                  <span>Reconciliation Summary: Bank vs System Customer Payments</span>
                  {reconSummary.totalDiscrepancyCount > 0 ? (
                    <span className="text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-amber-600" />
                      {reconSummary.totalDiscrepancyCount} Discrepancy Alert{reconSummary.totalDiscrepancyCount === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="text-[10px] font-extrabold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Fully Reconciled
                    </span>
                  )}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Comparing {reconSummary.totalBankCreditsCount} Bank Statement Deposits (₹{reconSummary.totalBankCreditsAmount.toLocaleString('en-IN')}) against {reconSummary.totalSystemPaymentsCount} System Customer Receipts (₹{reconSummary.totalSystemPaymentsAmount.toLocaleString('en-IN')}).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsReconciliationModalOpen(true)}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold rounded-xl text-xs shadow-sm transition-all cursor-pointer flex items-center gap-2 shrink-0 self-start md:self-auto"
            >
              <Scale className="w-4 h-4" />
              <span>Open Detailed Reconciliation Summary</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-xs">
            <div className="p-2.5 rounded-xl bg-white border border-[#E5DFD5] flex items-center justify-between shadow-2xs">
              <div>
                <span className="text-[10px] text-stone-500 font-semibold block">System Payments</span>
                <span className="font-mono font-bold text-emerald-700 text-xs">
                  ₹{reconSummary.totalSystemPaymentsAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <span className="text-[10px] text-stone-600 font-bold bg-stone-100 px-1.5 py-0.5 rounded">
                {reconSummary.totalSystemPaymentsCount} tx
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E5DFD5] flex items-center justify-between shadow-2xs">
              <div>
                <span className="text-[10px] text-stone-500 font-semibold block">Bank Deposits</span>
                <span className="font-mono font-bold text-amber-800 text-xs">
                  ₹{reconSummary.totalBankCreditsAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <span className="text-[10px] text-stone-600 font-bold bg-stone-100 px-1.5 py-0.5 rounded">
                {reconSummary.totalBankCreditsCount} tx
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E5DFD5] flex items-center justify-between shadow-2xs">
              <div>
                <span className="text-[10px] text-stone-500 font-semibold block">Reconciled</span>
                <span className="font-mono font-bold text-emerald-700 text-xs">
                  {reconSummary.reconciledCount} matched
                </span>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E5DFD5] flex items-center justify-between shadow-2xs">
              <div>
                <span className="text-[10px] text-stone-500 font-semibold block">Discrepancies</span>
                <span className={`font-mono font-bold text-xs ${reconSummary.totalDiscrepancyCount > 0 ? 'text-amber-700' : 'text-stone-500'}`}>
                  {reconSummary.totalDiscrepancyCount} items
                </span>
              </div>
              <AlertTriangle className={`w-4 h-4 shrink-0 ${reconSummary.totalDiscrepancyCount > 0 ? 'text-amber-600' : 'text-stone-400'}`} />
            </div>
          </div>
        </div>
      )}

      {/* ================= PENDING TRANSACTION VERIFICATION TABLE ================= */}
      {parsedTxns.length > 0 && (
        <div className="p-6 rounded-2xl bg-[#FAF8F5] border border-[#E5DFD5] space-y-5 shadow-sm">
          {/* Table Header Controls & Threshold Slider */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E5DFD5] pb-4">
            <div>
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-amber-600" />
                <h3 className="text-base font-extrabold text-stone-800">Pending Transaction Verification</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-stone-100 text-stone-700 border border-[#E5DFD5]">
                  {parsedTxns.length} Total Rows
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1">
                Select checkboxes to apply bulk <b>Quick Match</b> party assignments or post multiple payments simultaneously.
              </p>
            </div>

            {/* Threshold Slider & Batch Action */}
            <div className="flex flex-wrap items-center gap-3">
              {/* AI Confidence Threshold Setting */}
              <div className="flex items-center gap-2 bg-[#F5EFE6] px-3 py-1.5 rounded-xl border border-[#E5DFD5] text-xs">
                <Sliders className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                <span className="text-stone-700 font-medium">Confidence Threshold:</span>
                <span className="font-extrabold font-mono text-stone-900 min-w-[2.5rem]">{confidenceThreshold}%</span>
                <input
                  type="range"
                  min="40"
                  max="95"
                  step="5"
                  value={confidenceThreshold}
                  onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                  className="w-20 accent-stone-800 cursor-pointer"
                  title="Transactions with AI match score below this threshold require manual verification"
                />
              </div>

              {/* AI Auto Match Button */}
              <button
                type="button"
                onClick={handleAiAutoMatchAll}
                disabled={isAiMatching}
                className="px-3.5 py-2 text-xs font-extrabold bg-white hover:bg-stone-100 text-stone-800 border border-[#E5DFD5] rounded-xl shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className={`w-4 h-4 text-amber-500 ${isAiMatching ? 'animate-spin' : ''}`} />
                <span>{isAiMatching ? 'AI Scanning...' : 'Re-run AI Match'}</span>
              </button>

              {/* Batch Post High Confidence */}
              <button
                type="button"
                onClick={handleBatchPostHighConfidence}
                className="px-3.5 py-2 text-xs font-extrabold bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl shadow-2xs transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Zap className="w-4 h-4 text-emerald-200" />
                <span>Batch Post (≥{confidenceThreshold}%)</span>
              </button>
            </div>
          </div>

          {/* Filter Tabs & Search Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F5EFE6] p-2 rounded-xl border border-[#E5DFD5]">
            {/* Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTabFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTabFilter === 'all'
                    ? 'bg-stone-800 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                }`}
              >
                All ({parsedTxns.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTabFilter('needs_review')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTabFilter === 'needs_review'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                }`}
              >
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                <span>Needs Review (&lt;{confidenceThreshold}%)</span>
                {needsReviewCount > 0 && (
                  <span className="ml-1 bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded-full text-[10px]">
                    {needsReviewCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTabFilter('matched')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTabFilter === 'matched'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>High Confidence (≥{confidenceThreshold}%)</span>
                {matchedHighCount > 0 && (
                  <span className="ml-1 bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded-full text-[10px]">
                    {matchedHighCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTabFilter('duplicate_warnings')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTabFilter === 'duplicate_warnings'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Bill Duplicate Warnings</span>
                {duplicateWarningCount > 0 && (
                  <span className="ml-1 bg-amber-600 text-white font-black px-1.5 py-0.2 rounded-full text-[10px] shadow-xs">
                    {duplicateWarningCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTabFilter('posted')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTabFilter === 'posted'
                    ? 'bg-stone-800 text-white shadow-xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                }`}
              >
                Posted ({postedCount})
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search narration, UTR, party..."
                className="w-full bg-white border border-[#DFD8CC] rounded-lg pl-8 pr-3 py-1.5 text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* BULK ACTION BAR - Visible when 1+ rows selected */}
          {selectedTxIds.length > 0 && (
            <div className="p-3.5 bg-[#FAF8F5] border border-amber-300 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs text-xs animate-in fade-in duration-150">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-stone-800 text-white font-black flex items-center justify-center text-xs shadow-xs">
                  {selectedTxIds.length}
                </span>
                <span className="font-bold text-stone-800">
                  {selectedTxIds.length} row{selectedTxIds.length > 1 ? 's' : ''} selected
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedTxIds([])}
                  className="text-[11px] text-stone-500 hover:text-stone-900 underline ml-2 cursor-pointer font-medium"
                >
                  Clear Selection
                </button>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-stone-600 font-semibold text-[11px]">Apply Quick Match Party:</span>
                <select
                  value={bulkPartyId}
                  onChange={(e) => setBulkPartyId(e.target.value)}
                  className="bg-white border border-[#DFD8CC] text-stone-800 rounded-lg px-3 py-1.5 font-bold text-xs focus:outline-none focus:ring-2 focus:ring-amber-400 min-w-[210px]"
                >
                  <option value="">-- Choose Party for Selected --</option>
                  <optgroup label="Customers">
                    {customerParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.city ? `(${p.city})` : ''}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Suppliers / Vendors">
                    {supplierParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.city ? `(${p.city})` : ''}
                      </option>
                    ))}
                  </optgroup>
                </select>

                <button
                  type="button"
                  onClick={handleBulkApplyParty}
                  disabled={!bulkPartyId}
                  className="px-3.5 py-1.5 bg-stone-800 hover:bg-stone-900 disabled:bg-stone-200 disabled:text-stone-400 text-white font-extrabold rounded-lg transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                  <span>Apply to Selected ({selectedTxIds.length})</span>
                </button>

                <button
                  type="button"
                  onClick={handleBulkPostSelected}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold rounded-lg transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Post Selected Payments</span>
                </button>
              </div>
            </div>
          )}

          {/* Verification Table */}
          <div className="overflow-x-auto rounded-xl border border-[#E5DFD5]">
            <table className="w-full text-left text-xs text-stone-700">
              <thead className="bg-[#F5EFE6] text-stone-600 uppercase font-sans tracking-wider border-b border-[#E5DFD5] text-[10px]">
                <tr>
                  {/* Select All Checkbox Header */}
                  <th className="py-3 px-3 w-10 text-center">
                    <input
                      type="checkbox"
                      checked={
                        selectableVisibleIds.length > 0 &&
                        selectableVisibleIds.every((id) => selectedTxIds.includes(id))
                      }
                      onChange={() => toggleSelectAll(selectableVisibleIds)}
                      className="w-4 h-4 rounded bg-white border-[#DFD8CC] text-stone-800 focus:ring-amber-500 cursor-pointer"
                      title="Select or deselect all non-posted rows"
                    />
                  </th>
                  <th className="py-3 px-3">Date & Type</th>
                  <th className="py-3 px-3">Bank Narration / UTR</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3">AI Classification & Confidence</th>
                  <th className="py-3 px-3">Quick Match (Party & Invoice)</th>
                  <th className="py-3 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5DFD5] bg-white">
                {filteredTxns.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-stone-400 italic">
                      No bank statement rows found matching current filter.
                    </td>
                  </tr>
                ) : (
                  filteredTxns.map((txn) => {
                    const score = txn.aiMatchScore || 0;
                    const isBelowThreshold = score < confidenceThreshold || !txn.matchedPartyId;
                    const pendingBills = bills.filter((b) => b.customerBalanceDue > 0);
                    const partyBills = txn.matchedPartyId
                      ? pendingBills.filter((b) => b.customerId === txn.matchedPartyId)
                      : pendingBills;
                    const isSelected = selectedTxIds.includes(txn.id);

                    // Check if transaction matches an existing bill or payment in system
                    const billWarning = checkExistingBillMatch(txn, bills, parties);

                    // Score color styles
                    let confidenceBadge = 'bg-slate-800 text-slate-400 border-slate-700';
                    if (score >= confidenceThreshold) {
                      confidenceBadge = 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40 font-bold';
                    } else if (score >= 40) {
                      confidenceBadge = 'bg-amber-950/80 text-amber-300 border-amber-500/40 font-bold';
                    } else {
                      confidenceBadge = 'bg-rose-950/80 text-rose-300 border-rose-500/40 font-bold';
                    }

                    return (
                      <tr
                        key={txn.id}
                        className={`transition-colors hover:bg-[#FAF8F5] ${
                          isSelected
                            ? 'bg-amber-50/80 border-l-4 border-amber-600'
                            : txn.status === 'posted'
                            ? 'bg-emerald-50/50 opacity-80'
                            : billWarning && billWarning.isMatch
                            ? billWarning.isFullyPaid || billWarning.matchType === 'utr_duplicate'
                              ? 'bg-rose-50/70 border-l-4 border-rose-500 hover:bg-rose-50'
                              : 'bg-amber-50/70 border-l-4 border-amber-500 hover:bg-amber-50'
                            : isBelowThreshold
                            ? 'bg-[#FAF8F5]'
                            : ''
                        }`}
                      >
                        {/* 0. Checkbox */}
                        <td className="py-3.5 px-3 align-top text-center">
                          <input
                            type="checkbox"
                            disabled={txn.status === 'posted'}
                            checked={isSelected}
                            onChange={() => toggleSelectTx(txn.id)}
                            className="w-4 h-4 rounded bg-white border-[#DFD8CC] text-stone-800 focus:ring-amber-500 cursor-pointer disabled:opacity-40"
                          />
                        </td>

                        {/* 1. Date & Type */}
                        <td className="py-3.5 px-3 align-top">
                          <div className="font-mono text-stone-800 font-semibold">{txn.date}</div>
                          <div className="mt-1">
                            {txn.type === 'debit' ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.2 rounded border border-rose-200">
                                <ArrowUpRight className="w-3 h-3" /> Debit
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                                <ArrowDownLeft className="w-3 h-3" /> Credit
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 2. Narration / UTR */}
                        <td className="py-3.5 px-3 align-top max-w-xs">
                          <div className="font-mono text-xs text-stone-900 font-medium leading-snug break-words">
                            {txn.description}
                          </div>
                          <div className="text-[10px] font-mono text-stone-500 mt-1 flex items-center gap-1">
                            <span>Ref/UTR:</span>
                            <span className="text-amber-800 font-bold">{txn.referenceNo}</span>
                          </div>
                          {txn.isDuplicate && (
                            <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded">
                              <AlertCircle className="w-3 h-3" /> Duplicate UTR
                            </span>
                          )}

                          {/* Existing Bill Match Warning Box */}
                          {billWarning && billWarning.isMatch && (
                            <div className={`mt-2 p-2.5 rounded-xl border shadow-xs flex items-start gap-2 font-sans ${
                              billWarning.isFullyPaid || billWarning.matchType === 'utr_duplicate'
                                ? 'bg-rose-50 border-rose-300 text-rose-900'
                                : 'bg-amber-50 border-amber-300 text-amber-900'
                            }`}>
                              <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${
                                billWarning.isFullyPaid || billWarning.matchType === 'utr_duplicate'
                                  ? 'text-rose-600 animate-pulse'
                                  : 'text-amber-600'
                              }`} />
                              <div className="space-y-1 text-xs w-full">
                                <div className="flex items-center justify-between gap-1 flex-wrap">
                                  <span className="font-extrabold flex items-center gap-1 text-[11px]">
                                    <span>⚠️ Matches Existing Bill</span>
                                    <span className={`text-[9px] px-1.5 py-0.2 rounded-full uppercase font-black border ${
                                      billWarning.isFullyPaid
                                        ? 'bg-rose-100 text-rose-800 border-rose-300'
                                        : 'bg-amber-100 text-amber-800 border-amber-300'
                                    }`}>
                                      {billWarning.isFullyPaid ? 'Fully Paid' : 'Possible Duplicate'}
                                    </span>
                                  </span>
                                  {billWarning.matchedBillNumber && (
                                    <span className="font-mono text-[10px] font-bold underline opacity-90">
                                      #{billWarning.matchedBillNumber}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] leading-tight opacity-95">
                                  {billWarning.warningMessage}
                                </p>
                                <div className="text-[10px] font-semibold flex items-center gap-2 pt-1 border-t border-stone-200 text-stone-600 flex-wrap">
                                  <span>Date: <strong className="text-stone-900">{billWarning.matchedDate}</strong></span>
                                  <span>Amount: <strong className="text-stone-900">₹{billWarning.matchedAmount?.toLocaleString('en-IN')}</strong></span>
                                  {billWarning.matchedCustomerName && (
                                    <span>Party: <strong className="text-stone-900">{billWarning.matchedCustomerName}</strong></span>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}
                        </td>

                        {/* 3. Amount */}
                        <td className="py-3.5 px-3 align-top text-right font-mono font-black text-sm">
                          <span className={txn.type === 'debit' ? 'text-rose-700' : 'text-emerald-700'}>
                            {txn.type === 'debit' ? '-' : '+'}₹{txn.amount.toLocaleString('en-IN')}
                          </span>
                          {billWarning && billWarning.isMatch && (
                            <div className="mt-1 flex justify-end">
                              <span className={`inline-flex items-center gap-1 text-[9px] font-extrabold px-2 py-0.5 rounded-full border shadow-2xs ${
                                billWarning.isFullyPaid
                                  ? 'bg-rose-100 text-rose-800 border-rose-300'
                                  : 'bg-amber-100 text-amber-800 border-amber-300'
                              }`}>
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                Bill Match
                              </span>
                            </div>
                          )}
                        </td>

                        {/* 4. AI Classification & Confidence */}
                        <td className="py-3.5 px-3 align-top min-w-[13rem]">
                          <div className="space-y-1.5">
                            {/* Score Badge */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] ${
                                score >= confidenceThreshold
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 font-bold'
                                  : score >= 40
                                  ? 'bg-amber-50 text-amber-800 border-amber-300 font-bold'
                                  : 'bg-rose-50 text-rose-800 border-rose-300 font-bold'
                              }`}>
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>AI Score: {score}%</span>
                              </span>
                              {txn.category && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-900 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-300 shadow-2xs">
                                  <Tag className="w-2.5 h-2.5 text-amber-600" />
                                  <span>{txn.category}</span>
                                </span>
                              )}
                              {isBelowThreshold && txn.status !== 'posted' && (
                                <span className="text-[10px] text-amber-700 font-bold bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                  Review Needed
                                </span>
                              )}
                            </div>

                            {/* Classification Suggested Name */}
                            <div className="text-xs font-bold text-stone-900 flex items-center gap-1">
                              <Bot className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                              <span>
                                {txn.matchedPartyName || txn.aiSuggestedPartyName || 'Unmapped Account'}
                              </span>
                            </div>

                            {/* Reason details */}
                            {txn.aiMatchReason && (
                              <p className="text-[10px] text-stone-500 leading-tight italic">
                                {txn.aiMatchReason}
                              </p>
                            )}
                          </div>
                        </td>

                        {/* 5. Quick Match Dropdowns */}
                        <td className="py-3.5 px-3 align-top min-w-[16rem]">
                          {txn.status === 'posted' ? (
                            <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Mapped & Posted to Ledger</span>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {/* Quick Match Category Select */}
                              <div>
                                <label className="text-[10px] text-stone-500 block font-semibold mb-0.5">
                                  Expense / Revenue Category:
                                </label>
                                <select
                                  value={txn.category || ''}
                                  onChange={(e) => handleInlineCategoryChange(txn.id, e.target.value)}
                                  className="w-full bg-white border border-[#DFD8CC] text-xs text-stone-800 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
                                >
                                  <option value="">-- Assign Expense Category --</option>
                                  {STANDARD_EXPENSE_CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {/* Quick Match Party Select */}
                              <div>
                                <label className="text-[10px] text-stone-500 block font-semibold mb-0.5">
                                  Quick Match Party / Account:
                                </label>
                                <select
                                  value={txn.matchedPartyId || ''}
                                  onChange={(e) => handleQuickMatchParty(txn.id, e.target.value)}
                                  className="w-full bg-white border border-[#DFD8CC] text-xs text-stone-800 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-amber-500 font-semibold"
                                >
                                  <option value="">-- Select Customer or Supplier --</option>
                                  <optgroup label="Customers">
                                    {customerParties.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.name} {p.city ? `(${p.city})` : ''}
                                      </option>
                                    ))}
                                  </optgroup>
                                  <optgroup label="Suppliers / Vendors">
                                    {supplierParties.map((p) => (
                                      <option key={p.id} value={p.id}>
                                        {p.name} {p.city ? `(${p.city})` : ''}
                                      </option>
                                    ))}
                                  </optgroup>
                                </select>
                              </div>

                              {/* Quick Match Invoice Link */}
                              <div>
                                <label className="text-[10px] text-stone-500 block font-semibold mb-0.5">
                                  Link Unpaid Invoice:
                                </label>
                                <select
                                  value={txn.matchedBillId || txn.aiSuggestedBillId || ''}
                                  onChange={(e) => handleQuickMatchBill(txn.id, e.target.value)}
                                  className="w-full bg-white border border-[#DFD8CC] text-xs text-emerald-800 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-600 font-medium"
                                >
                                  <option value="">-- Unallocated / Advance Entry --</option>
                                  {partyBills.map((b) => (
                                    <option key={b.id} value={b.id}>
                                      #{b.billNumber} • {b.customerName} (Due ₹{b.customerBalanceDue.toLocaleString('en-IN')})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          )}
                        </td>

                        {/* 6. Row Action Buttons */}
                        <td className="py-3.5 px-3 align-top text-center">
                          {txn.status === 'posted' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400 bg-emerald-950/60 px-2.5 py-1 rounded-lg">
                              <Check className="w-3.5 h-3.5" /> Posted
                            </span>
                          ) : (
                            <div className="flex flex-col items-center gap-1.5">
                              {/* Confirm & Post */}
                              <button
                                type="button"
                                onClick={() => {
                                  const targetBillId = txn.matchedBillId || txn.aiSuggestedBillId;
                                  if (targetBillId) {
                                    handlePostSingle(txn, targetBillId);
                                  } else if (txn.matchedPartyId) {
                                    openAssistModal(txn);
                                  } else {
                                    alert('Please select a party account from the Quick Match dropdown first.');
                                  }
                                }}
                                disabled={!txn.matchedPartyId}
                                className="w-full px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-bold rounded-lg text-xs shadow transition-all cursor-pointer flex items-center justify-center gap-1"
                              >
                                <span>Confirm & Post</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>

                              {/* Deep Assist Modal Launcher */}
                              <button
                                type="button"
                                onClick={() => openAssistModal(txn)}
                                className="w-full px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1"
                                title="Open full assistance modal to teach keywords"
                              >
                                <HelpCircle className="w-3 h-3 text-amber-400" />
                                <span>Teach AI Rule</span>
                              </button>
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
      )}

      {/* Manual Account Assistance Modal */}
      {assistingTx && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF8F5] border border-[#E5DFD5] rounded-2xl max-w-lg w-full p-6 text-stone-800 space-y-5 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-700">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-stone-900">Assist AI: Map Bank Entry to Account</h3>
                  <p className="text-[11px] text-stone-500">Link transaction & teach system future keyword rules</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAssistingTx(null)}
                className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Transaction Summary Card */}
            <div className="p-3.5 bg-[#F5EFE6] rounded-xl border border-[#E5DFD5] space-y-1 text-xs">
              <div className="flex justify-between font-bold text-emerald-700">
                <span>Date: {assistingTx.date}</span>
                <span className="text-sm font-mono">
                  {assistingTx.type === 'debit' ? '-' : '+'}₹{assistingTx.amount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="text-stone-800 font-mono text-[11px] leading-relaxed pt-1">
                {assistingTx.description}
              </div>
              <div className="text-[10px] text-stone-500 font-mono">Ref/UTR: {assistingTx.referenceNo}</div>
            </div>

            {/* Form Fields */}
            <div className="space-y-4 text-xs">
              {/* Expense Category Selector */}
              <div>
                <label className="text-stone-700 font-bold block mb-1">
                  1. Assign Expense / Revenue Category:
                </label>
                <select
                  value={selectedAssistCategory}
                  onChange={(e) => setSelectedAssistCategory(e.target.value)}
                  className="w-full bg-white border border-[#DFD8CC] text-stone-800 font-bold rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="">-- Choose Expense Category (Optional) --</option>
                  {STANDARD_EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Customer / Supplier Account Selector */}
              <div>
                <label className="text-stone-700 font-bold block mb-1">
                  2. Select Party / Account:
                </label>
                <select
                  value={selectedPartyId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setSelectedPartyId(pid);
                    const partyBills = bills.filter((b) => b.customerId === pid && b.customerBalanceDue > 0);
                    setSelectedBillId(partyBills[0]?.id || '');
                  }}
                  className="w-full bg-white border border-[#DFD8CC] text-stone-800 rounded-xl p-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="">-- Choose Party (Optional) --</option>
                  <optgroup label="Customers">
                    {customerParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.city ? `(${p.city})` : ''}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Suppliers / Vendors">
                    {supplierParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.city ? `(${p.city})` : ''}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {/* Outstanding Bill Selector */}
              {selectedPartyId && (
                <div>
                  <label className="text-stone-700 font-bold block mb-1">
                    3. Link to Outstanding Invoice (Optional):
                  </label>
                  <select
                    value={selectedBillId}
                    onChange={(e) => setSelectedBillId(e.target.value)}
                    className="w-full bg-white border border-[#DFD8CC] text-emerald-800 rounded-xl p-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    <option value="">-- Unallocated / Advance Payment on Account --</option>
                    {bills
                      .filter((b) => b.customerId === selectedPartyId && b.customerBalanceDue > 0)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          #{b.billNumber} • Date: {b.date} • Due: ₹{b.customerBalanceDue.toLocaleString('en-IN')}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Rule Learning Checkbox & Keyword */}
              <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-amber-900">
                  <input
                    type="checkbox"
                    checked={saveRuleCheckbox}
                    onChange={(e) => setSaveRuleCheckbox(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-700 focus:ring-amber-500"
                  />
                  <span>Remember this Smart Rule for future bank statements</span>
                </label>

                {saveRuleCheckbox && (
                  <div className="pt-1">
                    <span className="text-[10px] text-stone-600 block mb-1">
                      Narration Keyword to Match (e.g. UPI word or firm keyword):
                    </span>
                    <input
                      type="text"
                      value={ruleKeyword}
                      onChange={(e) => setRuleKeyword(e.target.value)}
                      placeholder="e.g. Google Cloud, Office Depot, Swiggy"
                      className="w-full bg-white border border-[#DFD8CC] text-stone-800 font-mono font-bold rounded-lg p-2 text-xs"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5DFD5]">
              <button
                type="button"
                onClick={() => setAssistingTx(null)}
                className="px-4 py-2 bg-white hover:bg-stone-100 text-stone-700 font-bold rounded-xl text-xs cursor-pointer border border-[#E5DFD5]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveAssistMapping}
                className="px-5 py-2 bg-emerald-700 hover:bg-emerald-600 text-white font-black rounded-xl text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Mapping & Post</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smart Mapping Rules Manager Modal */}
      {isRulesModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF8F5] border border-[#E5DFD5] rounded-2xl max-w-2xl w-full p-6 text-stone-800 space-y-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 my-8">
            <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-700 border border-amber-300">
                  <Zap className="w-5 h-5 fill-amber-500 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
                    <span>Smart Mapping Rules Engine</span>
                    <span className="text-[10px] bg-stone-100 text-stone-700 px-2 py-0.5 rounded-full font-bold border border-[#E5DFD5]">
                      {customRules.length} Active Rules
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500">
                    Automatically map bank entries to Expense Categories or Party Accounts when narration matches keywords like "Google Cloud" or "Office Depot"
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRulesModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Presets Section */}
            <div className="p-4 bg-[#F5EFE6] border border-[#E5DFD5] rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  1-Click Preset Rules (Popular Vendors & Services):
                </span>
                <button
                  type="button"
                  onClick={handleLoadDefaultPresets}
                  className="text-[11px] font-bold text-amber-800 hover:text-amber-900 bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-lg border border-amber-300 transition-all cursor-pointer"
                >
                  Load All 10 Presets
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {DEFAULT_SMART_PRESET_RULES.map((preset) => {
                  const isAdded = customRules.some((r) => r.keyword.toLowerCase() === preset.keyword.toLowerCase());
                  return (
                    <button
                      key={preset.keyword}
                      type="button"
                      disabled={isAdded}
                      onClick={() => {
                        saveCustomRule(preset.keyword, undefined, undefined, undefined, undefined, preset.category, preset.txType);
                      }}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                        isAdded
                          ? 'bg-stone-200 text-stone-400 border-stone-300 opacity-60'
                          : 'bg-white hover:bg-stone-100 text-stone-700 border-[#DFD8CC]'
                      }`}
                    >
                      <span>"{preset.keyword}"</span>
                      <span className="text-[9px] opacity-75">→ {preset.category}</span>
                      {isAdded ? <Check className="w-3 h-3 text-emerald-600 ml-0.5" /> : <Plus className="w-3 h-3 text-amber-600 ml-0.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Create / Edit Rule Form */}
            <div className="p-4 bg-white border border-[#E5DFD5] rounded-xl space-y-3">
              <h4 className="text-xs font-bold text-stone-800 flex items-center justify-between">
                <span>{editingRuleId ? '✏️ Edit Smart Mapping Rule' : '➕ Create New Custom Rule'}</span>
                {editingRuleId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRuleId(null);
                      setRuleFormKeyword('');
                      setRuleFormCategory('');
                      setRuleFormPartyId('');
                      setRuleFormTxType('all');
                    }}
                    className="text-[10px] text-amber-700 hover:underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Keyword Input */}
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">
                    1. Narration Keyword:
                  </label>
                  <input
                    type="text"
                    value={ruleFormKeyword}
                    onChange={(e) => setRuleFormKeyword(e.target.value)}
                    placeholder="e.g. Google Cloud, Office Depot, Uber"
                    className="w-full bg-[#FAF8F5] border border-[#DFD8CC] text-stone-800 font-mono font-bold rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <span className="text-[10px] text-stone-500 mt-0.5 block">Case-insensitive substring match</span>
                </div>

                {/* Expense Category Select */}
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">
                    2. Map to Expense Category:
                  </label>
                  <select
                    value={ruleFormCategory}
                    onChange={(e) => setRuleFormCategory(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#DFD8CC] text-stone-800 font-semibold rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- Optional Category --</option>
                    {STANDARD_EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Party Account Select */}
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">
                    3. Map to Party / Ledger Account (Optional):
                  </label>
                  <select
                    value={ruleFormPartyId}
                    onChange={(e) => setRuleFormPartyId(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#DFD8CC] text-stone-800 font-semibold rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">-- Optional Party Account --</option>
                    <optgroup label="Customers">
                      {customerParties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.city ? `(${p.city})` : ''}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Suppliers / Vendors">
                      {supplierParties.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} {p.city ? `(${p.city})` : ''}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                {/* Transaction Type Filter */}
                <div>
                  <label className="text-[11px] font-bold text-stone-700 block mb-1">
                    4. Applies To Transaction Type:
                  </label>
                  <select
                    value={ruleFormTxType}
                    onChange={(e) => setRuleFormTxType(e.target.value as any)}
                    className="w-full bg-[#FAF8F5] border border-[#DFD8CC] text-stone-800 font-semibold rounded-xl p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="all">All Transactions (Debit & Credit)</option>
                    <option value="debit">Debit Only (Expenses & Payments)</option>
                    <option value="credit">Credit Only (Receipts & Refunds)</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!ruleFormKeyword.trim()) {
                    alert('Please enter a narration keyword (e.g. Google Cloud).');
                    return;
                  }
                  if (!ruleFormCategory && !ruleFormPartyId) {
                    alert('Please select at least an Expense Category or a Party Account.');
                    return;
                  }
                  const partyObj = parties.find((p) => p.id === ruleFormPartyId);
                  saveCustomRule(
                    ruleFormKeyword,
                    partyObj?.id,
                    partyObj?.name,
                    partyObj?.type as any,
                    undefined,
                    ruleFormCategory || undefined,
                    ruleFormTxType
                  );
                  setRuleFormKeyword('');
                  setRuleFormCategory('');
                  setRuleFormPartyId('');
                  setRuleFormTxType('all');
                }}
                className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-all cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{editingRuleId ? 'Update Smart Rule' : 'Save Smart Mapping Rule'}</span>
              </button>
            </div>

            {/* Active Rules List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                  <BookMarked className="w-4 h-4 text-stone-500" />
                  Active Custom Rules ({customRules.length})
                </span>

                <div className="relative min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={ruleSearchTerm}
                    onChange={(e) => setRuleSearchTerm(e.target.value)}
                    placeholder="Search active rules..."
                    className="w-full bg-white border border-[#DFD8CC] rounded-lg pl-8 pr-2.5 py-1 text-xs text-stone-800 placeholder-stone-400 focus:outline-none"
                  />
                </div>
              </div>

              {customRules.length === 0 ? (
                <div className="p-6 text-center text-stone-500 text-xs bg-[#F5EFE6] rounded-xl border border-[#E5DFD5] italic">
                  No active smart mapping rules created yet. Click preset buttons above or create your first rule!
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {customRules
                    .filter((r) =>
                      ruleSearchTerm
                        ? r.keyword.toLowerCase().includes(ruleSearchTerm.toLowerCase()) ||
                          (r.category && r.category.toLowerCase().includes(ruleSearchTerm.toLowerCase())) ||
                          (r.partyName && r.partyName.toLowerCase().includes(ruleSearchTerm.toLowerCase()))
                        : true
                    )
                    .map((rule) => (
                      <div
                        key={rule.id}
                        className="p-3 bg-white rounded-xl border border-[#E5DFD5] flex items-center justify-between gap-3 text-xs shadow-2xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                              "{rule.keyword}"
                            </span>
                            {rule.txType && rule.txType !== 'all' && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-stone-100 text-stone-600">
                                {rule.txType}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-stone-600 flex-wrap">
                            {rule.category && (
                              <span className="inline-flex items-center gap-1 text-amber-800 font-semibold">
                                <Tag className="w-3 h-3 text-amber-600" />
                                <span>{rule.category}</span>
                              </span>
                            )}
                            {rule.partyName && (
                              <span className="inline-flex items-center gap-1 text-stone-800 font-semibold">
                                <User className="w-3 h-3 text-stone-500" />
                                <span>Party: {rule.partyName}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRuleId(rule.id);
                              setRuleFormKeyword(rule.keyword);
                              setRuleFormCategory(rule.category || '');
                              setRuleFormPartyId(rule.partyId || '');
                              setRuleFormTxType(rule.txType || 'all');
                            }}
                            className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                            title="Edit Rule"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCustomRule(rule.id)}
                            className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                            title="Delete Rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-[#E5DFD5] flex-wrap gap-2">
              <button
                type="button"
                onClick={handleReapplyRules}
                disabled={parsedTxns.length === 0}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-900 disabled:bg-stone-200 disabled:text-stone-400 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
              >
                <Zap className="w-4 h-4 text-amber-300 fill-amber-300" />
                <span>Run Rules Engine On Current Statement ({parsedTxns.length} Rows)</span>
              </button>

              <button
                type="button"
                onClick={() => setIsRulesModalOpen(false)}
                className="px-4 py-2 bg-white hover:bg-stone-100 text-stone-700 font-bold rounded-xl text-xs cursor-pointer border border-[#E5DFD5]"
              >
                Close Manager
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reconciliation Summary Modal */}
      {isReconciliationModalOpen && (
        <div className="fixed inset-0 z-50 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FAF8F5] border border-[#E5DFD5] rounded-2xl max-w-5xl w-full p-6 text-stone-800 space-y-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150 my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-4">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-700 border border-emerald-300 shrink-0">
                  <Scale className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-stone-900 flex items-center gap-2.5 flex-wrap">
                    <span>Reconciliation Summary</span>
                    <span className="text-xs bg-stone-100 text-stone-700 px-2.5 py-0.5 rounded-full font-extrabold border border-[#E5DFD5]">
                      Bank Statement vs Customer Payments
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500">
                    Comparing imported bank deposits against existing system customer receipts, highlighting discrepancies in amounts, dates, or missing records
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsReconciliationModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 p-1.5 rounded-lg hover:bg-stone-100 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Top KPI Metrics Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-4 bg-white border border-[#E5DFD5] rounded-xl space-y-1 shadow-2xs">
                <span className="text-[11px] font-semibold text-stone-500 block">System Recorded Payments</span>
                <div className="text-lg font-extrabold font-mono text-emerald-700">
                  ₹{reconSummary.totalSystemPaymentsAmount.toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-stone-400 block">
                  {reconSummary.totalSystemPaymentsCount} payment receipt(s) in system
                </span>
              </div>

              <div className="p-4 bg-white border border-[#E5DFD5] rounded-xl space-y-1 shadow-2xs">
                <span className="text-[11px] font-semibold text-stone-500 block">Bank Statement Deposits</span>
                <div className="text-lg font-extrabold font-mono text-amber-800">
                  ₹{reconSummary.totalBankCreditsAmount.toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-stone-400 block">
                  {reconSummary.totalBankCreditsCount} deposit entry(ies) in bank
                </span>
              </div>

              <div className="p-4 bg-white border border-[#E5DFD5] rounded-xl space-y-1 shadow-2xs">
                <span className="text-[11px] font-semibold text-stone-500 block">Net Reconciliation Variance</span>
                <div
                  className={`text-lg font-extrabold font-mono ${
                    Math.abs(reconSummary.totalBankCreditsAmount - reconSummary.totalSystemPaymentsAmount) < 0.01
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                >
                  ₹{(reconSummary.totalBankCreditsAmount - reconSummary.totalSystemPaymentsAmount).toLocaleString('en-IN')}
                </div>
                <span className="text-[10px] text-stone-400 block">
                  {reconSummary.totalBankCreditsAmount >= reconSummary.totalSystemPaymentsAmount
                    ? 'Excess in bank statement'
                    : 'Shortage in bank statement'}
                </span>
              </div>

              <div className="p-4 bg-white border border-[#E5DFD5] rounded-xl space-y-1 shadow-2xs">
                <span className="text-[11px] font-semibold text-stone-500 block">Total Discrepancies</span>
                <div
                  className={`text-lg font-extrabold font-mono ${
                    reconSummary.totalDiscrepancyCount > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {reconSummary.totalDiscrepancyCount} Issue{reconSummary.totalDiscrepancyCount === 1 ? '' : 's'}
                </div>
                <span className="text-[10px] text-stone-400 block">
                  {reconSummary.reconciledCount} fully reconciled record(s)
                </span>
              </div>
            </div>

            {/* Discrepancy Breakdown Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setReconciliationFilter('amount_mismatch')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  reconciliationFilter === 'amount_mismatch'
                    ? 'bg-rose-50 border-rose-300 text-rose-900 shadow-2xs'
                    : 'bg-white border-[#E5DFD5] text-stone-700 hover:border-[#DFD8CC]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Amount Mismatches</span>
                  <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
                </div>
                <div className="text-base font-extrabold font-mono mt-1 text-stone-900">
                  {reconSummary.amountMismatchCount}
                </div>
                <span className="text-[10px] text-stone-500 mt-0.5 block">Bank vs system sum mismatch</span>
              </button>

              <button
                type="button"
                onClick={() => setReconciliationFilter('date_mismatch')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  reconciliationFilter === 'date_mismatch'
                    ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs'
                    : 'bg-white border-[#E5DFD5] text-stone-700 hover:border-[#DFD8CC]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Date Mismatches</span>
                  <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
                </div>
                <div className="text-base font-extrabold font-mono mt-1 text-stone-900">
                  {reconSummary.dateMismatchCount}
                </div>
                <span className="text-[10px] text-stone-500 mt-0.5 block">&gt;2 days date offset</span>
              </button>

              <button
                type="button"
                onClick={() => setReconciliationFilter('unrecorded_in_system')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  reconciliationFilter === 'unrecorded_in_system'
                    ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs'
                    : 'bg-white border-[#E5DFD5] text-stone-700 hover:border-[#DFD8CC]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">Unrecorded in System</span>
                  <FileDiff className="w-3.5 h-3.5 text-amber-700" />
                </div>
                <div className="text-base font-extrabold font-mono mt-1 text-stone-900">
                  {reconSummary.unrecordedInSystemCount}
                </div>
                <span className="text-[10px] text-stone-500 mt-0.5 block">Bank credit without system record</span>
              </button>

              <button
                type="button"
                onClick={() => setReconciliationFilter('unmatched_system_payment')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  reconciliationFilter === 'unmatched_system_payment'
                    ? 'bg-stone-100 border-stone-300 text-stone-900 shadow-2xs'
                    : 'bg-white border-[#E5DFD5] text-stone-700 hover:border-[#DFD8CC]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-600">Unmatched System</span>
                  <FileText className="w-3.5 h-3.5 text-stone-500" />
                </div>
                <div className="text-base font-extrabold font-mono mt-1 text-stone-900">
                  {reconSummary.unmatchedSystemPaymentCount}
                </div>
                <span className="text-[10px] text-stone-500 mt-0.5 block">In system, missing in bank</span>
              </button>
            </div>

            {/* Filter Tabs & Search Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F5EFE6] p-2.5 rounded-xl border border-[#E5DFD5] text-xs">
              <div className="flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setReconciliationFilter('all')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer shrink-0 ${
                    reconciliationFilter === 'all'
                      ? 'bg-stone-800 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                  }`}
                >
                  All ({reconSummary.reconciliationItems.length})
                </button>

                <button
                  type="button"
                  onClick={() => setReconciliationFilter('discrepancies')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    reconciliationFilter === 'discrepancies'
                      ? 'bg-amber-700 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  <span>Discrepancies ({reconSummary.totalDiscrepancyCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setReconciliationFilter('reconciled')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    reconciliationFilter === 'reconciled'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Reconciled ({reconSummary.reconciledCount})</span>
                </button>
              </div>

              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={reconciliationSearch}
                  onChange={(e) => setReconciliationSearch(e.target.value)}
                  placeholder="Search customer, bill #, ref/UTR..."
                  className="w-full bg-white border border-[#DFD8CC] rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </div>
            </div>

            {/* Reconciliation Items List */}
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {reconSummary.reconciliationItems
                .filter((item) => {
                  // Filter by tab
                  if (reconciliationFilter === 'discrepancies') {
                    if (item.status === 'reconciled') return false;
                  } else if (reconciliationFilter !== 'all') {
                    if (item.status !== reconciliationFilter) return false;
                  }

                  // Filter by search query
                  if (reconciliationSearch.trim()) {
                    const q = reconciliationSearch.toLowerCase();
                    const custName = (item.systemPayment?.customerName || item.bankTx?.matchedPartyName || '').toLowerCase();
                    const billNo = (item.systemPayment?.billNumber || item.bankTx?.aiSuggestedBillId || '').toLowerCase();
                    const ref = (item.systemPayment?.referenceNo || item.bankTx?.referenceNo || '').toLowerCase();
                    const desc = (item.bankTx?.description || '').toLowerCase();
                    return custName.includes(q) || billNo.includes(q) || ref.includes(q) || desc.includes(q);
                  }

                  return true;
                })
                .map((item) => {
                  const isReconciled = item.status === 'reconciled';
                  const isAmtMismatch = item.status === 'amount_mismatch';
                  const isDateMismatch = item.status === 'date_mismatch';
                  const isUnrecorded = item.status === 'unrecorded_in_system';
                  const isUnmatchedSys = item.status === 'unmatched_system_payment';

                  let statusBadgeClass = 'bg-stone-100 text-stone-700 border-[#DFD8CC]';
                  let statusTitle = 'Unknown';
                  if (isReconciled) {
                    statusBadgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-300';
                    statusTitle = '🟢 Fully Reconciled';
                  } else if (isAmtMismatch) {
                    statusBadgeClass = 'bg-rose-50 text-rose-800 border-rose-300';
                    statusTitle = '🔴 Amount Mismatch';
                  } else if (isDateMismatch) {
                    statusBadgeClass = 'bg-amber-50 text-amber-800 border-amber-300';
                    statusTitle = '🟡 Date Mismatch';
                  } else if (isUnrecorded) {
                    statusBadgeClass = 'bg-amber-50 text-amber-900 border-amber-300';
                    statusTitle = '🔵 Bank Deposit (Unrecorded in System)';
                  } else if (isUnmatchedSys) {
                    statusBadgeClass = 'bg-stone-100 text-stone-700 border-stone-300';
                    statusTitle = '⚪ System Payment (Missing in Bank)';
                  }

                  return (
                    <div
                      key={item.id}
                      className="p-4 bg-white rounded-2xl border border-[#E5DFD5] space-y-3 hover:border-[#DFD8CC] transition-all text-xs shadow-2xs"
                    >
                      {/* Header Badge & Reason */}
                      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-[#E5DFD5] pb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-extrabold ${statusBadgeClass}`}>
                            {statusTitle}
                          </span>
                          {item.amountDiff !== undefined && Math.abs(item.amountDiff) >= 0.01 && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                              item.amountDiff > 0 ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-rose-50 text-rose-800 border-rose-300'
                            }`}>
                              Difference: {item.amountDiff > 0 ? '+' : ''}₹{item.amountDiff.toFixed(2)}
                            </span>
                          )}
                          {item.dateDiffDays !== undefined && Math.abs(item.dateDiffDays) > 2 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-50 text-amber-800 border border-amber-300">
                              Date Shift: {Math.abs(item.dateDiffDays)} Day(s) Offset
                            </span>
                          )}
                        </div>

                        <span className="text-[11px] text-stone-500 font-medium">
                          {item.discrepancyReason}
                        </span>
                      </div>

                      {/* Side-by-Side Comparison Columns */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                        {/* Bank Statement Column */}
                        <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E5DFD5] space-y-1.5">
                          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-1.5">
                            <span className="text-[10px] font-extrabold uppercase text-amber-800 flex items-center gap-1">
                              <Building2 className="w-3 h-3" />
                              Bank Statement Entry
                            </span>
                            {item.bankTx ? (
                              <span className="font-mono font-extrabold text-stone-900 text-sm">
                                ₹{item.bankTx.amount.toLocaleString('en-IN')}
                              </span>
                            ) : (
                              <span className="text-[10px] text-stone-400 italic">No Bank Record</span>
                            )}
                          </div>

                          {item.bankTx ? (
                            <div className="space-y-1 text-[11px]">
                              <div className="flex justify-between">
                                <span className="text-stone-500">Date:</span>
                                <span className="font-bold text-stone-900">{item.bankTx.date}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">Ref / UTR:</span>
                                <span className="font-mono text-amber-800 font-semibold">{item.bankTx.referenceNo || 'N/A'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">Narration:</span>
                                <span className="text-stone-800 font-medium truncate max-w-[180px]">{item.bankTx.description}</span>
                              </div>
                              {item.bankTx.matchedPartyName && (
                                <div className="flex justify-between">
                                  <span className="text-stone-500">Party:</span>
                                  <span className="text-emerald-700 font-semibold">{item.bankTx.matchedPartyName}</span>
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="text-[11px] text-stone-500 italic pt-1">
                              Payment recorded in system was not found in the imported bank statement file.
                            </p>
                          )}
                        </div>

                        {/* System Payment Column */}
                        <div className="p-3 bg-[#FAF8F5] rounded-xl border border-[#E5DFD5] space-y-1.5">
                          <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-1.5">
                            <span className="text-[10px] font-extrabold uppercase text-emerald-700 flex items-center gap-1">
                              <FileText className="w-3 h-3" />
                              System Customer Payment
                            </span>
                            {item.systemPayment ? (
                              <span className="font-mono font-extrabold text-emerald-700 text-sm">
                                ₹{item.systemPayment.amount.toLocaleString('en-IN')}
                              </span>
                            ) : (
                              <span className="text-[10px] text-stone-400 italic">Unrecorded in System</span>
                            )}
                          </div>

                          {item.systemPayment ? (
                            <div className="space-y-1 text-[11px]">
                              <div className="flex justify-between">
                                <span className="text-stone-500">Invoice Number:</span>
                                <span className="font-bold text-stone-900">#{item.systemPayment.billNumber}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">Customer Name:</span>
                                <span className="font-semibold text-stone-900">{item.systemPayment.customerName}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">Recorded Date:</span>
                                <span className="font-bold text-stone-900">{item.systemPayment.date}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-stone-500">Ref / Mode:</span>
                                <span className="font-mono text-stone-700">
                                  {item.systemPayment.referenceNo || 'N/A'} ({item.systemPayment.mode})
                                </span>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-stone-500 italic pt-1">
                              Bank deposit has not yet been posted to any Customer Bill in the System.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Quick Resolution Action Buttons */}
                      {isUnrecorded && item.bankTx && (
                        <div className="pt-2 border-t border-[#E5DFD5] flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[11px] text-stone-600 font-medium">
                            💡 Deposit received in bank. Click below to record this Customer Payment into the system.
                          </span>
                          {item.bankTx.matchedBillId || item.bankTx.aiSuggestedBillId ? (
                            <button
                              type="button"
                              onClick={() => {
                                const targetBillId = item.bankTx?.matchedBillId || item.bankTx?.aiSuggestedBillId;
                                if (targetBillId && item.bankTx) {
                                  onAddCustomerPayment(targetBillId, {
                                    date: item.bankTx.date,
                                    amount: item.bankTx.amount,
                                    mode: 'bank_transfer',
                                    referenceNo: item.bankTx.referenceNo,
                                    notes: `Auto-reconciled from Bank Deposit (${item.bankTx.description})`,
                                  });
                                  // Mark posted
                                  setParsedTxns((prev) =>
                                    prev.map((t) => (t.id === item.bankTx?.id ? { ...t, status: 'posted' } : t))
                                  );
                                  alert(`✅ Posted Customer Payment of ${formatCurrency(item.bankTx.amount)} to Invoice!`);
                                }
                              }}
                              className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Post Payment to Invoice #{bills.find((b) => b.id === (item.bankTx?.matchedBillId || item.bankTx?.aiSuggestedBillId))?.billNumber || ''}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setIsReconciliationModalOpen(false);
                                handleAssistMapping(item.bankTx!);
                              }}
                              className="px-3.5 py-1.5 bg-stone-800 hover:bg-stone-900 text-white font-extrabold rounded-xl text-xs flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5 text-amber-300" />
                              <span>Assign Party & Invoice in Verification Table</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between pt-4 border-t border-[#E5DFD5] text-xs text-stone-500">
              <span>
                Reconciliation calculations re-evaluated live against {bills.length} Invoice(s) & {parsedTxns.length} Bank Row(s)
              </span>
              <button
                type="button"
                onClick={() => setIsReconciliationModalOpen(false)}
                className="px-4 py-2 bg-white hover:bg-stone-100 text-stone-800 font-bold rounded-xl cursor-pointer transition-all border border-[#E5DFD5]"
              >
                Close Reconciliation Summary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
