import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Bill, Party, CatalogProduct, TaxType, UnitType, ExtractedBillData, ExtractedBillItem, DocumentAttachment } from '../types';
import { extractBillDataFromSource, convertExtractedToErpBill, extractInvoiceFromText } from '../utils/billExtractorEngine';
import { formatCurrency, formatDate } from '../utils/formatters';
import { DocumentCameraModal } from './DocumentCameraModal';
import {
  Sparkles,
  Upload,
  Camera,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
  Plus,
  Trash2,
  Eye,
  RefreshCw,
  Building2,
  Truck,
  Package,
  Layers,
  ArrowRight,
  HelpCircle,
  Search,
  Check,
  Edit3,
  Sliders,
  Maximize2,
  ZoomIn,
  ZoomOut,
  RotateCw,
  AlertTriangle,
  Receipt,
  FileCheck,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaveBill: (bill: Bill) => void;
  onBatchSaveBills?: (bills: Bill[]) => void;
  onOpenInFullEditor?: (bill: Partial<Bill>) => void;
  existingBills?: Bill[];
  existingParties?: Party[];
  existingCatalog?: CatalogProduct[];
  initialDocTypeHint?: 'sales_bill' | 'purchase_bill';
}

interface QueuedDocument {
  id: string;
  file?: File;
  fileName: string;
  previewUrl?: string;
  status: 'pending' | 'processing' | 'completed' | 'error';
  extractedData?: ExtractedBillData;
  error?: string;
}

export const AutomatedBillExtractorModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSaveBill,
  onBatchSaveBills,
  onOpenInFullEditor,
  existingBills = [],
  existingParties = [],
  existingCatalog = [],
  initialDocTypeHint = 'sales_bill',
}) => {
  const [docTypeHint, setDocTypeHint] = useState<'sales_bill' | 'purchase_bill'>(initialDocTypeHint);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [textPasteMode, setTextPasteMode] = useState(false);
  const [rawPastedText, setRawPastedText] = useState('');
  
  // Document Queue
  const [queue, setQueue] = useState<QueuedDocument[]>([]);
  const [selectedDocIndex, setSelectedDocIndex] = useState<number>(0);
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);

  // Active Edited Bill state
  const [activeExtractedBill, setActiveExtractedBill] = useState<ExtractedBillData | null>(null);

  // Visual Image Controls
  const [imageZoom, setImageZoom] = useState<number>(1);
  const [imageRotation, setImageRotation] = useState<number>(0);
  const [showRawTextInspector, setShowRawTextInspector] = useState(false);

  // File Input Ref
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync active extracted bill when queue selection changes
  useEffect(() => {
    if (queue[selectedDocIndex]?.extractedData) {
      setActiveExtractedBill(JSON.parse(JSON.stringify(queue[selectedDocIndex].extractedData)));
    } else {
      setActiveExtractedBill(null);
    }
    setImageZoom(1);
    setImageRotation(0);
  }, [selectedDocIndex, queue]);

  if (!isOpen) return null;

  // Process a file through extraction engine
  const processFileExtraction = async (
    file: File,
    previewUrl: string,
    docId: string
  ) => {
    try {
      // Determine if image or PDF
      let imageBase64: string | undefined;
      let textContent: string | undefined;

      if (file.type.startsWith('image/')) {
        imageBase64 = previewUrl;
      } else if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        // Pass base64 data url for PDF if supported
        imageBase64 = previewUrl;
        textContent = `PDF Document ${file.name} uploaded for extraction.`;
      } else if (file.type.startsWith('text/') || file.name.endsWith('.txt')) {
        textContent = await file.text();
      }

      const extracted = await extractBillDataFromSource({
        imageBase64,
        mimeType: file.type || 'image/jpeg',
        textContent,
        docTypeHint,
        fileName: file.name,
        existingParties,
        existingCatalog,
      });

      setQueue((prev) =>
        prev.map((item) =>
          item.id === docId
            ? {
                ...item,
                status: 'completed',
                extractedData: extracted,
              }
            : item
        )
      );
    } catch (err: any) {
      setQueue((prev) =>
        prev.map((item) =>
          item.id === docId
            ? {
                ...item,
                status: 'error',
                error: err.message || 'Failed to extract bill data',
              }
            : item
        )
      );
    }
  };

  // Handle Multi-file Upload
  const handleFilesSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    const newQueueItems: QueuedDocument[] = [];

    for (const file of files) {
      const docId = `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const previewUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });

      newQueueItems.push({
        id: docId,
        file,
        fileName: file.name,
        previewUrl,
        status: 'pending',
      });
    }

    const updatedQueue = [...queue, ...newQueueItems];
    setQueue(updatedQueue);
    if (queue.length === 0 && newQueueItems.length > 0) {
      setSelectedDocIndex(0);
    }

    // Auto-trigger extraction sequentially
    setIsProcessingQueue(true);
    for (const item of newQueueItems) {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'processing' } : q))
      );
      await processFileExtraction(item.file!, item.previewUrl!, item.id);
    }
    setIsProcessingQueue(false);

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Handle Camera Scans
  const handleCaptureFromCamera = async (attachments: DocumentAttachment[]) => {
    setIsCameraOpen(false);
    if (!attachments || attachments.length === 0) return;

    const newQueueItems: QueuedDocument[] = attachments.map((att) => ({
      id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      fileName: att.name || 'Camera_Scanned_Bill.jpg',
      previewUrl: att.url,
      status: 'pending',
    }));

    const updatedQueue = [...queue, ...newQueueItems];
    setQueue(updatedQueue);
    if (queue.length === 0) setSelectedDocIndex(0);

    setIsProcessingQueue(true);
    for (const item of newQueueItems) {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, status: 'processing' } : q))
      );
      try {
        const extracted = await extractBillDataFromSource({
          imageBase64: item.previewUrl,
          mimeType: 'image/jpeg',
          docTypeHint,
          fileName: item.fileName,
          existingParties,
          existingCatalog,
        });
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'completed', extractedData: extracted } : q
          )
        );
      } catch (err: any) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === item.id ? { ...q, status: 'error', error: err.message } : q
          )
        );
      }
    }
    setIsProcessingQueue(false);
  };

  // Process Pasted Text
  const handleExtractFromPastedText = () => {
    if (!rawPastedText.trim()) return;

    const docId = `doc-${Date.now()}`;
    const extracted = extractInvoiceFromText(
      rawPastedText,
      docTypeHint,
      'Pasted_Text_Invoice'
    );

    const newDoc: QueuedDocument = {
      id: docId,
      fileName: 'Pasted_Text_Invoice.txt',
      status: 'completed',
      extractedData: extracted,
    };

    setQueue((prev) => [...prev, newDoc]);
    setSelectedDocIndex(queue.length);
    setTextPasteMode(false);
    setRawPastedText('');
  };

  // Load Sample Demonstrations for instant trial
  const handleLoadSampleBill = (type: 'sales' | 'purchase') => {
    const isSales = type === 'sales';
    const sampleText = isSales
      ? `TAX INVOICE
INVOICE NO: GST/26-27/188
DATE: 2026-08-20
BUYER: Kohinoor Traders & Dry Fruits
GSTIN: 24AAACK9876E1Z4
ADDRESS: Station Road, Navsari, Gujarat
TRANSPORTER: Shreeji Roadways (LR: SR-99412)

LINE ITEMS:
1. HM Polyethylene Bags 16x24x300 Micron (Pcs: 2000, Qty: 100 Kg) @ Rs. 185.00/Kg = Rs. 18,500.00 (HSN: 39232100)
2. LD Packaging Liner 12x15 150 Gauge (Pcs: 1000, Qty: 40 Kg) @ Rs. 175.00/Kg = Rs. 7,000.00 (HSN: 39232100)

SUBTOTAL: Rs. 25,500.00
CGST 9%: Rs. 2,295.00
SGST 9%: Rs. 2,295.00
TOTAL INVOICE VALUE: Rs. 30,090.00`
      : `PURCHASE VOUCHER / SUPPLIER TAX INVOICE
INVOICE NO: BLJ-2026-884
DATE: 2026-08-18
SELLER: Balaji Packaging Polyfilm Industries
GSTIN: 24AABCB5678G1Z9
ADDRESS: GIDC Phase-2, Vapi, Gujarat
DISPATCH VIA: Balaji Freight (LR: BF-4412)

MATERIALS RECEIVED:
1. HM-HDPE Pure Virgin Granules Bag 16x24x300 Micron (100 Kg @ Rs. 145.00/Kg) = Rs. 14,500.00
2. LD Poly Tubing Rolls 12x15 (40 Kg @ Rs. 138.00/Kg) = Rs. 5,520.00

SUBTOTAL: Rs. 20,020.00
INPUT CGST 9%: Rs. 1,801.80
INPUT SGST 9%: Rs. 1,801.80
NET PAYABLE: Rs. 23,623.60`;

    const docId = `sample-${Date.now()}`;
    const extracted = extractInvoiceFromText(
      sampleText,
      isSales ? 'sales_bill' : 'purchase_bill',
      isSales ? 'Sample_Sales_Invoice.txt' : 'Sample_Purchase_Bill.txt'
    );

    const newDoc: QueuedDocument = {
      id: docId,
      fileName: isSales ? 'Sample_Customer_Sales_Invoice.txt' : 'Sample_Supplier_Purchase_Bill.txt',
      status: 'completed',
      extractedData: extracted,
    };

    setQueue((prev) => [...prev, newDoc]);
    setSelectedDocIndex(queue.length);
  };

  // Recalculate totals when line items or rates change
  const handleUpdateLineItem = (
    index: number,
    field: keyof ExtractedBillItem,
    value: any
  ) => {
    if (!activeExtractedBill) return;

    const updatedItems = [...activeExtractedBill.items];
    const item = { ...updatedItems[index], [field]: value };

    // Auto calculate sellAmount & buyAmount
    if (field === 'sellQty' || field === 'sellRate') {
      const sq = field === 'sellQty' ? Number(value) : item.sellQty || 0;
      const sr = field === 'sellRate' ? Number(value) : item.sellRate || 0;
      const factor = item.conversionFactor || 20;
      if (item.sellUnit === 'pcs' && item.buyUnit === 'kg') {
        item.sellAmount = Math.round((sq / factor) * sr);
      } else {
        item.sellAmount = Math.round(sq * sr);
      }
    }

    if (field === 'buyQty' || field === 'buyRate') {
      const bq = field === 'buyQty' ? Number(value) : item.buyQty || 0;
      const br = field === 'buyRate' ? Number(value) : item.buyRate || 0;
      item.buyAmount = Math.round(bq * br);
    }

    if (field === 'conversionFactor' || field === 'buyQty') {
      const factor = field === 'conversionFactor' ? Number(value) : item.conversionFactor || 20;
      const bq = field === 'buyQty' ? Number(value) : item.buyQty || 0;
      item.sellQty = Math.round(bq * factor);
    }

    updatedItems[index] = item;

    // Recalculate totals
    const isGst = activeExtractedBill.taxType === 'gst';
    const subtotalSale = updatedItems.reduce((sum, it) => sum + (it.sellAmount || 0), 0);
    const gstAmountSale = isGst ? Math.round(subtotalSale * 0.18) : 0;
    const totalSaleAmount = subtotalSale + gstAmountSale;

    const subtotalCost = updatedItems.reduce((sum, it) => sum + (it.buyAmount || 0), 0);
    const gstAmountCost = isGst ? Math.round(subtotalCost * 0.18) : 0;
    const totalCostAmount = subtotalCost + gstAmountCost;

    const netProfit = totalSaleAmount - totalCostAmount;
    const profitMarginPercent = totalSaleAmount > 0 ? parseFloat(((netProfit / totalSaleAmount) * 100).toFixed(1)) : 0;

    const updatedBill: ExtractedBillData = {
      ...activeExtractedBill,
      items: updatedItems,
      subtotalSale,
      gstAmountSale,
      totalSaleAmount,
      subtotalCost,
      gstAmountCost,
      totalCostAmount,
      netProfit,
      profitMarginPercent,
    };

    setActiveExtractedBill(updatedBill);

    // Also update in queue
    setQueue((prev) =>
      prev.map((q, idx) =>
        idx === selectedDocIndex ? { ...q, extractedData: updatedBill } : q
      )
    );
  };

  const handleAddLineItem = () => {
    if (!activeExtractedBill) return;
    const newItem: ExtractedBillItem = {
      id: `item-${Date.now()}`,
      description: 'HM Poly Packaging Bags',
      bagSize: '16x24',
      micronGauge: '235 Micron',
      materialType: 'HM',
      buyUnit: 'kg',
      sellUnit: 'kg',
      buyQty: 50,
      sellQty: 1000,
      conversionFactor: 20,
      buyRate: 145,
      buyAmount: 7250,
      sellRate: 175,
      sellAmount: 8750,
    };

    const updatedItems = [...activeExtractedBill.items, newItem];
    const isGst = activeExtractedBill.taxType === 'gst';
    const subtotalSale = updatedItems.reduce((sum, it) => sum + (it.sellAmount || 0), 0);
    const gstAmountSale = isGst ? Math.round(subtotalSale * 0.18) : 0;
    const totalSaleAmount = subtotalSale + gstAmountSale;

    const subtotalCost = updatedItems.reduce((sum, it) => sum + (it.buyAmount || 0), 0);
    const gstAmountCost = isGst ? Math.round(subtotalCost * 0.18) : 0;
    const totalCostAmount = subtotalCost + gstAmountCost;

    const netProfit = totalSaleAmount - totalCostAmount;
    const profitMarginPercent = totalSaleAmount > 0 ? parseFloat(((netProfit / totalSaleAmount) * 100).toFixed(1)) : 0;

    const updatedBill = {
      ...activeExtractedBill,
      items: updatedItems,
      subtotalSale,
      gstAmountSale,
      totalSaleAmount,
      subtotalCost,
      gstAmountCost,
      totalCostAmount,
      netProfit,
      profitMarginPercent,
    };

    setActiveExtractedBill(updatedBill);
  };

  const handleRemoveLineItem = (index: number) => {
    if (!activeExtractedBill || activeExtractedBill.items.length <= 1) return;
    const updatedItems = activeExtractedBill.items.filter((_, i) => i !== index);

    const isGst = activeExtractedBill.taxType === 'gst';
    const subtotalSale = updatedItems.reduce((sum, it) => sum + (it.sellAmount || 0), 0);
    const gstAmountSale = isGst ? Math.round(subtotalSale * 0.18) : 0;
    const totalSaleAmount = subtotalSale + gstAmountSale;

    const subtotalCost = updatedItems.reduce((sum, it) => sum + (it.buyAmount || 0), 0);
    const gstAmountCost = isGst ? Math.round(subtotalCost * 0.18) : 0;
    const totalCostAmount = subtotalCost + gstAmountCost;

    const netProfit = totalSaleAmount - totalCostAmount;
    const profitMarginPercent = totalSaleAmount > 0 ? parseFloat(((netProfit / totalSaleAmount) * 100).toFixed(1)) : 0;

    const updatedBill = {
      ...activeExtractedBill,
      items: updatedItems,
      subtotalSale,
      gstAmountSale,
      totalSaleAmount,
      subtotalCost,
      gstAmountCost,
      totalCostAmount,
      netProfit,
      profitMarginPercent,
    };

    setActiveExtractedBill(updatedBill);
  };

  // Save current extracted bill into ERP
  const handleSaveActiveBill = () => {
    if (!activeExtractedBill) return;
    const erpBill = convertExtractedToErpBill(activeExtractedBill, existingBills);
    onSaveBill(erpBill);

    // Remove from queue or mark saved
    const remainingQueue = queue.filter((_, idx) => idx !== selectedDocIndex);
    setQueue(remainingQueue);
    if (remainingQueue.length > 0) {
      setSelectedDocIndex(Math.min(selectedDocIndex, remainingQueue.length - 1));
    } else {
      onClose();
    }
  };

  // Open in Full BillForm Editor
  const handleOpenActiveInEditor = () => {
    if (!activeExtractedBill || !onOpenInFullEditor) return;
    const erpBill = convertExtractedToErpBill(activeExtractedBill, existingBills);
    onOpenInFullEditor(erpBill);
    onClose();
  };

  // Batch Save All Extracted Bills
  const handleBatchSaveAll = () => {
    const completedBills = queue
      .filter((q) => q.status === 'completed' && q.extractedData)
      .map((q) => convertExtractedToErpBill(q.extractedData!, existingBills));

    if (completedBills.length === 0) return;

    if (onBatchSaveBills) {
      onBatchSaveBills(completedBills);
    } else {
      completedBills.forEach((b) => onSaveBill(b));
    }
    setQueue([]);
    onClose();
  };

  const activeDoc = queue[selectedDocIndex];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-slate-900 border border-slate-700/80 rounded-3xl w-full max-w-7xl h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Top Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950/90 to-slate-900 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl text-white shadow-lg shadow-indigo-500/20">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-black text-white tracking-tight">
                  Automated Bill Data Extractor
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  Gemini 3.7 Flash OCR
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Sales & Purchase Bills
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Upload receipts, tax invoices, purchase vouchers, or take a live camera scan to auto-extract line items, GST amounts, and rates.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {queue.length > 1 && (
              <button
                type="button"
                onClick={handleBatchSaveAll}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <FileCheck className="w-4 h-4" />
                Batch Ingest All ({queue.filter((q) => q.status === 'completed').length} Bills)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="p-3 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs">
          <div className="flex items-center gap-2">
            {/* Hidden Multi File Input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFilesSelect}
              multiple
              accept="image/*,application/pdf,text/*"
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Bills / Invoices (Image/PDF)
            </button>

            <button
              type="button"
              onClick={() => setIsCameraOpen(true)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              Camera Live Scan
            </button>

            <button
              type="button"
              onClick={() => setTextPasteMode(!textPasteMode)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-indigo-400" />
              Paste Raw OCR Text
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-semibold">Demo Samples:</span>
            <button
              type="button"
              onClick={() => handleLoadSampleBill('sales')}
              className="px-2.5 py-1 bg-slate-800/80 hover:bg-slate-750 text-indigo-300 border border-indigo-500/30 rounded-lg text-[11px] font-bold cursor-pointer transition-all"
            >
              + Sample Sales Bill
            </button>
            <button
              type="button"
              onClick={() => handleLoadSampleBill('purchase')}
              className="px-2.5 py-1 bg-slate-800/80 hover:bg-slate-750 text-amber-300 border border-amber-500/30 rounded-lg text-[11px] font-bold cursor-pointer transition-all"
            >
              + Sample Purchase Bill
            </button>
          </div>
        </div>

        {/* Text Paste Expandable Box */}
        {textPasteMode && (
          <div className="p-4 bg-slate-950 border-b border-slate-800 space-y-2.5 shrink-0 animate-fadeIn">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-indigo-300 flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                Paste Invoice Text / WhatsApp Receipt / OCR Text Dump
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={docTypeHint}
                  onChange={(e: any) => setDocTypeHint(e.target.value)}
                  className="bg-slate-800 border border-slate-700 text-white text-xs px-2 py-1 rounded-lg"
                >
                  <option value="sales_bill">Sales Bill (Customer)</option>
                  <option value="purchase_bill">Purchase Bill (Supplier)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setTextPasteMode(false)}
                  className="text-slate-400 hover:text-white text-xs"
                >
                  Cancel
                </button>
              </div>
            </div>
            <textarea
              rows={4}
              value={rawPastedText}
              onChange={(e) => setRawPastedText(e.target.value)}
              placeholder="Paste invoice text here (e.g. INVOICE NO: GST/26-27/001, BUYER: XYZ, Qty: 100 kg, Rate: 175)..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-white font-mono placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleExtractFromPastedText}
                disabled={!rawPastedText.trim()}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow cursor-pointer transition-all flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Extract Data Now
              </button>
            </div>
          </div>
        )}

        {/* Main Body: Dual-Pane Interface */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {queue.length === 0 ? (
            /* Empty State */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900/50">
              <div className="w-20 h-20 rounded-3xl bg-indigo-950/60 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-4 shadow-xl">
                <Receipt className="w-10 h-10 animate-bounce" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1">
                No Bills Queued for Extraction
              </h3>
              <p className="text-xs text-slate-400 max-w-md mb-6 leading-relaxed">
                Upload or snap photos of your physical tax invoices, manufacturer purchase bills, or packaging challans. Gemini AI will automatically detect line items, GST math, bag sizes, and party ledgers.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Select Bill Files (PDF / Image)
                </button>
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-amber-400" />
                  Take Camera Photo
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadSampleBill('sales')}
                  className="px-4 py-2.5 bg-slate-800/80 hover:bg-slate-750 text-indigo-300 border border-indigo-500/40 font-bold text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  Try Sample Sales Bill
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Left Pane: Document Viewer & Thumbnails Carousel */}
              <div className="w-full md:w-5/12 border-r border-slate-800 flex flex-col bg-slate-950 shrink-0">
                {/* Thumbnails Header */}
                <div className="p-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-400" />
                    Document Queue ({selectedDocIndex + 1}/{queue.length})
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={selectedDocIndex === 0}
                      onClick={() => setSelectedDocIndex((prev) => Math.max(0, prev - 1))}
                      className="p-1 rounded bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={selectedDocIndex === queue.length - 1}
                      onClick={() => setSelectedDocIndex((prev) => Math.min(queue.length - 1, prev + 1))}
                      className="p-1 rounded bg-slate-800 text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Thumbnail Strip */}
                {queue.length > 1 && (
                  <div className="flex items-center gap-2 p-2 bg-slate-900/50 border-b border-slate-800 overflow-x-auto no-scrollbar">
                    {queue.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedDocIndex(idx)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer ${
                          selectedDocIndex === idx
                            ? 'bg-indigo-600 text-white shadow'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {item.status === 'processing' ? (
                          <RefreshCw className="w-3 h-3 animate-spin text-amber-400" />
                        ) : item.status === 'completed' ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-3 h-3 text-rose-400" />
                        )}
                        <span className="truncate max-w-[100px]">{item.fileName}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Document Viewer Screen */}
                <div className="flex-1 relative overflow-hidden flex items-center justify-center p-3 bg-slate-950">
                  {activeDoc?.status === 'processing' ? (
                    <div className="flex flex-col items-center justify-center text-center p-6 space-y-3">
                      <div className="w-12 h-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-500 animate-spin" />
                      <p className="text-sm font-bold text-white">Extracting Invoice Data...</p>
                      <p className="text-xs text-slate-400 max-w-xs">
                        Gemini Vision AI is parsing line items, packaging gauges, party details, and GST calculations.
                      </p>
                    </div>
                  ) : activeDoc?.previewUrl ? (
                    <div className="w-full h-full flex items-center justify-center overflow-auto">
                      <img
                        src={activeDoc.previewUrl}
                        alt="Scanned Bill"
                        className="max-h-full max-w-full object-contain rounded-lg transition-transform duration-150"
                        style={{
                          transform: `scale(${imageZoom}) rotate(${imageRotation}deg)`,
                        }}
                      />
                    </div>
                  ) : (
                    <div className="p-4 bg-slate-900 border border-slate-800 rounded-xl max-h-full overflow-y-auto text-slate-300 font-mono text-[11px] leading-relaxed w-full whitespace-pre-wrap">
                      {activeDoc?.extractedData?.rawExtractedText || 'Text Document Representation'}
                    </div>
                  )}

                  {/* Image View Controls Overlay */}
                  {activeDoc?.previewUrl && (
                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-slate-900/90 backdrop-blur-md border border-slate-700/80 rounded-full px-3 py-1 flex items-center gap-2 shadow-xl text-xs">
                      <button
                        type="button"
                        onClick={() => setImageZoom((z) => Math.max(0.6, z - 0.2))}
                        className="p-1 text-slate-300 hover:text-white cursor-pointer"
                        title="Zoom Out"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[10px] font-mono font-bold text-slate-400 w-10 text-center">
                        {Math.round(imageZoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setImageZoom((z) => Math.min(2.5, z + 0.2))}
                        className="p-1 text-slate-300 hover:text-white cursor-pointer"
                        title="Zoom In"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                      <div className="w-px h-3 bg-slate-700 mx-0.5" />
                      <button
                        type="button"
                        onClick={() => setImageRotation((r) => (r + 90) % 360)}
                        className="p-1 text-slate-300 hover:text-white cursor-pointer"
                        title="Rotate 90°"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Pane: Extracted Bill Form & Reconciliation Editor */}
              <div className="flex-1 flex flex-col bg-slate-900 overflow-hidden">
                {activeExtractedBill ? (
                  <div className="flex-1 flex flex-col overflow-y-auto p-4 sm:p-5 space-y-4">
                    {/* Status & Confidence Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-800/80 border border-slate-700 rounded-2xl">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-wider border ${
                            activeExtractedBill.documentType === 'purchase_bill'
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                              : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          }`}
                        >
                          {activeExtractedBill.documentType === 'purchase_bill'
                            ? '📦 Purchase Bill (Manufacturer)'
                            : '🧾 Sales Invoice (Customer)'}
                        </span>

                        <span className="text-xs text-slate-300 font-semibold flex items-center gap-1">
                          Confidence:
                          <span className="text-emerald-400 font-mono font-bold">
                            {(activeExtractedBill.confidenceScore * 100).toFixed(0)}%
                          </span>
                        </span>
                      </div>

                      {/* Math Verification Pill */}
                      <div className="flex items-center gap-1.5 text-xs">
                        {Math.abs(
                          (activeExtractedBill.subtotalSale + activeExtractedBill.gstAmountSale) -
                            activeExtractedBill.totalSaleAmount
                        ) <= 1 ? (
                          <span className="text-emerald-400 bg-emerald-950/60 border border-emerald-800 px-2 py-0.5 rounded-lg font-bold flex items-center gap-1 text-[11px]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Math Verified
                          </span>
                        ) : (
                          <span className="text-amber-400 bg-amber-950/60 border border-amber-800 px-2 py-0.5 rounded-lg font-bold flex items-center gap-1 text-[11px]">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Math Check Needed
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Basic Bill Info Row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Bill / Invoice #
                        </label>
                        <input
                          type="text"
                          value={activeExtractedBill.billNumber}
                          onChange={(e) =>
                            setActiveExtractedBill({ ...activeExtractedBill, billNumber: e.target.value })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Bill Date
                        </label>
                        <input
                          type="date"
                          value={activeExtractedBill.date}
                          onChange={(e) =>
                            setActiveExtractedBill({ ...activeExtractedBill, date: e.target.value })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Due Date
                        </label>
                        <input
                          type="date"
                          value={activeExtractedBill.dueDate}
                          onChange={(e) =>
                            setActiveExtractedBill({ ...activeExtractedBill, dueDate: e.target.value })
                          }
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                          Tax Type
                        </label>
                        <select
                          value={activeExtractedBill.taxType}
                          onChange={(e: any) => {
                            const newTax = e.target.value as TaxType;
                            const isGst = newTax === 'gst';
                            const gstAmountSale = isGst ? Math.round(activeExtractedBill.subtotalSale * 0.18) : 0;
                            const totalSaleAmount = activeExtractedBill.subtotalSale + gstAmountSale;
                            const gstAmountCost = isGst ? Math.round(activeExtractedBill.subtotalCost * 0.18) : 0;
                            const totalCostAmount = activeExtractedBill.subtotalCost + gstAmountCost;
                            setActiveExtractedBill({
                              ...activeExtractedBill,
                              taxType: newTax,
                              gstAmountSale,
                              totalSaleAmount,
                              gstAmountCost,
                              totalCostAmount,
                            });
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        >
                          <option value="gst">GST (18% Invoiced)</option>
                          <option value="non_gst">Non-GST (Estimate / Direct)</option>
                        </select>
                      </div>
                    </div>

                    {/* Party Details Card */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Customer / Buyer */}
                      <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-black text-indigo-300 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-indigo-400" />
                            Customer / Buyer Details
                          </label>
                          {activeExtractedBill.customerId && (
                            <span className="text-[9px] font-bold bg-indigo-950 text-indigo-300 px-2 py-0.5 rounded border border-indigo-800">
                              ✓ Matched Master Party
                            </span>
                          )}
                        </div>

                        <div>
                          <input
                            type="text"
                            placeholder="Customer Name"
                            value={activeExtractedBill.customerName}
                            onChange={(e) =>
                              setActiveExtractedBill({ ...activeExtractedBill, customerName: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="GSTIN (e.g. 24AAAC...)"
                            value={activeExtractedBill.customerGstin || ''}
                            onChange={(e) =>
                              setActiveExtractedBill({ ...activeExtractedBill, customerGstin: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-200"
                          />
                          <input
                            type="text"
                            placeholder="City (e.g. Surat, Navsari)"
                            value={activeExtractedBill.customerCity || ''}
                            onChange={(e) =>
                              setActiveExtractedBill({ ...activeExtractedBill, customerCity: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200"
                          />
                        </div>
                      </div>

                      {/* Manufacturer / Supplier */}
                      <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                            <Building2 className="w-3.5 h-3.5 text-amber-400" />
                            Manufacturer / Supplier Details
                          </label>
                          {activeExtractedBill.manufacturerId && (
                            <span className="text-[9px] font-bold bg-amber-950 text-amber-300 px-2 py-0.5 rounded border border-amber-800">
                              ✓ Matched Supplier
                            </span>
                          )}
                        </div>

                        <div>
                          <input
                            type="text"
                            placeholder="Manufacturer Name"
                            value={activeExtractedBill.manufacturerName}
                            onChange={(e) =>
                              setActiveExtractedBill({ ...activeExtractedBill, manufacturerName: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-bold"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Supplier GSTIN"
                            value={activeExtractedBill.manufacturerGstin || ''}
                            onChange={(e) =>
                              setActiveExtractedBill({ ...activeExtractedBill, manufacturerGstin: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-200"
                          />
                          <input
                            type="text"
                            placeholder="Supplier City"
                            value={activeExtractedBill.manufacturerCity || ''}
                            onChange={(e) =>
                              setActiveExtractedBill({ ...activeExtractedBill, manufacturerCity: e.target.value })
                            }
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Transport & LR Logistics Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-950/60 border border-slate-800 rounded-2xl">
                      <div className="flex items-center gap-2">
                        <Truck className="w-4 h-4 text-indigo-400 shrink-0" />
                        <input
                          type="text"
                          placeholder="Transporter Name (e.g. Shreeji Roadways)"
                          value={activeExtractedBill.transportName || ''}
                          onChange={(e) =>
                            setActiveExtractedBill({ ...activeExtractedBill, transportName: e.target.value })
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-amber-400 shrink-0" />
                        <input
                          type="text"
                          placeholder="LR / Bilty Number (e.g. SR-9844)"
                          value={activeExtractedBill.lrNumber || ''}
                          onChange={(e) =>
                            setActiveExtractedBill({ ...activeExtractedBill, lrNumber: e.target.value })
                          }
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>

                    {/* Line Items Table */}
                    <div className="bg-slate-950/90 border border-slate-800 rounded-2xl overflow-hidden space-y-2">
                      <div className="p-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Package className="w-4 h-4 text-indigo-400" />
                          <h4 className="text-xs font-bold text-white">
                            Extracted Line Items ({activeExtractedBill.items.length})
                          </h4>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddLineItem}
                          className="px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/40 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Item
                        </button>
                      </div>

                      <div className="overflow-x-auto p-2">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="text-[10px] uppercase font-bold text-slate-400 border-b border-slate-800">
                              <th className="p-2">Item Description & Specs</th>
                              <th className="p-2 w-24">Buy Qty (Kg)</th>
                              <th className="p-2 w-24">Sell Qty (Pcs)</th>
                              <th className="p-2 w-24">Buy Rate</th>
                              <th className="p-2 w-24">Sell Rate</th>
                              <th className="p-2 w-28 text-right">Total (₹)</th>
                              <th className="p-2 w-8"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {activeExtractedBill.items.map((item, idx) => (
                              <tr key={item.id || idx} className="hover:bg-slate-900/50">
                                <td className="p-2">
                                  <input
                                    type="text"
                                    value={item.description}
                                    onChange={(e) => handleUpdateLineItem(idx, 'description', e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white font-semibold mb-1"
                                  />
                                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                                    <span>Size:</span>
                                    <input
                                      type="text"
                                      value={item.bagSize || ''}
                                      onChange={(e) => handleUpdateLineItem(idx, 'bagSize', e.target.value)}
                                      placeholder="16x24"
                                      className="w-16 bg-slate-900 border border-slate-800 rounded px-1 text-[10px] text-slate-200"
                                    />
                                    <span>Gauge:</span>
                                    <input
                                      type="text"
                                      value={item.micronGauge || ''}
                                      onChange={(e) => handleUpdateLineItem(idx, 'micronGauge', e.target.value)}
                                      placeholder="235M"
                                      className="w-16 bg-slate-900 border border-slate-800 rounded px-1 text-[10px] text-slate-200"
                                    />
                                  </div>
                                </td>

                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={item.buyQty}
                                    onChange={(e) => handleUpdateLineItem(idx, 'buyQty', Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white text-right"
                                  />
                                </td>

                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={item.sellQty}
                                    onChange={(e) => handleUpdateLineItem(idx, 'sellQty', Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-white text-right"
                                  />
                                </td>

                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={item.buyRate}
                                    onChange={(e) => handleUpdateLineItem(idx, 'buyRate', Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-amber-300 text-right"
                                  />
                                </td>

                                <td className="p-2">
                                  <input
                                    type="number"
                                    value={item.sellRate}
                                    onChange={(e) => handleUpdateLineItem(idx, 'sellRate', Number(e.target.value))}
                                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs font-mono text-emerald-300 text-right"
                                  />
                                </td>

                                <td className="p-2 text-right font-mono font-bold text-white">
                                  {formatCurrency(item.sellAmount)}
                                </td>

                                <td className="p-2 text-right">
                                  <button
                                    type="button"
                                    disabled={activeExtractedBill.items.length <= 1}
                                    onClick={() => handleRemoveLineItem(idx)}
                                    className="text-slate-500 hover:text-rose-400 p-1 disabled:opacity-30 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Financial Reconciliation Totals Summary */}
                    <div className="p-4 bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 border border-slate-800 rounded-2xl grid grid-cols-2 sm:grid-cols-4 gap-4">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Customer Subtotal</span>
                        <span className="text-sm font-black text-white font-mono">
                          {formatCurrency(activeExtractedBill.subtotalSale)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">GST Amount (18%)</span>
                        <span className="text-sm font-black text-indigo-300 font-mono">
                          {formatCurrency(activeExtractedBill.gstAmountSale)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Total Invoice Sale</span>
                        <span className="text-base font-black text-emerald-400 font-mono">
                          {formatCurrency(activeExtractedBill.totalSaleAmount)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase block">Est. Net Profit</span>
                        <span className="text-sm font-black text-amber-400 font-mono">
                          {formatCurrency(activeExtractedBill.netProfit)} ({activeExtractedBill.profitMarginPercent}%)
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 flex items-center justify-center p-8 text-center text-slate-400">
                    <p className="text-xs">Select a document from queue to inspect extracted values.</p>
                  </div>
                )}

                {/* Bottom Action Footer */}
                {activeExtractedBill && (
                  <div className="p-4 bg-slate-950 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2">
                      {onOpenInFullEditor && (
                        <button
                          type="button"
                          onClick={handleOpenActiveInEditor}
                          className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                          Open in Full Bill Editor
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleSaveActiveBill}
                        className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg shadow-emerald-900/30 flex items-center gap-2 transition-all cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        Save as Active Bill ({activeExtractedBill.billNumber})
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Embedded Document Camera Scanner */}
      <DocumentCameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCaptureAttachments={handleCaptureFromCamera}
        title="Snap Physical Receipt / Tax Invoice"
        targetName="Bill Camera OCR"
      />
    </div>
  );
};
