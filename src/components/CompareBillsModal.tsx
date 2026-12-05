import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Bill } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  X,
  ArrowLeftRight,
  SlidersHorizontal,
  Search,
  Copy,
  Check,
  Download,
  FileSpreadsheet,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  Sparkles,
  Layers,
  Scale,
  IndianRupee,
  Package,
  Building2,
  Calendar,
  Tag,
  ShieldAlert,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  initialBill1Id?: string;
  initialBill2Id?: string;
}

export const CompareBillsModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bills,
  initialBill1Id,
  initialBill2Id,
}) => {
  if (!isOpen) return null;

  // Selected Bill 1 and Bill 2 state
  const [bill1Id, setBill1Id] = useState<string>(() => {
    if (initialBill1Id && bills.some((b) => b.id === initialBill1Id)) return initialBill1Id;
    return bills[0]?.id || '';
  });

  const [bill2Id, setBill2Id] = useState<string>(() => {
    if (initialBill2Id && bills.some((b) => b.id === initialBill2Id) && initialBill2Id !== initialBill1Id) {
      return initialBill2Id;
    }
    const second = bills.find((b) => b.id !== (initialBill1Id || bills[0]?.id));
    return second?.id || bills[1]?.id || bills[0]?.id || '';
  });

  // Toggles and filters
  const [highlightOnlyDiffs, setHighlightOnlyDiffs] = useState<boolean>(false);
  const [itemSearchQuery, setItemSearchQuery] = useState<string>('');
  const [copiedSummaryText, setCopiedSummaryText] = useState<boolean>(false);

  const bill1 = useMemo(() => bills.find((b) => b.id === bill1Id), [bills, bill1Id]);
  const bill2 = useMemo(() => bills.find((b) => b.id === bill2Id), [bills, bill2Id]);

  // Swap Bill 1 & Bill 2
  const handleSwapBills = () => {
    const temp = bill1Id;
    setBill1Id(bill2Id);
    setBill2Id(temp);
  };

  // Difference calculator helper
  const calcDiff = (val1: number = 0, val2: number = 0) => {
    const diff = val2 - val1;
    const percent = val1 !== 0 ? ((diff / val1) * 100).toFixed(1) : diff > 0 ? '+100' : '0';
    return { diff, percent, isDifferent: Math.abs(diff) > 0.001 };
  };

  // Header field comparison definitions
  const headerComparisons = useMemo(() => {
    if (!bill1 || !bill2) return [];

    return [
      {
        label: 'Bill / Invoice Number',
        val1: bill1.billNumber,
        val2: bill2.billNumber,
        isDifferent: bill1.billNumber !== bill2.billNumber,
      },
      {
        label: 'Master Serial Ref No',
        val1: bill1.masterRefNo || 'N/A',
        val2: bill2.masterRefNo || 'N/A',
        isDifferent: bill1.masterRefNo !== bill2.masterRefNo,
      },
      {
        label: 'Invoice Date',
        val1: formatDate(bill1.date || bill1.billDate),
        val2: formatDate(bill2.date || bill2.billDate),
        isDifferent: (bill1.date || bill1.billDate) !== (bill2.date || bill2.billDate),
      },
      {
        label: 'Customer Name',
        val1: bill1.customerName,
        val2: bill2.customerName,
        isDifferent: bill1.customerName.toLowerCase() !== bill2.customerName.toLowerCase(),
      },
      {
        label: 'Customer Location',
        val1: bill1.customerCity || 'N/A',
        val2: bill2.customerCity || 'N/A',
        isDifferent: (bill1.customerCity || '').toLowerCase() !== (bill2.customerCity || '').toLowerCase(),
      },
      {
        label: 'Manufacturer Name',
        val1: bill1.manufacturerName,
        val2: bill2.manufacturerName,
        isDifferent: bill1.manufacturerName.toLowerCase() !== bill2.manufacturerName.toLowerCase(),
      },
      {
        label: 'Tax Type',
        val1: bill1.customerTaxType === 'gst' ? 'GST Invoice' : 'Non-GST Estimate',
        val2: bill2.customerTaxType === 'gst' ? 'GST Invoice' : 'Non-GST Estimate',
        isDifferent: bill1.customerTaxType !== bill2.customerTaxType,
      },
      {
        label: 'Order Status',
        val1: bill1.orderStatus.toUpperCase(),
        val2: bill2.orderStatus.toUpperCase(),
        isDifferent: bill1.orderStatus !== bill2.orderStatus,
      },
      {
        label: 'Customer Payment Status',
        val1: (bill1.customerPaymentStatus || 'unpaid').toUpperCase(),
        val2: (bill2.customerPaymentStatus || 'unpaid').toUpperCase(),
        isDifferent: bill1.customerPaymentStatus !== bill2.customerPaymentStatus,
      },
      {
        label: 'Total Billed Amount',
        val1: formatCurrency(bill1.totalSaleAmount),
        val2: formatCurrency(bill2.totalSaleAmount),
        isDifferent: Math.abs(bill1.totalSaleAmount - bill2.totalSaleAmount) > 0.01,
        diffBadge: calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount),
      },
      {
        label: 'Amount Paid',
        val1: formatCurrency(bill1.customerPaidAmount || 0),
        val2: formatCurrency(bill2.customerPaidAmount || 0),
        isDifferent: Math.abs((bill1.customerPaidAmount || 0) - (bill2.customerPaidAmount || 0)) > 0.01,
        diffBadge: calcDiff(bill1.customerPaidAmount || 0, bill2.customerPaidAmount || 0),
      },
      {
        label: 'Balance Due',
        val1: formatCurrency(bill1.customerBalanceDue || 0),
        val2: formatCurrency(bill2.customerBalanceDue || 0),
        isDifferent: Math.abs((bill1.customerBalanceDue || 0) - (bill2.customerBalanceDue || 0)) > 0.01,
        diffBadge: calcDiff(bill1.customerBalanceDue || 0, bill2.customerBalanceDue || 0),
      },
      {
        label: 'Mfg Purchase Cost',
        val1: formatCurrency(bill1.totalCostAmount || bill1.totalMfgCost || 0),
        val2: formatCurrency(bill2.totalCostAmount || bill2.totalMfgCost || 0),
        isDifferent:
          Math.abs(
            (bill1.totalCostAmount || bill1.totalMfgCost || 0) -
              (bill2.totalCostAmount || bill2.totalMfgCost || 0)
          ) > 0.01,
        diffBadge: calcDiff(
          bill1.totalCostAmount || bill1.totalMfgCost || 0,
          bill2.totalCostAmount || bill2.totalMfgCost || 0
        ),
      },
      {
        label: 'Net Profit Margin',
        val1: `${formatCurrency(bill1.netProfit || 0)} (${(bill1.profitMarginPercent || 0).toFixed(1)}%)`,
        val2: `${formatCurrency(bill2.netProfit || 0)} (${(bill2.profitMarginPercent || 0).toFixed(1)}%)`,
        isDifferent: Math.abs((bill1.netProfit || 0) - (bill2.netProfit || 0)) > 0.01,
        diffBadge: calcDiff(bill1.netProfit || 0, bill2.netProfit || 0),
      },
      {
        label: 'Transport / LR Details',
        val1: bill1.transportName ? `${bill1.transportName} (LR: ${bill1.lrNumber || 'N/A'})` : 'N/A',
        val2: bill2.transportName ? `${bill2.transportName} (LR: ${bill2.lrNumber || 'N/A'})` : 'N/A',
        isDifferent:
          bill1.transportName !== bill2.transportName || bill1.lrNumber !== bill2.lrNumber,
      },
    ];
  }, [bill1, bill2]);

  // Total Item Quantities Comparison
  const totalQty1 = useMemo(() => bill1?.items.reduce((s, i) => s + (i.sellQty || 0), 0) || 0, [bill1]);
  const totalQty2 = useMemo(() => bill2?.items.reduce((s, i) => s + (i.sellQty || 0), 0) || 0, [bill2]);
  const qtyDiff = calcDiff(totalQty1, totalQty2);

  // Line items merged list for side-by-side comparison
  const mergedLineItems = useMemo(() => {
    if (!bill1 || !bill2) return [];

    const items1 = bill1.items || [];
    const items2 = bill2.items || [];

    const maxLen = Math.max(items1.length, items2.length);
    const rows = [];

    for (let i = 0; i < maxLen; i++) {
      const item1 = items1[i] || null;
      const item2 = items2[i] || null;

      const desc1 = item1 ? item1.description : '—';
      const desc2 = item2 ? item2.description : '—';

      const rate1 = item1 ? item1.sellRate || 0 : 0;
      const rate2 = item2 ? item2.sellRate || 0 : 0;

      const qty1 = item1 ? item1.sellQty || 0 : 0;
      const qty2 = item2 ? item2.sellQty || 0 : 0;

      const unit1 = item1 ? item1.sellUnit || 'pcs' : '';
      const unit2 = item2 ? item2.sellUnit || 'pcs' : '';

      const amount1 = item1 ? item1.sellAmount || 0 : 0;
      const amount2 = item2 ? item2.sellAmount || 0 : 0;

      const buyRate1 = item1 ? item1.buyRate || 0 : 0;
      const buyRate2 = item2 ? item2.buyRate || 0 : 0;

      const buyQty1 = item1 ? item1.buyQty || 0 : 0;
      const buyQty2 = item2 ? item2.buyQty || 0 : 0;

      const rateDiff = calcDiff(rate1, rate2);
      const qtyDiffVal = calcDiff(qty1, qty2);
      const amountDiffVal = calcDiff(amount1, amount2);
      const buyRateDiff = calcDiff(buyRate1, buyRate2);

      const isRateDifferent = rateDiff.isDifferent;
      const isQtyDifferent = qtyDiffVal.isDifferent;
      const isAmountDifferent = amountDiffVal.isDifferent;
      const isDescDifferent = desc1.toLowerCase().trim() !== desc2.toLowerCase().trim();

      const hasAnyDifference =
        isRateDifferent || isQtyDifferent || isAmountDifferent || isDescDifferent || !item1 || !item2;

      rows.push({
        index: i + 1,
        item1,
        item2,
        desc1,
        desc2,
        rate1,
        rate2,
        qty1,
        qty2,
        unit1,
        unit2,
        amount1,
        amount2,
        buyRate1,
        buyRate2,
        buyQty1,
        buyQty2,
        rateDiff,
        qtyDiffVal,
        amountDiffVal,
        buyRateDiff,
        hasAnyDifference,
      });
    }

    return rows;
  }, [bill1, bill2]);

  // Filtered rows for table view
  const displayLineItems = useMemo(() => {
    let rows = mergedLineItems;

    if (highlightOnlyDiffs) {
      rows = rows.filter((r) => r.hasAnyDifference);
    }

    if (itemSearchQuery.trim()) {
      const q = itemSearchQuery.toLowerCase().trim();
      rows = rows.filter(
        (r) =>
          r.desc1.toLowerCase().includes(q) ||
          r.desc2.toLowerCase().includes(q) ||
          (r.item1?.bagSize || '').toLowerCase().includes(q) ||
          (r.item2?.bagSize || '').toLowerCase().includes(q) ||
          (r.item1?.materialType || '').toLowerCase().includes(q) ||
          (r.item2?.materialType || '').toLowerCase().includes(q)
      );
    }

    return rows;
  }, [mergedLineItems, highlightOnlyDiffs, itemSearchQuery]);

  // Copy text summary to clipboard
  const handleCopyComparisonSummary = () => {
    if (!bill1 || !bill2) return;

    const summaryText = `BILL COMPARISON REPORT (Jainam ERP)
--------------------------------------------------
BILL 1: #${bill1.billNumber} (${bill1.customerName}) | Billed: ${formatCurrency(bill1.totalSaleAmount)} | Date: ${formatDate(bill1.date)}
BILL 2: #${bill2.billNumber} (${bill2.customerName}) | Billed: ${formatCurrency(bill2.totalSaleAmount)} | Date: ${formatDate(bill2.date)}

FINANCIAL VARIANCE (Bill 2 vs Bill 1):
• Total Billed Amount Diff: ${calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).diff >= 0 ? '+' : ''}${formatCurrency(calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).diff)} (${calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).percent}%)
• Total Quantity Diff: ${qtyDiff.diff >= 0 ? '+' : ''}${qtyDiff.diff} pcs
• Net Profit Diff: ${calcDiff(bill1.netProfit || 0, bill2.netProfit || 0).diff >= 0 ? '+' : ''}${formatCurrency(calcDiff(bill1.netProfit || 0, bill2.netProfit || 0).diff)}

LINE ITEMS COMPARISON:
${mergedLineItems
  .map(
    (r) =>
      `[Item ${r.index}]
  Bill 1: ${r.desc1} | Qty: ${r.qty1} ${r.unit1} | Rate: ${formatCurrency(r.rate1)} | Amt: ${formatCurrency(r.amount1)}
  Bill 2: ${r.desc2} | Qty: ${r.qty2} ${r.unit2} | Rate: ${formatCurrency(r.rate2)} | Amt: ${formatCurrency(r.amount2)}
  Variance: Rate Diff: ${formatCurrency(r.rateDiff.diff)}, Qty Diff: ${r.qtyDiffVal.diff}, Amt Diff: ${formatCurrency(r.amountDiffVal.diff)}`
  )
  .join('\n\n')}
`;

    navigator.clipboard.writeText(summaryText);
    setCopiedSummaryText(true);
    setTimeout(() => setCopiedSummaryText(false), 2000);
  };

  // Export CSV comparison
  const handleExportCsv = () => {
    if (!bill1 || !bill2) return;

    const headers = [
      'Line #',
      'Bill 1 Item',
      'Bill 1 Rate (₹)',
      'Bill 1 Qty',
      'Bill 1 Amt (₹)',
      'Bill 2 Item',
      'Bill 2 Rate (₹)',
      'Bill 2 Qty',
      'Bill 2 Amt (₹)',
      'Rate Diff (₹)',
      'Qty Diff',
      'Amount Diff (₹)',
    ];

    const rows = mergedLineItems.map((r) => [
      r.index,
      `"${r.desc1.replace(/"/g, '""')}"`,
      r.rate1,
      r.qty1,
      r.amount1,
      `"${r.desc2.replace(/"/g, '""')}"`,
      r.rate2,
      r.qty2,
      r.amount2,
      r.rateDiff.diff.toFixed(2),
      r.qtyDiffVal.diff,
      r.amountDiffVal.diff.toFixed(2),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [`"Bill Comparison: #${bill1.billNumber} vs #${bill2.billNumber}"`, headers.join(','), ...rows.map((e) => e.join(','))].join(
        '\n'
      );

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Bill_Comparison_${bill1.billNumber}_vs_${bill2.billNumber}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-6xl w-full p-4 sm:p-6 text-stone-800 border border-[#DFD8CC] space-y-5 my-6 max-h-[92vh] flex flex-col"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#DFD8CC] pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-800 border border-amber-500/20 rounded-xl shadow-xs">
              <Scale className="w-6 h-6 text-amber-700" />
            </div>
            <div>
              <h2 className="font-extrabold text-stone-900 text-lg sm:text-xl flex items-center gap-2">
                <span>Side-by-Side Bill Comparison</span>
                <span className="text-xs bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full font-bold border border-amber-300">
                  Rate & Qty Variance
                </span>
              </h2>
              <p className="text-xs text-stone-600 font-medium">
                Compare rates, quantities, taxes, and profitability differences between two invoices.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyComparisonSummary}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer"
              title="Copy text comparison to clipboard"
            >
              {copiedSummaryText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-700">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy Report</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl transition-all cursor-pointer border border-indigo-200"
              title="Export comparison to CSV file"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Bill Selection Header Selector Bar */}
        <div className="bg-[#FAF7F2] text-stone-900 p-4 rounded-2xl border border-[#DFD8CC] shadow-xs shrink-0 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-11 gap-3 items-center">
            {/* Bill #1 Selector */}
            <div className="md:col-span-5 space-y-1 bg-white p-3 rounded-xl border border-[#DFD8CC] shadow-2xs">
              <label className="text-[10px] uppercase font-extrabold text-amber-800 block tracking-wider flex items-center justify-between">
                <span>Select Bill #1 (Baseline)</span>
                {bill1 && <span className="text-emerald-700 font-bold">{formatCurrency(bill1.totalSaleAmount)}</span>}
              </label>
              <select
                value={bill1Id}
                onChange={(e) => setBill1Id(e.target.value)}
                className="w-full bg-[#FAF8F5] text-stone-900 border border-[#DFD8CC] rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 shadow-2xs cursor-pointer"
              >
                {bills.map((b) => (
                  <option key={b.id} value={b.id}>
                    Bill #{b.billNumber} — {b.customerName} ({formatCurrency(b.totalSaleAmount)}) [{formatDate(b.date)}]
                  </option>
                ))}
              </select>
            </div>

            {/* Swap Button */}
            <div className="md:col-span-1 flex items-center justify-center pt-2 md:pt-0">
              <button
                type="button"
                onClick={handleSwapBills}
                className="p-2.5 bg-stone-800 hover:bg-stone-700 text-stone-50 rounded-full shadow-xs transition-all cursor-pointer active:scale-90 hover:rotate-180 duration-300 border border-stone-700"
                title="Swap Bill 1 and Bill 2 position"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            {/* Bill #2 Selector */}
            <div className="md:col-span-5 space-y-1 bg-white p-3 rounded-xl border border-[#DFD8CC] shadow-2xs">
              <label className="text-[10px] uppercase font-extrabold text-amber-800 block tracking-wider flex items-center justify-between">
                <span>Select Bill #2 (Comparison Target)</span>
                {bill2 && <span className="text-amber-800 font-bold">{formatCurrency(bill2.totalSaleAmount)}</span>}
              </label>
              <select
                value={bill2Id}
                onChange={(e) => setBill2Id(e.target.value)}
                className="w-full bg-[#FAF8F5] text-stone-900 border border-[#DFD8CC] rounded-lg px-3 py-1.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-500/30 shadow-2xs cursor-pointer"
              >
                {bills.map((b) => (
                  <option key={b.id} value={b.id}>
                    Bill #{b.billNumber} — {b.customerName} ({formatCurrency(b.totalSaleAmount)}) [{formatDate(b.date)}]
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Financial Summary Badges */}
          {bill1 && bill2 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[#DFD8CC] text-xs">
              <div className="bg-white p-2.5 rounded-xl border border-[#DFD8CC] shadow-2xs">
                <span className="text-[10px] text-stone-500 font-medium block">Total Billed Variance</span>
                <div className="flex items-center gap-1 mt-0.5">
                  <strong
                    className={`font-black text-sm ${
                      calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).diff > 0
                        ? 'text-emerald-700'
                        : calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).diff < 0
                        ? 'text-rose-700'
                        : 'text-stone-700'
                    }`}
                  >
                    {calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).diff >= 0 ? '+' : ''}
                    {formatCurrency(calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).diff)}
                  </strong>
                  <span className="text-[10px] text-stone-500 font-bold">
                    ({calcDiff(bill1.totalSaleAmount, bill2.totalSaleAmount).percent}%)
                  </span>
                </div>
              </div>

              <div className="bg-white p-2.5 rounded-xl border border-[#DFD8CC] shadow-2xs">
                <span className="text-[10px] text-stone-500 font-medium block">Quantity Variance</span>
                <div className="flex items-center gap-1 mt-0.5">
                  <strong
                    className={`font-black text-sm ${
                      qtyDiff.diff > 0 ? 'text-amber-800' : qtyDiff.diff < 0 ? 'text-stone-800' : 'text-stone-600'
                    }`}
                  >
                    {qtyDiff.diff >= 0 ? '+' : ''}
                    {qtyDiff.diff} pcs
                  </strong>
                  <span className="text-[10px] text-stone-500 font-bold">({qtyDiff.percent}%)</span>
                </div>
              </div>

              <div className="bg-white p-2.5 rounded-xl border border-[#DFD8CC] shadow-2xs">
                <span className="text-[10px] text-stone-500 font-medium block">Net Profit Variance</span>
                <div className="flex items-center gap-1 mt-0.5">
                  <strong
                    className={`font-black text-sm ${
                      calcDiff(bill1.netProfit || 0, bill2.netProfit || 0).diff >= 0
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    {calcDiff(bill1.netProfit || 0, bill2.netProfit || 0).diff >= 0 ? '+' : ''}
                    {formatCurrency(calcDiff(bill1.netProfit || 0, bill2.netProfit || 0).diff)}
                  </strong>
                </div>
              </div>

              <div className="bg-white p-2.5 rounded-xl border border-[#DFD8CC] shadow-2xs">
                <span className="text-[10px] text-stone-500 font-medium block">Line Items Count</span>
                <div className="flex items-center gap-1.5 mt-0.5 text-xs font-extrabold text-stone-800">
                  <span>Bill #1: {bill1.items.length}</span>
                  <span className="text-stone-400">|</span>
                  <span>Bill #2: {bill2.items.length}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Comparison Content */}
        <div className="overflow-y-auto space-y-6 flex-1 pr-1">
          {/* Section 1: Overview & High-Level Details Table */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>1. Header & Financial Overview Comparison</span>
            </h3>

            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs bg-white">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200">
                    <th className="p-3 w-1/3">Field / Attribute</th>
                    <th className="p-3 w-1/3 bg-indigo-50/50 text-indigo-950 border-x border-slate-200">
                      Bill 1: #{bill1?.billNumber || '—'}
                    </th>
                    <th className="p-3 w-1/3 bg-purple-50/50 text-purple-950">
                      Bill 2: #{bill2?.billNumber || '—'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {headerComparisons.map((row, idx) => (
                    <tr
                      key={idx}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        row.isDifferent ? 'bg-amber-50/30 font-semibold' : ''
                      }`}
                    >
                      <td className="p-3 text-slate-600 flex items-center gap-1.5">
                        <span>{row.label}</span>
                        {row.isDifferent && (
                          <span className="text-[9px] font-extrabold bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded-md">
                            Differs
                          </span>
                        )}
                      </td>

                      <td
                        className={`p-3 border-x border-slate-200 ${
                          row.isDifferent ? 'bg-indigo-50/20 text-indigo-950 font-bold' : 'text-slate-800'
                        }`}
                      >
                        {row.val1}
                      </td>

                      <td
                        className={`p-3 ${
                          row.isDifferent ? 'bg-purple-50/20 text-purple-950 font-bold' : 'text-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span>{row.val2}</span>
                          {row.diffBadge && row.diffBadge.isDifferent && (
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                                row.diffBadge.diff > 0
                                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                  : 'bg-rose-100 text-rose-800 border-rose-300'
                              }`}
                            >
                              {row.diffBadge.diff >= 0 ? '+' : ''}
                              {formatCurrency(row.diffBadge.diff)}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Side-by-Side Line Items Comparison */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase text-slate-500 tracking-wider flex items-center gap-1.5">
                <Package className="w-4 h-4 text-purple-600" />
                <span>2. Line Items Side-by-Side Comparison ({mergedLineItems.length} Total Items)</span>
              </h3>

              {/* Filtering Controls */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setHighlightOnlyDiffs(!highlightOnlyDiffs)}
                  className={`px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer flex items-center gap-1.5 ${
                    highlightOnlyDiffs
                      ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Highlight Differences Only ({mergedLineItems.filter((r) => r.hasAnyDifference).length})</span>
                </button>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search item description..."
                    value={itemSearchQuery}
                    onChange={(e) => setItemSearchQuery(e.target.value)}
                    className="pl-8 pr-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:border-indigo-500 font-medium"
                  />
                </div>
              </div>
            </div>

            {/* Line Items Side-by-Side Table */}
            <div className="border border-[#DFD8CC] rounded-2xl overflow-x-auto shadow-2xs bg-white">
              <table className="w-full text-left border-collapse text-xs min-w-[700px]">
                <thead>
                  <tr className="bg-[#FAF7F2] text-stone-900 font-extrabold text-[11px] border-b border-[#DFD8CC]">
                    <th className="p-3 w-12 text-center">#</th>
                    <th className="p-3 w-1/4 border-r border-[#DFD8CC]">
                      Bill 1 Item (#{bill1?.billNumber})
                    </th>
                    <th className="p-3 w-32 border-r border-[#DFD8CC] text-right">Bill 1 Rate & Qty</th>
                    <th className="p-3 w-1/4 border-r border-[#DFD8CC]">
                      Bill 2 Item (#{bill2?.billNumber})
                    </th>
                    <th className="p-3 w-32 border-r border-[#DFD8CC] text-right">Bill 2 Rate & Qty</th>
                    <th className="p-3 w-40 text-center bg-[#EFECE6] text-stone-800">
                      Variance / Difference
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                  {displayLineItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400 space-y-1">
                        <Package className="w-8 h-8 text-slate-300 mx-auto" />
                        <p className="font-bold text-xs">No matching line items found.</p>
                      </td>
                    </tr>
                  ) : (
                    displayLineItems.map((r) => (
                      <tr
                        key={r.index}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          r.hasAnyDifference ? 'bg-amber-50/20' : ''
                        }`}
                      >
                        <td className="p-3 text-center text-slate-400 font-mono text-xs font-bold">
                          {r.index}
                        </td>

                        {/* Bill 1 Item */}
                        <td className="p-3 border-r border-slate-100 bg-indigo-50/10">
                          {r.item1 ? (
                            <div className="space-y-0.5">
                              <strong className="text-slate-900 font-bold block">{r.desc1}</strong>
                              {(r.item1.bagSize || r.item1.micronGauge || r.item1.materialType) && (
                                <span className="text-[10px] text-slate-500 block">
                                  Specs: {[r.item1.bagSize, r.item1.micronGauge && `${r.item1.micronGauge}μ`, r.item1.materialType].filter(Boolean).join(' | ')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Item absent in Bill 1</span>
                          )}
                        </td>

                        {/* Bill 1 Rates */}
                        <td className="p-3 border-r border-slate-100 text-right bg-indigo-50/10">
                          {r.item1 ? (
                            <div className="space-y-0.5">
                              <span className="font-extrabold text-slate-900 block">
                                {formatCurrency(r.amount1)}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono block">
                                {r.qty1} {r.unit1} @ {formatCurrency(r.rate1)}/{r.unit1}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>

                        {/* Bill 2 Item */}
                        <td className="p-3 border-r border-slate-100 bg-purple-50/10">
                          {r.item2 ? (
                            <div className="space-y-0.5">
                              <strong className="text-slate-900 font-bold block">{r.desc2}</strong>
                              {(r.item2.bagSize || r.item2.micronGauge || r.item2.materialType) && (
                                <span className="text-[10px] text-slate-500 block">
                                  Specs: {[r.item2.bagSize, r.item2.micronGauge && `${r.item2.micronGauge}μ`, r.item2.materialType].filter(Boolean).join(' | ')}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Item absent in Bill 2</span>
                          )}
                        </td>

                        {/* Bill 2 Rates */}
                        <td className="p-3 border-r border-slate-100 text-right bg-purple-50/10">
                          {r.item2 ? (
                            <div className="space-y-0.5">
                              <span className="font-extrabold text-slate-900 block">
                                {formatCurrency(r.amount2)}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono block">
                                {r.qty2} {r.unit2} @ {formatCurrency(r.rate2)}/{r.unit2}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>

                        {/* Variance Delta Badges */}
                        <td className="p-3 text-center bg-slate-50/80 font-mono space-y-1">
                          {r.rateDiff.isDifferent && (
                            <div
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                                r.rateDiff.diff > 0
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : 'bg-indigo-100 text-indigo-900 border-indigo-300'
                              }`}
                            >
                              Rate Δ: {r.rateDiff.diff >= 0 ? '+' : ''}{formatCurrency(r.rateDiff.diff)}
                            </div>
                          )}

                          {r.qtyDiffVal.isDifferent && (
                            <div
                              className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${
                                r.qtyDiffVal.diff > 0
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                  : 'bg-rose-100 text-rose-900 border-rose-300'
                              }`}
                            >
                              Qty Δ: {r.qtyDiffVal.diff >= 0 ? '+' : ''}
                              {r.qtyDiffVal.diff}
                            </div>
                          )}

                          {r.amountDiffVal.isDifferent && (
                            <div className="text-[10px] font-bold text-slate-700">
                              Amt Δ: {r.amountDiffVal.diff >= 0 ? '+' : ''}
                              {formatCurrency(r.amountDiffVal.diff)}
                            </div>
                          )}

                          {!r.hasAnyDifference && (
                            <span className="text-[10px] text-slate-400 font-semibold">Identical</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-100 shrink-0 text-xs">
          <div className="text-slate-400 font-medium hidden sm:block">
            Jainam ERP • Double-Bill Rate Verification Engine
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 font-bold bg-stone-800 hover:bg-stone-700 text-stone-50 rounded-xl transition-all cursor-pointer shadow-xs ml-auto border border-stone-700"
          >
            Close Comparison
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
