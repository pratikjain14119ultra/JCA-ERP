import { ExtractedBillData, Party, CatalogProduct } from '../types';
import { extractBillDataFromSource, enhanceWithMasterParties, enhanceWithCatalogSpecs, extractInvoiceFromText, createBlankExtractedBill } from './billExtractorEngine';
import * as XLSX from 'xlsx';

export type DocumentQueueStatus = 'queued' | 'processing' | 'verified' | 'skipped';

export interface DocumentQueueItem {
  id: string;
  file?: File;
  fileName: string;
  fileSize: number;
  fileType: string; // e.g. 'application/pdf', 'image/png', 'image/jpeg', 'text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  previewUrl?: string;
  csvData?: {
    headers: string[];
    rows: string[][];
  };
  status: DocumentQueueStatus;
  extractedData?: ExtractedBillData;
  rawText?: string;
  error?: string;
  addedAt: string;
  verifiedAt?: string;
  savedBillId?: string;
}

export interface QueueProgressSummary {
  total: number;
  remaining: number;
  verified: number;
  skipped: number;
  activeNumber: number;
  percentComplete: number;
}

export const BULK_QUEUE_STORAGE_KEY = 'jp_bulk_queue_session';

/**
 * Creates queue items from 100+ dropped files without running heavy OCR upfront.
 * This is the critical performance safeguard to prevent browser tab crashes.
 */
export function ingestBatchFiles(files: File[] | FileList): DocumentQueueItem[] {
  const fileArray = Array.from(files);
  const now = new Date().toISOString();

  return fileArray.map((file, idx) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    let previewUrl: string | undefined = undefined;

    // Use lightweight ObjectURL instead of heavy DataURL to conserve RAM across 100+ files
    if (file.type.startsWith('image/') || file.type === 'application/pdf' || ext === 'pdf' || ext === 'png' || ext === 'jpg' || ext === 'jpeg') {
      try {
        previewUrl = URL.createObjectURL(file);
      } catch (e) {
        console.warn('[DocumentBatchManager] Could not create object URL for file:', file.name, e);
      }
    }

    return {
      id: `doc-queue-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}`,
      file,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || getMimeTypeFromExt(ext),
      previewUrl,
      status: 'queued',
      addedAt: now,
    };
  });
}

function getMimeTypeFromExt(ext: string): string {
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'csv':
      return 'text/csv';
    case 'xlsx':
    case 'xls':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    default:
      return 'application/octet-stream';
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Parses CSV / XLSX files into table preview and extracted bill fields
 */
export async function parseSpreadsheetDocument(
  file: File,
  parties: Party[] = [],
  catalog: CatalogProduct[] = [],
  hintType: 'sales_bill' | 'purchase_bill' = 'purchase_bill'
): Promise<{ csvData?: { headers: string[]; rows: string[][] }; extracted: ExtractedBillData }> {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'csv') {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const rows = lines.map((line) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, '')));
    const headers = rows[0] || [];
    const dataRows = rows.slice(1, 20);

    const extracted = extractInvoiceFromText(text, hintType, file.name);
    enhanceWithMasterParties(extracted, parties);
    enhanceWithCatalogSpecs(extracted, catalog);

    return {
      csvData: { headers, rows: dataRows },
      extracted,
    };
  } else {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0] || 'Sheet1';
    const worksheet = workbook.Sheets[sheetName];
    const rawRows: string[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as string[][];

    const headers = (rawRows[0] || []).map((h) => String(h || ''));
    const dataRows = rawRows.slice(1, 25).map((r) => r.map((c) => String(c ?? '')));

    const fullText = rawRows.map((r) => r.join(' ')).join('\n');
    const extracted = extractInvoiceFromText(fullText, hintType, file.name);
    enhanceWithMasterParties(extracted, parties);
    enhanceWithCatalogSpecs(extracted, catalog);

    return {
      csvData: { headers, rows: dataRows },
      extracted,
    };
  }
}

/**
 * Safe Single-Document Extraction Engine.
 * Extracts ONLY the specified document.
 */
export async function extractSingleQueueItem(
  item: DocumentQueueItem,
  parties: Party[] = [],
  catalog: CatalogProduct[] = [],
  hintType: 'sales_bill' | 'purchase_bill' = 'sales_bill'
): Promise<DocumentQueueItem> {
  // If already extracted, return as is
  if (item.extractedData && item.status !== 'processing') {
    return item;
  }

  const ext = item.fileName.split('.').pop()?.toLowerCase() || '';

  try {
    if (ext === 'csv' || ext === 'xlsx' || ext === 'xls') {
      if (item.file) {
        const { csvData, extracted } = await parseSpreadsheetDocument(item.file, parties, catalog, hintType);
        return {
          ...item,
          csvData,
          extractedData: extracted,
          rawText: extracted.rawExtractedText,
          status: item.status === 'skipped' ? 'skipped' : 'queued',
        };
      }
    }

    // For PDF or Images:
    if (item.file) {
      let imageBase64: string | undefined = undefined;
      try {
        imageBase64 = await readFileAsDataUrl(item.file);
      } catch (e) {
        console.warn('[DocumentBatchManager] Could not read file as data URL:', e);
      }

      const extracted = await extractBillDataFromSource({
        imageBase64,
        mimeType: item.fileType || 'image/jpeg',
        docTypeHint: hintType,
        fileName: item.fileName,
        existingParties: parties,
        existingCatalog: catalog,
      });

      enhanceWithMasterParties(extracted, parties);
      enhanceWithCatalogSpecs(extracted, catalog);

      return {
        ...item,
        extractedData: extracted,
        rawText: extracted.rawExtractedText,
        status: item.status === 'skipped' ? 'skipped' : 'queued',
      };
    }

    // No raw File available (e.g. resumed session) — return clean blank form without guessing from filename
    const blank = createBlankExtractedBill({
      docTypeHint: hintType,
      fileName: item.fileName,
      fileType: item.fileType,
      ocrError: 'Source file not attached. Please fill invoice fields manually.',
    });
    return {
      ...item,
      extractedData: blank,
      status: item.status === 'skipped' ? 'skipped' : 'queued',
    };
  } catch (err: any) {
    console.error(`[DocumentBatchManager] Extraction failed for ${item.fileName}:`, err);
    const blank = createBlankExtractedBill({
      docTypeHint: hintType,
      fileName: item.fileName,
      fileType: item.fileType,
      ocrError: err?.message || 'Auto-extraction failed. Please fill fields manually.',
    });
    return {
      ...item,
      extractedData: blank,
      error: err?.message || 'Auto-extraction failed. Please verify fields manually.',
      status: item.status === 'skipped' ? 'skipped' : 'queued',
    };
  }
}

/**
 * Performance Safeguard Pipeline:
 * 1. Ensures the active document is extracted.
 * 2. Pre-buffers the immediate NEXT document in the background (index + 1).
 * 3. Never processes documents at index + 2 and beyond, preventing tab crashes on 100+ files.
 */
export async function processActiveAndPrebufferNext(
  items: DocumentQueueItem[],
  currentIndex: number,
  parties: Party[] = [],
  catalog: CatalogProduct[] = [],
  hintType: 'sales_bill' | 'purchase_bill' = 'sales_bill',
  onItemUpdated: (updatedItem: DocumentQueueItem) => void
): Promise<void> {
  if (currentIndex < 0 || currentIndex >= items.length) return;

  const activeItem = items[currentIndex];

  // 1. Process active document if not yet extracted
  if (!activeItem.extractedData) {
    onItemUpdated({ ...activeItem, status: 'processing' });
    const processedActive = await extractSingleQueueItem(activeItem, parties, catalog, hintType);
    onItemUpdated(processedActive);
  }

  // 2. Pre-buffer the immediate next document (index + 1) in the background with low priority
  const nextIndex = currentIndex + 1;
  if (nextIndex < items.length) {
    const nextItem = items[nextIndex];
    if (!nextItem.extractedData && nextItem.status === 'queued') {
      // Background idle pre-buffer
      setTimeout(async () => {
        try {
          const processedNext = await extractSingleQueueItem(nextItem, parties, catalog, hintType);
          onItemUpdated(processedNext);
        } catch (e) {
          console.warn('[DocumentBatchManager] Next item prebuffer error (non-fatal):', e);
        }
      }, 100);
    }
  }
}

/**
 * Reorders queue: Moves tricky or unreadable document to the very end of the queue.
 * Operator does not get blocked on tough documents.
 */
export function skipDocumentToEnd(
  items: DocumentQueueItem[],
  activeId: string
): { updatedItems: DocumentQueueItem[]; nextActiveIndex: number } {
  const index = items.findIndex((it) => it.id === activeId);
  if (index === -1) return { updatedItems: items, nextActiveIndex: 0 };

  const target = { ...items[index], status: 'skipped' as DocumentQueueStatus };
  const filtered = items.filter((_, idx) => idx !== index);
  const updatedItems = [...filtered, target];

  // The next active index stays at the same position (which is now occupied by the next bill),
  // or wraps to 0 if at the end.
  const nextActiveIndex = Math.min(index, updatedItems.length - 1);

  return { updatedItems, nextActiveIndex };
}

/**
 * Computes queue counters and progress
 */
export function getQueueProgressSummary(
  items: DocumentQueueItem[],
  currentIndex: number
): QueueProgressSummary {
  const total = items.length;
  if (total === 0) {
    return { total: 0, remaining: 0, verified: 0, skipped: 0, activeNumber: 0, percentComplete: 0 };
  }

  const verified = items.filter((it) => it.status === 'verified').length;
  const skipped = items.filter((it) => it.status === 'skipped').length;
  const remaining = total - verified;
  const activeNumber = Math.min(currentIndex + 1, total);
  const percentComplete = Math.round((verified / total) * 100);

  return {
    total,
    remaining,
    verified,
    skipped,
    activeNumber,
    percentComplete,
  };
}

/**
 * Session Persistence:
 * Stores queue state into localStorage / sessionStorage so operators can take a break
 * or resume after accidental reload without losing progress.
 */
export function saveQueueSession(
  items: DocumentQueueItem[],
  currentIndex: number,
  sessionName: string = 'Bulk Verification Queue'
): boolean {
  try {
    // Only serialize lightweight metadata & extracted data to keep within storage limits
    const serializableItems = items.map((it) => ({
      id: it.id,
      fileName: it.fileName,
      fileSize: it.fileSize,
      fileType: it.fileType,
      status: it.status,
      extractedData: it.extractedData,
      rawText: it.rawText?.substring(0, 1000), // truncate raw text to save space
      error: it.error,
      addedAt: it.addedAt,
      verifiedAt: it.verifiedAt,
      savedBillId: it.savedBillId,
      csvData: it.csvData,
    }));

    const payload = {
      sessionName,
      currentIndex,
      savedAt: new Date().toISOString(),
      items: serializableItems,
    };

    localStorage.setItem(BULK_QUEUE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch (err) {
    console.error('[DocumentBatchManager] Failed to save session to localStorage:', err);
    return false;
  }
}

/**
 * Checks if an active unverified queue session exists in storage
 */
export function hasSavedQueueSession(): boolean {
  try {
    const raw = localStorage.getItem(BULK_QUEUE_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) return false;
    // Check if there are any remaining unverified items
    return parsed.items.some((it: any) => it.status === 'queued' || it.status === 'skipped');
  } catch {
    return false;
  }
}

/**
 * Loads saved queue session from storage
 */
export function loadSavedQueueSession(): {
  items: DocumentQueueItem[];
  currentIndex: number;
  savedAt: string;
} | null {
  try {
    const raw = localStorage.getItem(BULK_QUEUE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.items)) return null;

    const items: DocumentQueueItem[] = parsed.items.map((it: any) => ({
      ...it,
      file: undefined, // File handles cannot be restored from localStorage
    }));

    return {
      items,
      currentIndex: parsed.currentIndex || 0,
      savedAt: parsed.savedAt || new Date().toISOString(),
    };
  } catch (err) {
    console.error('[DocumentBatchManager] Failed to load saved session:', err);
    return null;
  }
}

/**
 * Clears saved queue session
 */
export function clearSavedQueueSession(): void {
  try {
    localStorage.removeItem(BULK_QUEUE_STORAGE_KEY);
  } catch (e) {
    console.warn('[DocumentBatchManager] Could not remove session key:', e);
  }
}

export const clearQueueSession = clearSavedQueueSession;

/**
 * Memory Leak Safeguard: Releases ObjectURL blob references when an item is verified, cleared, or unmounted
 */
export function revokeItemObjectUrl(item?: Pick<DocumentQueueItem, 'previewUrl'> | null): void {
  if (!item?.previewUrl) return;
  if (item.previewUrl.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(item.previewUrl);
    } catch {
      // Ignore already-revoked or invalid blob URLs
    }
  }
}

export function revokeQueueObjectUrls(items: Array<Pick<DocumentQueueItem, 'previewUrl'>>): void {
  for (const item of items) {
    revokeItemObjectUrl(item);
  }
}

