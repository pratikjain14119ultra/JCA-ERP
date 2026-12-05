// Comprehensive In-App Knowledge Base for Jainam ERP (by JCA Services)

export interface QuickActionItem {
  id: string;
  label: string;
  description: string;
  iconName: string;
  actionType: 'navigate' | 'modal';
  target: string;
}

export interface ScreenGuideInfo {
  tabId: string;
  screenTitle: string;
  badge: string;
  description: string;
  whatYouCanDo: string[];
  proTips: string[];
  keyActions: QuickActionItem[];
}

export interface GuidedTourStep {
  stepNumber: number;
  title: string;
  description: string;
  actionLabel?: string;
  actionType?: 'navigate' | 'modal';
  actionTarget?: string;
  tips?: string;
}

export interface GuidedTour {
  id: string;
  title: string;
  category: string;
  estimatedMinutes: number;
  summary: string;
  steps: GuidedTourStep[];
}

export interface AppKnowledgeTopic {
  id: string;
  category: 'billing' | 'accounting' | 'inventory' | 'banking' | 'analytics' | 'admin' | 'packaging';
  title: string;
  keywords: string[];
  summary: string;
  detailedGuide: string[];
  actionButtons?: QuickActionItem[];
}

// 1. Contextual Screen Guides for all tabs in the ERP
export const SCREEN_GUIDES: Record<string, ScreenGuideInfo> = {
  dashboard: {
    tabId: 'dashboard',
    screenTitle: 'Executive Financial & Production Dashboard',
    badge: 'Overview',
    description: 'High-level real-time cockpit showing revenue, weekly sales vs. expenses bar chart, cash flow, debt aging, and production load.',
    whatYouCanDo: [
      'Analyze the Weekly Sales vs Expenses chart with composed net profit trendlines.',
      'Check liquid cash balances across Cash on Hand and Bank Accounts.',
      'Inspect Debt Aging Report (0-15, 16-30, 31-60, 60+ days overdue).',
      'Track Weekly Production Load & Factory output capacity.',
      'Click "Customize Layout" to reorder or show/hide dashboard widgets.',
    ],
    proTips: [
      'Click directly on any bar in the Weekly Sales vs Expenses chart to drill down into bills and expenses for that exact week.',
      'Use the Location Filter (Valsad, Vapi, Surat, Mumbai) at the top to segment financial statistics.',
      'Hit "Quick Actions" to immediately launch bill creation, party search, or petty cash entries.',
    ],
    keyActions: [
      { id: 'act-new-bill', label: 'Create New Bill', description: 'Open Sales or Purchase invoice form', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
      { id: 'act-bills', label: 'View Bills Register', description: 'Browse all recorded invoices', iconName: 'FileText', actionType: 'navigate', target: 'bills' },
      { id: 'act-ledgers', label: 'Customer Ledgers', description: 'Check party balances and dues', iconName: 'Users', actionType: 'navigate', target: 'client-ledgers' },
    ],
  },
  bills: {
    tabId: 'bills',
    screenTitle: 'Bills & Costing Register',
    badge: 'Core Ledger',
    description: 'Master repository of all Sales and Purchase invoices with live payment status, costing margin analysis, and document actions.',
    whatYouCanDo: [
      'Filter bills by Status (Unpaid, Partially Paid, Fully Paid, Overdue) and Tax Type (GST, Non-GST).',
      'Search bills instantly by Bill Number, Customer Name, City, or Vehicle Number.',
      'Click any bill row to open the Bill Detail Modal with full item specs, audit history, and A4/A5 Print Preview.',
      'Record customer payments via UPI/QR, Bank Transfer, Cash, or Cheque.',
      'Share automated payment reminders or invoices via WhatsApp directly.',
    ],
    proTips: [
      'Press Alt + P when viewing a bill to immediately trigger the print action.',
      'Use the "Print Preview" toggle inside Bill Details to verify the A4 or A5 format on screen before printing.',
      'Select multiple bills using checkboxes to run Bulk WhatsApp dispatch or export clean CSV files.',
    ],
    keyActions: [
      { id: 'act-new-bill', label: '+ New Bill', description: 'Create a new invoice', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
      { id: 'act-calc', label: 'Bag Calculator', description: 'Calculate bag pricing & microns', iconName: 'Scale', actionType: 'modal', target: 'bag_calculator' },
      { id: 'act-importer', label: 'Excel Importer', description: 'Bulk upload invoices', iconName: 'FileSpreadsheet', actionType: 'navigate', target: 'importer' },
    ],
  },
  'client-ledgers': {
    tabId: 'client-ledgers',
    screenTitle: 'Customer Accounts & Outstanding Ledgers',
    badge: 'Receivables',
    description: 'Complete party master for customers with debit/credit ledger cards, credit limits, overdue aging, and automated WhatsApp balance statements.',
    whatYouCanDo: [
      'Select any customer to view their running ledger balance, payments, and invoices.',
      'Download or print party statement with date range filters.',
      'Send instant WhatsApp balance reminders with one click.',
      'Set or modify Customer Credit Limits and get notified when bills exceed them.',
      'Add new customer accounts with GSTIN, address, and contact numbers.',
    ],
    proTips: [
      'Customers with overdue bills are highlighted in amber/rose with exact days overdue.',
      'Use the "Download Statement PDF" to send official ledgers to clients for monthly reconciliation.',
    ],
    keyActions: [
      { id: 'act-new-bill', label: 'Bill This Customer', description: 'Generate invoice for active party', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
      { id: 'act-whatsapp', label: 'Broadcast WhatsApp', description: 'Send reminders to all due parties', iconName: 'MessageSquare', actionType: 'modal', target: 'bulk_whatsapp' },
    ],
  },
  'manufacturer-ledgers': {
    tabId: 'manufacturer-ledgers',
    screenTitle: 'Manufacturer & Supplier Purchase Register',
    badge: 'Payables',
    description: 'Track payables to raw material suppliers, film extruders, and printing job work vendors.',
    whatYouCanDo: [
      'Inspect total amount payable to manufacturers (e.g. Balaji Polyfilms, Shreeji Poly).',
      'Record supplier payments made via Bank Transfer, Cheque, or Cash.',
      'Filter transactions by GST vs Non-GST supplier terms.',
      'Print supplier account statement for tax and accounting audits.',
    ],
    proTips: [
      'Always reconcile supplier LR numbers against delivery challans before settling payments.',
    ],
    keyActions: [
      { id: 'act-new-bill', label: 'Record Purchase Bill', description: 'Log incoming raw material bill', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
      { id: 'act-expenses', label: 'Factory Expenses', description: 'Log freight & operating expenses', iconName: 'Calculator', actionType: 'navigate', target: 'expenses-ca' },
    ],
  },
  inventory: {
    tabId: 'inventory',
    screenTitle: 'Warehouse Inventory & Raw Material Stocks',
    badge: 'Stock Control',
    description: 'Real-time stock tracking for raw polyethylene granules, rolls, and finished packaging bags in both Kg and Pcs.',
    whatYouCanDo: [
      'Track stock in dual units: Buy Unit (Kg) and Sell Unit (Pcs).',
      'Set Minimum Alert Thresholds on any item to receive low-stock alerts.',
      'Record manual Stock In (Purchases/Returns) and Stock Out (Wastage/Dispatches).',
      'Fulfill sales bills from Old Warehouse Stock with automatic stock deduction.',
    ],
    proTips: [
      'Items with stock below threshold display an alert badge and notify upon login.',
      'You can filter by Material Type (HM-HDPE, LDPE, Bopp tapes, Corrugated boxes).',
    ],
    keyActions: [
      { id: 'act-converter', label: 'Unit Converter', description: 'Convert Kg to Pcs with gauge factor', iconName: 'Boxes', actionType: 'navigate', target: 'converter' },
      { id: 'act-calc', label: 'Bag Calculator', description: 'Compute bag weight from dimensions', iconName: 'Scale', actionType: 'modal', target: 'bag_calculator' },
    ],
  },
  'bank-importer': {
    tabId: 'bank-importer',
    screenTitle: 'Bank Statement Importer & Auto-Reconciler',
    badge: 'Automation',
    description: 'Upload bank statements (PDF, CSV, Excel from HDFC, ICICI, SBI, Axis) and automatically reconcile customer receipts and payments.',
    whatYouCanDo: [
      'Drag and drop bank statement files (HDFC, ICICI, SBI, Kotak, Axis, etc.).',
      'AI & Rule engine automatically parses dates, narration, transaction reference numbers, and credits/debits.',
      'Auto-match credit entries against outstanding customer invoices based on party name and amount.',
      'Approve 1-click payment settlement directly into customer bill ledgers.',
    ],
    proTips: [
      'Check the Bank Reconciliation Report tab to see reconciled vs un-reconciled variance.',
    ],
    keyActions: [
      { id: 'act-recon-report', label: 'Reconciliation Report', description: 'View reconciliation audit', iconName: 'FileCheck', actionType: 'navigate', target: 'bank-reconciliation' },
      { id: 'act-ledgers', label: 'Check Ledgers', description: 'Verify party receipts', iconName: 'Users', actionType: 'navigate', target: 'client-ledgers' },
    ],
  },
  'expenses-ca': {
    tabId: 'expenses-ca',
    screenTitle: 'Expense & CA Audit Hub',
    badge: 'Tax & Compliance',
    description: 'Log factory petty cash, electricity, machine spares, logistics, and generate one-click CA tax reconciliation summaries.',
    whatYouCanDo: [
      'Log daily factory operating expenses with category, payment mode, and receipt vouchers.',
      'View GST GSTR-3B Tax Summary (Input Tax Credit vs Output Tax Liability).',
      'Track Fixed Deposits (FDs), bank interest accruals, and TDS deductions.',
      'Generate CA Financial Ledger Export for chartered accountants.',
    ],
    proTips: [
      'Use the Daily Petty Cash Widget on the Dashboard for quick sub-₹5,000 cash entries.',
    ],
    keyActions: [
      { id: 'act-dashboard', label: 'Dashboard Financials', description: 'Compare sales vs expenses', iconName: 'LayoutDashboard', actionType: 'navigate', target: 'dashboard' },
    ],
  },
  'sqlite-costing': {
    tabId: 'sqlite-costing',
    screenTitle: 'SQLite Relational Database & SQL Console',
    badge: 'Enterprise Engine',
    description: 'High-speed relational SQL provider using better-sqlite3 for sub-millisecond costing queries, indexing, and enterprise .sqlite database exports.',
    whatYouCanDo: [
      'Run custom SQL queries directly against the `bills`, `parties`, and `items` relational tables.',
      'View pre-computed margin analytics, profit distributions, and cost ratios.',
      'Synchronize JSON cache into relational SQLite tables with 1 click.',
      'Download the full `.sqlite` binary file for offline enterprise backup.',
    ],
    proTips: [
      'SQLite tables include foreign keys and indexed columns for ultra-fast searches on 100,000+ bills.',
    ],
    keyActions: [
      { id: 'act-backup', label: 'Backup Settings', description: 'Manage auto-backups & cloud saves', iconName: 'CloudUpload', actionType: 'modal', target: 'backup_settings' },
    ],
  },
  recurring: {
    tabId: 'recurring',
    screenTitle: 'Recurring Monthly Bills & Supply Contracts',
    badge: 'Contracts',
    description: 'Automate repetitive fixed-rate packaging supply contracts on specific days of the month.',
    whatYouCanDo: [
      'Create templates for monthly or bi-monthly recurring orders.',
      'Set day of the month (e.g. 1st or 15th) for automated generation.',
      'Review due recurring contracts and generate bills into the register with 1 click.',
    ],
    proTips: [
      'Contracts due today appear with an amber highlight and prompt on the sidebar.',
    ],
    keyActions: [
      { id: 'act-new-bill', label: 'Create New Bill', description: 'Create manual bill', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
    ],
  },
  challans: {
    tabId: 'challans',
    screenTitle: 'Delivery Challans & Dispatch Register',
    badge: 'Logistics',
    description: 'Generate Goods Dispatch Challans with Vehicle Number, Transporter, LR Number, and convert to Tax Invoices upon delivery.',
    whatYouCanDo: [
      'Create delivery challans for goods sale, job work, or stock transfer.',
      'Print official A4/A5 dispatch slips for vehicle drivers.',
      'Convert dispatched challans into final Sales Invoices with 1 click.',
    ],
    proTips: [
      'Pending delivery challans automatically link to customer party details.',
    ],
    keyActions: [
      { id: 'act-bills', label: 'View Invoices', description: 'Browse tax bills', iconName: 'FileText', actionType: 'navigate', target: 'bills' },
    ],
  },
};

// 2. Step-by-Step Interactive Guided Tours
export const GUIDED_TOURS: GuidedTour[] = [
  {
    id: 'tour-first-bill',
    title: 'How to Create & Cost Your First Sales Bill',
    category: 'Billing',
    estimatedMinutes: 2,
    summary: 'Master packaging bill creation, gauge calculation, buy/sell rate margins, and GST auto-computation.',
    steps: [
      {
        stepNumber: 1,
        title: 'Open the Bill Creation Form',
        description: 'Click the "+ New Bill" button located in the top navbar or sidebar, or press the button below.',
        actionLabel: 'Launch New Bill Form',
        actionType: 'modal',
        actionTarget: 'new_bill',
        tips: 'You can choose between Sales Bill (to customers) or Purchase Bill (from manufacturers).',
      },
      {
        stepNumber: 2,
        title: 'Select Customer & Manufacturer',
        description: 'Choose your customer from the dropdown or click "+ Add New Party". Next, pick the manufacturer fulfilling the packaging order.',
        tips: 'Setting tax type (GST 18% or Non-GST) adjusts the calculation automatically.',
      },
      {
        stepNumber: 3,
        title: 'Enter Packaging Specs & Dimensions',
        description: 'Specify Bag Size (e.g. 16x24), Micron Gauge (e.g. 235 Micron), Material (HM-HDPE / LDPE), and 1 Kg to Pcs conversion ratio.',
        tips: 'If selling in Pcs and buying in Kg, the conversion factor calculates both total weight and exact piece counts!',
      },
      {
        stepNumber: 4,
        title: 'Enter Buy & Sell Rates for Instant Profit Margin',
        description: 'Type your selling rate (e.g. ₹180/Kg) and buying rate (e.g. ₹145/Kg). The ERP instantly computes gross profit and margin percentage.',
        tips: 'Add Stereo/Dye charges if special printing cylinders are required.',
      },
      {
        stepNumber: 5,
        title: 'Save & View Print Preview',
        description: 'Click "Save Bill". In the Bill Detail modal that appears, switch on "Print Preview" to inspect the A4 or A5 format before printing.',
        actionLabel: 'Go to Bills Register',
        actionType: 'navigate',
        actionTarget: 'bills',
        tips: 'Press Alt + P anytime in Bill Details for quick print.',
      },
    ],
  },
  {
    id: 'tour-a5-print',
    title: 'A4 & A5 Invoice Print & On-Screen Preview Guide',
    category: 'Printing',
    estimatedMinutes: 1,
    summary: 'Learn how to toggle between A4 full sheet and A5 half-page commercial formats with on-screen preview.',
    steps: [
      {
        stepNumber: 1,
        title: 'Open Any Bill Details',
        description: 'Go to the Bills Register and click on any invoice row to open its detail modal.',
        actionLabel: 'Open Bills List',
        actionType: 'navigate',
        actionTarget: 'bills',
      },
      {
        stepNumber: 2,
        title: 'Toggle Print Preview Mode',
        description: 'At the top of the Bill Detail modal, look for the "Print Preview" toggle button with the eye icon.',
        tips: 'Enabling Print Preview shows the exact thermal or laser printed document on screen.',
      },
      {
        stepNumber: 3,
        title: 'Switch Between A4 and A5 Paper Sizes',
        description: 'Use the A4 / A5 format toggle switch to change the layout. A5 provides a compact industrial invoice with two copies per sheet if desired.',
        tips: 'You can choose between "Customer Copy" (hiding manufacturer buy costs) or "Internal Costing Copy".',
      },
      {
        stepNumber: 4,
        title: 'Trigger Print or Export PDF',
        description: 'Click "Print Invoice" or press Alt + P to open the browser print dialog. You can also save directly as PDF.',
      },
    ],
  },
  {
    id: 'tour-weekly-sales-chart',
    title: 'How to Read & Use the Weekly Sales vs. Expenses Chart',
    category: 'Analytics',
    estimatedMinutes: 2,
    summary: 'Understand weekly revenue streams, factory overheads, composed margin trendlines, and weekly drill-downs.',
    steps: [
      {
        stepNumber: 1,
        title: 'Navigate to Dashboard',
        description: 'The Weekly Sales vs Expenses chart is prominently featured in the Executive Dashboard.',
        actionLabel: 'Go to Dashboard',
        actionType: 'navigate',
        actionTarget: 'dashboard',
      },
      {
        stepNumber: 2,
        title: 'Understand the Colors & Metrics',
        description: 'Blue bars represent Total Weekly Sales Revenue. Rose bars represent Total Weekly Factory Expenses. The emerald line shows Net Cash Flow Margin.',
        tips: 'A green margin trend indicates healthy positive cash flow; a dip below zero warns that weekly expenses exceeded billings.',
      },
      {
        stepNumber: 3,
        title: 'Switch Cost Modes & Timeframes',
        description: 'Toggle between "Last 4 Weeks", "Last 8 Weeks", or "Last 12 Weeks" to spot seasonal manufacturing trends.',
        tips: 'Use "All Expenses" vs "Operating Overheads Only" to filter capital purchases from day-to-day running costs.',
      },
      {
        stepNumber: 4,
        title: 'Drill Down on Any Week',
        description: 'Click directly on any weekly bar to open the Weekly Financial Breakdown drawer with itemized bills and expenses.',
      },
    ],
  },
  {
    id: 'tour-customer-payments',
    title: 'Customer Ledgers, Dues & WhatsApp Payment Reminders',
    category: 'Receivables',
    estimatedMinutes: 2,
    summary: 'Manage outstanding balances, collect partial payments, and send instant WhatsApp payment requests.',
    steps: [
      {
        stepNumber: 1,
        title: 'Open Client Ledgers',
        description: 'Navigate to Client Ledgers to view all customer accounts with running debit/credit balances.',
        actionLabel: 'Open Client Ledgers',
        actionType: 'navigate',
        actionTarget: 'client-ledgers',
      },
      {
        stepNumber: 2,
        title: 'Inspect Overdue Flags & Aging',
        description: 'Bills past their payment due date show clear overdue badges with exact days elapsed (e.g. 15 Days Overdue).',
        tips: 'Click "Quick Pay" on any bill to log cash, UPI, or bank receipts.',
      },
      {
        stepNumber: 3,
        title: 'Send One-Click WhatsApp Reminders',
        description: 'Click the green WhatsApp button next to any overdue invoice. A professional payment reminder message is pre-formatted with bill number, date, due amount, and UPI link!',
        tips: 'You can also use "Broadcast WhatsApp" from the sidebar to send automated batches.',
      },
      {
        stepNumber: 4,
        title: 'Generate Party Statement PDF',
        description: 'Click "Statement" to export an official ledger statement filtered by custom dates for customer verification.',
      },
    ],
  },
  {
    id: 'tour-bank-importer',
    title: 'Bank Statement Importer & Auto-Reconciliation',
    category: 'Banking',
    estimatedMinutes: 2,
    summary: 'Eliminate manual payment entry by importing bank statements and auto-matching customer credits.',
    steps: [
      {
        stepNumber: 1,
        title: 'Open Bank Statement Importer',
        description: 'Navigate to the Bank Importer tab in the sidebar or via the button below.',
        actionLabel: 'Open Bank Importer',
        actionType: 'navigate',
        actionTarget: 'bank-importer',
      },
      {
        stepNumber: 2,
        title: 'Upload Statement File',
        description: 'Upload your bank statement in PDF, Excel (.xlsx), or CSV format from HDFC, ICICI, SBI, Axis, or Kotak.',
        tips: 'The parser reads dates, descriptions, NEFT/IMPS/UPI reference numbers, and credit amounts.',
      },
      {
        stepNumber: 3,
        title: 'Review Auto-Matched Transactions',
        description: 'The smart matching engine pairs bank credit amounts with open customer invoices matching the name or amount.',
      },
      {
        stepNumber: 4,
        title: 'Approve & Reconcile in 1 Click',
        description: 'Click "Approve Settlement" to automatically record the payment in the Bills Register and update customer balances!',
      },
    ],
  },
  {
    id: 'tour-bag-calc',
    title: 'Bag Price & Gauge Calculation Guide',
    category: 'Packaging',
    estimatedMinutes: 2,
    summary: 'Calculate packaging bag weight, micron gauge, piece counts, and exact per-bag costing.',
    steps: [
      {
        stepNumber: 1,
        title: 'Open the Bag Price Calculator',
        description: 'Open the calculator from the Operations & Utilities section of the sidebar or click below.',
        actionLabel: 'Open Bag Calculator',
        actionType: 'modal',
        actionTarget: 'bag_calculator',
      },
      {
        stepNumber: 2,
        title: 'Enter Width, Length & Gauge (Microns)',
        description: 'Type bag width in inches (e.g. 16), length in inches (e.g. 24), and thickness in microns (e.g. 250 Micron / 1000 Gauge).',
      },
      {
        stepNumber: 3,
        title: 'Select Polymer Material Type',
        description: 'Choose HM-HDPE (density ~0.95), LDPE (density ~0.92), or 2-Layer Barrier Film.',
        tips: 'Density dictates the exact grams per bag!',
      },
      {
        stepNumber: 4,
        title: 'Check Weight per Bag & Bags per Kg',
        description: 'The tool calculates: Weight per 1000 Bags, 1 Kg = X Pcs, and per-bag manufacturing cost based on current raw granule rate.',
      },
    ],
  },
  {
    id: 'tour-stealth-vault',
    title: 'Secret Non-GST Stealth Vault (Ctrl+G)',
    category: 'Security',
    estimatedMinutes: 1,
    summary: 'Learn how to unlock and isolate non-GST cash invoices away from standard GST ledgers.',
    steps: [
      {
        stepNumber: 1,
        title: 'Understand the Stealth Concept',
        description: 'By default, the application only displays official GST invoices. Non-GST cash records remain completely invisible to regular users or auditors.',
      },
      {
        stepNumber: 2,
        title: 'Use Global Shortcut Ctrl + G',
        description: 'Press Ctrl + G (or Cmd + G on Mac) anywhere in the application, or click the Stealth Vault item in the sidebar.',
        actionLabel: 'Open Vault PIN Dialog',
        actionType: 'modal',
        actionTarget: 'non_gst_vault',
      },
      {
        stepNumber: 3,
        title: 'Enter 4-Digit Security PIN',
        description: 'Enter your 4-digit PIN (default is 1234). Upon successful unlock, all non-GST bills and ledgers become visible.',
        tips: 'You can change this PIN anytime in the Vault settings.',
      },
      {
        stepNumber: 4,
        title: 'Auto-Relock Protection',
        description: 'Closing the browser, clicking "Lock Vault", or 15 minutes of inactivity immediately re-locks the vault and conceals all private records.',
      },
    ],
  },
  {
    id: 'tour-sqlite-engine',
    title: 'SQLite Relational Database & SQL Console',
    category: 'Enterprise',
    estimatedMinutes: 2,
    summary: 'Run SQL queries, inspect relational tables, and download .sqlite database archives.',
    steps: [
      {
        stepNumber: 1,
        title: 'Navigate to SQLite Database Hub',
        description: 'Open the SQLite Costing Hub from the sidebar or click the action button below.',
        actionLabel: 'Open SQLite Hub',
        actionType: 'navigate',
        actionTarget: 'sqlite-costing',
      },
      {
        stepNumber: 2,
        title: 'Inspect Relational Tables',
        description: 'The SQLite database maintains tables: `bills`, `parties`, `bill_items`, and `expenses` with primary keys and indexes.',
      },
      {
        stepNumber: 3,
        title: 'Execute Custom SQL Queries',
        description: 'Type queries like `SELECT customer_name, SUM(total_sale_amount) FROM bills GROUP BY customer_name ORDER BY 2 DESC;` to analyze data in real time.',
      },
      {
        stepNumber: 4,
        title: 'Export .sqlite Database File',
        description: 'Click "Export .sqlite File" to download an enterprise binary database for external auditing or migration to desktop software.',
      },
    ],
  },
];

// 3. Packaging Formulas & Cheat Sheet
export const PACKAGING_FORMULAS = [
  {
    name: 'Bag Weight Formula (HM-HDPE / LDPE)',
    formula: 'Weight (g) = (Width " × Length " × Gauge) / Constant',
    details: 'For HM-HDPE, constant is typically ~3300. For LDPE, ~3100. 1 Micron = 4 Gauge (e.g. 250 Gauge = 62.5 Micron).',
  },
  {
    name: 'Kg to Pieces Conversion',
    formula: 'Total Pcs = Total Kg × Conversion Factor (Pcs per Kg)',
    details: 'Conversion Factor = 1000 / (Weight in grams per piece). E.g. If 1 bag weighs 20g, 1 Kg = 50 Pcs.',
  },
  {
    name: 'GST Tax Arithmetic (18% Packaging Standard)',
    formula: 'Total = Subtotal × 1.18 | GST Amount = Subtotal × 0.18',
    details: 'For Intra-State (within Gujarat): CGST 9% + SGST 9%. For Inter-State (outside Gujarat): IGST 18%.',
  },
  {
    name: 'Gross Profit & Margin %',
    formula: 'Net Profit = Total Sale Amount - Total Cost Amount',
    details: 'Margin % = (Net Profit / Total Sale Amount) × 100. Always keep target margin above 15% for sustainable poly operations.',
  },
];

// 4. Keyboard Shortcuts Reference
export const KEYBOARD_SHORTCUTS = [
  { key: 'Alt + P', description: 'Trigger Quick Print dialog when Bill Detail Modal is open' },
  { key: 'Ctrl + G / Cmd + G', description: 'Toggle Secret Non-GST Stealth Vault' },
  { key: 'Escape', description: 'Close any active modal or floating drawer' },
  { key: '? or F1', description: 'Open this In-App ERP Guide & Copilot' },
];

// 5. Built-in Offline Natural Language Knowledge Search
export function queryERPAppKnowledge(userQuery: string): {
  reply: string;
  matchedTour?: GuidedTour;
  suggestedActions: QuickActionItem[];
  relatedTopic?: string;
} {
  const query = userQuery.toLowerCase().trim();

  // 1. New Bill / Create invoice
  if (query.includes('new bill') || query.includes('create bill') || query.includes('generate invoice') || query.includes('make bill')) {
    return {
      reply: `### How to Create a Bill in Jainam ERP:\n\n1. Click the **"+ New Bill"** button (top navbar or sidebar).\n2. Select **Sales Bill** (to a customer) or **Purchase Bill** (from a supplier/manufacturer).\n3. Pick your Customer & Manufacturer from the auto-completing master list.\n4. Enter packaging specifications:\n   • **Bag Size** (e.g. \`16x24\`)\n   • **Micron Gauge** (e.g. \`235 Micron\`)\n   • **Material Type** (HM-HDPE, LDPE, Bopp)\n   • **Conversion Factor** (1 Kg = X Pcs)\n5. Fill in **Sell Rate** and **Buy Rate** to immediately see your Gross Profit and Margin %.\n6. Select GST (18%) or Non-GST, add Stereo/Dye charges if applicable, and click **"Save Bill"**!`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-first-bill'),
      suggestedActions: [
        { id: 'act-new-bill', label: '🚀 Open New Bill Form', description: 'Create an invoice now', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
        { id: 'act-bills', label: '📑 View Bills Register', description: 'Inspect saved invoices', iconName: 'FileText', actionType: 'navigate', target: 'bills' },
      ],
      relatedTopic: 'Billing & Invoicing',
    };
  }

  // 2. Print Preview / A4 / A5
  if (query.includes('print preview') || query.includes('a5') || query.includes('a4') || query.includes('preview') || query.includes('print format') || query.includes('printer')) {
    return {
      reply: `### A4 & A5 Invoice Print & On-Screen Preview:\n\n• **Print Preview Toggle**: Inside any **Bill Detail Modal**, toggle the **"Print Preview"** switch (eye icon) to render the exact printable invoice directly on screen before sending it to the printer!\n• **A4 vs. A5 Switcher**: Toggle between full-sheet **A4 format** and compact industrial **A5 half-page format**.\n• **Print Modes**: Choose **"Customer Copy"** (clean commercial invoice with your GSTIN, transport LR, and bank QR) or **"Internal Costing Copy"** (includes supplier buy rate and net profit margin).\n• **Keyboard Shortcut**: Press **Alt + P** anytime while viewing a bill to immediately launch the print dialog.`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-a5-print'),
      suggestedActions: [
        { id: 'act-bills', label: '📑 Go to Bills List to Print', description: 'Select a bill to preview', iconName: 'Printer', actionType: 'navigate', target: 'bills' },
      ],
      relatedTopic: 'Printing & Layouts',
    };
  }

  // 3. Weekly Sales vs Expenses Recharts Chart
  if (query.includes('weekly') || query.includes('sales vs expenses') || query.includes('chart') || query.includes('graph') || query.includes('recharts') || query.includes('expense chart')) {
    return {
      reply: `### Weekly Sales vs. Expenses Visualization (Recharts):\n\n• **Location**: Prominently displayed on the **Dashboard** under Financial Overview.\n• **Grouped Bar Analytics**:\n  - **Blue Bars**: Weekly Sales Revenue billed to customers.\n  - **Rose Bars**: Weekly Operating & Factory Expenses incurred.\n  - **Emerald Trendline**: Composed Net Cash Flow Margin (Revenue minus Expenses).\n• **Interactivity**: Click directly on any weekly bar to open a complete **Weekly Drill-Down Drawer** showing all individual invoices and expense receipts for that specific 7-day period.\n• **Exporting**: Click **"Export CSV"** on the chart card to save the weekly comparison directly into an Excel spreadsheet!`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-weekly-sales-chart'),
      suggestedActions: [
        { id: 'act-dashboard', label: '📊 View Weekly Chart on Dashboard', description: 'Inspect financial trends', iconName: 'LayoutDashboard', actionType: 'navigate', target: 'dashboard' },
      ],
      relatedTopic: 'Financial Analytics',
    };
  }

  // 4. Overdue / Payments / WhatsApp Reminders
  if (query.includes('payment') || query.includes('overdue') || query.includes('whatsapp') || query.includes('collect') || query.includes('due') || query.includes('reminder')) {
    return {
      reply: `### Managing Customer Payments & WhatsApp Reminders:\n\n1. **Track Outstanding Dues**: In **Client Ledgers** or **Bills List**, overdue invoices are flagged in amber/red with the exact number of days overdue.\n2. **Quick Pay**: Click on any invoice and press **"Quick Pay"** to record payments via Bank Transfer, UPI/QR Code, Cash, or Cheque. Partial payments automatically reduce the remaining balance.\n3. **1-Click WhatsApp Reminders**: Click the green **WhatsApp** button on any customer or invoice. The ERP opens a pre-composed message with customer name, bill number, balance due, payment due date, and your bank account details.\n4. **Bulk Reminders**: Open **"WhatsApp Reminders"** from the sidebar to broadcast payment notices to all parties with pending balances simultaneously!`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-customer-payments'),
      suggestedActions: [
        { id: 'act-ledgers', label: '👥 Open Customer Ledgers', description: 'Check party balances', iconName: 'Users', actionType: 'navigate', target: 'client-ledgers' },
        { id: 'act-whatsapp', label: '💬 Open Bulk WhatsApp Reminders', description: 'Broadcast dues notice', iconName: 'MessageSquare', actionType: 'modal', target: 'bulk_whatsapp' },
      ],
      relatedTopic: 'Receivables & WhatsApp',
    };
  }

  // 5. Bank Statement Importer
  if (query.includes('bank') || query.includes('statement') || query.includes('import bank') || query.includes('reconcil')) {
    return {
      reply: `### Bank Statement Importer & Auto-Reconciliation:\n\n1. Go to the **Statement PDF/CSV Importer** tab (under Cash, Bank & Reconciliation in the sidebar).\n2. Drag & drop statements from major Indian banks (HDFC, ICICI, SBI, Axis, Kotak, etc.).\n3. The engine parses credits, debits, UTR/reference numbers, and narration lines.\n4. Matches customer credit receipts with open invoices automatically.\n5. Click **"Approve Settlement"** to reconcile payments into customer accounts with zero manual data entry!`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-bank-importer'),
      suggestedActions: [
        { id: 'act-bank-importer', label: '📥 Open Bank Statement Importer', description: 'Upload CSV/PDF statement', iconName: 'Building2', actionType: 'navigate', target: 'bank-importer' },
        { id: 'act-recon-report', label: '📑 View Reconciliation Report', description: 'Audit matched transactions', iconName: 'FileCheck', actionType: 'navigate', target: 'bank-reconciliation' },
      ],
      relatedTopic: 'Banking & Reconciliation',
    };
  }

  // 6. Bag Calculation & Gauge
  if (query.includes('gauge') || query.includes('micron') || query.includes('calculator') || query.includes('weight') || query.includes('kg to pcs') || query.includes('bag size')) {
    return {
      reply: `### Packaging Bag Weight & Price Calculator:\n\n• **Formula**: Weight per bag depends on \`Width (in) × Length (in) × Gauge / Constant\` adjusted for polymer density (HM-HDPE: ~0.95 vs LDPE: ~0.92).\n• **Conversion Ratio**: 1 Micron = 4 Gauge (e.g. 250 Gauge = 62.5 Microns; 235 Microns = 940 Gauge).\n• **Calculator Tool**: Launch the **Bag Weight & Price Calculator** from the sidebar to calculate:\n  - Piece weight in grams\n  - Number of bags per 1 Kilogram\n  - Raw material cost per 1000 bags based on virgin granule rate\n  - Recommended sales pricing with target profit margins!`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-bag-calc'),
      suggestedActions: [
        { id: 'act-calc', label: '🧮 Launch Bag Price Calculator', description: 'Compute microns & pricing', iconName: 'Scale', actionType: 'modal', target: 'bag_calculator' },
        { id: 'act-converter', label: '🔄 Open Unit & Micron Converter', description: 'Convert units & factors', iconName: 'Boxes', actionType: 'navigate', target: 'converter' },
      ],
      relatedTopic: 'Packaging Calculations',
    };
  }

  // 7. Non-GST Vault
  if (query.includes('non gst') || query.includes('nongst') || query.includes('vault') || query.includes('stealth') || query.includes('secret') || query.includes('cash bill') || query.includes('pin')) {
    return {
      reply: `### Secret Non-GST Stealth Vault (Ctrl+G):\n\n• **Purpose**: Protects cash and non-GST transactions from casual view or tax inspection.\n• **How to Access**: Press **Ctrl + G** (or Cmd + G) on your keyboard, or click **"Stealth Vault (Non-GST)"** in the sidebar.\n• **Security PIN**: Enter your 4-digit PIN (default is **\`1234\`**).\n• **When Unlocked**: Non-GST bills, private balances, and cash ledgers appear seamlessly integrated into the application.\n• **Auto-Relock**: The vault automatically relocks upon browser refresh, when clicking "Lock Vault", or after 15 minutes of inactivity.`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-stealth-vault'),
      suggestedActions: [
        { id: 'act-vault', label: '🔒 Open Stealth Vault Dialog', description: 'Enter 4-digit security PIN', iconName: 'Lock', actionType: 'modal', target: 'non_gst_vault' },
      ],
      relatedTopic: 'Security & Non-GST Vault',
    };
  }

  // 8. SQLite Relational Engine
  if (query.includes('sqlite') || query.includes('database') || query.includes('sql') || query.includes('backup') || query.includes('export')) {
    return {
      reply: `### SQLite Relational Database Engine:\n\n• **Architecture**: Backed by high-speed SQLite with relational tables for \`bills\`, \`parties\`, \`bill_items\`, and \`expenses\`.\n• **SQL Console**: Open the **SQLite Database Provider** in the sidebar to run custom SELECT, JOIN, and aggregation queries.\n• **Offline Sync**: Local writes are automatically synchronized across browser sessions and mirrored in SQLite.\n• **Enterprise Binary Backup**: Click **"Export SQLite Database"** to download the complete \`jainam_erp.sqlite\` binary file for permanent offline archives.`,
      matchedTour: GUIDED_TOURS.find((t) => t.id === 'tour-sqlite-engine'),
      suggestedActions: [
        { id: 'act-sqlite', label: '🗄️ Open SQLite Database Hub', description: 'Run queries & export .sqlite', iconName: 'Database', actionType: 'navigate', target: 'sqlite-costing' },
        { id: 'act-backup', label: '☁️ Backup & Restore Settings', description: 'Manage auto-backups', iconName: 'CloudUpload', actionType: 'modal', target: 'backup_settings' },
      ],
      relatedTopic: 'Database & SQL Engine',
    };
  }

  // 9. Stock / Inventory
  if (query.includes('inventory') || query.includes('stock') || query.includes('warehouse') || query.includes('raw material') || query.includes('low stock')) {
    return {
      reply: `### Warehouse Inventory & Stock Control:\n\n• **Dual-Unit Stock**: Tracks inventory in both **Kg** (Buy Unit) and **Pcs** (Sell Unit) with conversion factors.\n• **Minimum Reorder Alerts**: Set minimum alert thresholds for raw material rolls, masterbatch dyes, and standard poly bags. Low stock items trigger warning notifications.\n• **Old Stock Fulfillment**: When creating a bill, check **"Fulfill from Old Stock"** to automatically deduct existing warehouse inventory without generating new manufacturer purchase orders.\n• **Stock Movements**: Every dispatch and purchase logs a timestamped movement record for complete stock reconciliation.`,
      suggestedActions: [
        { id: 'act-inventory', label: '📦 Open Warehouse Inventory', description: 'Inspect stock levels', iconName: 'Package', actionType: 'navigate', target: 'inventory' },
      ],
      relatedTopic: 'Warehouse & Inventory',
    };
  }

  // 10. AI WhatsApp Employees (Aarav, Riya, Kabir, Neha)
  if (query.includes('ai employee') || query.includes('aarav') || query.includes('riya') || query.includes('kabir') || query.includes('neha') || query.includes('bot')) {
    return {
      reply: `### The 4 AI WhatsApp Automation Employees:\n\n1. **Aarav (Sales & Rate Quotations)**: Automatically answers customer inquiries on WhatsApp regarding bag rates, micron gauges, and minimum order quantities.\n2. **Riya (Dispatch & LR Tracking)**: Sends automated dispatch notes, vehicle numbers, and transporter LR details to customers as soon as goods leave the factory.\n3. **Kabir (Job Work & Production)**: Coordinates extruder roll weights, printing cylinder status, and cutting schedules with factory supervisors.\n4. **Neha (Payment Collections)**: Dispatches courteous WhatsApp payment follow-ups with bank account details and payment confirmation receipts.`,
      suggestedActions: [
        { id: 'act-whatsapp', label: '💬 Open WhatsApp Reminders', description: 'Configure messaging', iconName: 'MessageSquare', actionType: 'modal', target: 'bulk_whatsapp' },
      ],
      relatedTopic: 'WhatsApp AI Automation',
    };
  }

  // 11. Firebase Google Auth & Firestore Cloud Persistence
  if (query.includes('firebase') || query.includes('auth') || query.includes('google sign') || query.includes('login') || query.includes('firestore') || query.includes('cloud sync')) {
    return {
      reply: `### Firebase Authentication & Cloud Firestore Persistence:\n\n• **Google Sign-In**: Click **"Sign in with Google"** in the top navbar. Uses secure Firebase Auth to identify users and assign verified ERP roles (Admin / Super Admin).\n• **Firestore Cloud Persistence**: All your invoices, customer & manufacturer ledgers, warehouse inventory items, and factory expenses are securely stored in Google Cloud Firestore under \`users/{userId}/...\`.\n• **Automatic & 1-Click Sync**: Click your profile avatar in the navbar to open the Cloud Sync Menu. You can **"Sync All to Firestore Cloud"** or **"Pull & Restore from Cloud"** across multiple devices and browsers seamlessly.\n• **Zero Data Loss**: Works offline with local cache and synchronizes safely to Firestore as soon as internet connection is restored!`,
      suggestedActions: [
        { id: 'act-dashboard', label: '📊 View Dashboard', description: 'Return to dashboard', iconName: 'LayoutDashboard', actionType: 'navigate', target: 'dashboard' },
      ],
      relatedTopic: 'Firebase Auth & Cloud Persistence',
    };
  }

  // Default Overview / General Help
  return {
    reply: `### Jainam ERP Master Guide:\n\nI am your comprehensive in-app guide! I know every feature, formula, shortcut, and workflow in this ERP. Here are popular topics you can ask me about:\n\n• **"How do I create and print a sales bill?"**\n• **"How does the Print Preview toggle work for A4 and A5?"**\n• **"How do I read the Weekly Sales vs Expenses chart?"**\n• **"How do I collect payments and send WhatsApp reminders?"**\n• **"How do I import bank statements and match bills?"**\n• **"How do I calculate bag gauge, microns, and Kg to Pcs?"**\n• **"How does the secret Non-GST Vault (Ctrl+G) work?"**\n• **"How do I run queries in the SQLite database engine?"**\n\nChoose an action below or ask me any question!`,
    matchedTour: GUIDED_TOURS[0],
    suggestedActions: [
      { id: 'act-new-bill', label: '🚀 Create New Bill', description: 'Launch invoice creation', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
      { id: 'act-dashboard', label: '📊 View Dashboard', description: 'See weekly chart & metrics', iconName: 'LayoutDashboard', actionType: 'navigate', target: 'dashboard' },
      { id: 'act-ledgers', label: '👥 Customer Accounts', description: 'Check party balances', iconName: 'Users', actionType: 'navigate', target: 'client-ledgers' },
      { id: 'act-calc', label: '🧮 Bag Price Calculator', description: 'Compute microns & pricing', iconName: 'Scale', actionType: 'modal', target: 'bag_calculator' },
    ],
    relatedTopic: 'General ERP Guidance',
  };
}
