import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mail,
  Send,
  ExternalLink,
  Download,
  CheckCircle2,
  AlertCircle,
  FileText,
  Clock,
  Copy,
  Check,
  Share2,
  X,
  Sparkles,
  Paperclip,
  Building,
  User,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { Bill, Party } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  buildInvoiceEmailSubject,
  buildInvoiceEmailBody,
  buildInvoiceMailtoUrl,
  buildInvoiceGmailUrl,
  generateInvoicePdfAttachment,
  sendInvoiceEmailViaApi,
  getLocalEmailLogs,
  EmailLogEntry,
} from '../utils/emailInvoiceManager';
import { generateBillInvoicePdf, shareBillInvoicePdf } from '../utils/pdfGenerator';

interface EmailInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  bill: Bill;
  party?: Party;
  initialCustomNote?: string;
  onEmailSent?: (recipient: string, method: string) => void;
}

export const EmailInvoiceModal: React.FC<EmailInvoiceModalProps> = ({
  isOpen,
  onClose,
  bill,
  party,
  initialCustomNote = '',
  onEmailSent,
}) => {
  const initialEmail = (bill.customerEmail || party?.email || '').trim();
  const [recipientEmail, setRecipientEmail] = useState(initialEmail);
  const [subject, setSubject] = useState('');
  const [customNote, setCustomNote] = useState(initialCustomNote);
  const [isSendingApi, setIsSendingApi] = useState(false);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSharingPdf, setIsSharingPdf] = useState(false);
  const [historyLogs, setHistoryLogs] = useState<EmailLogEntry[]>([]);

  // Keep recipient in sync if bill changes
  useEffect(() => {
    if (isOpen) {
      const email = (bill.customerEmail || party?.email || '').trim();
      setRecipientEmail(email);
      setSubject(buildInvoiceEmailSubject(bill));
      setCustomNote(initialCustomNote);
      setSendSuccess(null);
      setErrorMessage(null);
      setCopiedLink(false);

      // Load history logs for this bill
      const allLogs = getLocalEmailLogs();
      const billLogs = allLogs.filter((l) => l.billNumber === bill.billNumber);
      setHistoryLogs(billLogs);
    }
  }, [isOpen, bill, party, initialCustomNote]);

  // Generate PDF preview metadata
  const pdfMeta = useMemo(() => {
    try {
      return generateInvoicePdfAttachment(bill, party);
    } catch (e) {
      console.warn('PDF generation preview error:', e);
      return {
        fileName: `Invoice_${bill.billNumber}.pdf`,
        sizeFormatted: '~45 KB',
        sizeBytes: 45000,
        base64: '',
        blob: new Blob([]),
      };
    }
  }, [bill, party]);

  const bodyPreview = useMemo(() => {
    return buildInvoiceEmailBody(bill, customNote);
  }, [bill, customNote]);

  const mailtoUrl = useMemo(() => {
    const to = recipientEmail.trim();
    const sub = subject || buildInvoiceEmailSubject(bill);
    return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(bodyPreview)}`;
  }, [recipientEmail, subject, bodyPreview, bill]);

  const gmailUrl = useMemo(() => {
    const to = recipientEmail.trim();
    const sub = subject || buildInvoiceEmailSubject(bill);
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(sub)}&body=${encodeURIComponent(bodyPreview)}`;
  }, [recipientEmail, subject, bodyPreview, bill]);

  if (!isOpen) return null;

  const isEmailValid = recipientEmail.includes('@') && recipientEmail.includes('.');

  // 1. Send via Integrated Mailer API
  const handleSendViaApi = async () => {
    if (!isEmailValid) {
      setErrorMessage('Please enter a valid customer email address.');
      return;
    }

    setIsSendingApi(true);
    setErrorMessage(null);

    try {
      const res = await sendInvoiceEmailViaApi({
        to: recipientEmail.trim(),
        customerName: bill.customerName,
        billNumber: bill.billNumber,
        amount: bill.totalSaleAmount,
        dueDate: bill.dueDate,
        pdfBase64: pdfMeta.base64,
        pdfFileName: pdfMeta.fileName,
        subject: subject.trim() || buildInvoiceEmailSubject(bill),
        notes: customNote.trim(),
      });

      if (res.success) {
        setSendSuccess(`Invoice PDF dispatched to ${res.recipient} (ID: ${res.messageId || 'DELIVERED'})`);
        onEmailSent?.(res.recipient, res.deliveryMethod);
        // Refresh local logs
        const updated = getLocalEmailLogs().filter((l) => l.billNumber === bill.billNumber);
        setHistoryLogs(updated);
      } else {
        setErrorMessage(res.error || 'Failed to dispatch email. You can still use the mailto link below.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred while contacting the mail service.');
    } finally {
      setIsSendingApi(false);
    }
  };

  // 2. Open via Default Mail Client (mailto:)
  const handleOpenMailto = () => {
    // Automatically trigger PDF download so customer attachment is available
    generateBillInvoicePdf(bill, party);
    window.location.href = mailtoUrl;
    setSendSuccess(`Opened your default mail app for ${recipientEmail}. The PDF invoice has also been downloaded to attach.`);
    onEmailSent?.(recipientEmail, 'mailto_client');
  };

  // 3. Open via Gmail Web Compose
  const handleOpenGmail = () => {
    // Also trigger PDF download so they can drag into Gmail compose
    generateBillInvoicePdf(bill, party);
    window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    setSendSuccess(`Opened Gmail compose tab for ${recipientEmail}. The PDF invoice has also been downloaded to attach.`);
    onEmailSent?.(recipientEmail, 'gmail_web');
  };

  // 4. Native Web Share PDF
  const handleSharePdf = async () => {
    setIsSharingPdf(true);
    try {
      await shareBillInvoicePdf(bill, party);
    } catch (e) {
      console.warn('Share dismissed or failed:', e);
    } finally {
      setIsSharingPdf(false);
    }
  };

  // Copy Email Body
  const handleCopyBody = () => {
    navigator.clipboard.writeText(bodyPreview);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.2 }}
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full p-6 text-slate-800 my-8 overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-500 flex items-center justify-center text-white shadow-md">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">
                  Email PDF Invoice #{bill.billNumber}
                </h3>
                <span className="px-2.5 py-0.5 text-xs font-bold bg-indigo-50 text-indigo-700 rounded-full border border-indigo-200">
                  {bill.customerTaxType === 'gst' ? 'GST Tax Invoice' : 'Estimate Slip'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Customer: <span className="font-semibold text-slate-700">{bill.customerName}</span> • Total: <span className="font-bold text-emerald-600">{formatCurrency(bill.totalSaleAmount)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notifications / Alerts */}
        <div className="mt-4 space-y-2">
          {sendSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-medium"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="flex-1">{sendSuccess}</div>
            </motion.div>
          )}

          {errorMessage && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-2 p-3 bg-rose-50 text-rose-800 border border-rose-200 rounded-xl text-xs font-medium"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <div className="flex-1">{errorMessage}</div>
            </motion.div>
          )}
        </div>

        {/* Form Fields */}
        <div className="mt-4 space-y-4 text-xs">
          {/* Recipient Email & Customer Badge */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Customer Recipient Email <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </div>
              <input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="e.g. accounts@customercompany.com"
                className="w-full pl-9 pr-24 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-xs font-medium transition-all"
              />
              <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">
                {isEmailValid ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-lg">
                    <ShieldCheck className="w-3.5 h-3.5" /> Valid
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 px-2">Required</span>
                )}
              </div>
            </div>
          </div>

          {/* Email Subject */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Email Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Tax Invoice subject line..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-xs font-medium transition-all"
            />
          </div>

          {/* Custom Note */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Custom Message / Note to Customer (Optional)
            </label>
            <textarea
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g. Please find attached the tax invoice for your dispatch today. Kindly remit payment within 15 days."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-xs font-medium transition-all"
            />
          </div>

          {/* Attached PDF Preview Card */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <span>{pdfMeta.fileName}</span>
                  <span className="px-1.5 py-0.2 text-[10px] bg-slate-200 text-slate-600 rounded-md">
                    {pdfMeta.sizeFormatted}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-2">
                  <span>Generated with GST Details & Bank Wire Info</span>
                  <span>•</span>
                  <span>Auto-attached</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => generateBillInvoicePdf(bill, party)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition-colors cursor-pointer shadow-2xs"
                title="Download local copy of this PDF"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Download PDF</span>
              </button>
              <button
                type="button"
                onClick={handleSharePdf}
                disabled={isSharingPdf}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                title="Share directly via system sheet"
              >
                <Share2 className={`w-3.5 h-3.5 text-slate-500 ${isSharingPdf ? 'animate-spin' : ''}`} />
                <span>Share</span>
              </button>
            </div>
          </div>

          {/* Email Body Preview Accordion */}
          <details className="group border border-slate-200 rounded-xl bg-slate-50/50 overflow-hidden">
            <summary className="flex items-center justify-between p-3 font-bold text-slate-700 text-xs cursor-pointer select-none hover:bg-slate-100/70 transition-colors">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-500" />
                <span>Preview Email Body & Bank Transfer Details</span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCopyBody();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-indigo-600 bg-white border border-slate-200 rounded-md cursor-pointer"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink ? 'Copied' : 'Copy Text'}</span>
              </button>
            </summary>
            <div className="p-3 bg-white border-t border-slate-200 text-[11px] font-mono whitespace-pre-wrap text-slate-600 max-h-48 overflow-y-auto leading-relaxed">
              {bodyPreview}
            </div>
          </details>

          {/* Delivery History Log (if any for this bill) */}
          {historyLogs.length > 0 && (
            <div className="pt-2">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Recent Dispatch History
              </div>
              <div className="space-y-1">
                {historyLogs.slice(0, 3).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-2 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      <span className="font-semibold text-slate-800">{log.to}</span>
                      <span className="text-slate-400">via {log.deliveryMethod}</span>
                    </div>
                    <span className="text-slate-400">{new Date(log.timestamp).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Action Buttons */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {/* Client-side Mailto Button */}
            <button
              type="button"
              onClick={handleOpenMailto}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Open default email application (Outlook, Thunderbird, Mail) with pre-filled details"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              <span>Open in Mail App</span>
            </button>

            {/* Gmail Web Compose Button */}
            <button
              type="button"
              onClick={handleOpenGmail}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Open Gmail in web browser with pre-filled recipient, subject, and invoice body"
            >
              <Mail className="w-3.5 h-3.5 text-rose-600" />
              <span>Gmail Web</span>
            </button>

            {/* Primary Send via Integrated Mail API */}
            <button
              type="button"
              onClick={handleSendViaApi}
              disabled={isSendingApi || !isEmailValid}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-extrabold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl transition-all cursor-pointer shadow-md active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Send invoice PDF directly through the integrated mail service API"
            >
              {isSendingApi ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Dispatching PDF...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Send via Mail API</span>
                </>
              )}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
