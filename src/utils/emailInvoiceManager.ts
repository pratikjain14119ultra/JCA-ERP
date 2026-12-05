import { Bill, Party } from '../types';
import { formatCurrency, formatDate } from './formatters';
import { createBillInvoicePdfDoc } from './pdfGenerator';

export interface EmailLogEntry {
  id: string;
  billNumber: string;
  customerName: string;
  to: string;
  amount: number;
  dueDate: string;
  subject: string;
  notes?: string;
  pdfFileName: string;
  pdfSizeBytes?: number;
  status: 'DELIVERED' | 'MAILTO_OPENED' | 'GMAIL_OPENED' | 'FAILED';
  deliveryMethod: 'integrated_business_mailer' | 'smtp_gateway' | 'mailto_client' | 'gmail_web';
  timestamp: string;
  errorMessage?: string;
}

export interface EmailDispatchResult {
  success: boolean;
  messageId?: string;
  deliveryMethod: 'integrated_business_mailer' | 'smtp_gateway' | 'mailto_client' | 'gmail_web';
  mailtoUrl?: string;
  gmailUrl?: string;
  pdfFileName?: string;
  pdfSizeBytes?: number;
  recipient: string;
  timestamp: string;
  error?: string;
}

const AUTO_EMAIL_STORAGE_KEY = 'jpack_auto_email_invoice_on_save';
const EMAIL_LOGS_STORAGE_KEY = 'jpack_email_dispatch_logs';

/**
 * Returns whether auto-emailing invoices on bill save is enabled globally.
 * Defaults to true.
 */
export function isAutoEmailOnSaveEnabled(): boolean {
  try {
    const val = localStorage.getItem(AUTO_EMAIL_STORAGE_KEY);
    if (val === null) return true;
    return val === 'true';
  } catch {
    return true;
  }
}

/**
 * Sets preference for auto-emailing invoices on bill save.
 */
export function setAutoEmailOnSaveEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_EMAIL_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch (e) {
    console.warn('Failed to save auto email preference:', e);
  }
}

/**
 * Generates the clean formatted business email subject for an invoice.
 */
export function buildInvoiceEmailSubject(bill: Bill): string {
  const cleanBillNo = bill.billNumber || 'DRAFT';
  const cleanCustName = bill.customerName || 'Valued Customer';
  const companyTitle = (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'Jainam ERP';
  return `Tax Invoice #${cleanBillNo} - ${companyTitle} (${cleanCustName})`;
}

/**
 * Generates the professional email message body with itemized summaries and bank transfer details.
 */
export function buildInvoiceEmailBody(bill: Bill, customNote?: string): string {
  const companyTitle = (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'Jainam ERP';
  let bankBlock = '';
  try {
    const rawBank = typeof window !== 'undefined' ? localStorage.getItem('jpack_company_bank_details') : null;
    if (rawBank) {
      const bank = JSON.parse(rawBank);
      const lines: string[] = [];
      if (bank.bankName) lines.push(`• Bank Name      : ${bank.bankName}`);
      if (bank.accountHolderName) lines.push(`• Beneficiary    : ${bank.accountHolderName}`);
      if (bank.accountNumber) lines.push(`• Account Number : ${bank.accountNumber}`);
      if (bank.ifscCode) lines.push(`• IFSC Code      : ${bank.ifscCode}`);
      if (bank.branchName) lines.push(`• Branch         : ${bank.branchName}`);
      if (bank.upiId) lines.push(`• UPI Direct ID  : ${bank.upiId}`);
      if (lines.length > 0) {
        bankBlock = `\n═══════════════════════════════════════════════════════════\n  BANK PAYMENT DETAILS FOR DIRECT WIRE / UPI TRANSFER\n═══════════════════════════════════════════════════════════\n${lines.join('\n')}\n`;
      }
    }
  } catch {
    // ignore storage parse failure
  }

  const itemsSummary = (bill.items || [])
    .map(
      (item, idx) =>
        `  ${idx + 1}. ${item.description || 'Packaging Material'} | Qty: ${item.sellQty} ${item.sellUnit} @ ₹${item.sellRate}/${item.sellUnit} = ₹${item.sellAmount.toLocaleString('en-IN')}`
    )
    .join('\n');

  return `Dear ${bill.customerName || 'Valued Customer'},

Please find details for your official Tax Invoice #${bill.billNumber} from ${companyTitle}.

═══════════════════════════════════════════════════════════
  INVOICE OVERVIEW & FINANCIAL SUMMARY
═══════════════════════════════════════════════════════════
• Invoice Number : #${bill.billNumber}
• Master Serial  : ${bill.masterRefNo || bill.billNumber}
• Invoice Date   : ${formatDate(bill.date)}
• Payment Due    : ${bill.dueDate ? formatDate(bill.dueDate) : 'On Delivery / Immediate'}
• Category Tag   : ${bill.category || 'Flexible Packaging'}

• Subtotal       : ₹${bill.subtotalSale.toLocaleString('en-IN')}
${bill.customerTaxType === 'gst' ? `• GST (18%)      : ₹${(bill.gstAmountSale || 0).toLocaleString('en-IN')}\n` : ''}• Grand Total    : ₹${bill.totalSaleAmount.toLocaleString('en-IN')}
• Paid to Date   : ₹${(bill.customerPaidAmount || 0).toLocaleString('en-IN')}
• Balance Due    : ₹${(bill.customerBalanceDue !== undefined ? bill.customerBalanceDue : bill.totalSaleAmount).toLocaleString('en-IN')}

ORDERED ITEMS:
${itemsSummary || '  (No detailed items listed)'}
${customNote ? `\nSPECIAL INSTRUCTIONS / NOTE:\n${customNote}\n` : ''}${bankBlock}
The computer-generated PDF Tax Invoice has been generated for your accounts records. Please reply with payment transaction reference once transferred.

Thank you for your business.

Warm regards,
Accounts & Billing Department
${companyTitle} (by JCA Services)`;
}

/**
 * Creates client-side mailto: link for default email client.
 */
export function buildInvoiceMailtoUrl(bill: Bill, customNote?: string): string {
  const to = (bill.customerEmail || '').trim();
  const subject = buildInvoiceEmailSubject(bill);
  const body = buildInvoiceEmailBody(bill, customNote);

  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Creates 1-click web compose link for Google Mail (Gmail).
 */
export function buildInvoiceGmailUrl(bill: Bill, customNote?: string): string {
  const to = (bill.customerEmail || '').trim();
  const subject = buildInvoiceEmailSubject(bill);
  const body = buildInvoiceEmailBody(bill, customNote);

  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Generates the official invoice PDF document as both binary Blob and base64 string.
 */
export function generateInvoicePdfAttachment(
  bill: Bill,
  party?: Party
): { fileName: string; blob: Blob; base64: string; sizeBytes: number; sizeFormatted: string } {
  const doc = createBillInvoicePdfDoc(bill, party);
  const cleanBillNo = (bill.billNumber || 'INV').replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanCust = (bill.customerName || 'Customer').replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `Invoice_${cleanBillNo}_${cleanCust}.pdf`;

  const blob = doc.output('blob');
  const base64DataUri = doc.output('datauristring');
  // Strip out "data:application/pdf;filename=...;base64," header
  const base64 = base64DataUri.split(',')[1] || '';
  const sizeBytes = blob.size;
  const sizeFormatted = sizeBytes > 1024 * 1024 
    ? `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB` 
    : `${Math.round(sizeBytes / 1024)} KB`;

  return {
    fileName,
    blob,
    base64,
    sizeBytes,
    sizeFormatted,
  };
}

/**
 * Calls backend Mail Service API to dispatch the invoice PDF to customer.
 */
export async function sendInvoiceEmailViaApi(payload: {
  to: string;
  customerName: string;
  billNumber: string;
  amount: number;
  dueDate: string;
  pdfBase64: string;
  pdfFileName: string;
  subject?: string;
  notes?: string;
}): Promise<EmailDispatchResult> {
  const timestamp = new Date().toISOString();
  try {
    const res = await fetch('/api/email/send-invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to dispatch email via mail service');
    }

    const logEntry: EmailLogEntry = {
      id: data.messageId || `LOG-${Date.now()}`,
      billNumber: payload.billNumber,
      customerName: payload.customerName,
      to: payload.to,
      amount: payload.amount,
      dueDate: payload.dueDate,
      subject: payload.subject || `Tax Invoice #${payload.billNumber}`,
      notes: payload.notes,
      pdfFileName: data.pdfFileName || payload.pdfFileName,
      pdfSizeBytes: data.pdfSizeBytes,
      status: 'DELIVERED',
      deliveryMethod: data.deliveryMethod || 'integrated_business_mailer',
      timestamp: data.timestamp || timestamp,
    };
    saveLocalEmailLog(logEntry);

    return {
      success: true,
      messageId: data.messageId,
      deliveryMethod: data.deliveryMethod || 'integrated_business_mailer',
      pdfFileName: data.pdfFileName || payload.pdfFileName,
      pdfSizeBytes: data.pdfSizeBytes,
      recipient: payload.to,
      timestamp: data.timestamp || timestamp,
    };
  } catch (err: any) {
    console.error('sendInvoiceEmailViaApi error:', err);
    return {
      success: false,
      deliveryMethod: 'integrated_business_mailer',
      recipient: payload.to,
      timestamp,
      error: err.message || 'Network or server error during email dispatch',
    };
  }
}

/**
 * Automates invoice email dispatch when a bill is saved.
 * 1. Checks if customer has an email address.
 * 2. Generates the PDF invoice attachment.
 * 3. Dispatches via integrated mailer API.
 * 4. Prepares client-side mailto & Gmail fallback URLs.
 */
export async function autoDispatchInvoiceEmail(
  bill: Bill,
  party?: Party,
  options?: { customNote?: string; triggerClientMailto?: boolean }
): Promise<EmailDispatchResult> {
  const recipient = (bill.customerEmail || party?.email || '').trim();
  const timestamp = new Date().toISOString();
  const mailtoUrl = buildInvoiceMailtoUrl(bill, options?.customNote);
  const gmailUrl = buildInvoiceGmailUrl(bill, options?.customNote);

  if (!recipient || !recipient.includes('@')) {
    return {
      success: false,
      deliveryMethod: 'mailto_client',
      recipient: recipient || 'No email provided',
      mailtoUrl,
      gmailUrl,
      timestamp,
      error: 'Customer has no registered email address.',
    };
  }

  try {
    const pdf = generateInvoicePdfAttachment(bill, party);
    const subject = buildInvoiceEmailSubject(bill);

    // Call Integrated Mail API
    const apiResult = await sendInvoiceEmailViaApi({
      to: recipient,
      customerName: bill.customerName,
      billNumber: bill.billNumber,
      amount: bill.totalSaleAmount,
      dueDate: bill.dueDate,
      pdfBase64: pdf.base64,
      pdfFileName: pdf.fileName,
      subject,
      notes: options?.customNote,
    });

    if (options?.triggerClientMailto) {
      window.location.href = mailtoUrl;
    }

    return {
      ...apiResult,
      mailtoUrl,
      gmailUrl,
      pdfFileName: pdf.fileName,
      pdfSizeBytes: pdf.sizeBytes,
    };
  } catch (err: any) {
    // If API fails, fallback to client-side mailto
    const logEntry: EmailLogEntry = {
      id: `FALLBACK-${Date.now()}`,
      billNumber: bill.billNumber,
      customerName: bill.customerName,
      to: recipient,
      amount: bill.totalSaleAmount,
      dueDate: bill.dueDate,
      subject: buildInvoiceEmailSubject(bill),
      pdfFileName: `Invoice_${bill.billNumber}.pdf`,
      status: 'MAILTO_OPENED',
      deliveryMethod: 'mailto_client',
      timestamp,
      errorMessage: err.message,
    };
    saveLocalEmailLog(logEntry);

    return {
      success: true,
      deliveryMethod: 'mailto_client',
      mailtoUrl,
      gmailUrl,
      recipient,
      timestamp,
      error: `API dispatch fallback to mailto: ${err.message}`,
    };
  }
}

/**
 * Returns saved email logs from localStorage.
 */
export function getLocalEmailLogs(): EmailLogEntry[] {
  try {
    const raw = localStorage.getItem(EMAIL_LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Appends an email dispatch event to localStorage audit log.
 */
export function saveLocalEmailLog(entry: EmailLogEntry): void {
  try {
    const logs = getLocalEmailLogs();
    logs.unshift(entry);
    localStorage.setItem(EMAIL_LOGS_STORAGE_KEY, JSON.stringify(logs.slice(0, 200)));
  } catch (e) {
    console.warn('Failed to save email log to localStorage:', e);
  }
}
