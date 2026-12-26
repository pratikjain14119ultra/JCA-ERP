import type { Bill, SalePurchaseLink } from '../types';
import { round2, safeNum } from './billingMath';

export const SALE_PURCHASE_LINKS_KEY = 'jainam_sale_purchase_links_v1';
export const SALE_PURCHASE_LINKS_UPDATED_EVENT = 'jainam-sale-purchase-links-updated';

/** Format current local date/time strictly as DD-MM-YYYY HH:mm */
export function formatNowDDMMYYYYHHMM(date: Date = new Date()): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

export function loadSalePurchaseLinks(): SalePurchaseLink[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SALE_PURCHASE_LINKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && typeof item.saleId === 'string' && typeof item.purchaseId === 'string')
      .map((item) => ({
        id: item.id,
        saleId: item.saleId,
        purchaseId: item.purchaseId,
        allocatedSaleAmount: round2(safeNum(item.allocatedSaleAmount)),
        allocatedPurchaseAmount: round2(safeNum(item.allocatedPurchaseAmount)),
        notes: typeof item.notes === 'string' ? item.notes : '',
        linkedAt: typeof item.linkedAt === 'string' && item.linkedAt ? item.linkedAt : formatNowDDMMYYYYHHMM(),
      }));
  } catch {
    return [];
  }
}

export function saveSalePurchaseLinks(links: SalePurchaseLink[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SALE_PURCHASE_LINKS_KEY, JSON.stringify(links));
    window.dispatchEvent(new CustomEvent(SALE_PURCHASE_LINKS_UPDATED_EVENT, { detail: links }));
  } catch {
    // ignore storage quota errors
  }
}

export function getLinksForSale(links: SalePurchaseLink[], saleId: string): SalePurchaseLink[] {
  return links.filter((l) => l.saleId === saleId);
}

export function getLinksForPurchase(links: SalePurchaseLink[], purchaseId: string): SalePurchaseLink[] {
  return links.filter((l) => l.purchaseId === purchaseId);
}

/** Pre-GST sale amount of a bill */
export function getBillPreGstSale(bill: Partial<Bill>): number {
  if (bill.subtotalSale !== undefined) return round2(Math.max(0, safeNum(bill.subtotalSale)));
  return round2(Math.max(0, safeNum(bill.totalSaleAmount) - safeNum(bill.gstAmountSale)));
}

/** Pre-GST purchase cost of a bill */
export function getBillPreGstPurchase(bill: Partial<Bill>): number {
  if (bill.subtotalCost !== undefined) return round2(Math.max(0, safeNum(bill.subtotalCost)));
  return round2(Math.max(0, safeNum(bill.totalCostAmount) - safeNum(bill.gstAmountCost)));
}

export function getAllocatedSaleTotal(links: SalePurchaseLink[], saleId: string, excludeLinkId?: string): number {
  return round2(
    links
      .filter((l) => l.saleId === saleId && (!excludeLinkId || l.id !== excludeLinkId))
      .reduce((sum, l) => sum + safeNum(l.allocatedSaleAmount), 0)
  );
}

export function getAllocatedPurchaseTotal(links: SalePurchaseLink[], purchaseId: string, excludeLinkId?: string): number {
  return round2(
    links
      .filter((l) => l.purchaseId === purchaseId && (!excludeLinkId || l.id !== excludeLinkId))
      .reduce((sum, l) => sum + safeNum(l.allocatedPurchaseAmount), 0)
  );
}

export function getUnallocatedSaleAmount(bill: Partial<Bill>, links: SalePurchaseLink[], excludeLinkId?: string): number {
  if (!bill.id) return 0;
  return round2(Math.max(0, getBillPreGstSale(bill) - getAllocatedSaleTotal(links, bill.id, excludeLinkId)));
}

export function getUnallocatedPurchaseAmount(bill: Partial<Bill>, links: SalePurchaseLink[], excludeLinkId?: string): number {
  if (!bill.id) return 0;
  return round2(Math.max(0, getBillPreGstPurchase(bill) - getAllocatedPurchaseTotal(links, bill.id, excludeLinkId)));
}

export function createSalePurchaseLink(params: {
  saleId: string;
  purchaseId: string;
  allocatedSaleAmount: number;
  allocatedPurchaseAmount: number;
  notes?: string;
}): SalePurchaseLink {
  return {
    id: `spl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    saleId: params.saleId,
    purchaseId: params.purchaseId,
    allocatedSaleAmount: round2(Math.max(0, safeNum(params.allocatedSaleAmount))),
    allocatedPurchaseAmount: round2(Math.max(0, safeNum(params.allocatedPurchaseAmount))),
    notes: (params.notes || '').trim(),
    linkedAt: formatNowDDMMYYYYHHMM(),
  };
}

export function upsertSalePurchaseLink(existingLinks: SalePurchaseLink[], nextLink: SalePurchaseLink): SalePurchaseLink[] {
  const idx = existingLinks.findIndex((l) => l.id === nextLink.id);
  const updated =
    idx >= 0
      ? existingLinks.map((l, i) => (i === idx ? nextLink : l))
      : [nextLink, ...existingLinks];
  saveSalePurchaseLinks(updated);
  return updated;
}

export function removeSalePurchaseLink(existingLinks: SalePurchaseLink[], linkId: string): SalePurchaseLink[] {
  const updated = existingLinks.filter((l) => l.id !== linkId);
  saveSalePurchaseLinks(updated);
  return updated;
}
