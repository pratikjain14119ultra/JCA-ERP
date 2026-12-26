import type { Bill } from '../types';

export type PaymentStatus = 'unpaid' | 'partially_paid' | 'fully_paid' | 'overdue';
export type TaxSupplyType = 'intra_state' | 'inter_state';
export const GST_RATE_OPTIONS = [0, 5, 12, 18, 28] as const;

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

/** Snap any inferred GST percentage to the nearest standard Indian slab (0, 5, 12, 18, 28). */
export function snapToGstSlab(percent: number): number {
  const safe = safeNum(percent);
  if (safe <= 0.5) return 0;
  let best = 18;
  let bestDiff = Infinity;
  for (const slab of [5, 12, 18, 28]) {
    const diff = Math.abs(safe - slab);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = slab;
    }
  }
  return best;
}

export interface BillTotalsInput {
  items: Array<{ sellAmount?: number; buyAmount?: number }>;
  stereoDyeSale?: number;
  stereoDyeCost?: number;
  // Sale side GST & Series
  isSeries2?: boolean;
  gstEnabled?: boolean;
  /** Sale GST rate as percentage (0, 5, 12, 18, 28). Decimal < 1 supported for legacy callers. */
  gstRate?: number;
  taxSupplyType?: TaxSupplyType;
  customerTaxType?: 'gst' | 'non_gst';
  // Purchase / Manufacturer side GST & Series (100% independent of Sale side)
  isPurchaseSeries2?: boolean;
  purchaseGstEnabled?: boolean;
  /** Purchase GST rate as percentage (0, 5, 12, 18, 28). Decimal < 1 supported for legacy callers. */
  purchaseGstRate?: number;
  purchaseTaxSupplyType?: TaxSupplyType;
  manufacturerTaxType?: 'gst' | 'non_gst';
  roundOff?: number;
}

export interface BillTotalsResult {
  itemsSaleTotal: number;
  itemsCostTotal: number;
  subtotalSale: number;
  subtotalCost: number;
  // Sale GST
  gstEnabled: boolean;
  gstRate: number;
  taxSupplyType: TaxSupplyType;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  gstAmountSale: number;
  // Purchase / Manufacturer GST (independent)
  purchaseGstEnabled: boolean;
  purchaseGstRate: number;
  purchaseTaxSupplyType: TaxSupplyType;
  purchaseCgstAmount: number;
  purchaseSgstAmount: number;
  purchaseIgstAmount: number;
  gstAmountCost: number;
  itcEligible: boolean;
  // Totals & Pre-GST P&L
  roundOff: number;
  totalSaleAmount: number;
  totalCostAmount: number;
  netProfit: number;
  profitMarginPercent: number;
}

/**
 * Single Source of Truth (SSOT) for all invoice, purchase & trading profitability math.
 * - Subtotal Sale = sum(items.sellAmount) + stereoDyeSale
 * - Subtotal Cost = sum(items.buyAmount) + stereoDyeCost
 * - Sale GST and Manufacturer Purchase GST are evaluated INDEPENDENTLY so:
 *   - Selling Series 1 (18% GST) while buying Series 2 (No GST) works accurately.
 *   - Selling Series 2 (No GST) while buying Series 1 (18% GST) works accurately.
 * - Net Billed Profit = pre-GST subtotalSale - pre-GST subtotalCost (NEVER distorted by GST or ITC)
 *   (Stereo Die Cost is already inside subtotalCost and is NEVER double-subtracted.)
 * - Margin % = (netProfit / subtotalSale) * 100
 */
export function computeBillTotals(input: BillTotalsInput): BillTotalsResult {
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

  // ---- SALE SIDE GST ----
  const isSeries2 = Boolean(input.isSeries2);
  const requestedSaleEnabled = input.gstEnabled !== undefined
    ? Boolean(input.gstEnabled)
    : input.customerTaxType === 'gst';

  let rawSaleRate = input.gstRate !== undefined ? safeNum(input.gstRate) : 18;
  if (rawSaleRate > 0 && rawSaleRate < 1) {
    rawSaleRate = round2(rawSaleRate * 100);
  }

  const effectiveGstEnabled = !isSeries2 && requestedSaleEnabled && rawSaleRate > 0;
  const effectiveGstRate = effectiveGstEnabled ? rawSaleRate : 0;
  const taxSupplyType: TaxSupplyType = input.taxSupplyType === 'inter_state' ? 'inter_state' : 'intra_state';

  const gstAmountSale = effectiveGstEnabled
    ? round2(subtotalSale * (effectiveGstRate / 100))
    : 0;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  if (gstAmountSale > 0) {
    if (taxSupplyType === 'inter_state') {
      igstAmount = gstAmountSale;
    } else {
      cgstAmount = round2(gstAmountSale / 2);
      sgstAmount = round2(gstAmountSale - cgstAmount);
    }
  }

  // ---- PURCHASE / MANUFACTURER SIDE GST (100% INDEPENDENT OF SALE SIDE) ----
  const isPurchaseSeries2 = Boolean(input.isPurchaseSeries2);
  const requestedPurchaseEnabled = input.purchaseGstEnabled !== undefined
    ? Boolean(input.purchaseGstEnabled)
    : input.manufacturerTaxType === 'gst';

  let rawPurchaseRate = input.purchaseGstRate !== undefined
    ? safeNum(input.purchaseGstRate)
    : requestedPurchaseEnabled
    ? 18
    : 0;
  if (rawPurchaseRate > 0 && rawPurchaseRate < 1) {
    rawPurchaseRate = round2(rawPurchaseRate * 100);
  }

  const effectivePurchaseGstEnabled = !isPurchaseSeries2 && requestedPurchaseEnabled && rawPurchaseRate > 0;
  const effectivePurchaseGstRate = effectivePurchaseGstEnabled ? rawPurchaseRate : 0;
  const purchaseTaxSupplyType: TaxSupplyType =
    input.purchaseTaxSupplyType === 'inter_state' ? 'inter_state' : 'intra_state';

  const gstAmountCost = effectivePurchaseGstEnabled
    ? round2(subtotalCost * (effectivePurchaseGstRate / 100))
    : 0;

  let purchaseCgstAmount = 0;
  let purchaseSgstAmount = 0;
  let purchaseIgstAmount = 0;
  if (gstAmountCost > 0) {
    if (purchaseTaxSupplyType === 'inter_state') {
      purchaseIgstAmount = gstAmountCost;
    } else {
      purchaseCgstAmount = round2(gstAmountCost / 2);
      purchaseSgstAmount = round2(gstAmountCost - purchaseCgstAmount);
    }
  }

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
    gstEnabled: effectiveGstEnabled,
    gstRate: effectiveGstRate,
    taxSupplyType,
    cgstAmount,
    sgstAmount,
    igstAmount,
    gstAmountSale,
    purchaseGstEnabled: effectivePurchaseGstEnabled,
    purchaseGstRate: effectivePurchaseGstRate,
    purchaseTaxSupplyType,
    purchaseCgstAmount,
    purchaseSgstAmount,
    purchaseIgstAmount,
    gstAmountCost,
    itcEligible: effectivePurchaseGstEnabled,
    roundOff: safeRoundOff,
    totalSaleAmount,
    totalCostAmount,
    netProfit,
    profitMarginPercent,
  };
}

/**
 * Pure SSOT helper to resolve effective SALE GST metadata & tax split for any saved or draft Bill.
 */
export function getEffectiveGstBreakdown(bill: Partial<Bill>): {
  gstEnabled: boolean;
  gstRate: number;
  halfRate: number;
  taxSupplyType: TaxSupplyType;
  subtotalSale: number;
  gstAmountSale: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  totalSaleAmount: number;
} {
  const isSeries2 = bill.billSeries === 'series_2';
  const subtotalSale = round2(
    bill.subtotalSale !== undefined
      ? safeNum(bill.subtotalSale)
      : Array.isArray(bill.items) && bill.items.length > 0
      ? bill.items.reduce((s, i) => s + safeNum(i.sellAmount), 0) + safeNum(bill.stereoDyeSale)
      : Math.max(0, safeNum(bill.totalSaleAmount) - safeNum(bill.gstAmountSale))
  );

  const savedGstAmount = round2(safeNum(bill.gstAmountSale));
  const explicitEnabled =
    bill.gstEnabled !== undefined
      ? Boolean(bill.gstEnabled)
      : !isSeries2 && bill.customerTaxType !== 'non_gst' && (savedGstAmount > 0 || bill.billSeries === 'series_1');

  const inferredRate =
    bill.gstRate !== undefined
      ? safeNum(bill.gstRate)
      : subtotalSale > 0 && savedGstAmount > 0
      ? snapToGstSlab((savedGstAmount / subtotalSale) * 100)
      : explicitEnabled
      ? 18
      : 0;

  const gstEnabled = !isSeries2 && explicitEnabled && inferredRate > 0;
  const gstRate = gstEnabled ? inferredRate : 0;
  const taxSupplyType: TaxSupplyType = bill.taxSupplyType === 'inter_state' ? 'inter_state' : 'intra_state';

  const gstAmountSale = gstEnabled
    ? savedGstAmount > 0
      ? savedGstAmount
      : round2(subtotalSale * (gstRate / 100))
    : 0;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  if (gstAmountSale > 0) {
    if (taxSupplyType === 'inter_state') {
      igstAmount = bill.igstAmount !== undefined && bill.igstAmount > 0 ? round2(bill.igstAmount) : gstAmountSale;
    } else {
      cgstAmount =
        bill.cgstAmount !== undefined && bill.cgstAmount > 0
          ? round2(bill.cgstAmount)
          : round2(gstAmountSale / 2);
      sgstAmount =
        bill.sgstAmount !== undefined && bill.sgstAmount > 0
          ? round2(bill.sgstAmount)
          : round2(gstAmountSale - cgstAmount);
    }
  }

  const roundOff = round2(safeNum(bill.roundOff));
  const totalSaleAmount =
    bill.totalSaleAmount !== undefined
      ? round2(safeNum(bill.totalSaleAmount))
      : round2(Math.max(0, subtotalSale + gstAmountSale + roundOff));

  return {
    gstEnabled,
    gstRate,
    halfRate: round2(gstRate / 2),
    taxSupplyType,
    subtotalSale,
    gstAmountSale,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    totalSaleAmount,
  };
}

/**
 * Pure SSOT helper to resolve effective PURCHASE / MANUFACTURER GST metadata & ITC split for any Bill.
 * Completely independent of the Sale side so trading P&L and GSTR-3B ITC remain exact.
 */
export function getEffectivePurchaseGstBreakdown(bill: Partial<Bill>): {
  purchaseSeries: 'series_1' | 'series_2' | 'series_3';
  gstEnabled: boolean;
  gstRate: number;
  halfRate: number;
  taxSupplyType: TaxSupplyType;
  subtotalCost: number;
  gstAmountCost: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalCostAmount: number;
  itcEligible: boolean;
} {
  const isPurchaseSeries2 = bill.purchaseSeries === 'series_2';
  const subtotalCost = round2(
    bill.subtotalCost !== undefined
      ? safeNum(bill.subtotalCost)
      : Array.isArray(bill.items) && bill.items.length > 0
      ? bill.items.reduce((s, i) => s + safeNum(i.buyAmount), 0) + safeNum(bill.stereoDyeCost)
      : Math.max(0, safeNum(bill.totalCostAmount) - safeNum(bill.gstAmountCost))
  );

  const savedGstCost = round2(safeNum(bill.gstAmountCost));
  const explicitEnabled =
    bill.purchaseGstEnabled !== undefined
      ? Boolean(bill.purchaseGstEnabled)
      : !isPurchaseSeries2 &&
        bill.manufacturerTaxType !== 'non_gst' &&
        (savedGstCost > 0 || bill.purchaseSeries === 'series_1' || bill.manufacturerTaxType === 'gst');

  const inferredRate =
    bill.purchaseGstRate !== undefined
      ? safeNum(bill.purchaseGstRate)
      : subtotalCost > 0 && savedGstCost > 0
      ? snapToGstSlab((savedGstCost / subtotalCost) * 100)
      : explicitEnabled
      ? 18
      : 0;

  const gstEnabled = !isPurchaseSeries2 && explicitEnabled && inferredRate > 0;
  const gstRate = gstEnabled ? inferredRate : 0;
  const purchaseSeries: 'series_1' | 'series_2' | 'series_3' =
    bill.purchaseSeries === 'series_1' || bill.purchaseSeries === 'series_2' || bill.purchaseSeries === 'series_3'
      ? bill.purchaseSeries
      : gstEnabled
      ? 'series_1'
      : 'series_2';
  const taxSupplyType: TaxSupplyType =
    bill.purchaseTaxSupplyType === 'inter_state' ? 'inter_state' : 'intra_state';

  const gstAmountCost = gstEnabled
    ? savedGstCost > 0
      ? savedGstCost
      : round2(subtotalCost * (gstRate / 100))
    : 0;

  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;
  if (gstAmountCost > 0) {
    if (taxSupplyType === 'inter_state') {
      igstAmount =
        bill.purchaseIgstAmount !== undefined && bill.purchaseIgstAmount > 0
          ? round2(bill.purchaseIgstAmount)
          : gstAmountCost;
    } else {
      cgstAmount =
        bill.purchaseCgstAmount !== undefined && bill.purchaseCgstAmount > 0
          ? round2(bill.purchaseCgstAmount)
          : round2(gstAmountCost / 2);
      sgstAmount =
        bill.purchaseSgstAmount !== undefined && bill.purchaseSgstAmount > 0
          ? round2(bill.purchaseSgstAmount)
          : round2(gstAmountCost - cgstAmount);
    }
  }

  const totalCostAmount =
    bill.totalCostAmount !== undefined
      ? round2(safeNum(bill.totalCostAmount))
      : round2(Math.max(0, subtotalCost + gstAmountCost));

  return {
    purchaseSeries,
    gstEnabled,
    gstRate,
    halfRate: round2(gstRate / 2),
    taxSupplyType,
    subtotalCost,
    gstAmountCost,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalCostAmount,
    itcEligible: bill.itcEligible !== undefined ? Boolean(bill.itcEligible) && gstEnabled : gstEnabled,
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
      taxableSale = safeNum(bill.totalSaleAmount) - safeNum(bill.gstAmountSale);
      taxableCost = safeNum(bill.totalCostAmount) - safeNum(bill.gstAmountCost);
    }
  } else {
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
  const { netProfit, taxableSale } = computeProfitAndMargin(bill);
  if (taxableSale > 0) {
    return round2((netProfit / taxableSale) * 100);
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
