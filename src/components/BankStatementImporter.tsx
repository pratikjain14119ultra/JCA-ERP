import React, { useState, useEffect, useMemo, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Party,
  Bill,
  CustomerPayment,
  ManufacturerPayment,
  Expense,
  BankTransaction,
} from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { notifyChangesSaved } from './ChangesSavedToast';
import {
  Upload,
  CheckCircle2,
  AlertTriangle,
  Search,
  Trash2,
  RefreshCw,
  BookOpen,
  ArrowDownLeft,
  ArrowUpRight,
  ShieldCheck,
  Lock,
  CheckCheck,
  FileSpreadsheet,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';

export const BANK_RULES_STORAGE_KEY = 'jainam_bank_rules';
export const BANK_POSTED_KEYS_STORAGE_KEY = 'jainam_bank_posted_keys';
export const BANK_HISTORY_STORAGE_KEY = 'jainam_bank_statement_history';

export const STANDARD_EXPENSE_CATEGORIES = [
  'Freight & Transportation',
  'Raw Materials & Packaging',
  'Utilities & Electricity',
  'Salaries & Staff Wages',
  'Rent & Premises Maintenance',
  'Bank Charges & Interest',
  'Office Supplies & Stationery',
  'Professional & Legal Fees',
  'Miscellaneous Expense',
] as const;

export interface LearnedBankRule {
  id: string;
  pattern: string; // Normalized narration signature e.g. "shreeji plastics" or "shreeji@okhdfc"
  displayPattern: string;
  partyId?: string;
  partyName?: string;
  partyType: 'customer' | 'manufacturer' | 'expense';
  expenseCategory?: string;
  ledgerSeries: 'gst' | 'non_gst';
  hitCount: number;
  updatedAt: string;
}

export interface FifoAllocation {
  billId: string;
  billNumber: string;
  billDate: string;
  allocatedAmount: number;
  ledgerSeries: 'gst' | 'non_gst';
}

export interface EnrichedBankTxn extends BankTransaction {
  withdrawal: number;
  deposit: number;
  balance?: number;
  duplicateKey: string;
  duplicateReason?: string;
  isLearnedMatch: boolean;
  learnedRuleId?: string;
  matchConfidence: 'high' | 'medium' | 'none';
  matchReason: string;
  targetType: 'customer' | 'manufacturer' | 'expense';
  expenseCategory?: string;
  ledgerSeries: 'gst' | 'non_gst';
  fifoAllocations: FifoAllocation[];
  selected: boolean;
}

interface BankStatementImporterProps {
  parties: Party[];
  bills: Bill[];
  onAddCustomerPayment: (billId: string, payment: Omit<CustomerPayment, 'id'>) => void;
  onAddManufacturerPayment?: (billId: string, payment: Omit<ManufacturerPayment, 'id'>) => void;
  onAddExpense?: (expense: Expense) => void;
  onAddParty?: (party: Party) => void;
  isNonGstUnlocked?: boolean;
}

function extractBankDetailsFromNarration(narration: string): {
  accountNumber: string;
  ifscCode: string;
} {
  const raw = String(narration || '').toUpperCase();
  const ifscMatch = raw.match(/\b([A-Z]{4}0[A-Z0-9]{6})\b/);
  const acctMatch = raw.match(/\b(\d{9,18})\b/);
  return {
    accountNumber: acctMatch ? acctMatch[1] : '',
    ifscCode: ifscMatch ? ifscMatch[1] : '',
  };
}

function normalizeBankDate(raw: any): string {
  if (!raw) return new Date().toISOString().split('T')[0];
  if (typeof raw === 'number' && raw > 25000 && raw < 65000) {
    // Excel serial date
    const epoch = new Date(Date.UTC(1899, 11, 30));
    epoch.setUTCDate(epoch.getUTCDate() + Math.floor(raw));
    return epoch.toISOString().split('T')[0];
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${yy}-${mm}-${dd}`;
  }
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
  return new Date().toISOString().split('T')[0];
}

function parseNumeric(val: any): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : Math.abs(val);
  if (!val) return 0;
  const cleaned = String(val).replace(/[₹,\s]/g, '').replace(/(cr|dr)$/i, '');
  const n = parseFloat(cleaned);
  return isNaN(n) ? 0 : Math.abs(n);
}

/**
 * Duplicate Transaction Guard Key: Date + RefNo + Amount
 */
export function buildDuplicateTxKey(date: string, refNo: string, amount: number): string {
  const normDate = (date || '').trim().slice(0, 10);
  const normRef = (refNo || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  const normAmt = Math.round(Number(amount) || 0);
  return `${normDate}|${normRef || 'NOREF'}|${normAmt}`;
}

/**
 * Extract a clean reusable narration signature for Learned Memory (`jainam_bank_rules`)
 */
export function extractNarrationSignature(narration: string): {
  pattern: string;
  displayPattern: string;
} {
  const raw = (narration || '').trim();
  // Prefer UPI handle if present
  const upiMatch = raw.match(/([a-z0-9._-]+@[a-z0-9.-]+)/i);
  if (upiMatch) {
    return {
      pattern: upiMatch[1].toLowerCase(),
      displayPattern: upiMatch[1].toLowerCase(),
    };
  }

  // Strip banking noise prefixes/numbers to get party identifier tokens
  const stripped = raw
    .replace(/\b(NEFT|RTGS|IMPS|UPI|ACH|NACH|POS|TRF|CR|DR|BY|TO|INB|MB|TXN|REF|UTR|CHQ|NO)\b/gi, ' ')
    .replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, ' ') // IFSC
    .replace(/\b\d{6,}\b/g, ' ') // Long ref/account digits
    .replace(/[^a-zA-Z\s&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = stripped
    .split(' ')
    .filter((w) => w.length >= 3)
    .slice(0, 3);

  const display = words.join(' ') || raw.slice(0, 28);
  return {
    pattern: display.toLowerCase(),
    displayPattern: display,
  };
}

function loadLearnedRules(): LearnedBankRule[] {
  try {
    const raw = localStorage.getItem(BANK_RULES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLearnedRules(rules: LearnedBankRule[]): void {
  try {
    localStorage.setItem(BANK_RULES_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage quota
  }
}

function loadPostedKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(BANK_POSTED_KEYS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function savePostedKeys(keys: Set<string>): void {
  try {
    localStorage.setItem(BANK_POSTED_KEYS_STORAGE_KEY, JSON.stringify(Array.from(keys).slice(-5000)));
  } catch {
    // ignore
  }
}

/**
 * Compute FIFO open invoice settlement plan for a party with strict 3-series separation
 * (GST payments settle Series 1 GST bills; Non-GST payments settle Series 2 Vault bills)
 */
function computeFifoPlan(
  partyId: string | undefined,
  txType: 'credit' | 'debit',
  amount: number,
  bills: Bill[],
  preferredSeries?: 'gst' | 'non_gst'
): { allocations: FifoAllocation[]; ledgerSeries: 'gst' | 'non_gst' } {
  if (!partyId || amount <= 0) {
    return { allocations: [], ledgerSeries: preferredSeries || 'gst' };
  }

  const getBillSeries = (bill: Bill): 'gst' | 'non_gst' => {
    const isVault = Boolean(
      bill.isNonGstVault ||
        (txType === 'credit' ? bill.customerTaxType === 'non_gst' : bill.manufacturerTaxType === 'non_gst')
    );
    return isVault ? 'non_gst' : 'gst';
  };

  const partyOpenBills = bills
    .filter((b) => {
      if (txType === 'credit') {
        return b.customerId === partyId && (b.customerBalanceDue || 0) > 0;
      }
      return b.manufacturerId === partyId && (b.manufacturerBalanceDue || 0) > 0;
    })
    .sort((a, b) => (a.date || '').localeCompare(b.date || ''));

  const seriesToMatch: 'gst' | 'non_gst' =
    preferredSeries || (partyOpenBills.length > 0 ? getBillSeries(partyOpenBills[0]) : 'gst');

  const openBills = partyOpenBills.filter((b) => getBillSeries(b) === seriesToMatch);

  let remaining = amount;
  const allocations: FifoAllocation[] = [];

  for (const bill of openBills) {
    if (remaining <= 0) break;
    const due = txType === 'credit' ? bill.customerBalanceDue : bill.manufacturerBalanceDue;
    if (due <= 0) continue;
    const alloc = Math.min(remaining, due);
    const billSeries = getBillSeries(bill);

    allocations.push({
      billId: bill.id,
      billNumber: bill.billNumber,
      billDate: bill.date,
      allocatedAmount: Math.round(alloc * 100) / 100,
      ledgerSeries: billSeries,
    });
    remaining -= alloc;
  }

  return { allocations, ledgerSeries: seriesToMatch };
}

export const BankStatementImporter: React.FC<BankStatementImporterProps> = ({
  parties,
  bills,
  onAddCustomerPayment,
  onAddManufacturerPayment,
  onAddExpense,
  onAddParty,
  isNonGstUnlocked = false,
}) => {
  const [sessionAddedParties, setSessionAddedParties] = useState<Party[]>([]);
  const allParties = useMemo(() => {
    const map = new Map<string, Party>();
    parties.forEach((p) => map.set(p.id, p));
    sessionAddedParties.forEach((p) => map.set(p.id, p));
    return Array.from(map.values());
  }, [parties, sessionAddedParties]);

  // Inline On-the-Spot Party / Expense Account Creation Modal State
  const [createPartyTx, setCreatePartyTx] = useState<EnrichedBankTxn | null>(null);
  const [newPartyName, setNewPartyName] = useState<string>('');
  const [newPartyType, setNewPartyType] = useState<'manufacturer' | 'customer' | 'expense'>('manufacturer');
  const [newPartyExpenseCat, setNewPartyExpenseCat] = useState<string>('Miscellaneous Expense');
  const [newPartyBankAcct, setNewPartyBankAcct] = useState<string>('');
  const [newPartyIfsc, setNewPartyIfsc] = useState<string>('');
  const [newPartyPhone, setNewPartyPhone] = useState<string>('');
  const [newPartyGstin, setNewPartyGstin] = useState<string>('');
  const [newPartySeries, setNewPartySeries] = useState<'gst' | 'non_gst'>('gst');

  const openCreatePartyModal = (tx: EnrichedBankTxn) => {
    const sig = extractNarrationSignature(tx.description);
    const detected = extractBankDetailsFromNarration(tx.description);
    setCreatePartyTx(tx);
    setNewPartyName(sig.displayPattern && !sig.displayPattern.includes('@') ? sig.displayPattern : '');
    setNewPartyType(tx.type === 'credit' ? 'customer' : 'manufacturer');
    setNewPartyExpenseCat('Miscellaneous Expense');
    setNewPartyBankAcct(detected.accountNumber);
    setNewPartyIfsc(detected.ifscCode);
    setNewPartyPhone('');
    setNewPartyGstin('');
    setNewPartySeries(tx.ledgerSeries || 'gst');
  };
  const [transactions, setTransactions] = useState<EnrichedBankTxn[]>([]);
  const [learnedRules, setLearnedRules] = useState<LearnedBankRule[]>(() => loadLearnedRules());
  const [postedKeys, setPostedKeys] = useState<Set<string>>(() => loadPostedKeys());
  const [fileName, setFileName] = useState<string>('');
  const [parseSource, setParseSource] = useState<string>('');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'credit' | 'debit' | 'duplicates'>('all');
  const [showRulesPanel, setShowRulesPanel] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Build existing payment duplicate key index from all bills
  const existingPaymentKeys = useMemo(() => {
    const keys = new Set<string>(postedKeys);
    bills.forEach((b) => {
      (b.customerPayments || []).forEach((p) => {
        keys.add(buildDuplicateTxKey(p.date, p.referenceNo || '', p.amount));
      });
      (b.manufacturerPayments || []).forEach((p) => {
        keys.add(buildDuplicateTxKey(p.date, p.referenceNo || '', p.amount));
      });
    });
    return keys;
  }, [bills, postedKeys]);

  // Match and enrich raw parsed statement rows
  const enrichRawRows = (
    rawRows: Array<{
      date: string;
      description: string;
      referenceNo: string;
      withdrawal: number;
      deposit: number;
      balance?: number;
    }>,
    activeRules: LearnedBankRule[]
  ): EnrichedBankTxn[] => {
    const seenInFile = new Set<string>();

    return rawRows
      .filter((r) => (r.withdrawal > 0 || r.deposit > 0) && r.description.trim().length > 0)
      .map((row, idx) => {
        const isCredit = row.deposit > 0;
        const amount = isCredit ? row.deposit : row.withdrawal;
        const txType: 'credit' | 'debit' = isCredit ? 'credit' : 'debit';
        const normDate = normalizeBankDate(row.date);
        const refNo = (row.referenceNo || '').trim();
        const dupKey = buildDuplicateTxKey(normDate, refNo, amount);
        const descLower = row.description.toLowerCase();

        // Duplicate Transaction Guard (Date + RefNo + Amount)
        let isDuplicate = false;
        let duplicateReason: string | undefined = undefined;
        if (existingPaymentKeys.has(dupKey)) {
          isDuplicate = true;
          duplicateReason = 'Already recorded in ERP ledger (Date + Ref + Amount)';
        } else if (seenInFile.has(dupKey)) {
          isDuplicate = true;
          duplicateReason = 'Duplicate row inside uploaded statement';
        }
        seenInFile.add(dupKey);

        // 1. Check Learned Narration Rules (`jainam_bank_rules`)
        const matchedRule = activeRules.find(
          (rule) => rule.pattern.length >= 3 && descLower.includes(rule.pattern.toLowerCase())
        );

        let matchedParty: Party | undefined;
        let targetType: 'customer' | 'manufacturer' | 'expense' = isCredit ? 'customer' : 'manufacturer';
        let expenseCategory: string | undefined;
        let isLearnedMatch = false;
        let matchConfidence: 'high' | 'medium' | 'none' = 'none';
        let matchReason = 'Unmatched narration — select party or category';
        let ledgerSeries: 'gst' | 'non_gst' = 'gst';

        if (matchedRule) {
          isLearnedMatch = true;
          matchConfidence = 'high';
          targetType = matchedRule.partyType;
          expenseCategory = matchedRule.expenseCategory;
          ledgerSeries = matchedRule.ledgerSeries;
          matchedParty = matchedRule.partyId
            ? parties.find((p) => p.id === matchedRule.partyId)
            : parties.find((p) => p.name.toLowerCase() === (matchedRule.partyName || '').toLowerCase());
          matchReason = `Learned rule "${matchedRule.displayPattern}"`;
        } else {
          // 2. Match against existing parties (name, shortName, UPI handle)
          const preferredRole = isCredit ? 'customer' : 'manufacturer';
          const sortedParties = [...parties].sort((a, b) =>
            a.type === preferredRole && b.type !== preferredRole ? -1 : 1
          );

          matchedParty = sortedParties.find((p) => {
            const nameLower = p.name.toLowerCase().trim();
            const shortLower = (p.shortName || '').toLowerCase().trim();
            const upiLower = (p.qrCodeDetail || '').toLowerCase().trim();
            if (upiLower && upiLower.length >= 4 && descLower.includes(upiLower)) return true;
            if (nameLower.length >= 4 && descLower.includes(nameLower)) return true;
            if (shortLower && shortLower.length >= 3 && descLower.includes(shortLower)) return true;
            // Token match (first two meaningful words)
            const tokens = nameLower.split(/\s+/).filter((w) => w.length >= 4);
            if (tokens.length >= 2 && tokens.every((t) => descLower.includes(t))) return true;
            return false;
          });

          if (matchedParty) {
            targetType = matchedParty.type === 'manufacturer' ? 'manufacturer' : 'customer';
            matchConfidence = 'medium';
            matchReason = `Matched party directory (${matchedParty.name})`;
            ledgerSeries = matchedParty.taxPreference === 'non_gst' ? 'non_gst' : 'gst';
          } else if (!isCredit) {
            // Check overhead keywords for debits
            if (/\b(electricity|torrent|dgvcl|salary|wages|rent|transport|freight|bank\s*chg|charges|gst|tds)\b/i.test(descLower)) {
              targetType = 'expense';
              expenseCategory = descLower.includes('salary') || descLower.includes('wages')
                ? 'Salaries & Staff Wages'
                : descLower.includes('transport') || descLower.includes('freight')
                ? 'Freight & Transportation'
                : descLower.includes('electric') || descLower.includes('dgvcl')
                ? 'Utilities & Electricity'
                : descLower.includes('rent')
                ? 'Rent & Premises Maintenance'
                : 'Bank Charges & Interest';
              matchConfidence = 'medium';
              matchReason = `Auto-categorized debit (${expenseCategory})`;
            }
          }
        }

        // 3. FIFO Invoice Settlement & Strict 3-Series Separation
        const fifo =
          targetType !== 'expense' && matchedParty
            ? computeFifoPlan(matchedParty.id, txType, amount, bills, ledgerSeries)
            : { allocations: [], ledgerSeries };

        const finalSeries = fifo.ledgerSeries;

        return {
          id: `btx-${Date.now()}-${idx}`,
          date: normDate,
          description: row.description.trim(),
          amount,
          type: txType,
          withdrawal: row.withdrawal,
          deposit: row.deposit,
          balance: row.balance,
          referenceNo: refNo || `REF-${normDate.replace(/-/g, '')}-${idx + 1}`,
          matchedPartyId: matchedParty?.id,
          matchedPartyName: matchedParty?.name,
          matchedBillId: fifo.allocations[0]?.billId,
          isDuplicate,
          duplicateKey: dupKey,
          duplicateReason,
          status: 'pending',
          isLearnedMatch,
          learnedRuleId: matchedRule?.id,
          matchConfidence,
          matchReason,
          targetType,
          expenseCategory,
          ledgerSeries: finalSeries,
          fifoAllocations: fifo.allocations,
          selected: !isDuplicate && (Boolean(matchedParty) || targetType === 'expense'),
        };
      });
  };

  // Parse CSV / XLSX in browser
  const parseSpreadsheetStatement = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });

    // Detect header row
    let headerIdx = 0;
    for (let i = 0; i < Math.min(rows.length, 25); i++) {
      const line = (rows[i] || []).map((c) => String(c || '').toLowerCase()).join(' ');
      if (
        (line.includes('date') || line.includes('txn')) &&
        (line.includes('narration') || line.includes('description') || line.includes('particular'))
      ) {
        headerIdx = i;
        break;
      }
    }

    const headers = (rows[headerIdx] || []).map((h) => String(h || '').toLowerCase().trim());
    const findCol = (keywords: string[]) =>
      headers.findIndex((h) => keywords.some((k) => h.includes(k)));

    const dateCol = Math.max(0, findCol(['date', 'txn dt', 'value dt']));
    const descCol = findCol(['narration', 'description', 'particular', 'remarks', 'details']);
    const refCol = findCol(['ref', 'utr', 'chq', 'cheque', 'instrument']);
    const debitCol = findCol(['withdrawal', 'debit', 'dr amt', 'dr.']);
    const creditCol = findCol(['deposit', 'credit', 'cr amt', 'cr.']);
    const balCol = findCol(['balance', 'closing']);

    const extracted: Array<{
      date: string;
      description: string;
      referenceNo: string;
      withdrawal: number;
      deposit: number;
      balance?: number;
    }> = [];

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const r = rows[i];
      if (!Array.isArray(r) || r.length < 3) continue;
      const dateRaw = r[dateCol];
      const descRaw = r[descCol >= 0 ? descCol : 1];
      if (!dateRaw || !descRaw) continue;
      const descStr = String(descRaw).trim();
      if (/opening\s*balance|closing\s*balance|statement\s*summary/i.test(descStr)) continue;

      const withdrawal = debitCol >= 0 ? parseNumeric(r[debitCol]) : 0;
      const deposit = creditCol >= 0 ? parseNumeric(r[creditCol]) : 0;
      if (withdrawal === 0 && deposit === 0) continue;

      const refNo = refCol >= 0 && r[refCol] ? String(r[refCol]).trim() : '';
      const balance = balCol >= 0 && r[balCol] !== undefined ? parseNumeric(r[balCol]) : undefined;

      extracted.push({
        date: String(dateRaw),
        description: descStr,
        referenceNo: refNo,
        withdrawal,
        deposit,
        balance,
      });
    }

    return extracted;
  };

  // Parse PDF / Image statement via Gemini Vision API with local text fallback
  const parsePdfStatement = async (file: File) => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

    try {
      const res = await fetch('/api/extract-bank-statement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileBase64: dataUrl,
          mimeType: file.type || 'application/pdf',
          fileName: file.name,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.transactions) && data.transactions.length > 0) {
        setParseSource('Gemini Vision OCR');
        return data.transactions.map((t: any) => ({
          date: t.date || '',
          description: t.description || '',
          referenceNo: t.referenceNo || '',
          withdrawal: parseNumeric(t.withdrawal),
          deposit: parseNumeric(t.deposit),
          balance: t.balance !== undefined ? parseNumeric(t.balance) : undefined,
        }));
      }
    } catch {
      // Fallback below
    }

    // Local text fallback scan for readable PDF text streams
    const rawText = await file.text().catch(() => '');
    const lines = rawText.split(/\r?\n/);
    const fallbackRows: Array<{
      date: string;
      description: string;
      referenceNo: string;
      withdrawal: number;
      deposit: number;
    }> = [];

    const rowRegex = /(\d{1,2}[./-]\d{1,2}[./-]\d{2,4})\s+(.+?)\s+(\d[\d,]*\.\d{2})/;
    for (const line of lines) {
      const m = line.match(rowRegex);
      if (m) {
        const amt = parseNumeric(m[3]);
        const isCr = /\b(cr|credit|neft\s*cr|upi\/cr|deposit)\b/i.test(m[2]);
        fallbackRows.push({
          date: m[1],
          description: m[2].trim(),
          referenceNo: (m[2].match(/\b([A-Z0-9]{10,20})\b/) || [])[1] || '',
          withdrawal: isCr ? 0 : amt,
          deposit: isCr ? amt : 0,
        });
      }
    }
    setParseSource('Local Statement Parser');
    return fallbackRows;
  };

  const handleFileUpload = async (file: File) => {
    setIsParsing(true);
    setFileName(file.name);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      let rawRows: Array<{
        date: string;
        description: string;
        referenceNo: string;
        withdrawal: number;
        deposit: number;
        balance?: number;
      }> = [];

      if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
        setParseSource('Spreadsheet Parser');
        rawRows = await parseSpreadsheetStatement(file);
      } else {
        rawRows = await parsePdfStatement(file);
      }

      const enriched = enrichRawRows(rawRows, learnedRules);
      setTransactions(enriched);

      // Persist parsed summary for Reconciliation & Reports Center
      try {
        localStorage.setItem(
          BANK_HISTORY_STORAGE_KEY,
          JSON.stringify({
            fileName: file.name,
            importedAt: new Date().toISOString(),
            transactions: enriched.slice(0, 500),
          })
        );
      } catch {
        // ignore
      }

      notifyChangesSaved(
        `Parsed ${enriched.length} bank transaction(s) · ${
          enriched.filter((t) => t.isLearnedMatch).length
        } matched from learned rules.`
      );
    } catch (err: any) {
      notifyChangesSaved(`Statement parse error: ${err?.message || 'Unsupported format'}`);
    } finally {
      setIsParsing(false);
    }
  };

  // Upsert a learned rule into `jainam_bank_rules`
  const learnRuleFromTransaction = (
    tx: EnrichedBankTxn,
    party: Party | undefined,
    targetType: 'customer' | 'manufacturer' | 'expense',
    expenseCategory: string | undefined,
    series: 'gst' | 'non_gst'
  ) => {
    const sig = extractNarrationSignature(tx.description);
    if (!sig.pattern || sig.pattern.length < 3) return;

    setLearnedRules((prev) => {
      const idx = prev.findIndex((r) => r.pattern === sig.pattern);
      let updated: LearnedBankRule[];
      if (idx >= 0) {
        updated = prev.map((r, i) =>
          i === idx
            ? {
                ...r,
                partyId: party?.id,
                partyName: party?.name,
                partyType: targetType,
                expenseCategory,
                ledgerSeries: series,
                hitCount: r.hitCount + 1,
                updatedAt: new Date().toISOString(),
              }
            : r
        );
      } else {
        const newRule: LearnedBankRule = {
          id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          pattern: sig.pattern,
          displayPattern: sig.displayPattern,
          partyId: party?.id,
          partyName: party?.name,
          partyType: targetType,
          expenseCategory,
          ledgerSeries: series,
          hitCount: 1,
          updatedAt: new Date().toISOString(),
        };
        updated = [newRule, ...prev];
      }
      saveLearnedRules(updated);
      return updated;
    });
  };

  // Update a row's party or expense mapping and recompute FIFO + auto-apply to similar narrations
  const handleAssignParty = (txId: string, value: string) => {
    const targetTx = transactions.find((t) => t.id === txId);
    if (!targetTx) return;

    if (value === '__create_new__') {
      openCreatePartyModal(targetTx);
      return;
    }

    if (value.startsWith('expense:')) {
      const cat = value.replace('expense:', '');
      learnRuleFromTransaction(targetTx, undefined, 'expense', cat, 'gst');
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === txId
            ? {
                ...t,
                targetType: 'expense',
                matchedPartyId: undefined,
                matchedPartyName: undefined,
                expenseCategory: cat,
                fifoAllocations: [],
                isLearnedMatch: true,
                matchConfidence: 'high',
                matchReason: `Mapped & learned (${cat})`,
                selected: !t.isDuplicate,
              }
            : t
        )
      );
      return;
    }

    const party = allParties.find((p) => p.id === value);
    if (!party) return;

    const preferredSeries: 'gst' | 'non_gst' = party.taxPreference === 'non_gst' ? 'non_gst' : 'gst';
    const fifo = computeFifoPlan(party.id, targetTx.type, targetTx.amount, bills, preferredSeries);
    const series = fifo.ledgerSeries;
    const roleType = party.type === 'manufacturer' ? 'manufacturer' : 'customer';

    learnRuleFromTransaction(targetTx, party, roleType, undefined, series);

    const sig = extractNarrationSignature(targetTx.description);
    setTransactions((prev) =>
      prev.map((t) => {
        if (t.id === txId || (t.status === 'pending' && !t.matchedPartyId && sig.pattern.length >= 4 && t.description.toLowerCase().includes(sig.pattern))) {
          const rowFifo = computeFifoPlan(party.id, t.type, t.amount, bills, series);
          const rowSeries = rowFifo.ledgerSeries;
          return {
            ...t,
            targetType: roleType,
            matchedPartyId: party.id,
            matchedPartyName: party.name,
            matchedBillId: rowFifo.allocations[0]?.billId,
            expenseCategory: undefined,
            fifoAllocations: rowFifo.allocations,
            ledgerSeries: rowSeries,
            isLearnedMatch: true,
            matchConfidence: 'high',
            matchReason: `Learned rule "${sig.displayPattern}"`,
            selected: !t.isDuplicate,
          };
        }
        return t;
      })
    );
  };

  const handleConfirmCreateParty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createPartyTx) return;

    const sig = extractNarrationSignature(createPartyTx.description);

    if (newPartyType === 'expense') {
      const cat = newPartyExpenseCat || 'Miscellaneous Expense';
      learnRuleFromTransaction(createPartyTx, undefined, 'expense', cat, newPartySeries);
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === createPartyTx.id ||
          (t.status === 'pending' &&
            !t.matchedPartyId &&
            sig.pattern.length >= 4 &&
            t.description.toLowerCase().includes(sig.pattern))
            ? {
                ...t,
                targetType: 'expense',
                matchedPartyId: undefined,
                matchedPartyName: undefined,
                expenseCategory: cat,
                fifoAllocations: [],
                ledgerSeries: newPartySeries,
                isLearnedMatch: true,
                matchConfidence: 'high',
                matchReason: `Learned rule (${cat})`,
                selected: !t.isDuplicate,
              }
            : t
        )
      );
      setCreatePartyTx(null);
      notifyChangesSaved(`Expense rule saved for "${sig.displayPattern || cat}".`);
      return;
    }

    const cleanName = newPartyName.trim();
    if (!cleanName) return;

    const newParty: Party = {
      id: `party_bank_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      type: newPartyType,
      phone: newPartyPhone.trim(),
      gstin: newPartyGstin.trim().toUpperCase(),
      address: '',
      city: '',
      bankAccount: newPartyBankAcct.trim() || undefined,
      ifscCode: newPartyIfsc.trim().toUpperCase() || undefined,
      preferredPaymentMode: 'bank_transfer',
      taxPreference: newPartySeries,
      openingBalance: 0,
      openingBalanceType: newPartyType === 'customer' ? 'debit' : 'credit',
    };

    setSessionAddedParties((prev) => [...prev, newParty]);
    onAddParty?.(newParty);
    learnRuleFromTransaction(createPartyTx, newParty, newPartyType, undefined, newPartySeries);

    setTransactions((prev) =>
      prev.map((t) => {
        if (
          t.id === createPartyTx.id ||
          (t.status === 'pending' &&
            !t.matchedPartyId &&
            sig.pattern.length >= 4 &&
            t.description.toLowerCase().includes(sig.pattern))
        ) {
          const rowFifo = computeFifoPlan(newParty.id, t.type, t.amount, bills, newPartySeries);
          return {
            ...t,
            targetType: newPartyType,
            matchedPartyId: newParty.id,
            matchedPartyName: newParty.name,
            matchedBillId: rowFifo.allocations[0]?.billId,
            expenseCategory: undefined,
            fifoAllocations: rowFifo.allocations,
            ledgerSeries: newPartySeries,
            isLearnedMatch: true,
            matchConfidence: 'high',
            matchReason: `Created & learned "${sig.displayPattern || cleanName}"`,
            selected: !t.isDuplicate,
          };
        }
        return t;
      })
    );

    setCreatePartyTx(null);
    notifyChangesSaved(`Created "${cleanName}" & saved bank narration rule.`);
  };

  // Post a single transaction using FIFO settlement & 3-series routing
  const postSingleTransaction = (tx: EnrichedBankTxn): boolean => {
    if (tx.status === 'posted' || tx.isDuplicate) return false;

    if (tx.targetType === 'expense') {
      onAddExpense?.({
        id: `exp_bank_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        date: tx.date,
        title: tx.description.slice(0, 70),
        category: tx.expenseCategory || 'Miscellaneous Expense',
        amount: tx.amount,
        paymentMode: 'bank_transfer',
        notes: `Bank Ref: ${tx.referenceNo}`,
      });
      learnRuleFromTransaction(tx, undefined, 'expense', tx.expenseCategory, 'gst');
      return true;
    }

    const party = parties.find((p) => p.id === tx.matchedPartyId);
    if (!party) return false;

    const fifo = computeFifoPlan(party.id, tx.type, tx.amount, bills);
    learnRuleFromTransaction(tx, party, tx.targetType, undefined, fifo.ledgerSeries);

    if (fifo.allocations.length > 0) {
      fifo.allocations.forEach((alloc) => {
        const paymentNote = `Bank Auto-Reconciled (${alloc.ledgerSeries === 'non_gst' ? 'Series 2 Vault' : 'Series 1 GST'} FIFO) · ${tx.description.slice(0, 60)}`;
        if (tx.type === 'credit') {
          onAddCustomerPayment(alloc.billId, {
            date: tx.date,
            amount: alloc.allocatedAmount,
            mode: 'bank_transfer',
            referenceNo: tx.referenceNo,
            notes: paymentNote,
          });
        } else if (onAddManufacturerPayment) {
          onAddManufacturerPayment(alloc.billId, {
            date: tx.date,
            amount: alloc.allocatedAmount,
            mode: 'bank_transfer',
            referenceNo: tx.referenceNo,
            notes: paymentNote,
          });
        }
      });
      return true;
    }

    // No open invoice left: record on most recent party bill if present, or log confirmation
    const latestBill = bills
      .filter((b) => (tx.type === 'credit' ? b.customerId === party.id : b.manufacturerId === party.id))
      .sort((a, b) => b.date.localeCompare(a.date))[0];

    if (latestBill) {
      if (tx.type === 'credit') {
        onAddCustomerPayment(latestBill.id, {
          date: tx.date,
          amount: tx.amount,
          mode: 'bank_transfer',
          referenceNo: tx.referenceNo,
          notes: `Bank On-Account Receipt · ${tx.description.slice(0, 60)}`,
        });
      } else if (onAddManufacturerPayment) {
        onAddManufacturerPayment(latestBill.id, {
          date: tx.date,
          amount: tx.amount,
          mode: 'bank_transfer',
          referenceNo: tx.referenceNo,
          notes: `Bank On-Account Payment · ${tx.description.slice(0, 60)}`,
        });
      }
      return true;
    }

    return false;
  };

  const handlePostSelected = () => {
    const toPost = transactions.filter((t) => t.selected && t.status === 'pending' && !t.isDuplicate);
    if (toPost.length === 0) {
      notifyChangesSaved('Select at least one matched non-duplicate transaction to post.');
      return;
    }

    let postedCount = 0;
    const nextPostedKeys = new Set<string>(postedKeys);
    const postedIds = new Set<string>();

    toPost.forEach((tx) => {
      if (postSingleTransaction(tx)) {
        postedCount++;
        nextPostedKeys.add(tx.duplicateKey);
        postedIds.add(tx.id);
      }
    });

    setPostedKeys(nextPostedKeys);
    savePostedKeys(nextPostedKeys);

    const updatedTxns = transactions.map((t) =>
      postedIds.has(t.id) ? { ...t, status: 'posted' as const, selected: false } : t
    );
    setTransactions(updatedTxns);

    try {
      localStorage.setItem(
        BANK_HISTORY_STORAGE_KEY,
        JSON.stringify({
          fileName,
          importedAt: new Date().toISOString(),
          transactions: updatedTxns.slice(0, 500),
        })
      );
    } catch {
      // ignore
    }

    notifyChangesSaved(
      `Posted ${postedCount} bank transaction(s) with FIFO settlement & saved narration rules.`
    );
  };

  const handleDeleteRule = (ruleId: string) => {
    const next = learnedRules.filter((r) => r.id !== ruleId);
    setLearnedRules(next);
    saveLearnedRules(next);
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((t) => {
      if (typeFilter === 'credit' && t.type !== 'credit') return false;
      if (typeFilter === 'debit' && t.type !== 'debit') return false;
      if (typeFilter === 'duplicates' && !t.isDuplicate) return false;
      if (!q) return true;
      return (
        t.description.toLowerCase().includes(q) ||
        t.referenceNo.toLowerCase().includes(q) ||
        (t.matchedPartyName || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, searchQuery, typeFilter]);

  const summary = useMemo(() => {
    const totalDeposits = transactions.reduce((s, t) => s + t.deposit, 0);
    const totalWithdrawals = transactions.reduce((s, t) => s + t.withdrawal, 0);
    const learnedCount = transactions.filter((t) => t.isLearnedMatch).length;
    const duplicateCount = transactions.filter((t) => t.isDuplicate).length;
    const readyCount = transactions.filter((t) => t.selected && t.status === 'pending' && !t.isDuplicate).length;
    return { totalDeposits, totalWithdrawals, learnedCount, duplicateCount, readyCount };
  }, [transactions]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Bank Statement Importer
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload PDF, CSV, or Excel statements with learned narration memory, FIFO invoice settlement, and GST / Vault routing.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowRulesPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#C87D4B]" />
            <span>Learned Rules ({learnedRules.length})</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isParsing}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {isParsing ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{transactions.length > 0 ? 'Upload New Statement' : 'Upload Statement'}</span>
          </button>
        </div>
      </div>

      {/* Learned Narration Memory Drawer */}
      {showRulesPanel && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Learned Narration Memory
              </h2>
              <p className="text-xs text-slate-500">
                Saved automatically in local storage (<code className="font-mono text-[11px]">jainam_bank_rules</code>) whenever you confirm or map a bank transaction.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRulesPanel(false)}
              className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>

          {learnedRules.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center border-t border-slate-100">
              No narration rules saved yet. Assign a party or expense category on any statement row to train auto-matching.
            </p>
          ) : (
            <div className="overflow-x-auto border-t border-slate-100 pt-2">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-100">
                    <th className="py-2 pr-4 font-medium">Narration Pattern</th>
                    <th className="py-2 pr-4 font-medium">Mapped Party / Account</th>
                    <th className="py-2 pr-4 font-medium">Ledger Series</th>
                    <th className="py-2 pr-4 font-medium text-right">Uses</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {learnedRules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-4 font-mono text-[11px] text-slate-800">
                        {rule.displayPattern}
                      </td>
                      <td className="py-2 pr-4 text-slate-800 font-medium">
                        {rule.partyName || rule.expenseCategory}
                        <span className="text-slate-400 font-normal ml-1.5">· {rule.partyType}</span>
                      </td>
                      <td className="py-2 pr-4 text-slate-600">
                        {rule.ledgerSeries === 'non_gst' ? 'Series 2 · Vault' : 'Series 1 · GST'}
                      </td>
                      <td className="py-2 pr-4 text-right font-mono tabular-nums text-slate-600">
                        {rule.hitCount}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove learned rule"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Upload Dropzone when empty */}
      {transactions.length === 0 ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer.files?.[0];
            if (f) handleFileUpload(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`bg-white border-2 border-dashed rounded-2xl p-12 text-center transition-colors cursor-pointer ${
            isDragging ? 'border-[#C87D4B] bg-[#C87D4B]/5' : 'border-slate-300 hover:border-slate-400'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto mb-4">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            Drop your bank statement (PDF, CSV, or XLSX)
          </h3>
          <p className="text-sm text-slate-500 mt-1.5 max-w-lg mx-auto">
            Automatically extracts Date, Narration, UTR/Ref No, Withdrawals, and Deposits. Recurring narrations are matched using your learned rules and settled against unpaid bills via FIFO.
          </p>
          <div className="mt-5 flex items-center justify-center gap-4 text-xs text-slate-500 flex-wrap">
            <span>Duplicate Guard (Date + Ref + Amount)</span>
            <span aria-hidden="true">·</span>
            <span>FIFO Invoice Settlement</span>
            <span aria-hidden="true">·</span>
            <span>3-Series GST / Vault Routing</span>
          </div>
        </div>
      ) : (
        <>
          {/* Clean 4-Metric Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Deposits (Credits)</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-emerald-700 mt-1">
                {formatCurrency(summary.totalDeposits)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Withdrawals (Debits)</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {formatCurrency(summary.totalWithdrawals)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Learned Matches</p>
              <p className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {summary.learnedCount} <span className="text-xs font-sans font-normal text-slate-400">of {transactions.length}</span>
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Duplicates Blocked</p>
              <p className={`text-lg font-semibold font-mono tabular-nums mt-1 ${summary.duplicateCount > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
                {summary.duplicateCount}
              </p>
            </div>
          </div>

          {/* Filter & Action Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter narration, UTR, party..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#243333] w-56"
                  />
                </div>

                <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg text-xs">
                  {(
                    [
                      { id: 'all', label: `All (${transactions.length})` },
                      { id: 'credit', label: 'Deposits' },
                      { id: 'debit', label: 'Withdrawals' },
                      { id: 'duplicates', label: `Duplicates (${summary.duplicateCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTypeFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        typeFilter === tab.id
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <span className="text-xs text-slate-400 hidden xl:inline">
                  {fileName} · {parseSource}
                </span>
              </div>

              <button
                type="button"
                onClick={handlePostSelected}
                disabled={summary.readyCount === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Post Selected ({summary.readyCount}) via FIFO</span>
              </button>
            </div>

            {/* High-Density Transactions Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pl-4 pr-2 w-8">
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </th>
                    <th className="py-2.5 px-3 font-medium whitespace-nowrap">Date</th>
                    <th className="py-2.5 px-3 font-medium">Narration & UTR / Ref</th>
                    <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Withdrawal</th>
                    <th className="py-2.5 px-3 font-medium text-right whitespace-nowrap">Deposit</th>
                    <th className="py-2.5 px-3 font-medium min-w-[230px]">Mapped Party / Account</th>
                    <th className="py-2.5 px-3 font-medium whitespace-nowrap">FIFO & Series Routing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTransactions.map((tx) => {
                    const isVaultRouted = tx.ledgerSeries === 'non_gst';
                    return (
                      <tr
                        key={tx.id}
                        className={`transition-colors ${
                          tx.status === 'posted'
                            ? 'bg-emerald-50/40'
                            : tx.isDuplicate
                            ? 'bg-rose-50/40'
                            : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 align-top">
                          <input
                            type="checkbox"
                            checked={tx.selected}
                            disabled={tx.isDuplicate || tx.status === 'posted'}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setTransactions((prev) =>
                                prev.map((row) =>
                                  row.id === tx.id ? { ...row, selected: checked } : row
                                )
                              );
                            }}
                            className="mt-0.5 rounded border-slate-300 cursor-pointer"
                          />
                        </td>

                        <td className="py-3 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap align-top">
                          {formatDate(tx.date)}
                        </td>

                        <td className="py-3 px-3 align-top max-w-md">
                          <div className="font-medium text-slate-900 leading-snug">
                            {tx.description}
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                            <span className="font-mono">{tx.referenceNo}</span>
                            {tx.isLearnedMatch && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-[#C87D4B]">Learned Match</span>
                              </>
                            )}
                            {tx.isDuplicate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-medium text-rose-600">
                                  <AlertTriangle className="w-3 h-3" />
                                  {tx.duplicateReason}
                                </span>
                              </>
                            )}
                            {tx.status === 'posted' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                                  <CheckCircle2 className="w-3 h-3" />
                                  Posted to Ledger
                                </span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap align-top">
                          {tx.withdrawal > 0 ? (
                            <span className="inline-flex items-center gap-1 text-slate-900 font-medium">
                              <ArrowUpRight className="w-3 h-3 text-rose-500" />
                              {formatCurrency(tx.withdrawal)}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap align-top">
                          {tx.deposit > 0 ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                              {formatCurrency(tx.deposit)}
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>

                        <td className="py-3 px-3 align-top">
                          <select
                            value={
                              tx.targetType === 'expense'
                                ? `expense:${tx.expenseCategory || 'Miscellaneous Expense'}`
                                : tx.matchedPartyId || ''
                            }
                            disabled={tx.status === 'posted'}
                            onChange={(e) => handleAssignParty(tx.id, e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333] disabled:bg-slate-50"
                          >
                            <option value="">-- Select Party / Account --</option>
                            <option value="__create_new__">+ Create New Party / Ledger...</option>
                            <optgroup label="Customers">
                              {allParties
                                .filter((p) => p.type === 'customer' || p.type === 'both')
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                            </optgroup>
                            <optgroup label="Suppliers / Manufacturers">
                              {allParties
                                .filter((p) => p.type === 'manufacturer' || p.type === 'both')
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                            </optgroup>
                            {tx.type === 'debit' && (
                              <optgroup label="Overhead Expense Accounts">
                                {STANDARD_EXPENSE_CATEGORIES.map((cat) => (
                                  <option key={cat} value={`expense:${cat}`}>
                                    Expense: {cat}
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                          {tx.status !== 'posted' && !tx.matchedPartyId && tx.targetType !== 'expense' && (
                            <button
                              type="button"
                              onClick={() => openCreatePartyModal(tx)}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#C87D4B] hover:text-[#A86234] cursor-pointer"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>+ Create New Party</span>
                            </button>
                          )}
                        </td>

                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-[11px] font-medium">
                              {isVaultRouted ? (
                                <span className="inline-flex items-center gap-1 text-slate-800">
                                  <Lock className="w-3 h-3 text-[#C87D4B]" />
                                  {isNonGstUnlocked ? 'Series 2 · Vault' : 'Series 2 (Protected)'}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-emerald-700">
                                  <ShieldCheck className="w-3 h-3" />
                                  Series 1 · GST
                                </span>
                              )}
                            </div>

                            {tx.fifoAllocations.length > 0 ? (
                              <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                FIFO: {tx.fifoAllocations.map((a) => `#${a.billNumber} (${formatCurrency(a.allocatedAmount, { showDecimals: false })})`).join(', ')}
                              </div>
                            ) : tx.targetType === 'expense' ? (
                              <div className="text-[11px] text-slate-500">
                                Direct Expense Entry
                              </div>
                            ) : tx.matchedPartyId ? (
                              <div className="text-[11px] text-slate-400">
                                On-account (no open unpaid bill)
                              </div>
                            ) : (
                              <div className="text-[11px] text-slate-400">Awaiting mapping</div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Inline On-the-Spot Party / Expense Account Creation Modal */}
      {createPartyTx && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCreatePartyTx(null);
          }}
        >
          <form
            onSubmit={handleConfirmCreateParty}
            className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-900"
          >
            <div className="px-5 py-4 bg-[#1E2929] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserPlus className="w-4 h-4 text-[#C87D4B]" />
                <div>
                  <h3 className="text-sm font-semibold">Create New Party / Account</h3>
                  <p className="text-[11px] text-slate-300 truncate max-w-[280px]">
                    Saves rule to jainam_bank_rules automatically
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatePartyTx(null)}
                className="p-1 text-slate-300 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                <span className="font-semibold text-slate-800 block mb-0.5">Bank Narration:</span>
                <span className="font-mono break-all">{createPartyTx.description}</span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Account Type</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'manufacturer', label: 'Vendor' },
                      { id: 'customer', label: 'Customer' },
                      { id: 'expense', label: 'Expense' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewPartyType(opt.id)}
                      className={`py-2 rounded-lg font-semibold border cursor-pointer transition-colors ${
                        newPartyType === opt.id
                          ? 'bg-[#243333] text-white border-[#243333]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {newPartyType === 'expense' ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Expense Category</label>
                  <select
                    value={newPartyExpenseCat}
                    onChange={(e) => setNewPartyExpenseCat(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#243333]"
                  >
                    {STANDARD_EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Party Name *</label>
                    <input
                      type="text"
                      required
                      value={newPartyName}
                      onChange={(e) => setNewPartyName(e.target.value)}
                      placeholder="e.g. Rajendra Industries"
                      autoFocus
                      className="w-full px-3 py-2 bg-slate-50 focus:bg-white border border-slate-300 rounded-lg outline-none focus:border-[#243333]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Bank Account #</label>
                      <input
                        type="text"
                        value={newPartyBankAcct}
                        onChange={(e) => setNewPartyBankAcct(e.target.value)}
                        placeholder="Auto-detected if present"
                        className="w-full px-3 py-2 font-mono bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">IFSC Code</label>
                      <input
                        type="text"
                        value={newPartyIfsc}
                        onChange={(e) => setNewPartyIfsc(e.target.value.toUpperCase())}
                        placeholder="e.g. HDFC0001234"
                        className="w-full px-3 py-2 font-mono uppercase bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                      <input
                        type="text"
                        value={newPartyPhone}
                        onChange={(e) => setNewPartyPhone(e.target.value)}
                        placeholder="Optional"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">GSTIN</label>
                      <input
                        type="text"
                        value={newPartyGstin}
                        onChange={(e) => setNewPartyGstin(e.target.value.toUpperCase())}
                        placeholder="Optional"
                        className="w-full px-3 py-2 font-mono uppercase bg-slate-50 border border-slate-300 rounded-lg outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>
                </>
              )}

              {isNonGstUnlocked && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Ledger Series</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setNewPartySeries('gst')}
                      className={`py-1.5 rounded-lg font-medium border cursor-pointer ${
                        newPartySeries === 'gst'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      Series 1 · GST
                    </button>
                    <button
                      type="button"
                      onClick={() => setNewPartySeries('non_gst')}
                      className={`py-1.5 rounded-lg font-medium border cursor-pointer ${
                        newPartySeries === 'non_gst'
                          ? 'bg-[#243333] text-white border-[#243333]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      Series 2 · Vault
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreatePartyTx(null)}
                  className="px-3.5 py-2 text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#243333] hover:bg-[#1A2626] text-white rounded-lg font-semibold cursor-pointer"
                >
                  Create &amp; Map Row
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
