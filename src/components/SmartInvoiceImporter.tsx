import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Bill,
  Party,
  CatalogProduct,
  TaxType,
  UnitType,
  LineItem,
  ExtractedBillData,
} from '../types';
import {
  DocumentQueueItem,
  ingestBatchFiles,
  processActiveAndPrebufferNext,
  extractSingleQueueItem,
  revokeQueueObjectUrls,
} from '../utils/DocumentBatchManager';
import { calculateNextBillNumbers, formatCurrency } from '../utils/formatters';
import { type BillSeriesId, recordManualSeriesNumber } from '../utils/seriesNumbering';
import { getStoredGoLiveDate, isDateBeforeGoLive, formatIsoToDDMMYYYY } from '../utils/goLiveUtils';
import { getSavedCities, rememberCity } from '../utils/citySuggestions';
import {
  COMPANY_STATE_CODE,
  INDIAN_STATE_CODES,
  MISSING_OCR_KEY_MESSAGE,
  computeDueDateFromTerms,
  detectGstTaxMode,
  findMatchingParty,
  getStoredGeminiApiKey,
  isValidGstin,
  normalizePartyName,
  saveGeminiApiKey,
} from '../utils/billExtractorEngine';
import { notifyChangesSaved } from './ChangesSavedToast';
import {
  X,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  SkipForward,
  CheckCheck,
  ArrowRight,
  FileText,
  Table,
  Plus,
  Trash2,
  Search,
  Lock,
  ShieldCheck,
  RefreshCw,
  UserPlus,
  Layers,
  KeyRound,
  Eye,
  EyeOff,
  ExternalLink,
} from 'lucide-react';

export interface SmartInvoiceImporterProps {
  isOpen: boolean;
  onClose: () => void;
  onSaveBill: (bill: Bill) => void;
  onAddParty?: (party: Party) => void;
  existingBills: Bill[];
  existingParties: Party[];
  existingCatalog?: CatalogProduct[];
  initialDocTypeHint?: 'sales_bill' | 'purchase_bill';
  initialFiles?: File[];
  goLiveDate?: string;
  onOpenSettings?: () => void;
}

type BagMaterialOption = 'HM' | 'LDPE' | 'BOPP' | 'Poly' | '2L-Pouch';

interface EditableLineItem {
  id: string;
  description: string;
  hsnSac: string;
  packetsCount: string;
  qty: number;
  unit: string;
  rate: number;
  amount: number;
  bagSize?: string;
  micronGauge?: string;
  materialType?: string;
  conversionFactor?: number;
}

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function createEmptyLineRow(): EditableLineItem {
  return {
    id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    description: '',
    hsnSac: '',
    packetsCount: '',
    qty: 0,
    unit: 'KG',
    rate: 0,
    amount: 0,
  };
}

/**
 * Duplicate Invoice Firewall Fingerprint:
 * Deterministic normalized hash of Party + InvoiceNo + Date + TotalAmount
 */
export function computeInvoiceDuplicateHash(
  partyName: string,
  invoiceNo: string,
  date: string,
  totalAmount: number
): string {
  const normParty = (partyName || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  const normInv = (invoiceNo || '').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  const normDate = (date || '').trim().slice(0, 10);
  const normAmt = Math.round(Number(totalAmount) || 0);
  const raw = `${normParty}|${normInv}|${normDate}|${normAmt}`;

  let hash = 5381;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 33) ^ raw.charCodeAt(i);
  }
  return `INVH-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

function detectGstStatus(extracted?: ExtractedBillData): {
  isGst: boolean;
  reason: string;
} {
  if (!extracted) return { isGst: true, reason: 'Default Regular GST' };

  const gstinPresent =
    isValidGstin(extracted.customerGstin) ||
    isValidGstin(extracted.manufacturerGstin) ||
    isValidGstin(extracted.buyerGstin);

  const taxSum =
    Number(extracted.gstAmountSale || 0) +
    Number(extracted.gstAmountCost || 0) +
    Number(extracted.cgstAmount || 0) +
    Number(extracted.sgstAmount || 0) +
    Number(extracted.igstAmount || 0);

  if (extracted.isGstBill === true) {
    return {
      isGst: true,
      reason: gstinPresent ? 'GSTIN detected' : taxSum > 0 ? 'GST tax detected' : 'Tax invoice detected',
    };
  }
  if (gstinPresent || taxSum > 0 || extracted.taxType === 'gst') {
    return {
      isGst: true,
      reason: gstinPresent ? 'GSTIN detected' : 'CGST/SGST/IGST detected',
    };
  }
  if (extracted.isGstBill === false) {
    return {
      isGst: false,
      reason: 'Zero tax / Non-GST estimate',
    };
  }
  // If OCR key was missing / blank extraction, default safely to Series 1 GST for manual review
  if (extracted.ocrKeyMissing || extracted.extractionEngine === 'manual') {
    return {
      isGst: true,
      reason: 'Manual entry (choose series)',
    };
  }
  return {
    isGst: false,
    reason: 'Zero tax / Non-GST estimate',
  };
}

function mapUnitLabelToErpUnit(unit?: string): UnitType {
  const u = (unit || '').toLowerCase();
  if (u.includes('pc') || u.includes('nos') || u.includes('bag') || u.includes('pkt') || u.includes('unit')) {
    return 'pcs';
  }
  return 'kg';
}

export const SmartInvoiceImporter: React.FC<SmartInvoiceImporterProps> = ({
  isOpen,
  onClose,
  onSaveBill,
  onAddParty,
  existingBills,
  existingParties,
  existingCatalog = [],
  initialDocTypeHint = 'purchase_bill',
  initialFiles,
  goLiveDate,
  onOpenSettings,
}) => {
  const effectiveGoLiveDate = goLiveDate || getStoredGoLiveDate();
  const [queue, setQueue] = useState<DocumentQueueItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [isBatchApproving, setIsBatchApproving] = useState<boolean>(false);

  // Track bills & parties added during this modal session for live duplicate firewall & sequential numbering
  const [sessionSavedBills, setSessionSavedBills] = useState<Bill[]>([]);
  const [sessionAddedParties, setSessionAddedParties] = useState<Party[]>([]);

  // Viewer Controls
  const [zoom, setZoom] = useState<number>(100);
  const [rotation, setRotation] = useState<number>(0);

  // OCR Status Feedback
  const [ocrKeyMissing, setOcrKeyMissing] = useState<boolean>(false);
  const [ocrError, setOcrError] = useState<string>('');
  const [extractionEngineLabel, setExtractionEngineLabel] = useState<string>('');

  // Active Document Editable Form State (initialized clean/blank — zero fake defaults)
  const [docType, setDocType] = useState<'sales_bill' | 'purchase_bill'>(initialDocTypeHint);
  const [ledgerTier, setLedgerTier] = useState<'gst' | 'non_gst'>('gst');
  const [salesSeries, setSalesSeries] = useState<BillSeriesId>('series_3');
  const [detectedReason, setDetectedReason] = useState<string>('');
  const [billNumber, setBillNumber] = useState<string>('');
  const [billDate, setBillDate] = useState<string>('');
  const [paymentTermsDays, setPaymentTermsDays] = useState<string>('');
  const [isHistorical, setIsHistorical] = useState<boolean>(false);
  const [dueDate, setDueDate] = useState<string>('');

  // Party Fields
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [partyMatchType, setPartyMatchType] = useState<'gstin' | 'name' | 'none'>('none');
  const [partyNameInput, setPartyNameInput] = useState<string>('');
  const [partyGstinInput, setPartyGstinInput] = useState<string>('');
  const [partyStateCodeInput, setPartyStateCodeInput] = useState<string>('');
  const [partyAddressInput, setPartyAddressInput] = useState<string>('');
  const [partyCityInput, setPartyCityInput] = useState<string>('');
  const [partyPhoneInput, setPartyPhoneInput] = useState<string>('');
  const [partyBankAccountInput, setPartyBankAccountInput] = useState<string>('');
  const [partyIfscInput, setPartyIfscInput] = useState<string>('');
  const [isPartyDropdownOpen, setIsPartyDropdownOpen] = useState<boolean>(false);

  // Optional Purchase-to-Sale Order Link
  const [linkedSalesBillId, setLinkedSalesBillId] = useState<string>('');

  // Multi-Row Line Items
  const [lineItems, setLineItems] = useState<EditableLineItem[]>([createEmptyLineRow()]);

  // Optional Packaging Specs (for bag dimensions)
  const [bagMaterial, setBagMaterial] = useState<BagMaterialOption>('HM');
  const [specWidth, setSpecWidth] = useState<string>('');
  const [specHeight, setSpecHeight] = useState<string>('');
  const [specMicron, setSpecMicron] = useState<string>('');

  // Financials
  const [stereoDyeCharge, setStereoDyeCharge] = useState<number>(0);
  const [taxableValue, setTaxableValue] = useState<number>(0);
  const [gstMode, setGstMode] = useState<'intra' | 'inter'>('intra');
  const [cgstAmount, setCgstAmount] = useState<number>(0);
  const [sgstAmount, setSgstAmount] = useState<number>(0);
  const [igstAmount, setIgstAmount] = useState<number>(0);
  const [roundOff, setRoundOff] = useState<number>(0);
  const [overrideDuplicate, setOverrideDuplicate] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<DocumentQueueItem[]>(queue);
  queueRef.current = queue;

  const [showApiKeyModal, setShowApiKeyModal] = useState<boolean>(false);
  const [apiKeyDraft, setApiKeyDraft] = useState<string>(() => getStoredGeminiApiKey());
  const [showApiKeyText, setShowApiKeyText] = useState<boolean>(false);
  const [hasStoredGeminiKey, setHasStoredGeminiKey] = useState<boolean>(() => Boolean(getStoredGeminiApiKey()));

  const openApiKeyModal = () => {
    setApiKeyDraft(getStoredGeminiApiKey());
    setShowApiKeyText(false);
    setShowApiKeyModal(true);
  };

  const handleSaveApiKey = () => {
    const trimmed = apiKeyDraft.trim();
    saveGeminiApiKey(trimmed);
    const hasKey = Boolean(trimmed);
    setHasStoredGeminiKey(hasKey);
    setShowApiKeyModal(false);
    if (hasKey) {
      setOcrKeyMissing(false);
      setOcrError('');
      notifyChangesSaved('Gemini API key saved — AI OCR Ready.');
      if (activeItem) {
        handleRescanActive();
      }
    } else {
      notifyChangesSaved('Gemini API key cleared.');
    }
  };

  const handleClearApiKey = () => {
    saveGeminiApiKey('');
    setApiKeyDraft('');
    setHasStoredGeminiKey(false);
    notifyChangesSaved('Gemini API key cleared.');
  };

  const allParties = useMemo(
    () => [...existingParties, ...sessionAddedParties],
    [existingParties, sessionAddedParties]
  );

  const savedCityOptions = useMemo(() => getSavedCities(allParties), [allParties]);

  const allBills = useMemo(
    () => [...existingBills, ...sessionSavedBills],
    [existingBills, sessionSavedBills]
  );

  // Pre-compute duplicate hash index across all existing + session bills
  const duplicateIndex = useMemo(() => {
    const map = new Map<string, Bill>();
    allBills.forEach((b) => {
      const partyLabel =
        b.customerName && b.customerName !== 'Self / Warehouse Stock'
          ? b.customerName
          : b.manufacturerName;
      const amt = b.totalSaleAmount > 0 ? b.totalSaleAmount : b.totalCostAmount;
      const h1 = computeInvoiceDuplicateHash(partyLabel, b.billNumber, b.date, amt);
      map.set(h1, b);
      if (b.manufacturerName && b.manufacturerName !== partyLabel) {
        const h2 = computeInvoiceDuplicateHash(
          b.manufacturerName,
          b.billNumber,
          b.date,
          b.totalCostAmount || amt
        );
        map.set(h2, b);
      }
    });
    return map;
  }, [allBills]);

  const nextNumbers = useMemo(() => calculateNextBillNumbers(allBills), [allBills]);
  const activeItem = queue[currentIndex];

  // Sync docType when modal opens with a hint
  useEffect(() => {
    if (isOpen) {
      setDocType(initialDocTypeHint);
    }
  }, [isOpen, initialDocTypeHint]);

  // Ingest pre-dropped files if supplied from Dashboard
  useEffect(() => {
    if (isOpen && initialFiles && initialFiles.length > 0) {
      handleFilesAdded(initialFiles);
    }
  }, [isOpen, initialFiles]);

  // Cleanup object URLs on unmount/close
  useEffect(() => {
    if (!isOpen && queueRef.current.length > 0) {
      revokeQueueObjectUrls(queueRef.current);
      setQueue([]);
      setCurrentIndex(0);
      setSessionSavedBills([]);
      setSessionAddedParties([]);
      setOcrKeyMissing(false);
      setOcrError('');
    }
  }, [isOpen]);

  // Sequential OCR safeguard: process active + pre-buffer index + 1 only
  useEffect(() => {
    if (!isOpen || queue.length === 0 || !activeItem) return;

    let cancelled = false;
    const runExtraction = async () => {
      if (!activeItem.extractedData) {
        setIsExtracting(true);
      }
      await processActiveAndPrebufferNext(
        queueRef.current,
        currentIndex,
        allParties,
        existingCatalog,
        docType,
        (updatedItem) => {
          if (cancelled) return;
          setQueue((prev) => prev.map((it) => (it.id === updatedItem.id ? updatedItem : it)));
        }
      );
      if (!cancelled) {
        setIsExtracting(false);
      }
    };

    runExtraction();
    return () => {
      cancelled = true;
    };
  }, [isOpen, currentIndex, queue.length]);

  const applyTaxCalculation = (
    sub: number,
    tier: 'gst' | 'non_gst',
    mode: 'intra' | 'inter'
  ) => {
    const cleanSub = round2(sub);
    setTaxableValue(cleanSub);
    if (tier === 'non_gst') {
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(0);
    } else if (mode === 'inter') {
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(round2(cleanSub * 0.18));
    } else {
      const half = round2(cleanSub * 0.09);
      setCgstAmount(half);
      setSgstAmount(half);
      setIgstAmount(0);
    }
  };

  // Hydrate editable form whenever activeItem extraction finishes or currentIndex changes
  useEffect(() => {
    if (!activeItem) return;
    setZoom(100);
    setRotation(0);
    setOverrideDuplicate(false);
    setLinkedSalesBillId('');

    const ext = activeItem.extractedData;
    if (!ext) {
      // Clear previous invoice fields while next item extracts
      setOcrKeyMissing(false);
      setOcrError('');
      setExtractionEngineLabel('');
      setBillNumber('');
      setBillDate('');
      setPaymentTermsDays('');
      setDueDate('');
      setIsHistorical(false);
      setSelectedPartyId('');
      setPartyMatchType('none');
      setPartyNameInput('');
      setPartyGstinInput('');
      setPartyStateCodeInput('');
      setPartyAddressInput('');
      setPartyCityInput('');
      setPartyPhoneInput('');
      setPartyBankAccountInput('');
      setPartyIfscInput('');
      setLineItems([createEmptyLineRow()]);
      setSpecWidth('');
      setSpecHeight('');
      setSpecMicron('');
      setStereoDyeCharge(0);
      setTaxableValue(0);
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(0);
      setRoundOff(0);
      return;
    }

    setOcrKeyMissing(Boolean(ext.ocrKeyMissing));
    setOcrError(ext.ocrError && !ext.ocrKeyMissing ? ext.ocrError : '');
    setExtractionEngineLabel(ext.extractionEngine || '');

    const detectedType = ext.documentType || docType;
    setDocType(detectedType);

    const gstCheck = detectGstStatus(ext);
    setLedgerTier(gstCheck.isGst ? 'gst' : 'non_gst');
    setDetectedReason(gstCheck.reason);

    // Purchase Bills ALWAYS preserve the exact vendor invoice number — never overwrite with JP-2627-XXX
    if (detectedType === 'purchase_bill') {
      setBillNumber(ext.billNumber || '');
    } else {
      setBillNumber(
        ext.billNumber || (gstCheck.isGst ? nextNumbers.gstBillNo : nextNumbers.nonGstBillNo)
      );
    }

    const parsedDate = ext.date || '';
    setBillDate(parsedDate);

    const termsNum =
      typeof ext.paymentTermsDays === 'number' && ext.paymentTermsDays > 0
        ? ext.paymentTermsDays
        : undefined;
    setPaymentTermsDays(termsNum ? String(termsNum) : '');

    if (ext.dueDate) {
      setDueDate(ext.dueDate);
    } else if (parsedDate && termsNum) {
      setDueDate(computeDueDateFromTerms(parsedDate, termsNum));
    } else {
      setDueDate('');
    }

    // Party binding (GSTIN-first match, then normalized name fallback)
    const extractedName =
      detectedType === 'purchase_bill'
        ? ext.manufacturerName || ext.customerName || ''
        : ext.customerName || ext.manufacturerName || '';
    const extractedGstin = (
      detectedType === 'purchase_bill'
        ? ext.manufacturerGstin || ext.customerGstin || ''
        : ext.customerGstin || ext.manufacturerGstin || ''
    )
      .trim()
      .toUpperCase();
    const extractedStateCode = (
      detectedType === 'purchase_bill'
        ? ext.manufacturerStateCode || ext.customerStateCode || ''
        : ext.customerStateCode || ext.manufacturerStateCode || ''
    )
      .trim()
      .slice(0, 2);
    const extractedCity =
      detectedType === 'purchase_bill'
        ? ext.manufacturerCity || ext.customerCity || ''
        : ext.customerCity || ext.manufacturerCity || '';
    const extractedPhone =
      detectedType === 'purchase_bill'
        ? ext.manufacturerPhone || ext.customerPhone || ''
        : ext.customerPhone || ext.manufacturerPhone || '';
    const extractedAddress =
      detectedType === 'purchase_bill'
        ? ext.manufacturerAddress || ext.customerAddress || ''
        : ext.customerAddress || ext.manufacturerAddress || '';
    const extractedBankAccount = (ext.vendorBankAccount || '').trim();
    const extractedIfsc = (ext.vendorIfsc || '').trim().toUpperCase();

    const { party: matched, matchType } = findMatchingParty(
      allParties,
      extractedGstin,
      extractedName,
      detectedType === 'purchase_bill' ? 'manufacturer' : 'customer'
    );

    const effectiveGstin = matched?.gstin || extractedGstin;
    const effectiveStateCode =
      extractedStateCode ||
      matched?.stateCode ||
      (effectiveGstin.length >= 2 && /^\d{2}/.test(effectiveGstin)
        ? effectiveGstin.slice(0, 2)
        : '');

    setSelectedPartyId(matched?.id || '');
    setPartyMatchType(matchType);
    setPartyNameInput(matched?.name || extractedName);
    setPartyGstinInput(effectiveGstin);
    setPartyStateCodeInput(effectiveStateCode);
    setPartyAddressInput(matched?.address || extractedAddress);
    setPartyCityInput(matched?.city || extractedCity);
    setPartyPhoneInput(matched?.phone || extractedPhone);
    setPartyBankAccountInput(extractedBankAccount || matched?.bankAccount || '');
    setPartyIfscInput(extractedIfsc || matched?.ifscCode || '');

    // Populate ALL line items returned by OCR / parser (zero fake defaults)
    const rawItems = ext.items || [];
    if (rawItems.length > 0) {
      const mappedRows: EditableLineItem[] = rawItems.map((it, idx) => {
        const qtyVal =
          typeof it.qty === 'number'
            ? it.qty
            : detectedType === 'purchase_bill'
            ? Number(it.buyQty ?? it.sellQty ?? 0)
            : Number(it.sellQty ?? it.buyQty ?? 0);
        const rateVal =
          typeof it.rate === 'number'
            ? it.rate
            : detectedType === 'purchase_bill'
            ? Number(it.buyRate ?? it.sellRate ?? 0)
            : Number(it.sellRate ?? it.buyRate ?? 0);
        const amtVal =
          typeof it.amount === 'number' && it.amount > 0
            ? round2(it.amount)
            : Number(
                detectedType === 'purchase_bill'
                  ? it.buyAmount || it.sellAmount || 0
                  : it.sellAmount || it.buyAmount || 0
              ) || round2(qtyVal * rateVal);

        return {
          id: `row_${Date.now()}_${idx}`,
          description: it.description || '',
          hsnSac: it.hsnSac || '',
          packetsCount: it.packetsCount ? String(it.packetsCount) : '',
          qty: round2(qtyVal),
          unit: (it.unit || (it.sellUnit === 'pcs' ? 'NOS' : 'KG')).toUpperCase(),
          rate: round2(rateVal),
          amount: round2(amtVal),
          bagSize: it.bagSize,
          micronGauge: it.micronGauge,
          materialType: it.materialType,
          conversionFactor: it.conversionFactor,
        };
      });
      setLineItems(mappedRows);

      const first = rawItems[0];
      if (first.bagSize && first.bagSize.toLowerCase().includes('x')) {
        const parts = first.bagSize.toLowerCase().split('x');
        setSpecWidth(parts[0] || '');
        setSpecHeight(parts[1] || '');
      } else {
        setSpecWidth('');
        setSpecHeight('');
      }
      if (first.micronGauge) {
        setSpecMicron(first.micronGauge.replace(/[^\d.]/g, ''));
      } else {
        setSpecMicron('');
      }
      if (first.materialType) {
        const m = first.materialType.toUpperCase();
        if (m.includes('LD')) setBagMaterial('LDPE');
        else if (m.includes('BOPP') || m.includes('PP')) setBagMaterial('BOPP');
        else if (m.includes('POUCH') || m.includes('2L')) setBagMaterial('2L-Pouch');
        else if (m.includes('POLY')) setBagMaterial('Poly');
        else setBagMaterial('HM');
      }
    } else {
      setLineItems([createEmptyLineRow()]);
      setSpecWidth('');
      setSpecHeight('');
      setSpecMicron('');
    }

    const dye = round2(
      Number(detectedType === 'purchase_bill' ? ext.stereoDyeCost || 0 : ext.stereoDyeSale || 0)
    );
    setStereoDyeCharge(dye);

    const rowsSum = rawItems.reduce((sum, it) => {
      const a =
        typeof it.amount === 'number' && it.amount > 0
          ? it.amount
          : Number(
              detectedType === 'purchase_bill'
                ? it.buyAmount || it.sellAmount || 0
                : it.sellAmount || it.buyAmount || 0
            );
      return sum + a;
    }, 0);

    const extractedTaxable = round2(
      Number(
        ext.taxableValue ??
          (detectedType === 'purchase_bill'
            ? ext.subtotalCost || ext.subtotalSale || 0
            : ext.subtotalSale || ext.subtotalCost || 0)
      ) || rowsSum
    );
    setTaxableValue(extractedTaxable);

    const rawCgst = round2(Number(ext.cgstAmount || 0));
    const rawSgst = round2(Number(ext.sgstAmount || 0));
    const rawIgst = round2(Number(ext.igstAmount || 0));
    const rawGst = round2(
      Number(
        detectedType === 'purchase_bill'
          ? ext.gstAmountCost || ext.gstAmountSale || 0
          : ext.gstAmountSale || ext.gstAmountCost || 0
      )
    );
    const rawRoundOff = round2(Number(ext.roundOff || 0));
    setRoundOff(rawRoundOff);

    // Auto-detect IGST vs CGST+SGST using vendor state code vs Gujarat (24)
    const stateBasedMode = detectGstTaxMode(effectiveGstin, effectiveStateCode, COMPANY_STATE_CODE);

    if (!gstCheck.isGst) {
      setGstMode(stateBasedMode);
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(0);
    } else if (rawIgst > 0) {
      setGstMode('inter');
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(rawIgst);
    } else if (rawCgst > 0 || rawSgst > 0) {
      setGstMode('intra');
      setCgstAmount(rawCgst);
      setSgstAmount(rawSgst);
      setIgstAmount(0);
    } else if (rawGst > 0) {
      setGstMode(stateBasedMode);
      if (stateBasedMode === 'inter') {
        setCgstAmount(0);
        setSgstAmount(0);
        setIgstAmount(rawGst);
      } else {
        const half = round2(rawGst / 2);
        setCgstAmount(half);
        setSgstAmount(round2(rawGst - half));
        setIgstAmount(0);
      }
    } else if (extractedTaxable > 0) {
      setGstMode(stateBasedMode);
      if (stateBasedMode === 'inter') {
        setCgstAmount(0);
        setSgstAmount(0);
        setIgstAmount(round2(extractedTaxable * 0.18));
      } else {
        const half = round2(extractedTaxable * 0.09);
        setCgstAmount(half);
        setSgstAmount(half);
        setIgstAmount(0);
      }
    } else {
      setGstMode(stateBasedMode);
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(0);
    }

    // Auto-pre-check Historical Record toggle when invoice date is strictly before Go-Live Date
    setIsHistorical(Boolean(parsedDate) && isDateBeforeGoLive(parsedDate, effectiveGoLiveDate));
  }, [activeItem?.id, activeItem?.extractedData, effectiveGoLiveDate]);

  // Keep dynamic status label consistent with active ledgerTier (never show contradictory text)
  const displaySeriesReason = useMemo(() => {
    if (ledgerTier === 'gst') {
      if (detectedReason && /zero tax|non-gst|cash estimate/i.test(detectedReason)) {
        return isValidGstin(partyGstinInput)
          ? 'GSTIN verified'
          : 'Series 1 · GST selected';
      }
      if (isValidGstin(partyGstinInput)) return 'GSTIN detected';
      return detectedReason || 'Regular GST Ledger';
    }
    if (detectedReason && /gstin|cgst|sgst|igst|tax invoice/i.test(detectedReason)) {
      return 'Routed manually to Vault';
    }
    return detectedReason || 'Non-GST / Cash Vault';
  }, [ledgerTier, detectedReason, partyGstinInput]);

  // Live party match indicator when user edits Name or GSTIN
  const livePartyMatch = useMemo(() => {
    if (selectedPartyId) {
      const p = allParties.find((pt) => pt.id === selectedPartyId);
      if (p) return { party: p, matchType: partyMatchType === 'none' ? 'name' : partyMatchType };
    }
    if (!partyNameInput.trim() && !partyGstinInput.trim()) {
      return { party: null, matchType: 'none' as const };
    }
    return findMatchingParty(
      allParties,
      partyGstinInput,
      partyNameInput,
      docType === 'purchase_bill' ? 'manufacturer' : 'customer'
    );
  }, [selectedPartyId, partyMatchType, partyNameInput, partyGstinInput, allParties, docType]);

  const effectiveStateCode = (
    partyStateCodeInput ||
    (partyGstinInput.length >= 2 && /^\d{2}/.test(partyGstinInput)
      ? partyGstinInput.slice(0, 2)
      : '')
  ).trim();
  const effectiveStateName = effectiveStateCode ? INDIAN_STATE_CODES[effectiveStateCode] || '' : '';

  const totalGst = ledgerTier === 'gst' ? round2(cgstAmount + sgstAmount + igstAmount) : 0;
  const grandTotal = round2(taxableValue + totalGst + roundOff);

  // Recalculate totals from line items table
  const recalcFromLineItems = (
    rows: EditableLineItem[],
    dye: number,
    tier: 'gst' | 'non_gst',
    mode: 'intra' | 'inter'
  ) => {
    const sub = round2(rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0) + (Number(dye) || 0));
    applyTaxCalculation(sub, tier, mode);
  };

  const handleUpdateRow = (id: string, field: keyof EditableLineItem, rawVal: string) => {
    setLineItems((prev) => {
      const updated = prev.map((row) => {
        if (row.id !== id) return row;
        const next: EditableLineItem = { ...row };
        if (field === 'qty') {
          const q = Number(rawVal) || 0;
          next.qty = q;
          next.amount = round2(q * (next.rate || 0));
        } else if (field === 'rate') {
          const r = Number(rawVal) || 0;
          next.rate = r;
          next.amount = round2((next.qty || 0) * r);
        } else if (field === 'amount') {
          next.amount = Number(rawVal) || 0;
        } else if (field === 'description') {
          next.description = rawVal;
        } else if (field === 'hsnSac') {
          next.hsnSac = rawVal;
        } else if (field === 'packetsCount') {
          next.packetsCount = rawVal;
        } else if (field === 'unit') {
          next.unit = rawVal.toUpperCase();
        }
        return next;
      });
      recalcFromLineItems(updated, stereoDyeCharge, ledgerTier, gstMode);
      return updated;
    });
  };

  const handleAddRow = () => {
    setLineItems((prev) => [...prev, createEmptyLineRow()]);
  };

  const handleDeleteRow = (id: string) => {
    setLineItems((prev) => {
      const filtered = prev.length > 1 ? prev.filter((r) => r.id !== id) : [createEmptyLineRow()];
      recalcFromLineItems(filtered, stereoDyeCharge, ledgerTier, gstMode);
      return filtered;
    });
  };

  // Duplicate Firewall check for active editable form
  const activeDuplicateMatch = useMemo(() => {
    if (!billNumber.trim() || !partyNameInput.trim()) return null;
    const h = computeInvoiceDuplicateHash(partyNameInput, billNumber, billDate, grandTotal);
    return duplicateIndex.get(h) || null;
  }, [partyNameInput, billNumber, billDate, grandTotal, duplicateIndex]);

  const handleFilesAdded = (fileList: FileList | File[]) => {
    const allowed = Array.from(fileList).filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase() || '';
      return ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'csv', 'xlsx', 'xls'].includes(ext);
    });
    if (allowed.length === 0) return;

    const newItems = ingestBatchFiles(allowed);
    setQueue((prev) => {
      const merged = [...prev, ...newItems];
      if (prev.length === 0) {
        setCurrentIndex(0);
      }
      return merged;
    });
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleRescanActive = async () => {
    if (!activeItem || isExtracting) return;
    setIsExtracting(true);
    try {
      const updated = await extractSingleQueueItem(activeItem, allParties, existingCatalog, docType);
      setQueue((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
    } finally {
      setIsExtracting(false);
    }
  };

  // Candidate Customer Sales Bills for Purchase-to-Sale Order Linking
  const linkableSalesBills = useMemo(() => {
    return allBills
      .filter((b) => (b.totalSaleAmount || 0) > 0 && b.customerId !== 'self_warehouse')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [allBills]);

  const linkedSalesBill = useMemo(
    () => (linkedSalesBillId ? linkableSalesBills.find((b) => b.id === linkedSalesBillId) || null : null),
    [linkedSalesBillId, linkableSalesBills]
  );

  // Helper: ensure party exists (GSTIN-first match, then normalized name) or auto-create with bank details
  const ensurePartyRecord = (
    name: string,
    roleType: 'customer' | 'manufacturer',
    gstin: string,
    stateCode: string,
    city: string,
    phone: string,
    taxPref: TaxType,
    address: string = '',
    bankAccount: string = '',
    ifscCode: string = '',
    explicitSelectedId: string = ''
  ): Party => {
    const cleanName = name.trim() || (roleType === 'customer' ? 'Cash Customer' : 'Direct Manufacturer');
    const cleanGstin = gstin.trim().toUpperCase();
    const cleanState =
      stateCode.trim().slice(0, 2) ||
      (cleanGstin.length >= 2 && /^\d{2}/.test(cleanGstin) ? cleanGstin.slice(0, 2) : '');

    if (explicitSelectedId) {
      const byId = allParties.find((p) => p.id === explicitSelectedId);
      if (byId) return byId;
    }

    const { party: matched } = findMatchingParty(allParties, cleanGstin, cleanName, roleType);
    if (matched) return matched;

    const existingExact = allParties.find(
      (p) => normalizePartyName(p.name) === normalizePartyName(cleanName) && normalizePartyName(cleanName).length > 0
    );
    if (existingExact) return existingExact;

    const trimmedCity = city.trim();
    if (trimmedCity) {
      rememberCity(trimmedCity);
    }

    const newParty: Party = {
      id: `party_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      type: roleType,
      phone: phone.trim(),
      gstin: cleanGstin,
      stateCode: cleanState || undefined,
      address: address.trim(),
      city: trimmedCity,
      bankAccount: bankAccount.trim() || undefined,
      ifscCode: ifscCode.trim().toUpperCase() || undefined,
      preferredPaymentMode: taxPref === 'gst' ? 'bank_transfer' : 'cash',
      taxPreference: taxPref,
      openingBalance: 0,
      openingBalanceType: roleType === 'customer' ? 'debit' : 'credit',
    };

    setSessionAddedParties((prev) => [...prev, newParty]);
    onAddParty?.(newParty);
    return newParty;
  };

  const handleQuickCreateParty = () => {
    if (!partyNameInput.trim()) return;
    const roleType = docType === 'purchase_bill' ? 'manufacturer' : 'customer';
    const created = ensurePartyRecord(
      partyNameInput,
      roleType,
      partyGstinInput,
      effectiveStateCode,
      partyCityInput,
      partyPhoneInput,
      ledgerTier,
      partyAddressInput,
      partyBankAccountInput,
      partyIfscInput,
      ''
    );
    setSelectedPartyId(created.id);
    setPartyMatchType(isValidGstin(partyGstinInput) ? 'gstin' : 'name');
    notifyChangesSaved(`Party "${created.name}" linked & saved to ledger.`);
  };

  const buildBillFromActiveForm = (seqBills: Bill[]): Bill => {
    const isPurchase = docType === 'purchase_bill';
    const partyRole: 'customer' | 'manufacturer' = isPurchase ? 'manufacturer' : 'customer';
    const party = ensurePartyRecord(
      partyNameInput,
      partyRole,
      partyGstinInput,
      effectiveStateCode,
      partyCityInput,
      partyPhoneInput,
      ledgerTier,
      partyAddressInput,
      partyBankAccountInput,
      partyIfscInput,
      selectedPartyId
    );

    const safeBillDate = billDate || new Date().toISOString().split('T')[0];
    const safeDueDate =
      dueDate ||
      computeDueDateFromTerms(
        safeBillDate,
        paymentTermsDays ? parseInt(paymentTermsDays, 10) : 15
      );

    // Purchase-to-Sale Order Linking: map factory purchase cost directly onto the selected Customer Sales Bill
    if (isPurchase && linkedSalesBill) {
      const mfgPaid = linkedSalesBill.manufacturerPaidAmount || 0;
      const updatedCostSub = taxableValue;
      const updatedCostGst = totalGst;
      const updatedCostTotal = grandTotal;
      const updatedDyeCost =
        stereoDyeCharge > 0 ? stereoDyeCharge : linkedSalesBill.stereoDyeCost || 0;
      const updatedMfgBal = Math.max(0, round2(updatedCostTotal - mfgPaid));
      const updatedNetProfit = round2(
        (linkedSalesBill.totalSaleAmount || 0) - updatedCostTotal - updatedDyeCost
      );
      const updatedMarginPct =
        (linkedSalesBill.totalSaleAmount || 0) > 0
          ? Math.round((updatedNetProfit / linkedSalesBill.totalSaleAmount) * 100)
          : 0;

      return {
        ...linkedSalesBill,
        manufacturerId: party.id,
        manufacturerName: party.name,
        manufacturerCity: party.city || linkedSalesBill.manufacturerCity || '',
        manufacturerGstin: party.gstin || linkedSalesBill.manufacturerGstin || '',
        manufacturerTaxType: ledgerTier,
        stereoDyeCost: updatedDyeCost,
        subtotalCost: updatedCostSub,
        gstAmountCost: updatedCostGst,
        totalCostAmount: updatedCostTotal,
        netProfit: updatedNetProfit,
        profitMarginPercent: updatedMarginPct,
        manufacturerBalanceDue: updatedMfgBal,
        manufacturerPaymentStatus:
          updatedMfgBal === 0
            ? 'fully_paid'
            : mfgPaid > 0
            ? 'partially_paid'
            : 'unpaid',
        notes: [
          linkedSalesBill.notes || '',
          `Linked Factory Purchase Bill #${billNumber.trim() || 'Vendor-Inv'} (${party.name}) · Cost ${formatCurrency(updatedCostTotal)} · Net Profit ${formatCurrency(updatedNetProfit)} (${updatedMarginPct}%)`,
        ]
          .filter(Boolean)
          .join(' | '),
      };
    }

    const nums = calculateNextBillNumbers(seqBills);
    const isVault = ledgerTier === 'non_gst';

    // Purchase Bills ALWAYS keep the vendor's exact invoice number as BOTH billNumber AND masterRefNo.
    // JP-2627-XXX is reserved strictly for Sales Bills.
    const finalBillNumber = isPurchase
      ? billNumber.trim()
      : billNumber.trim() || (isVault ? nums.nonGstBillNo : nums.gstBillNo);
    const finalMasterRefNo = isPurchase ? finalBillNumber : nums.masterRefNo;

    const validRows = lineItems.filter(
      (r) => r.description.trim() || r.qty > 0 || r.rate > 0 || r.amount > 0
    );
    const rowsToPersist = validRows.length > 0 ? validRows : lineItems.slice(0, 1);

    const mappedItems: LineItem[] = rowsToPersist.map((row, idx) => {
      const erpUnit = mapUnitLabelToErpUnit(row.unit);
      const safeFactor = Math.max(0.01, Number(row.conversionFactor) || 1);
      const rowAmount = round2(row.amount || row.qty * row.rate);
      const buyQty = erpUnit === 'kg' ? row.qty : round2(row.qty / safeFactor);
      const sellQty = row.qty;
      const pktsNum = row.packetsCount ? parseFloat(row.packetsCount) || undefined : undefined;

      return {
        id: `li-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        description: row.description.trim() || 'Item',
        hsnSac: row.hsnSac.trim() || undefined,
        packetsCount: pktsNum,
        bagSize: row.bagSize || (specWidth && specHeight ? `${specWidth}x${specHeight}` : undefined),
        micronGauge: row.micronGauge || (specMicron ? `${specMicron} Micron` : undefined),
        materialType: row.materialType || bagMaterial,
        buyUnit: 'kg',
        sellUnit: erpUnit,
        buyQty,
        sellQty,
        conversionFactor: safeFactor,
        buyRate: isPurchase ? row.rate : 0,
        buyAmount: isPurchase ? rowAmount : 0,
        sellRate: isPurchase ? 0 : row.rate,
        sellAmount: isPurchase ? 0 : rowAmount,
      };
    });

    const saleSub = isPurchase ? 0 : taxableValue;
    const saleGst = isPurchase ? 0 : totalGst;
    const saleTotal = isPurchase ? 0 : grandTotal;

    const costSub = isPurchase ? taxableValue : 0;
    const costGst = isPurchase ? totalGst : 0;
    const costTotal = isPurchase ? grandTotal : 0;

    const netProfit = !isPurchase && costTotal > 0 ? round2(saleTotal - costTotal) : 0;
    const marginPct =
      !isPurchase && costTotal > 0 && saleTotal > 0 ? Math.round((netProfit / saleTotal) * 100) : 0;

    const taxSummaryNote =
      ledgerTier === 'gst'
        ? gstMode === 'inter'
          ? `IGST ₹${igstAmount.toFixed(2)}`
          : `CGST ₹${cgstAmount.toFixed(2)} + SGST ₹${sgstAmount.toFixed(2)}`
        : 'Non-GST';

    return {
      id: `bill_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      masterRefNo: finalMasterRefNo,
      billNumber: finalBillNumber,
      date: safeBillDate,
      dueDate: safeDueDate,
      customerId: isPurchase ? 'self_warehouse' : party.id,
      customerName: isPurchase ? 'Self / Warehouse Stock' : party.name,
      customerCity: isPurchase ? '' : party.city,
      customerGstin: isPurchase ? '' : party.gstin,
      customerWhatsapp: isPurchase ? '' : party.phone,
      customerTaxType: ledgerTier,
      manufacturerId: isPurchase ? party.id : 'direct_mill',
      manufacturerName: isPurchase ? party.name : 'In-House / Mill Direct',
      manufacturerCity: isPurchase ? party.city : '',
      manufacturerGstin: isPurchase ? party.gstin : '',
      manufacturerTaxType: ledgerTier,
      stereoDyeCost: isPurchase ? stereoDyeCharge : 0,
      stereoDyeSale: isPurchase ? 0 : stereoDyeCharge,
      items: mappedItems,
      subtotalSale: saleSub,
      gstAmountSale: saleGst,
      totalSaleAmount: saleTotal,
      subtotalCost: costSub,
      gstAmountCost: costGst,
      totalCostAmount: costTotal,
      netProfit,
      profitMarginPercent: marginPct,
      orderStatus: 'completed',
      category: bagMaterial,
      customerPaidAmount: 0,
      customerBalanceDue: isHistorical || isPurchase ? 0 : saleTotal,
      customerPaymentStatus: isHistorical || isPurchase || saleTotal <= 0 ? 'fully_paid' : 'unpaid',
      customerPayments: [],
      manufacturerPaidAmount: 0,
      manufacturerBalanceDue: isHistorical || !isPurchase ? 0 : costTotal,
      manufacturerPaymentStatus:
        isHistorical || !isPurchase || costTotal <= 0 ? 'fully_paid' : 'unpaid',
      manufacturerPayments: [],
      isNonGstVault: isVault,
      billSeries: isPurchase ? (isVault ? 'series_2' : 'series_1') : salesSeries,
      roundOff: roundOff !== 0 ? roundOff : undefined,
      isHistorical,
      notes: [
        isHistorical ? '[Historical Backfill]' : '',
        `Imported via Smart Invoice Importer (${activeItem?.fileName || 'Document'})`,
        isVault ? 'Series 2 Stealth Vault' : !isPurchase && salesSeries === 'series_3' ? `Series 3 Default Sales (${taxSummaryNote})` : `Series 1 Regular GST (${taxSummaryNote})`,
        roundOff !== 0 ? `Round Off: ${roundOff > 0 ? '+' : ''}${roundOff.toFixed(2)}` : '',
        paymentTermsDays ? `Terms: ${paymentTermsDays} days` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    };
  };

  const advanceToNextUnverified = (updatedQueue: DocumentQueueItem[], fromIndex: number) => {
    const nextIdx = updatedQueue.findIndex((it, i) => i > fromIndex && it.status === 'queued');
    if (nextIdx !== -1) {
      setCurrentIndex(nextIdx);
      return;
    }
    const wrapIdx = updatedQueue.findIndex((it) => it.status === 'queued');
    if (wrapIdx !== -1) {
      setCurrentIndex(wrapIdx);
    }
  };

  const handleApproveCurrent = () => {
    if (!activeItem) return;
    if (activeDuplicateMatch && !overrideDuplicate) {
      notifyChangesSaved('Duplicate invoice blocked. Check Override or Skip this file.');
      return;
    }
    if (!partyNameInput.trim()) {
      notifyChangesSaved('Please enter a party name before approving this bill.');
      return;
    }
    if (docType === 'purchase_bill' && !billNumber.trim()) {
      notifyChangesSaved('Please enter the vendor invoice number before approving.');
      return;
    }

    const newBill = buildBillFromActiveForm(allBills);
    if (docType === 'sales_bill' && newBill.billSeries) {
      recordManualSeriesNumber(newBill.billSeries, newBill.billNumber);
    }
    onSaveBill(newBill);
    setSessionSavedBills((prev) => [...prev, newBill]);

    const updatedQueue = queue.map((it, idx) =>
      idx === currentIndex
        ? {
            ...it,
            status: 'verified' as const,
            verifiedAt: new Date().toISOString(),
            savedBillId: newBill.id,
          }
        : it
    );
    setQueue(updatedQueue);

    notifyChangesSaved(
      `Saved #${newBill.billNumber} → ${
        newBill.isNonGstVault ? 'Stealth Vault (Series 2)' : 'GST Ledger (Series 1)'
      }`
    );

    advanceToNextUnverified(updatedQueue, currentIndex);
  };

  const handleSkipCurrent = () => {
    if (!activeItem) return;
    const updatedQueue = queue.map((it, idx) =>
      idx === currentIndex ? { ...it, status: 'skipped' as const } : it
    );
    setQueue(updatedQueue);
    advanceToNextUnverified(updatedQueue, currentIndex);
  };

  const handleApproveAllValid = async () => {
    if (isBatchApproving || queue.length === 0) return;
    setIsBatchApproving(true);

    let workingBills = [...allBills];
    const workingDupHashes = new Set<string>(Array.from(duplicateIndex.keys()));
    const updatedQueue = [...queue];
    let approvedCount = 0;
    let skippedDuplicates = 0;
    let skippedIncomplete = 0;

    try {
      for (let i = 0; i < updatedQueue.length; i++) {
        const item = updatedQueue[i];
        if (item.status === 'verified' || item.status === 'skipped') continue;

        let extractedItem = item;
        if (!extractedItem.extractedData) {
          extractedItem = await extractSingleQueueItem(item, allParties, existingCatalog, docType);
          updatedQueue[i] = extractedItem;
        }

        const ext = extractedItem.extractedData;
        if (!ext || ext.ocrKeyMissing) {
          skippedIncomplete++;
          continue;
        }

        const isPurchase = (ext.documentType || docType) === 'purchase_bill';
        const gstStatus = detectGstStatus(ext);
        const tier: TaxType = gstStatus.isGst ? 'gst' : 'non_gst';
        const partyName = isPurchase
          ? ext.manufacturerName || ext.customerName || ''
          : ext.customerName || ext.manufacturerName || '';
        const partyGstin = (
          isPurchase ? ext.manufacturerGstin || '' : ext.customerGstin || ''
        )
          .trim()
          .toUpperCase();
        const partyState = (
          isPurchase
            ? ext.manufacturerStateCode || ext.customerStateCode || ''
            : ext.customerStateCode || ext.manufacturerStateCode || ''
        )
          .trim()
          .slice(0, 2);

        const nums = calculateNextBillNumbers(workingBills);
        const bNo = isPurchase
          ? (ext.billNumber || '').trim()
          : ext.billNumber || (tier === 'non_gst' ? nums.nonGstBillNo : nums.gstBillNo);
        const bDate = ext.date || new Date().toISOString().split('T')[0];

        const rawSub = round2(
          Number(
            ext.taxableValue ??
              (isPurchase ? ext.subtotalCost || ext.subtotalSale || 0 : ext.subtotalSale || ext.subtotalCost || 0)
          )
        );
        const rawGst =
          tier === 'gst'
            ? round2(
                Number(ext.cgstAmount || 0) +
                  Number(ext.sgstAmount || 0) +
                  Number(ext.igstAmount || 0) ||
                  Number(isPurchase ? ext.gstAmountCost || ext.gstAmountSale || 0 : ext.gstAmountSale || ext.gstAmountCost || 0)
              )
            : 0;
        const rawRound = round2(Number(ext.roundOff || 0));
        const tot = round2(Number(ext.grandTotal || 0) || rawSub + rawGst + rawRound);

        if (!partyName.trim() || !bNo || tot <= 0) {
          skippedIncomplete++;
          continue;
        }

        // Duplicate Firewall check
        const dupHash = computeInvoiceDuplicateHash(partyName, bNo, bDate, tot);
        if (workingDupHashes.has(dupHash)) {
          skippedDuplicates++;
          updatedQueue[i] = {
            ...extractedItem,
            error: 'Duplicate Invoice Detected',
          };
          continue;
        }

        const party = ensurePartyRecord(
          partyName,
          isPurchase ? 'manufacturer' : 'customer',
          partyGstin,
          partyState,
          isPurchase ? ext.manufacturerCity || '' : ext.customerCity || '',
          isPurchase ? ext.manufacturerPhone || '' : ext.customerPhone || '',
          tier,
          isPurchase ? ext.manufacturerAddress || '' : ext.customerAddress || '',
          ext.vendorBankAccount || '',
          ext.vendorIfsc || '',
          ''
        );

        const dueStr =
          ext.dueDate || computeDueDateFromTerms(bDate, ext.paymentTermsDays || 15);

        const mappedItems: LineItem[] =
          ext.items && ext.items.length > 0
            ? ext.items.map((it, idx) => {
                const q = Number(it.qty ?? (isPurchase ? it.buyQty : it.sellQty) ?? 0);
                const r = Number(it.rate ?? (isPurchase ? it.buyRate : it.sellRate) ?? 0);
                const a = round2(Number(it.amount ?? (isPurchase ? it.buyAmount : it.sellAmount) ?? q * r));
                return {
                  id: `li-${Date.now()}-${i}-${idx}`,
                  description: it.description || 'Item',
                  hsnSac: it.hsnSac,
                  packetsCount: it.packetsCount,
                  bagSize: it.bagSize,
                  micronGauge: it.micronGauge,
                  materialType: it.materialType || 'HM',
                  buyUnit: 'kg',
                  sellUnit: mapUnitLabelToErpUnit(it.unit || it.sellUnit),
                  buyQty: q,
                  sellQty: q,
                  conversionFactor: it.conversionFactor || 1,
                  buyRate: isPurchase ? r : 0,
                  buyAmount: isPurchase ? a : 0,
                  sellRate: isPurchase ? 0 : r,
                  sellAmount: isPurchase ? 0 : a,
                };
              })
            : [
                {
                  id: `li-${Date.now()}-${i}`,
                  description: 'Imported Invoice Total',
                  buyUnit: 'kg',
                  sellUnit: 'kg',
                  buyQty: 1,
                  sellQty: 1,
                  conversionFactor: 1,
                  buyRate: isPurchase ? rawSub : 0,
                  buyAmount: isPurchase ? rawSub : 0,
                  sellRate: isPurchase ? 0 : rawSub,
                  sellAmount: isPurchase ? 0 : rawSub,
                },
              ];

        const batchHistorical = isDateBeforeGoLive(bDate, effectiveGoLiveDate);

        const billObj: Bill = {
          id: `bill_batch_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          // Purchase Bills keep vendor invoice # as masterRefNo
          masterRefNo: isPurchase ? bNo : nums.masterRefNo,
          billNumber: bNo,
          date: bDate,
          dueDate: dueStr,
          customerId: isPurchase ? 'self_warehouse' : party.id,
          customerName: isPurchase ? 'Self / Warehouse Stock' : party.name,
          customerCity: isPurchase ? '' : party.city,
          customerGstin: isPurchase ? '' : party.gstin,
          customerTaxType: tier,
          manufacturerId: isPurchase ? party.id : 'direct_mill',
          manufacturerName: isPurchase ? party.name : 'In-House / Mill Direct',
          manufacturerCity: isPurchase ? party.city : '',
          manufacturerGstin: isPurchase ? party.gstin : '',
          manufacturerTaxType: tier,
          items: mappedItems,
          subtotalSale: isPurchase ? 0 : rawSub,
          gstAmountSale: isPurchase ? 0 : rawGst,
          totalSaleAmount: isPurchase ? 0 : tot,
          subtotalCost: isPurchase ? rawSub : 0,
          gstAmountCost: isPurchase ? rawGst : 0,
          totalCostAmount: isPurchase ? tot : 0,
          netProfit: 0,
          profitMarginPercent: 0,
          orderStatus: 'completed',
          customerPaidAmount: 0,
          customerBalanceDue: batchHistorical || isPurchase || tot <= 0 ? 0 : tot,
          customerPaymentStatus:
            batchHistorical || isPurchase || tot <= 0 ? 'fully_paid' : 'unpaid',
          customerPayments: [],
          manufacturerPaidAmount: 0,
          manufacturerBalanceDue: batchHistorical || !isPurchase || tot <= 0 ? 0 : tot,
          manufacturerPaymentStatus:
            batchHistorical || !isPurchase || tot <= 0 ? 'fully_paid' : 'unpaid',
          manufacturerPayments: [],
          isNonGstVault: tier === 'non_gst',
          isHistorical: batchHistorical,
          notes: `${batchHistorical ? '[Historical Backfill] ' : ''}Batch Approved via Smart Invoice Importer (${item.fileName})${
            rawRound !== 0 ? ` · Round Off: ${rawRound > 0 ? '+' : ''}${rawRound.toFixed(2)}` : ''
          }`,
        };

        onSaveBill(billObj);
        workingBills = [...workingBills, billObj];
        workingDupHashes.add(dupHash);
        approvedCount++;
        updatedQueue[i] = {
          ...extractedItem,
          status: 'verified',
          verifiedAt: new Date().toISOString(),
          savedBillId: billObj.id,
        };
      }

      setSessionSavedBills((prev) => [...prev, ...workingBills.slice(allBills.length)]);
      setQueue(updatedQueue);

      const parts = [`${approvedCount} bill(s) approved`];
      if (skippedDuplicates > 0) parts.push(`${skippedDuplicates} duplicate(s) blocked`);
      if (skippedIncomplete > 0) parts.push(`${skippedIncomplete} need manual review`);
      notifyChangesSaved(`Batch complete: ${parts.join(' · ')}.`);
    } finally {
      setIsBatchApproving(false);
    }
  };

  // Filtered parties for dropdown
  const matchingParties = useMemo(() => {
    const q = partyNameInput.trim().toLowerCase();
    const expectedType = docType === 'purchase_bill' ? 'manufacturer' : 'customer';
    const sorted = [...allParties].sort((a, b) =>
      a.type === expectedType && b.type !== expectedType ? -1 : 1
    );
    if (!q) return sorted.slice(0, 8);
    return sorted
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.gstin && p.gstin.toLowerCase().includes(q)) ||
          (p.city && p.city.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [allParties, partyNameInput, docType]);

  const counts = useMemo(() => {
    const verified = queue.filter((i) => i.status === 'verified').length;
    const skipped = queue.filter((i) => i.status === 'skipped').length;
    const remaining = queue.length - verified - skipped;
    const percent = queue.length > 0 ? Math.round(((verified + skipped) / queue.length) * 100) : 0;
    return { verified, skipped, remaining, percent };
  }, [queue]);

  if (!isOpen) return null;

  const isPdf =
    activeItem &&
    (activeItem.fileType === 'application/pdf' || activeItem.fileName.toLowerCase().endsWith('.pdf'));
  const isSpreadsheet =
    activeItem &&
    (activeItem.fileName.toLowerCase().endsWith('.csv') ||
      activeItem.fileName.toLowerCase().endsWith('.xlsx') ||
      activeItem.fileName.toLowerCase().endsWith('.xls'));
  const isImage = activeItem && !isPdf && !isSpreadsheet && Boolean(activeItem.previewUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="relative flex flex-col w-full max-w-[96vw] xl:max-w-[1480px] h-[94vh] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 bg-white shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap">
                Smart Invoice Importer
              </h2>
              {queue.length > 0 && (
                <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span>
                    Reviewing {Math.min(currentIndex + 1, queue.length)} of {queue.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{counts.remaining} remaining</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 font-medium">{counts.verified} approved</span>
                  {counts.skipped > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{counts.skipped} skipped</span>
                    </>
                  )}
                </div>
              )}
            </div>
            {queue.length > 0 && (
              <div className="mt-2 h-1 w-64 max-w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#C87D4B] transition-all duration-300"
                  style={{ width: `${counts.percent}%` }}
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openApiKeyModal}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                hasStoredGeminiKey
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{hasStoredGeminiKey ? '✓ AI OCR Ready' : 'Set OCR Key'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.jpg,.jpeg,.png,.webp,.csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) handleFilesAdded(e.target.files);
                e.target.value = '';
              }}
            />
            {queue.length > 0 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Files</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              aria-label="Close importer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Body */}
        {queue.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 bg-slate-50/70 overflow-y-auto">
            <div className="w-full max-w-2xl space-y-6">
              <div className="flex items-center justify-center">
                <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setDocType('purchase_bill')}
                    className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      docType === 'purchase_bill'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Purchase Bills (Supplier / Mill)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocType('sales_bill')}
                    className={`px-4 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                      docType === 'sales_bill'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Sales Bills (Customer)
                  </button>
                </div>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`w-full p-12 rounded-2xl border-2 border-dashed text-center transition-all cursor-pointer ${
                  isDragging
                    ? 'border-[#C87D4B] bg-[#C87D4B]/5'
                    : 'border-slate-300 bg-white hover:border-slate-400'
                }`}
              >
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto mb-4">
                  <Upload className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  Drop single or 100+ invoices to scan and route
                </h3>
                <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
                  Supports PDF, JPG, PNG, CSV, and Excel (.xlsx). Gemini 2.5 Flash Vision extracts every line item, GST split (IGST vs CGST+SGST), vendor bank details, and checks for duplicates.
                </p>
                <div className="mt-6">
                  <span className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg transition-colors">
                    Select Invoice Files
                  </span>
                </div>
                <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center gap-4 text-xs text-slate-500 flex-wrap">
                  <span>GSTIN-First Party Matching</span>
                  <span aria-hidden="true">·</span>
                  <span>Multi-Row Line Items</span>
                  <span aria-hidden="true">·</span>
                  <span>Duplicate Invoice Firewall</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Side-by-Side Split Verification Screen */
          <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
            {/* LEFT PANE: High-Res Zoomable/Rotatable Document Viewer */}
            <div className="lg:w-[46%] flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-100/80 min-h-[260px] lg:min-h-0">
              {/* Viewer Toolbar */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-slate-200 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="text-xs font-medium text-slate-800 truncate">
                    {activeItem?.fileName}
                  </span>
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                    {activeItem ? `${(activeItem.fileSize / 1024).toFixed(0)} KB` : ''}
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleRescanActive}
                    disabled={isExtracting}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer disabled:opacity-50"
                    title="Re-run Gemini Vision OCR"
                  >
                    <RefreshCw className={`w-3 h-3 ${isExtracting ? 'animate-spin' : ''}`} />
                    <span>Rescan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(50, z - 20))}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums text-slate-600 w-10 text-center">
                    {zoom}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(250, z + 20))}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                    title="Rotate 90°"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(100);
                      setRotation(0);
                    }}
                    className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                    title="Reset View"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Document Canvas */}
              <div className="flex-1 overflow-auto flex items-center justify-center p-4">
                {isImage && activeItem.previewUrl ? (
                  <img
                    src={activeItem.previewUrl}
                    alt={activeItem.fileName}
                    referrerPolicy="no-referrer"
                    style={{
                      transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                      transformOrigin: 'center center',
                    }}
                    className="max-w-full max-h-full object-contain rounded-lg shadow-sm transition-transform duration-150 bg-white"
                  />
                ) : isPdf && activeItem.previewUrl ? (
                  <iframe
                    src={activeItem.previewUrl}
                    title={activeItem.fileName}
                    className="w-full h-full min-h-[380px] rounded-lg border border-slate-200 bg-white"
                  />
                ) : isSpreadsheet && activeItem.csvData ? (
                  <div className="w-full h-full bg-white rounded-lg border border-slate-200 overflow-auto">
                    <div className="px-3 py-2 border-b border-slate-100 flex items-center gap-2 text-xs text-slate-600">
                      <Table className="w-3.5 h-3.5" />
                      <span>Spreadsheet Preview ({activeItem.csvData.rows.length} rows)</span>
                    </div>
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200">
                          {activeItem.csvData.headers.map((h, i) => (
                            <th
                              key={i}
                              className="px-3 py-2 font-semibold text-slate-700 whitespace-nowrap"
                            >
                              {h || `Col ${i + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                        {activeItem.csvData.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-1.5 text-slate-700 whitespace-nowrap">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-center p-8 bg-white rounded-xl border border-slate-200 max-w-sm">
                    <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-800">{activeItem?.fileName}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Preview ready after extraction. Use the right panel to verify details.
                    </p>
                  </div>
                )}
              </div>

              {/* Queue Filmstrip Strip */}
              {queue.length > 1 && (
                <div className="px-3 py-2 bg-white border-t border-slate-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
                  {queue.map((item, idx) => {
                    const isActive = idx === currentIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-[#243333] text-white border-[#243333]'
                            : item.status === 'verified'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.status === 'skipped'
                            ? 'bg-slate-100 text-slate-500 border-slate-200'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span className="font-mono text-[11px] tabular-nums">{idx + 1}.</span>
                        <span className="max-w-[110px] truncate">{item.fileName}</span>
                        {item.status === 'verified' && <CheckCircle2 className="w-3 h-3 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT PANE: Auto-Extracted Editable Bill Entry Form */}
            <div className="lg:w-[54%] flex flex-col bg-white min-h-0">
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {/* Extraction Loading State */}
                {isExtracting && (
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C87D4B]" />
                    <span>Reading invoice with Gemini 2.5 Flash Vision OCR...</span>
                  </div>
                )}

                {/* Missing Gemini API Key Banner */}
                {!isExtracting && ocrKeyMissing && (
                  <div className="flex items-start justify-between gap-3 px-3.5 py-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900">
                    <div className="flex items-start gap-2.5">
                      <KeyRound className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{MISSING_OCR_KEY_MESSAGE}</span>
                    </div>
                    <button
                      type="button"
                      onClick={openApiKeyModal}
                      className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg shrink-0 cursor-pointer transition-colors"
                    >
                      Open Settings
                    </button>
                  </div>
                )}

                {/* OCR Error Banner */}
                {!isExtracting && !ocrKeyMissing && ocrError && (
                  <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold">OCR Notice: </span>
                      <span>{ocrError}</span>
                    </div>
                  </div>
                )}

                {/* Duplicate Invoice Firewall Alert */}
                {activeDuplicateMatch && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="text-xs text-rose-900">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-semibold">
                            Duplicate Invoice Detected
                          </span>
                          <span className="font-semibold">Blocked by Invoice Firewall</span>
                        </div>
                        <p className="text-rose-700 mt-1">
                          Matches existing Bill{' '}
                          <span className="font-mono font-semibold">
                            #{activeDuplicateMatch.billNumber}
                          </span>{' '}
                          ({activeDuplicateMatch.date}) for{' '}
                          <span className="font-medium">{partyNameInput}</span> totaling{' '}
                          <span className="font-mono tabular-nums font-semibold">
                            {formatCurrency(
                              activeDuplicateMatch.totalSaleAmount ||
                                activeDuplicateMatch.totalCostAmount
                            )}
                          </span>
                          .
                        </p>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-rose-800 pl-6 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={overrideDuplicate}
                        onChange={(e) => setOverrideDuplicate(e.target.checked)}
                        className="rounded border-rose-300"
                      />
                      <span>Override firewall and allow saving this bill anyway</span>
                    </label>
                  </div>
                )}

                {/* Row 1: Transaction Type + 3-Series Auto-Routing */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-600">
                      Transaction Type
                    </label>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setDocType('purchase_bill')}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          docType === 'purchase_bill'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Purchase Bill
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocType('sales_bill')}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          docType === 'sales_bill'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Sales Bill
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-600">
                        Auto-Sorted Ledger Series
                      </label>
                      <span className="text-[11px] text-slate-500 truncate">
                        {displaySeriesReason}
                      </span>
                    </div>
                    <div className={`grid gap-1 p-1 bg-slate-100 rounded-lg ${docType === 'sales_bill' ? 'grid-cols-3' : 'grid-cols-2'}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerTier('gst');
                          setSalesSeries('series_1');
                          applyTaxCalculation(taxableValue, 'gst', gstMode);
                        }}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                          (docType === 'purchase_bill' ? ledgerTier === 'gst' : salesSeries === 'series_1')
                            ? 'bg-white text-emerald-800 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Series 1 · GST</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerTier('non_gst');
                          setSalesSeries('series_2');
                          applyTaxCalculation(taxableValue, 'non_gst', gstMode);
                        }}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                          (docType === 'purchase_bill' ? ledgerTier === 'non_gst' : salesSeries === 'series_2')
                            ? 'bg-[#243333] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Series 2 · Vault</span>
                      </button>
                      {docType === 'sales_bill' && (
                        <button
                          type="button"
                          onClick={() => {
                            setSalesSeries('series_3');
                          }}
                          className={`py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                            salesSeries === 'series_3'
                              ? 'bg-indigo-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Series 3 · Default</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Series 3 Master Reference Strip (Vendor Invoice # for Purchase Bills, JP-2627-XXX for Sales Bills) */}
                <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                  <div className="flex items-center gap-2 min-w-0">
                    <Layers className="w-3.5 h-3.5 text-[#C87D4B] shrink-0" />
                    <span className="shrink-0">
                      {docType === 'purchase_bill'
                        ? 'Series 3 Vendor Ref:'
                        : 'Series 3 Master Serial:'}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 truncate">
                      {docType === 'purchase_bill'
                        ? billNumber.trim() || 'Enter vendor invoice #'
                        : nextNumbers.masterRefNo}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-500">
                    {extractionEngineLabel && (
                      <span className="font-mono text-slate-400">{extractionEngineLabel}</span>
                    )}
                    <span>
                      {ledgerTier === 'non_gst' ? 'Vault (Encrypted)' : 'Public GST Ledger'}
                    </span>
                  </div>
                </div>

                {/* Purchase-to-Sale Order Linking (Optional on Purchase Bills) */}
                {docType === 'purchase_bill' && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-800">
                        Link to Customer Sales Order / Bill (Optional)
                      </label>
                      <span className="text-[11px] text-slate-500">
                        Maps cost to Net Profit ₹ &amp; Margin %
                      </span>
                    </div>
                    <select
                      value={linkedSalesBillId}
                      onChange={(e) => setLinkedSalesBillId(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    >
                      <option value="">Standalone Purchase Bill (Warehouse / General Stock)</option>
                      {linkableSalesBills.map((sb) => (
                        <option key={sb.id} value={sb.id}>
                          #{sb.billNumber} · {sb.customerName} ({sb.date}) — Sale{' '}
                          {formatCurrency(sb.totalSaleAmount)}
                        </option>
                      ))}
                    </select>
                    {linkedSalesBill &&
                      (() => {
                        const effDye =
                          stereoDyeCharge > 0
                            ? stereoDyeCharge
                            : linkedSalesBill.stereoDyeCost || 0;
                        const projProfit =
                          (linkedSalesBill.totalSaleAmount || 0) - grandTotal - effDye;
                        const projMargin =
                          (linkedSalesBill.totalSaleAmount || 0) > 0
                            ? ((projProfit / linkedSalesBill.totalSaleAmount) * 100).toFixed(1)
                            : '0.0';
                        return (
                          <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                            <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                              <span className="text-[10px] text-slate-500 block">Linked Sale</span>
                              <span className="font-mono font-semibold text-slate-900">
                                {formatCurrency(linkedSalesBill.totalSaleAmount)}
                              </span>
                            </div>
                            <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                              <span className="text-[10px] text-slate-500 block">
                                Factory + Dye Cost
                              </span>
                              <span className="font-mono font-semibold text-slate-900">
                                {formatCurrency(grandTotal + effDye)}
                              </span>
                            </div>
                            <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                              <span className="text-[10px] text-slate-500 block">
                                Order Net Profit
                              </span>
                              <span
                                className={`font-mono font-semibold ${
                                  projProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                }`}
                              >
                                {formatCurrency(projProfit)} ({projMargin}%)
                              </span>
                            </div>
                          </div>
                        );
                      })()}
                  </div>
                )}

                {/* Row 2: Invoice No, Date, Terms, Due Date */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      {docType === 'purchase_bill' ? 'Vendor Invoice #' : 'Invoice / Bill No'}
                    </label>
                    <input
                      type="text"
                      value={billNumber}
                      onChange={(e) => setBillNumber(e.target.value)}
                      placeholder={docType === 'purchase_bill' ? 'e.g. RI/2026-27/369' : 'JP-2627-001'}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Invoice Date
                    </label>
                    <input
                      type="date"
                      value={billDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setBillDate(nextDate);
                        setIsHistorical(
                          Boolean(nextDate) && isDateBeforeGoLive(nextDate, effectiveGoLiveDate)
                        );
                        if (nextDate && paymentTermsDays) {
                          setDueDate(
                            computeDueDateFromTerms(nextDate, parseInt(paymentTermsDays, 10))
                          );
                        }
                      }}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Terms (Days)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={paymentTermsDays}
                      onChange={(e) => {
                        const v = e.target.value;
                        setPaymentTermsDays(v);
                        const days = parseInt(v, 10);
                        if (billDate && !isNaN(days) && days > 0) {
                          setDueDate(computeDueDateFromTerms(billDate, days));
                        }
                      }}
                      placeholder="e.g. 30"
                      className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                </div>

                {/* Historical Record (Before Go-Live Date) Toggle */}
                <label className="flex items-start gap-2.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/80 cursor-pointer hover:bg-slate-100/70 transition-colors">
                  <input
                    type="checkbox"
                    checked={isHistorical}
                    onChange={(e) => setIsHistorical(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-[#C87D4B] focus:ring-[#C87D4B]"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">
                      Historical Record (Before Go-Live Date)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Go-Live:{' '}
                      <span className="font-mono">{formatIsoToDDMMYYYY(effectiveGoLiveDate)}</span>{' '}
                      · Saved for search &amp; PDF preview only. Will not affect live balances or stock.
                    </div>
                  </div>
                </label>

                {/* Row 3: Smart Party Auto-Match & Auto-Create (GSTIN-First) */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-semibold text-slate-800">
                      {docType === 'purchase_bill'
                        ? 'Supplier / Manufacturer Ledger'
                        : 'Customer Ledger'}
                    </label>
                    <div className="flex items-center gap-2">
                      {livePartyMatch.party ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            Linked to Existing Account
                            {livePartyMatch.matchType === 'gstin'
                              ? ' (GSTIN match)'
                              : ' (Name match)'}
                          </span>
                        </span>
                      ) : partyNameInput.trim() ? (
                        <>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                            + New Account Will Be Created
                          </span>
                          <button
                            type="button"
                            onClick={handleQuickCreateParty}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C87D4B] hover:text-[#b06a3c] cursor-pointer"
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Save Now</span>
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={partyNameInput}
                      onFocus={() => setIsPartyDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setIsPartyDropdownOpen(false), 180)}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setPartyNameInput(nextName);
                        setSelectedPartyId('');
                        setPartyMatchType('none');
                        setIsPartyDropdownOpen(true);
                      }}
                      placeholder="Search existing party or type new party name..."
                      className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                    {isPartyDropdownOpen && matchingParties.length > 0 && (
                      <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-44 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-lg divide-y divide-slate-100">
                        {matchingParties.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onMouseDown={() => {
                              setSelectedPartyId(p.id);
                              setPartyMatchType(
                                partyGstinInput &&
                                  p.gstin &&
                                  p.gstin.toUpperCase() === partyGstinInput.toUpperCase()
                                  ? 'gstin'
                                  : 'name'
                              );
                              setPartyNameInput(p.name);
                              const g = p.gstin || '';
                              setPartyGstinInput(g);
                              const sc =
                                p.stateCode ||
                                (g.length >= 2 && /^\d{2}/.test(g) ? g.slice(0, 2) : '');
                              setPartyStateCodeInput(sc);
                              setPartyAddressInput(p.address || '');
                              setPartyCityInput(p.city || '');
                              setPartyPhoneInput(p.phone || '');
                              if (p.bankAccount) setPartyBankAccountInput(p.bankAccount);
                              if (p.ifscCode) setPartyIfscInput(p.ifscCode);
                              const nextMode = detectGstTaxMode(g, sc, COMPANY_STATE_CODE);
                              setGstMode(nextMode);
                              applyTaxCalculation(taxableValue, ledgerTier, nextMode);
                              setIsPartyDropdownOpen(false);
                            }}
                            className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between text-xs cursor-pointer"
                          >
                            <div>
                              <span className="font-medium text-slate-900">{p.name}</span>
                              {p.city && <span className="text-slate-400 ml-1.5">· {p.city}</span>}
                            </div>
                            <span className="text-[11px] font-mono text-slate-400">
                              {p.gstin || p.type}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] text-slate-500 mb-1">GSTIN</label>
                      <input
                        type="text"
                        value={partyGstinInput}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          setPartyGstinInput(val);
                          const sc =
                            val.length >= 2 && /^\d{2}/.test(val)
                              ? val.slice(0, 2)
                              : partyStateCodeInput;
                          if (val.length >= 2 && /^\d{2}/.test(val)) {
                            setPartyStateCodeInput(val.slice(0, 2));
                          }
                          const matched = findMatchingParty(
                            allParties,
                            val,
                            partyNameInput,
                            docType === 'purchase_bill' ? 'manufacturer' : 'customer'
                          );
                          if (matched.party && matched.matchType === 'gstin') {
                            setSelectedPartyId(matched.party.id);
                            setPartyMatchType('gstin');
                          }
                          const nextMode = detectGstTaxMode(val, sc, COMPANY_STATE_CODE);
                          setGstMode(nextMode);
                          if (isValidGstin(val)) {
                            setLedgerTier('gst');
                            setDetectedReason('GSTIN detected');
                            applyTaxCalculation(taxableValue, 'gst', nextMode);
                          } else {
                            applyTaxCalculation(taxableValue, ledgerTier, nextMode);
                          }
                        }}
                        placeholder="15-char GSTIN"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        State Code{effectiveStateName ? ` (${effectiveStateName.split(' ')[0]})` : ''}
                      </label>
                      <input
                        type="text"
                        maxLength={2}
                        value={partyStateCodeInput}
                        onChange={(e) => {
                          const sc = e.target.value.replace(/\D/g, '').slice(0, 2);
                          setPartyStateCodeInput(sc);
                          if (sc.length === 2) {
                            const nextMode = detectGstTaxMode('', sc, COMPANY_STATE_CODE);
                            setGstMode(nextMode);
                            applyTaxCalculation(taxableValue, ledgerTier, nextMode);
                          }
                        }}
                        placeholder="e.g. 26"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">City</label>
                      <input
                        type="text"
                        list="smart-importer-city-suggestions"
                        value={partyCityInput}
                        onChange={(e) => setPartyCityInput(e.target.value)}
                        placeholder="Enter city (e.g., Surat, Mumbai, Delhi)"
                        autoComplete="off"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                      <datalist id="smart-importer-city-suggestions">
                        {savedCityOptions.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Phone</label>
                      <input
                        type="text"
                        value={partyPhoneInput}
                        onChange={(e) => setPartyPhoneInput(e.target.value)}
                        placeholder="Phone"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="sm:col-span-1">
                      <label className="block text-[11px] text-slate-500 mb-1">Address</label>
                      <input
                        type="text"
                        value={partyAddressInput}
                        onChange={(e) => setPartyAddressInput(e.target.value)}
                        placeholder="Billing / factory address"
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Bank Account (for Statement Match)
                      </label>
                      <input
                        type="text"
                        value={partyBankAccountInput}
                        onChange={(e) => setPartyBankAccountInput(e.target.value)}
                        placeholder="Account No."
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">IFSC Code</label>
                      <input
                        type="text"
                        value={partyIfscInput}
                        onChange={(e) => setPartyIfscInput(e.target.value.toUpperCase())}
                        placeholder="e.g. HDFC0001234"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>
                </div>

                {/* Row 4: Editable Multi-Row Line Items Table */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-800">
                      Line Items ({lineItems.length})
                    </label>
                    <button
                      type="button"
                      onClick={handleAddRow}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#243333] bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Row</span>
                    </button>
                  </div>

                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-xs border-collapse min-w-[600px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px]">
                          <th className="px-2 py-2 text-left font-semibold">Description</th>
                          <th className="px-2 py-2 text-left font-semibold w-20">HSN</th>
                          <th className="px-2 py-2 text-right font-semibold w-14">Pkts</th>
                          <th className="px-2 py-2 text-right font-semibold w-20">Qty</th>
                          <th className="px-2 py-2 text-left font-semibold w-16">Unit</th>
                          <th className="px-2 py-2 text-right font-semibold w-20">Rate</th>
                          <th className="px-2 py-2 text-right font-semibold w-24">Amount</th>
                          <th className="px-1 py-2 w-8"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {lineItems.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50/60">
                            <td className="px-1.5 py-1.5">
                              <input
                                type="text"
                                value={row.description}
                                onChange={(e) => handleUpdateRow(row.id, 'description', e.target.value)}
                                placeholder="Item description"
                                className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#243333]"
                              />
                            </td>
                            <td className="px-1 py-1.5">
                              <input
                                type="text"
                                value={row.hsnSac}
                                onChange={(e) => handleUpdateRow(row.id, 'hsnSac', e.target.value)}
                                placeholder="3923"
                                className="w-full px-1.5 py-1 text-xs font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#243333]"
                              />
                            </td>
                            <td className="px-1 py-1.5">
                              <input
                                type="text"
                                value={row.packetsCount}
                                onChange={(e) => handleUpdateRow(row.id, 'packetsCount', e.target.value)}
                                placeholder="0"
                                className="w-full px-1.5 py-1 text-right text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#243333]"
                              />
                            </td>
                            <td className="px-1 py-1.5">
                              <input
                                type="number"
                                step="0.01"
                                value={row.qty || ''}
                                onChange={(e) => handleUpdateRow(row.id, 'qty', e.target.value)}
                                placeholder="0"
                                className="w-full px-1.5 py-1 text-right text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#243333]"
                              />
                            </td>
                            <td className="px-1 py-1.5">
                              <input
                                type="text"
                                value={row.unit}
                                onChange={(e) => handleUpdateRow(row.id, 'unit', e.target.value)}
                                placeholder="KG"
                                className="w-full px-1.5 py-1 text-xs font-mono uppercase bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#243333]"
                              />
                            </td>
                            <td className="px-1 py-1.5">
                              <input
                                type="number"
                                step="0.01"
                                value={row.rate || ''}
                                onChange={(e) => handleUpdateRow(row.id, 'rate', e.target.value)}
                                placeholder="0"
                                className="w-full px-1.5 py-1 text-right text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#243333]"
                              />
                            </td>
                            <td className="px-1 py-1.5">
                              <input
                                type="number"
                                step="0.01"
                                value={row.amount || ''}
                                onChange={(e) => handleUpdateRow(row.id, 'amount', e.target.value)}
                                placeholder="0"
                                className="w-full px-1.5 py-1 text-right text-xs font-mono font-medium tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#243333]"
                              />
                            </td>
                            <td className="px-1 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleDeleteRow(row.id)}
                                className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                                title="Remove row"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Compact optional packaging specs + stereo/dye */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Category</label>
                      <select
                        value={bagMaterial}
                        onChange={(e) => setBagMaterial(e.target.value as BagMaterialOption)}
                        className="w-full px-2 py-1 text-xs bg-white border border-slate-200 rounded-md"
                      >
                        <option value="HM">HM-HDPE</option>
                        <option value="LDPE">LDPE</option>
                        <option value="BOPP">BOPP / PP</option>
                        <option value="Poly">Poly Roll</option>
                        <option value="2L-Pouch">2L Pouch</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Width (in)</label>
                      <input
                        type="text"
                        value={specWidth}
                        onChange={(e) => setSpecWidth(e.target.value)}
                        placeholder="-"
                        className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Height (in)</label>
                      <input
                        type="text"
                        value={specHeight}
                        onChange={(e) => setSpecHeight(e.target.value)}
                        placeholder="-"
                        className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">Micron</label>
                      <input
                        type="text"
                        value={specMicron}
                        onChange={(e) => setSpecMicron(e.target.value)}
                        placeholder="-"
                        className="w-full px-2 py-1 text-xs font-mono bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[10px] text-slate-500 mb-0.5">
                        Stereo / Dye (₹)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={stereoDyeCharge || ''}
                        onChange={(e) => {
                          const d = Number(e.target.value) || 0;
                          setStereoDyeCharge(d);
                          recalcFromLineItems(lineItems, d, ledgerTier, gstMode);
                        }}
                        placeholder="0"
                        className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                      />
                    </div>
                  </div>
                </div>

                {/* Row 5: Tax Summary (IGST vs CGST+SGST + Round Off + Grand Total) */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-medium">Taxable Value</span>
                    <input
                      type="number"
                      step="0.01"
                      value={taxableValue}
                      onChange={(e) => {
                        const sub = Number(e.target.value) || 0;
                        applyTaxCalculation(sub, ledgerTier, gstMode);
                      }}
                      className="w-32 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                    />
                  </div>

                  {ledgerTier === 'gst' && (
                    <>
                      <div className="flex items-center justify-between text-xs gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-600">
                            {gstMode === 'inter'
                              ? `IGST (18% · Inter-State vs GJ ${COMPANY_STATE_CODE})`
                              : `CGST + SGST (9%+9% · Gujarat ${COMPANY_STATE_CODE})`}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const nextMode = gstMode === 'intra' ? 'inter' : 'intra';
                              setGstMode(nextMode);
                              applyTaxCalculation(taxableValue, 'gst', nextMode);
                            }}
                            className="text-[11px] font-medium text-[#C87D4B] hover:underline cursor-pointer"
                          >
                            {gstMode === 'intra' ? 'Switch to IGST' : 'Switch to CGST+SGST'}
                          </button>
                        </div>
                        <span className="font-mono tabular-nums text-slate-700 font-medium">
                          {formatCurrency(totalGst)}
                        </span>
                      </div>

                      {gstMode === 'intra' ? (
                        <div className="grid grid-cols-2 gap-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">CGST (9%)</span>
                            <input
                              type="number"
                              step="0.01"
                              value={cgstAmount}
                              onChange={(e) => setCgstAmount(Number(e.target.value) || 0)}
                              className="w-24 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-500">SGST (9%)</span>
                            <input
                              type="number"
                              step="0.01"
                              value={sgstAmount}
                              onChange={(e) => setSgstAmount(Number(e.target.value) || 0)}
                              className="w-24 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-500">IGST (18%)</span>
                          <input
                            type="number"
                            step="0.01"
                            value={igstAmount}
                            onChange={(e) => setIgstAmount(Number(e.target.value) || 0)}
                            className="w-28 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                          />
                        </div>
                      )}
                    </>
                  )}

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">Round Off</span>
                    <input
                      type="number"
                      step="0.01"
                      value={roundOff}
                      onChange={(e) => setRoundOff(Number(e.target.value) || 0)}
                      className="w-24 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                    />
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900">Grand Total</span>
                    <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Sticky Action Footer */}
              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={handleSkipCurrent}
                  disabled={!activeItem || isBatchApproving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>Skip</span>
                </button>

                <div className="flex items-center gap-2.5">
                  {counts.remaining > 1 && (
                    <button
                      type="button"
                      onClick={handleApproveAllValid}
                      disabled={isBatchApproving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {isBatchApproving ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-700" />
                      )}
                      <span>Approve All Valid ({counts.remaining})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleApproveCurrent}
                    disabled={
                      !activeItem ||
                      isBatchApproving ||
                      (Boolean(activeDuplicateMatch) && !overrideDuplicate)
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <span>Approve &amp; Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Inline High-Z-Index Gemini API Key Modal */}
      {showApiKeyModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowApiKeyModal(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-900">
            <div className="px-5 py-4 bg-[#1E2929] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <KeyRound className="w-4 h-4 text-[#C87D4B]" />
                <div>
                  <h3 className="text-sm font-semibold">AI OCR Engine (Gemini API Key)</h3>
                  <p className="text-[11px] text-slate-300">
                    Stored locally on this device (`jainam_gemini_api_key`)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowApiKeyModal(false)}
                className="p-1 text-slate-300 hover:text-white rounded-lg cursor-pointer"
                aria-label="Close API key modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Gemini API Key
                </label>
                <div className="relative">
                  <input
                    type={showApiKeyText ? 'text' : 'password'}
                    value={apiKeyDraft}
                    onChange={(e) => setApiKeyDraft(e.target.value)}
                    placeholder="AIzaSy..."
                    autoFocus
                    className="w-full pl-3 pr-10 py-2.5 text-xs font-mono bg-slate-50 focus:bg-white border border-slate-300 focus:border-[#243333] rounded-lg outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKeyText((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title={showApiKeyText ? 'Hide key' : 'Show key'}
                  >
                    {showApiKeyText ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Used directly for PDF/image invoice scanning.</span>
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#C87D4B] hover:underline"
                  >
                    <span>Get API Key</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleClearApiKey}
                  disabled={!apiKeyDraft && !hasStoredGeminiKey}
                  className="px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg cursor-pointer disabled:opacity-40"
                >
                  Clear Key
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowApiKeyModal(false)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveApiKey}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg cursor-pointer"
                  >
                    Save Key
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
