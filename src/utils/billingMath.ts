import type { Bill } from '../types';

export type PaymentStatus = 'unpaid' | 'partially_paid' | 'fully_paid' | 'overdue';

export function safeNum(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const cleaned = value.replace(/[₹,\s]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function round2(value: number): number {
  return Math.round((safeNum(value) + Number.EPSILON) * 100) / 100;
}

export interface BillTotalsInput {
  items: Array<{ sellAmount?: number; buyAmount?: number }>;
  stereoDyeSale?: number;
  stereoDyeCost?: number;
  isSeries2?: boolean;
  customerTaxType?: 'gst' | 'non_gst';
  manufacturerTaxType?: 'gst' | 'non_gst';
  gstRate?: number;
  roundOff?: number;
}

export interface BillTotalsResult {
  itemsSaleTotal: number;
  itemsCostTotal: number;
  subtotalSale: number;
  subtotalCost: number;
  gstAmountSale: number;
  gstAmountCost: number;
  roundOff: number;
  totalSaleAmount: number;
  totalCostAmount: number;
  netProfit: number;
  profitMarginPercent: number;
}

/**
 * Single Source of Truth (SSOT) for all invoice & profitability math.
 * Net Billed Profit is ALWAYS pre-GST: (Taxable Sale incl. Stereo Die Sale) - (Taxable Cost incl. Stereo Die Cost).
 * Margin % is ALWAYS computed against Taxable Sale (never GST-inclusive grand total).
 * Stereo Die Cost is already part of subtotalCost and MUST NEVER be double-subtracted.
 */
export function computeBillTotals(input: BillTotalsInput): BillTotalsResult {
  const gstRate = input.gstRate ?? 0.18;
  const itemsSaleTotal = round2(
    (input.items || []).reduce((sum, item) => sum + safeNum(item.sellAmount), 0)
  );
  const itemsCostTotal = round2(
    (input.items || []).reduce((sum, item) => sum + safeNum(item.buyAmount), 0)
  );

  const stereoSale = round2(safeNum(input.stereoDyeSale));
  const stereoCost = round2(safeNum(input.stereoDyeCost));

  const subtotalSale = round2(itemsSaleTotal + stereoSale);
  const subtotalCost = round2(itemsCostTotal + stereoCost);

  const isSeries2 = Boolean(input.isSeries2);
  const gstAmountSale = isSeries2
    ? 0
    : input.customerTaxType === 'gst'
    ? round2(subtotalSale * gstRate)
    : 0;
  const gstAmountCost = isSeries2
    ? 0
    : input.manufacturerTaxType === 'gst'
    ? round2(subtotalCost * gstRate)
    : 0;

  const safeRoundOff = round2(safeNum(input.roundOff));
  const totalSaleAmount = round2(Math.max(0, subtotalSale + gstAmountSale + safeRoundOff));
  const totalCostAmount = round2(Math.max(0, subtotalCost + gstAmountCost));

  const { netProfit, profitMarginPercent } = computeProfitAndMargin({
    subtotalSale,
    subtotalCost,
  });

  return {
    itemsSaleTotal,
    itemsCostTotal,
    subtotalSale,
    subtotalCost,
    gstAmountSale,
    gstAmountCost,
    roundOff: safeRoundOff,
    totalSaleAmount,
    totalCostAmount,
    netProfit,
    profitMarginPercent,
  };
}

/**
 * Pure SSOT profit & margin calculation.
 * Never mixes GST-inclusive totals with pre-GST figures, and never double-subtracts stereoDyeCost.
 */
export function computeProfitAndMargin(bill: {
  subtotalSale?: number;
  subtotalCost?: number;
  totalSaleAmount?: number;
  totalCostAmount?: number;
  gstAmountSale?: number;
  gstAmountCost?: number;
  stereoDyeSale?: number;
  stereoDyeCost?: number;
  items?: Array<{ sellAmount?: number; buyAmount?: number }>;
}): { taxableSale: number; taxableCost: number; netProfit: number; profitMarginPercent: number } {
  const hasExplicitSubtotals =
    bill.subtotalSale !== undefined || bill.subtotalCost !== undefined;

  let taxableSale = safeNum(bill.subtotalSale);
  let taxableCost = safeNum(bill.subtotalCost);

  if (!hasExplicitSubtotals) {
    const hasItems = Array.isArray(bill.items) && bill.items.length > 0;
    if (hasItems) {
      const itemsSale = bill.items!.reduce((s, i) => s + safeNum(i.sellAmount), 0);
      const itemsCost = bill.items!.reduce((s, i) => s + safeNum(i.buyAmount), 0);
      taxableSale = itemsSale + safeNum(bill.stereoDyeSale);
      taxableCost = itemsCost + safeNum(bill.stereoDyeCost);
    } else {
      // Back out GST if only totals are provided so we never mix GST-inclusive with taxable
      taxableSale = safeNum(bill.totalSaleAmount) - safeNum(bill.gstAmountSale);
      taxableCost = safeNum(bill.totalCostAmount) - safeNum(bill.gstAmountCost);
    }
  } else {
    // Handle partial legacy records where one side is missing
    if (bill.subtotalSale === undefined && bill.totalSaleAmount !== undefined) {
      taxableSale = safeNum(bill.totalSaleAmount) - safeNum(bill.gstAmountSale);
    }
    if (bill.subtotalCost === undefined && bill.totalCostAmount !== undefined) {
      taxableCost = safeNum(bill.totalCostAmount) - safeNum(bill.gstAmountCost);
    }
  }

  taxableSale = round2(Math.max(0, taxableSale));
  taxableCost = round2(Math.max(0, taxableCost));

  const netProfit = round2(taxableSale - taxableCost);
  const profitMarginPercent =
    taxableSale > 0 ? round2((netProfit / taxableSale) * 100) : 0;

  return { taxableSale, taxableCost, netProfit, profitMarginPercent };
}

/**
 * Pure helper to compute margin percentage for a bill (uses taxable subtotalSale as denominator).
 */
export function getBillMarginPercent(bill: Partial<Bill>): number {
  const taxableSale =
    bill.subtotalSale !== undefined
      ? safeNum(bill.subtotalSale)
      : Math.max(0, safeNum(bill.totalSaleAmount) - safeNum(bill.gstAmountSale));
  if (taxableSale > 0 && bill.netProfit !== undefined) {
    return round2((safeNum(bill.netProfit) / taxableSale) * 100);
  }
  return safeNum(bill.profitMarginPercent);
}

export function computeBalanceDue(
  totalAmount: number,
  paidAmount: number,
  isHistorical = false
): number {
  if (isHistorical) return 0;
  return round2(Math.max(0, safeNum(totalAmount) - safeNum(paidAmount)));
}

export function computePaymentStatus(
  totalAmount: number,
  paidAmount: number,
  isHistorical = false
): PaymentStatus {
  if (isHistorical) return 'fully_paid';
  const total = safeNum(totalAmount);
  const paid = safeNum(paidAmount);
  const balance = computeBalanceDue(total, paid, false);
  if (total <= 0 || balance === 0) return 'fully_paid';
  if (paid > 0) return 'partially_paid';
  return 'unpaid';
}
