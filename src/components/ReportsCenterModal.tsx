import React, { useState, useMemo } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Bill, Party, CreditDebitNote, Expense } from '../types';
import { formatCurrency, formatDate, getDaysOverdue } from '../utils/formatters';
import { BANK_HISTORY_STORAGE_KEY } from './BankStatementImporter';
import { notifyChangesSaved } from './ChangesSavedToast';
import {
  X,
  FileDown,
  FileSpreadsheet,
  Calendar,
  FileText,
  Lock,
  ShieldCheck,
} from 'lucide-react';

export type ReportTypeId =
  | 'sales_register'
  | 'purchase_register'
  | 'party_statement'
  | 'dual_costing_profit'
  | 'credit_debit_notes'
  | 'aging_report'
  | 'bank_cash_reconciliation'
  | 'ca_gst_export';

export type DatePreset = 'today' | 'this_month' | 'last_month' | 'current_fy' | 'custom';
export type ReportSeriesFilter = 'gst' | 'non_gst' | 'master';

export interface ReportsCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  parties: Party[];
  creditDebitNotes: CreditDebitNote[];
  expenses: Expense[];
  isNonGstUnlocked: boolean;
  defaultSeries?: ReportSeriesFilter;
}

const REPORT_OPTIONS: Array<{ id: ReportTypeId; label: string; subtitle: string }> = [
  {
    id: 'sales_register',
    label: '1. Sales Register (GST / Vault / Master)',
    subtitle: 'Customer invoices, taxable subtotal, GST tax split, and payment status',
  },
  {
    id: 'purchase_register',
    label: '2. Purchase Register (GST / Vault / Master)',
    subtitle: 'Factory & supplier purchase bills, input GST, and manufacturer payables',
  },
  {
    id: 'party_statement',
    label: '3. Party-Wise Statement of Account (Customer & Manufacturer)',
    subtitle: 'Chronological ledger of invoices, receipts/payments, and running balance',
  },
  {
    id: 'dual_costing_profit',
    label: '4. Order-Wise Dual-Costing & Net Profit Report',
    subtitle: 'Sale realization vs. factory purchase cost + stereo/dye charges & margin %',
  },
  {
    id: 'credit_debit_notes',
    label: '5. Credit & Debit Note Register',
    subtitle: 'Rate differences, sales returns, gauge variations, and GST adjustments',
  },
  {
    id: 'aging_report',
    label: '6. Outstanding Receivables & Payables Aging (0–30, 31–60, 61–90, 90+)',
    subtitle: 'Overdue aging buckets across open customer receivables and supplier payables',
  },
  {
    id: 'bank_cash_reconciliation',
    label: '7. Bank & Cash Reconciliation Summary',
    subtitle: 'Payment mode breakdown (Bank, UPI/QR, Cash, Cheque) and statement sync summary',
  },
  {
    id: 'ca_gst_export',
    label: '8. CA Monthly GST Export Pack (Series 1 GST Only)',
    subtitle: 'Strict Series 1 GST-only B2B/B2C taxable value, CGST/SGST/IGST & ITC summary',
  },
];

function computeDateRange(preset: DatePreset): { start: string; end: string } {
  const now = new Date();
  const toIso = (d: Date) => d.toISOString().split('T')[0];

  if (preset === 'today') {
    const today = toIso(now);
    return { start: today, end: today };
  }
  if (preset === 'this_month') {
    return {
      start: toIso(new Date(now.getFullYear(), now.getMonth(), 1)),
      end: toIso(now),
    };
  }
  if (preset === 'last_month') {
    const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const last = new Date(now.getFullYear(), now.getMonth(), 0);
    return { start: toIso(first), end: toIso(last) };
  }
  // Indian Financial Year (Apr 1 – Mar 31)
  const fyStartYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  return {
    start: `${fyStartYear}-04-01`,
    end: `${fyStartYear + 1}-03-31`,
  };
}

function isVaultBill(b: Bill): boolean {
  return Boolean(b.isNonGstVault || b.customerTaxType === 'non_gst' || b.manufacturerTaxType === 'non_gst');
}

export const ReportsCenterModal: React.FC<ReportsCenterModalProps> = ({
  isOpen,
  onClose,
  bills,
  parties,
  creditDebitNotes,
  expenses,
  isNonGstUnlocked,
  defaultSeries = 'gst',
}) => {
  const [reportType, setReportType] = useState<ReportTypeId>('sales_register');
  const [datePreset, setDatePreset] = useState<DatePreset>('current_fy');
  const initialRange = useMemo(() => computeDateRange('current_fy'), []);
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [seriesFilter, setSeriesFilter] = useState<ReportSeriesFilter>(
    isNonGstUnlocked ? defaultSeries : 'gst'
  );
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [includeHistorical, setIncludeHistorical] = useState<boolean>(false);

  const effectiveSeries: ReportSeriesFilter =
    reportType === 'ca_gst_export' || !isNonGstUnlocked ? 'gst' : seriesFilter;

  const handlePresetClick = (preset: DatePreset) => {
    setDatePreset(preset);
    if (preset !== 'custom') {
      const range = computeDateRange(preset);
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  // Filter bills by date range + ledger series (excluding historical backfill unless toggled)
  const scopedBills = useMemo(() => {
    const allowHist = includeHistorical && reportType !== 'ca_gst_export';
    return bills.filter((b) => {
      if (!allowHist && b.isHistorical) return false;
      const d = (b.date || '').slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;

      const vault = isVaultBill(b);
      if (effectiveSeries === 'gst') return !vault;
      if (effectiveSeries === 'non_gst') return vault;
      return true;
    });
  }, [bills, startDate, endDate, effectiveSeries, includeHistorical, reportType]);

  const isNoteVault = (n: CreditDebitNote): boolean => {
    if (n.isNonGstVault) return true;
    const linked = bills.find(
      (b) =>
        (n.originalBillId && b.id === n.originalBillId) ||
        (n.originalBillNumber && b.billNumber.toLowerCase() === n.originalBillNumber.toLowerCase())
    );
    if (linked) return isVaultBill(linked);
    return (n.gstRate || 0) === 0 && (n.gstAmount || 0) === 0 && !n.partyGstin;
  };

  const scopedNotes = useMemo(() => {
    return creditDebitNotes.filter((n) => {
      if (n.status === 'cancelled') return false;
      const d = (n.date || '').slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;

      const vault = isNoteVault(n);
      if (effectiveSeries === 'gst') return !vault;
      if (effectiveSeries === 'non_gst') return vault;
      return true;
    });
  }, [creditDebitNotes, bills, startDate, endDate, effectiveSeries]);

  const scopedExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const d = (e.date || '').slice(0, 10);
      if (startDate && d < startDate) return false;
      if (endDate && d > endDate) return false;
      return true;
    });
  }, [expenses, startDate, endDate]);

  // Build unified tabular report payload (headers, rows, summary metrics)
  const reportData = useMemo((): {
    title: string;
    headers: string[];
    rows: (string | number)[][];
    numericCols: number[];
    metrics: Array<{ label: string; value: string }>;
  } => {
    switch (reportType) {
      case 'sales_register': {
        const salesBills = scopedBills.filter((b) => (b.totalSaleAmount || 0) > 0);
        const totalSub = salesBills.reduce((s, b) => s + (b.subtotalSale || 0), 0);
        const totalGst = salesBills.reduce((s, b) => s + (b.gstAmountSale || 0), 0);
        const totalAmt = salesBills.reduce((s, b) => s + (b.totalSaleAmount || 0), 0);
        const totalDue = salesBills.reduce((s, b) => s + (b.customerBalanceDue || 0), 0);

        return {
          title: `Sales Register (${effectiveSeries.toUpperCase()})`,
          headers: ['Date', 'Master Ref', 'Invoice No', 'Customer', 'GSTIN', 'Taxable', 'GST', 'Total', 'Balance Due'],
          numericCols: [5, 6, 7, 8],
          rows: salesBills.map((b) => [
            formatDate(b.date),
            b.masterRefNo || '—',
            b.billNumber,
            b.customerName,
            b.customerGstin || (isVaultBill(b) ? 'Vault' : 'Unregistered'),
            b.subtotalSale || 0,
            b.gstAmountSale || 0,
            b.totalSaleAmount || 0,
            b.customerBalanceDue || 0,
          ]),
          metrics: [
            { label: 'Invoices', value: String(salesBills.length) },
            { label: 'Taxable Sales', value: formatCurrency(totalSub) },
            { label: 'Output GST', value: formatCurrency(totalGst) },
            { label: 'Total Billed / Due', value: `${formatCurrency(totalAmt)} (${formatCurrency(totalDue)} due)` },
          ],
        };
      }

      case 'purchase_register': {
        const purchaseBills = scopedBills.filter((b) => (b.totalCostAmount || 0) > 0);
        const totalSub = purchaseBills.reduce((s, b) => s + (b.subtotalCost || 0), 0);
        const totalGst = purchaseBills.reduce((s, b) => s + (b.gstAmountCost || 0), 0);
        const totalCost = purchaseBills.reduce((s, b) => s + (b.totalCostAmount || 0), 0);
        const totalPayable = purchaseBills.reduce((s, b) => s + (b.manufacturerBalanceDue || 0), 0);

        return {
          title: `Purchase Register (${effectiveSeries.toUpperCase()})`,
          headers: ['Date', 'Master Ref', 'Bill No', 'Supplier / Mill', 'GSTIN', 'Taxable Cost', 'Input GST', 'Total Purchase', 'Payable Due'],
          numericCols: [5, 6, 7, 8],
          rows: purchaseBills.map((b) => [
            formatDate(b.date),
            b.masterRefNo || '—',
            b.billNumber,
            b.manufacturerName,
            b.manufacturerGstin || (isVaultBill(b) ? 'Vault' : '—'),
            b.subtotalCost || 0,
            b.gstAmountCost || 0,
            b.totalCostAmount || 0,
            b.manufacturerBalanceDue || 0,
          ]),
          metrics: [
            { label: 'Purchase Bills', value: String(purchaseBills.length) },
            { label: 'Taxable Purchase', value: formatCurrency(totalSub) },
            { label: 'Input GST (ITC)', value: formatCurrency(totalGst) },
            { label: 'Total Cost / Payable', value: `${formatCurrency(totalCost)} (${formatCurrency(totalPayable)} due)` },
          ],
        };
      }

      case 'party_statement': {
        const chosenParty = parties.find((p) => p.id === selectedPartyId) || parties[0];
        if (!chosenParty) {
          return {
            title: 'Party-Wise Statement of Account',
            headers: ['Date', 'Ref / Invoice', 'Particulars', 'Debit (₹)', 'Credit (₹)', 'Running Balance'],
            numericCols: [3, 4, 5],
            rows: [],
            metrics: [
              { label: 'Party', value: 'None selected' },
              { label: 'Total Debit', value: formatCurrency(0) },
              { label: 'Total Credit', value: formatCurrency(0) },
              { label: 'Closing Balance', value: formatCurrency(0) },
            ],
          };
        }

        const isCustOnly = chosenParty.type === 'customer';
        const isMfgOnly = chosenParty.type === 'manufacturer';
        const includeCustomerRole = chosenParty.type === 'customer' || chosenParty.type === 'both';
        const includeManufacturerRole = chosenParty.type === 'manufacturer' || chosenParty.type === 'both';
        const entries: Array<{ date: string; ref: string; particulars: string; debit: number; credit: number }> = [];

        if ((chosenParty.openingBalance || 0) > 0) {
          entries.push({
            date: startDate || '2026-04-01',
            ref: 'OPENING',
            particulars: 'Opening Balance Brought Forward',
            debit: chosenParty.openingBalanceType === 'credit' ? 0 : chosenParty.openingBalance || 0,
            credit: chosenParty.openingBalanceType === 'credit' ? chosenParty.openingBalance || 0 : 0,
          });
        }

        const inDateRange = (d?: string) => {
          if (!d) return false;
          if (startDate && d < startDate) return false;
          if (endDate && d > endDate) return false;
          return true;
        };

        // Check all series-eligible bills so payments received in-range for prior-period invoices are captured
        bills.forEach((b) => {
          if (!includeHistorical && b.isHistorical) return;
          const isVault = isVaultBill(b);
          if (effectiveSeries === 'gst' && isVault) return;
          if (effectiveSeries === 'non_gst' && !isVault) return;

          if (includeCustomerRole && b.customerId === chosenParty.id) {
            if (b.totalSaleAmount > 0 && inDateRange(b.date)) {
              entries.push({
                date: b.date,
                ref: b.billNumber,
                particulars: `Sales Invoice (${b.items?.[0]?.description || 'Goods'})`,
                debit: b.totalSaleAmount,
                credit: 0,
              });
            }
            (b.customerPayments || []).forEach((p) => {
              if (inDateRange(p.date)) {
                entries.push({
                  date: p.date,
                  ref: p.referenceNo || p.mode.toUpperCase(),
                  particulars: `Receipt via ${p.mode.replace('_', ' ')} (Bill #${b.billNumber})`,
                  debit: 0,
                  credit: p.amount,
                });
              }
            });
          }

          if (includeManufacturerRole && b.manufacturerId === chosenParty.id) {
            if (b.totalCostAmount > 0 && inDateRange(b.date)) {
              entries.push({
                date: b.date,
                ref: b.billNumber,
                particulars: `Factory Purchase (${b.items?.[0]?.description || 'Goods'})`,
                debit: 0,
                credit: b.totalCostAmount,
              });
            }
            (b.manufacturerPayments || []).forEach((p) => {
              if (inDateRange(p.date)) {
                entries.push({
                  date: p.date,
                  ref: p.referenceNo || p.mode.toUpperCase(),
                  particulars: `Payment via ${p.mode.replace('_', ' ')} (Bill #${b.billNumber})`,
                  debit: p.amount,
                  credit: 0,
                });
              }
            });
          }
        });

        // Include linked Credit Notes & Debit Notes in Party Statement chronologically
        scopedNotes.forEach((n) => {
          const matchesParty =
            n.partyId === chosenParty.id ||
            n.partyName.trim().toLowerCase() === chosenParty.name.trim().toLowerCase();
          if (!matchesParty) return;

          const billRef = n.originalBillNumber ? ` (Ref #${n.originalBillNumber})` : '';
          if (n.partyType === 'customer' && includeCustomerRole) {
            entries.push({
              date: n.date,
              ref: n.noteNumber,
              particulars: `${n.type === 'credit_note' ? 'Credit Note' : 'Debit Note'}${billRef} · ${n.reason.replace('_', ' ')}`,
              debit: n.type === 'debit_note' ? n.totalAmount || 0 : 0,
              credit: n.type === 'credit_note' ? n.totalAmount || 0 : 0,
            });
          } else if (n.partyType === 'manufacturer' && includeManufacturerRole) {
            entries.push({
              date: n.date,
              ref: n.noteNumber,
              particulars: `${n.type === 'debit_note' ? 'Debit Note' : 'Credit Note'}${billRef} · ${n.reason.replace('_', ' ')}`,
              debit: n.type === 'debit_note' ? n.totalAmount || 0 : 0,
              credit: n.type === 'credit_note' ? n.totalAmount || 0 : 0,
            });
          }
        });

        entries.sort((a, b) => a.date.localeCompare(b.date));
        let running = 0;
        let totalDr = 0;
        let totalCr = 0;
        const rows = entries.map((e) => {
          totalDr += e.debit;
          totalCr += e.credit;
          running += isMfgOnly ? e.credit - e.debit : e.debit - e.credit;
          return [formatDate(e.date), e.ref, e.particulars, e.debit, e.credit, running];
        });
        void isCustOnly;

        return {
          title: `Statement of Account — ${chosenParty.name}`,
          headers: ['Date', 'Ref / Invoice', 'Particulars', 'Debit (₹)', 'Credit (₹)', 'Running Balance'],
          numericCols: [3, 4, 5],
          rows,
          metrics: [
            { label: 'Party Ledger', value: `${chosenParty.name} (${chosenParty.type})` },
            { label: 'Total Debit', value: formatCurrency(totalDr) },
            { label: 'Total Credit', value: formatCurrency(totalCr) },
            { label: 'Closing Balance', value: formatCurrency(running) },
          ],
        };
      }

      case 'dual_costing_profit': {
        const orderBills = scopedBills.filter((b) => (b.totalSaleAmount || 0) > 0);
        // Compute Credit/Debit Note adjustment per linked bill
        const getNoteAdjustmentForBill = (b: Bill): number => {
          return scopedNotes.reduce((adj, n) => {
            const linked =
              (n.originalBillId && n.originalBillId === b.id) ||
              (n.originalBillNumber &&
                n.originalBillNumber.trim().toLowerCase() === b.billNumber.trim().toLowerCase());
            if (!linked) return adj;
            if (n.partyType === 'customer') {
              return adj + (n.type === 'credit_note' ? -(n.totalAmount || 0) : n.totalAmount || 0);
            }
            // Manufacturer debit note reduces factory cost (increases profit); credit note increases cost
            return adj + (n.type === 'debit_note' ? n.totalAmount || 0 : -(n.totalAmount || 0));
          }, 0);
        };

        const totSale = orderBills.reduce((s, b) => s + (b.totalSaleAmount || 0), 0);
        const totCost = orderBills.reduce((s, b) => s + (b.totalCostAmount || 0), 0);
        const totDye = orderBills.reduce((s, b) => s + (b.stereoDyeCost || 0), 0);
        const totNoteAdj = orderBills.reduce((s, b) => s + getNoteAdjustmentForBill(b), 0);
        const totProfit = orderBills.reduce(
          (s, b) =>
            s +
            ((b.totalSaleAmount || 0) -
              (b.totalCostAmount || 0) -
              (b.stereoDyeCost || 0) +
              getNoteAdjustmentForBill(b)),
          0
        );
        const avgMargin = totSale > 0 ? ((totProfit / totSale) * 100).toFixed(1) : '0.0';

        return {
          title: 'Order-Wise Dual-Costing & Net Profit Report',
          headers: ['Date', 'Bill No', 'Customer', 'Manufacturer', 'Sale Value', 'Factory Cost', 'Dye Cost', 'CN/DN Adj', 'Net Profit', 'Margin %'],
          numericCols: [4, 5, 6, 7, 8],
          rows: orderBills.map((b) => {
            const dye = b.stereoDyeCost || 0;
            const noteAdj = getNoteAdjustmentForBill(b);
            const profit = (b.totalSaleAmount || 0) - (b.totalCostAmount || 0) - dye + noteAdj;
            const pct = b.totalSaleAmount > 0 ? `${((profit / b.totalSaleAmount) * 100).toFixed(1)}%` : '0.0%';
            return [
              formatDate(b.date),
              b.billNumber,
              b.customerName,
              b.manufacturerName,
              b.totalSaleAmount || 0,
              b.totalCostAmount || 0,
              dye,
              noteAdj,
              profit,
              pct,
            ];
          }),
          metrics: [
            { label: 'Gross Sale Value', value: formatCurrency(totSale) },
            { label: 'Factory + Dye Cost', value: formatCurrency(totCost + totDye) },
            { label: 'CN/DN Adjustments', value: formatCurrency(totNoteAdj) },
            { label: 'Net Realized Profit', value: `${formatCurrency(totProfit)} (${avgMargin}%)` },
          ],
        };
      }

      case 'credit_debit_notes': {
        const creditTotal = scopedNotes.filter((n) => n.type === 'credit_note').reduce((s, n) => s + (n.totalAmount || 0), 0);
        const debitTotal = scopedNotes.filter((n) => n.type === 'debit_note').reduce((s, n) => s + (n.totalAmount || 0), 0);

        return {
          title: 'Credit & Debit Note Register',
          headers: ['Date', 'Note No', 'Type', 'Party', 'Original Bill', 'Reason', 'Subtotal', 'GST', 'Total Amount'],
          numericCols: [6, 7, 8],
          rows: scopedNotes.map((n) => [
            formatDate(n.date),
            n.noteNumber,
            n.type === 'credit_note' ? 'Credit Note' : 'Debit Note',
            n.partyName,
            n.originalBillNumber || '—',
            n.reason,
            n.subtotal || 0,
            n.gstAmount || 0,
            n.totalAmount || 0,
          ]),
          metrics: [
            { label: 'Total Notes', value: String(scopedNotes.length) },
            { label: 'Credit Notes', value: formatCurrency(creditTotal) },
            { label: 'Debit Notes', value: formatCurrency(debitTotal) },
            { label: 'Net Adjustment', value: formatCurrency(debitTotal - creditTotal) },
          ],
        };
      }

      case 'aging_report': {
        const buckets = new Map<
          string,
          { party: string; side: string; b0: number; b31: number; b61: number; b90: number; total: number }
        >();

        const addAmount = (key: string, party: string, side: string, dueDate: string, amt: number) => {
          if (amt <= 0) return;
          const days = getDaysOverdue(dueDate);
          const cur = buckets.get(key) || { party, side, b0: 0, b31: 0, b61: 0, b90: 0, total: 0 };
          if (days <= 30) cur.b0 += amt;
          else if (days <= 60) cur.b31 += amt;
          else if (days <= 90) cur.b61 += amt;
          else cur.b90 += amt;
          cur.total += amt;
          buckets.set(key, cur);
        };

        scopedBills.forEach((b) => {
          if ((b.customerBalanceDue || 0) > 0) {
            addAmount(`c_${b.customerId}`, b.customerName, 'Receivable', b.dueDate || b.date, b.customerBalanceDue);
          }
          if ((b.manufacturerBalanceDue || 0) > 0) {
            addAmount(`m_${b.manufacturerId}`, b.manufacturerName, 'Payable', b.dueDate || b.date, b.manufacturerBalanceDue);
          }
        });

        const list = Array.from(buckets.values()).sort((a, b) => b.total - a.total);
        const totRec = list.filter((x) => x.side === 'Receivable').reduce((s, x) => s + x.total, 0);
        const totPay = list.filter((x) => x.side === 'Payable').reduce((s, x) => s + x.total, 0);
        const tot90 = list.reduce((s, x) => s + x.b90, 0);

        return {
          title: 'Outstanding Receivables & Payables Aging',
          headers: ['Party', 'Ledger Side', '0–30 Days', '31–60 Days', '61–90 Days', '90+ Days', 'Total Outstanding'],
          numericCols: [2, 3, 4, 5, 6],
          rows: list.map((x) => [x.party, x.side, x.b0, x.b31, x.b61, x.b90, x.total]),
          metrics: [
            { label: 'Total Receivables', value: formatCurrency(totRec) },
            { label: 'Total Payables', value: formatCurrency(totPay) },
            { label: 'Critical 90+ Days', value: formatCurrency(tot90) },
            { label: 'Active Parties', value: String(list.length) },
          ],
        };
      }

      case 'bank_cash_reconciliation': {
        const modeMap: Record<string, { receipts: number; payouts: number; count: number }> = {
          bank_transfer: { receipts: 0, payouts: 0, count: 0 },
          qr_code: { receipts: 0, payouts: 0, count: 0 },
          cash: { receipts: 0, payouts: 0, count: 0 },
          cheque: { receipts: 0, payouts: 0, count: 0 },
        };

        scopedBills.forEach((b) => {
          (b.customerPayments || []).forEach((p) => {
            const m = modeMap[p.mode] || modeMap.bank_transfer;
            m.receipts += p.amount || 0;
            m.count++;
          });
          (b.manufacturerPayments || []).forEach((p) => {
            const m = modeMap[p.mode] || modeMap.bank_transfer;
            m.payouts += p.amount || 0;
            m.count++;
          });
        });

        scopedExpenses.forEach((e) => {
          const m = modeMap[e.paymentMode] || modeMap.cash;
          m.payouts += e.amount || 0;
          m.count++;
        });

        let statementMatched = 0;
        let statementTotal = 0;
        try {
          const saved = JSON.parse(localStorage.getItem(BANK_HISTORY_STORAGE_KEY) || '{}');
          if (Array.isArray(saved.transactions)) {
            statementTotal = saved.transactions.length;
            statementMatched = saved.transactions.filter((t: any) => t.status === 'posted').length;
          }
        } catch {
          // ignore
        }

        const totalIn = Object.values(modeMap).reduce((s, m) => s + m.receipts, 0);
        const totalOut = Object.values(modeMap).reduce((s, m) => s + m.payouts, 0);

        return {
          title: 'Bank & Cash Reconciliation Summary',
          headers: ['Payment Channel', 'Transactions', 'Total Receipts (In)', 'Total Payouts (Out)', 'Net Flow'],
          numericCols: [1, 2, 3, 4],
          rows: [
            ['Bank Transfer (NEFT / RTGS / IMPS)', modeMap.bank_transfer.count, modeMap.bank_transfer.receipts, modeMap.bank_transfer.payouts, modeMap.bank_transfer.receipts - modeMap.bank_transfer.payouts],
            ['UPI / QR Direct', modeMap.qr_code.count, modeMap.qr_code.receipts, modeMap.qr_code.payouts, modeMap.qr_code.receipts - modeMap.qr_code.payouts],
            ['Cash Account', modeMap.cash.count, modeMap.cash.receipts, modeMap.cash.payouts, modeMap.cash.receipts - modeMap.cash.payouts],
            ['Cheque / PDC', modeMap.cheque.count, modeMap.cheque.receipts, modeMap.cheque.payouts, modeMap.cheque.receipts - modeMap.cheque.payouts],
          ],
          metrics: [
            { label: 'Total Receipts', value: formatCurrency(totalIn) },
            { label: 'Total Payouts & Expenses', value: formatCurrency(totalOut) },
            { label: 'Net Cash Position', value: formatCurrency(totalIn - totalOut) },
            { label: 'Bank Statement Reconciled', value: `${statementMatched} / ${statementTotal} rows` },
          ],
        };
      }

      case 'ca_gst_export': {
        // Strictly Series 1 GST Only (Zero Non-GST Vault Data)
        const gstBills = scopedBills.filter((b) => !isVaultBill(b));
        const gstNotes = scopedNotes.filter((n) => !isNoteVault(n));
        const cnOutputGstAdj = gstNotes
          .filter((n) => n.partyType === 'customer')
          .reduce((s, n) => s + (n.type === 'credit_note' ? -(n.gstAmount || 0) : n.gstAmount || 0), 0);
        const dnInputGstAdj = gstNotes
          .filter((n) => n.partyType === 'manufacturer')
          .reduce((s, n) => s + (n.type === 'debit_note' ? -(n.gstAmount || 0) : n.gstAmount || 0), 0);

        const outputGst = gstBills.reduce((s, b) => s + (b.gstAmountSale || 0), 0) + cnOutputGstAdj;
        const inputGst =
          gstBills.reduce((s, b) => s + (b.gstAmountCost || 0), 0) +
          scopedExpenses.filter((e) => e.isGstDeductible).reduce((s, e) => s + (e.gstAmount || 0), 0) +
          dnInputGstAdj;
        const taxableOut = gstBills.reduce((s, b) => s + (b.subtotalSale || 0), 0);

        return {
          title: 'CA Monthly GST Export Pack (Series 1 GST Only)',
          headers: ['Date', 'Invoice No', 'Party Name', 'GSTIN', 'Taxable Value', 'CGST (9%)', 'SGST (9%)', 'Total GST', 'Invoice Total'],
          numericCols: [4, 5, 6, 7, 8],
          rows: gstBills.map((b) => {
            const gst = b.gstAmountSale || 0;
            const half = Math.round(gst / 2);
            return [
              formatDate(b.date),
              b.billNumber,
              b.customerName,
              b.customerGstin || 'B2C / Unregistered',
              b.subtotalSale || 0,
              half,
              gst - half,
              gst,
              b.totalSaleAmount || 0,
            ];
          }),
          metrics: [
            { label: 'GST Invoices / Notes (S1)', value: `${gstBills.length} / ${gstNotes.length}` },
            { label: 'Taxable Turnover', value: formatCurrency(taxableOut) },
            { label: 'Net Output GST / Input ITC', value: `${formatCurrency(outputGst)} / ${formatCurrency(inputGst)}` },
            { label: 'Net GST Payable', value: formatCurrency(Math.max(0, outputGst - inputGst)) },
          ],
        };
      }
    }
  }, [reportType, scopedBills, scopedNotes, scopedExpenses, parties, selectedPartyId, effectiveSeries, startDate, endDate, bills]);

  // 1-Click Export PDF (jsPDF + autoTable)
  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';

    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text(`${companyName} — ${reportData.title}`, 40, 42);

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Period: ${formatDate(startDate)} to ${formatDate(endDate)}   |   Generated: ${new Date().toLocaleString('en-IN')}`,
      40,
      58
    );

    const formattedBody = reportData.rows.map((row) =>
      row.map((cell, idx) =>
        reportData.numericCols.includes(idx) && typeof cell === 'number'
          ? formatCurrency(cell, { symbol: 'Rs. ' })
          : String(cell)
      )
    );

    autoTable(doc, {
      startY: 74,
      head: [reportData.headers],
      body: formattedBody,
      styles: { fontSize: 8, cellPadding: 5 },
      headStyles: { fillColor: [36, 51, 51], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    const safeFile = reportData.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
    doc.save(`Jainam_ERP_${safeFile}_${startDate}_to_${endDate}.pdf`);
    notifyChangesSaved(`Exported PDF: ${reportData.title}`);
  };

  // 1-Click Export Excel (.xlsx)
  const handleExportExcel = () => {
    const sheetRows = reportData.rows.map((row) => {
      const obj: Record<string, any> = {};
      reportData.headers.forEach((h, idx) => {
        obj[h] = row[idx];
      });
      return obj;
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(
      sheetRows.length > 0 ? sheetRows : [Object.fromEntries(reportData.headers.map((h) => [h, '']))]
    );
    XLSX.utils.book_append_sheet(wb, ws, reportData.title.slice(0, 30));

    const safeFile = reportData.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
    XLSX.writeFile(wb, `Jainam_ERP_${safeFile}_${startDate}_to_${endDate}.xlsx`);
    notifyChangesSaved(`Exported Excel: ${reportData.title}`);
  };

  // Dedicated 1-Click CA GST Export Pack (Strictly Series 1 Regular GST Only — Zero Non-GST Vault Data)
  const handleDownloadCaGstPack = () => {
    const inRange = (d?: string) => {
      const iso = (d || '').slice(0, 10);
      if (!iso) return false;
      if (startDate && iso < startDate) return false;
      if (endDate && iso > endDate) return false;
      return true;
    };

    const gstBills = bills.filter((b) => !b.isHistorical && !isVaultBill(b) && inRange(b.date));
    const gstSales = gstBills.filter((b) => (b.totalSaleAmount || 0) > 0);
    const gstPurchases = gstBills.filter((b) => (b.totalCostAmount || 0) > 0);
    const gstNotes = creditDebitNotes.filter((n) => n.status !== 'cancelled' && !isNoteVault(n) && inRange(n.date));
    const gstExpenses = expenses.filter((e) => e.isGstDeductible && inRange(e.date));

    const salesSheetRows = gstSales.map((b) => {
      const gst = b.gstAmountSale || 0;
      const half = Math.round(gst / 2);
      return {
        Date: formatDate(b.date),
        'Invoice No': b.billNumber,
        'Master Ref': b.masterRefNo || '',
        'Customer Name': b.customerName,
        GSTIN: b.customerGstin || 'B2C / Unregistered',
        'Taxable Value (₹)': b.subtotalSale || 0,
        'CGST (₹)': half,
        'SGST (₹)': gst - half,
        'Total GST (₹)': gst,
        'Invoice Total (₹)': b.totalSaleAmount || 0,
      };
    });

    const purchaseSheetRows = [
      ...gstPurchases.map((b) => {
        const gst = b.gstAmountCost || 0;
        const half = Math.round(gst / 2);
        return {
          Date: formatDate(b.date),
          'Bill / Voucher No': b.billNumber,
          'Supplier / Mill': b.manufacturerName,
          GSTIN: b.manufacturerGstin || '',
          Category: 'Factory Purchase',
          'Taxable Cost (₹)': b.subtotalCost || 0,
          'CGST ITC (₹)': half,
          'SGST ITC (₹)': gst - half,
          'Total Input GST (₹)': gst,
          'Total Bill (₹)': b.totalCostAmount || 0,
        };
      }),
      ...gstExpenses.map((e) => {
        const gst = e.gstAmount || 0;
        const half = Math.round(gst / 2);
        return {
          Date: formatDate(e.date),
          'Bill / Voucher No': e.id,
          'Supplier / Mill': e.title,
          GSTIN: '',
          Category: e.category || 'GST Expense',
          'Taxable Cost (₹)': Math.max(0, (e.amount || 0) - gst),
          'CGST ITC (₹)': half,
          'SGST ITC (₹)': gst - half,
          'Total Input GST (₹)': gst,
          'Total Bill (₹)': e.amount || 0,
        };
      }),
    ];

    const notesSheetRows = gstNotes.map((n) => ({
      Date: formatDate(n.date),
      'Note No': n.noteNumber,
      Type: n.type === 'credit_note' ? 'Credit Note' : 'Debit Note',
      'Party Side': n.partyType === 'customer' ? 'Customer' : 'Supplier',
      'Party Name': n.partyName,
      GSTIN: n.partyGstin || '',
      'Original Bill No': n.originalBillNumber || '',
      Reason: n.reason,
      'Taxable (₹)': n.taxableAmount || 0,
      'GST Rate (%)': n.gstRate || 0,
      'GST Amount (₹)': n.gstAmount || 0,
      'Total Amount (₹)': n.totalAmount || 0,
    }));

    const bankEntryRows: Array<Record<string, any>> = [];
    // Include strictly Series 1 GST Bill Bank Receipts & Payouts
    bills
      .filter((b) => !isVaultBill(b))
      .forEach((b) => {
        (b.customerPayments || []).forEach((p) => {
          if (inRange(p.date) && p.mode !== 'cash') {
            bankEntryRows.push({
              Date: formatDate(p.date),
              Direction: 'Receipt (In)',
              Party: b.customerName,
              'Linked Bill': b.billNumber,
              Mode: p.mode.toUpperCase(),
              'UTR / Reference': p.referenceNo || '',
              'Amount (₹)': p.amount || 0,
              Series: 'Series 1 GST',
            });
          }
        });
        (b.manufacturerPayments || []).forEach((p) => {
          if (inRange(p.date) && p.mode !== 'cash') {
            bankEntryRows.push({
              Date: formatDate(p.date),
              Direction: 'Payout (Out)',
              Party: b.manufacturerName,
              'Linked Bill': b.billNumber,
              Mode: p.mode.toUpperCase(),
              'UTR / Reference': p.referenceNo || '',
              'Amount (₹)': p.amount || 0,
              Series: 'Series 1 GST',
            });
          }
        });
      });

    // Include strictly Series 1 GST reconciled bank statement rows (zero Non-GST Vault rows)
    try {
      const savedBank = JSON.parse(localStorage.getItem(BANK_HISTORY_STORAGE_KEY) || '{}');
      if (Array.isArray(savedBank.transactions)) {
        savedBank.transactions.forEach((t: any) => {
          if (t.ledgerSeries === 'non_gst') return;
          if (!inRange(t.date)) return;
          bankEntryRows.push({
            Date: formatDate(t.date),
            Direction: t.type === 'credit' ? 'Bank Deposit' : 'Bank Withdrawal',
            Party: t.matchedPartyName || t.expenseCategory || t.description?.slice(0, 40) || 'Bank Entry',
            'Linked Bill': t.matchedBillId || '',
            Mode: 'BANK_STATEMENT',
            'UTR / Reference': t.referenceNo || '',
            'Amount (₹)': t.amount || 0,
            Series: 'Series 1 GST',
          });
        });
      }
    } catch {
      // ignore malformed cache
    }

    const totalOutputGst =
      gstSales.reduce((s, b) => s + (b.gstAmountSale || 0), 0) +
      gstNotes
        .filter((n) => n.partyType === 'customer')
        .reduce((s, n) => s + (n.type === 'credit_note' ? -(n.gstAmount || 0) : n.gstAmount || 0), 0);

    const totalInputGst =
      gstPurchases.reduce((s, b) => s + (b.gstAmountCost || 0), 0) +
      gstExpenses.reduce((s, e) => s + (e.gstAmount || 0), 0) +
      gstNotes
        .filter((n) => n.partyType === 'manufacturer')
        .reduce((s, n) => s + (n.type === 'debit_note' ? -(n.gstAmount || 0) : n.gstAmount || 0), 0);

    const summaryRows = [
      { Metric: 'Report Scope', Value: 'Series 1 Regular GST Only (Zero Non-GST Vault Records)' },
      { Metric: 'Period', Value: `${formatDate(startDate)} to ${formatDate(endDate)}` },
      { Metric: 'Total GST Sales Invoices', Value: gstSales.length },
      { Metric: 'Total Taxable Sales (₹)', Value: gstSales.reduce((s, b) => s + (b.subtotalSale || 0), 0) },
      { Metric: 'Net Output GST Liability (₹)', Value: totalOutputGst },
      { Metric: 'Total GST Purchases & Expenses', Value: purchaseSheetRows.length },
      { Metric: 'Net Input GST Credit / ITC (₹)', Value: totalInputGst },
      { Metric: 'GST Credit & Debit Notes Count', Value: gstNotes.length },
      { Metric: 'GST Bank Entries Count', Value: bankEntryRows.length },
      { Metric: 'Net GST Payable (₹)', Value: Math.max(0, totalOutputGst - totalInputGst) },
    ];

    const wb = XLSX.utils.book_new();
    const mkSheet = (rows: any[], emptyCols: string[]) =>
      XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [Object.fromEntries(emptyCols.map((c) => [c, '']))]);

    XLSX.utils.book_append_sheet(wb, mkSheet(summaryRows, ['Metric', 'Value']), 'GSTR_Summary');
    XLSX.utils.book_append_sheet(
      wb,
      mkSheet(salesSheetRows, ['Date', 'Invoice No', 'Customer Name', 'GSTIN', 'Taxable Value (₹)', 'Total GST (₹)', 'Invoice Total (₹)']),
      'GST_Sales_Register'
    );
    XLSX.utils.book_append_sheet(
      wb,
      mkSheet(purchaseSheetRows, ['Date', 'Bill / Voucher No', 'Supplier / Mill', 'GSTIN', 'Taxable Cost (₹)', 'Total Input GST (₹)', 'Total Bill (₹)']),
      'GST_Purchase_Register'
    );
    XLSX.utils.book_append_sheet(
      wb,
      mkSheet(notesSheetRows, ['Date', 'Note No', 'Type', 'Party Name', 'Original Bill No', 'Taxable (₹)', 'GST Amount (₹)', 'Total Amount (₹)']),
      'GST_Credit_Debit_Notes'
    );
    XLSX.utils.book_append_sheet(
      wb,
      mkSheet(bankEntryRows, ['Date', 'Direction', 'Party', 'Linked Bill', 'Mode', 'UTR / Reference', 'Amount (₹)', 'Series']),
      'GST_Bank_Entries'
    );

    XLSX.writeFile(wb, `Jainam_ERP_CA_GST_Pack_Series1_${startDate}_to_${endDate}.xlsx`);
    notifyChangesSaved('Downloaded CA GST Export Pack (Series 1 Only — Zero Vault Data)');
  };

  if (!isOpen) return null;

  const activeMeta = REPORT_OPTIONS.find((r) => r.id === reportType);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="relative w-full max-w-6xl h-[92vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Reports Center
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {activeMeta?.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            <button
              type="button"
              onClick={handleDownloadCaGstPack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Exports multi-sheet Excel pack with strictly Series 1 GST Sales, Purchases, Credit/Debit Notes, and GST Bank Entries"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Download CA GST Export Pack (Series 1 Only)</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5 text-rose-600" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Close Reports Center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Control Bar: Primary Report Dropdown + Date Presets + Series / Party */}
        <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200 space-y-3 shrink-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            {/* Primary Report Type Dropdown */}
            <div className="lg:col-span-6">
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Select Report Type
              </label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as ReportTypeId)}
                className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#243333]"
              >
                {REPORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Party Selector (for Party-Wise Statement) OR Series Selector */}
            {reportType === 'party_statement' ? (
              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Account Party
                </label>
                <select
                  value={selectedPartyId || parties[0]?.id || ''}
                  onChange={(e) => setSelectedPartyId(e.target.value)}
                  className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                >
                  {parties.length === 0 ? (
                    <option value="">No parties recorded yet</option>
                  ) : (
                    parties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.type})
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : (
              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Ledger Series Scope
                </label>
                {reportType === 'ca_gst_export' || !isNonGstUnlocked ? (
                  <div className="px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Series 1 · Regular GST Only</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg">
                    {(
                      [
                        { id: 'gst', label: 'GST' },
                        { id: 'non_gst', label: 'Vault' },
                        { id: 'master', label: 'Master' },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSeriesFilter(s.id)}
                        className={`py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          effectiveSeries === s.id
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Custom Date Inputs */}
            <div className="lg:col-span-3 grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">From</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setStartDate(e.target.value);
                  }}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">To</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setEndDate(e.target.value);
                  }}
                  className="w-full px-2 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                />
              </div>
            </div>
          </div>

          {/* Date Range Presets */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Calendar className="w-3.5 h-3.5 text-slate-400 mr-1" />
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_month', label: 'Last Month' },
                  { id: 'current_fy', label: 'Current FY' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePresetClick(p.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    datePreset === p.id
                      ? 'bg-[#243333] text-white'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {reportType !== 'ca_gst_export' && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeHistorical}
                    onChange={(e) => setIncludeHistorical(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-[#243333] focus:ring-[#243333] cursor-pointer"
                  />
                  <span>Include Historical Backfill</span>
                </label>
              )}
              {effectiveSeries === 'non_gst' && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <Lock className="w-3 h-3 text-[#C87D4B]" />
                  Viewing Series 2 Stealth Vault
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 border-b border-slate-200 bg-white shrink-0">
          {reportData.metrics.map((m) => (
            <div key={m.label} className="px-5 py-3">
              <p className="text-[11px] text-slate-500">{m.label}</p>
              <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-0.5 truncate">
                {m.value}
              </p>
            </div>
          ))}
        </div>

        {/* Live Report Table Preview */}
        <div className="flex-1 overflow-auto bg-white">
          {reportData.rows.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full p-10 text-center">
              <FileText className="w-8 h-8 text-slate-300 mb-3" />
              <p className="text-sm font-medium text-slate-700">
                No records found for this report and date range
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Adjust the date preset or upload invoices and bank statements to populate live report analytics.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                <tr>
                  {reportData.headers.map((header, idx) => (
                    <th
                      key={header}
                      className={`py-2.5 px-4 font-semibold text-slate-600 whitespace-nowrap ${
                        reportData.numericCols.includes(idx) ? 'text-right' : 'text-left'
                      }`}
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reportData.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => {
                      const isNum = reportData.numericCols.includes(cIdx);
                      return (
                        <td
                          key={cIdx}
                          className={`py-2.5 px-4 whitespace-nowrap ${
                            isNum
                              ? 'text-right font-mono tabular-nums text-slate-900'
                              : 'text-slate-700'
                          }`}
                        >
                          {isNum && typeof cell === 'number'
                            ? cIdx === 1 && reportType === 'bank_cash_reconciliation'
                              ? cell
                              : formatCurrency(cell)
                            : String(cell)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
