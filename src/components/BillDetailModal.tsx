import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { Bill, CustomerPayment, ManufacturerPayment, PaymentMode, BillQuickNote, PrintLogEntry, Party, OrderStatus, DocumentAttachment } from '../types';
import { formatCurrency, formatDate, isOverdue } from '../utils/formatters';
import { generateBillInvoicePdf, shareBillInvoicePdf, generatePaymentReceiptPdf } from '../utils/pdfGenerator';
import { getCustomerPrintPreference, saveCustomerPrintPreference } from '../utils/printPreferenceManager';
import { usePrintSettings, getGlobalBankDetails } from '../hooks/usePrintSettings';
import { notifyInvoicePrint } from './ChangesSavedToast';
import { recordOfflineAction } from './OfflineSyncManager';
import { recordAuditLog } from '../utils/auditLogger';
import { A5PrintInvoiceModal } from './A5PrintInvoiceModal';
import { EmailInvoiceModal } from './EmailInvoiceModal';
import { PaymentHistoryTimeline } from './PaymentHistoryTimeline';
import { PaymentQRModal } from './PaymentQRModal';
import { DocumentCameraModal } from './DocumentCameraModal';
import {
  X,
  Building2,
  QrCode,
  CheckCircle,
  Plus,
  ArrowRight,
  Printer,
  IndianRupee,
  TrendingUp,
  FileText,
  Truck,
  Copy,
  CopyPlus,
  Check,
  Send,
  RefreshCw,
  Wallet,
  Pencil,
  Calendar,
  AlertTriangle,
  AlertCircle,
  History,
  Clock,
  MessageSquare,
  ExternalLink,
  Share2,
  Link,
  CreditCard,
  Phone,
  Mail,
  Activity,
  User,
  UserCheck,
  ShieldCheck,
  FileCheck,
  Filter,
  StickyNote,
  Trash2,
  Pin,
  Tag,
  ReceiptText,
  FileBox,
  Sliders,
  Search,
  Download,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Zap,
  HelpCircle,
  Info,
  Edit3,
  Eye,
  GitCommit,
  Camera,
  Paperclip,
  RotateCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronLeft,
  Sparkles,
} from 'lucide-react';

interface Props {
  bill: Bill | null;
  parties?: Party[];
  onClose: () => void;
  onAddCustomerPayment: (billId: string, payment: Omit<CustomerPayment, 'id'>) => void;
  onAddManufacturerPayment: (billId: string, payment: Omit<ManufacturerPayment, 'id'>) => void;
  onEditBill?: (bill: Bill) => void;
  onDuplicateBill?: (bill: Bill) => void;
  onDeleteBill?: (billId: string) => void;
  onUpdateBill?: (updatedBill: Bill) => void;
  onUpdateParty?: (updatedParty: Party) => void;
  onViewCustomerHistory?: (customerId: string) => void;
  autoPrintTrigger?: number;
}

export const BillDetailModal: React.FC<Props> = ({
  bill,
  parties = [],
  onClose,
  onAddCustomerPayment,
  onAddManufacturerPayment,
  onEditBill,
  onDuplicateBill,
  onDeleteBill,
  onUpdateBill,
  onUpdateParty,
  onViewCustomerHistory,
  autoPrintTrigger,
}) => {
  const [showCustPaymentForm, setShowCustPaymentForm] = useState(false);
  const [showMfgPaymentForm, setShowMfgPaymentForm] = useState(false);
  const [isA5PrintOpen, setIsA5PrintOpen] = useState(false);
  const [isScanModalOpen, setIsScanModalOpen] = useState(false);
  const [viewingAttachment, setViewingAttachment] = useState<DocumentAttachment | null>(null);
  const [attachmentZoomLevel, setAttachmentZoomLevel] = useState<number>(1);
  const [attachmentRotation, setAttachmentRotation] = useState<number>(0);
  const [showStatusHelpModal, setShowStatusHelpModal] = useState(false);
  const [showPaymentQRModal, setShowPaymentQRModal] = useState(false);
  const [showDynamicUpiQrPopover, setShowDynamicUpiQrPopover] = useState(false);
  const [showLegendBox, setShowLegendBox] = useState(false);
  const [showWorkflowTimeline, setShowWorkflowTimeline] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showAuditTrailModal, setShowAuditTrailModal] = useState(false);
  const [copiedBillNumber, setCopiedBillNumber] = useState(false);
  const [copiedBillData, setCopiedBillData] = useState(false);
  const [copiedWaSummary, setCopiedWaSummary] = useState(false);
  const [isPrintPreviewMode, setIsPrintPreviewMode] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [isSharingPdf, setIsSharingPdf] = useState(false);
  const [sharePdfSuccessToast, setSharePdfSuccessToast] = useState(false);
  const [isGeneratingPaymentLink, setIsGeneratingPaymentLink] = useState(false);
  const [copiedPaymentLinkToast, setCopiedPaymentLinkToast] = useState(false);
  const [generatedPaymentUrl, setGeneratedPaymentUrl] = useState<string | null>(null);
  const [itemSearchQuery, setItemSearchQuery] = useState('');
  const [paymentHistoryFilter, setPaymentHistoryFilter] = useState<'all' | 'customer' | 'manufacturer'>('all');

  const customerParty = useMemo(() => {
    if (!bill) return undefined;
    return parties?.find(
      (p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()
    );
  }, [bill, parties]);

  const combinedPaymentsList = useMemo(() => {
    if (!bill) return [];
    const custList = (bill.customerPayments || []).map((p) => ({
      ...p,
      type: 'customer' as const,
      partyName: bill.customerName,
    }));
    const mfgList = (bill.manufacturerPayments || []).map((p) => ({
      ...p,
      type: 'manufacturer' as const,
      partyName: bill.manufacturerName,
    }));

    let combined = [];
    if (paymentHistoryFilter === 'all') {
      combined = [...custList, ...mfgList];
    } else if (paymentHistoryFilter === 'customer') {
      combined = custList;
    } else {
      combined = mfgList;
    }

    return combined.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [bill, paymentHistoryFilter]);

  const filteredItems = useMemo(() => {
    if (!bill?.items) return [];
    if (!itemSearchQuery.trim()) return bill.items;
    const q = itemSearchQuery.toLowerCase().trim();
    return bill.items.filter((item) => {
      const desc = (item.description || '').toLowerCase();
      const bagSize = (item.bagSize || '').toLowerCase();
      const micron = (item.micronGauge || '').toLowerCase();
      const mat = (item.materialType || '').toLowerCase();
      const dye = (item.dyeCode || '').toLowerCase();
      const width = (item.bagWidthInches || '').toString();
      const length = (item.bagLengthInches || '').toString();
      const sizeStr = `${width}x${length}`.toLowerCase();

      return desc.includes(q) || bagSize.includes(q) || micron.includes(q) || mat.includes(q) || dye.includes(q) || sizeStr.includes(q);
    });
  }, [bill?.items, itemSearchQuery]);

  const handleCopyBillNumber = async () => {
    if (!bill?.billNumber) return;
    try {
      await navigator.clipboard.writeText(bill.billNumber);
      setCopiedBillNumber(true);
      setTimeout(() => setCopiedBillNumber(false), 2000);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = bill.billNumber;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopiedBillNumber(true);
      setTimeout(() => setCopiedBillNumber(false), 2000);
    }
  };

  const handleCopyBillData = async () => {
    if (!bill) return;

    const itemsList = bill.items && bill.items.length > 0
      ? bill.items.map((item, i) => `${i + 1}. ${item.description || item.productName || 'Item'} - ${item.quantity} ${item.unit || 'pcs'} @ ${formatCurrency(item.rate)} = ${formatCurrency(item.amount)}`).join('\n')
      : 'No items listed';

    const textSummary = `📋 BILL SUMMARY: #${bill.billNumber}
----------------------------------
Customer: ${bill.customerName}${bill.customerPhone ? ` (${bill.customerPhone})` : ''}
Date: ${formatDate(bill.billDate)}
Status: Order (${(bill.orderStatus || 'pending').toUpperCase()}) | Payment (${(bill.paymentStatus || 'unpaid').toUpperCase()})
----------------------------------
ITEMS:
${itemsList}
----------------------------------
Subtotal: ${formatCurrency(bill.subTotal || 0)}
${bill.taxAmount ? `Tax: ${formatCurrency(bill.taxAmount)}\n` : ''}${bill.discount ? `Discount: ${formatCurrency(bill.discount)}\n` : ''}Grand Total: ${formatCurrency(bill.grandTotal || 0)}
Paid: ${formatCurrency(bill.paidAmount || 0)}
Balance Due: ${formatCurrency(bill.balanceAmount || ((bill.grandTotal || 0) - (bill.paidAmount || 0)))}
----------------------------------`;

    try {
      await navigator.clipboard.writeText(textSummary);
      setCopiedBillData(true);
      setTimeout(() => setCopiedBillData(false), 2000);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = textSummary;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setCopiedBillData(true);
      setTimeout(() => setCopiedBillData(false), 2000);
    }
  };

  const handleViewCustomerHistory = () => {
    if (!bill) return;
    const customer = parties?.find(
      (p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()
    );
    const targetId = customer?.id || bill.customerId || '';
    if (onViewCustomerHistory) {
      onViewCustomerHistory(targetId);
    }
    onClose();
  };

  const handleShareEmail = () => {
    if (!bill) return;
    const customer = parties?.find(
      (p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()
    );
    const recipientEmail = customer?.email || '';

    const subject = `Invoice #${bill.billNumber} Details - ${bill.customerName}`;

    const itemsList = (bill.items || [])
      .map(
        (item, i) =>
          `${i + 1}. ${item.description || item.productName || 'Item'} - Qty: ${item.quantity} ${item.unit || 'pcs'} @ ${formatCurrency(item.rate)} = ${formatCurrency(item.amount)}`
      )
      .join('\n');

    const body = `Dear ${bill.customerName},

Please find the details for Invoice #${bill.billNumber} below:

• Invoice Number: #${bill.billNumber}
• Customer Name: ${bill.customerName}
• Invoice Date: ${formatDate(bill.date)}
• Payment Due Date: ${formatDate(bill.dueDate)}
• Order Status: ${bill.orderStatus.toUpperCase()}

--- ITEMS SUMMARY ---
${itemsList || 'No items listed'}

--- FINANCIAL SUMMARY ---
• Subtotal: ${formatCurrency(bill.subtotalSale || 0)}
• Tax (GST): ${formatCurrency(bill.gstAmountSale || 0)}
• Total Amount: ${formatCurrency(bill.totalSaleAmount || 0)}
• Amount Paid: ${formatCurrency(bill.customerPaidAmount || 0)}
• Outstanding Balance Due: ${formatCurrency(bill.customerBalanceDue || 0)}

Thank you for your business!
${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'} Management`;

    const mailtoUrl = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoUrl;
  };

  const handleSharePdf = async () => {
    if (!bill) return;
    setIsSharingPdf(true);
    try {
      const customer = parties?.find(
        (p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()
      );
      await shareBillInvoicePdf(bill, customer || undefined);
      setSharePdfSuccessToast(true);
      setTimeout(() => setSharePdfSuccessToast(false), 3000);
    } catch (err) {
      console.error('Share PDF failed:', err);
    } finally {
      setIsSharingPdf(false);
    }
  };

  const handleGeneratePaymentLink = async () => {
    if (!bill) return;
    setIsGeneratingPaymentLink(true);

    const amountToPay = bill.customerBalanceDue !== undefined && bill.customerBalanceDue > 0
      ? bill.customerBalanceDue
      : bill.totalSaleAmount;

    const configuredBank = getGlobalBankDetails();
    const upiVpa = (upiVpaInput || configuredBank.upiId || '').trim();
    const payeeName = (payeeNameInput || configuredBank.accountHolderName || localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP').trim();
    const note = `Invoice #${bill.billNumber} Payment`;

    const paymentUrl = `upi://pay?pa=${encodeURIComponent(upiVpa)}&pn=${encodeURIComponent(
      payeeName
    )}&am=${amountToPay.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(paymentUrl);
      }
      setGeneratedPaymentUrl(paymentUrl);
      setCopiedPaymentLinkToast(true);
      setTimeout(() => setCopiedPaymentLinkToast(false), 3500);
    } catch (err) {
      console.error('Failed to copy payment link to clipboard:', err);
    } finally {
      setIsGeneratingPaymentLink(false);
    }
  };

  const matchedCustomerParty = useMemo(() => {
    if (!bill) return null;
    return parties?.find(
      (p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()
    );
  }, [bill, parties]);

  const customerPhoneNumber = (
    bill?.customerWhatsapp ||
    bill?.customerPhone ||
    matchedCustomerParty?.whatsapp ||
    matchedCustomerParty?.phone ||
    matchedCustomerParty?.mobile ||
    ''
  ).trim();

  const cleanedPhoneDigits = customerPhoneNumber.replace(/\D/g, '');
  const hasValidCustomerPhone = cleanedPhoneDigits.length >= 10;

  const handleShareWhatsAppDirect = () => {
    if (!bill) return;
    const portalUrl = `${window.location.origin}/#bill-${encodeURIComponent(bill.billNumber)}`;
    const totalFormatted = formatCurrency(bill.totalSaleAmount || 0);
    const balanceFormatted = bill.customerBalanceDue !== undefined && bill.customerBalanceDue > 0
      ? formatCurrency(bill.customerBalanceDue)
      : null;

    const messageText =
      `Hello ${bill.customerName},\n\n` +
      `Here are the details for your bill:\n` +
      `• Bill Number: #${bill.billNumber}\n` +
      `• Total Amount: ${totalFormatted}\n` +
      (balanceFormatted ? `• Balance Due: ${balanceFormatted}\n` : '') +
      `\nView your bill here: ${portalUrl}\n\n` +
      `Thank you for your business!`;

    let phone = cleanedPhoneDigits;
    if (phone.length === 10) {
      phone = '91' + phone;
    }

    const waLink = phone
      ? `https://api.whatsapp.com/send?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(messageText)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;

    window.open(waLink, '_blank', 'noopener,noreferrer');
  };

  const daysOverdue = useMemo(() => {
    if (!bill || !bill.dueDate || (bill.customerBalanceDue !== undefined && bill.customerBalanceDue <= 0)) return 0;
    const dueDateObj = new Date(bill.dueDate);
    if (isNaN(dueDateObj.getTime())) return 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const due = new Date(dueDateObj);
    due.setHours(0, 0, 0, 0);

    const diffMs = today.getTime() - due.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  }, [bill?.dueDate, bill?.customerBalanceDue]);

  // Header Quick Edit Mode State & Handlers
  const [isQuickEditing, setIsQuickEditing] = useState(false);
  const [quickEditBillNumber, setQuickEditBillNumber] = useState('');
  const [quickEditCustomerName, setQuickEditCustomerName] = useState('');
  const [quickEditDate, setQuickEditDate] = useState('');
  const [quickEditDueDate, setQuickEditDueDate] = useState('');
  const [quickEditSavedToast, setQuickEditSavedToast] = useState(false);

  const toInputDateFormat = (dateStr?: string) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr.slice(0, 10);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleUpdateDueDate = (newDueDateStr: string) => {
    if (!bill || !newDueDateStr) return;

    const currentFormatted = toInputDateFormat(bill.dueDate);
    if (currentFormatted === newDueDateStr) return;

    const timestamp = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const newAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp,
      user: 'Admin',
      action: 'Payment Due Date Updated',
      changes: `Payment Due Date updated from "${bill.dueDate}" to "${newDueDateStr}"`,
    };

    const updatedBill: Bill = {
      ...bill,
      dueDate: newDueDateStr,
      auditTrail: [newAuditLog, ...(bill.auditTrail || [])],
    };

    if (onUpdateBill) {
      onUpdateBill(updatedBill);
    } else if (onEditBill) {
      onEditBill(updatedBill);
    }

    setQuickEditSavedToast(true);
    setTimeout(() => setQuickEditSavedToast(false), 2500);
  };

  const handleToggleQuickEdit = () => {
    if (!bill) return;
    if (!isQuickEditing) {
      setQuickEditBillNumber(bill.billNumber || '');
      setQuickEditCustomerName(bill.customerName || '');
      setQuickEditDate(toInputDateFormat(bill.date));
      setQuickEditDueDate(toInputDateFormat(bill.dueDate));
      setIsQuickEditing(true);
    } else {
      setIsQuickEditing(false);
    }
  };

  const handleSaveQuickEdit = () => {
    if (!bill) return;

    const timestamp = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const changesList: string[] = [];
    if (quickEditBillNumber && quickEditBillNumber !== bill.billNumber) {
      changesList.push(`Bill Number: "${bill.billNumber}" ➔ "${quickEditBillNumber}"`);
    }
    if (quickEditCustomerName && quickEditCustomerName !== bill.customerName) {
      changesList.push(`Customer: "${bill.customerName}" ➔ "${quickEditCustomerName}"`);
    }
    if (quickEditDate && quickEditDate !== toInputDateFormat(bill.date)) {
      changesList.push(`Date: "${bill.date}" ➔ "${quickEditDate}"`);
    }
    if (quickEditDueDate && quickEditDueDate !== toInputDateFormat(bill.dueDate)) {
      changesList.push(`Due Date: "${bill.dueDate}" ➔ "${quickEditDueDate}"`);
    }

    if (changesList.length === 0) {
      setIsQuickEditing(false);
      return;
    }

    const newAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp,
      user: 'Admin',
      action: 'Quick Edit Header Updated',
      changes: `Updated via Header Quick Edit: ${changesList.join(', ')}`,
    };

    const updatedBill: Bill = {
      ...bill,
      billNumber: quickEditBillNumber || bill.billNumber,
      customerName: quickEditCustomerName || bill.customerName,
      date: quickEditDate || bill.date,
      dueDate: quickEditDueDate || bill.dueDate,
      auditTrail: [newAuditLog, ...(bill.auditTrail || [])],
    };

    if (onUpdateBill) {
      onUpdateBill(updatedBill);
    } else if (onEditBill) {
      onEditBill(updatedBill);
    }

    setIsQuickEditing(false);
    setQuickEditSavedToast(true);
    setTimeout(() => setQuickEditSavedToast(false), 2500);
  };

  // Global & Per-Customer Print Preference state & handlers
  const { paperSize, defaultPaperSize } = usePrintSettings();
  const [customerPrintPreference, setCustomerPrintPreference] = useState<'A4' | 'A5'>(() => {
    if (!bill) return paperSize || defaultPaperSize;
    return getCustomerPrintPreference(bill.customerId, bill.customerName);
  });
  const [prefSaveStatus, setPrefSaveStatus] = useState<string | null>(null);

  const effectivePaperSize = customerPrintPreference || paperSize || defaultPaperSize;
  const printContainerClass = effectivePaperSize === 'A5' ? 'printable-a5' : 'printable-a4';

  useEffect(() => {
    if (bill) {
      const pref = getCustomerPrintPreference(bill.customerId, bill.customerName);
      setCustomerPrintPreference(pref);
    }
  }, [bill?.customerId, bill?.customerName, defaultPaperSize]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isPrintPreviewMode) {
        e.preventDefault();
        e.stopPropagation();
        setIsPrintPreviewMode(false);
      } else if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsPrintPreviewMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPrintPreviewMode]);

  const handleSetCustomerPrintPreference = (format: 'A4' | 'A5') => {
    if (!bill) return;
    setCustomerPrintPreference(format);
    saveCustomerPrintPreference(bill.customerId, bill.customerName, format);

    if (onUpdateParty && parties) {
      const party = parties.find(
        (p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()
      );
      if (party) {
        onUpdateParty({ ...party, defaultPrintFormat: format });
      }
    }

    setPrefSaveStatus(`Default print format for ${bill.customerName} set to ${format}!`);
    setTimeout(() => setPrefSaveStatus(null), 3000);
  };
  const [copiedEwayJson, setCopiedEwayJson] = useState(false);
  const [showEwayModal, setShowEwayModal] = useState(false);

  // Simplified Print Receipt state
  const [showPrintReceiptModal, setShowPrintReceiptModal] = useState(false);
  const [receiptLayout, setReceiptLayout] = useState<'standard' | 'thermal'>('standard');

  // Order Status Quick Update State & Configurations
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);

  const orderStatusConfigs: Record<
    OrderStatus,
    {
      label: string;
      badgeClass: string;
      dotClass: string;
      icon: React.ReactNode;
      description: string;
    }
  > = {
    pending: {
      label: 'Pending',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200',
      dotClass: 'bg-amber-500',
      icon: <Clock className="w-3.5 h-3.5 text-amber-700" />,
      description: 'Queued for design or dye approval',
    },
    in_production: {
      label: 'In Production',
      badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-300 hover:bg-indigo-200',
      dotClass: 'bg-indigo-500',
      icon: <Activity className="w-3.5 h-3.5 text-indigo-700" />,
      description: 'Factory manufacturing underway',
    },
    dispatched: {
      label: 'Dispatched',
      badgeClass: 'bg-purple-100 text-purple-900 border-purple-300 hover:bg-purple-200',
      dotClass: 'bg-purple-500',
      icon: <Truck className="w-3.5 h-3.5 text-purple-700" />,
      description: 'Handed to transporter with bilty',
    },
    delivered: {
      label: 'Delivered',
      badgeClass: 'bg-blue-100 text-blue-900 border-blue-300 hover:bg-blue-200',
      dotClass: 'bg-blue-500',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" />,
      description: 'Delivered to customer premises',
    },
    completed: {
      label: 'Completed',
      badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200',
      dotClass: 'bg-emerald-500',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />,
      description: 'Order & payment fully settled',
    },
    cancelled: {
      label: 'Cancelled',
      badgeClass: 'bg-rose-100 text-rose-900 border-rose-300 hover:bg-rose-200',
      dotClass: 'bg-rose-500',
      icon: <XCircle className="w-3.5 h-3.5 text-rose-700" />,
      description: 'Order voided or cancelled',
    },
  };

  const handleUpdateOrderStatus = (newStatus: OrderStatus) => {
    if (!bill || bill.orderStatus === newStatus) {
      setShowStatusDropdown(false);
      return;
    }

    const oldStatus = bill.orderStatus;
    const timestamp = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const newAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp,
      user: 'Admin',
      action: 'Order Status Updated',
      changes: `Updated order status from "${oldStatus.toUpperCase().replace('_', ' ')}" to "${newStatus.toUpperCase().replace('_', ' ')}"`,
    };

    const updatedBill: Bill = {
      ...bill,
      orderStatus: newStatus,
      auditTrail: [newAuditLog, ...(bill.auditTrail || [])],
    };

    if (onUpdateBill) {
      onUpdateBill(updatedBill);
    } else if (onEditBill) {
      onEditBill(updatedBill);
    }

    setShowStatusDropdown(false);
  };

  // WhatsApp Business API Modal fields
  const [showWaModal, setShowWaModal] = useState(false);
  const [waPhoneInput, setWaPhoneInput] = useState('');
  const [copiedWaMsg, setCopiedWaMsg] = useState(false);
  const [copiedWaLink, setCopiedWaLink] = useState(false);

  // UPI Payment Link Generator State
  const [showPaymentLinkModal, setShowPaymentLinkModal] = useState(false);
  const [upiVpaInput, setUpiVpaInput] = useState(() => {
    return localStorage.getItem('jainam_upi_vpa') || getGlobalBankDetails().upiId || '';
  });
  const [payeeNameInput, setPayeeNameInput] = useState(() => {
    return localStorage.getItem('jainam_payee_name') || localStorage.getItem('jainam_company_header_title') || 'Jainam ERP';
  });
  const [copiedUpiDeepLink, setCopiedUpiDeepLink] = useState(false);
  const [copiedPaymentWaMsg, setCopiedPaymentWaMsg] = useState(false);
  const [paymentWaPhone, setPaymentWaPhone] = useState('');

  // Quick Pay Modal State & Handlers
  const [showQuickPayModal, setShowQuickPayModal] = useState(false);
  const [quickPayAmount, setQuickPayAmount] = useState('');
  const [quickPayMode, setQuickPayMode] = useState<PaymentMode>('bank_transfer');
  const [quickPayRef, setQuickPayRef] = useState('');
  const [quickPayDate, setQuickPayDate] = useState(new Date().toISOString().split('T')[0]);
  const [quickPayAutoMfg, setQuickPayAutoMfg] = useState(false);

  const handleOpenQuickPay = () => {
    if (!bill) return;
    setQuickPayAmount(bill.customerBalanceDue > 0 ? bill.customerBalanceDue.toString() : '');
    setQuickPayMode('bank_transfer');
    setQuickPayRef('');
    setQuickPayDate(new Date().toISOString().split('T')[0]);
    setQuickPayAutoMfg(false);
    setShowQuickPayModal(true);
  };

  const triggerSuccessConfetti = () => {
    try {
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6'],
        disableForReducedMotion: true,
      });
    } catch (e) {
      // Fallback if canvas is not available
    }
  };

  const handleQuickPaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bill) return;
    const amt = parseFloat(quickPayAmount) || 0;
    if (amt <= 0) return;

    const isFullyPaying = amt >= bill.customerBalanceDue - 0.5;

    // Record Customer Payment
    onAddCustomerPayment(bill.id, {
      date: quickPayDate || new Date().toISOString().split('T')[0],
      amount: amt,
      mode: quickPayMode,
      referenceNo: quickPayRef,
    });

    // Auto-Settle Manufacturer PO if enabled and mfg balance remains
    if (quickPayAutoMfg && bill.manufacturerBalanceDue > 0) {
      onAddManufacturerPayment(bill.id, {
        date: quickPayDate || new Date().toISOString().split('T')[0],
        amount: Math.min(amt, bill.manufacturerBalanceDue),
        mode: 'bank_transfer',
        referenceNo: quickPayRef ? `Contra-${quickPayRef}` : 'Contra-AutoSettle',
      });
    }

    if (isFullyPaying) {
      triggerSuccessConfetti();
    }

    setShowQuickPayModal(false);
  };

  // Audit Trail & History Tab State
  const [activeTab, setActiveTab] = useState<'details' | 'history'>('details');
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [copiedHistoryText, setCopiedHistoryText] = useState(false);
  const [auditFilter, setAuditFilter] = useState<'all' | 'payments' | 'edits' | 'status' | 'dispatch'>('all');

  // Print Log state & handlers
  const [printLogs, setPrintLogs] = useState<PrintLogEntry[]>(() => {
    if (bill?.printLogs && bill.printLogs.length > 0) {
      return bill.printLogs;
    }
    if (bill?.id) {
      try {
        const saved = localStorage.getItem(`jpack_bill_print_logs_${bill.id}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch (e) {
        // silent
      }
    }
    return [];
  });

  useEffect(() => {
    if (bill) {
      if (bill.printLogs && bill.printLogs.length > 0) {
        setPrintLogs(bill.printLogs);
      } else if (bill.id) {
        try {
          const saved = localStorage.getItem(`jpack_bill_print_logs_${bill.id}`);
          if (saved) {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed)) {
              setPrintLogs(parsed);
              return;
            }
          }
        } catch (e) {
          // silent
        }
        setPrintLogs([]);
      }
    }
  }, [bill?.id, bill?.printLogs]);

  const handleRecordPrintLog = (format: 'A4' | 'A5', user: string = 'Admin') => {
    if (!bill) return;

    const timestamp = new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const newLog: PrintLogEntry = {
      id: `print-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp,
      format,
      printedBy: user,
    };

    const updatedLogs = [newLog, ...printLogs];
    setPrintLogs(updatedLogs);

    try {
      localStorage.setItem(`jpack_bill_print_logs_${bill.id}`, JSON.stringify(updatedLogs));
    } catch (e) {
      console.error('Error saving print logs to localStorage', e);
    }

    const isDuplicate = updatedLogs.length > 1;
    const auditAction = isDuplicate ? `Duplicate Invoice Printed (${format})` : `Invoice Printed (${format})`;
    const auditChanges = `Invoice #${bill.billNumber} printed in ${format} format by ${user}.${isDuplicate ? ` Warning: This is print #${updatedLogs.length} for this bill.` : ''}`;

    const newAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp,
      user,
      action: auditAction,
      changes: auditChanges,
    };

    const updatedBill: Bill = {
      ...bill,
      printLogs: updatedLogs,
      auditTrail: [newAuditLog, ...(bill.auditTrail || [])],
    };

    if (onUpdateBill) {
      onUpdateBill(updatedBill);
    } else if (onEditBill) {
      onEditBill(updatedBill);
    }
  };

  const handleClearPrintLogs = () => {
    if (!bill) return;
    if (!window.confirm('Are you sure you want to reset the print log history for this invoice?')) return;

    setPrintLogs([]);
    try {
      localStorage.removeItem(`jpack_bill_print_logs_${bill.id}`);
    } catch (e) {
      // silent
    }

    const timestamp = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const newAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp,
      user: 'Admin',
      action: 'Print History Reset',
      changes: 'Cleared print history log entries for this invoice',
    };

    const updatedBill: Bill = {
      ...bill,
      printLogs: [],
      auditTrail: [newAuditLog, ...(bill.auditTrail || [])],
    };

    if (onUpdateBill) {
      onUpdateBill(updatedBill);
    } else if (onEditBill) {
      onEditBill(updatedBill);
    }
  };

  const last3PrintLogs = React.useMemo(() => printLogs.slice(0, 3), [printLogs]);

  // Quick Notes state & handlers
  const [newNoteText, setNewNoteText] = useState('');
  const [newNoteAuthor, setNewNoteAuthor] = useState('Admin');
  const [copiedNoteId, setCopiedNoteId] = useState<string | null>(null);

  const handleAddQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bill || !newNoteText.trim()) return;

    const timestamp = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const newNote: BillQuickNote = {
      id: `note-${Date.now()}`,
      text: newNoteText.trim(),
      createdAt: timestamp,
      author: newNoteAuthor || 'Admin',
    };

    const currentNotes = bill.quickNotes || [];
    const updatedQuickNotes = [newNote, ...currentNotes];

    const newAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp,
      user: newNoteAuthor || 'Admin',
      action: 'Quick Note Added',
      changes: `Added memo: "${newNoteText.trim().substring(0, 45)}${newNoteText.length > 45 ? '...' : ''}"`,
    };

    const updatedBill: Bill = {
      ...bill,
      quickNotes: updatedQuickNotes,
      auditTrail: [newAuditLog, ...(bill.auditTrail || [])],
    };

    if (onUpdateBill) {
      onUpdateBill(updatedBill);
    } else if (onEditBill) {
      onEditBill(updatedBill);
    }
    setNewNoteText('');
  };

  const handleDeleteQuickNote = (noteId: string) => {
    if (!bill) return;
    const currentNotes = bill.quickNotes || [];
    const updatedQuickNotes = currentNotes.filter((n) => n.id !== noteId);

    const timestamp = new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const newAuditLog = {
      id: `audit-${Date.now()}`,
      timestamp,
      user: 'Admin',
      action: 'Quick Note Deleted',
      changes: `Removed memo note`,
    };

    const updatedBill: Bill = {
      ...bill,
      quickNotes: updatedQuickNotes,
      auditTrail: [newAuditLog, ...(bill.auditTrail || [])],
    };

    if (onUpdateBill) {
      onUpdateBill(updatedBill);
    } else if (onEditBill) {
      onEditBill(updatedBill);
    }
  };

  const handleCopyNoteText = (noteId: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNoteId(noteId);
    setTimeout(() => setCopiedNoteId(null), 2000);
  };

  useEffect(() => {
    if (bill) {
      setWaPhoneInput(bill.customerWhatsapp || '');
    }
  }, [bill]);

  // Computed Chronological Audit Trail & Activity Logs
  const auditLogsList = React.useMemo(() => {
    if (!bill) return [];

    const items: {
      id: string;
      timestamp: string;
      user?: string;
      action: string;
      changes?: string;
      category: 'creation' | 'payment' | 'edit' | 'status' | 'dispatch';
    }[] = [];

    // 1. Explicit auditTrail array on bill
    if (bill.auditTrail && bill.auditTrail.length > 0) {
      bill.auditTrail.forEach((log) => {
        let category: 'creation' | 'payment' | 'edit' | 'status' | 'dispatch' = 'edit';
        const act = log.action.toLowerCase();
        if (act.includes('create') || act.includes('generated')) category = 'creation';
        else if (act.includes('payment') || act.includes('received') || act.includes('settled')) category = 'payment';
        else if (act.includes('dispatch') || act.includes('transport') || act.includes('bilty')) category = 'dispatch';
        else if (act.includes('status')) category = 'status';

        items.push({
          id: log.id || `at-${Math.random()}`,
          timestamp: log.timestamp || formatDate(bill.date),
          user: log.user || 'System Admin',
          action: log.action,
          changes: log.changes || '',
          category,
        });
      });
    } else {
      // Default Initial Creation entry
      items.push({
        id: 'init-creation',
        timestamp: `${formatDate(bill.date)} (Created)`,
        user: 'Billing Executive',
        action: 'Invoice Created',
        changes: `Invoice #${bill.billNumber} created for ${bill.customerName} with ${bill.items.length} line item(s). Total billed: ${formatCurrency(bill.totalSaleAmount)}.`,
        category: 'creation',
      });
    }

    // 2. Include Customer Payments
    bill.customerPayments?.forEach((cp) => {
      const isAlreadyInLog = items.some(
        (it) => (it.changes && it.changes.includes(cp.id)) || (cp.referenceNo && it.action.includes(cp.referenceNo))
      );
      if (!isAlreadyInLog) {
        items.push({
          id: `cp-${cp.id}`,
          timestamp: `${formatDate(cp.date)}`,
          user: 'Accounts Exec',
          action: 'Customer Payment Received',
          changes: `Received ${formatCurrency(cp.amount)} via ${cp.mode.replace('_', ' ').toUpperCase()}${cp.referenceNo ? ` (Ref/UTR: ${cp.referenceNo})` : ''}${cp.notes ? ` — ${cp.notes}` : ''}`,
          category: 'payment',
        });
      }
    });

    // 3. Include Manufacturer Payments
    bill.manufacturerPayments?.forEach((mp) => {
      const isAlreadyInLog = items.some(
        (it) => (it.changes && it.changes.includes(mp.id)) || (mp.referenceNo && it.action.includes(mp.referenceNo))
      );
      if (!isAlreadyInLog) {
        items.push({
          id: `mp-${mp.id}`,
          timestamp: `${formatDate(mp.date)}`,
          user: 'Accounts Exec',
          action: 'Manufacturer Payment Settled',
          changes: `Paid ${formatCurrency(mp.amount)} to ${bill.manufacturerName} via ${mp.mode.replace('_', ' ').toUpperCase()}${mp.referenceNo ? ` (Ref: ${mp.referenceNo})` : ''}`,
          category: 'payment',
        });
      }
    });

    return items;
  }, [bill]);

  const filteredAuditLogs = auditLogsList.filter((item) => {
    if (auditFilter === 'payments') return item.category === 'payment';
    if (auditFilter === 'edits') return item.category === 'edit' || item.category === 'creation';
    if (auditFilter === 'status') return item.category === 'status';
    if (auditFilter === 'dispatch') return item.category === 'dispatch';
    return true;
  });

  const searchedHistoryLogs = React.useMemo(() => {
    let logs = filteredAuditLogs;
    if (historySearchQuery.trim()) {
      const q = historySearchQuery.toLowerCase().trim();
      logs = logs.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          (l.changes && l.changes.toLowerCase().includes(q)) ||
          (l.user && l.user.toLowerCase().includes(q)) ||
          l.timestamp.toLowerCase().includes(q)
      );
    }
    return logs;
  }, [filteredAuditLogs, historySearchQuery]);

  // Helper function to extract structured field diffs (Original Value vs New Value) from audit log change text
  const parseDiffFromChangeText = (changesText: string, actionText: string = '') => {
    if (!changesText) {
      return [{
        fieldName: actionText || 'Action Recorded',
        oldValue: 'Initial State',
        newValue: 'Successfully Executed',
      }];
    }

    const results: { fieldName: string; oldValue: string; newValue: string }[] = [];

    // Split by bullet point •, semicolon, or newline to separate multiple diff statements
    const rawSegments = changesText
      .split(/•|;|\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const seg of rawSegments) {
      // 1. Arrow pattern: "Field: Old ➔ New" or "Field changed: Old → New"
      const arrowRegex = /^(?:Updated via [^:]+:\s*)?([^:"]+?)(?:\s+changed)?:\s*["']?([^"'\n→➔\-]+?)["']?\s*(?:→|➔|->)\s*["']?([^"'\n]+?)["']?$/i;
      const arrowMatch = seg.match(arrowRegex);
      if (arrowMatch) {
        results.push({
          fieldName: arrowMatch[1].replace(/Updated via Header Quick Edit:/gi, '').trim(),
          oldValue: arrowMatch[2].trim(),
          newValue: arrowMatch[3].trim(),
        });
        continue;
      }

      // 2. "from X to Y" pattern: "Field updated from X to Y"
      const fromToRegex = /(?:updated|changed|modified)?\s*([a-zA-Z0-9\s#]+?)\s+from\s+["']?([^"']+)["']?\s+to\s+["']?([^"']+)["']?/i;
      const fromToMatch = seg.match(fromToRegex);
      if (fromToMatch) {
        results.push({
          fieldName: fromToMatch[1].replace(/updated|changed|modified/gi, '').trim() || 'Record Value',
          oldValue: fromToMatch[2].trim(),
          newValue: fromToMatch[3].trim(),
        });
        continue;
      }

      // 3. Payment Received or Paid pattern
      const paymentRegex = /(Received|Paid)\s+(₹?[\d,]+(?:\.\d+)?)\s*(?:via\s+([A-Za-z\s_]+))?/i;
      const paymentMatch = seg.match(paymentRegex);
      if (paymentMatch) {
        results.push({
          fieldName: paymentMatch[1] === 'Received' ? 'Customer Payment' : 'Manufacturer Payment',
          oldValue: 'Unsettled / Pending Balance',
          newValue: `${paymentMatch[1]} ${paymentMatch[2]}${paymentMatch[3] ? ` via ${paymentMatch[3].trim().toUpperCase()}` : ''}`,
        });
        continue;
      }

      // 4. Item Added/Modified pattern e.g. Item "Poly Bag": Sell Rate: ₹10 → ₹12
      const itemRegex = /Item\s+["']([^"']+)["']:\s*([^→➔\-]+)\s*(?:→|➔|->)\s*(.+)/i;
      const itemMatch = seg.match(itemRegex);
      if (itemMatch) {
        results.push({
          fieldName: `Item: ${itemMatch[1]}`,
          oldValue: itemMatch[2].trim(),
          newValue: itemMatch[3].trim(),
        });
        continue;
      }

      // 5. Creation fallback
      if (seg.toLowerCase().includes('created') || seg.toLowerCase().includes('generated')) {
        const amountMatch = seg.match(/(?:billed|total|sale|amount):\s*(₹?[\d,]+(?:\.\d+)?)/i);
        results.push({
          fieldName: 'Invoice Creation',
          oldValue: 'Non-Existent / Draft',
          newValue: amountMatch ? `Invoice Billed: ${amountMatch[1]}` : seg,
        });
        continue;
      }

      // Generic fallback for any other text segment
      results.push({
        fieldName: actionText || 'Modification Detail',
        oldValue: 'Original Record',
        newValue: seg,
      });
    }

    return results.length > 0 ? results : [{
      fieldName: actionText || 'Modification Detail',
      oldValue: 'Original Record',
      newValue: changesText,
    }];
  };

  const handleCopyHistoryToClipboard = () => {
    if (!bill) return;
    const lines = auditLogsList.map(
      (l) => `[${l.timestamp}] ${l.action} (User: ${l.user || 'Admin'}): ${l.changes || ''}`
    );
    const text = `INVOICE #${bill.billNumber} MODIFICATION HISTORY:\nCustomer: ${bill.customerName}\n` + lines.join('\n');
    navigator.clipboard.writeText(text);
    setCopiedHistoryText(true);
    setTimeout(() => setCopiedHistoryText(false), 2000);
  };

  const handleExportHistoryCsv = () => {
    if (!bill) return;
    const headers = ['Timestamp', 'Action', 'Category', 'User', 'Details / Changes'];
    const rows = auditLogsList.map((l) => [
      `"${l.timestamp}"`,
      `"${l.action.replace(/"/g, '""')}"`,
      `"${l.category}"`,
      `"${(l.user || 'Admin').replace(/"/g, '""')}"`,
      `"${(l.changes || '').replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Bill_${bill.billNumber}_Audit_History.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Customer Payment Form fields
  const [custAmount, setCustAmount] = useState('');
  const [custMode, setCustMode] = useState<PaymentMode>('bank_transfer');
  const [custRef, setCustRef] = useState('');
  const [autoSettleMfg, setAutoSettleMfg] = useState(false);

  // Manufacturer Payment Form fields
  const [mfgAmount, setMfgAmount] = useState('');
  const [mfgMode, setMfgMode] = useState<PaymentMode>('qr_code');
  const [mfgRef, setMfgRef] = useState('');

  // Auto Print state for Alt+P shortcut
  const [autoPrintRequested, setAutoPrintRequested] = useState(false);

  // Trigger print when external autoPrintTrigger prop fires
  useEffect(() => {
    if (autoPrintTrigger && autoPrintTrigger > 0) {
      setAutoPrintRequested(true);
      setIsA5PrintOpen(true);
    }
  }, [autoPrintTrigger]);

  // Keyboard Escape & Alt+P listener
  useEffect(() => {
    if (!bill) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPrintPreviewMode) {
          setIsPrintPreviewMode(false);
        } else {
          onClose();
        }
      } else if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setAutoPrintRequested(false);
        setIsA5PrintOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bill, onClose, isPrintPreviewMode]);

  if (!bill) return null;

  const handleCustSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(custAmount) || 0;
    const isFullyPaying = amt >= bill.customerBalanceDue - 0.5;

    // 1. Record Customer Payment
    onAddCustomerPayment(bill.id, {
      date: new Date().toISOString().split('T')[0],
      amount: amt,
      mode: custMode,
      referenceNo: custRef,
    });

    // 2. If Contra Auto-Settle is selected, pass payment directly to Manufacturer PO
    if (autoSettleMfg && bill.manufacturerBalanceDue > 0) {
      const mfgSettleAmt = Math.min(amt, bill.manufacturerBalanceDue);
      onAddManufacturerPayment(bill.id, {
        date: new Date().toISOString().split('T')[0],
        amount: mfgSettleAmt,
        mode: custMode === 'qr_code' ? 'qr_code' : custMode === 'cash' ? 'cash' : 'bank_transfer',
        referenceNo: `CONTRA-CUST-${custRef || bill.billNumber}`,
      });
    }

    if (isFullyPaying) {
      triggerSuccessConfetti();
    }

    setCustAmount('');
    setCustRef('');
    setAutoSettleMfg(false);
    setShowCustPaymentForm(false);
  };

  const handleMfgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(mfgAmount) || 0;
    onAddManufacturerPayment(bill.id, {
      date: new Date().toISOString().split('T')[0],
      amount: amt,
      mode: mfgMode,
      referenceNo: mfgRef,
    });
    setMfgAmount('');
    setMfgRef('');
    setShowMfgPaymentForm(false);
  };

  const isDirectQr = bill.manufacturerTaxType === 'non_gst';

  // Generate E-Way Bill JSON for Govt Portal Integration
  const ewayPayload = {
    supplyType: 'Outward',
    subSupplyType: 'Supply',
    docType: 'Tax Invoice',
    docNo: bill.billNumber,
    docDate: bill.date,
    fromGstin: (typeof window !== 'undefined' && localStorage.getItem('jainam_company_gstin')) || '',
    fromTrdName: (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'JAINAM ERP',
    fromAddr1: (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_address')) || '',
    fromPlace: '',
    fromPincode: 0,
    toGstin: matchedCustomerParty?.gstin || '',
    toTrdName: bill.customerName,
    toPlace: 'Gujarat',
    totalValue: bill.subtotalSale,
    cgstValue: bill.gstAmountSale / 2,
    sgstValue: bill.gstAmountSale / 2,
    totInvValue: bill.totalSaleAmount,
    transporterName: bill.transportName || 'Shreeji Transport',
    transMode: '1',
    transDistance: '150',
    lrNo: bill.lrNumber || 'LR-991',
    lrDate: bill.date,
    vehicleNo: 'GJ06AB1234',
    itemList: bill.items.map((it) => ({
      productName: it.description,
      hsnCode: 3923,
      quantity: it.sellQty,
      qtyUnit: it.sellUnit,
      taxableAmount: it.sellAmount,
      gstRate: 18,
    })),
  };

  const printableSheetRef = React.useRef<HTMLDivElement>(null);

  const handleNativePrint = () => {
    handleRecordPrintLog('A4');
    if (printableSheetRef.current) {
      printableSheetRef.current.focus();
      printableSheetRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setTimeout(() => {
      window.print();
      notifyInvoicePrint(bill.billNumber, 'Sent to browser printer dialog (A4 Full Sheet)');
    }, 100);
  };

  const handlePrintReceipt = () => {
    handleRecordPrintLog('A5');
    const existingStyle = document.getElementById('dynamic-print-receipt-style');
    if (existingStyle) {
      existingStyle.remove();
    }
    const style = document.createElement('style');
    style.id = 'dynamic-print-receipt-style';
    style.innerHTML = `
      @media print {
        @page {
          size: ${receiptLayout === 'thermal' ? '80mm auto' : 'A5 portrait'};
          margin: ${receiptLayout === 'thermal' ? '2mm' : '5mm'};
        }
        body {
          margin: 0 !important;
          padding: 0 !important;
          background: white !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .no-print {
          display: none !important;
        }
        .printable-receipt-card {
          box-shadow: none !important;
          border: ${receiptLayout === 'thermal' ? 'none' : '1px solid #cbd5e1'} !important;
          margin: 0 auto !important;
          padding: ${receiptLayout === 'thermal' ? '6px' : '16px'} !important;
          width: 100% !important;
          max-width: none !important;
          background: white !important;
          color: black !important;
        }
      }
    `;
    document.head.appendChild(style);
    window.print();
    notifyInvoicePrint(bill.billNumber, `Sent to browser printer dialog (${receiptLayout === 'thermal' ? 'Thermal 80mm' : 'A5 Slip'})`);
  };

  const handleCopyEwayJson = () => {
    navigator.clipboard.writeText(JSON.stringify(ewayPayload, null, 2));
    setCopiedEwayJson(true);
    setTimeout(() => setCopiedEwayJson(false), 2000);
  };

  const formatPhoneForWhatsApp = (phoneStr?: string) => {
    if (!phoneStr) return '919825012345';
    const cleaned = phoneStr.replace(/\D/g, '');
    if (cleaned.length === 10) return `91${cleaned}`;
    return cleaned;
  };

  const getWhatsAppMessageText = () => {
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    return `Dear ${bill.customerName},\n\nGreetings from *${companyName}*!\n\nThis is a payment reminder regarding Invoice *#${bill.billNumber}* dated ${formatDate(bill.date)}.\n\n📌 *Statement & Outstanding Balance:*\n• Total Invoice Amount: ${formatCurrency(bill.totalSaleAmount)}\n• Amount Paid to Date: ${formatCurrency(bill.customerPaidAmount)}\n• *OUTSTANDING BALANCE DUE: ${formatCurrency(bill.customerBalanceDue)}*\n• Payment Due Date: ${formatDate(bill.dueDate)}\n\nKindly clear the balance at your earliest convenience via UPI or Bank Transfer.\n\nThank you for your business!\n_${companyName} Management_`;
  };

  const getWhatsAppSummaryText = () => {
    if (!bill) return '';
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    const configuredBank = getGlobalBankDetails();
    const resolvedUpi = upiVpaInput.trim() || configuredBank.upiId || '';
    const resolvedPayee = payeeNameInput.trim() || configuredBank.accountHolderName || companyName;
    const itemsListText =
      bill.items && bill.items.length > 0
        ? bill.items
            .map((item, idx) => {
              const desc = item.description || 'Item';
              const qty = item.saleQuantity ? `${item.saleQuantity} ${item.saleUnit || 'pcs'}` : '';
              const rate = item.saleRate ? `@ ${formatCurrency(item.saleRate)}` : '';
              const amt = item.saleAmount ? `= *${formatCurrency(item.saleAmount)}*` : '';
              const specs = [item.bagSize, item.micronGauge ? `${item.micronGauge}μ` : '']
                .filter(Boolean)
                .join(' • ');
              return `${idx + 1}. *${desc}* ${specs ? `(${specs})` : ''}\n   ${qty} ${rate} ${amt}`.trim();
            })
            .join('\n')
        : '• Custom Packing Material';

    return `*${companyName}*
📄 *Invoice Summary #${bill.billNumber}*

👤 *Customer:* ${bill.customerName}
📅 *Date:* ${formatDate(bill.date)}${bill.dueDate ? ` | *Due:* ${formatDate(bill.dueDate)}` : ''}${
      bill.category ? `\n🏷️ *Category:* ${bill.category}` : ''
    }${
      bill.transportName
        ? `\n🚚 *Transport:* ${bill.transportName}${bill.lrNumber ? ` (LR: ${bill.lrNumber})` : ''}`
        : ''
    }

🛒 *Itemized Breakdown:*
${itemsListText}

💰 *Financial Summary:*
• *Total Invoice Amount:* ${formatCurrency(bill.totalSaleAmount)}
• *Amount Paid:* ${formatCurrency(bill.customerPaidAmount)}
• *OUTSTANDING BALANCE DUE:* *${formatCurrency(bill.customerBalanceDue)}*
${resolvedUpi ? `\n💳 *Payment UPI Details:*\n• UPI VPA: *${resolvedUpi}*\n• Payee Name: *${resolvedPayee}*\n` : ''}
Thank you for your business!
_${companyName} Accounts & Sales_`;
  };

  const handleCopyWhatsAppSummary = () => {
    const text = getWhatsAppSummaryText();
    navigator.clipboard.writeText(text);
    setCopiedWaSummary(true);
    setTimeout(() => setCopiedWaSummary(false), 2500);
  };

  const getWhatsAppBusinessApiUrl = () => {
    const phone = formatPhoneForWhatsApp(waPhoneInput || bill.customerWhatsapp);
    const text = getWhatsAppMessageText();
    return `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
  };

  const handleOpenWhatsAppLink = () => {
    const waUrl = getWhatsAppBusinessApiUrl();
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCopyWaLink = () => {
    const url = getWhatsAppBusinessApiUrl();
    navigator.clipboard.writeText(url);
    setCopiedWaLink(true);
    setTimeout(() => setCopiedWaLink(false), 2000);
  };

  const handleCopyWaMessage = () => {
    const text = getWhatsAppMessageText();
    navigator.clipboard.writeText(text);
    setCopiedWaMsg(true);
    setTimeout(() => setCopiedWaMsg(false), 2000);
  };

  // Save VPA / Payee preferences
  const handleSaveUpiConfig = (vpa: string, payee: string) => {
    setUpiVpaInput(vpa);
    setPayeeNameInput(payee);
    try {
      localStorage.setItem('jainam_upi_vpa', vpa);
      localStorage.setItem('jainam_payee_name', payee);
    } catch (e) {
      // silent
    }
  };

  // Helper to construct standard UPI Deep Link
  const getUpiDeepLink = () => {
    if (!bill) return '';
    const amount = bill.customerBalanceDue > 0 ? bill.customerBalanceDue : bill.totalSaleAmount;
    const note = `Payment for Bill #${bill.billNumber} - ${bill.customerName}`;
    const configuredBank = getGlobalBankDetails();
    const vpa = upiVpaInput.trim() || configuredBank.upiId || '';
    const payee = payeeNameInput.trim() || configuredBank.accountHolderName || 'Jainam ERP';

    return `upi://pay?pa=${encodeURIComponent(vpa)}&pn=${encodeURIComponent(payee)}&am=${amount.toFixed(2)}&tn=${encodeURIComponent(note)}&cu=INR`;
  };

  // Helper to construct WhatsApp payment collection message with UPI link
  const getUpiWhatsAppShareText = () => {
    if (!bill) return '';
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    const amount = bill.customerBalanceDue > 0 ? bill.customerBalanceDue : bill.totalSaleAmount;
    const deepLink = getUpiDeepLink();
    const configuredBank = getGlobalBankDetails();
    const vpa = upiVpaInput.trim() || configuredBank.upiId || '';

    return `Dear *${bill.customerName}*,

Greetings from *${companyName}*!

Please find below the payment details for your invoice:

📌 *Bill & Payment Details:*
• *Bill Number:* #${bill.billNumber}
• *Invoice Date:* ${formatDate(bill.date)}
• *Total Billed Amount:* ${formatCurrency(bill.totalSaleAmount)}
• *Amount Paid:* ${formatCurrency(bill.customerPaidAmount)}
• *Outstanding Balance Due:* ${formatCurrency(amount)}
${vpa ? `\n⚡ *Instant UPI Payment Deep Link (Tap to pay on phone):*\n${deepLink}\n\n💳 *Direct UPI ID Details:*\n• VPA / UPI ID: *${vpa}*\n• Payee Name: *${payeeNameInput || companyName}*\n` : ''}
Kindly process the payment of *${formatCurrency(amount)}* at your earliest convenience.

Thank you!
_${companyName} Accounts_`;
  };

  const handleCopyUpiDeepLink = () => {
    const link = getUpiDeepLink();
    navigator.clipboard.writeText(link);
    setCopiedUpiDeepLink(true);
    setTimeout(() => setCopiedUpiDeepLink(false), 2000);
  };

  const handleCopyPaymentWaMsg = () => {
    const text = getUpiWhatsAppShareText();
    navigator.clipboard.writeText(text);
    setCopiedPaymentWaMsg(true);
    setTimeout(() => setCopiedPaymentWaMsg(false), 2000);
  };

  const handleSharePaymentOnWhatsApp = () => {
    if (!bill) return;
    const text = getUpiWhatsAppShareText();
    const phone = (paymentWaPhone || bill.customerWhatsapp || bill.customerPhone || '').replace(/\D/g, '');
    const formattedPhone = phone.length === 10 ? `91${phone}` : phone;
    const url = `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleShareToWhatsAppDirect = () => {
    if (!bill) return;

    const origin = window.location.origin;
    const partyIdOrName = bill.customerId || bill.customerName;
    const ledgerDeepLink = `${origin}?tab=client-ledgers&party=${encodeURIComponent(partyIdOrName)}`;

    const formattedMessage = `🧾 *INVOICE DETAILS: #${bill.billNumber}*
----------------------------------------
👤 *Customer / Party:* ${bill.customerName}
📅 *Invoice Date:* ${formatDate(bill.date)}
⏳ *Due Date:* ${formatDate(bill.dueDate)}

💰 *Total Bill Amount:* ${formatCurrency(bill.totalSaleAmount)}
💵 *Paid Amount:* ${formatCurrency(bill.customerPaidAmount || 0)}
⚠️ *Outstanding Balance:* ${formatCurrency(bill.customerBalanceDue || 0)}
📌 *Status:* ${(bill.customerPaymentStatus || 'unpaid').toUpperCase().replace('_', ' ')}

🔗 *View Client Ledger:*
${ledgerDeepLink}

Thank you for your business!
_${localStorage.getItem('jainam_company_header_title') || 'Jainam ERP'}_`;

    const phoneDigits = (bill.customerWhatsapp || bill.customerPhone || customerPhoneNumber || '').replace(/\D/g, '');
    const formattedPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;

    const whatsappUrl = formattedPhone
      ? `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(formattedMessage)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(formattedMessage)}`;

    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, y: 48, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 36, scale: 0.96 }}
        transition={{ type: 'spring', damping: 26, stiffness: 280 }}
        id="printable-bill-sheet"
        ref={printableSheetRef}
        tabIndex={-1}
        className={`printable-bill-sheet ${printContainerClass} ${
          isPrintPreviewMode ? 'print-preview-active border-indigo-400 ring-4 ring-indigo-500/20 shadow-2xl' : ''
        } ${
          isPrintPreviewMode && customerPrintPreference === 'A5'
            ? 'max-w-2xl p-4 sm:p-5 text-xs preview-a5-sheet'
            : 'max-w-4xl p-6 sm:p-7'
        } bg-white rounded-2xl shadow-2xl w-full text-slate-800 border border-slate-100 my-8 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 relative transition-all duration-200`}
      >
        {/* Print Preview Mode Banner & Controls */}
        {isPrintPreviewMode && (
          <>
            <style>{`
              .print-preview-active .no-print {
                display: none !important;
              }
              .preview-a5-sheet {
                max-width: 680px !important;
              }
              .preview-a5-sheet .bill-detail-modal-header h2 {
                font-size: 1.25rem !important;
              }
              .preview-a5-sheet table th,
              .preview-a5-sheet table td {
                padding-top: 0.375rem !important;
                padding-bottom: 0.375rem !important;
              }
            `}</style>

            <div className="sticky top-0 z-50 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-3.5 px-5 rounded-2xl shadow-2xl border border-indigo-500/40 flex flex-col md:flex-row items-center justify-between gap-3 mb-6 animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/20 text-indigo-300 rounded-xl border border-indigo-400/30 shrink-0">
                  <Eye className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <div className="text-sm font-black text-white flex items-center gap-2">
                    <span>Print Preview Mode</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-500/30 text-indigo-200 border border-indigo-400/30">
                      {customerPrintPreference} Paper Format
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 hidden sm:block">
                    Reviewing on-screen {customerPrintPreference} layout before sending to the printer. All UI toolbars are hidden.
                  </p>
                </div>
              </div>

              {/* Format Toggle & Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {/* A4 / A5 Switcher */}
                <div className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => handleSetCustomerPrintPreference('A4')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                      customerPrintPreference === 'A4'
                        ? 'bg-indigo-600 text-white font-black shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Switch preview to standard A4 Full Page format"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>A4 Full Sheet</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetCustomerPrintPreference('A5')}
                    className={`px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                      customerPrintPreference === 'A5'
                        ? 'bg-indigo-600 text-white font-black shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Switch preview to compact A5 Half Page format"
                  >
                    <ReceiptText className="w-3.5 h-3.5" />
                    <span>A5 Half Page</span>
                  </button>
                </div>

                {/* Print Now Button */}
                <button
                  type="button"
                  onClick={() => {
                    if (customerPrintPreference === 'A5') {
                      handlePrintReceipt();
                    } else {
                      handleNativePrint();
                    }
                  }}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-md active:scale-95"
                  title={`Trigger browser print dialog for ${customerPrintPreference} layout`}
                >
                  <Printer className="w-4 h-4" />
                  <span>Print {customerPrintPreference} Now</span>
                </button>

                {/* Full Zoomable Designer Dialog */}
                <button
                  type="button"
                  onClick={() => {
                    setAutoPrintRequested(false);
                    setIsA5PrintOpen(true);
                  }}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  title="Open full zoomable invoice preview with copy stamps and margins"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-indigo-300" />
                  <span className="hidden sm:inline">Zoom & Stamps</span>
                </button>

                {/* Exit Preview */}
                <button
                  type="button"
                  onClick={() => setIsPrintPreviewMode(false)}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-xs active:scale-95"
                  title="Exit preview and restore interactive controls (Esc)"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Exit Preview</span>
                  <kbd className="hidden md:inline-block px-1.5 py-0.2 text-[9px] font-mono bg-slate-900 text-slate-400 rounded border border-slate-700">
                    Esc
                  </kbd>
                </button>
              </div>
            </div>

            {/* Paper Format Guidelines Bar */}
            <div className="mb-4 text-center py-1.5 px-3 rounded-xl border border-dashed text-xs font-extrabold flex items-center justify-center gap-2 select-none animate-in fade-in duration-200">
              {customerPrintPreference === 'A5' ? (
                <div className="text-indigo-700 bg-indigo-50/80 border-indigo-300 px-3 py-1 rounded-lg w-full flex items-center justify-center gap-2">
                  <ReceiptText className="w-4 h-4 text-indigo-600" />
                  <span>
                    ✂ A5 Half-Page Format (148 × 210 mm) • Compact Slip Layout for Standard A5 Sheets & Receipt Printers ✂
                  </span>
                </div>
              ) : (
                <div className="text-blue-800 bg-blue-50/80 border-blue-300 px-3 py-1 rounded-lg w-full flex items-center justify-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  <span>
                    📄 A4 Standard Format (210 × 297 mm) • Full Corporate Tax Invoice Layout 📄
                  </span>
                </div>
              )}
            </div>
          </>
        )}
        {/* Header */}
        <div className="bill-detail-modal-header flex flex-col md:flex-row md:items-start justify-between pb-4 border-b border-slate-100 gap-3">
          <div className="flex-1 min-w-0">
            {isQuickEditing ? (
              <div className="bg-amber-50/90 border border-amber-200/90 p-3 rounded-2xl space-y-2.5 my-1 shadow-2xs no-print">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-extrabold text-amber-900 shrink-0">Bill #:</label>
                    <input
                      type="text"
                      value={quickEditBillNumber}
                      onChange={(e) => setQuickEditBillNumber(e.target.value)}
                      className="px-2.5 py-1 text-xs font-extrabold border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 w-32 shadow-2xs"
                      placeholder="Bill #"
                    />
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="text-xs font-extrabold text-amber-900 shrink-0">Customer:</label>
                    <input
                      type="text"
                      value={quickEditCustomerName}
                      onChange={(e) => setQuickEditCustomerName(e.target.value)}
                      className="px-2.5 py-1 text-xs font-bold border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 w-48 shadow-2xs"
                      placeholder="Customer Name"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-amber-200/60">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] font-bold text-amber-900 shrink-0">Date:</label>
                      <input
                        type="date"
                        value={quickEditDate}
                        onChange={(e) => setQuickEditDate(e.target.value)}
                        className="px-2 py-1 text-xs font-medium border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 shadow-2xs"
                      />
                    </div>

                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] font-bold text-amber-900 shrink-0">Due Date:</label>
                      <input
                        type="date"
                        value={quickEditDueDate}
                        onChange={(e) => setQuickEditDueDate(e.target.value)}
                        className="px-2 py-1 text-xs font-medium border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white text-slate-900 shadow-2xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSaveQuickEdit}
                      className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-extrabold shadow-2xs transition-all cursor-pointer active:scale-95"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsQuickEditing(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-all cursor-pointer active:scale-95"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-xl font-bold text-slate-900">
                      Bill {bill.billNumber}
                    </h2>
                    <button
                      type="button"
                      onClick={handleCopyBillNumber}
                      className={`no-print inline-flex items-center gap-1 px-2 py-1 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                        copiedBillNumber
                          ? 'bg-emerald-600 text-white border-emerald-700 shadow-emerald-200'
                          : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/90 hover:border-indigo-300 hover:text-indigo-600'
                      }`}
                      title={`Copy Bill #${bill.billNumber} to clipboard`}
                      aria-label="Copy bill reference number"
                    >
                      {copiedBillNumber ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                          <span className="text-[11px]">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-[11px]">Copy #</span>
                        </>
                      )}
                    </button>
                    {/* Prominent Printer Icon Button next to Bill Number */}
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPrintRequested(false);
                        setIsA5PrintOpen(true);
                      }}
                      className="no-print inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-black rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-2xs hover:shadow-xs transition-all cursor-pointer border border-blue-700/60"
                      title={`Preview & Print Bill #${bill.billNumber} (${customerPrintPreference})`}
                      aria-label={`Print Bill #${bill.billNumber}`}
                    >
                      <Printer className="w-3.5 h-3.5 text-blue-100" />
                      <span>Print</span>
                    </button>
                  </div>

                  {/* Order Status Badge with Smooth CSS Transition Animation */}
                  <span
                    className={`no-print inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs transition-all duration-500 ease-in-out ${
                      (orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).badgeClass
                    }`}
                    title={`Current Order Status: ${(orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).label}`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full transition-colors duration-500 ease-in-out ${
                        (orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).dotClass
                      }`}
                    />
                    <span>{(orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).label}</span>
                  </span>

                  {/* 'Workflow Progress' Visual Stepper (Replacing Order Status Badge) */}
                  <div className="no-print inline-flex items-center gap-1 bg-gradient-to-r from-slate-50 via-indigo-50/40 to-slate-50 border border-slate-200/90 p-1.5 rounded-2xl shadow-2xs max-w-full overflow-x-auto">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1.5 hidden sm:inline-block border-r border-slate-200/80 mr-0.5">
                      Workflow Progress
                    </span>
                    <div className="flex items-center gap-1">
                      {[
                        { key: 'pending' as OrderStatus, label: 'Pending', stepNum: 1 },
                        { key: 'in_production' as OrderStatus, label: 'In Production', stepNum: 2 },
                        { key: 'dispatched' as OrderStatus, label: 'Dispatched', stepNum: 3 },
                        { key: 'delivered' as OrderStatus, label: 'Delivered', stepNum: 4 },
                      ].map((step, idx) => {
                        const orderMap: Record<string, number> = {
                          pending: 0,
                          in_production: 1,
                          dispatched: 2,
                          delivered: 3,
                          completed: 3,
                          cancelled: -1,
                        };
                        const currentIdx = orderMap[bill.orderStatus] ?? 0;
                        const isCompleted = currentIdx > idx && bill.orderStatus !== 'cancelled';
                        const isActive = (currentIdx === idx || (bill.orderStatus === 'completed' && step.key === 'delivered')) && bill.orderStatus !== 'cancelled';
                        const isCancelled = bill.orderStatus === 'cancelled';

                        return (
                          <React.Fragment key={step.key}>
                            {idx > 0 && (
                              <ChevronRight
                                className={`w-3.5 h-3.5 shrink-0 transition-colors ${
                                  isCompleted || isActive ? 'text-indigo-400' : 'text-slate-300'
                                }`}
                              />
                            )}
                            <button
                              type="button"
                              onClick={() => handleUpdateOrderStatus(step.key)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-black transition-all duration-500 ease-in-out cursor-pointer active:scale-95 ${
                                isActive
                                  ? 'bg-indigo-600 text-white shadow-xs ring-2 ring-indigo-300'
                                  : isCompleted
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200/90 hover:bg-emerald-200/80'
                                  : isCancelled
                                  ? 'bg-slate-100 text-slate-400 opacity-60 hover:opacity-100'
                                  : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                              title={`Set order status to ${step.label}`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full inline-flex items-center justify-center text-[10px] font-black shrink-0 transition-all duration-500 ease-in-out ${
                                  isActive
                                    ? 'bg-white text-indigo-700'
                                    : isCompleted
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {isCompleted ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : step.stepNum}
                              </span>
                              <span className="whitespace-nowrap">{step.label}</span>
                            </button>
                          </React.Fragment>
                        );
                      })}

                      {/* Cancelled badge or action */}
                      {bill.orderStatus === 'cancelled' ? (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus('pending')}
                          className="ml-1 px-2.5 py-1 text-xs font-black bg-rose-100 text-rose-800 border border-rose-300 rounded-xl hover:bg-rose-200 transition-all cursor-pointer shadow-2xs"
                          title="Order Cancelled - Click to reactivate order"
                        >
                          Cancelled ↺
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleUpdateOrderStatus('cancelled')}
                          className="ml-1 text-[10px] font-bold text-slate-400 hover:text-rose-600 hover:bg-rose-50 px-1.5 py-0.5 rounded-lg transition-colors cursor-pointer"
                          title="Mark Order as Cancelled"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Printable Static Badge View for Printouts */}
                  <span
                    className={`hidden print:inline-flex text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase border ${
                      (orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).badgeClass
                    }`}
                  >
                    {(orderStatusConfigs[bill.orderStatus] || orderStatusConfigs.pending).label}
                  </span>

                  {/* Dynamic Payment Status Badge */}
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border shadow-2xs transition-all no-print ${
                      bill.customerBalanceDue <= 0 || bill.customerPaymentStatus === 'fully_paid'
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : bill.customerPaymentStatus === 'overdue' || (bill.dueDate && new Date(bill.dueDate) < new Date() && bill.customerBalanceDue > 0)
                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                        : bill.paidByCustomer > 0 || bill.customerPaymentStatus === 'partially_paid'
                        ? 'bg-amber-100 text-amber-900 border-amber-300'
                        : 'bg-slate-100 text-slate-800 border-slate-300'
                    }`}
                    title={`Payment Status: ${
                      bill.customerBalanceDue <= 0 || bill.customerPaymentStatus === 'fully_paid'
                        ? 'Fully Paid'
                        : bill.customerPaymentStatus === 'overdue' || (bill.dueDate && new Date(bill.dueDate) < new Date() && bill.customerBalanceDue > 0)
                        ? 'Overdue'
                        : bill.paidByCustomer > 0 || bill.customerPaymentStatus === 'partially_paid'
                        ? 'Partially Paid'
                        : 'Unpaid'
                    }`}
                  >
                    {bill.customerBalanceDue <= 0 || bill.customerPaymentStatus === 'fully_paid' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Paid In Full</span>
                      </>
                    ) : bill.customerPaymentStatus === 'overdue' || (bill.dueDate && new Date(bill.dueDate) < new Date() && bill.customerBalanceDue > 0) ? (
                      <>
                        <Clock className="w-3.5 h-3.5 text-rose-600" />
                        <span>Payment Overdue</span>
                      </>
                    ) : bill.paidByCustomer > 0 || bill.customerPaymentStatus === 'partially_paid' ? (
                      <>
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Partially Paid</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5 text-slate-600" />
                        <span>Unpaid</span>
                      </>
                    )}
                  </span>

                  {/* Product Category Tag Badge */}
                  {bill.category && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-purple-100 text-purple-900 border border-purple-300 shadow-2xs">
                      <Tag className="w-3.5 h-3.5 text-purple-700" />
                      <span>{bill.category}</span>
                    </span>
                  )}

                  {/* Quick Pay Button Badge for Unpaid/Partial Balance */}
                  {bill.customerBalanceDue > 0 && (
                    <button
                      type="button"
                      onClick={handleOpenQuickPay}
                      className="group inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500 hover:border-emerald-300 shadow-2xs hover:shadow-md -translate-y-0 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 ease-out cursor-pointer active:scale-95 no-print"
                      title={`Quick Pay remaining balance: ${formatCurrency(bill.customerBalanceDue)}`}
                    >
                      <Zap className="w-3.5 h-3.5 fill-emerald-100 text-emerald-100 group-hover:scale-110 group-hover:rotate-6 transition-transform duration-200" />
                      <span>Quick Pay</span>
                      <span className="px-1.5 py-0.2 bg-emerald-950/40 group-hover:bg-emerald-950/60 text-emerald-100 rounded-full text-[10px] font-mono transition-colors duration-200">
                        {formatCurrency(bill.customerBalanceDue)}
                      </span>
                    </button>
                  )}

                  {/* Status Definition Legend Info Icon & Popover */}
                  <div className="relative no-print inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => setShowStatusHelpModal(!showStatusHelpModal)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200/90 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                      title="Click to view status badge definitions & business workflow guidance"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
                      <span className="hidden sm:inline">Status Info</span>
                    </button>

                    {/* Status Legend Popover Definitions */}
                    <AnimatePresence>
                      {showStatusHelpModal && (
                        <>
                          <div
                            className="fixed inset-0 z-40"
                            onClick={() => setShowStatusHelpModal(false)}
                          />
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 5 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 5 }}
                            transition={{ duration: 0.15 }}
                            className="absolute left-0 top-8 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-200/90 p-4 z-50 text-slate-800"
                          >
                            <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-100">
                              <div className="flex items-center gap-2">
                                <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                                  <Info className="w-4 h-4" />
                                </div>
                                <h4 className="text-sm font-black text-slate-900">
                                  Status Badge Definitions
                                </h4>
                              </div>
                              <button
                                type="button"
                                onClick={() => setShowStatusHelpModal(false)}
                                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="space-y-4 max-h-[60vh] overflow-y-auto text-xs pr-1">
                              {/* Order Delivery Statuses */}
                              <div>
                                <h5 className="font-extrabold uppercase tracking-wider text-[10px] text-slate-400 mb-2">
                                  Order Delivery Statuses (ऑर्डर की स्थिति)
                                </h5>
                                <div className="space-y-2">
                                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/80">
                                    <div className="font-bold text-amber-900 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                                      <span>Pending (लंबित)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Bill created; items pending packing or dispatch from store.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-200/80">
                                    <div className="font-bold text-indigo-900 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                                      <span>In Progress (प्रोसेस में)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Items actively packed, loaded or in-transit to customer.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200/80">
                                    <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                      <span>Completed (पूरा हुआ)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Goods successfully delivered; order lifecycle finished.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-slate-100 border border-slate-200">
                                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                      <span className="w-2 h-2 rounded-full bg-slate-500" />
                                      <span>Cancelled (रद्द)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Bill voided or order cancelled before completion.
                                    </p>
                                  </div>
                                </div>
                              </div>

                              {/* Payment Statuses */}
                              <div>
                                <h5 className="font-extrabold uppercase tracking-wider text-[10px] text-slate-400 mb-2">
                                  Customer Payment Statuses (भुगतान की स्थिति)
                                </h5>
                                <div className="space-y-2">
                                  <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200/80">
                                    <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Paid In Full (पूर्ण भुगतान)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Balance due is ₹0. Full payment received and recorded.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-amber-50 border border-amber-200/80">
                                    <div className="font-bold text-amber-900 flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                                      <span>Partially Paid (आंशिक भुगतान)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Part payment received; remaining balance is pending.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-200/80">
                                    <div className="font-bold text-rose-900 flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-rose-600" />
                                      <span>Payment Overdue (समयातीत)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      Payment due date has passed with an unpaid balance.
                                    </p>
                                  </div>

                                  <div className="p-2 rounded-xl bg-slate-100 border border-slate-200">
                                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                                      <Clock className="w-3.5 h-3.5 text-slate-600" />
                                      <span>Unpaid (अदत्त / बकाया)</span>
                                    </div>
                                    <p className="text-slate-600 mt-0.5 leading-tight">
                                      No payments recorded yet for this invoice.
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </>
                      )}
                    </AnimatePresence>
                  </div>

                  {printLogs.length > 0 ? (
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase bg-amber-100 text-amber-900 border border-amber-300/80 flex items-center gap-1 shadow-2xs">
                      <Printer className="w-3 h-3 text-amber-700" />
                      <span>Printed {printLogs.length}x</span>
                    </span>
                  ) : (
                    <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold uppercase bg-emerald-50 text-emerald-800 border border-emerald-200/80 flex items-center gap-1">
                      <Printer className="w-3 h-3 text-emerald-600" />
                      <span>Not Printed</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>Customer:</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                    {bill.customerName}
                    {hasValidCustomerPhone ? (
                      <a
                        href={`https://api.whatsapp.com/send?phone=${cleanedPhoneDigits.length === 10 ? '91' + cleanedPhoneDigits : cleanedPhoneDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-[10px] font-extrabold border border-emerald-300 transition-all shadow-2xs hover:shadow-xs active:scale-95 no-print"
                        title={`WhatsApp contact verified (${customerPhoneNumber}). Click to launch chat.`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg className="w-3 h-3 fill-emerald-600 shrink-0" viewBox="0 0 24 24">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347z"/>
                          <path d="M12 0C5.373 0 0 5.373 0 12c0 2.119.553 4.11 1.519 5.84L0 24l6.336-1.498C8.01 23.418 9.948 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.82 0-3.532-.486-5.013-1.336l-.359-.205-3.727.882.903-3.633-.23-.365C2.695 15.827 2 13.985 2 12 2s10 4.486 10 10-4.486 10-10 10z"/>
                        </svg>
                        <span>{customerPhoneNumber}</span>
                      </a>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-400 text-[10px] font-medium border border-slate-200 no-print"
                        title="No valid WhatsApp phone number found on file for this customer"
                      >
                        <MessageSquare className="w-2.5 h-2.5 text-slate-400" />
                        <span>No WA</span>
                      </span>
                    )}
                  </span>
                  <span>•</span>
                  <span>Date: {formatDate(bill.date)}</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span>Payment Due Date: {formatDate(bill.dueDate)}</span>
                    {daysOverdue > 0 && bill.customerBalanceDue > 0 && (
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black border border-rose-300 no-print animate-pulse"
                        title={`Payment is ${daysOverdue} ${daysOverdue === 1 ? 'day' : 'days'} overdue (${formatCurrency(bill.customerBalanceDue)} outstanding balance due)`}
                      >
                        <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                        <span>{daysOverdue} {daysOverdue === 1 ? 'Day' : 'Days'} Overdue</span>
                      </span>
                    )}
                  </span>
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
            {/* Set Payment Due Date Input Control */}
            <div className="relative no-print inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 pl-2.5 pr-1.5 py-1 rounded-xl transition-all shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-extrabold text-slate-700 whitespace-nowrap">
                Due Date:
              </span>
              <input
                type="date"
                value={toInputDateFormat(bill.dueDate)}
                onChange={(e) => handleUpdateDueDate(e.target.value)}
                className="bg-white text-slate-900 text-xs font-bold px-2 py-0.5 rounded-lg border border-slate-300/90 shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                title="Set or modify payment due date"
              />
              {daysOverdue > 0 && bill.customerBalanceDue > 0 && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold border border-rose-200 shrink-0"
                  title={`Payment is ${daysOverdue} ${daysOverdue === 1 ? 'day' : 'days'} overdue!`}
                >
                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                  <span>{daysOverdue}d Overdue</span>
                </span>
              )}
            </div>

            {/* Quick Item Search Bar */}
            <div className="relative no-print inline-flex items-center">
              <div className="absolute inset-y-0 left-0 pl-2.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-3.5 h-3.5" />
              </div>
              <input
                type="text"
                value={itemSearchQuery}
                onChange={(e) => setItemSearchQuery(e.target.value)}
                placeholder="Search items by description or size..."
                className="pl-8 pr-7 py-1.5 text-xs font-semibold bg-slate-50 hover:bg-slate-100/80 focus:bg-white text-slate-800 placeholder-slate-400 rounded-xl border border-slate-200/90 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44 sm:w-56 transition-all shadow-2xs"
                title="Filter items in this bill by description, size, micron gauge, or material"
              />
              {itemSearchQuery && (
                <button
                  type="button"
                  onClick={() => setItemSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-2 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  title="Clear item search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Status Update Dropdown Menu */}
            <div className="relative no-print inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 pl-2.5 pr-1.5 py-1 rounded-xl transition-all shadow-2xs">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-xs font-extrabold text-slate-700 whitespace-nowrap">
                Quick Status:
              </span>
              <select
                value={bill.orderStatus}
                onChange={(e) => handleUpdateOrderStatus(e.target.value as OrderStatus)}
                className="bg-white text-slate-900 text-xs font-black px-2.5 py-1 rounded-lg border border-slate-300/90 shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                title="Change order status directly from header"
              >
                <option value="pending">Pending</option>
                <option value="in_production">In Production</option>
                <option value="dispatched">Dispatched</option>
                <option value="delivered">Delivered</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {/* Quick Edit Toggle Switch */}
            <button
              type="button"
              onClick={handleToggleQuickEdit}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                isQuickEditing
                  ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-600 ring-2 ring-amber-300/80 shadow-amber-200'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/90'
              }`}
              title={isQuickEditing ? 'Exit Quick Edit mode' : 'Toggle Quick Edit mode to edit bill details inline'}
            >
              <Edit3 className={`w-3.5 h-3.5 ${isQuickEditing ? 'text-white' : 'text-amber-600'}`} />
              <span>Quick Edit</span>
              <span
                className={`relative inline-flex items-center h-4 w-7 rounded-full transition-colors duration-200 ease-in-out ${
                  isQuickEditing ? 'bg-amber-900' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block w-3 h-3 transform rounded-full bg-white transition-transform duration-200 ease-in-out ${
                    isQuickEditing ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>

            {/* Order Workflow Timeline Stepper Toggle Button */}
            <button
              type="button"
              onClick={() => setShowWorkflowTimeline(!showWorkflowTimeline)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                showWorkflowTimeline
                  ? 'bg-purple-600 hover:bg-purple-700 text-white border-purple-700 shadow-purple-200 ring-2 ring-purple-300/80'
                  : 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200/90'
              }`}
              title="Toggle Order Workflow Timeline visual progress stepper (Pending > In Production > Dispatched > Delivered)"
            >
              <GitCommit className={`w-3.5 h-3.5 ${showWorkflowTimeline ? 'text-white' : 'text-purple-600'}`} />
              <span>Workflow Timeline</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showWorkflowTimeline ? 'rotate-180' : ''}`} />
            </button>

            {/* Copy Bill Data Text Summary Button */}
            <button
              type="button"
              onClick={handleCopyBillData}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                copiedBillData
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-emerald-200'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200/90'
              }`}
              title="Copy formatted bill summary (number, items, totals, payment status) to clipboard for quick sharing"
            >
              {copiedBillData ? (
                <>
                  <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
                  <span>Copied Summary!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-slate-600" />
                  <span>Copy Data</span>
                </>
              )}
            </button>

            {/* View Customer History Button */}
            <button
              type="button"
              onClick={handleViewCustomerHistory}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-slate-800 hover:bg-slate-900 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Navigate to Client Ledgers for ${bill.customerName}`}
            >
              <History className="w-3.5 h-3.5 text-slate-300" />
              <span>View Customer History</span>
            </button>

            {/* Dynamic UPI QR Code Popover Button */}
            <div className="relative inline-block no-print">
              <button
                type="button"
                onClick={() => setShowDynamicUpiQrPopover(!showDynamicUpiQrPopover)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-xs active:scale-95 ${
                  showDynamicUpiQrPopover
                    ? 'bg-emerald-700 text-white border-emerald-800 ring-2 ring-emerald-300'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                }`}
                title={`Generate dynamic UPI QR code for Bill #${bill.billNumber} balance (${formatCurrency(bill.customerBalanceDue)}) using external QR API`}
              >
                <QrCode className="w-3.5 h-3.5 text-emerald-100" />
                <span>Dynamic UPI QR</span>
              </button>

              {showDynamicUpiQrPopover && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-50 animate-in fade-in zoom-in-95 duration-150 text-left">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <div>
                      <h4 className="text-xs font-black text-slate-800">Dynamic UPI QR Code</h4>
                      <p className="text-[10px] text-slate-500 font-medium">Bill #{bill.billNumber} • {bill.customerName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowDynamicUpiQrPopover(false)}
                      className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
                      title="Close QR preview"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="bg-emerald-50/70 rounded-xl p-2.5 border border-emerald-100/90 text-center mb-3">
                    <div className="text-[10px] font-extrabold text-emerald-800 uppercase tracking-wider mb-0.5">Outstanding Balance Due</div>
                    <div className="text-lg font-black text-emerald-700">{formatCurrency(bill.customerBalanceDue)}</div>
                  </div>

                  <div className="flex justify-center mb-2 bg-white p-2 border border-slate-200/90 rounded-xl shadow-2xs">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
                        `upi://pay?pa=${encodeURIComponent(getGlobalBankDetails().upiId || upiVpaInput || '')}&pn=${encodeURIComponent(getGlobalBankDetails().accountHolderName || payeeNameInput || 'Jainam ERP')}&am=${bill.customerBalanceDue || 0}&cu=INR&tn=${encodeURIComponent(`Bill #${bill.billNumber}`)}`
                      )}&color=0f172a&bgcolor=ffffff&margin=1`}
                      alt={`UPI Scan & Pay QR Code for ${formatCurrency(bill.customerBalanceDue)}`}
                      className="w-44 h-44 rounded-lg object-contain"
                      loading="eager"
                    />
                  </div>

                  <div className="text-center text-[10px] font-semibold text-slate-500 mb-3">
                    Scan using GPay, PhonePe, Paytm, or any BHIM UPI app
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowDynamicUpiQrPopover(false);
                        setShowPaymentQRModal(true);
                      }}
                      className="flex-1 py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold text-center transition-all shadow-xs active:scale-95 cursor-pointer"
                    >
                      Full Screen & Print
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Print QR for Payment Button */}
            <button
              type="button"
              onClick={() => setShowPaymentQRModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Generate and print scan-to-pay UPI QR Code for Bill #${bill.billNumber} outstanding balance (${formatCurrency(bill.customerBalanceDue)})`}
            >
              <QrCode className="w-3.5 h-3.5 text-emerald-100" />
              <span>Print QR for Payment</span>
            </button>

            {/* Share to WhatsApp Button */}
            <button
              type="button"
              onClick={handleShareToWhatsAppDirect}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 border border-emerald-500/60"
              title={`Share Bill #${bill.billNumber} details with total amount (${formatCurrency(bill.totalSaleAmount)}), party name (${bill.customerName}), and client ledger link directly to WhatsApp`}
            >
              <svg className="w-3.5 h-3.5 fill-current text-white shrink-0" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347z"/>
                <path d="M12 0C5.373 0 0 5.373 0 12c0 2.119.553 4.11 1.519 5.84L0 24l6.336-1.498C8.01 23.418 9.948 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.82 0-3.532-.486-5.013-1.336l-.359-.205-3.727.882.903-3.633-.23-.365C2.695 15.827 2 13.985 2 12 2s10 4.486 10 10-4.486 10-10 10z"/>
              </svg>
              <span>Share to WhatsApp</span>
            </button>

            {/* Share via Email Button */}
            <button
              type="button"
              onClick={handleShareEmail}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Share Bill #${bill.billNumber} details via email client (mailto)`}
            >
              <Mail className="w-3.5 h-3.5 text-sky-100" />
              <span>Share via Email</span>
            </button>

            {/* Legend Info Icon Toggle Button */}
            <button
              type="button"
              onClick={() => setShowLegendBox(!showLegendBox)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold rounded-xl border transition-all cursor-pointer shadow-2xs active:scale-95 ${
                showLegendBox
                  ? 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-700 shadow-indigo-200 ring-2 ring-indigo-300/80'
                  : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200/90'
              }`}
              title="Toggle collapsable status badge legend explaining displayed status colors"
            >
              <Info className={`w-3.5 h-3.5 ${showLegendBox ? 'text-white' : 'text-indigo-600'}`} />
              <span>Legend</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${showLegendBox ? 'rotate-180' : ''}`} />
            </button>

            {quickEditSavedToast && (
              <span className="text-xs px-2.5 py-1 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-xl font-bold animate-in fade-in duration-150">
                Header Saved!
              </span>
            )}

            {/* Dedicated View Audit Trail Button */}
            <button
              type="button"
              onClick={() => setShowAuditTrailModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`View complete chronological, immutable audit trail and change history for Bill #${bill.billNumber}`}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>View Audit Trail</span>
            </button>

            {/* Dedicated Duplicate Bill Button */}
            {onDuplicateBill && (
              <button
                type="button"
                onClick={() => {
                  onDuplicateBill(bill);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
                title="Duplicate this bill to pre-fill a new BillForm"
              >
                <CopyPlus className="w-3.5 h-3.5 text-indigo-100" />
                <span>Duplicate Bill</span>
              </button>
            )}

            {/* Dedicated Edit Bill Button */}
            {onEditBill && (
              <button
                type="button"
                onClick={() => {
                  onEditBill(bill);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-amber-500 hover:bg-amber-600 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
                title="Open full BillForm to edit items, prices, customer details, or taxes"
              >
                <Pencil className="w-4 h-4 text-amber-100" />
                <span>Edit Bill</span>
              </button>
            )}

            {/* Destructive Delete Bill Button */}
            {onDeleteBill && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
                title={`Delete Bill #${bill.billNumber}`}
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>Delete Bill</span>
              </button>
            )}

            {/* A4 / A5 Print Format Toggle Switch */}
            <div className="no-print inline-flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200/90 px-2.5 py-1.5 rounded-xl transition-all shadow-2xs">
              <Printer className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-extrabold text-slate-700 whitespace-nowrap">
                Layout:
              </span>
              <button
                type="button"
                onClick={() => handleSetCustomerPrintPreference(customerPrintPreference === 'A4' ? 'A5' : 'A4')}
                className="inline-flex items-center gap-1.5 focus:outline-none cursor-pointer group"
                title={`Current print layout: ${customerPrintPreference}. Click to switch to ${customerPrintPreference === 'A4' ? 'A5' : 'A4'} format.`}
                aria-label="Toggle print layout between A4 and A5"
              >
                <span className={`text-xs font-black transition-colors ${customerPrintPreference === 'A4' ? 'text-indigo-600' : 'text-slate-400'}`}>
                  A4
                </span>
                <span
                  className={`relative inline-flex items-center h-4 w-7 rounded-full transition-colors duration-200 ease-in-out ${
                    customerPrintPreference === 'A5' ? 'bg-indigo-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block w-3 h-3 transform rounded-full bg-white transition-transform duration-200 ease-in-out ${
                      customerPrintPreference === 'A5' ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                <span className={`text-xs font-black transition-colors ${customerPrintPreference === 'A5' ? 'text-indigo-600' : 'text-slate-400'}`}>
                  A5
                </span>
              </button>
            </div>

            {/* Dedicated Print Preview Overlay Button */}
            <button
              type="button"
              onClick={() => {
                setAutoPrintRequested(false);
                setIsA5PrintOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black rounded-xl border border-indigo-300 bg-gradient-to-r from-indigo-50 to-blue-50 hover:from-indigo-100 hover:to-blue-100 text-indigo-800 transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Open Dedicated Print Preview Overlay: Toggle between A4 and A5 layouts and preview final invoice before printing (Alt+P)`}
            >
              <Eye className="w-4 h-4 text-indigo-600" />
              <span>Print Preview</span>
              <span className="px-1.5 py-0.2 rounded font-mono text-[10px] font-bold bg-indigo-200/80 text-indigo-900 border border-indigo-300/80">
                {customerPrintPreference}
              </span>
              <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.2 text-[9px] font-mono rounded border ml-0.5 bg-white text-indigo-700 border-indigo-200">
                Alt+P
              </kbd>
            </button>

            {prefSaveStatus && (
              <span className="text-xs px-2.5 py-1 bg-indigo-100 text-indigo-800 border border-indigo-300 rounded-xl font-bold animate-in fade-in duration-150">
                {prefSaveStatus}
              </span>
            )}

            {/* Quick Print Icon Button */}
            <button
              type="button"
              onClick={() => {
                if (customerPrintPreference === 'A5') {
                  handlePrintReceipt();
                } else {
                  handleNativePrint();
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Quick Print: Directly trigger browser print dialog for Bill #${bill.billNumber} (${customerPrintPreference})`}
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>Quick Print</span>
            </button>

            {/* Dedicated Print Bill Button (Opens Print Preview Studio) */}
            <button
              type="button"
              onClick={() => {
                setAutoPrintRequested(false);
                setIsA5PrintOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Preview & Print Bill #${bill.billNumber} (${customerPrintPreference}) - Toggle A4/A5 before sending to printer`}
            >
              <Printer className="w-4 h-4 text-blue-100" />
              <span>Print ({customerPrintPreference})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const customer = parties?.find((p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase());
                generateBillInvoicePdf(bill, customer || undefined);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title="Generate & download clean, standardized Tax Invoice PDF for professional sharing"
            >
              <Download className="w-4 h-4 text-emerald-200" />
              <span>Export to PDF</span>
            </button>

            {/* Share PDF Icon Button */}
            <button
              type="button"
              onClick={handleSharePdf}
              disabled={isSharingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-teal-600 hover:bg-teal-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
              title={`Share Bill #${bill.billNumber} PDF directly via native Web Share API or File System Access API`}
            >
              <Share2 className={`w-4 h-4 text-teal-100 ${isSharingPdf ? 'animate-spin' : ''}`} />
              <span>{isSharingPdf ? 'Preparing PDF...' : 'Share PDF'}</span>
            </button>

            {/* Dedicated Email Invoice PDF Button */}
            <button
              type="button"
              onClick={() => setIsEmailModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Email Tax Invoice #${bill.billNumber} PDF to customer via integrated mail service API or client mailto link`}
            >
              <Mail className="w-4 h-4 text-indigo-100" />
              <span>Email Invoice</span>
              {bill.customerEmail && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
              )}
            </button>

            {sharePdfSuccessToast && (
              <span className="text-xs px-2.5 py-1 bg-teal-100 text-teal-800 border border-teal-300 rounded-xl font-bold animate-in fade-in duration-150">
                PDF Ready / Shared!
              </span>
            )}

            {/* Generate Payment Link Button */}
            <button
              type="button"
              onClick={handleGeneratePaymentLink}
              disabled={isGeneratingPaymentLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-50"
              title={`Generate & copy unique Razorpay/UPI online payment link for Bill #${bill.billNumber} (${formatCurrency(
                bill.customerBalanceDue !== undefined && bill.customerBalanceDue > 0
                  ? bill.customerBalanceDue
                  : bill.totalSaleAmount
              )})`}
            >
              <CreditCard className={`w-4 h-4 text-purple-200 ${isGeneratingPaymentLink ? 'animate-pulse' : ''}`} />
              <span>{isGeneratingPaymentLink ? 'Generating...' : 'Payment Link'}</span>
            </button>

            {copiedPaymentLinkToast && (
              <span className="text-xs px-2.5 py-1 bg-violet-100 text-violet-800 border border-violet-300 rounded-xl font-bold animate-in fade-in duration-150 flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                <span>Link Copied!</span>
              </span>
            )}
            {onDuplicateBill && (
              <button
                onClick={() => {
                  onDuplicateBill(bill);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 rounded-xl transition-colors cursor-pointer"
                title="Duplicate / Reorder this Invoice with a new bill number"
              >
                <Copy className="w-4 h-4 text-purple-700" />
                <span>Duplicate Order</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleShareWhatsAppDirect}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 ${
                isOverdue(bill.dueDate, bill.customerBalanceDue)
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 ring-2 ring-emerald-400 border border-emerald-500'
                  : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
              title={`Share Bill #${bill.billNumber} directly via WhatsApp with pre-filled outstanding balance details (${formatCurrency(bill.customerBalanceDue)})`}
            >
              {isOverdue(bill.dueDate, bill.customerBalanceDue) && (
                <Sparkles className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
              )}
              <MessageSquare className="w-4 h-4 text-emerald-100 shrink-0" />
              <span>
                {isOverdue(bill.dueDate, bill.customerBalanceDue)
                  ? 'Recommended Action: WhatsApp'
                  : 'Share via WhatsApp'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopyWhatsAppSummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border border-emerald-300/90 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Copy clean, WhatsApp-formatted bill summary text (items, customer, totals, & UPI) to clipboard"
            >
              {copiedWaSummary ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-emerald-800 font-black">Summary Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Copy WhatsApp Summary</span>
                </>
              )}
            </button>
            <button
              onClick={() => setShowWaModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-colors cursor-pointer shadow-2xs"
              title={`Generate pre-filled WhatsApp Business API reminder link for Bill #${bill.billNumber}`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp Reminder</span>
            </button>
            <button
              onClick={() => setShowPaymentQRModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-black bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95 border border-emerald-500"
              title={`Generate dynamic NPCI UPI payment QR code for Bill #${bill.billNumber} outstanding balance (${formatCurrency(bill.customerBalanceDue || bill.totalSaleAmount)})`}
            >
              <QrCode className="w-4 h-4 text-emerald-200" />
              <span>Generate UPI Payment QR</span>
            </button>
            <button
              onClick={() => setShowAuditTrailModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Open dedicated modal window showing chronological, immutable history of all changes made to this bill"
            >
              <History className="w-4 h-4 text-emerald-400" />
              <span>View Audit Trail</span>
            </button>
            <button
              onClick={() => {
                if (bill) {
                  setPaymentWaPhone(bill.customerWhatsapp || bill.customerPhone || '');
                }
                setShowPaymentLinkModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title={`Generate UPI payment deep-link for Bill #${bill.billNumber} balance (${formatCurrency(bill.customerBalanceDue)})`}
            >
              <QrCode className="w-4 h-4 text-indigo-200" />
              <span>Generate Payment Link</span>
            </button>
            <button
              onClick={() => setShowEwayModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 rounded-xl transition-colors cursor-pointer"
              title="Generate E-Way Bill Govt Payload & Transport Slip"
            >
              <Truck className="w-4 h-4 text-amber-600" />
              <span>E-Way Bill</span>
            </button>
            <button
              onClick={() => setShowPrintReceiptModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-teal-600 hover:bg-teal-500 text-white rounded-xl transition-all cursor-pointer shadow-xs hover:shadow-sm"
              title="Generate clean simplified receipt view suppressing all buttons and navigation elements"
            >
              <ReceiptText className="w-4 h-4 text-teal-200" />
              <span>Print Receipt</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Collapsible Order Workflow Timeline Visual Progress Stepper */}
          <AnimatePresence>
            {showWorkflowTimeline && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden workflow-timeline-stepper w-full no-print"
              >
                <div className="bg-gradient-to-r from-purple-50/90 via-indigo-50/70 to-slate-50/90 border border-purple-200/80 p-3.5 rounded-2xl space-y-3 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-purple-200/60 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1 bg-purple-600 text-white rounded-md">
                        <GitCommit className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <span className="font-extrabold uppercase tracking-wider text-[11px] text-purple-950 block">
                          Order Workflow Progress Timeline
                        </span>
                        <span className="text-[10px] text-slate-500">
                          Click any stage below to update order status instantly
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowWorkflowTimeline(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
                      title="Close timeline"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Stepper Pipeline Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {[
                      { key: 'pending' as OrderStatus, stepNum: 1, label: 'Pending', desc: 'Order logged & awaiting' },
                      { key: 'in_production' as OrderStatus, stepNum: 2, label: 'In Production', desc: 'Job card / production' },
                      { key: 'dispatched' as OrderStatus, stepNum: 3, label: 'Dispatched', desc: 'Out for delivery' },
                      { key: 'delivered' as OrderStatus, stepNum: 4, label: 'Delivered', desc: 'Order delivered & complete' },
                    ].map((step, idx) => {
                      const orderMap: Record<string, number> = {
                        pending: 0,
                        in_production: 1,
                        dispatched: 2,
                        delivered: 3,
                        completed: 3,
                        cancelled: -1,
                      };
                      const currentIdx = orderMap[bill.orderStatus] ?? 0;
                      const stepIdx = step.stepNum - 1;
                      const isCompleted = currentIdx > stepIdx && bill.orderStatus !== 'cancelled';
                      const isActive = (currentIdx === stepIdx || (bill.orderStatus === 'completed' && step.key === 'delivered')) && bill.orderStatus !== 'cancelled';
                      const isCancelled = bill.orderStatus === 'cancelled';

                      return (
                        <button
                          key={step.key}
                          type="button"
                          onClick={() => handleUpdateOrderStatus(step.key)}
                          className={`relative text-left p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between group active:scale-95 ${
                            isActive
                              ? 'bg-white border-purple-500 shadow-md ring-2 ring-purple-300'
                              : isCompleted
                              ? 'bg-emerald-50/80 border-emerald-300 hover:bg-emerald-100/80'
                              : isCancelled
                              ? 'bg-rose-50/60 border-rose-200'
                              : 'bg-white/80 border-slate-200 hover:bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-extrabold transition-colors ${
                                isActive
                                  ? 'bg-purple-600 text-white shadow-xs'
                                  : isCompleted
                                  ? 'bg-emerald-600 text-white'
                                  : isCancelled
                                  ? 'bg-rose-200 text-rose-800'
                                  : 'bg-slate-200 text-slate-600 group-hover:bg-purple-100 group-hover:text-purple-700'
                              }`}
                            >
                              {isCompleted ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : step.stepNum}
                            </span>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-800 font-extrabold text-[9px]">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 animate-pulse" />
                                Current
                              </span>
                            )}
                          </div>

                          <div>
                            <span
                              className={`font-extrabold text-xs block ${
                                isActive
                                  ? 'text-purple-950'
                                  : isCompleted
                                  ? 'text-emerald-950'
                                  : 'text-slate-800'
                              }`}
                            >
                              {step.label}
                            </span>
                            <span className="text-[10px] text-slate-500 line-clamp-1 block font-medium">
                              {step.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Collapsible Status Badge Legend Box */}
          <AnimatePresence>
            {showLegendBox && (
              <motion.div
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden status-badge-legend-bar w-full no-print"
              >
                <div className="bg-slate-50/90 border border-slate-200/80 p-3 rounded-2xl space-y-2 text-xs text-slate-700 shadow-2xs">
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="p-1 bg-indigo-100 text-indigo-700 rounded-md">
                        <Info className="w-3.5 h-3.5" />
                      </div>
                      <span className="font-extrabold uppercase tracking-wider text-[11px] text-slate-800">
                        Status Badge & Color Legend
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLegendBox(false)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/60 transition-colors"
                      title="Close legend"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-extrabold border border-emerald-300/80 text-[10px]" title="Green indicates paid invoices or completed delivery orders">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span>Green = Paid / Completed</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-900 font-extrabold border border-indigo-300/80 text-[10px]" title="Indigo indicates active production or orders in-transit">
                      <span className="w-2 h-2 rounded-full bg-indigo-500" />
                      <span>Indigo = In Progress</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-extrabold border border-amber-300/80 text-[10px]" title="Amber indicates partially paid balances or pending orders">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span>Amber = Partial / Pending</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 font-extrabold border border-rose-300/80 text-[10px]" title="Rose indicates overdue unpaid customer invoices">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      <span>Rose = Overdue</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-extrabold border border-slate-300/80 text-[10px]" title="Gray indicates unpaid invoices or cancelled orders">
                      <span className="w-2 h-2 rounded-full bg-slate-400" />
                      <span>Gray = Unpaid / Cancelled</span>
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Modal Top Navigation Tabs: Details vs History */}
        <div className="flex items-center gap-2 pt-3 pb-1 border-b border-slate-200 no-print">
          <button
            type="button"
            onClick={() => setActiveTab('details')}
            className={`px-4 py-2 font-extrabold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'details'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Bill Overview & Details</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 font-extrabold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
              activeTab === 'history'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            <History className="w-4 h-4 text-indigo-300" />
            <span>Modification History</span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                activeTab === 'history' ? 'bg-indigo-500 text-white' : 'bg-slate-200 text-slate-800'
              }`}
            >
              {auditLogsList.length}
            </span>
          </button>
        </div>

        {/* TAB 1: BILL DETAILS & OVERVIEW */}
        {activeTab === 'details' && (
          <div className="py-5 space-y-6">
            {/* P&L Bar */}
          <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white rounded-xl p-4 flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/20 text-emerald-300 rounded-xl">
                <TrendingUp className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs text-emerald-200 font-semibold uppercase tracking-wider">
                  Bill Profit & Loss Summary
                </span>
                <div className="text-lg font-bold text-white flex items-center gap-3">
                  <span>Net Profit: {formatCurrency(bill.netProfit)}</span>
                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    bill.profitMarginPercent !== undefined && bill.profitMarginPercent < 5
                      ? 'bg-rose-500/30 text-rose-200 border border-rose-400/50'
                      : 'bg-emerald-400/20 text-emerald-200'
                  }`}>
                    {bill.profitMarginPercent}% Margin
                  </span>
                </div>
              </div>
            </div>
            <div className="text-right text-xs text-emerald-100">
              <div>Sale: {formatCurrency(bill.subtotalSale)}</div>
              <div>Cost: {formatCurrency(bill.subtotalCost)}</div>
            </div>
          </div>

          {/* Visual Alert for Low Profit Margin (< 5%) */}
          {bill.profitMarginPercent !== undefined && bill.profitMarginPercent < 5 && (
            <div className="p-3.5 bg-rose-50 border-2 border-rose-300 rounded-xl text-rose-950 flex items-start gap-3 shadow-xs animate-in fade-in">
              <div className="p-2 bg-rose-100 text-rose-700 rounded-lg shrink-0 mt-0.5">
                <AlertCircle className="w-5 h-5 text-rose-600" />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                    <span>⚠️ Low Profit Margin Warning ({bill.profitMarginPercent}% &lt; 5%)</span>
                  </h4>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-rose-200 text-rose-900 uppercase">
                    Low Margin Order
                  </span>
                </div>
                <p className="text-xs text-rose-800 leading-relaxed font-medium">
                  This bill's profit margin is currently <strong>{bill.profitMarginPercent}%</strong> (Net Profit: <strong>{formatCurrency(bill.netProfit)}</strong> on <strong>{formatCurrency(bill.subtotalSale)}</strong> sales), which is below the recommended minimum 5% threshold. Please review production costs, manufacturing rates, or negotiate higher unit prices with the customer.
                </p>
              </div>
            </div>
          )}

          {/* Line Items & Unit Conversions */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Items & Dual Unit Conversion (Kg ↔ Pcs)
              </h3>
              {itemSearchQuery.trim() && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-extrabold bg-indigo-100 text-indigo-900 border border-indigo-200 shadow-2xs">
                    Found {filteredItems.length} of {bill.items.length} item(s)
                  </span>
                  <button
                    type="button"
                    onClick={() => setItemSearchQuery('')}
                    className="text-[11px] font-bold text-slate-500 hover:text-indigo-600 underline cursor-pointer"
                  >
                    Clear Filter
                  </button>
                </div>
              )}
            </div>

            {filteredItems.length === 0 ? (
              <div className="bg-white p-6 rounded-2xl border border-dashed border-slate-300 text-center space-y-2">
                <Search className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-600 font-medium">
                  No items match "<strong>{itemSearchQuery}</strong>" in description or size specifications.
                </p>
                <button
                  type="button"
                  onClick={() => setItemSearchQuery('')}
                  className="px-3 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
                >
                  Clear Search Filter
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className={`p-3.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs transition-all ${
                      itemSearchQuery.trim()
                        ? 'bg-amber-50/70 border-amber-300 ring-2 ring-amber-200/80 shadow-xs'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-slate-900 text-sm flex items-center gap-2">
                        <span>{item.description}</span>
                        {itemSearchQuery.trim() && (
                          <span className="text-[10px] uppercase font-black px-1.5 py-0.5 bg-amber-200 text-amber-900 rounded-md">
                            Match
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-slate-600 font-medium">
                        <span>Bought from Mfg: <strong>{item.buyQty} {item.buyUnit}</strong></span>
                        <ArrowRight className="w-3.5 h-3.5 text-indigo-500" />
                        <span>Sold to Client: <strong>{item.sellQty} {item.sellUnit}</strong></span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Conversion factor: 1 {item.buyUnit} = {item.conversionFactor} {item.sellUnit}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-right border-t md:border-t-0 md:border-l border-slate-100 pt-2 md:pt-0 md:pl-4">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Mfg Cost</span>
                        <p className="font-bold text-slate-800">
                          {formatCurrency(item.buyAmount)} ({formatCurrency(item.buyRate)}/{item.buyUnit})
                        </p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold">Customer Sale</span>
                        <p className="font-bold text-indigo-700">
                          {formatCurrency(item.sellAmount)} ({formatCurrency(item.sellRate)}/{item.sellUnit})
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2-Column Grid: Customer Sale vs Manufacturer Costing */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Column 1: Customer Sales & Payments */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
              <div className="pb-2 border-b border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-slate-400">Customer Account</span>
                    <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5 flex-wrap">
                      <span>{bill.customerName}</span>
                      {bill.customerCity && (
                        <span className="text-[10px] font-extrabold bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded-md">
                          📍 {bill.customerCity}
                        </span>
                      )}
                    </h3>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 font-bold text-slate-700">
                    {bill.customerTaxType === 'gst' ? 'GST Invoice' : 'Non-GST'}
                  </span>
                </div>

                {/* Additional Official GST & Contact Details */}
                <div className="mt-2 text-xs space-y-0.5 text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                  {bill.customerAddress && (
                    <div>🏢 <strong>Address:</strong> {bill.customerAddress}</div>
                  )}
                  {bill.customerGstin && (
                    <div className="font-bold text-slate-800">
                      🆔 <strong>GSTIN:</strong> <span className="text-indigo-900 uppercase">{bill.customerGstin}</span>
                    </div>
                  )}
                  {bill.customerEmail && (
                    <div>✉️ <strong>Email:</strong> {bill.customerEmail}</div>
                  )}
                  {bill.customerWhatsapp && (
                    <div className="text-emerald-700 font-medium flex items-center justify-between gap-2 pt-0.5">
                      <span>📱 <strong>WhatsApp:</strong> {bill.customerWhatsapp}</span>
                      <button
                        type="button"
                        onClick={() => setShowWaModal(true)}
                        className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 rounded shadow-2xs transition-colors cursor-pointer"
                        title="Generate pre-filled WhatsApp Business API reminder link"
                      >
                        <MessageSquare className="w-3 h-3" />
                        <span>API Link</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal Sale:</span>
                  <span className="font-semibold">{formatCurrency(bill.subtotalSale)}</span>
                </div>
                {bill.customerTaxType === 'gst' && (
                  <div className="flex justify-between">
                    <span>GST (18%):</span>
                    <span className="font-semibold">{formatCurrency(bill.gstAmountSale)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-100">
                  <span>Total Sale Billed:</span>
                  <span>{formatCurrency(bill.totalSaleAmount)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-emerald-700">
                  <span>Total Received:</span>
                  <span>{formatCurrency(bill.customerPaidAmount)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-rose-700 bg-rose-50 p-2 rounded-lg">
                  <span>Balance Due:</span>
                  <span>{formatCurrency(bill.customerBalanceDue)}</span>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentWaPhone(bill.customerWhatsapp || bill.customerPhone || '');
                      setShowPaymentLinkModal(true);
                    }}
                    className="w-full py-2 px-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-extrabold text-xs rounded-xl shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-98"
                  >
                    <QrCode className="w-3.5 h-3.5 text-indigo-200" />
                    <span>Generate UPI Payment Link</span>
                  </button>
                </div>
              </div>

              {/* Customer Payments List */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-slate-500">Customer Payments Received</h4>
                  {bill.customerBalanceDue > 0 && !showCustPaymentForm && (
                    <button
                      onClick={() => {
                        setCustAmount(bill.customerBalanceDue.toString());
                        setShowCustPaymentForm(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                    >
                      <Plus className="w-3.5 h-3.5" /> + Add Payment
                    </button>
                  )}
                </div>

                {showCustPaymentForm && (
                  <form onSubmit={handleCustSubmit} className="bg-slate-50 p-3 rounded-xl border border-slate-200 mb-3 space-y-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500">Amount Received (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={custAmount}
                        onChange={(e) => setCustAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">Mode</label>
                        <select
                          value={custMode}
                          onChange={(e) => setCustMode(e.target.value as PaymentMode)}
                          className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          <option value="bank_transfer">Bank / NEFT / RTGS</option>
                          <option value="qr_code">QR Code / UPI</option>
                          <option value="cash">Cash</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">Ref / Cheque #</label>
                        <input
                          type="text"
                          value={custRef}
                          onChange={(e) => setCustRef(e.target.value)}
                          placeholder="Ref / UPI ID"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    {/* Contra Auto Settlement Option */}
                    {bill.manufacturerBalanceDue > 0 && (
                      <div className="p-2 bg-indigo-50/70 rounded-lg border border-indigo-200/80 flex items-center gap-2">
                        <input
                          type="checkbox"
                          id="autoSettleMfg"
                          checked={autoSettleMfg}
                          onChange={(e) => setAutoSettleMfg(e.target.checked)}
                          className="w-4 h-4 text-indigo-600 rounded border-indigo-300 focus:ring-indigo-500 cursor-pointer"
                        />
                        <label htmlFor="autoSettleMfg" className="text-[11px] font-bold text-indigo-950 cursor-pointer">
                          ⚡ Auto-Transfer & Settle Manufacturer PO ({formatCurrency(bill.manufacturerBalanceDue)} due)
                        </label>
                      </div>
                    )}

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowCustPaymentForm(false)}
                        className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-indigo-600 text-white font-bold rounded-lg text-xs"
                      >
                        Save Receipt
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {bill.customerPayments.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No payments received yet.</p>
                  ) : (
                    bill.customerPayments.map((p) => (
                      <div key={p.id} className="p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-bold text-slate-800">{formatCurrency(p.amount)}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatDate(p.date)} • {p.mode.replace('_', ' ')} {p.referenceNo ? `(${p.referenceNo})` : ''}
                          </div>
                        </div>
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Column 2: Manufacturer Costing & Payments */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-400">Manufacturer Account</span>
                  <h3 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
                    <span>{bill.manufacturerName}</span>
                    {bill.manufacturerShortName && (
                      <span className="text-xs font-extrabold bg-purple-100 text-purple-900 px-1.5 py-0.5 rounded-md">
                        [{bill.manufacturerShortName}]
                      </span>
                    )}
                  </h3>
                </div>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                    isDirectQr ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isDirectQr ? <><QrCode className="w-3 h-3" /> Direct QR / Cash</> : <><Building2 className="w-3 h-3" /> GST Bank Account</>}
                </span>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal Cost:</span>
                  <span className="font-semibold">{formatCurrency(bill.subtotalCost)}</span>
                </div>
                {bill.manufacturerTaxType === 'gst' && (
                  <div className="flex justify-between">
                    <span>GST (18% Input):</span>
                    <span className="font-semibold">{formatCurrency(bill.gstAmountCost)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-100">
                  <span>Total Cost Billed:</span>
                  <span>{formatCurrency(bill.totalCostAmount)}</span>
                </div>
                <div className="flex justify-between text-xs font-semibold text-emerald-700">
                  <span>Total Paid to Mfg:</span>
                  <span>{formatCurrency(bill.manufacturerPaidAmount)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-purple-900 bg-purple-50 p-2 rounded-lg">
                  <span>Balance Payable:</span>
                  <span>{formatCurrency(bill.manufacturerBalanceDue)}</span>
                </div>
              </div>

              {/* Manufacturer Payments List */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase text-slate-500">Payments Made to Manufacturer</h4>
                  {bill.manufacturerBalanceDue > 0 && !showMfgPaymentForm && (
                    <button
                      onClick={() => {
                        setMfgAmount(bill.manufacturerBalanceDue.toString());
                        setMfgMode(isDirectQr ? 'qr_code' : 'bank_transfer');
                        setShowMfgPaymentForm(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-900"
                    >
                      <Plus className="w-3.5 h-3.5" /> + Record Payment
                    </button>
                  )}
                </div>

                {showMfgPaymentForm && (
                  <form onSubmit={handleMfgSubmit} className="bg-purple-50/60 p-3 rounded-xl border border-purple-200 mb-3 space-y-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold uppercase text-slate-500">Amount Paid (₹)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={mfgAmount}
                        onChange={(e) => setMfgAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">Payment Channel</label>
                        <select
                          value={mfgMode}
                          onChange={(e) => setMfgMode(e.target.value as PaymentMode)}
                          className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                        >
                          <option value="qr_code">Direct QR Code / UPI</option>
                          <option value="bank_transfer">GST Bank Account</option>
                          <option value="cash">Cash</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold uppercase text-slate-500">UPI / Bank Ref #</label>
                        <input
                          type="text"
                          value={mfgRef}
                          onChange={(e) => setMfgRef(e.target.value)}
                          placeholder="GPay / PhonePe Ref"
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowMfgPaymentForm(false)}
                        className="px-3 py-1 bg-slate-200 text-slate-700 rounded-lg text-xs"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 bg-purple-700 text-white font-bold rounded-lg text-xs"
                      >
                        Save Payment
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-1.5 max-h-36 overflow-y-auto">
                  {bill.manufacturerPayments.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">No payments recorded to mfg yet.</p>
                  ) : (
                    bill.manufacturerPayments.map((p) => (
                      <div key={p.id} className="p-2 bg-slate-50 rounded-lg border border-slate-100 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-bold text-slate-800">{formatCurrency(p.amount)}</div>
                          <div className="text-[10px] text-slate-400">
                            {formatDate(p.date)} • {p.mode.replace('_', ' ')} {p.referenceNo ? `(${p.referenceNo})` : ''}
                          </div>
                        </div>
                        <CheckCircle className="w-4 h-4 text-purple-600" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Detailed Payment History & Transparent Reconciliation Section */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-emerald-500 text-white rounded-xl shadow-2xs">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                    <span>Payment History & Reconciliation Ledger</span>
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                      {(bill.customerPayments?.length || 0) + (bill.manufacturerPayments?.length || 0)} Total Transaction{(bill.customerPayments?.length || 0) + (bill.manufacturerPayments?.length || 0) === 1 ? '' : 's'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Detailed audit trail of incoming customer receipts and outgoing manufacturer settlements with transaction references
                  </p>
                </div>
              </div>

              {/* Filter Buttons */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPaymentHistoryFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    paymentHistoryFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Transactions
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentHistoryFilter('customer')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    paymentHistoryFilter === 'customer'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Customer Receipts ({bill.customerPayments?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentHistoryFilter('manufacturer')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    paymentHistoryFilter === 'manufacturer'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mfg Settlements ({bill.manufacturerPayments?.length || 0})
                </button>
              </div>
            </div>

            {/* Reconciliation Summary Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <div className="flex items-center justify-between p-2.5 bg-emerald-50/70 border border-emerald-100 rounded-lg">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-emerald-800">Total Customer Receipts</div>
                  <div className="text-sm font-black text-emerald-900 mt-0.5">{formatCurrency(bill.customerPaidAmount || 0)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-emerald-700 font-semibold">Balance Due</div>
                  <div className="text-xs font-bold text-emerald-900">{formatCurrency(bill.customerBalanceDue || 0)}</div>
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-purple-50/70 border border-purple-100 rounded-lg">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-purple-800">Total Mfg Settlements</div>
                  <div className="text-sm font-black text-purple-900 mt-0.5">{formatCurrency(bill.manufacturerPaidAmount || 0)}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-purple-700 font-semibold">Payable Left</div>
                  <div className="text-xs font-bold text-purple-900">{formatCurrency(bill.manufacturerBalanceDue || 0)}</div>
                </div>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-indigo-50/70 border border-indigo-100 rounded-lg">
                <div>
                  <div className="text-[10px] font-extrabold uppercase text-indigo-800">Net Retained Cash Flow</div>
                  <div className="text-sm font-black text-indigo-900 mt-0.5">
                    {formatCurrency((bill.customerPaidAmount || 0) - (bill.manufacturerPaidAmount || 0))}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-indigo-700 font-semibold">Net Billed Profit</div>
                  <div className="text-xs font-bold text-indigo-900">{formatCurrency(bill.netProfit || 0)}</div>
                </div>
              </div>
            </div>

            {/* Detailed Transaction List Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100/80 uppercase text-[10px] font-extrabold text-slate-500 tracking-wider">
                  <tr>
                    <th className="px-3.5 py-2.5">Date</th>
                    <th className="px-3.5 py-2.5">Party / Transaction Type</th>
                    <th className="px-3.5 py-2.5">Payment Mode</th>
                    <th className="px-3.5 py-2.5">Reference / UTR #</th>
                    <th className="px-3.5 py-2.5 text-right">Amount</th>
                    <th className="px-3.5 py-2.5 text-center">Status</th>
                    <th className="px-3.5 py-2.5 text-center">Receipt Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {combinedPaymentsList.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-400 italic">
                        No payments recorded for this bill yet.
                      </td>
                    </tr>
                  ) : (
                    combinedPaymentsList.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-3.5 py-2.5 font-semibold text-slate-800 whitespace-nowrap">
                          {formatDate(p.date)}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                                p.type === 'customer'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}
                            >
                              {p.type === 'customer' ? 'Customer Receipt' : 'Mfg Payment'}
                            </span>
                            <span className="font-bold text-slate-900">{p.partyName}</span>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 capitalize text-slate-600 font-medium whitespace-nowrap">
                          {p.mode.replace('_', ' ')}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-600 font-mono text-[11px]">
                          {p.referenceNo ? (
                            <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200 font-bold text-slate-800">
                              {p.referenceNo}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">N/A</span>
                          )}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-extrabold whitespace-nowrap ${
                            p.type === 'customer' ? 'text-emerald-700' : 'text-purple-700'
                          }`}
                        >
                          {p.type === 'customer' ? '+' : '-'}{formatCurrency(p.amount)}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-extrabold">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Cleared
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center whitespace-nowrap">
                          {p.type === 'customer' ? (
                            <button
                              type="button"
                              onClick={() => {
                                const customerParty = parties?.find(
                                  (party) => party.id === bill.customerId || party.name.toLowerCase() === bill.customerName.toLowerCase()
                                );
                                const origPayment = bill.customerPayments?.find((cp) => cp.id === p.id) || {
                                  id: p.id,
                                  date: p.date,
                                  amount: p.amount,
                                  mode: p.mode as PaymentMode,
                                  referenceNo: p.referenceNo,
                                };
                                generatePaymentReceiptPdf(bill, origPayment, customerParty);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg inline-flex items-center gap-1 transition-all shadow-2xs cursor-pointer active:scale-95"
                              title="Download official PDF payment confirmation receipt"
                            >
                              <Download className="w-3 h-3 text-emerald-600" />
                              <span>Receipt PDF</span>
                            </button>
                          ) : (
                            <span className="text-slate-400 text-[10px] italic">Vendor Debit</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Quick Notes & Internal Memos Section */}
          <div className="bg-gradient-to-br from-amber-50/60 to-orange-50/30 rounded-xl border border-amber-200/80 p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between pb-2 border-b border-amber-200/60">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-500 text-white rounded-lg shadow-2xs">
                  <StickyNote className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-amber-950 flex items-center gap-2">
                    <span>Quick Notes & Internal Memos</span>
                    <span className="text-[10px] bg-amber-200/80 text-amber-900 font-extrabold px-2 py-0.5 rounded-full border border-amber-300">
                      {(bill.quickNotes?.length || 0) + (bill.notes && !bill.quickNotes?.length ? 1 : 0)} Memo{(bill.quickNotes?.length || 0) === 1 ? '' : 's'}
                    </span>
                  </h4>
                  <p className="text-[11px] text-amber-800/80">
                    Add timestamped text notes per bill that persist permanently with this invoice
                  </p>
                </div>
              </div>
            </div>

            {/* Note Creation Form */}
            <form onSubmit={handleAddQuickNote} className="space-y-2 bg-white/90 p-3 rounded-xl border border-amber-200 shadow-2xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                  <Tag className="w-3 h-3 text-amber-600" />
                  <span>Author / Tag:</span>
                </label>
                <div className="flex items-center gap-1 flex-wrap">
                  {['Admin', 'Accounts', 'Dispatch', 'Sales', 'Follow-up'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setNewNoteAuthor(tag)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all cursor-pointer ${
                        newNoteAuthor === tag
                          ? 'bg-amber-600 text-white border-amber-600 shadow-2xs'
                          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <textarea
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="Type a new timestamped note or memo (e.g. 'Customer confirmed payment by Friday', 'Delivered via temp transport')..."
                  rows={2}
                  className="flex-1 p-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium text-slate-800 placeholder-slate-400"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!newNoteText.trim()}
                  className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Save Note</span>
                </button>
              </div>
            </form>

            {/* Notes List */}
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {(!bill.quickNotes || bill.quickNotes.length === 0) && !bill.notes ? (
                <div className="p-4 bg-white/60 rounded-xl border border-dashed border-amber-200 text-center text-xs text-amber-800/70 italic">
                  No notes added to this bill yet. Add your first memo above!
                </div>
              ) : (
                <>
                  {/* Backward compatibility: Show legacy bill.notes string if present and not in quickNotes */}
                  {bill.notes && (!bill.quickNotes || !bill.quickNotes.some((n) => n.text === bill.notes)) && (
                    <div className="p-3 bg-white rounded-xl border border-amber-200 shadow-2xs text-xs space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-extrabold text-amber-800 flex items-center gap-1">
                          <Pin className="w-3 h-3 text-amber-600" /> General Note
                        </span>
                        <span className="text-[10px] text-slate-400">Created with bill</span>
                      </div>
                      <p className="text-slate-800 font-medium whitespace-pre-wrap">{bill.notes}</p>
                    </div>
                  )}

                  {/* Render Quick Notes */}
                  {bill.quickNotes?.map((note) => (
                    <div
                      key={note.id}
                      className="p-3 bg-white rounded-xl border border-amber-200/90 shadow-2xs text-xs space-y-1.5 hover:border-amber-300 transition-all"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 text-[10px] font-extrabold bg-amber-100 text-amber-900 rounded-md border border-amber-200">
                            {note.author || 'Admin'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono font-medium flex items-center gap-1">
                            <Clock className="w-3 h-3 text-slate-300" />
                            {note.createdAt}
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopyNoteText(note.id, note.text)}
                            className="p-1 text-slate-400 hover:text-indigo-600 rounded transition-colors cursor-pointer"
                            title="Copy note text"
                          >
                            {copiedNoteId === note.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteQuickNote(note.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                            title="Delete note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-slate-800 font-medium whitespace-pre-wrap pl-0.5 leading-relaxed">
                        {note.text}
                      </p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Physical Receipts & Scanned Document Attachments */}
          <div className="bg-gradient-to-br from-emerald-50/60 to-teal-50/30 rounded-xl border border-emerald-200/80 p-4 space-y-3 shadow-2xs">
            <div className="flex items-center justify-between pb-2 border-b border-emerald-200/60">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-emerald-600 text-white rounded-lg shadow-2xs">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-emerald-950 flex items-center gap-2">
                    <span>Physical Receipts & Document Scans</span>
                    <span className="text-[10px] bg-emerald-200/80 text-emerald-900 font-extrabold px-2 py-0.5 rounded-full border border-emerald-300">
                      {(bill.attachments?.length || 0)} Attached
                    </span>
                  </h4>
                  <p className="text-[11px] text-emerald-800/80">
                    Captured physical receipt photos, transporter Bilty scans, or customer signed LR copies
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsScanModalOpen(true)}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Scan with Camera</span>
              </button>
            </div>

            {/* Render Attachments Grid */}
            {bill.attachments && bill.attachments.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {bill.attachments.map((att, idx) => (
                  <div
                    key={att.id}
                    className="relative group bg-white border border-emerald-200 rounded-xl p-2 shadow-2xs flex flex-col justify-between hover:border-emerald-300 transition-all"
                  >
                    <div className="relative aspect-4/3 rounded-lg overflow-hidden bg-slate-900 mb-1.5">
                      <img
                        src={att.url}
                        alt={att.name}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewingAttachment(att)}
                          className="p-1.5 bg-white text-slate-800 rounded-lg shadow-xs cursor-pointer hover:bg-slate-100"
                          title="View Full Scan"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {onUpdateBill && (
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm('Delete this scanned attachment from bill?')) {
                                const updatedAttachments = (bill.attachments || []).filter((a) => a.id !== att.id);
                                onUpdateBill({ ...bill, attachments: updatedAttachments });
                              }
                            }}
                            className="p-1.5 bg-rose-600 text-white rounded-lg shadow-xs cursor-pointer hover:bg-rose-700"
                            title="Remove Scan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] px-0.5">
                      <span className="font-bold text-slate-800 truncate max-w-[100px]">{att.name}</span>
                      <span className="text-emerald-700 font-extrabold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                        Page {idx + 1}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 bg-white/70 rounded-xl border border-dashed border-emerald-200 text-center text-xs text-emerald-800/80 italic">
                No physical receipt photos or document scans attached to this bill yet. Click "Scan with Camera" above to snap a picture of physical vouchers or receipts.
              </div>
            )}
          </div>

          {/* Payment History & Settlement Timeline Component */}
          <PaymentHistoryTimeline bill={bill} />

          {/* Feature: Customer Print Preference Settings */}
          <div className="bg-gradient-to-r from-indigo-50/90 via-slate-50 to-purple-50/90 p-4 rounded-xl border border-indigo-200/80 shadow-2xs space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3">
                <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-2xs shrink-0 mt-0.5 sm:mt-0">
                  <Sliders className="w-4.5 h-4.5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-900">
                      Print Preferences Setting
                    </h4>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 border border-indigo-200">
                      Party: {bill.customerName}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-800">
                      Default: {customerPrintPreference}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Set default print format (A4 or A5) for <strong>{bill.customerName}</strong>. The system will remember this preference whenever generating or printing future invoices for this specific party.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
                <span className="text-xs font-black text-slate-600 hidden sm:inline">Preference:</span>
                <div className="inline-flex bg-white p-1 rounded-xl border border-indigo-200/90 shadow-2xs text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => handleSetCustomerPrintPreference('A4')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                      customerPrintPreference === 'A4'
                        ? 'bg-indigo-600 text-white shadow-xs font-black'
                        : 'text-slate-600 hover:text-indigo-700 hover:bg-slate-50'
                    }`}
                    title={`Set A4 Full Page as default print preference for ${bill.customerName}`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>A4 (Full)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSetCustomerPrintPreference('A5')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                      customerPrintPreference === 'A5'
                        ? 'bg-indigo-600 text-white shadow-xs font-black'
                        : 'text-slate-600 hover:text-indigo-700 hover:bg-slate-50'
                    }`}
                    title={`Set A5 Half Page as default print preference for ${bill.customerName}`}
                  >
                    <FileBox className="w-3.5 h-3.5" />
                    <span>A5 (Half)</span>
                  </button>
                </div>
              </div>
            </div>

            {prefSaveStatus && (
              <div className="p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-xs font-extrabold flex items-center gap-2 animate-in fade-in duration-200">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{prefSaveStatus}</span>
              </div>
            )}
          </div>

          {/* Feature: Print Log & Duplicate Protection */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/90 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-amber-100 text-amber-800 rounded-lg">
                  <Printer className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <span>Print Log & Duplicate Protection</span>
                    {printLogs.length > 0 ? (
                      <span className="text-[10px] bg-amber-100 text-amber-900 font-extrabold px-2 py-0.5 rounded-full border border-amber-300 flex items-center gap-1">
                        <Printer className="w-2.5 h-2.5 text-amber-700" />
                        <span>Printed {printLogs.length}x</span>
                      </span>
                    ) : (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded-full border border-emerald-200">
                        Not Printed Yet
                      </span>
                    )}
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Tracks the last 3 times this bill was printed (A4 or A5 format) to prevent duplicate printing errors
                  </p>
                </div>
              </div>

              {/* Quick Manual Print Logging Buttons */}
              <div className="flex items-center gap-1.5 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => handleRecordPrintLog('A4')}
                  className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-slate-100 text-indigo-700 border border-slate-200 rounded-lg shadow-2xs transition-all flex items-center gap-1 cursor-pointer"
                  title="Record an A4 format print execution"
                >
                  <Plus className="w-3 h-3 text-indigo-500" />
                  <span>+ Log A4 Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRecordPrintLog('A5')}
                  className="px-2.5 py-1 text-[11px] font-bold bg-white hover:bg-slate-100 text-teal-700 border border-slate-200 rounded-lg shadow-2xs transition-all flex items-center gap-1 cursor-pointer"
                  title="Record an A5 format print execution"
                >
                  <Plus className="w-3 h-3 text-teal-500" />
                  <span>+ Log A5 Print</span>
                </button>
                {printLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearPrintLogs}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors cursor-pointer"
                    title="Reset print history"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Duplicate Print Warning Banner */}
            {printLogs.length > 0 && (
              <div className="p-3 bg-amber-500/10 border border-amber-300/80 rounded-xl flex items-start gap-2.5 text-xs text-amber-950 font-medium">
                <div className="p-1 bg-amber-200/80 text-amber-900 rounded-lg shrink-0 mt-0.5">
                  <Printer className="w-4 h-4" />
                </div>
                <div className="space-y-0.5">
                  <p className="font-extrabold text-amber-900">
                    ⚠️ DUPLICATE PRINT WARNING — Bill #{bill.billNumber} has been printed {printLogs.length} time(s)
                  </p>
                  <p className="text-[11px] text-amber-800">
                    Last printed: <strong className="font-bold">{last3PrintLogs[0]?.timestamp}</strong> in <strong className="font-bold uppercase">{last3PrintLogs[0]?.format}</strong> format. Take precautions to prevent issuing redundant physical copies without duplicate marking.
                  </p>
                </div>
              </div>
            )}

            {/* Last 3 Print Logs List */}
            <div className="space-y-2">
              {last3PrintLogs.length === 0 ? (
                <div className="p-4 bg-white rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  No print history recorded yet for this bill. Click "Print", "Print A4/A5", or "+ Log Print" above.
                </div>
              ) : (
                last3PrintLogs.map((log, idx) => {
                  const printNum = printLogs.length - idx;
                  const isOriginal = printNum === 1;

                  return (
                    <div
                      key={log.id || idx}
                      className={`p-3 rounded-xl border text-xs shadow-2xs transition-all space-y-1 ${
                        isOriginal
                          ? 'bg-white border-slate-200 hover:border-slate-300'
                          : 'bg-amber-50/40 border-amber-200 hover:border-amber-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 text-[10px] font-extrabold rounded-md border uppercase ${
                              log.format === 'A4'
                                ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                : 'bg-teal-50 text-teal-700 border-teal-200'
                            }`}
                          >
                            {log.format} Format
                          </span>

                          <span className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5">
                            <span>Print #{printNum}</span>
                            {isOriginal ? (
                              <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                                Original Print
                              </span>
                            ) : (
                              <span className="text-[10px] font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                                Duplicate Print #{printNum}
                              </span>
                            )}
                          </span>

                          {log.printedBy && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full border border-slate-200">
                              <User className="w-2.5 h-2.5 text-slate-400" />
                              <span>{log.printedBy}</span>
                            </span>
                          )}
                        </div>

                        <span className="text-[10px] text-slate-500 font-mono font-medium flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{log.timestamp}</span>
                        </span>
                      </div>
                    </div>
                  );
                })
              )}

              {printLogs.length > 3 && (
                <p className="text-[10px] text-slate-400 font-medium text-right pr-1">
                  Showing last 3 print logs (out of {printLogs.length} total recorded prints)
                </p>
              )}
            </div>
          </div>

          {/* Feature: Comprehensive Audit Trail & Activity History Log */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/90 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                    <span>Invoice Audit Trail & Activity Log</span>
                    <span className="text-[10px] bg-indigo-100 text-indigo-800 font-extrabold px-2 py-0.5 rounded-full border border-indigo-200">
                      {filteredAuditLogs.length} Event{filteredAuditLogs.length === 1 ? '' : 's'}
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Chronological history of creations, revisions, payment entries, and status updates
                  </p>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 self-start sm:self-auto text-[11px] flex-wrap">
                <button
                  type="button"
                  onClick={() => setAuditFilter('all')}
                  className={`px-2.5 py-0.5 rounded-md font-bold transition-all cursor-pointer ${
                    auditFilter === 'all'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({auditLogsList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setAuditFilter('status')}
                  className={`px-2.5 py-0.5 rounded-md font-bold transition-all cursor-pointer ${
                    auditFilter === 'status'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Status Updates
                </button>
                <button
                  type="button"
                  onClick={() => setAuditFilter('edits')}
                  className={`px-2.5 py-0.5 rounded-md font-bold transition-all cursor-pointer ${
                    auditFilter === 'edits'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Manual Overrides & Edits
                </button>
                <button
                  type="button"
                  onClick={() => setAuditFilter('payments')}
                  className={`px-2.5 py-0.5 rounded-md font-bold transition-all cursor-pointer ${
                    auditFilter === 'payments'
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Payments
                </button>
              </div>
            </div>

            {/* Timeline List */}
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {filteredAuditLogs.length === 0 ? (
                <div className="p-4 bg-white rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400">
                  No audit logs found for the selected filter option.
                </div>
              ) : (
                filteredAuditLogs.map((log, index) => {
                  let badgeBg = 'bg-indigo-50 text-indigo-700 border-indigo-200';
                  let icon = <FileCheck className="w-3.5 h-3.5 text-indigo-600" />;

                  if (log.category === 'payment') {
                    badgeBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    icon = <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />;
                  } else if (log.category === 'status') {
                    badgeBg = 'bg-purple-50 text-purple-700 border-purple-200';
                    icon = <Activity className="w-3.5 h-3.5 text-purple-600" />;
                  } else if (log.category === 'creation') {
                    badgeBg = 'bg-sky-50 text-sky-700 border-sky-200';
                    icon = <ShieldCheck className="w-3.5 h-3.5 text-sky-600" />;
                  } else if (log.category === 'dispatch') {
                    badgeBg = 'bg-amber-50 text-amber-700 border-amber-200';
                    icon = <Truck className="w-3.5 h-3.5 text-amber-600" />;
                  } else if (log.category === 'edit' || log.action.toLowerCase().includes('edit') || log.action.toLowerCase().includes('due date')) {
                    badgeBg = 'bg-amber-50 text-amber-800 border-amber-200';
                    icon = <Pencil className="w-3.5 h-3.5 text-amber-600" />;
                  }

                  const parsedDiffs = parseDiffFromChangeText(log.changes || '', log.action);

                  return (
                    <div
                      key={log.id || index}
                      className="p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-300 text-xs shadow-2xs transition-all space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`p-1 rounded-md border ${badgeBg}`}>
                            {icon}
                          </span>
                          <span className="font-extrabold text-slate-900 text-xs">
                            {log.action}
                          </span>
                          
                          {/* Dedicated Who Modified Identifier */}
                          <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-indigo-50 text-indigo-900 border border-indigo-200/80 px-2 py-0.5 rounded-md shadow-2xs">
                            <UserCheck className="w-3 h-3 text-indigo-600" />
                            <span className="text-indigo-600 uppercase text-[9px] font-extrabold">Who:</span>
                            <span className="font-extrabold">{log.user || 'System Admin'}</span>
                          </span>
                        </div>

                        <span className="text-[10px] text-slate-400 font-mono font-medium flex items-center gap-1 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200">
                          <Clock className="w-3 h-3 text-slate-300" />
                          <span>{log.timestamp}</span>
                        </span>
                      </div>

                      {/* Structured Field Diffs: Original Value vs New Value */}
                      <div className="space-y-1.5 pt-0.5">
                        {parsedDiffs.map((diff, dIdx) => (
                          <div
                            key={dIdx}
                            className="p-2 bg-slate-50/80 rounded-lg border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                          >
                            <div className="flex items-center gap-1 font-extrabold text-slate-800 shrink-0">
                              <Sliders className="w-3 h-3 text-indigo-500 shrink-0" />
                              <span className="capitalize text-[11px]">{diff.fieldName}:</span>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                              {/* Original Value */}
                              <div className="flex items-center gap-1 bg-rose-50 text-rose-950 px-2 py-0.5 rounded-md border border-rose-200/90">
                                <span className="text-[9px] uppercase font-black text-rose-600">Original:</span>
                                <span className="font-semibold text-rose-900 line-through decoration-rose-400 decoration-2">
                                  {diff.oldValue}
                                </span>
                              </div>

                              <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />

                              {/* New Value */}
                              <div className="flex items-center gap-1 bg-emerald-50 text-emerald-950 px-2 py-0.5 rounded-md border border-emerald-200/90 font-bold">
                                <span className="text-[9px] uppercase font-black text-emerald-600">New:</span>
                                <span className="font-extrabold text-emerald-950">
                                  {diff.newValue}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-1 text-right">
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors cursor-pointer"
              >
                <span>View Full Dedicated History Tab</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        )}

        {/* TAB 2: DEDICATED MODIFICATION HISTORY TAB */}
        {activeTab === 'history' && (
          <div className="py-5 space-y-5">
            {/* History Header Banner */}
            <div className="bg-[#FAF8F5] text-stone-900 p-4.5 rounded-2xl shadow-xs border border-[#DFD8CC] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl border border-amber-200">
                    <History className="w-6 h-6 text-amber-800" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
                      <span>Bill #{bill.billNumber} Audit & Modification History</span>
                      <span className="text-xs bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full font-bold">
                        {auditLogsList.length} Total Log{auditLogsList.length === 1 ? '' : 's'}
                      </span>
                    </h3>
                    <p className="text-xs text-stone-600 font-medium mt-0.5">
                      Tracking rate edits, quantity changes, status updates, payments, and invoice revisions.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={handleCopyHistoryToClipboard}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl border border-[#DFD8CC] transition-all cursor-pointer shadow-2xs"
                    title="Copy modification history text to clipboard"
                  >
                    {copiedHistoryText ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-stone-600" />}
                    <span>{copiedHistoryText ? 'Copied!' : 'Copy Log'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportHistoryCsv}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-2xs transition-all cursor-pointer"
                    title="Export audit log history to CSV file"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-200" />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Stats Summary Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80 text-xs">
                <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60">
                  <span className="text-[10px] text-slate-400 font-medium block">Invoice Created Date</span>
                  <strong className="text-white font-bold text-xs">{formatDate(bill.date)}</strong>
                </div>
                <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60">
                  <span className="text-[10px] text-slate-400 font-medium block">Revisions / Edits</span>
                  <strong className="text-amber-300 font-bold text-xs">
                    {auditLogsList.filter(l => l.category === 'edit').length} Moded
                  </strong>
                </div>
                <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60">
                  <span className="text-[10px] text-slate-400 font-medium block">Payments Logged</span>
                  <strong className="text-emerald-300 font-bold text-xs">
                    {auditLogsList.filter(l => l.category === 'payment').length} Entries
                  </strong>
                </div>
                <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/60">
                  <span className="text-[10px] text-slate-400 font-medium block">Prints Executed</span>
                  <strong className="text-sky-300 font-bold text-xs">
                    {printLogs.length} Time{printLogs.length === 1 ? '' : 's'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Filters & Search Control Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                {[
                  { id: 'all', label: `All (${auditLogsList.length})` },
                  { id: 'edits', label: 'Rate & Qty Edits' },
                  { id: 'payments', label: 'Payments' },
                  { id: 'status', label: 'Status Updates' },
                  { id: 'dispatch', label: 'Dispatches' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAuditFilter(item.id as any)}
                    className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                      auditFilter === item.id
                        ? 'bg-indigo-600 text-white shadow-2xs font-extrabold'
                        : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="relative shrink-0 sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter modification history..."
                  value={historySearchQuery}
                  onChange={(e) => setHistorySearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:border-indigo-500 focus:outline-none font-medium text-slate-800"
                />
              </div>
            </div>

            {/* Audit History Timeline Cards */}
            <div className="space-y-3">
              {searchedHistoryLogs.length === 0 ? (
                <div className="p-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-center space-y-2">
                  <History className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-bold text-slate-600">No matching modification log entries found.</p>
                  <p className="text-[11px] text-slate-400">Try clearing your search terms or selecting another category filter.</p>
                </div>
              ) : (
                searchedHistoryLogs.map((log, index) => {
                  let badgeBg = 'bg-indigo-50 text-indigo-700 border-indigo-200';
                  let icon = <Pencil className="w-4 h-4 text-indigo-600" />;
                  let categoryLabel = 'Modification';

                  if (log.category === 'payment') {
                    badgeBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                    icon = <IndianRupee className="w-4 h-4 text-emerald-600" />;
                    categoryLabel = 'Payment Activity';
                  } else if (log.category === 'creation') {
                    badgeBg = 'bg-sky-50 text-sky-700 border-sky-200';
                    icon = <ShieldCheck className="w-4 h-4 text-sky-600" />;
                    categoryLabel = 'Invoice Created';
                  } else if (log.category === 'dispatch') {
                    badgeBg = 'bg-amber-50 text-amber-700 border-amber-200';
                    icon = <Truck className="w-4 h-4 text-amber-600" />;
                    categoryLabel = 'Dispatch & Logistics';
                  } else if (log.category === 'status') {
                    badgeBg = 'bg-purple-50 text-purple-700 border-purple-200';
                    icon = <Activity className="w-4 h-4 text-purple-600" />;
                    categoryLabel = 'Status Updated';
                  }

                  const changeSegments = log.changes
                    ? log.changes.split(' • ').map((s) => s.trim()).filter(Boolean)
                    : [];

                  return (
                    <div
                      key={log.id || index}
                      className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-2xs hover:shadow-xs hover:border-indigo-300 transition-all space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-2.5">
                          <span className={`p-2 rounded-xl border ${badgeBg} shrink-0`}>
                            {icon}
                          </span>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-slate-900 text-sm">
                                {log.action}
                              </span>
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${badgeBg}`}>
                                {categoryLabel}
                              </span>
                              {log.user && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                                  <User className="w-2.5 h-2.5 text-slate-400" />
                                  <span>{log.user}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-[11px] text-slate-400 font-mono font-medium flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200/80">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>{log.timestamp}</span>
                        </div>
                      </div>

                      {changeSegments.length > 0 ? (
                        <div className="pl-1 space-y-1.5 pt-1">
                          <div className="flex flex-wrap gap-1.5">
                            {changeSegments.map((segment, sIdx) => {
                              const isRateOrQty = /rate|qty|price|amount|sale|cost/i.test(segment);
                              const isStatus = /status/i.test(segment);
                              return (
                                <span
                                  key={sIdx}
                                  className={`text-xs px-2.5 py-1 rounded-xl font-medium border leading-normal ${
                                    isRateOrQty
                                      ? 'bg-amber-50 text-amber-950 border-amber-200/90 font-semibold'
                                      : isStatus
                                      ? 'bg-purple-50 text-purple-950 border-purple-200/90 font-semibold'
                                      : 'bg-slate-50 text-slate-700 border-slate-200'
                                  }`}
                                >
                                  {segment}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      ) : log.changes ? (
                        <p className="text-xs text-slate-600 pl-1 leading-relaxed">
                          {log.changes}
                        </p>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Persistent Sticky Footer */}
        <div className="sticky bottom-0 z-30 bg-[#FAF7F2] text-stone-800 p-3.5 -mx-6 -mb-6 mt-6 rounded-b-2xl border-t border-[#DFD8CC] shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 text-xs">
            <div className="hidden md:flex items-center gap-2 pr-3 border-r border-[#DFD8CC]">
              <span className="text-stone-500 font-medium">Invoice:</span>
              <span className="font-mono font-black text-amber-800">#{bill.billNumber}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-stone-500">Items:</span>
              <strong className="text-stone-800">{bill.items?.length || 0}</strong>
            </div>
            <div className="flex items-center gap-2 pl-2 border-l border-[#DFD8CC]">
              <span className="text-stone-500">Total:</span>
              <strong className="text-emerald-700 font-black">{formatCurrency(bill.totalSaleAmount)}</strong>
            </div>
            {bill.customerBalanceDue > 0 && (
              <div className="flex items-center gap-2 pl-2 border-l border-[#DFD8CC]">
                <span className="text-stone-500">Due:</span>
                <strong className="text-rose-700 font-black">{formatCurrency(bill.customerBalanceDue)}</strong>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap justify-end">
            <button
              type="button"
              onClick={() => setShowWaModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Share via WhatsApp Business API for Bill #${bill.billNumber}`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Share via WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={() => setIsA5PrintOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-black bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
              title={`Quick Print invoice (Alt+P) for ${bill.customerName} (Format: ${customerPrintPreference})`}
            >
              <Printer className="w-4 h-4 text-indigo-200" />
              <span>Quick Print</span>
              <kbd className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold bg-indigo-900/90 text-indigo-100 rounded border border-indigo-400/30 ml-0.5 shadow-2xs">
                Alt+P
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => generateBillInvoicePdf(bill)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl transition-colors cursor-pointer"
              title="Download formatted Tax Invoice PDF"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-extrabold bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>

      {showEwayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-xl w-full p-6 text-stone-800 border border-[#DFD8CC] space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
              <div className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-700" />
                <h3 className="font-bold text-stone-900 text-base">E-Way Bill Direct Portal Generator</h3>
              </div>
              <button
                onClick={() => setShowEwayModal(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-amber-50/80 p-3.5 rounded-xl border border-amber-200 text-xs space-y-2 text-amber-950">
              <div className="flex justify-between font-bold">
                <span>Invoice #: {bill.billNumber}</span>
                <span>Date: {formatDate(bill.date)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1 border-t border-amber-200">
                <div>Consignee: <strong>{bill.customerName}</strong></div>
                <div>Taxable Value: <strong>{formatCurrency(bill.subtotalSale)}</strong></div>
                <div>Transport: <strong>{bill.transportName || 'Shreeji Transport'}</strong></div>
                <div>LR / Bilty #: <strong>{bill.lrNumber || 'LR-991'}</strong></div>
                <div>HSN Code: <strong>3923 (Poly Bags)</strong></div>
                <div>GST Amount: <strong>{formatCurrency(bill.gstAmountSale)}</strong></div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-stone-700">Govt E-Way Portal Payload (JSON):</label>
                <button
                  onClick={handleCopyEwayJson}
                  className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer border border-amber-200"
                >
                  {copiedEwayJson ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied Payload!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-700" />
                      <span>Copy Payload JSON</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 bg-[#F5F2EB] text-stone-800 font-mono text-[10px] rounded-xl overflow-x-auto max-h-48 border border-[#DFD8CC]">
                {JSON.stringify(ewayPayload, null, 2)}
              </pre>
            </div>

            <div className="flex justify-between items-center pt-2">
              <a
                href="https://ewaybillgst.gov.in"
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                <span>Open ewaybillgst.gov.in →</span>
              </a>
              <button
                onClick={() => setShowEwayModal(false)}
                className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Business API Link Generator Modal */}
      {showWaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-xl w-full p-6 text-stone-800 border border-[#DFD8CC] space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-100 text-emerald-800 rounded-xl border border-emerald-200">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-stone-900 text-base flex items-center gap-2">
                    <span>WhatsApp Business API Link Generator</span>
                    <span className="text-[10px] font-extrabold bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded-full border border-emerald-300">
                      Pre-filled Link
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500">
                    Instant 1-click payment reminder link formatted for WhatsApp Business API
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowWaModal(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Invoice & Client Summary Card */}
            <div className="bg-emerald-50/80 p-3.5 rounded-xl border border-emerald-200 text-xs space-y-2 text-emerald-950">
              <div className="flex items-center justify-between font-bold">
                <span className="text-emerald-900 text-sm">Customer: {bill.customerName}</span>
                <span className="bg-emerald-200/80 text-emerald-900 px-2 py-0.5 rounded font-extrabold text-[11px]">
                  Bill #{bill.billNumber}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] pt-2 border-t border-emerald-200/80">
                <div>
                  <span className="text-emerald-700 block font-medium">Invoice Date:</span>
                  <span className="font-bold">{formatDate(bill.date)}</span>
                </div>
                <div>
                  <span className="text-emerald-700 block font-medium">Billed Amount:</span>
                  <span className="font-bold">{formatCurrency(bill.totalSaleAmount)}</span>
                </div>
                <div>
                  <span className="text-emerald-700 block font-medium">Total Received:</span>
                  <span className="font-bold text-emerald-800">{formatCurrency(bill.customerPaidAmount)}</span>
                </div>
                <div className="col-span-2 sm:col-span-3 bg-white/80 p-2 rounded-lg border border-emerald-300 flex items-center justify-between">
                  <span className="font-extrabold text-rose-700">OUTSTANDING BALANCE DUE:</span>
                  <span className="font-black text-rose-800 text-sm">{formatCurrency(bill.customerBalanceDue)}</span>
                </div>
              </div>
            </div>

            {/* Recipient Phone Number Field */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>Recipient WhatsApp Phone Number:</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={waPhoneInput}
                  onChange={(e) => setWaPhoneInput(e.target.value)}
                  placeholder="e.g. 9825012345 or +919825012345"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                />
                <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap">
                  (Auto-formatted: {formatPhoneForWhatsApp(waPhoneInput)})
                </span>
              </div>
            </div>

            {/* Live WhatsApp Message Preview */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs font-bold text-slate-700">Pre-filled WhatsApp Message Preview:</label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyWhatsAppSummary}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                    title="Copy full itemized WhatsApp summary text"
                  >
                    {copiedWaSummary ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Copied Summary!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Copy Full Summary</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyWaMessage}
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedWaMsg ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied Message!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Reminder Message</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className="p-3 bg-[#F5F2EB] text-stone-800 font-sans text-xs rounded-xl whitespace-pre-wrap leading-relaxed border border-[#DFD8CC] max-h-48 overflow-y-auto">
                {getWhatsAppMessageText()}
              </div>
            </div>

            {/* Generated WhatsApp Business API Link */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">Formatted WhatsApp Business API Link:</label>
                <button
                  type="button"
                  onClick={handleCopyWaLink}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  {copiedWaLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied API Link!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>
              <input
                type="text"
                readOnly
                value={getWhatsAppBusinessApiUrl()}
                className="w-full px-3 py-2 text-[11px] bg-slate-50 border border-slate-300 rounded-xl font-mono text-slate-600 select-all"
              />
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <span className="text-[11px] text-slate-400">
                Compatible with WhatsApp Web & WhatsApp Business App
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowWaModal(false)}
                  className="flex-1 sm:flex-initial px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleOpenWhatsAppLink}
                  className="flex-1 sm:flex-initial px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Open WhatsApp Business Link</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* UPI Payment Link Generator Modal */}
      {showPaymentLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-xl w-full p-6 text-stone-800 border border-[#DFD8CC] space-y-4 my-8">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E5DFD5] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-amber-700 text-white rounded-xl shadow-xs">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-stone-900 text-base flex items-center gap-2">
                    <span>UPI Payment Link Generator</span>
                    <span className="text-[10px] font-extrabold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                      Instant Collections
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500">
                    Generate standard UPI deep-link for Bill #{bill.billNumber}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentLinkModal(false)}
                className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Bill & Outstanding Summary Card */}
            <div className="bg-[#FAF7F2] text-stone-900 p-4 rounded-2xl border border-[#DFD8CC] shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-stone-500 block">Customer</span>
                  <strong className="text-sm font-extrabold text-stone-900">{bill.customerName}</strong>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-stone-500 block">Invoice Reference</span>
                  <span className="bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-md font-extrabold text-xs">
                    Bill #{bill.billNumber}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#DFD8CC] text-xs">
                <div>
                  <span className="text-[10px] text-stone-500 block font-medium">Billed Amount:</span>
                  <span className="font-bold text-stone-900">{formatCurrency(bill.totalSaleAmount)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block font-medium">Amount Paid:</span>
                  <span className="font-bold text-emerald-700">{formatCurrency(bill.customerPaidAmount)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-amber-800 block font-bold">Outstanding Balance:</span>
                  <span className="font-black text-amber-800 text-sm">
                    {formatCurrency(bill.customerBalanceDue > 0 ? bill.customerBalanceDue : bill.totalSaleAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* UPI Settings Config (VPA ID & Payee Name) */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Business UPI Account Settings:</span>
                </span>
                <span className="text-[10px] text-slate-400 font-medium">Saved locally</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Payee UPI VPA ID:</label>
                  <input
                    type="text"
                    value={upiVpaInput}
                    onChange={(e) => handleSaveUpiConfig(e.target.value, payeeNameInput)}
                    placeholder="e.g. yourcompany@bankupi"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-0.5">Payee Display Name:</label>
                  <input
                    type="text"
                    value={payeeNameInput}
                    onChange={(e) => handleSaveUpiConfig(upiVpaInput, e.target.value)}
                    placeholder="e.g. Jainam ERP"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>

            {/* Generated UPI Deep Link String */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Generated UPI Deep-Link (Click to copy):</span>
                </label>
                <button
                  type="button"
                  onClick={handleCopyUpiDeepLink}
                  className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                >
                  {copiedUpiDeepLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied UPI Link!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Deep Link</span>
                    </>
                  )}
                </button>
              </div>
              <input
                type="text"
                readOnly
                value={getUpiDeepLink()}
                className="w-full px-3 py-2 text-[11px] bg-[#F5F2EB] text-amber-900 border border-[#DFD8CC] rounded-xl font-mono select-all font-semibold"
              />
            </div>

            {/* Recipient WhatsApp Phone & WhatsApp Share Message Preview */}
            <div className="space-y-2 pt-1 border-t border-[#DFD8CC]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="text-xs font-bold text-stone-700 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WhatsApp Payment Request Message:</span>
                </label>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={paymentWaPhone}
                    onChange={(e) => setPaymentWaPhone(e.target.value)}
                    placeholder="Recipient Phone"
                    className="w-36 px-2.5 py-1 text-xs border border-[#DFD8CC] rounded-lg font-mono font-bold text-stone-800 bg-white"
                  />
                  <button
                    type="button"
                    onClick={handleCopyPaymentWaMsg}
                    className="inline-flex items-center gap-1 text-xs font-bold text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 px-2 py-1 rounded-lg transition-colors cursor-pointer border border-[#DFD8CC]"
                  >
                    {copiedPaymentWaMsg ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-stone-600" />}
                    <span>{copiedPaymentWaMsg ? 'Copied' : 'Copy Text'}</span>
                  </button>
                </div>
              </div>

              <div className="p-3 bg-[#F5F2EB] text-stone-800 font-sans text-xs rounded-xl whitespace-pre-wrap leading-relaxed border border-[#DFD8CC] max-h-36 overflow-y-auto">
                {getUpiWhatsAppShareText()}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <a
                href={getUpiDeepLink()}
                className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
                title="Attempt opening directly in default UPI App on supported mobile devices"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Test Open in UPI App</span>
              </a>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setShowPaymentLinkModal(false)}
                  className="px-4 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors cursor-pointer w-full sm:w-auto"
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={handleSharePaymentOnWhatsApp}
                  className="px-4 py-2 text-xs font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Share via WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A4/A5 Print & PDF Export Modal */}
      <AnimatePresence>
        {isA5PrintOpen && (
          <A5PrintInvoiceModal
            bill={bill}
            initialPaperSize={customerPrintPreference}
            autoPrint={autoPrintRequested}
            onClose={() => {
              setIsA5PrintOpen(false);
              setAutoPrintRequested(false);
            }}
            onRecordPrint={(fmt) => handleRecordPrintLog(fmt)}
            onSaveCustomerPreference={(fmt) => handleSetCustomerPrintPreference(fmt)}
          />
        )}
      </AnimatePresence>

      {/* Dedicated Email Invoice Modal */}
      <AnimatePresence>
        {isEmailModalOpen && (
          <EmailInvoiceModal
            isOpen={isEmailModalOpen}
            onClose={() => setIsEmailModalOpen(false)}
            bill={bill}
            party={customerParty || undefined}
            onEmailSent={(recipient, method) => {
              recordOfflineAction?.(
                'EMAIL_INVOICE',
                `✉️ Dispatched Tax Invoice #${bill.billNumber} to ${recipient} via ${method}`
              );
            }}
          />
        )}
      </AnimatePresence>

      {/* Simplified Print Receipt Modal (Suppresses all buttons & navigation elements on print) */}
      <AnimatePresence>
        {showPrintReceiptModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="bg-[#FAF8F5] rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-[#DFD8CC] my-6"
            >
            {/* Top Bar - Hidden during print */}
            <div className="bg-[#FAF7F2] text-stone-900 p-4 flex items-center justify-between no-print border-b border-[#DFD8CC]">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-100 text-amber-800 rounded-xl border border-amber-200">
                  <ReceiptText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-stone-900">Simplified Print Receipt View</h3>
                  <p className="text-[11px] text-stone-500">Clean customer slip • Suppresses buttons & navigation on print</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex bg-[#F5F2EB] p-0.5 rounded-lg border border-[#DFD8CC] text-xs">
                  <button
                    type="button"
                    onClick={() => setReceiptLayout('standard')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                      receiptLayout === 'standard' ? 'bg-amber-700 text-white' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    A5/A4 Slip
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceiptLayout('thermal')}
                    className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                      receiptLayout === 'thermal' ? 'bg-amber-700 text-white' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    POS (80mm)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handlePrintReceipt}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl transition-all cursor-pointer shadow-xs active:scale-95"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPrintReceiptModal(false)}
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Receipt Document Container */}
            <div className="p-6 overflow-y-auto max-h-[80vh] bg-slate-50/50">
              <div
                className={`printable-receipt-card ${printContainerClass} bg-white rounded-xl border border-slate-200 p-6 shadow-sm mx-auto text-slate-900 ${
                  receiptLayout === 'thermal' ? 'max-w-sm text-xs font-mono' : 'max-w-xl font-sans text-sm'
                }`}
              >
                {/* Header */}
                <div className="text-center pb-4 border-b border-slate-300 space-y-1">
                  {typeof window !== 'undefined' && localStorage.getItem('jainam_company_logo') && (
                    <img
                      src={localStorage.getItem('jainam_company_logo')!}
                      alt="Company Logo"
                      className="h-12 w-auto max-w-[140px] mx-auto object-contain mb-2"
                    />
                  )}
                  <h2 className={`font-black tracking-tight text-slate-900 ${receiptLayout === 'thermal' ? 'text-base' : 'text-xl'}`}>
                    {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP'}
                  </h2>
                  <p className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                    {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_subtitle') || 'Industrial Packaging Material & Allied Services') : 'Industrial Packaging Material & Allied Services'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_address') || 'Jainam Corp & Allied Services (JCA Services)') : 'Jainam Corp & Allied Services (JCA Services)'}
                  </p>
                  {bill.customerTaxType === 'gst' && typeof window !== 'undefined' && localStorage.getItem('jainam_company_gstin') && (
                    <p className="text-[11px] font-bold text-slate-700">GSTIN: {localStorage.getItem('jainam_company_gstin')}</p>
                  )}
                </div>

                {/* Receipt Title & Meta */}
                <div className="py-3 border-b border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase text-teal-800 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                      {bill.customerTaxType === 'gst' ? 'TAX INVOICE RECEIPT' : 'DELIVERY & PAYMENT SLIP'}
                    </span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      bill.customerBalanceDue <= 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : bill.customerPaidAmount > 0
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}>
                      {bill.customerBalanceDue <= 0 ? 'FULLY PAID' : bill.customerPaidAmount > 0 ? 'PARTIALLY PAID' : 'PAYMENT DUE'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                    <div>
                      <span className="text-slate-500 font-medium">Receipt / Bill #:</span>{' '}
                      <strong className="text-slate-900">{bill.billNumber}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 font-medium">Date:</span>{' '}
                      <strong className="text-slate-900">{formatDate(bill.date)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 font-medium">Customer:</span>{' '}
                      <strong className="text-slate-900">{bill.customerName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 font-medium">Phone:</span>{' '}
                      <strong className="text-slate-900">{bill.customerWhatsapp || 'N/A'}</strong>
                    </div>
                    {bill.transportName && (
                      <div className="col-span-2">
                        <span className="text-slate-500 font-medium">Transport:</span>{' '}
                        <strong className="text-slate-900">{bill.transportName} {bill.lrNumber ? `(LR: ${bill.lrNumber})` : ''}</strong>
                      </div>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="py-3">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b-2 border-slate-900 text-slate-800">
                        <th className="py-1.5 font-bold">Item Description</th>
                        <th className="py-1.5 font-bold text-center">Qty</th>
                        <th className="py-1.5 font-bold text-right">Rate</th>
                        <th className="py-1.5 font-bold text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(itemSearchQuery.trim() ? filteredItems : bill.items).map((item, idx) => (
                        <tr key={idx} className="align-top">
                          <td className="py-1.5 pr-2">
                            <div className="font-bold text-slate-900">{item.description}</div>
                            {(item.micronGauge || item.bagWidthInches) && (
                              <div className="text-[10px] text-slate-500">
                                {item.micronGauge ? `${item.micronGauge} Micron` : ''}
                                {item.bagWidthInches && item.bagLengthInches ? ` • ${item.bagWidthInches}"x${item.bagLengthInches}"` : ''}
                              </div>
                            )}
                          </td>
                          <td className="py-1.5 text-center font-semibold text-slate-800">
                            {item.sellQty} {item.sellUnit}
                          </td>
                          <td className="py-1.5 text-right font-medium text-slate-700">
                            {formatCurrency(item.sellRate)}
                          </td>
                          <td className="py-1.5 text-right font-bold text-slate-900">
                            {formatCurrency(item.sellAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Financial Totals */}
                <div className="pt-3 border-t-2 border-slate-900 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span>{formatCurrency(bill.subtotalSale)}</span>
                  </div>
                  {bill.gstAmountSale > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>GST (18%):</span>
                      <span>{formatCurrency(bill.gstAmountSale)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-black text-slate-900 pt-1 border-t border-slate-200">
                    <span>Total Amount:</span>
                    <span>{formatCurrency(bill.totalSaleAmount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-700 font-semibold">
                    <span>Amount Paid:</span>
                    <span className="text-emerald-700">{formatCurrency(bill.customerPaidAmount)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-black pt-1 border-t border-dashed border-slate-300">
                    <span>Balance Due:</span>
                    <span className={bill.customerBalanceDue > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                      {formatCurrency(bill.customerBalanceDue)}
                    </span>
                  </div>
                </div>

                {/* Payment UPI QR Code Box if balance due */}
                {bill.customerBalanceDue > 0 && (upiVpaInput || getGlobalBankDetails().upiId) && (
                  <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">Pay Outstanding via UPI</div>
                      <div className="text-[10px] text-slate-500">Scan QR Code or UPI ID: <span className="font-mono font-bold text-indigo-700">{upiVpaInput || getGlobalBankDetails().upiId}</span></div>
                      <div className="text-[10px] font-bold text-rose-700 mt-0.5">Payable Amount: {formatCurrency(bill.customerBalanceDue)}</div>
                    </div>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(`upi://pay?pa=${encodeURIComponent(upiVpaInput || getGlobalBankDetails().upiId)}&pn=${encodeURIComponent(payeeNameInput || getGlobalBankDetails().accountHolderName || 'Jainam ERP')}&am=${bill.customerBalanceDue}&cu=INR&tn=Invoice%20${bill.billNumber}`)}`}
                      alt="Payment QR"
                      className="w-16 h-16 rounded border border-slate-300 shrink-0"
                    />
                  </div>
                )}

                {/* Declaration & Signatures */}
                <div className="mt-6 pt-4 border-t border-slate-300 flex items-end justify-between text-[10px] text-slate-600">
                  <div>
                    <p className="font-semibold text-slate-800">Terms & Conditions:</p>
                    <p>1. Goods once sold will not be taken back.</p>
                    <p>2. Subject to company jurisdiction.</p>
                    <p className="mt-3 font-semibold text-slate-800">Receiver's Signature: __________________</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900">
                      For {typeof window !== 'undefined' ? (localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP') : 'JAINAM ERP'}
                    </p>
                    <div className="h-10"></div>
                    <p className="font-semibold text-slate-800">Authorised Signatory</p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* QUICK PAY ENTRY MODAL */}
      <AnimatePresence>
        {showQuickPayModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 overflow-y-auto no-print"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowQuickPayModal(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200/90 my-8"
            >
              {/* MODAL HEADER */}
              <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white p-5 flex items-center justify-between border-b border-emerald-700">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-500/20 text-emerald-300 rounded-xl border border-emerald-400/30">
                    <Zap className="w-5 h-5 text-emerald-300 fill-emerald-300" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                      <span>Quick Payment Entry</span>
                    </h3>
                    <p className="text-xs text-emerald-200/80 mt-0.5">
                      Rapid collection entry for Bill <span className="font-mono font-bold text-white">#{bill.billNumber}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowQuickPayModal(false)}
                  className="p-1.5 text-emerald-200 hover:text-white bg-emerald-950/40 hover:bg-emerald-950/60 rounded-xl transition-all cursor-pointer"
                  title="Close Quick Pay"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* SUMMARY FINANCIAL BOX */}
              <div className="p-4 bg-emerald-50/60 border-b border-emerald-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500 font-medium block">Customer</span>
                  <strong className="text-slate-900 text-sm font-black">{bill.customerName}</strong>
                </div>

                <div className="text-right">
                  <span className="text-slate-500 font-medium block">Outstanding Balance</span>
                  <span className="text-base font-black text-rose-700">
                    {formatCurrency(bill.customerBalanceDue)}
                  </span>
                </div>
              </div>

              {/* QUICK PAY FORM */}
              <form onSubmit={handleQuickPaySubmit} className="p-5 space-y-4">
                {/* Quick Preset Buttons */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Quick Fill Amount Presets
                  </label>
                  <div className="grid grid-cols-3 gap-2 text-xs font-extrabold">
                    <button
                      type="button"
                      onClick={() => setQuickPayAmount(bill.customerBalanceDue.toString())}
                      className={`py-2 px-3 rounded-xl border transition-all cursor-pointer ${
                        parseFloat(quickPayAmount) === bill.customerBalanceDue
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      100% Full ({formatCurrency(bill.customerBalanceDue)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickPayAmount((bill.customerBalanceDue * 0.5).toFixed(2))}
                      className={`py-2 px-3 rounded-xl border transition-all cursor-pointer ${
                        parseFloat(quickPayAmount) === Math.round(bill.customerBalanceDue * 0.5)
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      50% Partial ({formatCurrency(bill.customerBalanceDue * 0.5)})
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickPayAmount('')}
                      className="py-2 px-3 bg-white text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 transition-all cursor-pointer"
                    >
                      Custom Amount
                    </button>
                  </div>
                </div>

                {/* Amount Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Payment Amount Received (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      max={bill.customerBalanceDue}
                      required
                      value={quickPayAmount}
                      onChange={(e) => setQuickPayAmount(e.target.value)}
                      placeholder="Enter amount"
                      className="w-full pl-8 pr-4 py-2.5 text-sm font-black text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Payment Mode Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Payment Mode <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold">
                    {[
                      { id: 'bank_transfer', label: 'Bank Transfer' },
                      { id: 'upi', label: 'UPI / GPay' },
                      { id: 'qr_code', label: 'QR Code' },
                      { id: 'cash', label: 'Cash' },
                      { id: 'cheque', label: 'Cheque' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setQuickPayMode(m.id as PaymentMode)}
                        className={`py-2 px-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          quickPayMode === m.id
                            ? 'bg-slate-900 text-white border-slate-900 shadow-2xs font-extrabold'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date & Reference */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Payment Date
                    </label>
                    <input
                      type="date"
                      required
                      value={quickPayDate}
                      onChange={(e) => setQuickPayDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Reference / UTR / Cheque No.
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. UTR12345678"
                      value={quickPayRef}
                      onChange={(e) => setQuickPayRef(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* Optional Contra Auto-Settle Manufacturer */}
                {bill.manufacturerBalanceDue > 0 && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      id="quickPayAutoMfg"
                      checked={quickPayAutoMfg}
                      onChange={(e) => setQuickPayAutoMfg(e.target.checked)}
                      className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500 cursor-pointer"
                    />
                    <label htmlFor="quickPayAutoMfg" className="text-xs text-amber-900 font-medium cursor-pointer">
                      Also pass payment to Manufacturer PO (Contra Settle up to {formatCurrency(bill.manufacturerBalanceDue)})
                    </label>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowQuickPayModal(false)}
                    className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Record Payment & Settle</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPaymentQRModal && (
          <PaymentQRModal
            bill={bill}
            amountToPay={bill.customerBalanceDue}
            customer={parties?.find((p) => p.id === bill.customerId || p.name.toLowerCase() === bill.customerName.toLowerCase()) || null}
            onClose={() => setShowPaymentQRModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Delete Bill Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4 animate-in fade-in duration-200">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#FAF8F5] rounded-2xl shadow-2xl border border-[#DFD8CC] p-6 max-w-md w-full space-y-4"
            >
              <div className="flex items-center gap-3 text-rose-600">
                <div className="p-3 bg-rose-100 rounded-2xl">
                  <Trash2 className="w-6 h-6 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Delete Bill #{bill.billNumber}?</h3>
                  <p className="text-xs text-slate-500 font-medium">This action is permanent and cannot be undone.</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                Are you sure you want to delete invoice <strong className="text-slate-900">#{bill.billNumber}</strong> for <strong className="text-slate-900">{bill.customerName}</strong> (<span className="font-bold text-slate-900">{formatCurrency(bill.grandTotal)}</span>)?
              </p>
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onDeleteBill) {
                      onDeleteBill(bill.id);
                    }
                    setShowDeleteConfirm(false);
                    onClose();
                  }}
                  className="px-4 py-2 text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Yes, Delete Bill</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
        {/* Document Camera Scanner Modal */}
        <DocumentCameraModal
          isOpen={isScanModalOpen}
          onClose={() => setIsScanModalOpen(false)}
          onCaptureAttachments={(newScans) => {
            if (onUpdateBill && bill) {
              const updated = {
                ...bill,
                attachments: [...(bill.attachments || []), ...newScans],
              };
              onUpdateBill(updated);
            }
          }}
          title="Scan Receipt / Physical Document"
          targetName={`Bill #${bill.billNumber} (${bill.customerName})`}
          existingAttachments={bill.attachments || []}
        />

        {/* Viewing Attachment Zoom Lightbox Modal */}
        {viewingAttachment && (
          <div className="fixed inset-0 z-60 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-4xl w-full p-4 space-y-3 text-white shadow-2xl flex flex-col justify-between max-h-[92vh]">
              {/* Lightbox Top Control Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 bg-emerald-600 text-white rounded-lg">
                    <Eye className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="font-extrabold text-sm text-white">{viewingAttachment.name}</h4>
                    <p className="text-[11px] text-slate-400">
                      Captured: {new Date(viewingAttachment.capturedAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Lightbox Toolbar Controls */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {/* Zoom Out */}
                  <button
                    type="button"
                    onClick={() => setAttachmentZoomLevel((prev) => Math.max(0.5, prev - 0.25))}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                    title="Zoom Out (-25%)"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>

                  {/* Reset Zoom */}
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentZoomLevel(1);
                      setAttachmentRotation(0);
                    }}
                    className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                    title="Reset Zoom & Rotation"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>{Math.round(attachmentZoomLevel * 100)}%</span>
                  </button>

                  {/* Zoom In */}
                  <button
                    type="button"
                    onClick={() => setAttachmentZoomLevel((prev) => Math.min(3, prev + 0.25))}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                    title="Zoom In (+25%)"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>

                  <div className="w-px h-5 bg-slate-700 mx-1" />

                  {/* Rotate CCW */}
                  <button
                    type="button"
                    onClick={() => setAttachmentRotation((prev) => (prev - 90) % 360)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    title="Rotate Counter-Clockwise (-90°)"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  {/* Rotate CW */}
                  <button
                    type="button"
                    onClick={() => setAttachmentRotation((prev) => (prev + 90) % 360)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                    title="Rotate Clockwise (+90°)"
                  >
                    <RotateCw className="w-4 h-4" />
                  </button>

                  <div className="w-px h-5 bg-slate-700 mx-1" />

                  {/* Download */}
                  <a
                    href={viewingAttachment.url}
                    download={viewingAttachment.name || `Scan_Bill_${bill.billNumber}.jpg`}
                    className="p-1.5 bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                    title="Download High-Res Scan"
                  >
                    <Download className="w-4 h-4" />
                  </a>

                  {/* Close */}
                  <button
                    type="button"
                    onClick={() => {
                      setViewingAttachment(null);
                      setAttachmentZoomLevel(1);
                      setAttachmentRotation(0);
                    }}
                    className="p-1.5 bg-slate-800 hover:bg-rose-600 text-slate-400 hover:text-white rounded-lg transition-colors cursor-pointer ml-1"
                    title="Close Full Zoom View"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Lightbox Image Container */}
              <div className="min-h-[50vh] max-h-[70vh] overflow-auto flex items-center justify-center bg-slate-950 rounded-xl p-4 border border-slate-800 relative">
                <div
                  className="transition-transform duration-200 ease-out flex items-center justify-center"
                  style={{
                    transform: `scale(${attachmentZoomLevel}) rotate(${attachmentRotation}deg)`,
                  }}
                >
                  <img
                    src={viewingAttachment.url}
                    alt={viewingAttachment.name}
                    className="max-w-full max-h-[62vh] object-contain rounded-lg shadow-2xl"
                  />
                </div>
              </div>

              {/* Lightbox Bottom Footer & Gallery Navigation */}
              <div className="flex items-center justify-between text-xs text-slate-400 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-2">
                  {bill.attachments && bill.attachments.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const currentIndex = (bill.attachments || []).findIndex((a) => a.id === viewingAttachment.id);
                          if (currentIndex > 0) {
                            setViewingAttachment((bill.attachments || [])[currentIndex - 1]);
                            setAttachmentZoomLevel(1);
                            setAttachmentRotation(0);
                          }
                        }}
                        disabled={(bill.attachments || []).findIndex((a) => a.id === viewingAttachment.id) === 0}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Prev Scan</span>
                      </button>

                      <span className="text-[11px] font-bold text-slate-500 px-1">
                        {((bill.attachments || []).findIndex((a) => a.id === viewingAttachment.id) + 1)} / {bill.attachments.length}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          const currentIndex = (bill.attachments || []).findIndex((a) => a.id === viewingAttachment.id);
                          if (currentIndex < (bill.attachments || []).length - 1) {
                            setViewingAttachment((bill.attachments || [])[currentIndex + 1]);
                            setAttachmentZoomLevel(1);
                            setAttachmentRotation(0);
                          }
                        }}
                        disabled={(bill.attachments || []).findIndex((a) => a.id === viewingAttachment.id) === (bill.attachments || []).length - 1}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <span>Next Scan</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setViewingAttachment(null);
                    setAttachmentZoomLevel(1);
                    setAttachmentRotation(0);
                  }}
                  className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl cursor-pointer transition-colors"
                >
                  Close Lightbox
                </button>
              </div>
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Dedicated Audit Trail Modal Dialog */}
      <AnimatePresence>
        {showAuditTrailModal && bill && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-200 no-print">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-[#FAF8F5] rounded-2xl shadow-2xl border border-[#DFD8CC] w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden text-stone-800"
            >
              {/* Modal Header */}
              <div className="bg-[#FAF7F2] text-stone-900 p-4 sm:p-5 flex items-center justify-between gap-4 border-b border-[#DFD8CC] shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-emerald-100 text-emerald-800 rounded-xl border border-emerald-200 shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-black tracking-tight text-stone-900">
                        Bill Audit Trail & Change History
                      </h2>
                      <span className="text-xs bg-emerald-100 text-emerald-900 border border-emerald-300 px-2.5 py-0.5 rounded-full font-extrabold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Immutable Record</span>
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 font-medium mt-0.5">
                      Bill #{bill.billNumber} • Customer: {bill.customerName} • Date: {formatDate(bill.date)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAuditTrailModal(false)}
                  className="p-1.5 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
                  title="Close Audit Trail Window"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Content - Scrollable */}
              <div className="p-4 sm:p-6 overflow-y-auto space-y-5 bg-slate-50/50 flex-1">
                {/* Stats Summary Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] text-slate-500 font-bold block">Total Recorded Events</span>
                    <strong className="text-slate-900 font-black text-sm">{auditLogsList.length} Entries</strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] text-slate-500 font-bold block">Payment Logs</span>
                    <strong className="text-emerald-700 font-black text-sm">
                      {auditLogsList.filter(l => l.category === 'payment').length} Logged
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] text-slate-500 font-bold block">Status Updates</span>
                    <strong className="text-purple-700 font-black text-sm">
                      {auditLogsList.filter(l => l.category === 'status').length} Updates
                    </strong>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[11px] text-slate-500 font-bold block">Revisions / Edits</span>
                    <strong className="text-amber-700 font-black text-sm">
                      {auditLogsList.filter(l => l.category === 'edit' || l.category === 'creation').length} Revisions
                    </strong>
                  </div>
                </div>

                {/* Filters & Search Toolbar */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                    {[
                      { id: 'all', label: `All (${auditLogsList.length})` },
                      { id: 'payments', label: 'Payment Logs' },
                      { id: 'edits', label: 'Edits & Creation' },
                      { id: 'status', label: 'Status Updates' },
                      { id: 'dispatch', label: 'Dispatches' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setAuditFilter(item.id as any)}
                        className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                          auditFilter === item.id
                            ? 'bg-indigo-600 text-white shadow-2xs font-extrabold'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative shrink-0 sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filter audit trail entries..."
                      value={historySearchQuery}
                      onChange={(e) => setHistorySearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:border-indigo-500 focus:outline-none font-medium text-slate-800"
                    />
                  </div>
                </div>

                {/* Chronological Timeline Feed */}
                <div className="space-y-3">
                  {searchedHistoryLogs.length === 0 ? (
                    <div className="p-10 bg-white rounded-2xl border border-dashed border-slate-200 text-center space-y-2">
                      <History className="w-10 h-10 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-slate-600">No matching audit trail entries found.</p>
                      <p className="text-[11px] text-slate-400">Try clearing your search query or selecting a different category filter.</p>
                    </div>
                  ) : (
                    searchedHistoryLogs.map((log, index) => {
                      let badgeBg = 'bg-indigo-50 text-indigo-700 border-indigo-200';
                      let icon = <Pencil className="w-4 h-4 text-indigo-600" />;
                      let categoryLabel = 'Bill Revision';

                      if (log.category === 'payment') {
                        badgeBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                        icon = <IndianRupee className="w-4 h-4 text-emerald-600" />;
                        categoryLabel = 'Payment Log';
                      } else if (log.category === 'creation') {
                        badgeBg = 'bg-sky-50 text-sky-700 border-sky-200';
                        icon = <ShieldCheck className="w-4 h-4 text-sky-600" />;
                        categoryLabel = 'Invoice Created';
                      } else if (log.category === 'dispatch') {
                        badgeBg = 'bg-amber-50 text-amber-700 border-amber-200';
                        icon = <Truck className="w-4 h-4 text-amber-600" />;
                        categoryLabel = 'Dispatch Log';
                      } else if (log.category === 'status') {
                        badgeBg = 'bg-purple-50 text-purple-700 border-purple-200';
                        icon = <Activity className="w-4 h-4 text-purple-600" />;
                        categoryLabel = 'Status Update';
                      }

                      const parsedDiffs = parseDiffFromChangeText(log.changes || '', log.action);

                      return (
                        <div
                          key={log.id || index}
                          className="p-4 bg-white rounded-xl border border-slate-200/90 shadow-2xs hover:shadow-xs hover:border-indigo-300 transition-all space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2.5 flex-wrap">
                              <span className={`p-2 rounded-lg border ${badgeBg} shrink-0`}>
                                {icon}
                              </span>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-extrabold text-slate-900 text-sm">
                                    {log.action}
                                  </span>
                                  <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md border ${badgeBg}`}>
                                    {categoryLabel}
                                  </span>

                                  {/* Prominent Who Modified Badge */}
                                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold bg-indigo-50 text-indigo-900 border border-indigo-200 px-2.5 py-0.5 rounded-md shadow-2xs">
                                    <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                                    <span className="text-indigo-600 uppercase text-[9px] font-black">Who Modified:</span>
                                    <span className="font-extrabold text-indigo-950">{log.user || 'System Admin'}</span>
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="text-[11px] text-slate-500 font-mono font-medium flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>{log.timestamp}</span>
                            </div>
                          </div>

                          {/* Original Values vs New Values Comparison Box */}
                          <div className="space-y-2 pt-1 border-t border-slate-100">
                            {parsedDiffs.map((diff, dIdx) => (
                              <div
                                key={dIdx}
                                className="p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs hover:border-indigo-200 transition-colors"
                              >
                                <div className="flex items-center gap-1.5 font-extrabold text-slate-800 shrink-0">
                                  <Sliders className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                  <span className="capitalize">{diff.fieldName}:</span>
                                </div>

                                <div className="flex items-center gap-2 flex-wrap text-xs">
                                  {/* Original / Old Value */}
                                  <div className="flex items-center gap-1.5 bg-rose-50 text-rose-950 px-2.5 py-1 rounded-lg border border-rose-200/90 font-medium">
                                    <span className="text-[9px] uppercase font-black text-rose-600 tracking-wider">Original:</span>
                                    <span className="font-semibold text-rose-900 line-through decoration-rose-400 decoration-2">
                                      {diff.oldValue}
                                    </span>
                                  </div>

                                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

                                  {/* New Value */}
                                  <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-950 px-2.5 py-1 rounded-lg border border-emerald-200/90 font-bold">
                                    <span className="text-[9px] uppercase font-black text-emerald-600 tracking-wider">New Value:</span>
                                    <span className="font-extrabold text-emerald-950">
                                      {diff.newValue}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="bg-slate-100 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-200 shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-600 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Immutable Audit Log Active</span>
                  </span>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    type="button"
                    onClick={handleCopyHistoryToClipboard}
                    className="px-3.5 py-2 text-xs font-extrabold bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
                  >
                    {copiedHistoryText ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
                    <span>{copiedHistoryText ? 'Copied!' : 'Copy Audit Log'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportHistoryCsv}
                    className="px-3.5 py-2 text-xs font-extrabold bg-slate-800 hover:bg-slate-900 text-white rounded-xl transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-indigo-200" />
                    <span>Export CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAuditTrailModal(false)}
                    className="px-4 py-2 text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-all cursor-pointer shadow-xs"
                  >
                    Close Window
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
