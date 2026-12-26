import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Bill, Party, Expense, CustomerPayment } from '../types';
import { formatCurrency, formatDate, amountToWordsIndian } from './formatters';

interface LedgerRow {
  date: string;
  refNo: string;
  particulars: string;
  debit: number;
  credit: number;
  balance: number;
}

function getConfiguredCompanyHeaderTitle(): string {
  try {
    return (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_title')) || 'JAINAM ERP';
  } catch {
    return 'JAINAM ERP';
  }
}

function getConfiguredCompanySubtitle(): string {
  try {
    return (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_subtitle')) || 'By JCA Services • Enterprise Packaging ERP';
  } catch {
    return 'By JCA Services • Enterprise Packaging ERP';
  }
}

function getConfiguredCompanyAddress(): string {
  try {
    return (typeof window !== 'undefined' && localStorage.getItem('jainam_company_header_address')) || 'Jainam Corp & Allied Services (JCA Services)';
  } catch {
    return 'Jainam Corp & Allied Services (JCA Services)';
  }
}

function getConfiguredBankDetails(): Record<string, string> {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem('jpack_company_bank_details') : null;
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Draws the isometric Architectural Cube Monogram directly using jsPDF vectors.
 * Left/Top faces: Warm Copper-Terracotta (#C87D4B)
 * Right face: Crisp Platinum Silver (#D8DCDD) with 3 parallel bars ('E')
 */
function drawArchitecturalCubePdfMark(doc: jsPDF, x: number, y: number, size: number = 14): void {
  const r = Math.max(1.5, size * 0.16);
  // Tile background
  doc.setFillColor(26, 38, 38); // #1A2626
  doc.setDrawColor(200, 125, 75); // #C87D4B
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, size, size, r, r, 'FD');

  const cx = x + size / 2;
  const cy = y + size / 2;
  const s = size * 0.36;
  const dx = s * 0.866;
  const dy = s * 0.5;

  // Top face (Warm Copper lighter)
  doc.setFillColor(212, 136, 83); // #D48853
  doc.triangle(cx, cy - s, cx + dx, cy - dy, cx, cy, 'F');
  doc.triangle(cx, cy - s, cx, cy, cx - dx, cy - dy, 'F');

  // Left face (Warm Copper #C87D4B — J face)
  doc.setFillColor(200, 125, 75);
  doc.triangle(cx - dx, cy - dy, cx, cy, cx, cy + s, 'F');
  doc.triangle(cx - dx, cy - dy, cx, cy + s, cx - dx, cy + dy, 'F');

  // Right face (Crisp Platinum Silver #D8DCDD — E face)
  doc.setFillColor(216, 220, 221);
  doc.triangle(cx, cy, cx + dx, cy - dy, cx + dx, cy + dy, 'F');
  doc.triangle(cx, cy, cx + dx, cy + dy, cx, cy + s, 'F');

  // 3 parallel bars on right face representing 'E'
  doc.setDrawColor(36, 51, 51); // #243333
  doc.setLineWidth(0.45);
  for (let i = 0; i < 3; i++) {
    const t = 0.25 + i * 0.25;
    const ly = cy + t * s * 0.9;
    doc.line(cx + dx * 0.22, ly - dy * 0.15, cx + dx * 0.78, ly - dy * 0.45);
  }
}

function getDateRangeFilenameString(
  dateRange?: { startDate?: string; endDate?: string } | string,
  entries?: { date: string }[]
): string {
  let start = '';
  let end = '';

  if (typeof dateRange === 'string' && dateRange.trim()) {
    return dateRange.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  } else if (typeof dateRange === 'object' && dateRange) {
    start = dateRange.startDate || '';
    end = dateRange.endDate || '';
  }

  if (start && end) {
    return `${start}_to_${end}`;
  } else if (start) {
    return `From_${start}`;
  } else if (end) {
    return `UpTo_${end}`;
  }

  if (entries && entries.length > 0) {
    const validDates = entries
      .map((e) => e.date)
      .filter((d) => d && d !== 'Opening' && !isNaN(new Date(d).getTime()))
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());

    if (validDates.length > 0) {
      const minDate = validDates[0];
      const maxDate = validDates[validDates.length - 1];
      if (minDate === maxDate) {
        return minDate;
      }
      return `${minDate}_to_${maxDate}`;
    }
  }

  return 'All_Dates';
}

export function generateCustomerLedgerPdf(
  customer: Party,
  bills: Bill[],
  filteredEntries?: {
    date: string;
    type: string;
    refNo: string;
    debit: number;
    credit: number;
    runningBalance: number;
    details: string;
  }[],
  dateRange?: { startDate?: string; endDate?: string } | string
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 28, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6, 16);

  // Company Name
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 33, 12.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221); // Crisp Platinum #D8DCDD
  doc.text(getConfiguredCompanySubtitle(), 33, 18);
  doc.text(getConfiguredCompanyAddress(), 33, 23);

  // Document Title Badge (Warm Copper-Terracotta #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 75, 8, 61, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('CUSTOMER STATEMENT', pageWidth - 71, 15.5);

  // Customer Profile Details Card
  let y = 34;
  doc.setFillColor(248, 250, 252); // Slate 50
  doc.setDrawColor(226, 232, 240); // Slate 200
  doc.roundedRect(14, y, pageWidth - 28, 28, 3, 3, 'FD');

  doc.setTextColor(30, 41, 59); // Slate 800
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(customer.name, 18, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105); // Slate 600
  doc.text(`City: ${customer.city || 'Valsad, Gujarat'}`, 18, y + 14);
  doc.text(`Phone: ${customer.phone || customer.whatsappNumbers || 'N/A'}`, 18, y + 20);
  doc.text(`GSTIN: ${customer.gstin || 'Non-GST Party'}`, 18, y + 25);

  // Customer Bills Filter
  const partyBills = bills.filter(
    (b) => !b.isHistorical && (b.customerId === customer.id || b.customerName?.toLowerCase() === customer.name.toLowerCase())
  );

  const totalBilled = partyBills.reduce((s, b) => s + b.totalSaleAmount, 0);
  const totalPaid = partyBills.reduce((s, b) => s + b.customerPaidAmount, 0);
  const opening = customer.openingBalance || 0;
  const openingType = customer.openingBalanceType || 'debit';
  const netDue = (openingType === 'debit' ? opening : -opening) + totalBilled - totalPaid;

  const rightColX = pageWidth - 85;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Opening Balance: ${formatCurrency(opening)} (${openingType.toUpperCase()})`, rightColX, y + 8);
  doc.text(`Total Sales Billed: ${formatCurrency(totalBilled)}`, rightColX, y + 14);
  doc.text(`Total Payments Received: ${formatCurrency(totalPaid)}`, rightColX, y + 20);

  doc.setFontSize(10);
  doc.setTextColor(netDue > 0 ? 225 : 16, netDue > 0 ? 29 : 185, netDue > 0 ? 72 : 129);
  doc.text(`Net Outstanding Due: ${formatCurrency(netDue)}`, rightColX, y + 25);

  y += 33;

  // Statement Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('TRANSACTION LEDGER HISTORY', 14, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Generated On: ${generatedOn}`, pageWidth - 14, y, { align: 'right' });

  y += 4;

  // Build Chronological Ledger Rows
  const rows: LedgerRow[] = [];

  if (filteredEntries && filteredEntries.length > 0) {
    filteredEntries.forEach((e) => {
      rows.push({
        date: formatDate(e.date),
        refNo: e.refNo,
        particulars: e.details,
        debit: e.debit || 0,
        credit: e.credit || 0,
        balance: e.runningBalance,
      });
    });
  } else {
    if (opening > 0) {
      rows.push({
        date: 'Opening',
        refNo: 'OPN-BAL',
        particulars: `Opening Balance (${openingType.toUpperCase()})`,
        debit: openingType === 'debit' ? opening : 0,
        credit: openingType === 'credit' ? opening : 0,
        balance: openingType === 'debit' ? opening : -opening,
      });
    }

    // Interleave Invoices & Receipts
    const invoiceAndPaymentItems: { date: string; row: Omit<LedgerRow, 'balance'> }[] = [];

    partyBills.forEach((b) => {
      const itemDesc = b.items && b.items.length > 0 ? b.items[0].description : 'Packaging Material';
      invoiceAndPaymentItems.push({
        date: b.date,
        row: {
          date: formatDate(b.date),
          refNo: b.billNumber || b.masterRefNo || 'INV',
          particulars: `Sales Bill #${b.billNumber} (${itemDesc})`,
          debit: b.totalSaleAmount,
          credit: 0,
        },
      });

      (b.customerPayments || []).forEach((p) => {
        invoiceAndPaymentItems.push({
          date: p.date,
          row: {
            date: formatDate(p.date),
            refNo: p.referenceNo || `RCPT-${b.billNumber}`,
            particulars: `Payment Received via ${p.mode.replace('_', ' ')} (${b.billNumber})`,
            debit: 0,
            credit: p.amount,
          },
        });
      });
    });

    // Sort chronological
    invoiceAndPaymentItems.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let currentBal = opening > 0 ? (openingType === 'debit' ? opening : -opening) : 0;
    invoiceAndPaymentItems.forEach((item) => {
      currentBal = currentBal + item.row.debit - item.row.credit;
      rows.push({
        ...item.row,
        balance: currentBal,
      });
    });
  }

  const tableBody = rows.map((r) => [
    r.date,
    r.refNo,
    r.particulars,
    r.debit > 0 ? formatCurrency(r.debit) : '-',
    r.credit > 0 ? formatCurrency(r.credit) : '-',
    formatCurrency(r.balance),
  ]);

  // Render Table
  autoTable(doc, {
    startY: y,
    head: [['Date', 'Ref No', 'Particulars / Details', 'Debit (Billed)', 'Credit (Paid)', 'Balance Due']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 24 },
      1: { cellWidth: 30, fontStyle: 'bold' },
      2: { cellWidth: 56 },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 24, halign: 'right' },
      5: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const val = data.cell.raw as string;
        if (val && !val.startsWith('₹0') && val !== '-') {
          data.cell.styles.textColor = [225, 29, 72];
        }
      }
    },
    margin: { left: 14, right: 14, bottom: 20 },
  });

  // Page Numbers Footer
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Jainam ERP • By JCA Services • Customer Ledger Statement • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const partyNameClean = customer.name.trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
  const dateRangeStr = getDateRangeFilenameString(dateRange, filteredEntries);
  const fileName = `AccountStatement_${partyNameClean}_${dateRangeStr}.pdf`;
  doc.save(fileName);
}

export function generateManufacturerLedgerPdf(
  mfg: Party,
  bills: Bill[],
  filteredEntries?: {
    date: string;
    type: string;
    refNo: string;
    credit: number;
    debit: number;
    runningBalance: number;
    details: string;
  }[],
  dateRange?: { startDate?: string; endDate?: string } | string
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 28, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6, 16);

  // Company Name
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 33, 12.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text(getConfiguredCompanySubtitle(), 33, 18);
  doc.text(getConfiguredCompanyAddress(), 33, 23);

  // Document Title Badge (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 78, 8, 64, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('MANUFACTURER LEDGER', pageWidth - 74, 15.5);

  // Manufacturer Details Card
  let y = 34;
  doc.setFillColor(250, 245, 255); // Purple 50
  doc.setDrawColor(233, 213, 255); // Purple 200
  doc.roundedRect(14, y, pageWidth - 28, 28, 3, 3, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`${mfg.name} ${mfg.shortName ? `(${mfg.shortName})` : ''}`, 18, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`City: ${mfg.city || 'Ahmedabad, Gujarat'}`, 18, y + 14);
  doc.text(`Phone: ${mfg.phone || mfg.whatsappNumbers || 'N/A'}`, 18, y + 20);
  doc.text(`GSTIN: ${mfg.gstin || 'Non-GST Vendor'}`, 18, y + 25);

  // Manufacturer Bills
  const mfgBillsList = bills.filter(
    (b) => !b.isHistorical && (b.manufacturerId === mfg.id || b.manufacturerName?.toLowerCase() === mfg.name.toLowerCase())
  );

  const totalCost = mfgBillsList.reduce((s, b) => s + (b.totalCostAmount || 0), 0);
  const totalPaid = mfgBillsList.reduce((s, b) => s + (b.manufacturerPaidAmount || 0), 0);
  const opening = mfg.openingBalance || 0;
  const openingType = mfg.openingBalanceType || 'credit';
  const netPayable = (openingType === 'credit' ? opening : -opening) + totalCost - totalPaid;

  const rightColX = pageWidth - 85;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Opening Balance: ${formatCurrency(opening)} (${openingType.toUpperCase()})`, rightColX, y + 8);
  doc.text(`Total Mfg Charges: ${formatCurrency(totalCost)}`, rightColX, y + 14);
  doc.text(`Total Paid / Settled: ${formatCurrency(totalPaid)}`, rightColX, y + 20);

  doc.setFontSize(10);
  doc.setTextColor(126, 34, 206);
  doc.text(`Net Balance Payable: ${formatCurrency(netPayable)}`, rightColX, y + 25);

  y += 33;

  // Statement Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('MANUFACTURING ORDERS & SETTLEMENT HISTORY', 14, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Generated On: ${generatedOn}`, pageWidth - 14, y, { align: 'right' });

  y += 4;

  // Build Chronological Ledger Rows
  const rows: LedgerRow[] = [];

  if (filteredEntries && filteredEntries.length > 0) {
    filteredEntries.forEach((e) => {
      rows.push({
        date: formatDate(e.date),
        refNo: e.refNo,
        particulars: e.details,
        credit: e.credit || 0,
        debit: e.debit || 0,
        balance: e.runningBalance,
      });
    });
  } else {
    if (opening > 0) {
      rows.push({
        date: 'Opening',
        refNo: 'OPN-BAL',
        particulars: `Opening Balance (${openingType.toUpperCase()})`,
        credit: openingType === 'credit' ? opening : 0,
        debit: openingType === 'debit' ? opening : 0,
        balance: openingType === 'credit' ? opening : -opening,
      });
    }

    const orderAndPaymentItems: { date: string; row: Omit<LedgerRow, 'balance'> }[] = [];

    mfgBillsList.forEach((b) => {
      const itemDesc = b.items && b.items.length > 0 ? b.items[0].description : 'Manufacturing Job';
      orderAndPaymentItems.push({
        date: b.date,
        row: {
          date: formatDate(b.date),
          refNo: b.billNumber || b.masterRefNo || 'ORD',
          particulars: `Purchase Order #${b.billNumber} (${itemDesc})`,
          credit: b.totalCostAmount || 0,
          debit: 0,
        },
      });

      (b.manufacturerPayments || []).forEach((p) => {
        orderAndPaymentItems.push({
          date: p.date,
          row: {
            date: formatDate(p.date),
            refNo: p.referenceNo || `SETTLE-${b.billNumber}`,
            particulars: `Payment Settled via ${p.mode.replace('_', ' ')} (${b.billNumber})`,
            credit: 0,
            debit: p.amount,
          },
        });
      });
    });

    orderAndPaymentItems.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    let currentBal = opening > 0 ? (openingType === 'credit' ? opening : -opening) : 0;
    orderAndPaymentItems.forEach((item) => {
      currentBal = currentBal + item.row.credit - item.row.debit;
      rows.push({
        ...item.row,
        balance: currentBal,
      });
    });
  }

  const tableBody = rows.map((r) => [
    r.date,
    r.refNo,
    r.particulars,
    r.credit > 0 ? formatCurrency(r.credit) : '-',
    r.debit > 0 ? formatCurrency(r.debit) : '-',
    formatCurrency(r.balance),
  ]);

  // Render Table
  autoTable(doc, {
    startY: y,
    head: [['Date', 'Ref No', 'Particulars / Order Details', 'Charges (Credit)', 'Paid (Debit)', 'Balance Payable']],
    body: tableBody,
    theme: 'grid',
    headStyles: {
      fillColor: [126, 34, 206],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 24 },
      1: { cellWidth: 30, fontStyle: 'bold' },
      2: { cellWidth: 56 },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 24, halign: 'right' },
      5: { cellWidth: 24, halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14, bottom: 20 },
  });

  // Page Numbers Footer
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Jainam ERP • By JCA Services • Manufacturer Settlement Ledger • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const mfgNameClean = mfg.name.trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
  const dateRangeStr = getDateRangeFilenameString(dateRange, filteredEntries);
  const fileName = `AccountStatement_${mfgNameClean}_${dateRangeStr}.pdf`;
  doc.save(fileName);
}

export function createBillInvoicePdfDoc(bill: Bill, party?: Party): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const isSeries2Estimate =
    bill.billSeries === 'series_2' ||
    (bill.billSeries !== 'series_1' &&
      (bill.customerTaxType === 'non_gst' || (bill as any).billType === 'non_gst' || bill.isNonGstVault === true));

  // CLEAN PLAIN ESTIMATE PDF LAYOUT FOR SERIES 2 / WITHOUT GST
  if (isSeries2Estimate) {
    const rawDate = bill.date || '';
    const isoMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    const estDate = isoMatch ? `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}` : formatDate(rawDate);
    const refNo = bill.billNumber || bill.masterRefNo || '';

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('ESTIMATE', 14, 20);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text(`Ref/No: ${refNo}`, pageWidth - 14, 15, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(`Date: ${estDate}`, pageWidth - 14, 21, { align: 'right' });

    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.6);
    doc.line(14, 25, pageWidth - 14, 25);

    // Customer details
    let ey = 33;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(bill.customerName || '', 14, ey);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    if (bill.customerCity) {
      ey += 5;
      doc.text(bill.customerCity, 14, ey);
    }
    if (bill.customerAddress) {
      ey += 5;
      doc.text(bill.customerAddress.slice(0, 90), 14, ey);
    }
    if (bill.customerWhatsapp) {
      ey += 5;
      doc.text(`Phone: ${bill.customerWhatsapp}`, 14, ey);
    }

    const estRows = (bill.items || []).map((item, idx) => [
      String(idx + 1),
      item.description || '',
      `${item.sellQty} ${item.sellUnit || 'pcs'}`,
      formatCurrency(item.sellRate),
      formatCurrency(item.sellAmount),
    ]);

    if (bill.stereoDyeSale && bill.stereoDyeSale > 0) {
      estRows.push(['*', 'Printing Cylinder / Stereo Die Charge', '1 Job', formatCurrency(bill.stereoDyeSale), formatCurrency(bill.stereoDyeSale)]);
    }

    autoTable(doc, {
      startY: ey + 8,
      head: [['Sr.', 'Description', 'Qty', 'Rate', 'Amount']],
      body: estRows,
      theme: 'grid',
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', lineColor: [15, 23, 42], lineWidth: 0.3 },
      bodyStyles: { textColor: [15, 23, 42], fontSize: 9.5, lineColor: [148, 163, 184], lineWidth: 0.2 },
      columnStyles: {
        0: { cellWidth: 14, halign: 'center' },
        1: { cellWidth: 88 },
        2: { cellWidth: 26, halign: 'center' },
        3: { cellWidth: 26, halign: 'right' },
        4: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    const estFinalY = ((doc as any).lastAutoTable?.finalY || 120) + 8;
    const estGrandTotal = Number(bill.totalSaleAmount || bill.subtotalSale || 0);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('Grand Total:', pageWidth - 68, estFinalY);
    doc.text(formatCurrency(estGrandTotal), pageWidth - 14, estFinalY, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    doc.text(`Amount in Words: ${amountToWordsIndian(Math.round(estGrandTotal))}`, 14, estFinalY + 10);

    const sigY = estFinalY + 34;
    doc.setDrawColor(100, 116, 139);
    doc.setLineWidth(0.3);
    doc.line(14, sigY, 64, sigY);
    doc.line(pageWidth - 64, sigY, pageWidth - 14, sigY);
    doc.setFontSize(9.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text('Received Goods', 39, sigY + 5, { align: 'center' });
    doc.text('Signature', pageWidth - 39, sigY + 5, { align: 'center' });
    return doc;
  }

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 32, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 7, 17);

  const companyTitle = getConfiguredCompanyHeaderTitle();
  const bankInfo = getConfiguredBankDetails();

  // Company Name & Tagline
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(companyTitle, 34, 13.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text(getConfiguredCompanySubtitle(), 34, 19.5);
  doc.text(getConfiguredCompanyAddress(), 34, 24.5);
  if (bankInfo.gstin) {
    doc.text(`GSTIN: ${bankInfo.gstin}`, 34, 29.5);
  }

  // Invoice Title Badge (Warm Copper #C87D4B)
  const titleText = bill.customerTaxType === 'gst' ? 'TAX INVOICE' : 'SUPPLY BILL';
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 70, 9, 56, 14, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(titleText, pageWidth - 42, 18, { align: 'center' });

  // Bill Meta Details (Inv #, Date, Due Date, E-Way Bill)
  let y = 38;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 26, 2, 2, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');

  // Left col: Customer details
  doc.text(`Billed To: ${bill.customerName}`, 18, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`City: ${bill.customerCity || 'Valsad'} | Phone: ${bill.customerWhatsapp || 'N/A'}`, 18, y + 13);
  doc.text(`Address: ${(bill.customerAddress || 'Factory Premises').slice(0, 50)}`, 18, y + 19);

  // Right col: Invoice Metadata
  const rightX = pageWidth - 80;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(`Invoice No: ${bill.billNumber}`, rightX, y + 7);
  doc.text(`Invoice Date: ${formatDate(bill.date)}`, rightX, y + 13);
  if (bill.lrNumber) {
    doc.text(`Bilty / LR #: ${bill.lrNumber}`, rightX, y + 19);
  } else if (bill.transportName) {
    doc.text(`Transport: ${bill.transportName}`, rightX, y + 19);
  }

  // Items Table
  y += 32;

  const itemRows = bill.items.map((item, idx) => {
    const qtyText = `${item.sellQty} ${item.sellUnit}`;
    const rateUnit = item.sellUnit === 'pcs' ? '/ Pc' : item.sellUnit === 'kg' ? '/ Kg' : `/${item.sellUnit}`;
    const rateText = `${formatCurrency(item.sellRate)} ${rateUnit}`;
    const amountText = formatCurrency(item.sellAmount);

    let descWithSpecs = item.description;
    const specsArr: string[] = [];
    if (item.materialType) specsArr.push(`Material: ${item.materialType}`);
    if (item.bagSize) specsArr.push(`Size: ${item.bagSize}"`);
    if (item.micronGauge) specsArr.push(`Gauge/Micron: ${item.micronGauge}`);
    if (specsArr.length > 0) {
      descWithSpecs += `\n[${specsArr.join(' | ')}]`;
    }

    return [
      (idx + 1).toString(),
      descWithSpecs,
      qtyText,
      rateText,
      amountText,
    ];
  });

  if (bill.stereoDyeSale && bill.stereoDyeSale > 0) {
    itemRows.push([
      '*',
      'Printing Cylinder / Stereo Die Charge',
      '1 Job',
      formatCurrency(bill.stereoDyeSale),
      formatCurrency(bill.stereoDyeSale),
    ]);
  }

  autoTable(doc, {
    startY: y,
    head: [['#', 'Item Description & Specs', 'Quantity', 'Sell Rate', 'Taxable Amount']],
    body: itemRows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 85 },
      2: { cellWidth: 28, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 28, halign: 'right' },
      4: { cellWidth: 29, halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  // Calculate position after table
  const finalY = (doc as any).lastAutoTable.finalY + 6;

  // Summary Card (Subtotal, GST 18%, Total, Balance Due)
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(pageWidth - 90, finalY, 76, 38, 2, 2, 'FD');

  let sumY = finalY + 7;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);

  doc.text('Subtotal Sale:', pageWidth - 86, sumY);
  doc.text(formatCurrency(bill.subtotalSale), pageWidth - 18, sumY, { align: 'right' });

  if (bill.customerTaxType === 'gst') {
    sumY += 6;
    doc.text('GST (18%):', pageWidth - 86, sumY);
    doc.text(formatCurrency(bill.gstAmountSale), pageWidth - 18, sumY, { align: 'right' });
  }

  sumY += 7;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.text('Total Invoice Amount:', pageWidth - 86, sumY);
  doc.text(formatCurrency(bill.totalSaleAmount), pageWidth - 18, sumY, { align: 'right' });

  sumY += 6;
  doc.setFontSize(8.5);
  doc.setTextColor(16, 185, 129); // Emerald
  doc.text('Amount Paid:', pageWidth - 86, sumY);
  doc.text(formatCurrency(bill.customerPaidAmount), pageWidth - 18, sumY, { align: 'right' });

  sumY += 6;
  doc.setTextColor(225, 29, 72); // Rose
  doc.text('Balance Due:', pageWidth - 86, sumY);
  doc.text(formatCurrency(bill.customerBalanceDue), pageWidth - 18, sumY, { align: 'right' });

  // Left Bank & Payment Terms Card (dynamically configured, zero hardcoded fake accounts)
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, finalY, pageWidth - 110, 38, 2, 2, 'FD');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 51, 51);
  doc.text('Bank Payment Details:', 18, finalY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  if (bankInfo.accountNumber || bankInfo.bankName) {
    doc.text(`Bank: ${bankInfo.bankName || 'N/A'}`, 18, finalY + 12);
    doc.text(`A/c Name: ${bankInfo.accountHolderName || companyTitle}`, 18, finalY + 17);
    doc.text(`A/c No: ${bankInfo.accountNumber || '-'} | IFSC: ${bankInfo.ifscCode || '-'}`, 18, finalY + 22);
    if (bankInfo.upiId) {
      doc.text(`UPI ID: ${bankInfo.upiId}`, 18, finalY + 27);
    }
  } else {
    doc.text('Configure company bank details in Print & Bank Settings.', 18, finalY + 14);
  }
  doc.text('Terms: 18% Interest applicable on overdue payments.', 18, finalY + 33);

  // Footer & Authorized Signatory
  const footY = doc.internal.pageSize.getHeight() - 22;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 51, 51);
  doc.text(`For ${companyTitle}`, pageWidth - 50, footY);
  doc.setFont('helvetica', 'normal');
  doc.text('(Authorized Signatory)', pageWidth - 46, footY + 12);

  doc.setTextColor(148, 163, 184);
  doc.text('Jainam ERP • By JCA Services • Computer Generated Document', 14, footY + 12);

  return doc;
}

export function generateBillInvoicePdf(bill: Bill, party?: Party): void {
  const doc = createBillInvoicePdfDoc(bill, party);
  const fileName = `Invoice_${bill.billNumber}_${bill.customerName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(fileName);
}

export async function shareBillInvoicePdf(bill: Bill, party?: Party): Promise<boolean> {
  const doc = createBillInvoicePdfDoc(bill, party);
  const fileName = `Invoice_${bill.billNumber}_${bill.customerName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;

  // 1. Try Web Share API with File
  try {
    const pdfBlob = doc.output('blob');
    const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });

    if (navigator.share && navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({
        files: [pdfFile],
        title: `Tax Invoice #${bill.billNumber} - ${bill.customerName}`,
        text: `Tax Invoice #${bill.billNumber} for ${bill.customerName} (Total: ${formatCurrency(bill.totalSaleAmount)}).`,
      });
      return true;
    }
  } catch (e) {
    console.warn('Web Share API unavailable or cancelled:', e);
  }

  // 2. Try Native File System Access API (showSaveFilePicker)
  try {
    if ('showSaveFilePicker' in window) {
      const handle = await (window as any).showSaveFilePicker({
        suggestedName: fileName,
        types: [
          {
            description: 'PDF Document',
            accept: { 'application/pdf': ['.pdf'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      const pdfBlob = doc.output('blob');
      await writable.write(pdfBlob);
      await writable.close();
      return true;
    }
  } catch (e) {
    console.warn('File System Access API prompt dismissed or error:', e);
  }

  // 3. Fallback: Standard Download
  doc.save(fileName);
  return false;
}

export interface TaskPdfItem {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  categoryLabel: string;
  dueDateFormatted?: string;
  isOverdue?: boolean;
  overdueDays?: number;
  isUrgentFollowUp?: boolean;
  pendingHours?: number;
  isAutoGenerated?: boolean;
}

export interface TaskOverviewPdfParams {
  totalPendingCount: number;
  upcomingDeadlinesCount: number;
  overdueItemsCount: number;
  urgentFollowUpCount: number;
  completedCount: number;
  totalTaskCount: number;
  completionPercentage: number;
  highPriorityCount: number;
  overdueAndUrgentTasks: TaskPdfItem[];
  upcomingTasks: TaskPdfItem[];
  otherPendingTasks: TaskPdfItem[];
}

export function generateTaskOverviewPdf(params: TaskOverviewPdfParams): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 30, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6.5, 17);

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 34, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text('Daily To-Do & Task Management ERP Report • By JCA Services', 34, 18.5);

  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Generated On: ${generatedOn}`, 34, 24);

  // Document Badge (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 72, 8, 58, 14, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('TASK OVERVIEW REPORT', pageWidth - 43, 17, { align: 'center' });

  // Summary KPI Cards Box
  let y = 36;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 30, 3, 3, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('EXECUTIVE TASK SUMMARY', 18, y + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  const col1X = 18;
  const col2X = 65;
  const col3X = 115;
  const col4X = 160;

  doc.setTextColor(71, 85, 105);
  doc.text('Pending Tasks:', col1X, y + 15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`${params.totalPendingCount} items`, col1X, y + 21);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Upcoming (1-3d):', col2X, y + 15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(217, 119, 6); // Amber
  doc.text(`${params.upcomingDeadlinesCount} items`, col2X, y + 21);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Overdue Items:', col3X, y + 15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(225, 29, 72); // Rose
  doc.text(`${params.overdueItemsCount} items`, col3X, y + 21);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('Urgent Follow-up:', col4X, y + 15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(180, 83, 9); // Amber dark
  doc.text(`${params.urgentFollowUpCount} (>48h)`, col4X, y + 21);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(16, 185, 129); // Emerald
  doc.text(
    `Completion Rate: ${params.completedCount}/${params.totalTaskCount} tasks finished (${params.completionPercentage}%)`,
    18,
    y + 26
  );

  y += 36;

  // Section 1: Urgent & Overdue Items
  if (params.overdueAndUrgentTasks.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(225, 29, 72);
    doc.text('1. OVERDUE & URGENT FOLLOW-UP TASKS (>48H)', 14, y);
    y += 3;

    const overdueRows = params.overdueAndUrgentTasks.map((t, idx) => [
      (idx + 1).toString(),
      t.title,
      t.categoryLabel,
      t.priority.toUpperCase(),
      t.overdueDays ? `${t.overdueDays}d OVERDUE` : t.pendingHours ? `${t.pendingHours}h PENDING` : 'URGENT',
      t.isUrgentFollowUp ? '⚡ URGENT FOLLOW-UP' : 'ACTION REQ',
    ]);

    autoTable(doc, {
      startY: y,
      head: [['#', 'Task Title & Action', 'Category', 'Priority', 'Pending / Overdue', 'Urgent Tag']],
      body: overdueRows,
      theme: 'grid',
      headStyles: {
        fillColor: [190, 18, 60], // Rose 700
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 78, fontStyle: 'bold' },
        2: { cellWidth: 26 },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
        5: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // Section 2: Upcoming Deadlines (1-3 Days)
  if (params.upcomingTasks.length > 0) {
    if (y > 250) {
      doc.addPage();
      y = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(217, 119, 6);
    doc.text('2. UPCOMING DEADLINES (NEXT 1-3 DAYS)', 14, y);
    y += 3;

    const upcomingRows = params.upcomingTasks.map((t, idx) => [
      (idx + 1).toString(),
      t.title,
      t.categoryLabel,
      t.priority.toUpperCase(),
      t.dueDateFormatted || 'Due Soon',
      t.isAutoGenerated ? 'AUTO SYNC' : 'MANUAL',
    ]);

    autoTable(doc, {
      startY: y,
      head: [['#', 'Task Title', 'Category', 'Priority', 'Due Date', 'Type']],
      body: upcomingRows,
      theme: 'grid',
      headStyles: {
        fillColor: [180, 83, 9], // Amber 700
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 85, fontStyle: 'bold' },
        2: { cellWidth: 28 },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 25, halign: 'center' },
        5: { cellWidth: 20, halign: 'center' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // Section 3: General Pending Tasks
  if (params.otherPendingTasks.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text('3. ALL OTHER PENDING TASKS', 14, y);
    y += 3;

    const generalRows = params.otherPendingTasks.map((t, idx) => [
      (idx + 1).toString(),
      t.title,
      t.categoryLabel,
      t.priority.toUpperCase(),
      t.dueDateFormatted || 'Ongoing',
      'PENDING',
    ]);

    autoTable(doc, {
      startY: y,
      head: [['#', 'Task Description', 'Category', 'Priority', 'Due Date', 'Status']],
      body: generalRows,
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59], // Slate 800
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [51, 65, 85],
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 85 },
        2: { cellWidth: 28 },
        3: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 25, halign: 'center' },
        5: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // Page Footers
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Jainam ERP • By JCA Services • Task Overview Report • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `Task_Overview_Report_${dateStamp}.pdf`;
  doc.save(fileName);
}

export interface GstSummaryExportData {
  monthLabel: string;
  yearMonthKey: string;
  salesBills: Bill[];
  purchaseBills: Bill[];
  expenses: Expense[];
  summaryMetrics: {
    totalTaxableSales: number;
    totalOutputGst: number;
    totalSalesValue: number;
    totalTaxablePurchases: number;
    totalInputGstCost: number;
    totalPurchaseValue: number;
    totalExpenseInputGst: number;
    totalInputTaxCredit: number;
    netGstLiability: number;
  };
}

export function generateGstMonthlySummaryPdf(data: GstSummaryExportData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 28, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6, 16);

  // Company Name
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 33, 12.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text(getConfiguredCompanySubtitle(), 33, 18);
  doc.text(getConfiguredCompanyAddress(), 33, 23);

  // Document Title Badge (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 78, 8, 64, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('MONTHLY GST RETURN REPORT', pageWidth - 76, 15.5);

  let y = 34;

  // Period Banner Box
  doc.setFillColor(248, 250, 252); // Slate 50
  doc.setDrawColor(226, 232, 240); // Slate 200
  doc.roundedRect(14, y, pageWidth - 28, 14, 3, 3, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Tax Reporting Period: ${data.monthLabel}`, 18, y + 9);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Report Generated: ${new Date().toLocaleDateString('en-IN')}`, pageWidth - 70, y + 9);

  y += 18;

  // Key Financial Cards (3 Columns)
  const cardWidth = (pageWidth - 28 - 8) / 3;
  const m = data.summaryMetrics;

  // Card 1: Outward Sales (GSTR-1)
  doc.setFillColor(240, 253, 244); // Emerald 50
  doc.setDrawColor(187, 247, 208); // Emerald 200
  doc.roundedRect(14, y, cardWidth, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(22, 101, 52); // Emerald 800
  doc.text('GSTR-1 OUTWARD SALES', 17, y + 6);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Taxable: ${formatCurrency(m.totalTaxableSales)}`, 17, y + 12);
  doc.text(`Output GST (18%): ${formatCurrency(m.totalOutputGst)}`, 17, y + 17);
  doc.setFont('helvetica', 'bold');
  doc.text(`Gross Sales: ${formatCurrency(m.totalSalesValue)}`, 17, y + 22);

  // Card 2: Inward Supplies & ITC (GSTR-3B)
  doc.setFillColor(239, 246, 255); // Blue 50
  doc.setDrawColor(191, 219, 254); // Blue 200
  doc.roundedRect(14 + cardWidth + 4, y, cardWidth, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 64, 175); // Blue 800
  doc.text('GSTR-3B INPUT CREDIT (ITC)', 17 + cardWidth + 4, y + 6);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`Purchase ITC: ${formatCurrency(m.totalInputGstCost)}`, 17 + cardWidth + 4, y + 12);
  doc.text(`Expense ITC: ${formatCurrency(m.totalExpenseInputGst)}`, 17 + cardWidth + 4, y + 17);
  doc.setFont('helvetica', 'bold');
  doc.text(`Total ITC: ${formatCurrency(m.totalInputTaxCredit)}`, 17 + cardWidth + 4, y + 22);

  // Card 3: Net Tax Liability
  const isPayable = m.netGstLiability >= 0;
  doc.setFillColor(isPayable ? 254 : 240, isPayable ? 242 : 253, isPayable ? 242 : 244);
  doc.setDrawColor(isPayable ? 254 : 187, isPayable ? 202 : 247, isPayable ? 202 : 208);
  doc.roundedRect(14 + (cardWidth + 4) * 2, y, cardWidth, 26, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(isPayable ? 153 : 22, isPayable ? 27 : 101, isPayable ? 27 : 52);
  doc.text(isPayable ? 'NET GST PAYABLE' : 'NET ITC CARRY FORWARD', 17 + (cardWidth + 4) * 2, y + 6);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  doc.text(`CGST (9%): ${formatCurrency(m.netGstLiability / 2)}`, 17 + (cardWidth + 4) * 2, y + 12);
  doc.text(`SGST (9%): ${formatCurrency(m.netGstLiability / 2)}`, 17 + (cardWidth + 4) * 2, y + 17);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(isPayable ? 180 : 22, isPayable ? 20 : 101, isPayable ? 20 : 52);
  doc.text(`${formatCurrency(Math.abs(m.netGstLiability))}`, 17 + (cardWidth + 4) * 2, y + 22);

  y += 32;

  // Table 1: Sales Invoices (GSTR-1)
  if (data.salesBills.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`1. Outward Taxable Sales Invoices (GSTR-1) - Total ${data.salesBills.length} Bills`, 14, y);
    y += 4;

    const salesRows = data.salesBills.map((b, idx) => {
      const cgst = (b.gstAmountSale || 0) / 2;
      const sgst = (b.gstAmountSale || 0) / 2;
      return [
        idx + 1,
        b.date,
        b.billNumber,
        b.customerName,
        b.customerGstin || 'URP',
        formatCurrency(b.subtotalSale || 0),
        formatCurrency(cgst),
        formatCurrency(sgst),
        formatCurrency(b.gstAmountSale || 0),
        formatCurrency(b.totalSaleAmount || 0),
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [['#', 'Date', 'Invoice No', 'Customer Name', 'GSTIN', 'Taxable (₹)', 'CGST (9%)', 'SGST (9%)', 'Total GST', 'Total (₹)']],
      body: salesRows,
      theme: 'grid',
      headStyles: {
        fillColor: [30, 41, 59],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [51, 65, 85],
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 18 },
        2: { cellWidth: 22 },
        3: { cellWidth: 35 },
        4: { cellWidth: 25 },
        5: { cellWidth: 20, halign: 'right' },
        6: { cellWidth: 16, halign: 'right' },
        7: { cellWidth: 16, halign: 'right' },
        8: { cellWidth: 18, halign: 'right' },
        9: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // Table 2: Purchase Invoices (GSTR-3B Input Credit)
  if (data.purchaseBills.length > 0) {
    if (y > doc.internal.pageSize.getHeight() - 40) {
      doc.addPage();
      y = 15;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`2. Inward Purchase Cost Invoices (GSTR-3B Credit) - Total ${data.purchaseBills.length} Bills`, 14, y);
    y += 4;

    const purchaseRows = data.purchaseBills.map((b, idx) => {
      return [
        idx + 1,
        b.date,
        b.billNumber,
        b.manufacturerName,
        b.manufacturerGstin || 'URP',
        formatCurrency(b.subtotalCost || 0),
        formatCurrency(b.gstAmountCost || 0),
        formatCurrency(b.totalCostAmount || 0),
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [['#', 'Date', 'Bill No', 'Manufacturer Name', 'GSTIN', 'Taxable Cost (₹)', 'Input GST (18%)', 'Total Cost (₹)']],
      body: purchaseRows,
      theme: 'grid',
      headStyles: {
        fillColor: [79, 70, 229],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [51, 65, 85],
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 20 },
        2: { cellWidth: 24 },
        3: { cellWidth: 45 },
        4: { cellWidth: 28 },
        5: { cellWidth: 22, halign: 'right' },
        6: { cellWidth: 20, halign: 'right' },
        7: { cellWidth: 25, halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // Footer & Page Numbers
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Jainam ERP • By JCA Services • Monthly GST Return Summary • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  doc.save(`Jainam_ERP_GST_Summary_${data.yearMonthKey}.pdf`);
}

export function exportGstMonthlySummaryCsv(data: GstSummaryExportData): void {
  const { monthLabel, salesBills, purchaseBills, expenses, summaryMetrics } = data;

  let csvContent = `\uFEFF`; // UTF-8 BOM for Excel compliance
  csvContent += `JAINAM ERP - MONTHLY GST SUMMARY REPORT\n`;
  csvContent += `Reporting Period,${monthLabel}\n`;
  csvContent += `Generated On,${new Date().toLocaleString('en-IN')}\n\n`;

  // Section 1: GST Liability Summary
  csvContent += `1. GST LIABILITY OVERVIEW & NET RETURN SUMMARY\n`;
  csvContent += `Metric,Amount (INR)\n`;
  csvContent += `Outward Taxable Sales Subtotal (GSTR-1),${summaryMetrics.totalTaxableSales.toFixed(2)}\n`;
  csvContent += `Total Output Sales GST (18%),${summaryMetrics.totalOutputGst.toFixed(2)}\n`;
  csvContent += `Total Sales Invoice Gross Value,${summaryMetrics.totalSalesValue.toFixed(2)}\n`;
  csvContent += `Inward Taxable Purchases Subtotal (GSTR-3B),${summaryMetrics.totalTaxablePurchases.toFixed(2)}\n`;
  csvContent += `Purchase Input GST Credit,${summaryMetrics.totalInputGstCost.toFixed(2)}\n`;
  csvContent += `Expense Input GST Credit,${summaryMetrics.totalExpenseInputGst.toFixed(2)}\n`;
  csvContent += `Total Input Tax Credit (ITC),${summaryMetrics.totalInputTaxCredit.toFixed(2)}\n`;
  csvContent += `NET GST LIABILITY PAYABLE / (REFUND),${summaryMetrics.netGstLiability.toFixed(2)}\n\n`;

  // Section 2: GSTR-1 Sales Outward Invoices
  csvContent += `2. GSTR-1 OUTWARD SALES INVOICES (${salesBills.length} Invoices)\n`;
  csvContent += `Sr No,Invoice Date,Bill Number,Customer Name,Customer GSTIN,Taxable Value (INR),CGST 9% (INR),SGST 9% (INR),Total GST 18% (INR),Total Invoice Value (INR)\n`;

  salesBills.forEach((b, idx) => {
    const cgst = (b.gstAmountSale || 0) / 2;
    const sgst = (b.gstAmountSale || 0) / 2;
    csvContent += `${idx + 1},"${b.date}","${b.billNumber}","${(b.customerName || '').replace(/"/g, '""')}","${b.customerGstin || 'URP'}",${(b.subtotalSale || 0).toFixed(2)},${cgst.toFixed(2)},${sgst.toFixed(2)},${(b.gstAmountSale || 0).toFixed(2)},${(b.totalSaleAmount || 0).toFixed(2)}\n`;
  });
  csvContent += `\n`;

  // Section 3: GSTR-3B Purchase Inward Invoices
  csvContent += `3. GSTR-3B INWARD PURCHASE COST INVOICES (${purchaseBills.length} Invoices)\n`;
  csvContent += `Sr No,Purchase Date,Bill Number,Manufacturer Name,Manufacturer GSTIN,Taxable Cost (INR),Input GST 18% (INR),Total Cost (INR)\n`;

  purchaseBills.forEach((b, idx) => {
    csvContent += `${idx + 1},"${b.date}","${b.billNumber}","${(b.manufacturerName || '').replace(/"/g, '""')}","${b.manufacturerGstin || 'URP'}",${(b.subtotalCost || 0).toFixed(2)},${(b.gstAmountCost || 0).toFixed(2)},${(b.totalCostAmount || 0).toFixed(2)}\n`;
  });
  csvContent += `\n`;

  // Section 4: Expense Input GST
  if (expenses && expenses.length > 0) {
    csvContent += `4. EXPENSE INPUT TAX CREDIT RECORD (${expenses.length} Records)\n`;
    csvContent += `Sr No,Expense Date,Category,Title,Taxable Amt (INR),Input GST (INR),Total Paid (INR)\n`;
    expenses.forEach((e, idx) => {
      csvContent += `${idx + 1},"${e.date}","${e.category}","${(e.title || '').replace(/"/g, '""')}",${((e.amount || 0) - (e.gstAmount || 0)).toFixed(2)},${(e.gstAmount || 0).toFixed(2)},${(e.amount || 0).toFixed(2)}\n`;
    });
  }

  // Trigger Download
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Jainam_ERP_GST_Summary_${data.yearMonthKey}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function generateDeliveryChallanPdf(challan: import('../types').DeliveryChallan): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 30, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6.5, 17);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 34, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text(getConfiguredCompanySubtitle(), 34, 19);
  doc.text(getConfiguredCompanyAddress(), 34, 24);

  // Document Badge (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 72, 8, 58, 14, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('DELIVERY CHALLAN', pageWidth - 43, 17, { align: 'center' });

  // Challan Info Box
  let y = 36;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 28, 2, 2, 'FD');

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(`Customer: ${challan.customerName}`, 18, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.text(`City / Location: ${challan.customerCity || 'Valsad'}`, 18, y + 13);
  doc.text(`GSTIN: ${challan.customerGstin || 'URP'}`, 18, y + 19);

  const rightX = pageWidth - 80;
  doc.setFont('helvetica', 'bold');
  doc.text(`Challan No: ${challan.challanNumber}`, rightX, y + 7);
  doc.text(`Date: ${formatDate(challan.date)}`, rightX, y + 13);
  doc.text(`Vehicle No: ${challan.vehicleNumber || 'N/A'}`, rightX, y + 19);
  if (challan.transportName) {
    doc.text(`Transport: ${challan.transportName} (LR: ${challan.lrNumber || 'N/A'})`, rightX, y + 24);
  }

  y += 34;

  // Items Table
  const rows = challan.items.map((item, idx) => {
    let spec = item.description;
    if (item.size || item.gauge) {
      spec += ` [${item.size ? `Size: ${item.size}"` : ''} ${item.gauge ? `Gauge: ${item.gauge}` : ''}]`;
    }
    return [
      (idx + 1).toString(),
      spec,
      `${item.quantity} ${item.unit}`,
      `${item.bundlesCount || 1} Bundles`,
      item.netWeightKg ? `${item.netWeightKg} Kg` : '-',
      item.remarks || 'Good Condition',
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [['#', 'Material Description & Packaging Specs', 'Quantity', 'Bundles', 'Net Weight', 'Remarks']],
    body: rows,
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 80, fontStyle: 'bold' },
      2: { cellWidth: 26, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 22, halign: 'center' },
      4: { cellWidth: 22, halign: 'center' },
      5: { cellWidth: 22 },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 12;

  // Signatures
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text("Receiver's Signature & Stamp", 18, finalY);
  doc.text('Driver / Carrier Signature', pageWidth / 2 - 20, finalY);
  doc.text(`For ${getConfiguredCompanyHeaderTitle()}`, pageWidth - 50, finalY);

  doc.setFont('helvetica', 'normal');
  doc.text('(Authorized Signatory)', pageWidth - 46, finalY + 14);

  const fileName = `Challan_${challan.challanNumber}_${challan.customerName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  doc.save(fileName);
}

export function generateThermalReceiptPdf(bill: Bill): void {
  // POS 80mm width (80mm x 200mm dynamic thermal layout)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [80, 200],
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(getConfiguredCompanyHeaderTitle(), 40, 8, { align: 'center' });

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text(getConfiguredCompanySubtitle(), 40, 12, { align: 'center' });
  doc.text(getConfiguredCompanyAddress(), 40, 15, { align: 'center' });

  doc.line(4, 17, 76, 17);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text(`Invoice #: ${bill.billNumber}`, 4, 21);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${formatDate(bill.date)}`, 4, 25);
  doc.text(`Customer: ${bill.customerName}`, 4, 29);
  doc.text(`GSTIN: ${bill.customerGstin || 'URP'}`, 4, 33);

  doc.line(4, 35, 76, 35);

  let y = 39;
  doc.setFont('helvetica', 'bold');
  doc.text('Item / Specs', 4, y);
  doc.text('Qty', 46, y);
  doc.text('Amt (₹)', 76, y, { align: 'right' });
  y += 4;

  doc.setFont('helvetica', 'normal');
  bill.items.forEach((item) => {
    let title = item.description;
    if (item.bagSize || item.micronGauge) {
      title += ` (${item.bagSize ? item.bagSize + '"' : ''} ${item.micronGauge || ''})`;
    }
    doc.text(title.substring(0, 22), 4, y);
    doc.text(`${item.sellQty} ${item.sellUnit}`, 46, y);
    doc.text(formatCurrency(item.sellAmount).replace('₹', ''), 76, y, { align: 'right' });
    y += 4;
  });

  if (bill.stereoDyeSale && bill.stereoDyeSale > 0) {
    doc.text('Stereo Cylinder Charge', 4, y);
    doc.text('1 Job', 46, y);
    doc.text(formatCurrency(bill.stereoDyeSale).replace('₹', ''), 76, y, { align: 'right' });
    y += 4;
  }

  doc.line(4, y, 76, y);
  y += 4;

  doc.setFont('helvetica', 'bold');
  doc.text('Subtotal:', 4, y);
  doc.text(formatCurrency(bill.subtotalSale).replace('₹', ''), 76, y, { align: 'right' });
  y += 4;

  doc.text('GST (18%):', 4, y);
  doc.text(formatCurrency(bill.gstAmountSale).replace('₹', ''), 76, y, { align: 'right' });
  y += 4;

  doc.setFontSize(9);
  doc.text('Total Net Payable:', 4, y);
  doc.text(formatCurrency(bill.totalSaleAmount).replace('₹', ''), 76, y, { align: 'right' });
  y += 6;

  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.text('Thank you for your business!', 40, y, { align: 'center' });

  doc.save(`POS_Receipt_${bill.billNumber}.pdf`);
}

export interface ExpenseReportSummary {
  count: number;
  totalAmount: number;
  totalGst: number;
  avgAmount: number;
  totalAllAmount: number;
  percentageOfTotal: number;
  isFilteredActive: boolean;
  totalRecordsCount: number;
}

export interface ExpenseReportFilterDetails {
  searchQuery?: string;
  startDate?: string;
  endDate?: string;
  categoryFilter?: string;
  selectedCategoryNames?: string[];
}

export function generateExpenseReportPdf(
  filteredExpenses: Expense[],
  summary: ExpenseReportSummary,
  filters: ExpenseReportFilterDetails,
  getCategoryLabel: (catId: string) => string
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 30, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6.5, 17);

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 34, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text('Factory Expense Management ERP • By JCA Services', 34, 18.5);

  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Generated On: ${generatedOn}`, 34, 24);

  // Document Badge (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 75, 8, 61, 14, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('EXPENSE AUDIT REPORT', pageWidth - 44.5, 17, { align: 'center' });

  let y = 36;

  // Summary KPI Box (4 Columns)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 28, 3, 3, 'FD');

  const cardW = (pageWidth - 28 - 9) / 4;

  // Card 1: Total Sum
  doc.setTextColor(16, 185, 129); // Emerald 600
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('FILTERED TOTAL SUM', 17, y + 6);
  doc.setFontSize(11);
  doc.text(formatCurrency(summary.totalAmount), 17, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`${summary.percentageOfTotal.toFixed(1)}% of total logged`, 17, y + 19);

  // Card 2: Count
  const c2X = 17 + cardW + 3;
  doc.setTextColor(79, 70, 229); // Indigo 600
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('MATCHING VOUCHERS', c2X, y + 6);
  doc.setFontSize(11);
  doc.text(`${summary.count} Entries`, c2X, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Out of ${summary.totalRecordsCount} total vouchers`, c2X, y + 19);

  // Card 3: Eligible GST ITC
  const c3X = 17 + (cardW + 3) * 2;
  doc.setTextColor(37, 99, 235); // Blue 600
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('ELIGIBLE GST ITC', c3X, y + 6);
  doc.setFontSize(11);
  doc.text(formatCurrency(summary.totalGst), c3X, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Input Tax Credit on subset', c3X, y + 19);

  // Card 4: Avg per Voucher
  const c4X = 17 + (cardW + 3) * 3;
  doc.setTextColor(217, 119, 6); // Amber 600
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('AVG / VOUCHER', c4X, y + 6);
  doc.setFontSize(11);
  doc.text(formatCurrency(summary.avgAmount), c4X, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Mean expense amount', c4X, y + 19);

  y += 33;

  // Active Filter Details Banner if any filters applied
  if (summary.isFilteredActive) {
    doc.setFillColor(238, 242, 255); // Indigo 50
    doc.setDrawColor(199, 210, 254);
    doc.roundedRect(14, y, pageWidth - 28, 12, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(67, 56, 202); // Indigo 700

    const activeParts: string[] = [];
    if (filters.searchQuery) activeParts.push(`Search: "${filters.searchQuery}"`);
    if (filters.startDate || filters.endDate) {
      activeParts.push(`Date Range: ${filters.startDate ? formatDate(filters.startDate) : 'Start'} to ${filters.endDate ? formatDate(filters.endDate) : 'Today'}`);
    }
    if (filters.selectedCategoryNames && filters.selectedCategoryNames.length > 0) {
      activeParts.push(`Categories: ${filters.selectedCategoryNames.join(', ')}`);
    } else if (filters.categoryFilter && filters.categoryFilter !== 'all') {
      activeParts.push(`Category: ${getCategoryLabel(filters.categoryFilter)}`);
    }

    doc.text(`Active Filters Applied: ${activeParts.join(' | ') || 'Custom Filter Subset'}`, 18, y + 7.5);
    y += 16;
  }

  // Expenses Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text(`FILTERED EXPENSE VOUCHER LISTING (${filteredExpenses.length} Records)`, 14, y);
  y += 4;

  const tableRows = filteredExpenses.map((e, idx) => {
    const catLabel = getCategoryLabel(e.category);
    const taxableAmt = (e.amount || 0) - (e.gstAmount || 0);
    const modeLabel = e.paymentMode.replace('_', ' ').toUpperCase();

    return [
      (idx + 1).toString(),
      formatDate(e.date),
      catLabel,
      e.title,
      e.recipientName || 'Petty Cash',
      modeLabel,
      e.receiptRef || '-',
      taxableAmt > 0 ? formatCurrency(taxableAmt) : formatCurrency(e.amount),
      e.gstAmount && e.gstAmount > 0 ? formatCurrency(e.gstAmount) : '-',
      formatCurrency(e.amount),
    ];
  });

  const totalTaxable = filteredExpenses.reduce((sum, e) => sum + ((e.amount || 0) - (e.gstAmount || 0)), 0);

  autoTable(doc, {
    startY: y,
    head: [['#', 'Date', 'Category', 'Expense Description', 'Recipient', 'Mode', 'Ref No', 'Taxable', 'GST (ITC)', 'Total (₹)']],
    body: tableRows,
    foot: [
      [
        '',
        '',
        'TOTALS',
        `${filteredExpenses.length} Vouchers`,
        '',
        '',
        '',
        formatCurrency(totalTaxable),
        formatCurrency(summary.totalGst),
        formatCurrency(summary.totalAmount),
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59], // Slate 800
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [51, 65, 85],
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 18 },
      2: { cellWidth: 24, fontStyle: 'bold' },
      3: { cellWidth: 42 },
      4: { cellWidth: 24 },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 18 },
      7: { cellWidth: 20, halign: 'right' },
      8: { cellWidth: 18, halign: 'right' },
      9: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 14, right: 14 },
  });

  // Footer & Page Numbers
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Jainam ERP • By JCA Services • Expense Audit Report • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `Expense_Report_${dateStamp}.pdf`;
  doc.save(fileName);
}

export interface DashboardSummaryPdfParams {
  bills: Bill[];
  parties?: Party[];
  locationLabel?: string;
  startDate?: string;
  endDate?: string;
  expenses?: Expense[];
}

export function generateDashboardSummaryPdf(params: DashboardSummaryPdfParams): void {
  const { bills, parties = [], locationLabel = 'All Factory Locations', startDate, endDate, expenses = [] } = params;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // 1. Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 30, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6.5, 17);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 34, 13);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text(getConfiguredCompanySubtitle(), 34, 18.5);

  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(`Location Context: ${locationLabel} | Date: ${generatedOn}`, 34, 24);

  // Document Badge (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 78, 8, 64, 14, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('EXECUTIVE DASHBOARD REPORT', pageWidth - 46, 17, { align: 'center' });

  let y = 36;

  // --- COMPUTE DASHBOARD METRICS ---
  // A. Outstanding Bills & Receivables
  const activeUnpaidBills = bills.filter((b) => (b.customerBalanceDue || 0) > 0);
  const totalCustomerReceivables = activeUnpaidBills.reduce((s, b) => s + (b.customerBalanceDue || 0), 0);

  const now = new Date().setHours(0, 0, 0, 0);
  const overdueBills = activeUnpaidBills.filter((b) => {
    if (!b.dueDate) return false;
    const dueTime = new Date(b.dueDate).getTime();
    return !isNaN(dueTime) && dueTime < now;
  });

  const totalOverdueAmount = overdueBills.reduce((s, b) => s + (b.customerBalanceDue || 0), 0);

  // Aging Buckets
  let bucket0to30Amt = 0;
  let bucket0to30Count = 0;
  let bucket30to60Amt = 0;
  let bucket30to60Count = 0;
  let bucket60PlusAmt = 0;
  let bucket60PlusCount = 0;

  activeUnpaidBills.forEach((b) => {
    const daysOverdue = b.dueDate ? Math.max(0, Math.floor((now - new Date(b.dueDate).getTime()) / (1000 * 60 * 60 * 24))) : 0;
    const due = b.customerBalanceDue || 0;

    if (daysOverdue <= 30) {
      bucket0to30Amt += due;
      bucket0to30Count++;
    } else if (daysOverdue <= 60) {
      bucket30to60Amt += due;
      bucket30to60Count++;
    } else {
      bucket60PlusAmt += due;
      bucket60PlusCount++;
    }
  });

  const mfgUnpaidBills = bills.filter((b) => (b.manufacturerBalanceDue || 0) > 0);
  const totalMfgPayable = mfgUnpaidBills.reduce((s, b) => s + (b.manufacturerBalanceDue || 0), 0);

  // B. Revenue & Cost Financial Performance
  const totalRevenue = bills.reduce((s, b) => s + (b.totalSaleAmount || 0), 0);
  const totalCost = bills.reduce((s, b) => s + (b.totalCostAmount || 0), 0);
  const totalProfit = totalRevenue - totalCost;
  const profitMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

  // C. Tax Liability & GST Metrics
  const gstSalesBills = bills.filter((b) => b.customerTaxType === 'gst' || (b.gstAmountSale || 0) > 0);
  const gstMfgBills = bills.filter((b) => b.manufacturerTaxType === 'gst' || (b.gstAmountCost || 0) > 0);

  const totalOutputGst = gstSalesBills.reduce((s, b) => s + (b.gstAmountSale || 0), 0);
  const totalInputGstMfg = gstMfgBills.reduce((s, b) => s + (b.gstAmountCost || 0), 0);
  const totalInputGstExpenses = expenses.reduce((s, e) => s + (e.gstAmount || 0), 0);
  const totalInputTaxCredit = totalInputGstMfg + totalInputGstExpenses;
  const netGstLiability = totalOutputGst - totalInputTaxCredit;

  // 2. Executive Summary KPI Grid (4 Box Cards)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 28, 3, 3, 'FD');

  const cardW = (pageWidth - 28 - 9) / 4;

  // Card 1: Total Sales Revenue
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('TOTAL REVENUE', 17, y + 6);
  doc.setFontSize(11);
  doc.text(formatCurrency(totalRevenue), 17, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`${bills.length} Total Sales Invoices`, 17, y + 19);

  // Card 2: Net Profit & Margin
  const c2X = 17 + cardW + 3;
  doc.setTextColor(22, 101, 52); // Emerald
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('NET PROFIT MARGIN', c2X, y + 6);
  doc.setFontSize(11);
  doc.text(formatCurrency(totalProfit), c2X, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(22, 101, 52);
  doc.text(`${profitMargin.toFixed(1)}% Profitability`, c2X, y + 19);

  // Card 3: Total Outstanding Receivables
  const c3X = 17 + (cardW + 3) * 2;
  doc.setTextColor(180, 83, 9); // Amber
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('RECEIVABLES DUE', c3X, y + 6);
  doc.setFontSize(11);
  doc.text(formatCurrency(totalCustomerReceivables), c3X, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(225, 29, 72); // Rose
  doc.text(`Overdue: ${formatCurrency(totalOverdueAmount)} (${overdueBills.length} bills)`, c3X, y + 19);

  // Card 4: Net GST Liability
  const c4X = 17 + (cardW + 3) * 3;
  const isGstPayable = netGstLiability >= 0;
  doc.setTextColor(isGstPayable ? 180 : 30, isGstPayable ? 83 : 64, isGstPayable ? 9 : 175);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(isGstPayable ? 'NET GST PAYABLE' : 'NET ITC CREDIT', c4X, y + 6);
  doc.setFontSize(11);
  doc.text(formatCurrency(Math.abs(netGstLiability)), c4X, y + 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(`Output: ${formatCurrency(totalOutputGst)} | ITC: ${formatCurrency(totalInputTaxCredit)}`, c4X, y + 19);

  y += 33;

  // --- SECTION 1: OUTSTANDING BILLS & AGING ANALYSIS OVERVIEW ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text('1. OUTSTANDING BILLS & AGING ANALYSIS OVERVIEW', 14, y);
  y += 4;

  const agingRows = [
    [
      'Current / Recent (0 - 30 Days)',
      bucket0to30Count.toString(),
      formatCurrency(bucket0to30Amt),
      totalCustomerReceivables > 0 ? `${((bucket0to30Amt / totalCustomerReceivables) * 100).toFixed(1)}%` : '0%',
      'Normal Collection Cycle',
    ],
    [
      'Moderately Overdue (30 - 60 Days)',
      bucket30to60Count.toString(),
      formatCurrency(bucket30to60Amt),
      totalCustomerReceivables > 0 ? `${((bucket30to60Amt / totalCustomerReceivables) * 100).toFixed(1)}%` : '0%',
      'Follow-up Required via WhatsApp',
    ],
    [
      'Critical Overdue (60+ Days)',
      bucket60PlusCount.toString(),
      formatCurrency(bucket60PlusAmt),
      totalCustomerReceivables > 0 ? `${((bucket60PlusAmt / totalCustomerReceivables) * 100).toFixed(1)}%` : '0%',
      'Urgent Active Escalation Required',
    ],
    [
      'Manufacturer Payables Liability',
      mfgUnpaidBills.length.toString(),
      formatCurrency(totalMfgPayable),
      '-',
      'Pending Vendor Settle Balances',
    ],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Aging Bucket Category', 'Bill Count', 'Outstanding Amount (₹)', '% Share', 'Recommended Action']],
    body: agingRows,
    foot: [
      [
        'TOTAL CUSTOMER RECEIVABLES',
        activeUnpaidBills.length.toString(),
        formatCurrency(totalCustomerReceivables),
        '100.0%',
        `Overdue: ${formatCurrency(totalOverdueAmount)}`,
      ],
    ],
    theme: 'grid',
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [51, 65, 85],
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8,
    },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: 'bold' },
      1: { cellWidth: 22, halign: 'center' },
      2: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 22, halign: 'center' },
      4: { cellWidth: 45 },
    },
    margin: { left: 14, right: 14 },
  });

  y = (doc as any).lastAutoTable.finalY + 6;

  // Top 5 Outstanding Customer Invoices Table
  if (activeUnpaidBills.length > 0) {
    const sortedUnpaid = [...activeUnpaidBills]
      .sort((a, b) => (b.customerBalanceDue || 0) - (a.customerBalanceDue || 0))
      .slice(0, 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text('Top Unpaid Customer Invoices Requiring Active Collection:', 14, y);
    y += 3;

    const topUnpaidRows = sortedUnpaid.map((b, idx) => {
      const daysOverdue = b.dueDate ? Math.max(0, Math.floor((now - new Date(b.dueDate).getTime()) / (1000 * 60 * 60 * 24))) : 0;
      return [
        (idx + 1).toString(),
        b.billNumber,
        b.customerName,
        formatDate(b.date),
        b.dueDate ? formatDate(b.dueDate) : '-',
        daysOverdue > 0 ? `${daysOverdue}d OVERDUE` : 'CURRENT',
        formatCurrency(b.customerBalanceDue || 0),
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [['#', 'Inv No', 'Customer Name', 'Bill Date', 'Due Date', 'Status', 'Balance Due (₹)']],
      body: topUnpaidRows,
      theme: 'grid',
      headStyles: {
        fillColor: [180, 83, 9], // Amber 700
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      bodyStyles: {
        fontSize: 7,
        textColor: [51, 65, 85],
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 22, fontStyle: 'bold' },
        2: { cellWidth: 50 },
        3: { cellWidth: 22 },
        4: { cellWidth: 22 },
        5: { cellWidth: 28, halign: 'center', fontStyle: 'bold' },
        6: { cellWidth: 30, halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // --- SECTION 2: REVENUE VS COST FINANCIAL PERFORMANCE CHART DATA ---
  if (y > doc.internal.pageSize.getHeight() - 50) {
    doc.addPage();
    y = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text('2. REVENUE VS COST FINANCIAL PERFORMANCE SUMMARY', 14, y);
  y += 4;

  const finRows = [
    ['Total Billed Gross Revenue', formatCurrency(totalRevenue), '100.0%', 'Gross Sales Billed across all invoices'],
    ['Total Manufacturing Costings', formatCurrency(totalCost), totalRevenue > 0 ? `${((totalCost / totalRevenue) * 100).toFixed(1)}%` : '0%', 'Raw material & factory costings'],
    ['Gross Operating Profit', formatCurrency(totalProfit), `${profitMargin.toFixed(1)}%`, 'Net manufacturing profit margin'],
    ['GST Tax Collected on Sales', formatCurrency(totalOutputGst), '-', '18% GST collected from GST customers'],
    ['Input Tax Credit (Purchases & Expenses)', formatCurrency(totalInputTaxCredit), '-', '18% GST paid to vendors & expense claims'],
  ];

  autoTable(doc, {
    startY: y,
    head: [['Financial Metric Item', 'Amount (₹)', 'Margin %', 'Operational Description']],
    body: finRows,
    theme: 'grid',
    headStyles: {
      fillColor: [22, 101, 52], // Emerald 800
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 65, fontStyle: 'bold' },
      1: { cellWidth: 38, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 25, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 54 },
    },
    margin: { left: 14, right: 14 },
  });

  y = (doc as any).lastAutoTable.finalY + 8;

  // --- SECTION 3: TAX LIABILITY DATA & GST SUMMARY ---
  if (y > doc.internal.pageSize.getHeight() - 45) {
    doc.addPage();
    y = 16;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text('3. TAX LIABILITY & GST COMPLIANCE SUMMARY', 14, y);
  y += 4;

  const cgstLiability = Math.abs(netGstLiability) / 2;
  const sgstLiability = Math.abs(netGstLiability) / 2;

  const taxRows = [
    [
      'GSTR-1 Outward Sales GST (Output Tax)',
      formatCurrency(totalOutputGst),
      formatCurrency(totalOutputGst / 2),
      formatCurrency(totalOutputGst / 2),
      'Collected on B2B / GST Sales',
    ],
    [
      'GSTR-3B Inward Purchase GST (Vendor ITC)',
      formatCurrency(totalInputGstMfg),
      formatCurrency(totalInputGstMfg / 2),
      formatCurrency(totalInputGstMfg / 2),
      'ITC claimed on Manufacturer Costs',
    ],
    [
      'Expense Input Tax Credit (Expense ITC)',
      formatCurrency(totalInputGstExpenses),
      formatCurrency(totalInputGstExpenses / 2),
      formatCurrency(totalInputGstExpenses / 2),
      'ITC claimed on Factory Expenses',
    ],
    [
      isGstPayable ? 'NET GST PAYABLE TO GOVT' : 'EXCESS ITC CARRY FORWARD',
      formatCurrency(Math.abs(netGstLiability)),
      formatCurrency(cgstLiability),
      formatCurrency(sgstLiability),
      isGstPayable ? 'Net Tax Payable via Challan' : 'Balance ITC Available next month',
    ],
  ];

  autoTable(doc, {
    startY: y,
    head: [['GST Component', 'Total Amount (₹)', 'CGST (9%)', 'SGST (9%)', 'Compliance Status']],
    body: taxRows,
    theme: 'grid',
    headStyles: {
      fillColor: [79, 70, 229], // Indigo 600
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 62, fontStyle: 'bold' },
      1: { cellWidth: 32, halign: 'right', fontStyle: 'bold' },
      2: { cellWidth: 24, halign: 'right' },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 40 },
    },
    margin: { left: 14, right: 14 },
  });

  // Page Numbers & Footer
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Jainam ERP • By JCA Services • Executive Dashboard Report • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `Executive_Dashboard_Summary_${dateStamp}.pdf`;
  doc.save(fileName);
}

/**
 * Generate a single, consolidated PDF report containing the filtered/selected bills list.
 */
export function generateConsolidatedBillsPdf(
  bills: Bill[],
  reportTitle: string = 'CONSOLIDATED INVOICES & RECEIVABLES REPORT'
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 28, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 6, 16);

  // Company Branding
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(getConfiguredCompanyHeaderTitle(), 33, 12.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text(getConfiguredCompanySubtitle(), 33, 18);
  doc.text(getConfiguredCompanyAddress(), 33, 23);

  // Document Title Badge (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 85, 8, 71, 12, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('BULK PDF INVOICE EXPORT', pageWidth - 80, 15.5);

  let y = 34;

  // Title section
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(reportTitle.toUpperCase(), 14, y);

  y += 5;

  // Summary KPI Metrics Card
  const totalAmount = bills.reduce((sum, b) => sum + (b.totalSaleAmount || 0), 0);
  const totalPaid = bills.reduce((sum, b) => sum + (b.customerPaidAmount || 0), 0);
  const totalDue = bills.reduce((sum, b) => sum + (b.customerBalanceDue || 0), 0);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 22, 3, 3, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`Filtered Invoices: ${bills.length}`, 18, y + 8);
  doc.text(`Total Billed Value: ${formatCurrency(totalAmount)}`, 18, y + 15);

  const rightColX = pageWidth - 90;
  doc.text(`Total Amount Received: ${formatCurrency(totalPaid)}`, rightColX, y + 8);
  doc.setTextColor(totalDue > 0 ? 225 : 16, totalDue > 0 ? 29 : 185, totalDue > 0 ? 72 : 129);
  doc.text(`Net Outstanding Balance Due: ${formatCurrency(totalDue)}`, rightColX, y + 15);

  y += 28;

  // Invoice Data Table
  const tableRows = bills.map((b) => {
    const statusText = (b.customerPaymentStatus || 'pending')
      .toUpperCase()
      .replace('_', ' ');
    const firstItem = b.items && b.items.length > 0 ? b.items[0] : null;
    const desc = firstItem
      ? `${firstItem.description}${firstItem.bagSize ? ` (${firstItem.bagSize})` : ''}`
      : 'Plastic Packaging';
    return [
      b.billNumber || '-',
      b.date ? formatDate(b.date) : '-',
      b.customerName || 'Cash Customer',
      desc,
      formatCurrency(b.totalSaleAmount || 0),
      formatCurrency(b.customerPaidAmount || 0),
      formatCurrency(b.customerBalanceDue || 0),
      statusText,
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [['Bill #', 'Date', 'Customer Name', 'Item / Details', 'Total (₹)', 'Paid (₹)', 'Due (₹)', 'Status']],
    body: tableRows,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 22, fontStyle: 'bold' },
      1: { cellWidth: 20 },
      2: { cellWidth: 38, fontStyle: 'bold' },
      3: { cellWidth: 28 },
      4: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      5: { cellWidth: 22, halign: 'right' },
      6: { cellWidth: 22, halign: 'right', fontStyle: 'bold' },
      7: { cellWidth: 20, halign: 'center' },
    },
    margin: { left: 14, right: 14 },
    foot: [
      [
        'TOTALS',
        '',
        `${bills.length} Invoices`,
        '',
        formatCurrency(totalAmount),
        formatCurrency(totalPaid),
        formatCurrency(totalDue),
        '',
      ],
    ],
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: 8,
    },
  });

  // Footer with Page Numbers
  const totalPages = (doc as unknown as { internal: { getNumberOfPages: () => number } }).internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Jainam ERP • By JCA Services • Consolidated Invoices Export • Generated ${new Date().toLocaleDateString()} • Page ${i} of ${totalPages}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'center' }
    );
  }

  const dateStamp = new Date().toISOString().split('T')[0];
  doc.save(`Jainam_ERP_Consolidated_Bills_${dateStamp}.pdf`);
}

export function generatePaymentReceiptPdf(
  bill: Bill,
  payment: CustomerPayment,
  party?: Party
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Header Banner (Deep Forest Slate #243333)
  doc.setFillColor(36, 51, 51);
  doc.rect(0, 0, pageWidth, 32, 'F');
  drawArchitecturalCubePdfMark(doc, 14, 7, 17);

  // Company Name & Info
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(getConfiguredCompanyHeaderTitle(), 34, 13.5);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(216, 220, 221);
  doc.text(getConfiguredCompanySubtitle(), 34, 19.5);
  doc.text(getConfiguredCompanyAddress(), 34, 24.5);

  // Badge: PAYMENT RECEIPT (Warm Copper #C87D4B)
  doc.setFillColor(200, 125, 75);
  doc.roundedRect(pageWidth - 72, 8, 58, 15, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('PAYMENT RECEIPT', pageWidth - 43, 15, { align: 'center' });
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.text('OFFICIAL ACKNOWLEDGEMENT', pageWidth - 43, 20, { align: 'center' });

  // Receipt Meta Card
  let y = 38;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, pageWidth - 28, 24, 2, 2, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('RECEIPT NUMBER', 18, y + 6);
  doc.text('PAYMENT DATE', 65, y + 6);
  doc.text('FOR INVOICE NO.', 115, y + 6);
  doc.text('PAYMENT MODE', 158, y + 6);

  const receiptRef = payment.referenceNo || payment.id.replace('cp-', 'RCPT-');
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text(receiptRef, 18, y + 13);
  doc.text(formatDate(payment.date), 65, y + 13);
  doc.text(`Bill #${bill.billNumber || bill.id}`, 115, y + 13);
  doc.text(payment.mode.toUpperCase().replace('_', ' '), 158, y + 13);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Status: Verified & Accounted`, 18, y + 19);
  doc.text(`Master Ref: ${bill.masterRefNo || bill.billNumber}`, 115, y + 19);

  y += 30;

  // Received From (Customer Info) & Payment Summary Grid
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, y, (pageWidth - 32) / 2, 38, 2, 2, 'D');
  doc.roundedRect(14 + (pageWidth - 32) / 2 + 4, y, (pageWidth - 32) / 2, 38, 2, 2, 'D');

  // Customer Card Header
  doc.setFillColor(241, 245, 249);
  doc.rect(14, y, (pageWidth - 32) / 2, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('RECEIVED FROM (CUSTOMER DETAILS)', 18, y + 5.5);

  const custName = party?.name || bill.customerName || 'Valued Customer';
  const custCity = party?.city || bill.customerCity || 'Gujarat';
  const custGstin = party?.gstin || bill.customerGstin || 'N/A (Unregistered / Retail)';
  const custPhone = party?.phone || party?.whatsappNumbers || bill.customerWhatsapp || '-';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(custName, 18, y + 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`City / Location: ${custCity}`, 18, y + 21);
  doc.text(`GSTIN: ${custGstin}`, 18, y + 26);
  doc.text(`Phone / WhatsApp: ${custPhone}`, 18, y + 31);

  // Receipt Financial Summary Card Header
  const rightBoxX = 14 + (pageWidth - 32) / 2 + 4;
  doc.setFillColor(241, 245, 249);
  doc.rect(rightBoxX, y, (pageWidth - 32) / 2, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('SETTLEMENT BREAKDOWN', rightBoxX + 4, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Invoice Total Sale Amount:`, rightBoxX + 4, y + 15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(formatCurrency(bill.totalSaleAmount || 0), pageWidth - 18, y + 15, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Total Paid To Date:`, rightBoxX + 4, y + 21);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(16, 185, 129);
  doc.text(formatCurrency(bill.customerPaidAmount || payment.amount), pageWidth - 18, y + 21, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Current Outstanding Balance:`, rightBoxX + 4, y + 27);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(bill.customerBalanceDue > 0 ? 225 : 16, bill.customerBalanceDue > 0 ? 29 : 185, bill.customerBalanceDue > 0 ? 72 : 129);
  doc.text(formatCurrency(bill.customerBalanceDue || 0), pageWidth - 18, y + 27, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Invoice Status: ${(bill.customerPaymentStatus || 'paid').toUpperCase().replace('_', ' ')}`, rightBoxX + 4, y + 33);

  y += 44;

  // Prominent Amount Received Banner
  doc.setFillColor(236, 253, 245); // Emerald 50
  doc.setDrawColor(16, 185, 129); // Emerald 500
  doc.setLineWidth(0.5);
  doc.roundedRect(14, y, pageWidth - 28, 24, 2, 2, 'FD');

  doc.setTextColor(6, 95, 70); // Emerald 800
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('AMOUNT RECEIVED IN WORDS / PAYMENT CONFIRMATION', 20, y + 7);

  doc.setFontSize(16);
  doc.setTextColor(4, 120, 87); // Emerald 700
  doc.text(`Rs. ${payment.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 20, y + 17);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(6, 95, 70);
  doc.text(
    `Received with thanks via ${payment.mode.toUpperCase().replace('_', ' ')}${payment.referenceNo ? ` (Ref/UTR: ${payment.referenceNo})` : ''} on ${formatDate(payment.date)}.`,
    pageWidth - 20,
    y + 14,
    { align: 'right' }
  );

  y += 30;

  // Transaction Specifics Table
  const tableHead = [['Transaction Field', 'Particulars / Value']];
  const tableData = [
    ['Payment Receipt Reference', payment.referenceNo || payment.id],
    ['Payment Transaction Date', formatDate(payment.date)],
    ['Payment Mode / Channel', payment.mode.toUpperCase().replace('_', ' ')],
    ['Amount Credited', formatCurrency(payment.amount)],
    ['Billed Invoice Reference', `Bill #${bill.billNumber} (Dated: ${formatDate(bill.date)})`],
    ['Party Credited', `${custName} (${custCity})`],
    ['Payment Notes / Memo', payment.notes || 'Received payment against outstanding sales invoice.'],
    ['Reconciliation Status', 'Cleared & Synchronized to Company Ledger'],
  ];

  autoTable(doc, {
    startY: y,
    head: tableHead,
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { cellWidth: 55, fontStyle: 'bold', fillColor: [248, 250, 252] },
      1: { cellWidth: pageWidth - 28 - 55 },
    },
    margin: { left: 14, right: 14 },
  });

  const lastTableY = (doc as any).lastAutoTable?.finalY || y + 50;

  // Authorization & Signatory Stamp Box
  let sigY = Math.max(lastTableY + 12, pageHeight - 55);

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.roundedRect(pageWidth - 75, sigY, 61, 28, 2, 2, 'D');

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`For ${getConfiguredCompanyHeaderTitle()}`, pageWidth - 70, sigY + 6);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(148, 163, 184);
  doc.text('[Digitally Verified / Authorized]', pageWidth - 70, sigY + 16);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Authorised Signatory', pageWidth - 70, sigY + 24);

  // Left Note
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('• This is a computer-generated official receipt valid without manual signature.', 14, sigY + 6);
  doc.text('• Subject to realisation of Cheque / RTGS / NEFT / UPI settlement.', 14, sigY + 11);
  doc.text('• Thank you for your continued partnership and prompt payment!', 14, sigY + 16);

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Jainam ERP • By JCA Services • Official Payment Receipt • ${new Date().toLocaleDateString()} • ${payment.id}`,
    pageWidth / 2,
    pageHeight - 8,
    { align: 'center' }
  );

  const cleanBillNo = (bill.billNumber || 'BILL').replace(/[^a-zA-Z0-9]/g, '_');
  const cleanRef = (payment.referenceNo || payment.id).replace(/[^a-zA-Z0-9]/g, '_');
  doc.save(`Payment_Receipt_${cleanBillNo}_${cleanRef}.pdf`);
}

/**
 * Standalone, 100% non-ledger Transport Copy / Delivery Challan PDF generator
 * for Series 2 bills. Contains ZERO GSTIN, ZERO GST tax lines, ZERO pricing/amounts,
 * and ZERO company invoice header branding.
 */
export function generateTransportCopyPdf(payload: {
  refNo: string;
  consigneeName: string;
  deliveryAddress: string;
  city: string;
  phone: string;
  parcelsCount: string;
  transporterName: string;
  vehicleNumber: string;
  lrNumber: string;
  dispatchDateIso: string;
  items: { description: string; qty: number; unit: string; weightKg: number }[];
  totalWeightKg: number;
}): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const isoMatch = (payload.dispatchDateIso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dispatchDateLabel = isoMatch
    ? `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`
    : formatDate(payload.dispatchDateIso);

  // Header
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('DELIVERY CHALLAN / DISPATCH COPY', 14, 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text('Transport Copy · For Material Movement Only', 14, 24);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Ref No: ${payload.refNo}`, pageWidth - 14, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`Dispatch Date: ${dispatchDateLabel}`, pageWidth - 14, 22, { align: 'right' });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(14, 28, pageWidth - 14, 28);

  // Consignee & Transport Boxes
  const boxY = 34;
  const halfW = (pageWidth - 32) / 2;

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.roundedRect(14, boxY, halfW, 30, 1.5, 1.5, 'S');
  doc.roundedRect(14 + halfW + 4, boxY, halfW, 30, 1.5, 1.5, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('CONSIGNEE / DELIVERY TO', 18, boxY + 6);
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(payload.consigneeName || '-', 18, boxY + 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  if (payload.deliveryAddress) {
    doc.text(doc.splitTextToSize(payload.deliveryAddress, halfW - 8).slice(0, 2), 18, boxY + 17);
  }
  const cityPhone = [payload.city ? `City: ${payload.city}` : '', payload.phone ? `Ph: ${payload.phone}` : '']
    .filter(Boolean)
    .join('  |  ');
  if (cityPhone) {
    doc.text(cityPhone, 18, boxY + 26.5);
  }

  const rx = 14 + halfW + 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('TRANSPORT & DISPATCH INFO', rx, boxY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text(`Parcels / Packets: ${payload.parcelsCount || '-'}`, rx, boxY + 12);
  doc.text(`Transporter: ${payload.transporterName || '-'}`, rx, boxY + 17.5);
  doc.text(`Vehicle #: ${payload.vehicleNumber || '-'}`, rx, boxY + 23);
  doc.text(`LR / Bilty #: ${payload.lrNumber || '-'}`, rx, boxY + 28);

  // Items Table (no rates, no GST, no GSTIN)
  const tableRows = payload.items.map((item, idx) => [
    String(idx + 1),
    item.description,
    `${item.qty} ${item.unit}`,
    item.weightKg > 0 ? `${item.weightKg} kg` : '-',
  ]);

  const totalUnits = payload.items.reduce((s, i) => s + (Number(i.qty) || 0), 0);

  autoTable(doc, {
    startY: boxY + 36,
    head: [['Sr.', 'Item Description', 'Qty / Unit', 'Weight (Kg)']],
    body: tableRows,
    foot: [[
      '',
      payload.parcelsCount ? `Total Parcels / Packets: ${payload.parcelsCount}` : 'Total',
      `${totalUnits} Units`,
      payload.totalWeightKg > 0 ? `${payload.totalWeightKg} kg` : '-',
    ]],
    theme: 'grid',
    headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold', lineColor: [15, 23, 42], lineWidth: 0.3 },
    bodyStyles: { textColor: [15, 23, 42], fontSize: 9.5, lineColor: [148, 163, 184], lineWidth: 0.2 },
    footStyles: { fillColor: [248, 250, 252], textColor: [15, 23, 42], fontStyle: 'bold', lineColor: [15, 23, 42], lineWidth: 0.3 },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 106 },
      2: { cellWidth: 32, halign: 'right' },
      3: { cellWidth: 30, halign: 'right' },
    },
    margin: { left: 14, right: 14 },
  });

  const sigY = ((doc as any).lastAutoTable?.finalY || 140) + 28;
  doc.setDrawColor(71, 85, 105);
  doc.setLineWidth(0.3);
  doc.line(14, sigY, 64, sigY);
  doc.line(pageWidth / 2 - 25, sigY, pageWidth / 2 + 25, sigY);
  doc.line(pageWidth - 64, sigY, pageWidth - 14, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('Received Goods', 39, sigY + 5, { align: 'center' });
  doc.text('Transporter / Driver', pageWidth / 2, sigY + 5, { align: 'center' });
  doc.text('Signature', pageWidth - 39, sigY + 5, { align: 'center' });

  const safeRef = (payload.refNo || 'DISPATCH').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Transport_Copy_${safeRef}.pdf`);
}
