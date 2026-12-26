import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bill,
  Party,
  CatalogProduct,
  TaxType,
  UnitType,
  ExtractedBillData,
  ExtractedBillItem,
  LineItem,
} from '../types';
import {
  DocumentQueueItem,
  ingestBatchFiles,
  processActiveAndPrebufferNext,
  skipDocumentToEnd,
  getQueueProgressSummary,
  saveQueueSession,
  loadSavedQueueSession,
  clearQueueSession,
  hasSavedQueueSession,
  extractSingleQueueItem,
  revokeItemObjectUrl,
  revokeQueueObjectUrls,
} from '../utils/DocumentBatchManager';
import { convertExtractedToErpBill } from '../utils/billExtractorEngine';
import { calculateNextBillNumbers, formatCurrency, formatDate } from '../utils/formatters';
import { QuickAddPartyModal } from './QuickAddPartyModal';
import { notifyChangesSaved } from './ChangesSavedToast';
import { JainamErpLogo } from './JainamErpLogo';
import {
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileText,
  Layers,
  Sparkles,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Maximize2,
  ArrowRight,
  SkipForward,
  Bookmark,
  Save,
  Building2,
  Plus,
  Trash2,
  Search,
  Check,
  Package,
  Table,
  Eye,
  RefreshCw,
  FolderOpen,
  Calendar,
  IndianRupee,
  ShieldCheck,
  AlertTriangle,
  Play,
  RotateCcw,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Clock,
  Minimize2,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaveBill: (bill: Bill) => void;
  existingBills?: Bill[];
  existingParties?: Party[];
  existingCatalog?: CatalogProduct[];
}

type PackagingBagType = 'HM' | 'LDPE' | 'BOPP' | 'Poly' | '2L-Pouch';
type QuantityUnitOption = 'kg' | 'pcs' | 'rolls' | 'bundles';

export const BulkQueueReviewModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSaveBill,
  existingBills = [],
  existingParties = [],
  existingCatalog = [],
}) => {
  // Queue state
  const [queue, setQueue] = useState<DocumentQueueItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPrebuffering, setIsPrebuffering] = useState<boolean>(false);
  const [hasSavedSessionAvailable, setHasSavedSessionAvailable] = useState<boolean>(false);

  // Form State for Active Bill
  const [docType, setDocType] = useState<'sales_bill' | 'purchase_bill'>('sales_bill');
  const [billNumber, setBillNumber] = useState<string>('');
  const [billDate, setBillDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 15);
    return d.toISOString().split('T')[0];
  });

  // Party Selection
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');
  const [partySearchQuery, setPartySearchQuery] = useState<string>('');
  const [isPartyDropdownOpen, setIsPartyDropdownOpen] = useState<boolean>(false);
  const [isAddPartyModalOpen, setIsAddPartyModalOpen] = useState<boolean>(false);

  // Unit Prompt & Conversion Factor: [Kilograms (Kg)] / [Numbers (Nos)] / [Rolls] / [Bundles]
  const [selectedUnitOption, setSelectedUnitOption] = useState<QuantityUnitOption>('kg');
  const [conversionFactor, setConversionFactor] = useState<number>(1);

  // Packaging Specs
  const [specWidth, setSpecWidth] = useState<string>('16');
  const [specHeight, setSpecHeight] = useState<string>('24');
  const [specMicron, setSpecMicron] = useState<string>('235 Micron');
  const [specBagType, setSpecBagType] = useState<PackagingBagType>('HM');

  // Quantities & Rates
  const [billQuantity, setBillQuantity] = useState<number>(100);
  const [sellRate, setSellRate] = useState<number>(175);
  const [buyRate, setBuyRate] = useState<number>(145);

  // Financials
  const [taxType, setTaxType] = useState<TaxType>('gst');
  const [gstType, setGstType] = useState<'intra' | 'inter'>('intra'); // CGST+SGST vs IGST
  const [taxableAmount, setTaxableAmount] = useState<number>(17500);
  const [transportName, setTransportName] = useState<string>('');
  const [lrNumber, setLrNumber] = useState<string>('');
  const [orderNotes, setOrderNotes] = useState<string>('');

  // Viewer Controls
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [activeViewerTab, setActiveViewerTab] = useState<'preview' | 'csv' | 'raw_text'>('preview');
  const [isQueueDrawerOpen, setIsQueueDrawerOpen] = useState<boolean>(false);
  const [isFullScreenViewer, setIsFullScreenViewer] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queueRef = useRef<DocumentQueueItem[]>([]);
  queueRef.current = queue;

  // Release all pending blob ObjectURLs on unmount
  useEffect(() => {
    return () => {
      revokeQueueObjectUrls(queueRef.current);
    };
  }, []);

  // Check saved session on open
  useEffect(() => {
    if (isOpen) {
      setHasSavedSessionAvailable(hasSavedQueueSession());
    }
  }, [isOpen]);

  // Active queue item
  const activeItem = useMemo(() => {
    return queue[currentIndex] || null;
  }, [queue, currentIndex]);

  // Queue summary stats
  const summary = useMemo(() => {
    return getQueueProgressSummary(queue, currentIndex);
  }, [queue, currentIndex]);

  // When active item changes, trigger performance safeguard:
  // Extract active document + pre-buffer immediate next 1 document in background.
  useEffect(() => {
    if (!isOpen || queue.length === 0 || !activeItem) return;

    // Reset zoom and rotation for new document
    setZoomLevel(1);
    setRotation(0);

    // If active document already has extracted data, sync to form
    if (activeItem.extractedData) {
      syncFormFromExtractedData(activeItem.extractedData);
    } else {
      // Process active document
      setIsPrebuffering(true);
      processActiveAndPrebufferNext(
        queue,
        currentIndex,
        existingParties,
        existingCatalog,
        docType,
        (updatedItem) => {
          setQueue((prev) =>
            prev.map((it) => (it.id === updatedItem.id ? updatedItem : it))
          );
          if (updatedItem.id === activeItem.id && updatedItem.extractedData) {
            syncFormFromExtractedData(updatedItem.extractedData);
          }
        }
      ).finally(() => {
        setIsPrebuffering(false);
      });
    }
  }, [activeItem?.id, currentIndex, isOpen]);

  // Sync form state from extracted bill
  const syncFormFromExtractedData = (data: ExtractedBillData) => {
    setDocType(data.documentType || 'sales_bill');
    // Leave Purchase Bill Vendor Invoice # strictly blank when not extracted (never synthesize JP-2627-XXX)
    setBillNumber(data.billNumber || '');
    setBillDate(data.date || new Date().toISOString().split('T')[0]);
    setDueDate(data.dueDate || new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]);
    setTaxType(data.taxType || 'gst');

    // Match party
    const targetPartyId = data.documentType === 'purchase_bill' ? data.manufacturerId : data.customerId;
    const targetPartyName = data.documentType === 'purchase_bill' ? data.manufacturerName : data.customerName;

    if (targetPartyId) {
      setSelectedPartyId(targetPartyId);
      const party = existingParties.find((p) => p.id === targetPartyId);
      if (party) setPartySearchQuery(party.name);
    } else if (targetPartyName) {
      // Fuzzy match against existing parties
      const matched = existingParties.find(
        (p) =>
          p.name.toLowerCase().includes(targetPartyName.toLowerCase()) ||
          targetPartyName.toLowerCase().includes(p.name.toLowerCase())
      );
      if (matched) {
        setSelectedPartyId(matched.id);
        setPartySearchQuery(matched.name);
      } else {
        setSelectedPartyId('');
        setPartySearchQuery(targetPartyName);
      }
    }

    // Line items / specs
    if (data.items && data.items.length > 0) {
      const firstItem = data.items[0];
      const buyQty = firstItem.buyQty || 100;
      const sRate = firstItem.sellRate || 175;
      const bRate = firstItem.buyRate || 145;

      setBillQuantity(buyQty);
      setSellRate(sRate);
      setBuyRate(bRate);
      setConversionFactor(firstItem.conversionFactor || 1);
      setTaxableAmount(firstItem.sellAmount || buyQty * sRate);

      if (firstItem.bagSize) {
        const parts = firstItem.bagSize.split(/[xX*]/);
        if (parts[0]) setSpecWidth(parts[0].trim());
        if (parts[1]) setSpecHeight(parts[1].trim());
      }
      if (firstItem.micronGauge) {
        setSpecMicron(firstItem.micronGauge);
      }
      if (firstItem.materialType) {
        if (/hm/i.test(firstItem.materialType)) setSpecBagType('HM');
        else if (/ld/i.test(firstItem.materialType)) setSpecBagType('LDPE');
        else if (/bopp/i.test(firstItem.materialType)) setSpecBagType('BOPP');
        else setSpecBagType('Poly');
      }

      // Unit option
      if (firstItem.sellUnit === 'pcs') setSelectedUnitOption('pcs');
      else setSelectedUnitOption('kg');
    } else {
      setConversionFactor(1);
      setTaxableAmount(data.subtotalSale || 17500);
    }

    setTransportName(data.transportName || '');
    setLrNumber(data.lrNumber || '');
    setOrderNotes(data.notes || '');

    // Default viewer tab
    if (activeItem?.csvData) {
      setActiveViewerTab('csv');
    } else {
      setActiveViewerTab('preview');
    }
  };

  // Filtered parties for search combobox
  const filteredParties = useMemo(() => {
    const q = partySearchQuery.toLowerCase().trim();
    const targetType = docType === 'sales_bill' ? 'customer' : 'manufacturer';
    const pool = existingParties.filter((p) => p.type === targetType);
    if (!q) return pool;
    return pool.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.city && p.city.toLowerCase().includes(q)) ||
        (p.gstin && p.gstin.toLowerCase().includes(q))
    );
  }, [existingParties, partySearchQuery, docType]);

  // Selected party object
  const selectedParty = useMemo(() => {
    return existingParties.find((p) => p.id === selectedPartyId);
  }, [existingParties, selectedPartyId]);

  // Financial calculations
  const calculatedFinancials = useMemo(() => {
    const subtotal = Math.max(0, taxableAmount || 0);
    const isGst = taxType === 'gst';
    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (isGst) {
      if (gstType === 'intra') {
        cgst = Math.round(subtotal * 0.09 * 100) / 100;
        sgst = Math.round(subtotal * 0.09 * 100) / 100;
      } else {
        igst = Math.round(subtotal * 0.18 * 100) / 100;
      }
    }

    const totalGst = cgst + sgst + igst;
    const grandTotal = Math.round((subtotal + totalGst) * 100) / 100;

    // Dual costing calculations
    const costSubtotal = Math.round(billQuantity * buyRate * 100) / 100;
    const costGst = isGst ? Math.round(costSubtotal * 0.18 * 100) / 100 : 0;
    const totalCost = costSubtotal + costGst;
    const netProfit = grandTotal - totalCost;
    const profitMargin = grandTotal > 0 ? Math.round((netProfit / grandTotal) * 1000) / 10 : 0;

    return {
      subtotal,
      cgst,
      sgst,
      igst,
      totalGst,
      grandTotal,
      costSubtotal,
      costGst,
      totalCost,
      netProfit,
      profitMargin,
    };
  }, [taxableAmount, taxType, gstType, billQuantity, buyRate]);

  // Auto-update taxable amount when quantity or sell rate changes
  const handleQuantityOrRateChange = (qty: number, rate: number) => {
    setBillQuantity(qty);
    setSellRate(rate);
    const newSubtotal = Math.round(qty * rate * 100) / 100;
    setTaxableAmount(newSubtotal);
  };

  // High-Volume Batch Files Ingestion Handler (supports 100+ files)
  const handleFilesSelected = (files: FileList | File[]) => {
    if (!files || files.length === 0) return;
    const newItems = ingestBatchFiles(files);
    setQueue((prev) => [...prev, ...newItems]);
    notifyChangesSaved(`📥 Ingested ${newItems.length} documents into verification queue!`);
  };

  // Demo Batch Ingestion (Generates 20 mock high-volume packaging bills for immediate testing)
  const handleLoadDemoBatch = () => {
    const demoItems: DocumentQueueItem[] = Array.from({ length: 25 }, (_, idx) => {
      const num = idx + 1;
      const isSales = num % 3 !== 0;
      const bagTypes: PackagingBagType[] = ['HM', 'LDPE', 'BOPP', 'Poly', '2L-Pouch'];
      const chosenBag = bagTypes[num % bagTypes.length];
      const width = 12 + (num % 6) * 2;
      const height = 18 + (num % 8) * 2;
      const micron = `${200 + (num % 5) * 25} Micron`;
      const qty = 50 + num * 15;
      const sRate = 160 + (num % 4) * 10;
      const bRate = 130 + (num % 3) * 8;
      const subtotal = qty * sRate;
      const gst = Math.round(subtotal * 0.18);
      const total = subtotal + gst;

      const mockCustomer = existingParties.find((p) => p.type === 'customer') || {
        id: 'cust-demo',
        name: `Sample Packaging Client ${num}`,
        city: '',
        gstin: undefined,
      };
      const mockMfg = existingParties.find((p) => p.type === 'manufacturer') || {
        id: 'mfg-demo',
        name: `Sample Polyfilm Mill ${num}`,
        city: '',
        gstin: undefined,
      };

      const extracted: ExtractedBillData = {
        id: `demo-ext-${num}`,
        documentType: isSales ? 'sales_bill' : 'purchase_bill',
        billNumber: isSales ? `GST/26-27/${String(100 + num).padStart(3, '0')}` : `PUR/2627/${String(200 + num).padStart(3, '0')}`,
        date: new Date(Date.now() - num * 86400000).toISOString().split('T')[0],
        dueDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        taxType: 'gst',
        customerId: mockCustomer.id,
        customerName: mockCustomer.name,
        customerCity: mockCustomer.city,
        customerGstin: mockCustomer.gstin,
        manufacturerId: mockMfg.id,
        manufacturerName: mockMfg.name,
        manufacturerCity: mockMfg.city,
        manufacturerGstin: mockMfg.gstin,
        transportName: 'Shreeji Goods Carrier',
        lrNumber: `LR-90${num}`,
        items: [
          {
            id: `item-${num}`,
            description: `${chosenBag} Packaging Bags ${width}x${height} (${micron})`,
            bagSize: `${width}x${height}`,
            micronGauge: micron,
            materialType: chosenBag,
            buyUnit: 'kg',
            sellUnit: 'kg',
            buyQty: qty,
            sellQty: qty,
            conversionFactor: 1,
            buyRate: bRate,
            buyAmount: qty * bRate,
            sellRate: sRate,
            sellAmount: subtotal,
          },
        ],
        subtotalSale: subtotal,
        gstAmountSale: gst,
        totalSaleAmount: total,
        subtotalCost: qty * bRate,
        gstAmountCost: Math.round(qty * bRate * 0.18),
        totalCostAmount: Math.round(qty * bRate * 1.18),
        netProfit: total - Math.round(qty * bRate * 1.18),
        profitMarginPercent: 18.5,
        confidenceScore: 0.96,
        sourceFileName: `Invoice_${isSales ? 'Sales' : 'Purchase'}_${100 + num}.pdf`,
        extractedAt: new Date().toISOString(),
      };

      return {
        id: `demo-doc-${num}`,
        fileName: `Invoice_${isSales ? 'Sales' : 'Purchase'}_${100 + num}.pdf`,
        fileSize: 1024 * (85 + (num % 20) * 10),
        fileType: 'application/pdf',
        status: 'queued',
        extractedData: extracted,
        addedAt: new Date().toISOString(),
      };
    });

    setQueue(demoItems);
    setCurrentIndex(0);
    notifyChangesSaved('🚀 Loaded 25 enterprise test documents into the queue!');
  };

  // Resume saved session from localStorage
  const handleResumeSavedSession = () => {
    const session = loadSavedQueueSession();
    if (session && session.items.length > 0) {
      setQueue(session.items);
      setCurrentIndex(Math.min(session.currentIndex, session.items.length - 1));
      setHasSavedSessionAvailable(false);
      notifyChangesSaved(`📂 Resumed pending session with ${session.items.length} documents!`);
    }
  };

  // Action 1: [ Save & Load Next Bill ]
  const handleSaveAndLoadNext = () => {
    if (!activeItem) return;

    // Validate party
    let customerId = selectedPartyId;
    let customerName = partySearchQuery;
    let manufacturerId = selectedPartyId;
    let manufacturerName = partySearchQuery;

    if (docType === 'sales_bill') {
      if (!customerName.trim()) {
        notifyChangesSaved('⚠️ Please select or enter a Customer name');
        return;
      }
      if (!customerId) customerId = `cust-${Date.now()}`;
      // Fallback manufacturer
      const defaultMfg = existingParties.find((p) => p.type === 'manufacturer') || {
        id: 'mfg-default',
        name: 'Jainam Poly Pack Factory',
      };
      manufacturerId = defaultMfg.id;
      manufacturerName = defaultMfg.name;
    } else {
      if (!manufacturerName.trim()) {
        notifyChangesSaved('⚠️ Please select or enter a Manufacturer name');
        return;
      }
      if (!manufacturerId) manufacturerId = `mfg-${Date.now()}`;
      // Fallback customer
      const defaultCust = existingParties.find((p) => p.type === 'customer') || {
        id: 'cust-default',
        name: 'In-House Warehouse Inventory',
      };
      customerId = defaultCust.id;
      customerName = defaultCust.name;
    }

    // Construct Line Item with Unit Conversion Factor support
    const safeFactor = Math.max(0.01, Number(conversionFactor) || 1);
    const effectiveSellQty =
      selectedUnitOption !== 'pcs' && safeFactor !== 1
        ? Math.round(billQuantity * safeFactor * 100) / 100
        : billQuantity;

    const mappedBuyUnit: UnitType = selectedUnitOption === 'kg' ? 'kg' : 'pcs';
    const mappedSellUnit: UnitType = safeFactor > 1 && selectedUnitOption !== 'pcs' ? 'pcs' : mappedBuyUnit;

    const lineItem: LineItem = {
      id: `li-${Date.now()}`,
      description: `${specBagType} Poly Bags ${specWidth}x${specHeight} (${specMicron}) • Unit: ${selectedUnitOption.toUpperCase()}`,
      bagSize: `${specWidth}x${specHeight}`,
      micronGauge: specMicron,
      materialType: specBagType,
      buyUnit: mappedBuyUnit,
      sellUnit: mappedSellUnit,
      buyQty: billQuantity,
      sellQty: effectiveSellQty,
      conversionFactor: safeFactor,
      sellRate: sellRate,
      sellAmount: calculatedFinancials.subtotal,
      buyRate: buyRate,
      buyAmount: calculatedFinancials.costSubtotal,
    };

    // Sequential Master Ref No across 3-Tier Ledger Architecture
    const nextNumbers = calculateNextBillNumbers(existingBills);
    const defaultGeneratedBillNo =
      taxType === 'non_gst' ? nextNumbers.nonGstBillNo : nextNumbers.gstBillNo;

    const resolvedCustomerCity =
      docType === 'sales_bill'
        ? selectedParty?.city || activeItem.extractedData?.customerCity || ''
        : activeItem.extractedData?.customerCity || '';
    const resolvedCustomerGstin =
      taxType === 'gst' && docType === 'sales_bill'
        ? selectedParty?.gstin || activeItem.extractedData?.customerGstin || undefined
        : undefined;
    const resolvedMfgCity =
      docType === 'purchase_bill'
        ? selectedParty?.city || activeItem.extractedData?.manufacturerCity || ''
        : activeItem.extractedData?.manufacturerCity || '';

    const isPurchaseDoc = docType === 'purchase_bill';
    if (isPurchaseDoc && !billNumber.trim()) {
      notifyChangesSaved('Please enter the vendor invoice number before approving this purchase bill.');
      return;
    }
    const resolvedBillNo = isPurchaseDoc ? billNumber.trim() : (billNumber.trim() || defaultGeneratedBillNo);

    // Construct full ERP Bill
    const newBill: Bill = {
      id: `bill-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      masterRefNo: isPurchaseDoc ? resolvedBillNo : nextNumbers.masterRefNo,
      isNonGstVault: taxType === 'non_gst',
      billNumber: resolvedBillNo,
      date: billDate,
      dueDate: dueDate,
      customerId,
      customerName,
      customerTaxType: taxType,
      customerCity: resolvedCustomerCity,
      customerGstin: resolvedCustomerGstin,
      manufacturerId,
      manufacturerName,
      manufacturerTaxType: taxType,
      manufacturerCity: resolvedMfgCity,
      manufacturerGstin:
        taxType === 'gst' && selectedParty?.type === 'manufacturer'
          ? selectedParty.gstin
          : undefined,
      transportName,
      lrNumber,
      items: [lineItem],
      subtotalSale: calculatedFinancials.subtotal,
      gstAmountSale: calculatedFinancials.totalGst,
      totalSaleAmount: calculatedFinancials.grandTotal,
      subtotalCost: calculatedFinancials.costSubtotal,
      gstAmountCost: calculatedFinancials.costGst,
      totalCostAmount: calculatedFinancials.totalCost,
      netProfit: calculatedFinancials.netProfit,
      profitMarginPercent: calculatedFinancials.profitMargin,
      orderStatus: 'delivered',
      customerPaidAmount: 0,
      customerBalanceDue: calculatedFinancials.grandTotal,
      customerPaymentStatus: 'unpaid',
      customerPayments: [],
      manufacturerPaidAmount: 0,
      manufacturerBalanceDue: calculatedFinancials.totalCost,
      manufacturerPaymentStatus: 'unpaid',
      manufacturerPayments: [],
      notes: orderNotes || `Ingested via Bulk Queue Wizard from ${activeItem.fileName}`,
    };

    // 1. Commit bill to DB Engine and App state
    onSaveBill(newBill);

    // Release verified item's Blob URL to free memory across 100+ queues
    revokeItemObjectUrl(activeItem);

    // 2. Mark active document as verified in memory queue
    const updatedQueue = queue.map((item, idx) =>
      idx === currentIndex
        ? {
            ...item,
            previewUrl: undefined,
            status: 'verified' as const,
            verifiedAt: new Date().toISOString(),
            savedBillId: newBill.id,
          }
        : item
    );
    setQueue(updatedQueue);

    notifyChangesSaved(`✅ Bill #${newBill.billNumber} (${newBill.masterRefNo}) committed! Moving to next document...`);

    // 3. Advance to the next unverified document
    const nextUnverifiedIndex = updatedQueue.findIndex(
      (item, idx) => idx > currentIndex && (item.status === 'queued' || item.status === 'skipped')
    );

    if (nextUnverifiedIndex !== -1) {
      setCurrentIndex(nextUnverifiedIndex);
    } else {
      // Check from beginning if any skipped remain
      const firstSkipped = updatedQueue.findIndex((item) => item.status === 'skipped');
      if (firstSkipped !== -1) {
        setCurrentIndex(firstSkipped);
        notifyChangesSaved('🔁 Re-visiting skipped documents...');
      } else {
        // All items completed!
        clearQueueSession();
        notifyChangesSaved('🎉 All documents in the queue have been verified and saved!');
      }
    }
  };

  // Action 2: [ Skip to End ]
  const handleSkipToEnd = () => {
    if (!activeItem) return;
    const { updatedItems, nextActiveIndex } = skipDocumentToEnd(queue, activeItem.id);
    setQueue(updatedItems);
    setCurrentIndex(nextActiveIndex);
    notifyChangesSaved(`⏭️ Moved "${activeItem.fileName}" to the end of the queue.`);
  };

  // Action 3: [ Save Session & Resume Later ]
  const handleSaveSessionAndResumeLater = () => {
    const success = saveQueueSession(queue, currentIndex);
    if (success) {
      notifyChangesSaved('💾 Session saved! You can close or resume this queue anytime.');
      onClose();
    } else {
      notifyChangesSaved('⚠️ Failed to save session to browser storage.');
    }
  };

  // Jump to specific document in drawer
  const handleSelectQueueItem = (idx: number) => {
    setCurrentIndex(idx);
    setIsQueueDrawerOpen(false);
  };

  // Reset or clear queue
  const handleClearQueue = () => {
    if (window.confirm('Are you sure you want to clear the entire queue? Unsaved progress will be lost.')) {
      revokeQueueObjectUrls(queue);
      setQueue([]);
      setCurrentIndex(0);
      clearQueueSession();
      setHasSavedSessionAvailable(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2626]/75 backdrop-blur-xs p-2 sm:p-4 overflow-hidden">
      <div className="relative flex flex-col w-full max-w-[98vw] h-[96vh] bg-[#F4F6F6] border border-[#D8DCDD] rounded-2xl shadow-2xl overflow-hidden font-sans">
        {/* ================= TOP HEADER ================= */}
        <div className="bg-[#243333] text-white border-b border-[#1A2626] px-4 py-3 shrink-0 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            {/* Title & Queue Counter */}
            <div className="flex items-center gap-3">
              <JainamErpLogo size={36} showText={false} theme="dark" />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">
                    Bulk Document Queue & Assisted Entry Wizard
                  </h2>
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-md bg-[#C87D4B] text-white">
                    100+ Batch Engine
                  </span>
                </div>
                <p className="text-xs text-[#D8DCDD]">
                  {queue.length > 0
                    ? `Reviewing Document ${summary.activeNumber} of ${summary.total} • ${activeItem?.fileName || ''}`
                    : 'High-Volume Drag & Drop Document Ingestion'}
                </p>
              </div>
            </div>

            {/* Status Counters & Badges */}
            {queue.length > 0 && (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2">
                  <span className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#1A2626] border border-[#D8DCDD]/25 text-[#D8DCDD] tabular-nums">
                    <strong className="text-white">{summary.remaining}</strong> remaining
                  </span>
                  <span className="px-2.5 py-1 text-xs font-medium rounded-lg bg-emerald-900/60 border border-emerald-400/40 text-emerald-100 tabular-nums">
                    <strong className="text-white">{summary.verified}</strong> verified
                  </span>
                  {summary.skipped > 0 && (
                    <span className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#C87D4B]/30 border border-[#C87D4B] text-white tabular-nums">
                      <strong>{summary.skipped}</strong> skipped
                    </span>
                  )}
                </div>

                {/* Queue Drawer Toggle */}
                <button
                  type="button"
                  onClick={() => setIsQueueDrawerOpen(!isQueueDrawerOpen)}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#1A2626] hover:bg-[#1A2626]/80 border border-[#D8DCDD]/30 text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="View Queue List"
                >
                  <Table className="w-3.5 h-3.5 text-[#C87D4B]" />
                  <span>Queue ({queue.length})</span>
                </button>

                {/* Add More Files trigger */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-[#C87D4B] hover:bg-[#D48853] text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Add More Files"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Files</span>
                </button>
              </div>
            )}

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#D8DCDD] hover:text-white hover:bg-[#1A2626] transition-colors cursor-pointer"
              title="Close Wizard"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Progress Bar */}
          {queue.length > 0 && (
            <div className="w-full bg-[#1A2626] h-1.5 rounded-full overflow-hidden flex">
              <div
                className="bg-[#C87D4B] h-full transition-all duration-300"
                style={{ width: `${summary.percentComplete}%` }}
              />
              <div
                className="bg-[#D8DCDD] h-full transition-all duration-300"
                style={{
                  width: `${(summary.skipped / Math.max(1, summary.total)) * 100}%`,
                }}
              />
            </div>
          )}
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx,.xls"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />

        {/* ================= MAIN CONTENT AREA ================= */}
        {queue.length === 0 ? (
          /* EMPTY STATE / INGESTION DROPZONE */
          <div className="flex-1 p-6 flex flex-col items-center justify-center overflow-y-auto">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files) handleFilesSelected(e.dataTransfer.files);
              }}
              className="w-full max-w-2xl p-10 border-2 border-dashed border-stone-300 hover:border-stone-500 rounded-2xl bg-stone-50/70 text-center flex flex-col items-center justify-center transition-all cursor-pointer shadow-xs"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="p-4 bg-stone-200 rounded-full text-stone-700 mb-4 shadow-inner">
                <Upload className="w-10 h-10 text-stone-800" />
              </div>
              <h3 className="text-lg font-bold text-stone-900 mb-1">
                Drop Up to 100+ Invoices & Documents Here
              </h3>
              <p className="text-sm text-stone-600 max-w-md mb-4">
                Drag and drop PDF tax invoices, JPG/PNG scans, or CSV/XLSX spreadsheets simultaneously.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-stone-500 mb-6">
                <span className="px-2 py-1 bg-stone-200 rounded-md">PDF Invoices</span>
                <span className="px-2 py-1 bg-stone-200 rounded-md">JPG / PNG Scans</span>
                <span className="px-2 py-1 bg-stone-200 rounded-md">Excel / CSV Sheets</span>
                <span className="px-2 py-1 bg-stone-200 rounded-md font-semibold text-stone-800">
                  ⚡ Safe Memory Ingestion
                </span>
              </div>
              <button
                type="button"
                className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-stone-100 rounded-xl font-medium text-sm shadow-md transition-colors flex items-center gap-2"
              >
                <FolderOpen className="w-4 h-4" />
                <span>Browse Files on Computer</span>
              </button>
            </div>

            {/* Quick Demo & Resume Session Options */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              {hasSavedSessionAvailable && (
                <button
                  type="button"
                  onClick={handleResumeSavedSession}
                  className="px-4 py-2.5 bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 rounded-xl font-medium text-sm transition-colors flex items-center gap-2 shadow-xs"
                >
                  <Bookmark className="w-4 h-4 text-amber-700" />
                  <span>Resume Pending Saved Session</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleLoadDemoBatch}
                className="px-4 py-2.5 bg-stone-200 hover:bg-stone-300 border border-stone-300 text-stone-800 rounded-xl font-medium text-sm transition-colors flex items-center gap-2 shadow-xs"
              >
                <Play className="w-4 h-4 text-stone-700" />
                <span>Load Demo 25-Bill Enterprise Batch</span>
              </button>
            </div>
          </div>
        ) : (
          /* SIDE-BY-SIDE VERIFICATION WORKSPACE */
          <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
            {/* ================= LEFT PANE: DOCUMENT VIEWER ================= */}
            <div
              className={`flex flex-col bg-[#F5F2EB] border-r border-[#DFD8CC] transition-all duration-200 overflow-hidden ${
                isFullScreenViewer ? 'w-full absolute inset-0 z-30' : 'w-full md:w-1/2 h-1/2 md:h-full'
              }`}
            >
              {/* Viewer Controls Toolbar */}
              <div className="bg-[#EFEAE1] border-b border-[#DFD8CC] px-3 py-2 flex items-center justify-between gap-2 shrink-0">
                {/* Tabs: Visual Preview vs CSV Table vs Raw Text */}
                <div className="flex items-center gap-1 bg-stone-200/80 p-0.5 rounded-lg text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveViewerTab('preview')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      activeViewerTab === 'preview'
                        ? 'bg-stone-900 text-stone-100 shadow-xs'
                        : 'text-stone-700 hover:text-stone-900'
                    }`}
                  >
                    Visual Preview
                  </button>
                  {activeItem?.csvData && (
                    <button
                      type="button"
                      onClick={() => setActiveViewerTab('csv')}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                        activeViewerTab === 'csv'
                          ? 'bg-stone-900 text-stone-100 shadow-xs'
                          : 'text-stone-700 hover:text-stone-900'
                      }`}
                    >
                      CSV Rows ({activeItem.csvData.rows.length})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveViewerTab('raw_text')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      activeViewerTab === 'raw_text'
                        ? 'bg-stone-900 text-stone-100 shadow-xs'
                        : 'text-stone-700 hover:text-stone-900'
                    }`}
                  >
                    Raw OCR Text
                  </button>
                </div>

                {/* Zoom & Rotation Controls */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))}
                    className="p-1 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors"
                    title="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono text-stone-600 px-1 min-w-[40px] text-center">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(2.5, Math.round((z + 0.25) * 100) / 100))}
                    className="p-1 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors"
                    title="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRotation((r) => (r + 90) % 360)}
                    className="p-1 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors"
                    title="Rotate 90°"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoomLevel(1);
                      setRotation(0);
                    }}
                    className="p-1 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors"
                    title="Reset Zoom & Rotation"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullScreenViewer(!isFullScreenViewer)}
                    className="p-1 rounded-md bg-stone-200 hover:bg-stone-300 text-stone-700 transition-colors"
                    title={isFullScreenViewer ? 'Exit Full Screen' : 'Expand Viewer'}
                  >
                    {isFullScreenViewer ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* Viewer Stage Area */}
              <div className="flex-1 overflow-auto p-4 flex items-center justify-center relative select-none">
                {activeViewerTab === 'csv' && activeItem?.csvData ? (
                  /* CSV Table View */
                  <div className="w-full h-full bg-white rounded-xl border border-stone-300 shadow-inner overflow-auto p-2">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-stone-100 border-b border-stone-300 sticky top-0">
                          {activeItem.csvData.headers.map((h, i) => (
                            <th key={i} className="p-2 font-bold text-stone-700 whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {activeItem.csvData.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="border-b border-stone-200 hover:bg-stone-50">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="p-2 text-stone-800 whitespace-nowrap">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : activeViewerTab === 'raw_text' ? (
                  /* Raw OCR Text View */
                  <div className="w-full h-full bg-stone-900 text-stone-100 rounded-xl p-4 font-mono text-xs overflow-auto">
                    <div className="text-amber-400 font-semibold mb-2 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      Extracted Text Stream ({activeItem?.fileName}):
                    </div>
                    <pre className="whitespace-pre-wrap leading-relaxed text-stone-300">
                      {activeItem?.rawText || activeItem?.extractedData?.rawExtractedText || 'No text extracted.'}
                    </pre>
                  </div>
                ) : (
                  /* Visual Preview Stage (Images & PDFs) */
                  <div className="w-full h-full flex items-center justify-center overflow-auto">
                    {activeItem?.previewUrl ? (
                      activeItem.fileType.includes('pdf') || activeItem.fileName.toLowerCase().endsWith('.pdf') ? (
                        <iframe
                          src={activeItem.previewUrl}
                          title={activeItem.fileName}
                          className="w-full h-full rounded-xl border border-stone-300 bg-white shadow-sm"
                          style={{
                            transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                            transformOrigin: 'center center',
                            transition: 'transform 0.15s ease-out',
                          }}
                        />
                      ) : (
                        <img
                          src={activeItem.previewUrl}
                          alt={activeItem.fileName}
                          className="max-w-full max-h-full object-contain rounded-lg shadow-md"
                          style={{
                            transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                            transformOrigin: 'center center',
                            transition: 'transform 0.15s ease-out',
                          }}
                        />
                      )
                    ) : (
                      /* Placeholder invoice card if no raw visual available */
                      <div className="max-w-md w-full bg-white border border-stone-300 rounded-2xl p-6 shadow-md text-stone-800">
                        <div className="flex items-center justify-between border-b border-stone-200 pb-3 mb-4">
                          <div className="flex items-center gap-2">
                            <FileText className="w-5 h-5 text-stone-700" />
                            <span className="font-bold text-sm">{activeItem?.fileName}</span>
                          </div>
                          <span className="text-xs px-2 py-0.5 bg-stone-100 rounded text-stone-600">
                            {activeItem?.fileSize ? `${Math.round(activeItem.fileSize / 1024)} KB` : 'Batch Record'}
                          </span>
                        </div>
                        <div className="space-y-2 text-xs">
                          <div className="flex justify-between py-1 border-b border-stone-100">
                            <span className="text-stone-500">Invoice No:</span>
                            <span className="font-mono font-bold">{billNumber || 'Auto-generated'}</span>
                          </div>
                          <div className="flex justify-between py-1 border-b border-stone-100">
                            <span className="text-stone-500">Invoice Date:</span>
                            <span>{billDate}</span>
                          </div>
                          <div className="flex justify-between py-1 border-b border-stone-100">
                            <span className="text-stone-500">Party:</span>
                            <span className="font-bold text-stone-900">{partySearchQuery || 'Unassigned'}</span>
                          </div>
                          <div className="flex justify-between py-1 border-b border-stone-100">
                            <span className="text-stone-500">Item Specification:</span>
                            <span>{`${specBagType} ${specWidth}x${specHeight} (${specMicron})`}</span>
                          </div>
                          <div className="flex justify-between py-1 pt-2 font-bold text-sm text-stone-900">
                            <span>Total Amount:</span>
                            <span>{formatCurrency(calculatedFinancials.grandTotal)}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Viewer Status Bar */}
              <div className="bg-[#EFEAE1] border-t border-[#DFD8CC] px-3 py-1.5 flex items-center justify-between text-[11px] text-stone-600 shrink-0">
                <span>
                  Source: <strong>{activeItem?.fileName}</strong> (
                  {activeItem?.fileSize ? `${Math.round(activeItem.fileSize / 1024)} KB` : 'In Memory'})
                </span>
                {isPrebuffering && (
                  <span className="flex items-center gap-1 text-amber-700">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    Pre-buffering next bill in background...
                  </span>
                )}
              </div>
            </div>

            {/* ================= RIGHT PANE: ASSISTED ENTRY FORM ================= */}
            <div className="flex-1 flex flex-col bg-[#FAF8F5] overflow-y-auto">
              <div className="p-4 sm:p-5 flex-1 flex flex-col gap-4">
                {/* 1. Transaction Type Toggle */}
                <div className="bg-white border border-stone-300 rounded-xl p-3 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-stone-600" />
                      1. Transaction Type
                    </label>
                    <span className="text-[11px] text-stone-500">
                      {docType === 'sales_bill' ? 'Customer Invoice' : 'Vendor / Mfg Purchase'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDocType('sales_bill')}
                      className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                        docType === 'sales_bill'
                          ? 'bg-stone-900 border-stone-900 text-stone-100 shadow-xs'
                          : 'bg-stone-50 border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <span>Sales Bill (Customer)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDocType('purchase_bill')}
                      className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-2 border transition-all ${
                        docType === 'purchase_bill'
                          ? 'bg-amber-900 border-amber-900 text-amber-100 shadow-xs'
                          : 'bg-stone-50 border-stone-300 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      <span>Purchase Bill (Manufacturer)</span>
                    </button>
                  </div>
                </div>

                {/* 2. Party Search / Select & Quick Add */}
                <div className="bg-white border border-stone-300 rounded-xl p-3 shadow-xs relative">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-stone-600" />
                      2. Party Ledger Match ({docType === 'sales_bill' ? 'Customer' : 'Manufacturer'})
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsAddPartyModalOpen(true)}
                      className="text-xs font-medium text-stone-700 hover:text-stone-950 flex items-center gap-1 bg-stone-100 hover:bg-stone-200 px-2 py-0.5 rounded-md transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      <span>+ Add New Party</span>
                    </button>
                  </div>

                  {/* Search Input */}
                  <div className="relative">
                    <input
                      type="text"
                      value={partySearchQuery}
                      onChange={(e) => {
                        setPartySearchQuery(e.target.value);
                        setIsPartyDropdownOpen(true);
                      }}
                      onFocus={() => setIsPartyDropdownOpen(true)}
                      placeholder={`Search or type ${docType === 'sales_bill' ? 'Customer' : 'Vendor'} name...`}
                      className="w-full text-xs py-2 pl-3 pr-8 bg-stone-50 border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-stone-600"
                    />
                    <Search className="w-4 h-4 text-stone-400 absolute right-2.5 top-2.5 pointer-events-none" />

                    {/* Auto-matched Indicator */}
                    {selectedParty && (
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-emerald-800 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                        <Check className="w-3 h-3 text-emerald-700" />
                        <span>
                          Matched: <strong>{selectedParty.name}</strong>
                          {selectedParty.city ? ` (${selectedParty.city})` : ''}
                          {selectedParty.gstin ? ` • GSTIN: ${selectedParty.gstin}` : ''}
                        </span>
                      </div>
                    )}

                    {/* Combobox Dropdown */}
                    {isPartyDropdownOpen && filteredParties.length > 0 && (
                      <div className="absolute top-full left-0 right-0 mt-1 z-20 max-h-48 overflow-y-auto bg-white border border-stone-300 rounded-lg shadow-lg">
                        {filteredParties.map((p) => (
                          <div
                            key={p.id}
                            onClick={() => {
                              setSelectedPartyId(p.id);
                              setPartySearchQuery(p.name);
                              setIsPartyDropdownOpen(false);
                            }}
                            className="px-3 py-2 text-xs hover:bg-stone-100 cursor-pointer flex items-center justify-between border-b border-stone-100 last:border-b-0"
                          >
                            <div>
                              <div className="font-semibold text-stone-900">{p.name}</div>
                              <div className="text-[10px] text-stone-500">
                                {p.city || 'No city on file'} {p.gstin ? `• GSTIN: ${p.gstin}` : ''}
                              </div>
                            </div>
                            {selectedPartyId === p.id && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Unit Prompt & Conversion Factor */}
                <div className="bg-white border border-[#D8DCDD] rounded-xl p-3 shadow-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-[#1A2626] uppercase tracking-wider flex items-center gap-1.5">
                      <Package className="w-3.5 h-3.5 text-[#C87D4B]" />
                      3. Bill Quantity Unit Prompt
                    </label>
                    <span className="text-[11px] text-slate-500">Dual Costing Unit & Conversion</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: 'kg', label: 'Kilograms (Kg)' },
                      { id: 'pcs', label: 'Numbers (Nos)' },
                      { id: 'rolls', label: 'Rolls' },
                      { id: 'bundles', label: 'Bundles' },
                    ].map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUnitOption(u.id as QuantityUnitOption)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all text-center cursor-pointer ${
                          selectedUnitOption === u.id
                            ? 'bg-[#243333] border-[#243333] text-white shadow-xs'
                            : 'bg-[#F4F6F6] border-[#D8DCDD] text-[#243333] hover:bg-[#D8DCDD]/40'
                        }`}
                      >
                        {u.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#D8DCDD]/70 text-xs">
                    <div className="text-[11px] font-semibold text-[#243333]">
                      Unit Conversion Factor (1 {selectedUnitOption.toUpperCase()} = X Nos/Pcs):
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={conversionFactor}
                        onChange={(e) => setConversionFactor(parseFloat(e.target.value) || 1)}
                        className="w-24 py-1 px-2 bg-[#F4F6F6] border border-[#D8DCDD] rounded-lg text-center font-bold text-[#1A2626] tabular-nums"
                      />
                      <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                        = {Math.round(billQuantity * (conversionFactor || 1) * 100) / 100} {conversionFactor !== 1 && selectedUnitOption !== 'pcs' ? 'pcs' : selectedUnitOption}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Packaging Specs: Width, Height, Micron, Bag Type */}
                <div className="bg-white border border-stone-300 rounded-xl p-3 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-stone-600" />
                      4. Packaging Specs
                    </label>
                    <span className="text-[11px] font-mono text-stone-600 bg-stone-100 px-2 py-0.5 rounded">
                      {`${specBagType} ${specWidth}x${specHeight} (${specMicron})`}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-2">
                    <div>
                      <label className="block text-[11px] text-stone-500 mb-1">Width (in)</label>
                      <input
                        type="text"
                        value={specWidth}
                        onChange={(e) => setSpecWidth(e.target.value)}
                        placeholder="16"
                        className="w-full text-xs py-1.5 px-2 bg-stone-50 border border-stone-300 rounded-lg text-center font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-500 mb-1">Height (in)</label>
                      <input
                        type="text"
                        value={specHeight}
                        onChange={(e) => setSpecHeight(e.target.value)}
                        placeholder="24"
                        className="w-full text-xs py-1.5 px-2 bg-stone-50 border border-stone-300 rounded-lg text-center font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-500 mb-1">Micron / Gauge</label>
                      <input
                        type="text"
                        value={specMicron}
                        onChange={(e) => setSpecMicron(e.target.value)}
                        placeholder="235 Micron"
                        className="w-full text-xs py-1.5 px-2 bg-stone-50 border border-stone-300 rounded-lg text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-500 mb-1">Bag Type</label>
                      <select
                        value={specBagType}
                        onChange={(e) => setSpecBagType(e.target.value as PackagingBagType)}
                        className="w-full text-xs py-1.5 px-2 bg-stone-50 border border-stone-300 rounded-lg font-bold"
                      >
                        <option value="HM">HM (High Molecular)</option>
                        <option value="LDPE">LDPE (Low Density)</option>
                        <option value="BOPP">BOPP (Clear Film)</option>
                        <option value="Poly">Poly Bags</option>
                        <option value="2L-Pouch">2L - Laminated Pouch</option>
                      </select>
                    </div>
                  </div>

                  {/* Quantity & Rates */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-stone-200">
                    <div>
                      <label className="block text-[11px] text-stone-500 mb-1">Quantity ({selectedUnitOption})</label>
                      <input
                        type="number"
                        value={billQuantity}
                        onChange={(e) => handleQuantityOrRateChange(parseFloat(e.target.value) || 0, sellRate)}
                        className="w-full text-xs py-1.5 px-2 bg-stone-50 border border-stone-300 rounded-lg font-bold text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-500 mb-1">Sell Rate (₹)</label>
                      <input
                        type="number"
                        value={sellRate}
                        onChange={(e) => handleQuantityOrRateChange(billQuantity, parseFloat(e.target.value) || 0)}
                        className="w-full text-xs py-1.5 px-2 bg-stone-50 border border-stone-300 rounded-lg font-bold text-center"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-stone-500 mb-1">Buy Rate / Cost (₹)</label>
                      <input
                        type="number"
                        value={buyRate}
                        onChange={(e) => setBuyRate(parseFloat(e.target.value) || 0)}
                        className="w-full text-xs py-1.5 px-2 bg-stone-50 border border-stone-300 rounded-lg font-bold text-center"
                      />
                    </div>
                  </div>
                </div>

                {/* 5. Financials: Taxable Value, CGST/SGST/IGST breakdown, Grand Total */}
                <div className="bg-white border border-[#D8DCDD] rounded-xl p-3 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-[#1A2626] uppercase tracking-wider flex items-center gap-1.5">
                      <IndianRupee className="w-3.5 h-3.5 text-[#C87D4B]" />
                      5. Financials & 3-Tier Ledger Route
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setTaxType('gst')}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer transition-colors ${
                          taxType === 'gst' ? 'bg-[#243333] text-white' : 'bg-[#F4F6F6] text-slate-600 border border-[#D8DCDD]'
                        }`}
                      >
                        GST Bill (18%)
                      </button>
                      <button
                        type="button"
                        onClick={() => setTaxType('non_gst')}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer transition-colors ${
                          taxType === 'non_gst' ? 'bg-[#C87D4B] text-white' : 'bg-[#F4F6F6] text-slate-600 border border-[#D8DCDD]'
                        }`}
                      >
                        Non-GST Vault
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    {/* Taxable Amount */}
                    <div className="flex items-center justify-between">
                      <span className="text-stone-600 font-medium">Taxable Value (Subtotal):</span>
                      <div className="relative w-36">
                        <span className="absolute left-2.5 top-1.5 text-stone-400">₹</span>
                        <input
                          type="number"
                          value={taxableAmount}
                          onChange={(e) => setTaxableAmount(parseFloat(e.target.value) || 0)}
                          className="w-full py-1 pl-6 pr-2 bg-stone-50 border border-stone-300 rounded-lg text-right font-bold"
                        />
                      </div>
                    </div>

                    {/* Taxes Breakdown */}
                    {taxType === 'gst' && (
                      <div className="bg-stone-50 p-2.5 rounded-lg border border-stone-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-stone-500 mb-1">
                          <span>Tax Jurisdiction:</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => setGstType('intra')}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                gstType === 'intra' ? 'bg-stone-800 text-stone-100' : 'bg-stone-200 text-stone-700'
                              }`}
                            >
                              Intra-State (CGST + SGST)
                            </button>
                            <button
                              type="button"
                              onClick={() => setGstType('inter')}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                gstType === 'inter' ? 'bg-stone-800 text-stone-100' : 'bg-stone-200 text-stone-700'
                              }`}
                            >
                              Inter-State (IGST)
                            </button>
                          </div>
                        </div>

                        {gstType === 'intra' ? (
                          <>
                            <div className="flex justify-between text-stone-600">
                              <span>CGST (9%):</span>
                              <span className="font-mono">{formatCurrency(calculatedFinancials.cgst)}</span>
                            </div>
                            <div className="flex justify-between text-stone-600">
                              <span>SGST (9%):</span>
                              <span className="font-mono">{formatCurrency(calculatedFinancials.sgst)}</span>
                            </div>
                          </>
                        ) : (
                          <div className="flex justify-between text-stone-600">
                            <span>IGST (18%):</span>
                            <span className="font-mono">{formatCurrency(calculatedFinancials.igst)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-stone-800 font-semibold pt-1 border-t border-stone-200">
                          <span>Total Tax Amount:</span>
                          <span className="font-mono">{formatCurrency(calculatedFinancials.totalGst)}</span>
                        </div>
                      </div>
                    )}

                    {/* Grand Total */}
                    <div className="flex items-center justify-between p-2.5 bg-stone-900 text-stone-100 rounded-lg">
                      <span className="font-bold text-sm">Grand Total (Payable):</span>
                      <span className="font-bold text-base font-mono">
                        {formatCurrency(calculatedFinancials.grandTotal)}
                      </span>
                    </div>

                    {/* Dual Costing Profit Snapshot */}
                    <div className="flex items-center justify-between text-[11px] text-stone-600 px-1 pt-1">
                      <span>Mfg Cost: {formatCurrency(calculatedFinancials.totalCost)}</span>
                      <span className="font-semibold text-emerald-700">
                        Estimated Profit: {formatCurrency(calculatedFinancials.netProfit)} (
                        {calculatedFinancials.profitMargin}%)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Additional Details (Invoice No, Dates, Transport) */}
                <div className="bg-stone-100/70 border border-stone-300 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-0.5">Bill Number</label>
                    <input
                      type="text"
                      value={billNumber}
                      onChange={(e) => setBillNumber(e.target.value)}
                      className="w-full p-1 bg-white border border-stone-300 rounded text-stone-800 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-0.5">Bill Date</label>
                    <input
                      type="date"
                      value={billDate}
                      onChange={(e) => setBillDate(e.target.value)}
                      className="w-full p-1 bg-white border border-stone-300 rounded text-stone-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-0.5">Due Date</label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full p-1 bg-white border border-stone-300 rounded text-stone-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-stone-500 mb-0.5">Transport LR No</label>
                    <input
                      type="text"
                      value={lrNumber}
                      onChange={(e) => setLrNumber(e.target.value)}
                      placeholder="e.g. LR-4401"
                      className="w-full p-1 bg-white border border-stone-300 rounded text-stone-800 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* ================= BOTTOM ACTION BAR ================= */}
              <div className="bg-[#FAF7F2] border-t border-[#DFD8CC] p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
                {/* Secondary Actions */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSkipToEnd}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 transition-colors flex items-center gap-1.5 shadow-xs"
                    title="Move this document to the end of the queue"
                  >
                    <SkipForward className="w-3.5 h-3.5 text-stone-700" />
                    <span>Skip to End</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveSessionAndResumeLater}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 transition-colors flex items-center gap-1.5 shadow-xs"
                    title="Persist queue in browser storage to continue later"
                  >
                    <Bookmark className="w-3.5 h-3.5 text-stone-700" />
                    <span>Save Session & Resume Later</span>
                  </button>
                </div>

                {/* Primary Action Button: [ Save & Load Next Bill ] */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveAndLoadNext}
                    className="px-5 py-2.5 bg-[#C87D4B] hover:bg-[#D48853] text-white rounded-xl font-bold text-xs sm:text-sm shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 text-white" />
                    <span>Save & Load Next Bill</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= QUEUE DRAWER (MODAL OVERLAY) ================= */}
        <AnimatePresence>
          {isQueueDrawerOpen && (
            <motion.div
              initial={{ opacity: 0, x: 300 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 300 }}
              className="absolute top-0 right-0 bottom-0 w-80 bg-white border-l border-stone-300 shadow-2xl z-40 flex flex-col"
            >
              <div className="p-3 bg-stone-100 border-b border-stone-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Table className="w-4 h-4 text-stone-700" />
                  <span className="font-bold text-xs text-stone-900">
                    Document Queue ({queue.length})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsQueueDrawerOpen(false)}
                  className="p-1 rounded-md text-stone-500 hover:text-stone-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {queue.map((item, idx) => (
                  <div
                    key={item.id}
                    onClick={() => handleSelectQueueItem(idx)}
                    className={`p-2.5 rounded-lg text-xs cursor-pointer border transition-colors flex items-center justify-between ${
                      idx === currentIndex
                        ? 'bg-stone-900 text-stone-100 border-stone-900'
                        : item.status === 'verified'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950 hover:bg-emerald-100'
                        : item.status === 'skipped'
                        ? 'bg-amber-50 border-amber-200 text-amber-950 hover:bg-amber-100'
                        : 'bg-stone-50 border-stone-200 text-stone-800 hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="font-mono text-[10px] opacity-70">#{idx + 1}</span>
                      <span className="truncate font-medium">{item.fileName}</span>
                    </div>
                    <div>
                      {item.status === 'verified' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : item.status === 'skipped' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : idx === currentIndex ? (
                        <Eye className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-stone-400 shrink-0" />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-3 bg-stone-50 border-t border-stone-200 flex justify-between">
                <button
                  type="button"
                  onClick={handleClearQueue}
                  className="text-xs text-red-700 hover:text-red-900 font-semibold"
                >
                  Clear Queue
                </button>
                <button
                  type="button"
                  onClick={() => setIsQueueDrawerOpen(false)}
                  className="px-3 py-1 bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs rounded-lg font-medium"
                >
                  Done
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Quick Add Party Modal */}
        <QuickAddPartyModal
          isOpen={isAddPartyModalOpen}
          onClose={() => setIsAddPartyModalOpen(false)}
          initialType={docType === 'sales_bill' ? 'customer' : 'manufacturer'}
          onAddParty={(newParty) => {
            setSelectedPartyId(newParty.id);
            setPartySearchQuery(newParty.name);
            setIsAddPartyModalOpen(false);
            notifyChangesSaved(`Added party ${newParty.name}!`);
          }}
        />
      </div>
    </div>
  );
};
