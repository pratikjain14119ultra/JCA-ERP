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
import { getStoredGoLiveDate, isDateBeforeGoLive, formatIsoToDDMMYYYY } from '../utils/goLiveUtils';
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
  Search,
  Lock,
  ShieldCheck,
  RefreshCw,
  UserPlus,
  Layers,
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
}

type QuantityUnitOption = 'kg' | 'pcs' | 'rolls' | 'bundles';
type BagMaterialOption = 'HM' | 'LDPE' | 'BOPP' | 'Poly' | '2L-Pouch';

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

function isValidIndianGstin(val?: string): boolean {
  if (!val) return false;
  return /\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}\b/i.test(val.trim());
}

function detectGstStatus(extracted?: ExtractedBillData): {
  isGst: boolean;
  reason: string;
} {
  if (!extracted) return { isGst: true, reason: 'Default Regular GST' };
  const gstinPresent =
    isValidIndianGstin(extracted.customerGstin) || isValidIndianGstin(extracted.manufacturerGstin);
  const extAny = extracted as any;
  const taxSum =
    Number(extracted.gstAmountSale || 0) +
    Number(extracted.gstAmountCost || 0) +
    Number(extAny.cgstAmount || 0) +
    Number(extAny.sgstAmount || 0) +
    Number(extAny.igstAmount || 0);

  if (gstinPresent || taxSum > 0 || extracted.taxType === 'gst') {
    return {
      isGst: true,
      reason: gstinPresent ? 'GSTIN detected' : 'CGST/SGST/IGST detected',
    };
  }
  return {
    isGst: false,
    reason: 'Zero tax / Cash estimate detected',
  };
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

  // Active Document Editable Form State
  const [docType, setDocType] = useState<'sales_bill' | 'purchase_bill'>(initialDocTypeHint);
  const [ledgerTier, setLedgerTier] = useState<'gst' | 'non_gst'>('gst');
  const [autoSortReason, setAutoSortReason] = useState<string>('');
  const [billNumber, setBillNumber] = useState<string>('');
  const [billDate, setBillDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [isHistorical, setIsHistorical] = useState<boolean>(() =>
    isDateBeforeGoLive(new Date().toISOString().split('T')[0], effectiveGoLiveDate)
  );
  const [dueDate, setDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split('T')[0];
  });

  // Party Fields
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [partyNameInput, setPartyNameInput] = useState<string>('');
  const [partyGstinInput, setPartyGstinInput] = useState<string>('');
  const [partyAddressInput, setPartyAddressInput] = useState<string>('');
  const [partyCityInput, setPartyCityInput] = useState<string>('');
  const [partyPhoneInput, setPartyPhoneInput] = useState<string>('');
  const [isPartyDropdownOpen, setIsPartyDropdownOpen] = useState<boolean>(false);
  // Optional Purchase-to-Sale Order Link (maps factory purchase bill cost onto an existing customer sales bill)
  const [linkedSalesBillId, setLinkedSalesBillId] = useState<string>('');

  // Unit & Packaging Specs
  const [unitOption, setUnitOption] = useState<QuantityUnitOption>('kg');
  const [conversionFactor, setConversionFactor] = useState<number>(20);
  const [itemDescription, setItemDescription] = useState<string>('HM-HDPE Packaging Bags');
  const [specWidth, setSpecWidth] = useState<string>('16');
  const [specHeight, setSpecHeight] = useState<string>('24');
  const [specMicron, setSpecMicron] = useState<string>('235');
  const [bagMaterial, setBagMaterial] = useState<BagMaterialOption>('HM');

  // Financials
  const [quantity, setQuantity] = useState<number>(100);
  const [rate, setRate] = useState<number>(165);
  const [stereoDyeCharge, setStereoDyeCharge] = useState<number>(0);
  const [taxableValue, setTaxableValue] = useState<number>(16500);
  const [gstMode, setGstMode] = useState<'intra' | 'inter'>('intra');
  const [cgstAmount, setCgstAmount] = useState<number>(1485);
  const [sgstAmount, setSgstAmount] = useState<number>(1485);
  const [igstAmount, setIgstAmount] = useState<number>(0);
  const [overrideDuplicate, setOverrideDuplicate] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<DocumentQueueItem[]>(queue);
  queueRef.current = queue;

  const allParties = useMemo(
    () => [...existingParties, ...sessionAddedParties],
    [existingParties, sessionAddedParties]
  );

  const allBills = useMemo(
    () => [...existingBills, ...sessionSavedBills],
    [existingBills, sessionSavedBills]
  );

  // Pre-compute duplicate hash index across all existing + session bills
  const duplicateIndex = useMemo(() => {
    const map = new Map<string, Bill>();
    allBills.forEach((b) => {
      const partyLabel = b.customerName && b.customerName !== 'Self / Warehouse Stock'
        ? b.customerName
        : b.manufacturerName;
      const amt = b.totalSaleAmount > 0 ? b.totalSaleAmount : b.totalCostAmount;
      const h1 = computeInvoiceDuplicateHash(partyLabel, b.billNumber, b.date, amt);
      map.set(h1, b);
      if (b.manufacturerName && b.manufacturerName !== partyLabel) {
        const h2 = computeInvoiceDuplicateHash(b.manufacturerName, b.billNumber, b.date, b.totalCostAmount || amt);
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

  // Hydrate editable form whenever activeItem extraction finishes or currentIndex changes
  useEffect(() => {
    if (!activeItem) return;
    setZoom(100);
    setRotation(0);
    setOverrideDuplicate(false);
    setLinkedSalesBillId('');

    const ext = activeItem.extractedData;
    if (!ext) return;

    const detectedType = ext.documentType || docType;
    setDocType(detectedType);

    const gstCheck = detectGstStatus(ext);
    setLedgerTier(gstCheck.isGst ? 'gst' : 'non_gst');
    setAutoSortReason(gstCheck.reason);

    setBillNumber(
      ext.billNumber || (gstCheck.isGst ? nextNumbers.gstBillNo : nextNumbers.nonGstBillNo)
    );
    setBillDate(ext.date || new Date().toISOString().split('T')[0]);
    if (ext.dueDate) {
      setDueDate(ext.dueDate);
    } else {
      const d = new Date(ext.date || Date.now());
      d.setDate(d.getDate() + 15);
      setDueDate(isNaN(d.getTime()) ? new Date().toISOString().split('T')[0] : d.toISOString().split('T')[0]);
    }

    // Party binding
    const extractedName =
      detectedType === 'purchase_bill'
        ? ext.manufacturerName || ext.customerName || ''
        : ext.customerName || ext.manufacturerName || '';
    const extractedGstin =
      detectedType === 'purchase_bill'
        ? ext.manufacturerGstin || ext.customerGstin || ''
        : ext.customerGstin || ext.manufacturerGstin || '';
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
        ? (ext as any).manufacturerAddress || ext.customerAddress || ''
        : ext.customerAddress || (ext as any).manufacturerAddress || '';

    const matched = allParties.find(
      (p) =>
        (extractedGstin && p.gstin && p.gstin.toUpperCase() === extractedGstin.toUpperCase()) ||
        (extractedName && p.name.toLowerCase() === extractedName.toLowerCase()) ||
        (extractedName &&
          extractedName.length > 3 &&
          p.name.toLowerCase().includes(extractedName.toLowerCase()))
    );

    setSelectedPartyId(matched?.id || '');
    setPartyNameInput(matched?.name || extractedName);
    setPartyGstinInput(matched?.gstin || extractedGstin);
    setPartyAddressInput(matched?.address || extractedAddress);
    setPartyCityInput(matched?.city || extractedCity);
    setPartyPhoneInput(matched?.phone || extractedPhone);

    // Line item & specs
    const first = ext.items?.[0];
    if (first) {
      setItemDescription(first.description || 'Packaging Material');
      const qtyVal = detectedType === 'purchase_bill' ? first.buyQty || first.sellQty || 1 : first.sellQty || first.buyQty || 1;
      const rateVal = detectedType === 'purchase_bill' ? first.buyRate || first.sellRate || 0 : first.sellRate || first.buyRate || 0;
      setQuantity(qtyVal);
      setRate(rateVal);
      setUnitOption(first.sellUnit === 'pcs' ? 'pcs' : 'kg');
      setConversionFactor(first.conversionFactor || 20);

      if (first.bagSize && first.bagSize.toLowerCase().includes('x')) {
        const parts = first.bagSize.toLowerCase().split('x');
        setSpecWidth(parts[0] || '16');
        setSpecHeight(parts[1] || '24');
      }
      if (first.micronGauge) {
        const digits = first.micronGauge.replace(/[^\d.]/g, '');
        if (digits) setSpecMicron(digits);
      }
      if (first.materialType) {
        const m = first.materialType.toUpperCase();
        if (m.includes('LD')) setBagMaterial('LDPE');
        else if (m.includes('BOPP') || m.includes('PP')) setBagMaterial('BOPP');
        else if (m.includes('POUCH') || m.includes('2L')) setBagMaterial('2L-Pouch');
        else if (m.includes('POLY')) setBagMaterial('Poly');
        else setBagMaterial('HM');
      }
    }

    const dye = Number(detectedType === 'purchase_bill' ? ext.stereoDyeCost || 0 : ext.stereoDyeSale || 0);
    setStereoDyeCharge(dye);

    const sub =
      Number(detectedType === 'purchase_bill' ? ext.subtotalCost || ext.subtotalSale || 0 : ext.subtotalSale || ext.subtotalCost || 0) ||
      Math.round((first?.sellQty || 100) * (first?.sellRate || 150));
    setTaxableValue(sub);

    const extAny = ext as any;
    const rawCgst = Number(extAny.cgstAmount || 0);
    const rawSgst = Number(extAny.sgstAmount || 0);
    const rawIgst = Number(extAny.igstAmount || 0);
    const rawGst = Number(detectedType === 'purchase_bill' ? ext.gstAmountCost || ext.gstAmountSale || 0 : ext.gstAmountSale || ext.gstAmountCost || 0);

    if (!gstCheck.isGst) {
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(0);
    } else if (rawIgst > 0) {
      setGstMode('inter');
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(Math.round(rawIgst));
    } else if (rawCgst > 0 || rawSgst > 0) {
      setGstMode('intra');
      setCgstAmount(Math.round(rawCgst));
      setSgstAmount(Math.round(rawSgst));
      setIgstAmount(0);
    } else {
      const gstAmt = rawGst > 0 ? Math.round(rawGst) : Math.round(sub * 0.18);
      setGstMode('intra');
      setCgstAmount(Math.round(gstAmt / 2));
      setSgstAmount(gstAmt - Math.round(gstAmt / 2));
      setIgstAmount(0);
    }

    // Auto-pre-check Historical Record toggle when invoice date is strictly before Go-Live Date
    setIsHistorical(isDateBeforeGoLive(ext.date || '', effectiveGoLiveDate));
  }, [activeItem?.id, activeItem?.extractedData, effectiveGoLiveDate]);

  // Recalculate taxes cleanly when user changes Taxable Value, Ledger Tier, or GST Mode
  const recalcFromQtyRate = (nextQty: number, nextRate: number, nextDye: number, tier: 'gst' | 'non_gst', mode: 'intra' | 'inter') => {
    const sub = Math.round(nextQty * nextRate + nextDye);
    setTaxableValue(sub);
    if (tier === 'non_gst') {
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(0);
    } else if (mode === 'inter') {
      setCgstAmount(0);
      setSgstAmount(0);
      setIgstAmount(Math.round(sub * 0.18));
    } else {
      const half = Math.round(sub * 0.09);
      setCgstAmount(half);
      setSgstAmount(half);
      setIgstAmount(0);
    }
  };

  const totalGst = ledgerTier === 'gst' ? cgstAmount + sgstAmount + igstAmount : 0;
  const grandTotal = taxableValue + totalGst;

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

  // Helper: ensure party exists or auto-create (with Name, GSTIN, Address, City, Phone)
  const ensurePartyRecord = (
    name: string,
    roleType: 'customer' | 'manufacturer',
    gstin: string,
    city: string,
    phone: string,
    taxPref: TaxType,
    address: string = ''
  ): Party => {
    const cleanName = name.trim() || (roleType === 'customer' ? 'Cash Customer' : 'Direct Manufacturer');
    const existing = allParties.find(
      (p) =>
        (selectedPartyId && p.id === selectedPartyId) ||
        p.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) return existing;

    const newParty: Party = {
      id: `party_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      type: roleType,
      phone: phone.trim(),
      gstin: gstin.trim().toUpperCase(),
      address: address.trim(),
      city: city.trim(),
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
      partyCityInput,
      partyPhoneInput,
      ledgerTier,
      partyAddressInput
    );
    setSelectedPartyId(created.id);
    notifyChangesSaved(`Party "${created.name}" created in ledger.`);
  };

  const buildBillFromActiveForm = (seqBills: Bill[]): Bill => {
    const isPurchase = docType === 'purchase_bill';
    const partyRole: 'customer' | 'manufacturer' = isPurchase ? 'manufacturer' : 'customer';
    const party = ensurePartyRecord(
      partyNameInput,
      partyRole,
      partyGstinInput,
      partyCityInput,
      partyPhoneInput,
      ledgerTier,
      partyAddressInput
    );

    // Purchase-to-Sale Order Linking: map factory purchase cost directly onto the selected Customer Sales Bill
    if (isPurchase && linkedSalesBill) {
      const mfgPaid = linkedSalesBill.manufacturerPaidAmount || 0;
      const updatedCostSub = taxableValue;
      const updatedCostGst = totalGst;
      const updatedCostTotal = grandTotal;
      const updatedDyeCost = stereoDyeCharge > 0 ? stereoDyeCharge : linkedSalesBill.stereoDyeCost || 0;
      const updatedMfgBal = Math.max(0, updatedCostTotal - mfgPaid);
      const updatedNetProfit = (linkedSalesBill.totalSaleAmount || 0) - updatedCostTotal - updatedDyeCost;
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
          `Linked Factory Purchase Bill #${billNumber.trim() || 'Draft'} (${party.name}) · Cost ${formatCurrency(updatedCostTotal)} · Net Profit ${formatCurrency(updatedNetProfit)} (${updatedMarginPct}%)`,
        ]
          .filter(Boolean)
          .join(' | '),
      };
    }

    const nums = calculateNextBillNumbers(seqBills);
    const isVault = ledgerTier === 'non_gst';
    const mappedUnit: UnitType = unitOption === 'pcs' ? 'pcs' : 'kg';
    const safeFactor = Math.max(0.01, Number(conversionFactor) || 1);

    const buyQty = mappedUnit === 'kg' ? quantity : parseFloat((quantity / safeFactor).toFixed(2));
    const sellQty = mappedUnit === 'kg' ? quantity : quantity;

    const lineItem: LineItem = {
      id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      description: `${itemDescription.trim() || 'Packaging Goods'}${unitOption === 'rolls' ? ' (Rolls)' : unitOption === 'bundles' ? ' (Bundles)' : ''}`,
      bagSize: specWidth && specHeight ? `${specWidth}x${specHeight}` : undefined,
      micronGauge: specMicron ? `${specMicron} Micron` : undefined,
      materialType: bagMaterial,
      buyUnit: 'kg',
      sellUnit: mappedUnit,
      buyQty,
      sellQty,
      conversionFactor: safeFactor,
      buyRate: isPurchase ? rate : 0,
      buyAmount: isPurchase ? taxableValue : 0,
      sellRate: isPurchase ? 0 : rate,
      sellAmount: isPurchase ? 0 : taxableValue,
    };

    const saleSub = isPurchase ? 0 : taxableValue;
    const saleGst = isPurchase ? 0 : totalGst;
    const saleTotal = isPurchase ? 0 : grandTotal;

    const costSub = isPurchase ? taxableValue : 0;
    const costGst = isPurchase ? totalGst : 0;
    const costTotal = isPurchase ? grandTotal : 0;

    // Leave net profit at 0 until purchase cost is linked to this sales bill
    const netProfit = !isPurchase && costTotal > 0 ? saleTotal - costTotal : 0;
    const marginPct = !isPurchase && costTotal > 0 && saleTotal > 0 ? Math.round((netProfit / saleTotal) * 100) : 0;

    return {
      id: `bill_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      masterRefNo: nums.masterRefNo,
      billNumber: billNumber.trim() || (isVault ? nums.nonGstBillNo : nums.gstBillNo),
      date: billDate,
      dueDate,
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
      items: [lineItem],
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
      manufacturerPaymentStatus: isHistorical || !isPurchase || costTotal <= 0 ? 'fully_paid' : 'unpaid',
      manufacturerPayments: [],
      isNonGstVault: isVault,
      isHistorical,
      notes: `${isHistorical ? '[Historical Backfill] ' : ''}Imported via Smart Invoice Importer (${
        activeItem?.fileName || 'Document'
      }) · ${isVault ? 'Series 2 Stealth Vault' : 'Series 1 Regular GST'}`,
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

    const newBill = buildBillFromActiveForm(allBills);
    onSaveBill(newBill);
    setSessionSavedBills((prev) => [...prev, newBill]);

    const updatedQueue = queue.map((it, idx) =>
      idx === currentIndex
        ? { ...it, status: 'verified' as const, verifiedAt: new Date().toISOString(), savedBillId: newBill.id }
        : it
    );
    setQueue(updatedQueue);

    notifyChangesSaved(
      `Saved #${newBill.billNumber} (${newBill.masterRefNo}) → ${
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
        if (!ext) continue;

        const isPurchase = (ext.documentType || docType) === 'purchase_bill';
        const gstStatus = detectGstStatus(ext);
        const tier: TaxType = gstStatus.isGst ? 'gst' : 'non_gst';
        const partyName = isPurchase
          ? ext.manufacturerName || ext.customerName || 'Vendor Party'
          : ext.customerName || ext.manufacturerName || 'Customer Party';
        const partyGstin = isPurchase ? ext.manufacturerGstin || '' : ext.customerGstin || '';
        const nums = calculateNextBillNumbers(workingBills);
        const bNo = ext.billNumber || (tier === 'non_gst' ? nums.nonGstBillNo : nums.gstBillNo);
        const bDate = ext.date || new Date().toISOString().split('T')[0];

        const firstItem = ext.items?.[0];
        const sub =
          Number(isPurchase ? ext.subtotalCost || ext.subtotalSale || 0 : ext.subtotalSale || ext.subtotalCost || 0) ||
          Math.round((firstItem?.sellQty || 1) * (firstItem?.sellRate || 0));
        const gstAmt = tier === 'gst'
          ? Math.round(Number(isPurchase ? ext.gstAmountCost || ext.gstAmountSale || 0 : ext.gstAmountSale || ext.gstAmountCost || 0) || sub * 0.18)
          : 0;
        const tot = sub + gstAmt;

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
          isPurchase ? ext.manufacturerCity || '' : ext.customerCity || '',
          isPurchase ? ext.manufacturerPhone || '' : ext.customerPhone || '',
          tier,
          isPurchase ? (ext as any).manufacturerAddress || '' : ext.customerAddress || ''
        );

        const due = new Date(bDate);
        due.setDate(due.getDate() + 15);
        const dueStr = isNaN(due.getTime()) ? bDate : due.toISOString().split('T')[0];

        const lineItems: LineItem[] =
          ext.items && ext.items.length > 0
            ? ext.items.map((it, idx) => ({
                id: `li-${Date.now()}-${i}-${idx}`,
                description: it.description || 'Packaging Goods',
                bagSize: it.bagSize,
                micronGauge: it.micronGauge,
                materialType: it.materialType || 'HM',
                buyUnit: 'kg',
                sellUnit: it.sellUnit === 'pcs' ? 'pcs' : 'kg',
                buyQty: it.buyQty || it.sellQty || 1,
                sellQty: it.sellQty || it.buyQty || 1,
                conversionFactor: it.conversionFactor || 20,
                buyRate: it.buyRate || it.sellRate || 0,
                buyAmount: it.buyAmount || sub,
                sellRate: it.sellRate || it.buyRate || 0,
                sellAmount: it.sellAmount || sub,
              }))
            : [
                {
                  id: `li-${Date.now()}-${i}`,
                  description: 'Packaging Goods',
                  buyUnit: 'kg',
                  sellUnit: 'kg',
                  buyQty: 1,
                  sellQty: 1,
                  conversionFactor: 1,
                  buyRate: sub,
                  buyAmount: sub,
                  sellRate: sub,
                  sellAmount: sub,
                },
              ];

        const batchHistorical = isDateBeforeGoLive(bDate, effectiveGoLiveDate);

        const billObj: Bill = {
          id: `bill_batch_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 5)}`,
          masterRefNo: nums.masterRefNo,
          billNumber: bNo,
          date: bDate,
          dueDate: ext.dueDate || dueStr,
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
          items: lineItems,
          subtotalSale: isPurchase ? 0 : sub,
          gstAmountSale: isPurchase ? 0 : gstAmt,
          totalSaleAmount: isPurchase ? 0 : tot,
          subtotalCost: isPurchase ? sub : 0,
          gstAmountCost: isPurchase ? gstAmt : 0,
          totalCostAmount: isPurchase ? tot : 0,
          netProfit: 0,
          profitMarginPercent: 0,
          orderStatus: 'completed',
          customerPaidAmount: 0,
          customerBalanceDue: batchHistorical || isPurchase || tot <= 0 ? 0 : tot,
          customerPaymentStatus: batchHistorical || isPurchase || tot <= 0 ? 'fully_paid' : 'unpaid',
          customerPayments: [],
          manufacturerPaidAmount: 0,
          manufacturerBalanceDue: batchHistorical || !isPurchase || tot <= 0 ? 0 : tot,
          manufacturerPaymentStatus: batchHistorical || !isPurchase || tot <= 0 ? 'fully_paid' : 'unpaid',
          manufacturerPayments: [],
          isNonGstVault: tier === 'non_gst',
          isHistorical: batchHistorical,
          notes: `${batchHistorical ? '[Historical Backfill] ' : ''}Batch Approved via Smart Invoice Importer (${item.fileName})`,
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

      notifyChangesSaved(
        `Batch complete: ${approvedCount} bill(s) approved${
          skippedDuplicates > 0 ? ` · ${skippedDuplicates} duplicate(s) blocked` : ''
        }.`
      );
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
      <div className="relative flex flex-col w-full max-w-[96vw] xl:max-w-[1440px] h-[94vh] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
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
          /* Clean Dropzone Empty State */
          <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 bg-slate-50/70 overflow-y-auto">
            <div className="w-full max-w-2xl space-y-6">
              {/* Default Mode Selector */}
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
                  Supports PDF, JPG, PNG, CSV, and Excel (.xlsx). Gemini Vision OCR extracts line items, auto-sorts GST vs. Non-GST Vault, and checks for duplicates.
                </p>
                <div className="mt-6">
                  <span className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg transition-colors">
                    Select Invoice Files
                  </span>
                </div>
                <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-center gap-4 text-xs text-slate-500 flex-wrap">
                  <span>1-Active + 1-Buffered Memory Guard</span>
                  <span aria-hidden="true">·</span>
                  <span>Auto Series 1 / 2 / 3 Routing</span>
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
            <div className="lg:w-[50%] flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-100/80 min-h-[260px] lg:min-h-0">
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
                            <th key={i} className="px-3 py-2 font-semibold text-slate-700 whitespace-nowrap">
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
            <div className="lg:w-[50%] flex flex-col bg-white min-h-0">
              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Extraction Loading State */}
                {isExtracting && (
                  <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C87D4B]" />
                    <span>Running Gemini Vision OCR & GST ledger classification...</span>
                  </div>
                )}

                {/* Duplicate Invoice Firewall Alert */}
                {activeDuplicateMatch && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                    <div className="flex items-start justify-between gap-2.5">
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
                            Matches existing Bill <span className="font-mono font-semibold">#{activeDuplicateMatch.billNumber}</span> ({activeDuplicateMatch.date}) for{' '}
                            <span className="font-medium">{partyNameInput}</span> totaling{' '}
                            <span className="font-mono tabular-nums font-semibold">
                              {formatCurrency(activeDuplicateMatch.totalSaleAmount || activeDuplicateMatch.totalCostAmount)}
                            </span>.
                          </p>
                        </div>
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
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-600">
                        Auto-Sorted Ledger Series
                      </label>
                      {autoSortReason && (
                        <span className="text-[11px] text-slate-400">{autoSortReason}</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setLedgerTier('gst');
                          recalcFromQtyRate(quantity, rate, stereoDyeCharge, 'gst', gstMode);
                        }}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                          ledgerTier === 'gst'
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
                          recalcFromQtyRate(quantity, rate, stereoDyeCharge, 'non_gst', gstMode);
                        }}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                          ledgerTier === 'non_gst'
                            ? 'bg-[#243333] text-white shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Series 2 · Vault</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Master Combined Serial Metadata */}
                <div className="flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[#C87D4B]" />
                    <span>Series 3 Master Serial:</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {nextNumbers.masterRefNo}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {ledgerTier === 'non_gst'
                      ? 'Encrypted via vaultCrypto'
                      : 'Public GST Ledger'}
                  </span>
                </div>

                {/* Purchase-to-Sale Order Linking (Optional on Purchase Bills) */}
                {docType === 'purchase_bill' && (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-800">
                        Link to Customer Sales Order / Bill (Optional)
                      </label>
                      <span className="text-[11px] text-slate-500">
                        Maps factory cost to true Net Profit ₹ & Margin %
                      </span>
                    </div>
                    <select
                      value={linkedSalesBillId}
                      onChange={(e) => setLinkedSalesBillId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    >
                      <option value="">Standalone Purchase Bill (Warehouse / General Stock)</option>
                      {linkableSalesBills.map((sb) => (
                        <option key={sb.id} value={sb.id}>
                          #{sb.billNumber} · {sb.customerName} ({sb.date}) — Sale {formatCurrency(sb.totalSaleAmount)}
                        </option>
                      ))}
                    </select>
                    {linkedSalesBill && (() => {
                      const effDye = stereoDyeCharge > 0 ? stereoDyeCharge : linkedSalesBill.stereoDyeCost || 0;
                      const projProfit = (linkedSalesBill.totalSaleAmount || 0) - grandTotal - effDye;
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
                            <span className="text-[10px] text-slate-500 block">Factory + Dye Cost</span>
                            <span className="font-mono font-semibold text-slate-900">
                              {formatCurrency(grandTotal + effDye)}
                            </span>
                          </div>
                          <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                            <span className="text-[10px] text-slate-500 block">Order Net Profit</span>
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

                {/* Row 2: Invoice No, Date, Due Date */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Invoice / Bill No
                    </label>
                    <input
                      type="text"
                      value={billNumber}
                      onChange={(e) => setBillNumber(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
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
                        setIsHistorical(isDateBeforeGoLive(nextDate, effectiveGoLiveDate));
                      }}
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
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
                      className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                </div>

                {/* Historical Record (Before Go-Live Date) Toggle */}
                <label className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50/80 cursor-pointer hover:bg-slate-100/70 transition-colors">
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
                      Go-Live: <span className="font-mono">{formatIsoToDDMMYYYY(effectiveGoLiveDate)}</span> · Saved for search, specs &amp; PDF preview only. Will not affect live party balances or stock.
                    </div>
                  </div>
                </label>

                {/* Row 3: Party Search / Select + Auto-Create Party */}
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700">
                      {docType === 'purchase_bill' ? 'Supplier / Manufacturer Ledger' : 'Customer Ledger'}
                    </label>
                    {!selectedPartyId && partyNameInput.trim() && (
                      <button
                        type="button"
                        onClick={handleQuickCreateParty}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#C87D4B] hover:text-[#b06a3c] cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Auto-Create "{partyNameInput.trim()}"</span>
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={partyNameInput}
                      onFocus={() => setIsPartyDropdownOpen(true)}
                      onBlur={() => setTimeout(() => setIsPartyDropdownOpen(false), 180)}
                      onChange={(e) => {
                        setPartyNameInput(e.target.value);
                        setSelectedPartyId('');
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
                              setPartyNameInput(p.name);
                              setPartyGstinInput(p.gstin || '');
                              setPartyAddressInput(p.address || '');
                              setPartyCityInput(p.city || '');
                              setPartyPhoneInput(p.phone || '');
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

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Party GSTIN</label>
                      <input
                        type="text"
                        value={partyGstinInput}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase();
                          setPartyGstinInput(val);
                          if (isValidIndianGstin(val) && ledgerTier !== 'gst') {
                            setLedgerTier('gst');
                            setAutoSortReason('GSTIN entered');
                            recalcFromQtyRate(quantity, rate, stereoDyeCharge, 'gst', gstMode);
                          }
                        }}
                        placeholder="15-char GSTIN"
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">City</label>
                      <input
                        type="text"
                        value={partyCityInput}
                        onChange={(e) => setPartyCityInput(e.target.value)}
                        placeholder="City"
                        className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Phone / WhatsApp</label>
                      <input
                        type="text"
                        value={partyPhoneInput}
                        onChange={(e) => setPartyPhoneInput(e.target.value)}
                        placeholder="Phone"
                        className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Party Address (Auto-saved on new party)</label>
                    <input
                      type="text"
                      value={partyAddressInput}
                      onChange={(e) => setPartyAddressInput(e.target.value)}
                      placeholder="Extracted billing / factory street address"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                    />
                  </div>
                </div>

                {/* Row 4: Packaging Specs & Unit Selector */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Item Description
                      </label>
                      <input
                        type="text"
                        value={itemDescription}
                        onChange={(e) => setItemDescription(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Bag / Material Type
                      </label>
                      <select
                        value={bagMaterial}
                        onChange={(e) => setBagMaterial(e.target.value as BagMaterialOption)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      >
                        <option value="HM">HM-HDPE</option>
                        <option value="LDPE">LDPE</option>
                        <option value="BOPP">BOPP / PP</option>
                        <option value="Poly">Poly Roll</option>
                        <option value="2L-Pouch">2L Laminated Pouch</option>
                      </select>
                    </div>
                  </div>

                  {/* Unit Segmented Control */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Bill Quantity Unit
                      </label>
                      <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                        {(
                          [
                            { id: 'kg', label: 'Kg' },
                            { id: 'pcs', label: 'Nos' },
                            { id: 'rolls', label: 'Rolls' },
                            { id: 'bundles', label: 'Bundles' },
                          ] as const
                        ).map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => setUnitOption(u.id)}
                            className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                              unitOption === u.id
                                ? 'bg-white text-slate-900 shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {u.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Conversion Factor (1 Kg = X Nos)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.1"
                        value={conversionFactor}
                        onChange={(e) => setConversionFactor(Number(e.target.value) || 1)}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>

                  {/* Dimensions */}
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Width (in)</label>
                      <input
                        type="text"
                        value={specWidth}
                        onChange={(e) => setSpecWidth(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Height (in)</label>
                      <input
                        type="text"
                        value={specHeight}
                        onChange={(e) => setSpecHeight(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-500 mb-1">Micron / Gauge</label>
                      <input
                        type="text"
                        value={specMicron}
                        onChange={(e) => setSpecMicron(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>
                </div>

                {/* Row 5: Financials & Tax Breakdown */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Quantity ({unitOption.toUpperCase()})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={quantity}
                        onChange={(e) => {
                          const q = Number(e.target.value) || 0;
                          setQuantity(q);
                          recalcFromQtyRate(q, rate, stereoDyeCharge, ledgerTier, gstMode);
                        }}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Rate (₹ / {unitOption})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={rate}
                        onChange={(e) => {
                          const r = Number(e.target.value) || 0;
                          setRate(r);
                          recalcFromQtyRate(quantity, r, stereoDyeCharge, ledgerTier, gstMode);
                        }}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Stereo / Dye (₹)
                      </label>
                      <input
                        type="number"
                        value={stereoDyeCharge}
                        onChange={(e) => {
                          const d = Number(e.target.value) || 0;
                          setStereoDyeCharge(d);
                          recalcFromQtyRate(quantity, rate, d, ledgerTier, gstMode);
                        }}
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#243333]"
                      />
                    </div>
                  </div>

                  {/* Tax Breakdown */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-600">Taxable Value</span>
                      <input
                        type="number"
                        value={taxableValue}
                        onChange={(e) => {
                          const sub = Number(e.target.value) || 0;
                          setTaxableValue(sub);
                          if (ledgerTier === 'gst') {
                            if (gstMode === 'inter') {
                              setIgstAmount(Math.round(sub * 0.18));
                              setCgstAmount(0);
                              setSgstAmount(0);
                            } else {
                              const half = Math.round(sub * 0.09);
                              setCgstAmount(half);
                              setSgstAmount(half);
                              setIgstAmount(0);
                            }
                          }
                        }}
                        className="w-32 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                      />
                    </div>

                    {ledgerTier === 'gst' && (
                      <>
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-600">GST Split</span>
                            <button
                              type="button"
                              onClick={() => {
                                const nextMode = gstMode === 'intra' ? 'inter' : 'intra';
                                setGstMode(nextMode);
                                recalcFromQtyRate(quantity, rate, stereoDyeCharge, 'gst', nextMode);
                              }}
                              className="text-[11px] font-medium text-[#C87D4B] hover:underline cursor-pointer"
                            >
                              {gstMode === 'intra' ? 'Switch to IGST (18%)' : 'Switch to CGST+SGST (9%+9%)'}
                            </button>
                          </div>
                          <span className="font-mono tabular-nums text-slate-700">
                            {formatCurrency(totalGst)}
                          </span>
                        </div>

                        {gstMode === 'intra' ? (
                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500">CGST (9%)</span>
                              <input
                                type="number"
                                value={cgstAmount}
                                onChange={(e) => setCgstAmount(Number(e.target.value) || 0)}
                                className="w-24 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500">SGST (9%)</span>
                              <input
                                type="number"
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
                              value={igstAmount}
                              onChange={(e) => setIgstAmount(Number(e.target.value) || 0)}
                              className="w-28 text-right px-2 py-1 font-mono tabular-nums text-xs bg-white border border-slate-200 rounded-md"
                            />
                          </div>
                        )}
                      </>
                    )}

                    <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900">Grand Total</span>
                      <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                        {formatCurrency(grandTotal)}
                      </span>
                    </div>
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
                    disabled={!activeItem || isBatchApproving || (Boolean(activeDuplicateMatch) && !overrideDuplicate)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#243333] hover:bg-[#1A2626] rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <span>Approve & Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
