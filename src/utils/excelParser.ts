import * as XLSX from 'xlsx';
import { Bill, Party, LineItem, UnitType, TaxType, InventoryItem, Expense } from '../types';

export interface ParsedRowDraft {
  id: string;
  sheetName: string;
  fileName?: string;
  rowIndex: number;
  
  customerName: string;
  date: string;
  billNumber: string;
  itemDescription: string;
  
  buyUnit: UnitType;
  sellUnit: UnitType;
  buyQty: number;
  sellQty: number;
  buyRate: number;
  sellRate: number;
  totalSale: number;
  totalCost: number;
  
  customerTaxType: TaxType;
  manufacturerName: string;
  manufacturerTaxType: TaxType;
  
  paidByCustomer: number;
  paidToMfg: number;
  
  isFromOldStock?: boolean;
  missingFields: string[];
  isDuplicate: boolean;
  originalRawRow: Record<string, any>;
}

export interface WorkbookParseResult {
  sheetNames: string[];
  draftsBySheet: Record<string, ParsedRowDraft[]>;
  totalRows: number;
  errors: string[];
}

export function parseWorkbookDrafts(
  arrayBuffer: ArrayBuffer,
  existingBills: Bill[] = [],
  fileName?: string
): WorkbookParseResult {
  const result: WorkbookParseResult = {
    sheetNames: [],
    draftsBySheet: {},
    totalRows: 0,
    errors: [],
  };

  try {
    const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
    result.sheetNames = workbook.SheetNames;

    const existingBillNums = new Set(
      existingBills.map((b) => b.billNumber.toLowerCase().trim())
    );

    workbook.SheetNames.forEach((sheetName) => {
      const sheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
        defval: '',
      });

      const drafts: ParsedRowDraft[] = [];

      jsonData.forEach((row, idx) => {
        // Ignore empty rows
        const hasSomeValue = Object.values(row).some(
          (v) => v !== null && v !== undefined && String(v).trim() !== ''
        );
        if (!hasSomeValue) return;

        result.totalRows++;

        const getVal = (...keys: string[]): string => {
          // 1. Clean key match
          for (const k of keys) {
            const match = Object.keys(row).find(
              (rk) =>
                rk.toLowerCase().trim().replace(/[^a-z0-9]/g, '') ===
                k.toLowerCase().replace(/[^a-z0-9]/g, '')
            );
            if (
              match &&
              row[match] !== undefined &&
              row[match] !== null &&
              String(row[match]).trim() !== ''
            ) {
              return String(row[match]).trim();
            }
          }
          // 2. Substring match
          for (const k of keys) {
            const match = Object.keys(row).find((rk) =>
              rk.toLowerCase().includes(k.toLowerCase())
            );
            if (
              match &&
              row[match] !== undefined &&
              row[match] !== null &&
              String(row[match]).trim() !== ''
            ) {
              return String(row[match]).trim();
            }
          }
          return '';
        };

        const missingFields: string[] = [];

        // Customer Name
        let customerName = getVal(
          'customer',
          'customername',
          'party',
          'client',
          'party name',
          'particulars',
          'name',
          'buyer'
        );
        if (!customerName) {
          missingFields.push('Customer Name');
          customerName = `Party Row #${idx + 1}`;
        }

        // Manufacturer / Vendor Name
        let manufacturerName = getVal(
          'manufacturer',
          'manufacturername',
          'vendor',
          'supplier',
          'mfg',
          'mill',
          'factory'
        );
        if (!manufacturerName) {
          manufacturerName = 'Balaji Casting / Mill';
        }

        // Bill / Estimate No
        let billNo = getVal(
          'billno',
          'invoiceno',
          'billnumber',
          'bill',
          'inv no',
          'vch no',
          'doc no',
          'ref no',
          'challan',
          'est no'
        );
        if (!billNo) {
          missingFields.push('Bill/Estimate Number');
          billNo = `IMP-${Date.now().toString().slice(-4)}-${idx + 1}`;
        }

        // Item / Material Description
        let itemDesc = getVal(
          'item',
          'itemdescription',
          'product',
          'material',
          'size',
          'particulars',
          'goods',
          'description',
          'quality'
        );
        if (!itemDesc) {
          itemDesc = 'Packaging Bags / Film';
        }

        // Units
        const rawBuyUnit = getVal('buyunit', 'unitbuy', 'purchase unit', 'p_unit', 'buy unit').toLowerCase();
        const buyUnit: UnitType = rawBuyUnit.includes('pc') ? 'pcs' : 'kg';

        const rawSellUnit = getVal('sellunit', 'unitsell', 'sales unit', 's_unit', 'sell unit').toLowerCase();
        const sellUnit: UnitType = rawSellUnit.includes('kg') ? 'kg' : 'pcs';

        // Quantities & Rates
        const rawBuyQty = getVal('buyqty', 'buyquantity', 'costqty', 'kgbought', 'pcsbought', 'purchase qty', 'pur_qty', 'qty');
        const buyQty = rawBuyQty ? parseFloat(rawBuyQty) || 0 : 0;

        const rawSellQty = getVal('sellqty', 'sellquantity', 'saleqty', 'kgsold', 'pcssold', 'sales qty', 'sale_qty', 'qty');
        const sellQty = rawSellQty ? parseFloat(rawSellQty) || 0 : (buyQty > 0 ? buyQty : 0);

        const rawBuyRate = getVal('buyrate', 'costrate', 'mfgprice', 'costprice', 'purchase rate', 'pur_rate', 'cost');
        const buyRate = rawBuyRate ? parseFloat(rawBuyRate) || 0 : 0;

        const rawSellRate = getVal('sellrate', 'salerate', 'saleprice', 'unitprice', 'sales rate', 'sale_rate', 'rate', 'price');
        const sellRate = rawSellRate ? parseFloat(rawSellRate) || 0 : 0;

        const rawTotalSale = getVal('totalsale', 'saleamount', 'netamount', 'total', 'grandtotal', 'amount', 'bill amount', 'gross');
        let totalSale = rawTotalSale ? parseFloat(rawTotalSale) || 0 : 0;

        const rawTotalCost = getVal('totalcost', 'purchaseamount', 'costamount', 'p_amount');
        let totalCost = rawTotalCost ? parseFloat(rawTotalCost) || 0 : 0;

        // Auto-calculate total or rate if one is missing
        if (totalSale === 0 && sellQty > 0 && sellRate > 0) {
          totalSale = sellQty * sellRate;
        } else if (sellRate === 0 && sellQty > 0 && totalSale > 0) {
          // Computed sell rate
        }

        if (totalCost === 0 && buyQty > 0 && buyRate > 0) {
          totalCost = buyQty * buyRate;
        }

        if (sellQty === 0 && buyQty === 0 && totalSale === 0) {
          missingFields.push('Qty & Rates');
        }

        // Tax Types
        const rawTax = getVal('tax', 'gst', 'customertax', 'taxtype', 'gst_type').toLowerCase();
        const customerTaxType: TaxType = (rawTax.includes('non') || rawTax.includes('est') || rawTax.includes('0')) ? 'non_gst' : 'gst';

        const rawMfgTax = getVal('mfgtax', 'vendorgst', 'mfgpaymode').toLowerCase();
        const manufacturerTaxType: TaxType = (rawMfgTax.includes('qr') || rawMfgTax.includes('non')) ? 'non_gst' : 'gst';

        // Payments
        const paidByCustomer = parseFloat(getVal('received', 'customerpaid', 'paidamount', 'advance', 'received amount')) || 0;
        const paidToMfg = parseFloat(getVal('mfgpaid', 'paidtomfg', 'mfgadvance', 'paid to mfg')) || 0;

        // Date
        let dateVal = getVal('date', 'billdate', 'invoicedate', 'vchdate', 'dt');
        if (!dateVal) {
          dateVal = new Date().toISOString().split('T')[0];
        } else {
          // Normalize date format if Excel gave Date object string
          try {
            const d = new Date(dateVal);
            if (!isNaN(d.getTime())) {
              dateVal = d.toISOString().split('T')[0];
            }
          } catch (_) {
            // Keep original string
          }
        }

        const isDuplicate = existingBillNums.has(billNo.toLowerCase().trim());

        drafts.push({
          id: `draft-${sheetName}-${idx}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          sheetName,
          fileName,
          rowIndex: idx + 1,
          customerName,
          date: dateVal,
          billNumber: billNo,
          itemDescription: itemDesc,
          buyUnit,
          sellUnit,
          buyQty,
          sellQty,
          buyRate,
          sellRate,
          totalSale,
          totalCost,
          customerTaxType,
          manufacturerName,
          manufacturerTaxType,
          paidByCustomer,
          paidToMfg,
          missingFields,
          isDuplicate,
          originalRawRow: row,
        });
      });

      result.draftsBySheet[sheetName] = drafts;
    });
  } catch (err: any) {
    result.errors.push(`Failed to process Excel workbook: ${err?.message || 'Unknown format error'}`);
  }

  return result;
}

export function convertDraftsToBills(
  drafts: ParsedRowDraft[],
  existingBills: Bill[],
  duplicateAction: 'overwrite' | 'suffix' | 'skip' = 'suffix'
): { bills: Bill[]; addedCount: number; skippedCount: number; updatedCount: number } {
  const resultBills: Bill[] = [];
  let addedCount = 0;
  let skippedCount = 0;
  let updatedCount = 0;

  const existingMap = new Map<string, Bill>();
  existingBills.forEach((b) => existingMap.set(b.billNumber.toLowerCase().trim(), b));

  drafts.forEach((draft, idx) => {
    let finalBillNo = draft.billNumber.trim();
    const isDup = existingMap.has(finalBillNo.toLowerCase());

    if (isDup) {
      if (duplicateAction === 'skip') {
        skippedCount++;
        return;
      } else if (duplicateAction === 'suffix') {
        finalBillNo = `${finalBillNo}-COPY`;
      } else if (duplicateAction === 'overwrite') {
        updatedCount++;
      }
    }

    const sellQty = draft.sellQty > 0 ? draft.sellQty : (draft.buyQty > 0 ? draft.buyQty : 1);
    const sellRate = draft.sellRate > 0 ? draft.sellRate : (draft.totalSale > 0 ? draft.totalSale / sellQty : 0);
    const subtotalSale = draft.totalSale > 0 ? draft.totalSale : (sellQty * sellRate);
    const gstSale = draft.customerTaxType === 'gst' ? subtotalSale * 0.18 : 0;
    const totalSaleAmount = subtotalSale + gstSale;

    const buyQty = draft.buyQty > 0 ? draft.buyQty : sellQty;
    const buyRate = draft.buyRate > 0 ? draft.buyRate : (draft.totalCost > 0 ? draft.totalCost / buyQty : 0);
    const subtotalCost = draft.totalCost > 0 ? draft.totalCost : (buyQty * buyRate);
    const gstCost = draft.manufacturerTaxType === 'gst' ? subtotalCost * 0.18 : 0;
    const totalCostAmount = subtotalCost + gstCost;

    const netProfit = subtotalSale - subtotalCost;
    const margin = subtotalSale > 0 ? (netProfit / subtotalSale) * 100 : 0;

    const custBalDue = Math.max(0, totalSaleAmount - draft.paidByCustomer);
    const mfgBalDue = Math.max(0, totalCostAmount - draft.paidToMfg);

    const conversionFactor = buyQty > 0 ? sellQty / buyQty : 25;

    const lineItem: LineItem = {
      id: `item-imp-${idx}-${Date.now()}`,
      description: draft.itemDescription,
      buyUnit: draft.buyUnit,
      sellUnit: draft.sellUnit,
      buyQty,
      sellQty,
      conversionFactor,
      buyRate,
      buyAmount: subtotalCost,
      sellRate,
      sellAmount: subtotalSale,
      isFromOldStock: draft.isFromOldStock,
    };

    const newBill: Bill = {
      id: `imp-bill-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      billNumber: finalBillNo,
      masterRefNo: `JP-2627-${String(idx + 100).padStart(3, '0')}`,
      date: draft.date,
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      customerId: `cust-${draft.customerName.replace(/[^a-z0-9]/gi, '').toLowerCase()}`,
      customerName: draft.customerName,
      customerTaxType: draft.customerTaxType,
      manufacturerId: `mfg-${draft.manufacturerName.replace(/[^a-z0-9]/gi, '').toLowerCase()}`,
      manufacturerName: draft.manufacturerName,
      fulfilledFromOldStock: draft.isFromOldStock,
      manufacturerTaxType: draft.manufacturerTaxType,
      items: [lineItem],
      subtotalSale,
      gstAmountSale: gstSale,
      totalSaleAmount,
      subtotalCost,
      gstAmountCost: gstCost,
      totalCostAmount,
      netProfit,
      profitMarginPercent: Math.round(margin * 100) / 100,
      orderStatus: custBalDue > 0 ? 'pending' : 'completed',
      customerPaidAmount: draft.paidByCustomer,
      customerBalanceDue: custBalDue,
      customerPaymentStatus: custBalDue === 0 ? 'fully_paid' : draft.paidByCustomer > 0 ? 'partially_paid' : 'unpaid',
      customerPayments: draft.paidByCustomer > 0 ? [{
        id: `cp-imp-${idx}`,
        date: draft.date,
        amount: draft.paidByCustomer,
        mode: 'bank_transfer',
        notes: 'Imported from Excel',
      }] : [],
      manufacturerPaidAmount: draft.paidToMfg,
      manufacturerBalanceDue: mfgBalDue,
      manufacturerPaymentStatus: mfgBalDue === 0 ? 'fully_paid' : draft.paidToMfg > 0 ? 'partially_paid' : 'unpaid',
      manufacturerPayments: draft.paidToMfg > 0 ? [{
        id: `mp-imp-${idx}`,
        date: draft.date,
        amount: draft.paidToMfg,
        mode: draft.manufacturerTaxType === 'non_gst' ? 'qr_code' : 'bank_transfer',
        notes: 'Imported from Excel',
      }] : [],
      notes: `Imported from Excel sheet (${draft.sheetName})`,
      isNonGstVault: draft.customerTaxType === 'non_gst',
    };

    resultBills.push(newBill);
    if (!isDup || duplicateAction === 'suffix') {
      addedCount++;
    }
  });

  return { bills: resultBills, addedCount, skippedCount, updatedCount };
}

export function exportBillsToExcel(
  bills: Bill[],
  filename: string = 'Jainam_ERP_Billing_Ledger.xlsx'
) {
  const exportData = bills.map((b) => ({
    'Master Ref': b.masterRefNo || '',
    'Bill / Est No': b.billNumber,
    'Date': b.date,
    'Customer Name': b.customerName,
    'Customer Tax Mode': b.customerTaxType === 'gst' ? 'GST Tax Invoice' : 'Non-GST Estimate',
    'Item Description': b.items[0]?.description || 'Packaging Bags',
    'Sale Qty': b.items[0]?.sellQty || 0,
    'Sale Unit': b.items[0]?.sellUnit || 'pcs',
    'Sale Rate': b.items[0]?.sellRate || 0,
    'Subtotal Sale (INR)': b.subtotalSale,
    'GST Sale (18%)': b.gstAmountSale,
    'Total Sale Amount (INR)': b.totalSaleAmount,
    'Customer Paid (INR)': b.customerPaidAmount,
    'Customer Due (INR)': b.customerBalanceDue,
    'Customer Payment Status': b.customerPaymentStatus.toUpperCase(),
    'Manufacturer Name': b.manufacturerName,
    'Mfg Tax Mode': b.manufacturerTaxType === 'gst' ? 'GST (Bank)' : 'Non-GST (Direct QR)',
    'Purchase Qty': b.items[0]?.buyQty || 0,
    'Purchase Unit': b.items[0]?.buyUnit || 'kg',
    'Purchase Rate': b.items[0]?.buyRate || 0,
    'Subtotal Cost (INR)': b.subtotalCost,
    'Total Cost (INR)': b.totalCostAmount,
    'Mfg Paid (INR)': b.manufacturerPaidAmount,
    'Mfg Due (INR)': b.manufacturerBalanceDue,
    'Net Profit (INR)': b.netProfit,
    'Profit Margin %': `${b.profitMarginPercent}%`,
    'Order Status': b.orderStatus.toUpperCase(),
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Billing & Purchases');
  XLSX.writeFile(workbook, filename);
}

export function exportBillsToCSV(
  bills: Bill[],
  filename: string = 'Jainam_ERP_Selected_Bills.csv'
) {
  const exportData = bills.map((b) => ({
    'Bill Number': b.billNumber,
    'Date': b.date,
    'Due Date': b.dueDate,
    'Customer Name': b.customerName,
    'City': b.customerCity || '',
    'Customer GSTIN': b.customerGstin || '',
    'Tax Type': b.customerTaxType.toUpperCase(),
    'Item Description': b.items[0]?.description || 'Packaging Bags',
    'Sell Qty': b.items[0]?.sellQty || 0,
    'Sell Unit': b.items[0]?.sellUnit || 'kg',
    'Sell Rate': b.items[0]?.sellRate || 0,
    'Subtotal Sale (INR)': b.subtotalSale,
    'GST Sale (INR)': b.gstAmountSale,
    'Total Sale Amount (INR)': b.totalSaleAmount,
    'Customer Paid (INR)': b.customerPaidAmount,
    'Customer Due (INR)': b.customerBalanceDue,
    'Customer Payment Status': b.customerPaymentStatus.toUpperCase(),
    'Manufacturer Name': b.manufacturerName,
    'Purchase Qty': b.items[0]?.buyQty || 0,
    'Purchase Unit': b.items[0]?.buyUnit || 'kg',
    'Purchase Rate': b.items[0]?.buyRate || 0,
    'Total Cost (INR)': b.totalCostAmount,
    'Mfg Due (INR)': b.manufacturerBalanceDue,
    'Net Profit (INR)': b.netProfit,
    'Profit Margin %': `${b.profitMarginPercent}%`,
    'Order Status': b.orderStatus.toUpperCase(),
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);
  const csvContent = XLSX.utils.sheet_to_csv(worksheet);

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportFullAppStateToCSV(
  bills: Bill[],
  parties: Party[],
  inventory: InventoryItem[] = [],
  expenses: Expense[] = [],
  filename: string = `Jainam_ERP_Full_App_Data_${new Date().toISOString().slice(0, 10)}.csv`
) {
  const escapeCell = (val: any) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const lines: string[] = [];

  // Metadata Header
  lines.push(escapeCell('=== JAINAM ERP (BY JCA SERVICES) - COMPLETE APP STATE DATA EXPORT ==='));
  lines.push(`${escapeCell('Export Date:')},${escapeCell(new Date().toLocaleString())}`);
  lines.push(
    `${escapeCell('Total Summary:')},${escapeCell(
      `${bills.length} Bills | ${parties.length} Parties | ${inventory.length} Inventory Items | ${expenses.length} Expenses`
    )}`
  );
  lines.push('');

  // SECTION 1: BILLS & INVOICES
  lines.push(escapeCell('--- SECTION 1: BILLS & INVOICE LEDGER ---'));
  const billHeaders = [
    'Master Ref',
    'Bill / Est No',
    'Date',
    'Due Date',
    'Customer Name',
    'City',
    'Customer GSTIN',
    'Tax Type',
    'Item Description',
    'Sale Qty',
    'Sale Unit',
    'Sale Rate (₹)',
    'Subtotal Sale (₹)',
    'GST Sale (₹)',
    'Total Sale Amount (₹)',
    'Customer Paid (₹)',
    'Customer Balance Due (₹)',
    'Customer Payment Status',
    'Manufacturer Name',
    'Mfg Tax Mode',
    'Purchase Qty',
    'Purchase Unit',
    'Purchase Rate (₹)',
    'Total Cost Amount (₹)',
    'Mfg Paid (₹)',
    'Mfg Balance Due (₹)',
    'Net Profit (₹)',
    'Profit Margin %',
    'Order Status',
    'Notes',
  ];
  lines.push(billHeaders.map(escapeCell).join(','));

  bills.forEach((b) => {
    const item = (b.items && b.items[0]) || ({} as any);
    const row = [
      b.masterRefNo || '',
      b.billNumber,
      b.date,
      b.dueDate || '',
      b.customerName,
      b.customerCity || '',
      b.customerGstin || '',
      b.customerTaxType ? b.customerTaxType.toUpperCase() : 'GST',
      item.description || 'Packaging Bags',
      item.sellQty || 0,
      item.sellUnit || 'pcs',
      item.sellRate || 0,
      b.subtotalSale || 0,
      b.gstAmountSale || 0,
      b.totalSaleAmount || 0,
      b.customerPaidAmount || 0,
      b.customerBalanceDue || 0,
      (b.customerPaymentStatus || 'unpaid').toUpperCase(),
      b.manufacturerName || '',
      b.manufacturerTaxType ? b.manufacturerTaxType.toUpperCase() : 'NON-GST',
      item.buyQty || 0,
      item.buyUnit || 'kg',
      item.buyRate || 0,
      b.totalCostAmount || 0,
      b.manufacturerPaidAmount || 0,
      b.manufacturerBalanceDue || 0,
      b.netProfit || 0,
      `${b.profitMarginPercent || 0}%`,
      (b.orderStatus || 'pending').toUpperCase(),
      b.notes || '',
    ];
    lines.push(row.map(escapeCell).join(','));
  });

  lines.push('');
  lines.push('');

  // SECTION 2: PARTIES
  lines.push(escapeCell('--- SECTION 2: CUSTOMERS & MANUFACTURERS DIRECTORY (PARTIES) ---'));
  const partyHeaders = [
    'Party Name',
    'Short Code',
    'Type',
    'Phone',
    'WhatsApp Numbers',
    'Email',
    'City',
    'Address',
    'GSTIN',
    'Preferred Payment Mode',
    'Tax Preference',
    'Opening Balance (₹)',
    'Opening Balance Type',
    'Direct QR / UPI Detail',
  ];
  lines.push(partyHeaders.map(escapeCell).join(','));

  parties.forEach((p) => {
    const row = [
      p.name,
      p.shortName || '',
      p.type.toUpperCase(),
      p.phone || '',
      p.whatsappNumbers || '',
      p.email || '',
      p.city || '',
      p.address || '',
      p.gstin || '',
      p.preferredPaymentMode || 'upi',
      p.taxPreference ? p.taxPreference.toUpperCase() : 'GST',
      p.openingBalance || 0,
      p.openingBalanceType || 'debit',
      p.qrCodeDetail || '',
    ];
    lines.push(row.map(escapeCell).join(','));
  });

  lines.push('');
  lines.push('');

  // SECTION 3: INVENTORY
  lines.push(escapeCell('--- SECTION 3: INVENTORY & STOCK ITEMS ---'));
  const inventoryHeaders = [
    'Item ID',
    'Item Name',
    'Category',
    'Default Buy Unit',
    'Default Sell Unit',
    'Conversion Factor',
    'Current Stock (Buy Unit)',
    'Current Stock (Sell Unit)',
    'Min Alert Threshold',
  ];
  lines.push(inventoryHeaders.map(escapeCell).join(','));

  inventory.forEach((i) => {
    const row = [
      i.id,
      i.name,
      i.category || 'General Packaging',
      i.defaultBuyUnit,
      i.defaultSellUnit,
      i.defaultConversionFactor,
      i.currentStockBuyUnit,
      i.currentStockSellUnit,
      i.minAlertThreshold || 0,
    ];
    lines.push(row.map(escapeCell).join(','));
  });

  lines.push('');
  lines.push('');

  // SECTION 4: EXPENSES
  lines.push(escapeCell('--- SECTION 4: EXPENSES & OPERATIONAL COSTS ---'));
  const expenseHeaders = [
    'Expense ID',
    'Date',
    'Title / Description',
    'Category',
    'Amount (₹)',
    'Payment Mode',
    'Recipient / Payee',
    'GST Deductible',
    'GST Amount (₹)',
    'Vch / Receipt Ref',
    'Notes',
  ];
  lines.push(expenseHeaders.map(escapeCell).join(','));

  expenses.forEach((e) => {
    const row = [
      e.id,
      e.date,
      e.title,
      e.category.toUpperCase(),
      e.amount,
      e.paymentMode.toUpperCase(),
      e.recipientName || '',
      e.isGstDeductible ? 'YES' : 'NO',
      e.gstAmount || 0,
      e.receiptRef || '',
      e.notes || '',
    ];
    lines.push(row.map(escapeCell).join(','));
  });

  const csvContent = lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportMonthlySalesAccountingCSV(
  bills: Bill[],
  yearOrTimeframe: number | string = new Date().getFullYear(),
  filename: string = `Jainam_Monthly_Sales_Accounting_Report_${yearOrTimeframe}_${new Date().toISOString().split('T')[0]}.csv`
) {
  const escapeCell = (val: any) => {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const lines: string[] = [];

  // Report Header
  lines.push(escapeCell('=== JAINAM ERP - MONTHLY SALES & PROFIT ACCOUNTING REPORT ==='));
  lines.push(`${escapeCell('Generated On:')},${escapeCell(new Date().toLocaleString())}`);
  lines.push(`${escapeCell('Accounting Period / Filter:')},${escapeCell(String(yearOrTimeframe))}`);
  lines.push(`${escapeCell('Total Invoices Evaluated:')},${escapeCell(bills.length)}`);
  lines.push('');

  // 1. Calculate Monthly Summary
  const monthlyAggregates: Record<number, {
    monthName: string;
    monthIndex: number;
    billsCount: number;
    grossSales: number;
    directCost: number;
    netProfit: number;
    marginPct: number;
    gstBillsCount: number;
    nonGstBillsCount: number;
    totalPaidReceived: number;
    totalBalanceDue: number;
    gstCollected: number;
  }> = {};

  for (let m = 0; m < 12; m++) {
    monthlyAggregates[m] = {
      monthName: monthNames[m],
      monthIndex: m + 1,
      billsCount: 0,
      grossSales: 0,
      directCost: 0,
      netProfit: 0,
      marginPct: 0,
      gstBillsCount: 0,
      nonGstBillsCount: 0,
      totalPaidReceived: 0,
      totalBalanceDue: 0,
      gstCollected: 0,
    };
  }

  bills.forEach((b) => {
    const dStr = b.date || (b as any).billDate;
    if (!dStr) return;
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return;

    // If year is numeric, filter matching year; otherwise aggregate all in dataset
    if (typeof yearOrTimeframe === 'number' && d.getFullYear() !== yearOrTimeframe) {
      return;
    }

    const m = d.getMonth();
    const agg = monthlyAggregates[m];
    if (!agg) return;

    const sale = b.totalSaleAmount || b.subtotalSale || 0;
    const cost = b.totalCostAmount || b.subtotalCost || 0;
    const profit = b.netProfit !== undefined ? b.netProfit : sale - cost;

    agg.billsCount += 1;
    agg.grossSales += sale;
    agg.directCost += cost;
    agg.netProfit += profit;
    agg.totalPaidReceived += b.customerPaidAmount || 0;
    agg.totalBalanceDue += b.customerBalanceDue || 0;
    agg.gstCollected += b.gstAmountSale || (b.customerTaxType === 'gst' ? Math.round(sale * 0.1525) : 0);

    if (b.customerTaxType === 'gst') {
      agg.gstBillsCount += 1;
    } else {
      agg.nonGstBillsCount += 1;
    }
  });

  // Section 1: Monthly Summary Table
  lines.push(escapeCell('--- SECTION 1: 12-MONTH SALES, REVENUE & PROFIT ANALYSIS ---'));
  const summaryHeaders = [
    'Month #',
    'Month Name',
    'Total Invoices',
    'Gross Invoiced Sales (₹)',
    'Purchase / Mfg Cost (₹)',
    'Net Profit (₹)',
    'Profit Margin %',
    'GST Invoices',
    'Non-GST Invoices',
    'Payments Collected (₹)',
    'Outstanding Balance Due (₹)',
    'Estimated Output GST (₹)',
  ];
  lines.push(summaryHeaders.map(escapeCell).join(','));

  let grandSales = 0;
  let grandCost = 0;
  let grandProfit = 0;
  let grandBills = 0;
  let grandGst = 0;
  let grandNonGst = 0;
  let grandCollected = 0;
  let grandDue = 0;
  let grandGstTax = 0;

  for (let m = 0; m < 12; m++) {
    const agg = monthlyAggregates[m];
    const margin = agg.grossSales > 0 ? (agg.netProfit / agg.grossSales) * 100 : 0;

    grandSales += agg.grossSales;
    grandCost += agg.directCost;
    grandProfit += agg.netProfit;
    grandBills += agg.billsCount;
    grandGst += agg.gstBillsCount;
    grandNonGst += agg.nonGstBillsCount;
    grandCollected += agg.totalPaidReceived;
    grandDue += agg.totalBalanceDue;
    grandGstTax += agg.gstCollected;

    const row = [
      agg.monthIndex,
      agg.monthName,
      agg.billsCount,
      agg.grossSales.toFixed(2),
      agg.directCost.toFixed(2),
      agg.netProfit.toFixed(2),
      `${margin.toFixed(2)}%`,
      agg.gstBillsCount,
      agg.nonGstBillsCount,
      agg.totalPaidReceived.toFixed(2),
      agg.totalBalanceDue.toFixed(2),
      agg.gstCollected.toFixed(2),
    ];
    lines.push(row.map(escapeCell).join(','));
  }

  // Grand Total Row
  const grandMargin = grandSales > 0 ? (grandProfit / grandSales) * 100 : 0;
  const totalRow = [
    'TOTAL',
    'Full Accounting Year Summary',
    grandBills,
    grandSales.toFixed(2),
    grandCost.toFixed(2),
    grandProfit.toFixed(2),
    `${grandMargin.toFixed(2)}%`,
    grandGst,
    grandNonGst,
    grandCollected.toFixed(2),
    grandDue.toFixed(2),
    grandGstTax.toFixed(2),
  ];
  lines.push(totalRow.map(escapeCell).join(','));
  lines.push('');
  lines.push('');

  // Section 2: Detailed Itemized Bills Ledger
  lines.push(escapeCell('--- SECTION 2: ITEMIZED INVOICES LEDGER FOR ACCOUNTING AUDIT ---'));
  const itemizedHeaders = [
    'Master Ref',
    'Bill Number',
    'Invoice Date',
    'Due Date',
    'Customer Name',
    'Customer City',
    'Customer GSTIN',
    'Tax Type',
    'Item Description',
    'Sold Qty',
    'Unit',
    'Sell Rate (₹)',
    'Total Invoiced (₹)',
    'Amount Received (₹)',
    'Balance Due (₹)',
    'Payment Status',
    'Manufacturer Name',
    'Mfg Cost (₹)',
    'Net Profit (₹)',
    'Profit Margin %',
    'Order Status',
    'Payment Mode',
  ];
  lines.push(itemizedHeaders.map(escapeCell).join(','));

  bills.forEach((b) => {
    const item = (b.items && b.items[0]) || ({} as any);
    const row = [
      b.masterRefNo || '',
      b.billNumber,
      b.date || (b as any).billDate || '',
      b.dueDate || '',
      b.customerName,
      b.customerCity || '',
      b.customerGstin || '',
      (b.customerTaxType || 'gst').toUpperCase(),
      item.description || 'Poly Bags',
      item.sellQty || 0,
      item.sellUnit || 'kg',
      item.sellRate || 0,
      (b.totalSaleAmount || 0).toFixed(2),
      (b.customerPaidAmount || 0).toFixed(2),
      (b.customerBalanceDue || 0).toFixed(2),
      (b.customerPaymentStatus || 'unpaid').toUpperCase(),
      b.manufacturerName || '',
      (b.totalCostAmount || 0).toFixed(2),
      (b.netProfit || 0).toFixed(2),
      `${(b.profitMarginPercent || 0).toFixed(1)}%`,
      (b.orderStatus || 'pending').toUpperCase(),
      (b.customerPayments && b.customerPayments[0]?.mode) || (b as any).paymentMode || '',
    ];
    lines.push(row.map(escapeCell).join(','));
  });

  const csvContent = lines.join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

