import type { Bill } from '../types';
import { isPurePurchaseBill, isNonGstVaultBill } from './formatters';

export type BillSeriesId = 'series_1' | 'series_2' | 'series_3';

export interface SeriesConfigEntry {
  prefix: string;
  lastUsed: string;
  nextSeq: number;
  padLength: number;
  updatedAt?: string;
}

export type SeriesStore = Record<BillSeriesId, SeriesConfigEntry>;

export interface SeriesTrackerInfo {
  id: BillSeriesId;
  shortLabel: string;
  label: string;
  docLabel: string;
  description: string;
  prefix: string;
  lastUsed: string;
  nextSeq: number;
  padLength: number;
  nextAuto: string;
  billCount: number;
}

export const SERIES_STORE_KEY = 'jainam_series_counters_v1';
export const SERIES_UPDATED_EVENT = 'jainam-series-updated';

export const SERIES_META: Record<
  BillSeriesId,
  { shortLabel: string; label: string; docLabel: string; defaultPrefix: string; description: string }
> = {
  series_1: {
    shortLabel: 'Series 1 (GST)',
    label: 'Series 1 · With GST',
    docLabel: 'Tax Invoice #',
    defaultPrefix: 'JP-2627-',
    description: 'Tax Invoice ledger & numbering',
  },
  series_2: {
    shortLabel: 'Series 2 (Estimate)',
    label: 'Series 2 · Without GST',
    docLabel: 'Estimate #',
    defaultPrefix: 'EST-',
    description: 'Stealth Vault / Non-GST Estimate ledger',
  },
  series_3: {
    shortLabel: 'Series 3 (Default)',
    label: 'Series 3 · Default Sales',
    docLabel: 'Document #',
    defaultPrefix: 'DOC-',
    description: 'Unified sales document numbering & tracking',
  },
};

const DEFAULT_STORE: SeriesStore = {
  series_1: { prefix: 'JP-2627-', lastUsed: '', nextSeq: 1, padLength: 3 },
  series_2: { prefix: 'EST-', lastUsed: '', nextSeq: 1, padLength: 3 },
  series_3: { prefix: 'DOC-', lastUsed: '', nextSeq: 1, padLength: 3 },
};

/** Parse any document number ending in digits (e.g. "JP-2627-142" -> prefix "JP-2627-", seq 142, pad 3). */
export function extractPrefixAndSeq(
  docNumber: string
): { prefix: string; seq: number; padLength: number } | null {
  const trimmed = String(docNumber || '').trim();
  const match = trimmed.match(/^(.*?)(\d+)$/);
  if (!match) return null;
  const prefix = match[1];
  const digits = match[2];
  const seq = parseInt(digits, 10);
  if (isNaN(seq) || seq < 0) return null;
  return {
    prefix,
    seq,
    padLength: Math.max(digits.length, 3),
  };
}

export function formatSeqNumber(prefix: string, seq: number, padLength: number = 3): string {
  const safeSeq = Math.max(1, Math.floor(seq || 1));
  return `${prefix}${String(safeSeq).padStart(Math.max(1, padLength), '0')}`;
}

export function loadSeriesStore(): SeriesStore {
  if (typeof window === 'undefined') return { ...DEFAULT_STORE };
  try {
    const raw = localStorage.getItem(SERIES_STORE_KEY);
    if (!raw) return { ...DEFAULT_STORE };
    const parsed = JSON.parse(raw);
    return {
      series_1: { ...DEFAULT_STORE.series_1, ...(parsed?.series_1 || {}) },
      series_2: { ...DEFAULT_STORE.series_2, ...(parsed?.series_2 || {}) },
      series_3: { ...DEFAULT_STORE.series_3, ...(parsed?.series_3 || {}) },
    };
  } catch {
    return { ...DEFAULT_STORE };
  }
}

export function saveSeriesStore(store: SeriesStore): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SERIES_STORE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent(SERIES_UPDATED_EVENT, { detail: store }));
  } catch {
    // ignore storage quota errors
  }
}

/** Classify any Bill into Series 1, Series 2, or Series 3. */
export function getBillSeriesId(bill: Partial<Bill>): BillSeriesId {
  if (bill.billSeries === 'series_1' || bill.billSeries === 'series_2' || bill.billSeries === 'series_3') {
    return bill.billSeries;
  }
  if (isNonGstVaultBill(bill)) {
    return 'series_2';
  }
  return 'series_1';
}

/** True when a bill is strictly Series 2 / Non-GST Estimate. */
export function isSeries2EstimateBill(bill: Partial<Bill>): boolean {
  if (bill.billSeries === 'series_2') return true;
  if (bill.billSeries === 'series_1') return false;
  if (bill.billSeries === 'series_3') return bill.customerTaxType === 'non_gst';
  return bill.customerTaxType === 'non_gst' || (bill as any).billType === 'non_gst' || bill.isNonGstVault === true;
}

/**
 * Update a series counter immediately after saving or manually overriding a document number.
 * e.g. saving "JP-2627-142" sets nextSeq to 143 ("JP-2627-143").
 */
export function recordManualSeriesNumber(series: BillSeriesId, docNumber: string): SeriesStore {
  const store = loadSeriesStore();
  const trimmed = String(docNumber || '').trim();
  if (!trimmed) return store;

  const parsed = extractPrefixAndSeq(trimmed);
  if (parsed) {
    store[series] = {
      prefix: parsed.prefix || SERIES_META[series].defaultPrefix,
      lastUsed: trimmed,
      nextSeq: parsed.seq + 1,
      padLength: parsed.padLength,
      updatedAt: new Date().toISOString(),
    };
  } else {
    store[series] = {
      ...store[series],
      lastUsed: trimmed,
      updatedAt: new Date().toISOString(),
    };
  }
  saveSeriesStore(store);
  return store;
}

/** Directly update a series' prefix and/or next counter from Settings. */
export function updateSeriesConfig(
  series: BillSeriesId,
  patch: Partial<Pick<SeriesConfigEntry, 'prefix' | 'nextSeq' | 'padLength'>>
): SeriesStore {
  const store = loadSeriesStore();
  const curr = store[series];
  store[series] = {
    ...curr,
    prefix: patch.prefix !== undefined ? patch.prefix : curr.prefix,
    nextSeq: patch.nextSeq !== undefined ? Math.max(1, Math.floor(patch.nextSeq)) : curr.nextSeq,
    padLength: patch.padLength !== undefined ? Math.max(1, Math.floor(patch.padLength)) : curr.padLength,
    updatedAt: new Date().toISOString(),
  };
  saveSeriesStore(store);
  return store;
}

/**
 * Compute live tracker info for all 3 series by merging persisted manual overrides
 * with existing saved sales bills (Purchase Bills never affect sales series).
 */
export function getSeriesTrackerSnapshot(
  existingBills: Partial<Bill>[] = []
): Record<BillSeriesId, SeriesTrackerInfo> {
  const store = loadSeriesStore();

  const stats: Record<
    BillSeriesId,
    { maxSeq: number; maxPad: number; latestDoc: string; latestTime: number; count: number }
  > = {
    series_1: { maxSeq: 0, maxPad: store.series_1.padLength || 3, latestDoc: '', latestTime: 0, count: 0 },
    series_2: { maxSeq: 0, maxPad: store.series_2.padLength || 3, latestDoc: '', latestTime: 0, count: 0 },
    series_3: { maxSeq: 0, maxPad: store.series_3.padLength || 3, latestDoc: '', latestTime: 0, count: 0 },
  };

  for (const b of existingBills) {
    if (isPurePurchaseBill(b)) continue;
    const sId = getBillSeriesId(b);
    const bucket = stats[sId];
    bucket.count += 1;

    const num = String(b.billNumber || '').trim();
    if (!num) continue;

    const parsed = extractPrefixAndSeq(num);
    if (parsed && parsed.seq >= bucket.maxSeq) {
      bucket.maxSeq = parsed.seq;
      bucket.maxPad = Math.max(bucket.maxPad, parsed.padLength);
      bucket.latestDoc = num;
    } else if (!bucket.latestDoc) {
      bucket.latestDoc = num;
    }

    const t = b.date ? new Date(b.date).getTime() : 0;
    if (!isNaN(t) && t >= bucket.latestTime) {
      bucket.latestTime = t;
    }
  }

  const buildEntry = (id: BillSeriesId): SeriesTrackerInfo => {
    const cfg = store[id];
    const st = stats[id];
    const effectiveNextSeq = Math.max(cfg.nextSeq || 1, st.maxSeq + 1);
    const effectivePad = Math.max(cfg.padLength || 3, st.maxPad || 3);
    const effectivePrefix = cfg.prefix || SERIES_META[id].defaultPrefix;
    const lastUsed = cfg.lastUsed || st.latestDoc || '—';

    return {
      id,
      shortLabel: SERIES_META[id].shortLabel,
      label: SERIES_META[id].label,
      docLabel: SERIES_META[id].docLabel,
      description: SERIES_META[id].description,
      prefix: effectivePrefix,
      lastUsed,
      nextSeq: effectiveNextSeq,
      padLength: effectivePad,
      nextAuto: formatSeqNumber(effectivePrefix, effectiveNextSeq, effectivePad),
      billCount: st.count,
    };
  };

  return {
    series_1: buildEntry('series_1'),
    series_2: buildEntry('series_2'),
    series_3: buildEntry('series_3'),
  };
}

/** Check if a document number already exists inside the same series (case-insensitive). */
export function checkSeriesDuplicate(
  series: BillSeriesId,
  docNumber: string,
  existingBills: Partial<Bill>[] = [],
  excludeBillId?: string
): boolean {
  const normalized = String(docNumber || '').trim().toLowerCase();
  if (!normalized) return false;
  return existingBills.some((b) => {
    if (excludeBillId && b.id === excludeBillId) return false;
    if (isPurePurchaseBill(b)) return false;
    if (getBillSeriesId(b) !== series) return false;
    return String(b.billNumber || '').trim().toLowerCase() === normalized;
  });
}

/** Get today's date in ISO YYYY-MM-DD (local timezone). */
export function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Format ISO YYYY-MM-DD -> DD-MM-YYYY. */
export function formatDateDDMMYYYY(isoOrDate?: string): string {
  if (!isoOrDate) return '';
  const trimmed = isoOrDate.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }
  const ddmmyyyy = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (ddmmyyyy) {
    return `${ddmmyyyy[1]}-${ddmmyyyy[2]}-${ddmmyyyy[3]}`;
  }
  const d = new Date(trimmed);
  if (isNaN(d.getTime())) return trimmed;
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
}

/** Parse DD-MM-YYYY (or DD/MM/YYYY) -> ISO YYYY-MM-DD. Returns null if incomplete/invalid. */
export function parseDDMMYYYYToIso(val: string): string | null {
  const trimmed = String(val || '').trim();
  const match = trimmed.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (!match) return null;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const year = parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1990 || year > 2100) return null;
  const check = new Date(year, month - 1, day);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
