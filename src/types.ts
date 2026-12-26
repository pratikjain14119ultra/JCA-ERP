export type UnitType = 'kg' | 'pcs';

export type TaxType = 'gst' | 'non_gst';

export type ManufacturerPaymentModeType = 'gst_bank' | 'direct_qr' | 'both';

export type PaymentMode = 'bank_transfer' | 'qr_code' | 'cash' | 'cheque';

export type OrderStatus = 'pending' | 'in_production' | 'dispatched' | 'delivered' | 'completed' | 'cancelled';

export type BillPaymentStatus = 'unpaid' | 'partially_paid' | 'fully_paid' | 'overdue';

export interface LineItem {
  id: string;
  description: string;
  buyUnit: UnitType;
  sellUnit: UnitType;
  buyQty: number; // e.g. 50 kg
  sellQty: number; // e.g. 1000 pcs
  conversionFactor: number; // 1 buyUnit = X sellUnit (e.g. 1 kg = 20 pcs)
  
  // Material Specs for Packaging
  hsnSac?: string; // e.g. "39232100"
  packetsCount?: number; // Number of packets / bundles / rolls
  bagSize?: string; // e.g. "16x24x300", "7x9"
  micronGauge?: string; // e.g. "235", "300"
  materialType?: string; // e.g. "HM", "LD", "2L - Pouch"
  dyeCode?: string; // e.g. "P-1", "P-9", "P-21", "Master"
  
  // Stock Fulfillment Origin
  isFromOldStock?: boolean; // True if fulfilled from existing/old opening stock instead of new mfg order
  inventoryItemId?: string; // ID of linked warehouse stock item

  // Customer Sale details
  sellRate: number; // rate per sellUnit
  sellAmount: number; // sellQty * sellRate
  
  // Manufacturer Costing details
  buyRate: number; // rate per buyUnit
  buyAmount: number; // buyQty * buyRate
}

export interface DocumentAttachment {
  id: string;
  name: string;
  url: string; // Base64 data URL or file URL
  capturedAt: string;
  sizeBytes?: number;
  fileType?: string; // e.g. 'image/jpeg', 'image/png', 'application/pdf'
  notes?: string;
}

export interface CustomerPayment {
  id: string;
  date: string;
  amount: number;
  mode: PaymentMode;
  referenceNo?: string;
  notes?: string;
}

export interface ManufacturerPayment {
  id: string;
  date: string;
  amount: number;
  mode: PaymentMode; // e.g. QR code vs Bank
  referenceNo?: string;
  notes?: string;
}

export interface BillQuickNote {
  id: string;
  text: string;
  createdAt: string;
  author?: string;
}

export interface PrintLogEntry {
  id: string;
  timestamp: string;
  format: 'A4' | 'A5';
  printedBy?: string;
  notes?: string;
}

export interface Bill {
  id: string;
  masterRefNo?: string; // Unified serial e.g. JP-2627-001 across both GST & Non-GST
  billNumber: string; // e.g. GST/26-27/001 or EST/2026/001
  date: string;
  dueDate: string;
  
  // Dispatch & Transport details
  transportName?: string; // e.g. "Shreeji Transport", "Balaji Freight"
  lrNumber?: string; // Transport LR / Bilty Number
  dispatchDate?: string;
  
  // Stereo / Printing Dye Charges
  stereoDyeCost?: number; // Cost paid to dye maker
  stereoDyeSale?: number; // Charged to customer
  dyeCode?: string; // e.g. "P-1", "P-9", "P-21", "Master"
  
  // Linked Sale <-> Purchase Bills (Many-to-Many connection)
  linkedPurchaseBillIds?: string[]; // IDs of connected Manufacturer Purchase Bills
  linkedSaleBillIds?: string[]; // IDs of connected Customer Sale Bills
  
  // Customer Details
  customerId: string;
  customerName: string;
  customerCity?: string; // e.g. "Valsad", "Vyara", "Chikhli", "Navsari"
  customerAddress?: string; // Full billing/dispatch address
  customerEmail?: string; // Official Email ID
  customerWhatsapp?: string; // WhatsApp numbers (can be multiple)
  customerGstin?: string; // GST Identification Number
  customerTaxType: TaxType; // GST or Non-GST
  customerCreditLimit?: number; // Credit limit threshold in ₹ set for customer
  
  // Manufacturer Details
  manufacturerId: string;
  manufacturerName: string;
  manufacturerShortName?: string; // Short code e.g. "BLJ", "JP", "SHREE" connected to mfg ledger
  manufacturerCity?: string;
  manufacturerGstin?: string;
  manufacturerTaxType: TaxType; // GST (Bank) or Non-GST (Direct QR)
  manufacturerPaymentModeType?: ManufacturerPaymentModeType; // 'gst_bank' | 'direct_qr' | 'both' (hybrid vendor)
  manufacturerBankAccount?: string;
  manufacturerIfscCode?: string;
  manufacturerQrDetail?: string;
  
  // Line Items
  items: LineItem[];
  
  // Totals
  subtotalSale: number;
  gstAmountSale: number;
  totalSaleAmount: number;
  
  subtotalCost: number;
  gstAmountCost: number;
  totalCostAmount: number;
  
  // Profit & Loss calculation
  netProfit: number; // totalSaleAmount - totalCostAmount
  profitMarginPercent: number;
  
  // Statuses
  orderStatus: OrderStatus;
  category?: string; // Product category tag e.g. "HM-HDPE", "Printed Poly", "LDPE", "Laminated Pouch", "PP Bags"
  
  // Payments from Customer
  customerPaidAmount: number;
  customerBalanceDue: number;
  customerPaymentStatus: BillPaymentStatus;
  customerPayments: CustomerPayment[];
  
  // Payments to Manufacturer
  manufacturerPaidAmount: number;
  manufacturerBalanceDue: number;
  manufacturerPaymentStatus: BillPaymentStatus;
  manufacturerPayments: ManufacturerPayment[];
  
  notes?: string;
  quickNotes?: BillQuickNote[];
  printLogs?: PrintLogEntry[];
  attachments?: DocumentAttachment[];
  isNonGstVault?: boolean; // Flag if created in hidden Non-GST mode
  billSeries?: 'series_1' | 'series_2' | 'series_3'; // Series 1: GST Tax Invoice, Series 2: Non-GST Estimate, Series 3: Default Sales
  roundOff?: number; // Optional +/- round-off applied to grand total
  gstEnabled?: boolean; // True when GST is applied (Series 1 / TAX INVOICE), false for Estimate (Series 2)
  gstRate?: number; // GST percentage: 0 | 5 | 12 | 18 | 28
  taxSupplyType?: 'intra_state' | 'inter_state'; // intra_state = CGST+SGST, inter_state = IGST
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  // Independent Purchase / Manufacturer Costing GST & Series metadata
  purchaseSeries?: 'series_1' | 'series_2' | 'series_3'; // S1: GST Purchase (ITC), S2: Non-GST/Cash, S3: Default/Draft
  vendorInvoiceNumber?: string; // Vendor's actual invoice # stored alongside internal PUR-* serial
  purchaseGstEnabled?: boolean;
  purchaseGstRate?: number; // 0 | 5 | 12 | 18 | 28
  purchaseTaxSupplyType?: 'intra_state' | 'inter_state';
  purchaseCgstAmount?: number;
  purchaseSgstAmount?: number;
  purchaseIgstAmount?: number;
  itcEligible?: boolean; // True for Series 1 GST Purchase eligible for GSTR-2B/3B ITC
  /** If true, record predates Go-Live Date (backfill only: excluded from live Receivables/Payables and stock deltas) */
  isHistorical?: boolean;
  fulfilledFromOldStock?: boolean; // True if bill/items were fulfilled from old opening stock
  auditTrail?: {
    id: string;
    timestamp: string;
    user?: string;
    action: string;
    changes?: string;
  }[];
}

/** Normalized Many-to-Many (M:N) join record linking Sale Invoices <-> Purchase Bills */
export interface SalePurchaseLink {
  id: string;
  saleId: string;
  purchaseId: string;
  /** Optional partial pre-GST allocation from the Sale invoice (defaults to remaining unallocated pre-GST sale) */
  allocatedSaleAmount: number;
  /** Optional partial pre-GST allocation from the Purchase bill (defaults to remaining unallocated pre-GST cost) */
  allocatedPurchaseAmount: number;
  notes: string;
  /** Formatted strictly as DD-MM-YYYY HH:mm */
  linkedAt: string;
}

export interface Party {
  id: string;
  name: string;
  shortName?: string; // Short name/code for manufacturer/customer ledger e.g. "BLJ", "JP"
  type: 'customer' | 'manufacturer' | 'both';
  phone: string;
  email?: string;
  whatsappNumbers?: string; // e.g. "+91 98250 12345, +91 98980 11111" (Multiple allowed)
  gstin?: string;
  stateCode?: string; // 2-digit GST state code e.g. "24" (Gujarat), "26" (Daman)
  address?: string; // Full official business / factory address
  city?: string;
  bankAccount?: string; // Vendor/Party bank account number (used for Bank Statement matching)
  ifscCode?: string; // Vendor/Party bank IFSC code
  qrCodeDetail?: string; // QR UPI ID or phone for Direct QR transfers
  preferredPaymentMode: PaymentMode;
  taxPreference: TaxType;
  paymentModeType?: ManufacturerPaymentModeType; // For suppliers/vendors supporting GST Bank, Direct QR, or Both (Hybrid)
  
  // Financial & Artwork Metadata
  openingBalance?: number; // e.g. 15000
  openingBalanceType?: 'debit' | 'credit'; // 'debit' = customer owes us, 'credit' = we owe mfg
  creditLimit?: number; // Customer credit limit threshold in ₹ (e.g. 100000)
  localArtworkPath?: string; // e.g. "E:\J Pack\Artworks\Kohinoor\"
  stereoDyeCodes?: string[]; // e.g. ["P-1", "P-21"]
  defaultPrintFormat?: 'A4' | 'A5'; // Preferred default print format (A4 or A5) for invoices
}

export interface InventoryItem {
  id: string;
  name: string;
  category?: string;
  defaultBuyUnit: UnitType; // e.g. 'kg'
  defaultSellUnit: UnitType; // e.g. 'pcs'
  defaultConversionFactor: number; // e.g. 1 kg = 25 pcs
  currentStockBuyUnit: number; // can be positive or negative
  currentStockSellUnit: number; // can be positive or negative
  minAlertThreshold?: number;
  
  // Old Opening Stock Metadata
  isOpeningStock?: boolean; // Marked if created as initial opening stock
  openingStockDate?: string;
  initialStockBuyQty?: number;
  costPricePerBuyUnit?: number;
  costPricePerSellUnit?: number;
  notes?: string;
}

export interface CatalogProduct {
  id: string;
  productName: string; // e.g. "HM-HDPE Poly Bags (Transparent)"
  category?: string; // e.g. "HM-HDPE", "LDPE", "Laminated Pouch", "PP Bags"
  bagSize?: string; // e.g. "12x15", "16x24"
  micronGauge?: string; // e.g. "150 Micron", "250 Micron"
  materialType?: string; // e.g. "HM-HDPE", "LDPE", "2L - Pouch"
  defaultBuyUnit: UnitType; // 'kg' | 'pcs'
  defaultSellUnit: UnitType; // 'pcs' | 'kg'
  defaultConversionFactor: number; // 1 buyUnit = X sellUnit (e.g. 1 kg = 25 pcs)
  baseBuyRate: number; // Mfg Buy Rate e.g. ₹135/kg
  baseSellRate: number; // Customer Sell Rate e.g. ₹175/kg or ₹0.85/pc
  notes?: string;
}

export interface InventoryMovement {
  id: string;
  itemId: string;
  date: string;
  type: 'purchase' | 'sale' | 'adjustment' | 'conversion_out' | 'conversion_in';
  qtyBuyUnit: number;
  qtySellUnit: number;
  referenceNo: string;
  notes?: string;
}

export interface BankTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  type: 'credit' | 'debit';
  referenceNo: string; // UTR or Cheque No
  matchedPartyId?: string;
  matchedPartyName?: string;
  matchedBillId?: string;
  isDuplicate?: boolean;
  status: 'pending' | 'posted' | 'ignored';
}

export interface AppFeedback {
  id: string;
  date: string;
  userMessage: string;
  aiAnalysis?: string;
  status: 'logged' | 'in_review' | 'planned';
}

export type ExpenseCategory =
  | 'salary'
  | 'transportation'
  | 'office'
  | 'utility'
  | 'maintenance'
  | 'tax_govt'
  | 'other'
  | (string & {});

export interface Expense {
  id: string;
  date: string;
  title: string; // e.g. "Staff Monthly Salary - July", "Shreeji Transport Bilty Freight"
  category: ExpenseCategory;
  amount: number;
  paymentMode: PaymentMode;
  recipientName?: string; // e.g. "Ramesh (Operator)", "Shreeji Roadways"
  isGstDeductible?: boolean; // Can claim ITC on business expense
  gstRate?: number; // e.g. 0, 5, 12, 18, 28
  gstAmount?: number; // Calculated input GST on expense
  purchaseSeries?: 'series_1' | 'series_2' | 'series_3'; // S1: With GST (ITC), S2: Without GST, S3: Default/Draft
  taxSupplyType?: 'intra_state' | 'inter_state';
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  itcEligible?: boolean;
  vendorInvoiceNumber?: string; // Vendor's actual invoice # alongside internal serial
  notes?: string;
  receiptRef?: string; // Vch/Ref No or internal PUR-* serial
  attachments?: DocumentAttachment[];
}

export interface DeliveryChallanItem {
  id: string;
  description: string;
  size?: string;
  gauge?: string;
  quantity: number;
  unit: string; // kg, pcs, rolls
  bundlesCount?: number;
  grossWeightKg?: number;
  netWeightKg?: number;
  remarks?: string;
}

export interface DeliveryChallan {
  id: string;
  challanNumber: string; // e.g., "DC-2627-001"
  date: string;
  customerId?: string;
  customerName: string;
  customerCity?: string;
  customerPhone?: string;
  customerGstin?: string;
  vehicleNumber?: string; // e.g. "GJ-15-X-9988"
  transportName?: string; // e.g. "Shreeji Roadways"
  driverMobile?: string;
  lrNumber?: string; // Lorry Receipt No.
  dispatchPurpose: 'goods_sale' | 'job_work' | 'stock_transfer' | 'sample';
  items: DeliveryChallanItem[];
  totalBundles: number;
  totalQuantity: number;
  status: 'pending_invoice' | 'invoiced' | 'cancelled';
  convertedBillId?: string;
  notes?: string;
}

export interface CreditDebitNote {
  id: string;
  noteNumber: string; // e.g. "CN-2627-001" or "DN-2627-001"
  type: 'credit_note' | 'debit_note'; // Credit Note (Given to Customer for Return/Discount) or Debit Note (Received/Issued to Manufacturer)
  date: string;
  partyType: 'customer' | 'manufacturer';
  partyId?: string;
  partyName: string;
  partyGstin?: string;
  originalBillId?: string;
  originalBillNumber?: string;
  originalBillDate?: string;
  isNonGstVault?: boolean;
  reason: 'sales_return' | 'weight_shortage' | 'micron_defect' | 'rate_difference' | 'printing_mistake' | 'other';
  taxableAmount: number;
  gstRate: number; // e.g. 18
  gstAmount: number;
  totalAmount: number;
  remarks?: string;
  status: 'applied' | 'pending' | 'cancelled';
}

export interface FixedDeposit {
  id: string;
  bankName: string; // e.g., "HDFC Bank", "ICICI Bank", "SBI"
  accountOrFdNumber: string; // e.g. "FD-998201"
  principalAmount: number; // e.g. 500000
  interestRate: number; // e.g. 7.2
  depositDate: string;
  maturityDate: string;
  annualInterestEarned: number; // e.g. 36000
  isTdsDeducted?: boolean;
  tdsAmount?: number;
  status: 'active' | 'matured' | 'closed';
  notes?: string;
}

export type RecurringFrequency = 'monthly' | 'bi_monthly' | 'quarterly' | 'yearly';

export interface RecurringBill {
  id: string;
  title: string; // e.g. "Monthly Fixed Poly Bag Contract - Apex"
  customerId: string;
  customerName: string;
  customerTaxType: TaxType;
  customerCity?: string;
  customerAddress?: string;
  customerGstin?: string;

  manufacturerId: string;
  manufacturerName: string;
  manufacturerTaxType: TaxType;

  dayOfMonth: number; // Day of month e.g. 1, 5, 15, 28
  frequency: RecurringFrequency; // default 'monthly'
  autoGenerate: boolean; // if true, prompts/generates automatically

  items: LineItem[];
  subtotalSale: number;
  gstAmountSale: number;
  totalSaleAmount: number;

  subtotalCost: number;
  gstAmountCost: number;
  totalCostAmount: number;

  status: 'active' | 'paused';
  nextDueDate: string; // YYYY-MM-DD
  lastGeneratedDate?: string;
  totalGeneratedCount: number;
  notes?: string;
  createdAt: string;
}

export type ReminderStatus = 'pending' | 'due' | 'sent' | 'cancelled';

export type ReminderTriggerType = 'before_due' | 'on_due' | 'after_due';

export interface AutomatedReminderScheduleRule {
  id: string;
  name: string;
  enabled: boolean;
  triggerType: ReminderTriggerType;
  daysOffset: number; // e.g. 3 for "3 days before due date", 0 for "On due date", 5 for "5 days past due"
  timeOfDay?: string; // e.g. "09:30"
  templateId?: 'friendly' | 'formal' | 'urgent' | 'custom';
  customMessageTemplate?: string;
  appliesTo?: 'all' | 'balance_gt_1000' | 'balance_gt_5000' | 'credit_customers';
  createdDate?: string;
}

export interface ScheduledReminder {
  id: string;
  customerId: string;
  customerName: string;
  phone: string;
  billId?: string;
  billNumber?: string;
  amountDue: number;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm
  message: string;
  status: ReminderStatus;
  createdAt: string;
  sentAt?: string;
  notes?: string;
}

export interface ExtractedBillItem {
  id?: string;
  description: string;
  bagSize?: string;
  micronGauge?: string;
  materialType?: string;
  buyUnit: UnitType;
  sellUnit: UnitType;
  buyQty: number;
  sellQty: number;
  conversionFactor: number;
  buyRate: number;
  buyAmount: number;
  sellRate: number;
  sellAmount: number;
  hsnCode?: string;
  hsnSac?: string;
  packetsCount?: number;
  qty?: number;
  unit?: string;
  rate?: number;
  amount?: number;
  isFromOldStock?: boolean;
}

export interface ExtractedBillData {
  id: string;
  documentType: 'sales_bill' | 'purchase_bill';
  billNumber: string;
  masterRefNo?: string;
  date: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  paymentTermsDays?: number;
  taxType: TaxType; // 'gst' | 'non_gst'
  isGstBill?: boolean;

  // Tax Breakdown & Totals metadata
  taxableValue?: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  roundOff?: number;
  grandTotal?: number;

  // Party info
  customerId?: string;
  customerName: string;
  customerGstin?: string;
  customerStateCode?: string;
  customerCity?: string;
  customerAddress?: string;
  customerPhone?: string;
  buyerGstin?: string;
  buyerStateCode?: string;

  manufacturerId?: string;
  manufacturerName: string;
  manufacturerGstin?: string;
  manufacturerStateCode?: string;
  manufacturerCity?: string;
  manufacturerAddress?: string;
  manufacturerPhone?: string;
  vendorBankAccount?: string;
  vendorIfsc?: string;

  // Dispatch / Transport
  transportName?: string;
  lrNumber?: string;
  dispatchDate?: string;
  vehicleNumber?: string;

  // Dye / Stereo
  stereoDyeCost?: number;
  stereoDyeSale?: number;
  dyeCode?: string;

  // Line items
  items: ExtractedBillItem[];

  // Totals
  subtotalSale: number;
  gstAmountSale: number;
  totalSaleAmount: number;

  subtotalCost: number;
  gstAmountCost: number;
  totalCostAmount: number;

  // Profit
  netProfit: number;
  profitMarginPercent: number;

  // Payment / Advance
  advancePaid?: number;
  paymentMode?: PaymentMode;
  notes?: string;

  // Metadata & Processing
  confidenceScore: number;
  sourceFileName?: string;
  previewUrl?: string;
  fileType?: string;
  extractedAt: string;
  extractionEngine?: 'gemini-2.5-flash' | 'gemini-3.5-flash-lite' | 'gemini-4-hydrogen' | 'gemini-3.7-flash' | 'local-ocr-rule' | 'manual';
  ocrKeyMissing?: boolean;
  ocrError?: string;
  validationWarnings?: string[];
  rawExtractedText?: string;
}

export interface ElectronUpdateProgress {
  percent?: number;
  bytesPerSecond?: number;
  transferred?: number;
  total?: number;
  transferredMB?: number;
  totalMB?: number;
  speedMBs?: number;
}

export interface ElectronAPI {
  getSystemPrinters?: () => Promise<any[]>;
  printThermalReceipt?: (options: { printerName?: string; htmlContent?: string; data?: any }) => Promise<any>;
  loadLocalDb?: () => Promise<any>;
  saveLocalDb?: (data: any) => Promise<any>;
  saveDatabaseState?: (data: any) => Promise<{ success: boolean; message?: string; error?: string }>;
  loadAdminDb?: () => Promise<any>;
  saveAdminDb?: (data: any) => Promise<any>;
  getSqliteStatus?: () => Promise<{
    driver: string;
    dbPath: string;
    isPersistent: boolean;
    fileSizeBytes?: number;
  }>;
  querySqlite?: (options: { sql: string; params?: any[] }) => Promise<{
    success: boolean;
    columns?: string[];
    rows?: any[];
    rowCount?: number;
    changes?: number;
    lastInsertRowid?: number | bigint;
    executionMs?: number;
    driver?: string;
    error?: string;
  }>;
  exportSqliteFile?: (options?: { targetPath?: string }) => Promise<{
    success: boolean;
    savedPath?: string;
    canceled?: boolean;
    error?: string;
  }>;
  checkForUpdates?: () => Promise<{
    hasUpdate?: boolean;
    version?: string;
    currentVersion?: string;
    releaseNotes?: string[];
    error?: string;
  }>;
  downloadUpdate?: () => Promise<{ success: boolean; message?: string; error?: string }>;
  quitAndInstall?: () => Promise<{ success: boolean; error?: string }>;
  applyAppUpdate?: () => void;
  onUpdateAvailable?: (callback: (info: any) => void) => (() => void) | void;
  onAppUpdateDownloading?: (callback: (info: any) => void) => (() => void) | void;
  onUpdateProgress?: (callback: (progress: ElectronUpdateProgress) => void) => (() => void) | void;
  onUpdateDownloaded?: (callback: (info: any) => void) => (() => void) | void;
  onAppUpdateReady?: (callback: (info: any) => void) => (() => void) | void;
  onUpdateError?: (callback: (err: { message?: string } | string) => void) => (() => void) | void;
}

export interface QueuedWhatsAppReminder {
  id: string;
  partyId?: string;
  partyName: string;
  partyCity?: string;
  phone: string;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime?: string; // e.g. "10:00"
  billIds: string[];
  billNumbers: string[];
  totalAmountDue: number;
  message: string;
  createdAt: string; // ISO string
  status: 'pending' | 'sent' | 'cancelled';
  notes?: string;
  sentAt?: string;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}








