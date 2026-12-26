import { ExtractedBillData, ExtractedBillItem, Bill, Party, CatalogProduct, TaxType, UnitType } from '../types';

export const GEMINI_API_KEY_STORAGE_KEY = 'jainam_gemini_api_key';
export const COMPANY_STATE_CODE = '24'; // Gujarat (Jainam ERP / JCA Services)
export const MISSING_OCR_KEY_MESSAGE =
  'AI OCR key not set — add your Gemini API Key in Settings for instant auto-reading, or fill fields manually.';

export const INDIAN_STATE_CODES: Record<string, string> = {
  '01': 'Jammu & Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '25': 'Daman & Diu',
  '26': 'Dadra & Nagar Haveli and Daman & Diu',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman & Nicobar',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
};

export function getStoredGeminiApiKey(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    return (window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const trimmed = key.trim();
    if (trimmed) {
      window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Normalizes an Indian date string (DD-MM-YYYY, DD/MM/YYYY, YYYY-MM-DD) to YYYY-MM-DD
 */
export function normalizeDateToIso(dateStr?: string): string {
  if (!dateStr || !String(dateStr).trim()) return '';
  const cleaned = String(dateStr).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) {
    return cleaned;
  }

  const dmyMatch = cleaned.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    let year = dmyMatch[3];
    if (year.length === 2) year = `20${year}`;
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(cleaned);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }

  return '';
}

/**
 * Computes due date YYYY-MM-DD from invoiceDate + paymentTermsDays
 */
export function computeDueDateFromTerms(invoiceDateIso: string, paymentTermsDays?: number): string {
  const base = invoiceDateIso && /^\d{4}-\d{2}-\d{2}$/.test(invoiceDateIso)
    ? new Date(`${invoiceDateIso}T00:00:00`)
    : new Date();
  if (isNaN(base.getTime())) return '';
  const days = typeof paymentTermsDays === 'number' && paymentTermsDays > 0 ? paymentTermsDays : 15;
  base.setDate(base.getDate() + days);
  return base.toISOString().split('T')[0];
}

/**
 * Extracts and cleans Indian GSTIN (15-digit alphanumeric)
 */
export function extractGstin(text: string): string | undefined {
  const gstRegex = /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}\b/i;
  const match = String(text || '').match(gstRegex);
  return match ? match[0].toUpperCase() : undefined;
}

export function isValidGstin(gstin?: string): boolean {
  if (!gstin) return false;
  return /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(gstin.trim());
}

/**
 * Normalizes a party name for fallback matching (Non-GST / minor punctuation differences)
 */
export function normalizePartyName(name?: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/\b(m\/s|messrs|pvt|private|ltd|limited|llp|inc|co|company)\b\.?/gi, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Strict Party Auto-Match:
 * 1. Exact GSTIN match first (highest priority, even if name spelling differs).
 * 2. Normalized name fallback when no GSTIN match exists.
 */
export function findMatchingParty(
  parties: Party[],
  gstin?: string,
  name?: string,
  _roleHint?: 'customer' | 'manufacturer'
): { party: Party | null; matchType: 'gstin' | 'name' | 'none' } {
  if (!parties || parties.length === 0) return { party: null, matchType: 'none' };

  const cleanGst = (gstin || '').trim().toUpperCase();
  if (cleanGst && isValidGstin(cleanGst)) {
    const byGst = parties.find((p) => (p.gstin || '').trim().toUpperCase() === cleanGst);
    if (byGst) return { party: byGst, matchType: 'gstin' };
  }

  const normInput = normalizePartyName(name);
  if (normInput.length >= 3) {
    const byName = parties.find((p) => normalizePartyName(p.name) === normInput);
    if (byName) return { party: byName, matchType: 'name' };
  }

  return { party: null, matchType: 'none' };
}

/**
 * Detects whether an invoice should use IGST (inter-state) or CGST+SGST (intra-state)
 * compared against Gujarat state code (24).
 */
export function detectGstTaxMode(
  vendorOrPartyGstin?: string,
  explicitStateCode?: string,
  companyStateCode: string = COMPANY_STATE_CODE
): 'intra' | 'inter' {
  const stateCode = (
    (vendorOrPartyGstin && vendorOrPartyGstin.trim().length >= 2 ? vendorOrPartyGstin.trim().slice(0, 2) : '') ||
    (explicitStateCode || '').trim().slice(0, 2)
  );
  if (!/^\d{2}$/.test(stateCode)) return 'intra';
  return stateCode !== companyStateCode ? 'inter' : 'intra';
}

/**
 * Extracts packaging dimensions and materials when visibly present in text
 */
export function parsePackagingSpecs(text: string): {
  bagSize?: string;
  micronGauge?: string;
  materialType?: string;
} {
  const result: { bagSize?: string; micronGauge?: string; materialType?: string } = {};

  const sizeMatch = text.match(/\b(\d{1,3}\s*[xX*]\s*\d{1,3}(?:\s*[xX*]\s*\d{1,4})?)\b/);
  if (sizeMatch) {
    result.bagSize = sizeMatch[1].replace(/\s+/g, '').toLowerCase();
  }

  const gaugeMatch = text.match(/\b(\d{2,4})\s*(?:micron|gauge|mic|g)\b/i);
  if (gaugeMatch) {
    result.micronGauge = `${gaugeMatch[1]} Micron`;
  }

  if (/\b(?:hm|hdpe)\b/i.test(text)) {
    result.materialType = 'HM';
  } else if (/\b(?:ld|ldpe)\b/i.test(text)) {
    result.materialType = 'LD';
  } else if (/\b(?:pp|bopp)\b/i.test(text)) {
    result.materialType = 'PP';
  } else if (/\b(?:pouch|laminated|2l)\b/i.test(text)) {
    result.materialType = '2L - Pouch';
  }

  return result;
}

/**
 * Returns a completely clean blank ExtractedBillData with zero fabricated placeholders.
 */
export function createBlankExtractedBill(options: {
  docTypeHint?: 'sales_bill' | 'purchase_bill';
  fileName?: string;
  previewUrl?: string;
  fileType?: string;
  ocrKeyMissing?: boolean;
  ocrError?: string;
}): ExtractedBillData {
  const today = new Date().toISOString().split('T')[0];
  return {
    id: `ext-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    documentType: options.docTypeHint || 'purchase_bill',
    billNumber: '',
    masterRefNo: '',
    date: today,
    dueDate: computeDueDateFromTerms(today, 15),
    paymentTermsDays: 0,
    taxType: 'gst',
    isGstBill: undefined,
    taxableValue: 0,
    cgstAmount: 0,
    sgstAmount: 0,
    igstAmount: 0,
    roundOff: 0,
    grandTotal: 0,
    customerName: '',
    customerGstin: '',
    customerStateCode: '',
    customerCity: '',
    customerAddress: '',
    customerPhone: '',
    buyerGstin: '',
    buyerStateCode: '',
    manufacturerName: '',
    manufacturerGstin: '',
    manufacturerStateCode: '',
    manufacturerCity: '',
    manufacturerAddress: '',
    manufacturerPhone: '',
    vendorBankAccount: '',
    vendorIfsc: '',
    transportName: '',
    lrNumber: '',
    vehicleNumber: '',
    items: [],
    subtotalSale: 0,
    gstAmountSale: 0,
    totalSaleAmount: 0,
    subtotalCost: 0,
    gstAmountCost: 0,
    totalCostAmount: 0,
    netProfit: 0,
    profitMarginPercent: 0,
    confidenceScore: 0,
    sourceFileName: options.fileName,
    previewUrl: options.previewUrl,
    fileType: options.fileType,
    extractedAt: new Date().toISOString(),
    extractionEngine: 'manual',
    ocrKeyMissing: options.ocrKeyMissing,
    ocrError: options.ocrError,
    validationWarnings: options.ocrKeyMissing ? [MISSING_OCR_KEY_MESSAGE] : options.ocrError ? [options.ocrError] : [],
  };
}

/**
 * Clean CSV / structured text extractor with ZERO filename garbage fallbacks.
 * Never invents bill numbers, cities ("Surat"), names ("Balaji Packaging"), or fake quantities/rates.
 */
export function extractInvoiceFromText(
  rawText: string,
  hintType: 'sales_bill' | 'purchase_bill' = 'purchase_bill',
  fileName: string = ''
): ExtractedBillData {
  const text = String(rawText || '').trim();
  if (!text) {
    return createBlankExtractedBill({
      docTypeHint: hintType,
      fileName,
      ocrKeyMissing: !getStoredGeminiApiKey(),
    });
  }

  const gstin = extractGstin(text) || '';
  const invMatch = text.match(/(?:invoice|tax\s*inv|bill|inv)\s*(?:no|num|number|#)\s*[:.-]\s*([A-Z0-9][A-Z0-9/-]{1,30})/i);
  const billNumber = invMatch ? invMatch[1].trim() : '';

  const dateMatch = text.match(/(?:invoice\s*date|bill\s*date|dated|date|dt)\s*[:.-]\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}|\d{4}-\d{2}-\d{2})/i);
  const invoiceDate = dateMatch ? normalizeDateToIso(dateMatch[1]) : new Date().toISOString().split('T')[0];

  const termsMatch = text.match(/payment\s*(?:terms)?\s*[:–-]?\s*(\d{1,3})\s*days?/i);
  const paymentTermsDays = termsMatch ? parseInt(termsMatch[1], 10) : 0;
  const dueDate = computeDueDateFromTerms(invoiceDate, paymentTermsDays || 15);

  const hasTaxWord = /\b(cgst|sgst|igst|gstin)\b/i.test(text);
  const isGst = Boolean(gstin || hasTaxWord);

  return {
    ...createBlankExtractedBill({ docTypeHint: hintType, fileName }),
    billNumber,
    date: invoiceDate,
    dueDate,
    paymentTermsDays,
    taxType: isGst ? 'gst' : 'non_gst',
    isGstBill: isGst,
    customerGstin: hintType === 'sales_bill' ? gstin : '',
    manufacturerGstin: hintType === 'purchase_bill' ? gstin : '',
    manufacturerStateCode: hintType === 'purchase_bill' && gstin ? gstin.slice(0, 2) : '',
    rawExtractedText: text.slice(0, 4000),
    extractionEngine: 'local-ocr-rule',
    confidenceScore: gstin || billNumber ? 0.55 : 0.2,
  };
}

/**
 * Maps raw Gemini Vision OCR JSON payload strictly to ExtractedBillData
 */
function mapGeminiOcrPayloadToExtracted(
  ocr: any,
  options: {
    docTypeHint: 'sales_bill' | 'purchase_bill';
    fileName?: string;
    previewUrl?: string;
    fileType?: string;
  }
): ExtractedBillData {
  const docType: 'sales_bill' | 'purchase_bill' =
    ocr.documentType === 'sales_bill' || ocr.documentType === 'purchase_bill'
      ? ocr.documentType
      : options.docTypeHint;

  const isPurchase = docType === 'purchase_bill';
  const invoiceNumber = String(ocr.invoiceNumber || ocr.billNumber || '').trim();
  const invoiceDate = normalizeDateToIso(ocr.invoiceDate || ocr.date) || new Date().toISOString().split('T')[0];
  const paymentTermsDays = Number(ocr.paymentTermsDays || 0) || 0;
  const dueDate = normalizeDateToIso(ocr.dueDate) || computeDueDateFromTerms(invoiceDate, paymentTermsDays || 15);

  const vendorName = String(ocr.vendorName || ocr.manufacturerName || '').trim();
  const vendorGstin = String(ocr.vendorGstin || ocr.manufacturerGstin || '').trim().toUpperCase();
  const vendorStateCode =
    String(ocr.vendorStateCode || '').trim() ||
    (vendorGstin.length >= 2 ? vendorGstin.slice(0, 2) : '');
  const vendorCity = String(ocr.vendorCity || ocr.manufacturerCity || '').trim();
  const vendorAddress = String(ocr.vendorAddress || ocr.manufacturerAddress || '').trim();
  const vendorPhone = String(ocr.vendorPhone || ocr.manufacturerPhone || '').trim();
  const vendorBankAccount = String(ocr.vendorBankAccount || '').trim();
  const vendorIfsc = String(ocr.vendorIfsc || '').trim().toUpperCase();

  const buyerName = String(ocr.buyerName || ocr.customerName || '').trim();
  const buyerGstin = String(ocr.buyerGstin || ocr.customerGstin || '').trim().toUpperCase();
  const buyerStateCode =
    String(ocr.buyerStateCode || '').trim() ||
    (buyerGstin.length >= 2 ? buyerGstin.slice(0, 2) : '');

  const rawItems: any[] = Array.isArray(ocr.lineItems)
    ? ocr.lineItems
    : Array.isArray(ocr.items)
    ? ocr.items
    : [];

  const items: ExtractedBillItem[] = rawItems.map((it, idx) => {
    const qty = Number(it.qty ?? (isPurchase ? it.buyQty : it.sellQty) ?? 0) || 0;
    const rate = Number(it.rate ?? (isPurchase ? it.buyRate : it.sellRate) ?? 0) || 0;
    const amount = Number(it.amount ?? (isPurchase ? it.buyAmount : it.sellAmount) ?? qty * rate) || 0;
    const unitRaw = String(it.unit || (isPurchase ? it.buyUnit : it.sellUnit) || 'kg').trim().toLowerCase();
    const mappedUnit: UnitType = unitRaw.includes('pc') || unitRaw.includes('no') ? 'pcs' : 'kg';
    const specs = parsePackagingSpecs(String(it.description || ''));

    return {
      id: `item-${Date.now()}-${idx}`,
      description: String(it.description || '').trim(),
      hsnSac: String(it.hsnSac || it.hsnCode || '').trim(),
      hsnCode: String(it.hsnSac || it.hsnCode || '').trim(),
      packetsCount: it.packetsCount !== undefined && it.packetsCount !== null ? Number(it.packetsCount) || 0 : 0,
      qty,
      unit: unitRaw || 'kg',
      rate,
      amount: Math.round(amount * 100) / 100,
      bagSize: specs.bagSize,
      micronGauge: specs.micronGauge,
      materialType: specs.materialType,
      buyUnit: mappedUnit,
      sellUnit: mappedUnit,
      buyQty: isPurchase ? qty : 0,
      sellQty: isPurchase ? 0 : qty,
      conversionFactor: 1,
      buyRate: isPurchase ? rate : 0,
      buyAmount: isPurchase ? Math.round(amount * 100) / 100 : 0,
      sellRate: isPurchase ? 0 : rate,
      sellAmount: isPurchase ? 0 : Math.round(amount * 100) / 100,
    };
  });

  const computedItemsSum = Math.round(items.reduce((s, it) => s + (it.amount || 0), 0) * 100) / 100;
  const taxableValue = Number(ocr.taxableValue ?? 0) || computedItemsSum;
  const cgstAmount = Number(ocr.cgstAmount || 0) || 0;
  const sgstAmount = Number(ocr.sgstAmount || 0) || 0;
  const igstAmount = Number(ocr.igstAmount || 0) || 0;
  const totalGst = cgstAmount + sgstAmount + igstAmount;
  const roundOff = Number(ocr.roundOff || 0) || 0;
  const grandTotal = Number(ocr.grandTotal || 0) || Math.round((taxableValue + totalGst + roundOff) * 100) / 100;

  const isGstBill = Boolean(
    ocr.isGstBill ||
      isValidGstin(vendorGstin) ||
      isValidGstin(buyerGstin) ||
      totalGst > 0
  );

  return {
    id: `ext-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    documentType: docType,
    billNumber: invoiceNumber,
    masterRefNo: isPurchase ? invoiceNumber : '',
    date: invoiceDate,
    dueDate,
    paymentTermsDays,
    taxType: isGstBill ? 'gst' : 'non_gst',
    isGstBill,
    taxableValue,
    cgstAmount,
    sgstAmount,
    igstAmount,
    roundOff,
    grandTotal,
    customerName: isPurchase ? '' : buyerName || vendorName,
    customerGstin: isPurchase ? buyerGstin : buyerGstin || vendorGstin,
    customerStateCode: buyerStateCode,
    customerCity: isPurchase ? '' : String(ocr.buyerCity || '').trim(),
    customerAddress: isPurchase ? '' : String(ocr.buyerAddress || '').trim(),
    customerPhone: isPurchase ? '' : String(ocr.buyerPhone || '').trim(),
    buyerGstin,
    buyerStateCode,
    manufacturerName: isPurchase ? vendorName : '',
    manufacturerGstin: isPurchase ? vendorGstin : '',
    manufacturerStateCode: vendorStateCode,
    manufacturerCity: isPurchase ? vendorCity : '',
    manufacturerAddress: isPurchase ? vendorAddress : '',
    manufacturerPhone: isPurchase ? vendorPhone : '',
    vendorBankAccount,
    vendorIfsc,
    transportName: String(ocr.transportName || '').trim(),
    lrNumber: String(ocr.lrNumber || '').trim(),
    vehicleNumber: String(ocr.vehicleNumber || '').trim(),
    items,
    subtotalSale: isPurchase ? 0 : taxableValue,
    gstAmountSale: isPurchase ? 0 : totalGst,
    totalSaleAmount: isPurchase ? 0 : grandTotal,
    subtotalCost: isPurchase ? taxableValue : 0,
    gstAmountCost: isPurchase ? totalGst : 0,
    totalCostAmount: isPurchase ? grandTotal : 0,
    netProfit: 0,
    profitMarginPercent: 0,
    confidenceScore: 0.96,
    sourceFileName: options.fileName,
    previewUrl: options.previewUrl,
    fileType: options.fileType,
    extractedAt: new Date().toISOString(),
    extractionEngine: 'gemini-2.5-flash',
    validationWarnings: [],
  };
}

/**
 * Direct client-side Gemini Vision REST call (used ONLY when running in standalone offline/Electron mode
 * where `/api/extract-bill` Express server is unavailable AND user configured `jainam_gemini_api_key`).
 */
async function callGeminiVisionDirect(
  apiKey: string,
  imageBase64: string,
  mimeType: string,
  docTypeHint: 'sales_bill' | 'purchase_bill'
): Promise<any> {
  let cleanBase64 = imageBase64;
  let cleanMime = mimeType || 'image/jpeg';
  if (cleanBase64.includes(';base64,')) {
    const split = cleanBase64.split(';base64,');
    cleanMime = split[0].replace('data:', '') || cleanMime;
    cleanBase64 = split[1];
  }

  const prompt = `You are a precision Indian GST & Non-GST Tax Invoice OCR engine for Jainam ERP (JCA Services, Gujarat, state code 24).
Extract EVERY visible field from this ${docTypeHint === 'purchase_bill' ? 'Purchase Bill / Supplier Tax Invoice' : 'Sales Invoice'} as strict JSON with keys:
documentType ("purchase_bill" | "sales_bill"), invoiceNumber, invoiceDate (YYYY-MM-DD), paymentTermsDays (number),
vendorName, vendorGstin, vendorStateCode, vendorCity, vendorAddress, vendorPhone, vendorBankAccount, vendorIfsc,
buyerName, buyerGstin, buyerStateCode, transportName, lrNumber, vehicleNumber,
lineItems (array of ALL rows: { description, hsnSac, packetsCount, qty, unit, rate, amount }),
taxableValue, cgstAmount, sgstAmount, igstAmount, roundOff, grandTotal, isGstBill (boolean).
Return "" for missing strings and 0 for missing numbers. Never invent data.`;

  const candidateModels = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'];
  let lastErrorMsg = 'Gemini API error';

  for (const model of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inline_data: { mime_type: cleanMime, data: cleanBase64 } },
              { text: prompt },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    });

    const data = await res.json();
    if (res.ok) {
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return JSON.parse(text);
    }

    lastErrorMsg = data?.error?.message || `Gemini API error (${res.status})`;
    const isUnavailable = res.status === 404 || /no longer available|not found/i.test(lastErrorMsg);
    if (!isUnavailable) {
      throw new Error(lastErrorMsg);
    }
  }

  throw new Error(lastErrorMsg);
}

/**
 * Main Data Extraction Client Function:
 * 1. Sends image/PDF base64 to `/api/extract-bill` (passing optional user key via `x-gemini-api-key` header).
 * 2. If server returns MISSING_API_KEY, returns clean blank record with `ocrKeyMissing: true`.
 * 3. If `/api/extract-bill` is unreachable (standalone Electron desktop without backend) and user saved a key, calls Gemini 2.5 Flash directly.
 * 4. NEVER invents filename-based garbage data.
 */
export async function extractBillDataFromSource(options: {
  imageBase64?: string;
  mimeType?: string;
  textContent?: string;
  docTypeHint?: 'sales_bill' | 'purchase_bill';
  fileName?: string;
  existingParties?: Party[];
  existingCatalog?: CatalogProduct[];
}): Promise<ExtractedBillData> {
  const {
    imageBase64,
    mimeType = 'image/jpeg',
    textContent,
    docTypeHint = 'purchase_bill',
    fileName = '',
    existingParties = [],
    existingCatalog = [],
  } = options;

  const userApiKey = getStoredGeminiApiKey();

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (userApiKey) {
      headers['x-gemini-api-key'] = userApiKey;
    }

    const res = await fetch('/api/extract-bill', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        imageBase64,
        mimeType,
        textContent,
        docTypeHint,
        fileName,
      }),
    });

    const data = await res.json().catch(() => null);

    if (res.ok && data?.success && data?.ocr) {
      const mapped = mapGeminiOcrPayloadToExtracted(data.ocr, {
        docTypeHint,
        fileName,
        previewUrl: imageBase64,
        fileType: mimeType,
      });
      enhanceWithMasterParties(mapped, existingParties);
      enhanceWithCatalogSpecs(mapped, existingCatalog);
      return mapped;
    }

    if (data?.code === 'MISSING_API_KEY') {
      return createBlankExtractedBill({
        docTypeHint,
        fileName,
        previewUrl: imageBase64,
        fileType: mimeType,
        ocrKeyMissing: true,
      });
    }

    // Server returned an explicit OCR error
    return createBlankExtractedBill({
      docTypeHint,
      fileName,
      previewUrl: imageBase64,
      fileType: mimeType,
      ocrError: data?.error || `OCR failed (HTTP ${res.status}). Fill fields manually.`,
    });
  } catch (networkErr: any) {
    // Only attempt direct REST call if backend route is completely unreachable AND user saved a key
    if (userApiKey && imageBase64) {
      try {
        const directOcr = await callGeminiVisionDirect(userApiKey, imageBase64, mimeType, docTypeHint);
        const mapped = mapGeminiOcrPayloadToExtracted(directOcr, {
          docTypeHint,
          fileName,
          previewUrl: imageBase64,
          fileType: mimeType,
        });
        enhanceWithMasterParties(mapped, existingParties);
        enhanceWithCatalogSpecs(mapped, existingCatalog);
        return mapped;
      } catch (directErr: any) {
        return createBlankExtractedBill({
          docTypeHint,
          fileName,
          previewUrl: imageBase64,
          fileType: mimeType,
          ocrError: directErr?.message || 'Gemini Vision OCR failed. Fill fields manually.',
        });
      }
    }

    return createBlankExtractedBill({
      docTypeHint,
      fileName,
      previewUrl: imageBase64,
      fileType: mimeType,
      ocrKeyMissing: !userApiKey,
      ocrError: userApiKey ? networkErr?.message || 'Network error during OCR.' : undefined,
    });
  }
}

/**
 * GSTIN-first party matcher with normalized name fallback
 */
export function enhanceWithMasterParties(
  extracted: ExtractedBillData,
  parties: Party[]
): void {
  if (!parties || parties.length === 0) return;

  const custMatch = findMatchingParty(parties, extracted.customerGstin, extracted.customerName, 'customer');
  if (custMatch.party) {
    extracted.customerId = custMatch.party.id;
    extracted.customerName = custMatch.party.name;
    extracted.customerCity = custMatch.party.city || extracted.customerCity;
    extracted.customerGstin = custMatch.party.gstin || extracted.customerGstin;
    extracted.customerPhone = custMatch.party.phone || extracted.customerPhone;
    extracted.customerAddress = custMatch.party.address || extracted.customerAddress;
  }

  const mfgMatch = findMatchingParty(parties, extracted.manufacturerGstin, extracted.manufacturerName, 'manufacturer');
  if (mfgMatch.party) {
    extracted.manufacturerId = mfgMatch.party.id;
    extracted.manufacturerName = mfgMatch.party.name;
    extracted.manufacturerCity = mfgMatch.party.city || extracted.manufacturerCity;
    extracted.manufacturerGstin = mfgMatch.party.gstin || extracted.manufacturerGstin;
    extracted.manufacturerPhone = mfgMatch.party.phone || extracted.manufacturerPhone;
    extracted.manufacturerAddress = mfgMatch.party.address || extracted.manufacturerAddress;
    extracted.vendorBankAccount = mfgMatch.party.bankAccount || extracted.vendorBankAccount;
    extracted.vendorIfsc = mfgMatch.party.ifscCode || extracted.vendorIfsc;
  }
}

/**
 * Matches line items with catalog specs for accurate conversion factors
 */
export function enhanceWithCatalogSpecs(
  extracted: ExtractedBillData,
  catalog: CatalogProduct[]
): void {
  if (!catalog || catalog.length === 0 || !extracted.items) return;

  extracted.items.forEach((item) => {
    const descLower = (item.description || '').toLowerCase().trim();
    const sizeLower = (item.bagSize || '').toLowerCase().trim();
    if (!sizeLower && descLower.length < 2) return;

    const matchedProd = catalog.find((c) => {
      const cName = (c.productName || '').toLowerCase().trim();
      const cSize = (c.bagSize || '').toLowerCase().trim();
      if (cSize && sizeLower && cSize === sizeLower) return true;
      if (descLower.length >= 2 && cName.length >= 2) {
        return descLower.includes(cName) || cName.includes(descLower);
      }
      return false;
    });

    if (matchedProd) {
      if (!item.bagSize && matchedProd.bagSize) item.bagSize = matchedProd.bagSize;
      if (!item.micronGauge && matchedProd.micronGauge) item.micronGauge = matchedProd.micronGauge;
      if (!item.materialType && matchedProd.materialType) item.materialType = matchedProd.materialType;
      if (!item.conversionFactor || item.conversionFactor <= 1) {
        item.conversionFactor = matchedProd.defaultConversionFactor || 1;
      }
    }
  });
}

/**
 * Converts an ExtractedBillData instance directly into a full ERP Bill
 */
export function convertExtractedToErpBill(
  data: ExtractedBillData,
  existingBills: Bill[] = []
): Bill {
  const isGst = data.taxType === 'gst';
  const isPurchase = data.documentType === 'purchase_bill';

  const items = (data.items || []).map((it, idx) => {
    const buyUnit = it.buyUnit || 'kg';
    const sellUnit = it.sellUnit || 'kg';
    const conversionFactor = it.conversionFactor || 1;
    const buyQty = it.buyQty || 0;
    const sellQty = it.sellQty || 0;
    const buyRate = it.buyRate || 0;
    const sellRate = it.sellRate || 0;
    const buyAmount = it.buyAmount || Math.round(buyQty * buyRate * 100) / 100;
    const sellAmount = it.sellAmount || Math.round(sellQty * sellRate * 100) / 100;

    return {
      id: it.id || `item-${Date.now()}-${idx}`,
      description: it.description,
      hsnSac: it.hsnSac || it.hsnCode,
      packetsCount: it.packetsCount,
      bagSize: it.bagSize,
      micronGauge: it.micronGauge,
      materialType: it.materialType,
      buyUnit,
      sellUnit,
      buyQty,
      sellQty,
      conversionFactor,
      buyRate,
      buyAmount,
      sellRate,
      sellAmount,
      isFromOldStock: it.isFromOldStock || false,
    };
  });

  const subtotalSale = data.subtotalSale || items.reduce((sum, i) => sum + i.sellAmount, 0);
  const gstAmountSale = data.gstAmountSale !== undefined ? data.gstAmountSale : isGst ? Math.round(subtotalSale * 0.18) : 0;
  const totalSaleAmount = data.totalSaleAmount || (subtotalSale + gstAmountSale);

  const subtotalCost = data.subtotalCost || items.reduce((sum, i) => sum + i.buyAmount, 0);
  const gstAmountCost = data.gstAmountCost !== undefined ? data.gstAmountCost : isGst ? Math.round(subtotalCost * 0.18) : 0;
  const totalCostAmount = data.totalCostAmount || (subtotalCost + gstAmountCost);

  const netProfit = !isPurchase && totalCostAmount > 0 ? totalSaleAmount - totalCostAmount : 0;
  const profitMarginPercent = !isPurchase && totalCostAmount > 0 && totalSaleAmount > 0
    ? parseFloat(((netProfit / totalSaleAmount) * 100).toFixed(2))
    : 0;

  const yearSuffix = '26-27';
  const billCount = existingBills.length + 1;
  const autoMaster = `JP-${yearSuffix.replace('-', '')}-${String(billCount).padStart(3, '0')}`;
  // Preserve vendor's original invoice # on Purchase Bills (leave blank if missing — NEVER assign JP- sequence)
  const vendorInvoiceRef = (data.billNumber || '').trim();
  const masterRefNo = isPurchase ? vendorInvoiceRef : (data.masterRefNo || autoMaster);
  const billNumber = isPurchase ? vendorInvoiceRef : (data.billNumber || masterRefNo);

  return {
    id: `bill-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    masterRefNo,
    billNumber,
    date: data.date || new Date().toISOString().split('T')[0],
    dueDate: data.dueDate || computeDueDateFromTerms(data.date, data.paymentTermsDays || 15),
    transportName: data.transportName,
    lrNumber: data.lrNumber,
    dispatchDate: data.dispatchDate || data.date,
    stereoDyeCost: data.stereoDyeCost || 0,
    stereoDyeSale: data.stereoDyeSale || 0,
    dyeCode: data.dyeCode,
    customerId: isPurchase ? 'self_warehouse' : data.customerId || `cust-${Date.now()}`,
    customerName: isPurchase ? 'Self / Warehouse Stock' : data.customerName || '',
    customerCity: isPurchase ? '' : data.customerCity || '',
    customerAddress: isPurchase ? '' : data.customerAddress,
    customerWhatsapp: isPurchase ? '' : data.customerPhone,
    customerGstin: isPurchase ? '' : data.customerGstin,
    customerTaxType: data.taxType,
    manufacturerId: isPurchase ? data.manufacturerId || `mfg-${Date.now()}` : 'direct_mill',
    manufacturerName: isPurchase ? data.manufacturerName || '' : 'In-House / Mill Direct',
    manufacturerCity: isPurchase ? data.manufacturerCity || '' : '',
    manufacturerGstin: isPurchase ? data.manufacturerGstin : '',
    manufacturerTaxType: data.taxType,
    items,
    subtotalSale: isPurchase ? 0 : subtotalSale,
    gstAmountSale: isPurchase ? 0 : gstAmountSale,
    totalSaleAmount: isPurchase ? 0 : totalSaleAmount,
    subtotalCost: isPurchase ? subtotalCost : 0,
    gstAmountCost: isPurchase ? gstAmountCost : 0,
    totalCostAmount: isPurchase ? totalCostAmount : 0,
    netProfit,
    profitMarginPercent,
    orderStatus: 'pending',
    category: items[0]?.materialType || 'HM-HDPE',
    customerPaidAmount: data.advancePaid || 0,
    customerBalanceDue: isPurchase ? 0 : Math.max(0, totalSaleAmount - (data.advancePaid || 0)),
    customerPaymentStatus: isPurchase || (data.advancePaid || 0) >= totalSaleAmount ? 'fully_paid' : (data.advancePaid || 0) > 0 ? 'partially_paid' : 'unpaid',
    customerPayments: (data.advancePaid || 0) > 0 ? [
      {
        id: `pay-${Date.now()}`,
        date: data.date,
        amount: data.advancePaid || 0,
        mode: data.paymentMode || 'bank_transfer',
        notes: 'Initial extracted advance payment',
      },
    ] : [],
    manufacturerPaidAmount: 0,
    manufacturerBalanceDue: isPurchase ? totalCostAmount : 0,
    manufacturerPaymentStatus: isPurchase && totalCostAmount > 0 ? 'unpaid' : 'fully_paid',
    manufacturerPayments: [],
    notes: data.notes || `Imported from ${isPurchase ? 'Purchase Bill' : 'Sales Invoice'} (${data.sourceFileName || 'File'}).`,
    attachments: data.previewUrl
      ? [
          {
            id: `att-${Date.now()}`,
            name: data.sourceFileName || 'Scanned Bill Document',
            url: data.previewUrl,
            capturedAt: data.extractedAt,
            fileType: data.fileType || 'image/jpeg',
          },
        ]
      : [],
    auditTrail: [
      {
        id: `audit-${Date.now()}`,
        timestamp: new Date().toISOString(),
        action: 'AI_DOCUMENT_EXTRACTED',
        user: data.extractionEngine || 'manual',
        changes: `Extracted via ${data.extractionEngine || 'manual'} from ${data.sourceFileName || 'document'}.`,
      },
    ],
  };
}
