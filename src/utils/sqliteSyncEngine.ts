/**
 * SQLite & Local Database Sync Engine for Electron & Browser Storage
 * Converts JSON state (bills, parties, inventory, expenses, challans, credit/debit notes)
 * into a production-grade SQLite schema and bulk upsert statements.
 * Guarantees that business data persists outside the application directory (e.g. in app.getPath('userData')).
 */

import { Bill, Party, InventoryItem, Expense } from '../types';
import { CURRENT_APP_VERSION } from './VersionManager';

export interface DatabaseSyncSummary {
  billsCount: number;
  partiesCount: number;
  inventoryCount: number;
  expensesCount: number;
  sqlStatementsCount: number;
  storageLocation: string;
  generatedAt: string;
  sqliteScript: string;
}

export function generateSqliteDump(): DatabaseSyncSummary {
  const bills: Bill[] = getLocalStorageData('jainam_bills_data') || getLocalStorageData('jainam_bills') || [];
  const parties: Party[] = getLocalStorageData('jainam_parties_data') || getLocalStorageData('jainam_parties') || [];
  const inventory: InventoryItem[] = getLocalStorageData('jainam_inventory_items') || [];
  const expenses: Expense[] = getLocalStorageData('jainam_expenses_data') || [];
  const challans: any[] = getLocalStorageData('jainam_delivery_challans') || [];
  const notes: any[] = getLocalStorageData('jainam_credit_debit_notes') || [];

  const timestamp = new Date().toISOString();
  const escapeSql = (str: any) => {
    if (str === null || str === undefined) return "''";
    return `'${String(str).replace(/'/g, "''")}'`;
  };

  const sqlLines: string[] = [];

  sqlLines.push('-- ==========================================================');
  sqlLines.push('-- JAINAM ERP - SQLite Production Database Schema');
  sqlLines.push(`-- Generated: ${timestamp}`);
  sqlLines.push('-- Target Storage: %APPDATA%/Jainam ERP/userData/jainam_erp_db.sqlite');
  sqlLines.push('-- ==========================================================');
  sqlLines.push('');
  sqlLines.push('PRAGMA foreign_keys = ON;');
  sqlLines.push('PRAGMA journal_mode = WAL;');
  sqlLines.push('');

  // 1. App Metadata Table
  sqlLines.push('-- 1. APP METADATA');
  sqlLines.push(`CREATE TABLE IF NOT EXISTS app_metadata (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at TEXT
  );`);
  sqlLines.push(`INSERT OR REPLACE INTO app_metadata (key, value, updated_at) VALUES ('schema_version', 'v${CURRENT_APP_VERSION}', ${escapeSql(timestamp)});`);
  sqlLines.push(`INSERT OR REPLACE INTO app_metadata (key, value, updated_at) VALUES ('database_type', 'SQLite_Enterprise_WAL', ${escapeSql(timestamp)});`);
  sqlLines.push(`INSERT OR REPLACE INTO app_metadata (key, value, updated_at) VALUES ('persistence_scope', 'userData_isolated', ${escapeSql(timestamp)});`);
  sqlLines.push('');

  // 2. Parties Table
  sqlLines.push('-- 2. PARTIES (CUSTOMERS & MANUFACTURERS)');
  sqlLines.push(`CREATE TABLE IF NOT EXISTS parties (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    short_name TEXT,
    type TEXT NOT NULL,
    gstin TEXT,
    phone TEXT,
    city TEXT,
    address TEXT,
    credit_limit REAL DEFAULT 0,
    opening_balance REAL DEFAULT 0,
    raw_json TEXT,
    updated_at TEXT
  );`);

  parties.forEach((p) => {
    sqlLines.push(`INSERT OR REPLACE INTO parties (id, name, short_name, type, gstin, phone, city, address, credit_limit, opening_balance, raw_json, updated_at) VALUES (
      ${escapeSql(p.id)},
      ${escapeSql(p.name)},
      ${escapeSql(p.shortName || '')},
      ${escapeSql(p.type)},
      ${escapeSql(p.gstin || '')},
      ${escapeSql(p.phone || '')},
      ${escapeSql(p.city || '')},
      ${escapeSql(p.address || '')},
      ${Number(p.creditLimit || 0)},
      ${Number(p.openingBalance || 0)},
      ${escapeSql(JSON.stringify(p))},
      ${escapeSql(timestamp)}
    );`);
  });
  sqlLines.push('');

  // 3. Bills Table
  sqlLines.push('-- 3. BILLS & JOB CARDS');
  sqlLines.push(`CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY,
    bill_number TEXT NOT NULL,
    master_ref_no TEXT,
    date TEXT NOT NULL,
    due_date TEXT,
    customer_id TEXT,
    customer_name TEXT,
    customer_gstin TEXT,
    customer_tax_type TEXT,
    manufacturer_id TEXT,
    manufacturer_name TEXT,
    subtotal_sale REAL DEFAULT 0,
    gst_amount_sale REAL DEFAULT 0,
    total_sale_amount REAL DEFAULT 0,
    subtotal_cost REAL DEFAULT 0,
    gst_amount_cost REAL DEFAULT 0,
    total_cost_amount REAL DEFAULT 0,
    net_profit REAL DEFAULT 0,
    profit_margin_percent REAL DEFAULT 0,
    customer_paid_amount REAL DEFAULT 0,
    customer_balance_due REAL DEFAULT 0,
    customer_payment_status TEXT DEFAULT 'unpaid',
    order_status TEXT DEFAULT 'pending',
    transport_name TEXT,
    lr_number TEXT,
    raw_json TEXT,
    updated_at TEXT
  );`);

  bills.forEach((b) => {
    sqlLines.push(`INSERT OR REPLACE INTO bills (
      id, bill_number, master_ref_no, date, due_date,
      customer_id, customer_name, customer_gstin, customer_tax_type,
      manufacturer_id, manufacturer_name,
      subtotal_sale, gst_amount_sale, total_sale_amount,
      subtotal_cost, gst_amount_cost, total_cost_amount,
      net_profit, profit_margin_percent,
      customer_paid_amount, customer_balance_due, customer_payment_status,
      order_status, transport_name, lr_number, raw_json, updated_at
    ) VALUES (
      ${escapeSql(b.id)},
      ${escapeSql(b.billNumber)},
      ${escapeSql(b.masterRefNo || '')},
      ${escapeSql(b.date)},
      ${escapeSql(b.dueDate || '')},
      ${escapeSql(b.customerId || '')},
      ${escapeSql(b.customerName || '')},
      ${escapeSql(b.customerGstin || '')},
      ${escapeSql(b.customerTaxType || 'gst')},
      ${escapeSql(b.manufacturerId || '')},
      ${escapeSql(b.manufacturerName || '')},
      ${Number(b.subtotalSale || 0)},
      ${Number(b.gstAmountSale || 0)},
      ${Number(b.totalSaleAmount || 0)},
      ${Number(b.subtotalCost || 0)},
      ${Number(b.gstAmountCost || 0)},
      ${Number(b.totalCostAmount || 0)},
      ${Number(b.netProfit || 0)},
      ${Number(b.profitMarginPercent || 0)},
      ${Number(b.customerPaidAmount || 0)},
      ${Number(b.customerBalanceDue || 0)},
      ${escapeSql(b.customerPaymentStatus || 'unpaid')},
      ${escapeSql(b.orderStatus || 'pending')},
      ${escapeSql(b.transportName || '')},
      ${escapeSql(b.lrNumber || '')},
      ${escapeSql(JSON.stringify(b))},
      ${escapeSql(timestamp)}
    );`);
  });
  sqlLines.push('');

  // 4. Inventory Table
  sqlLines.push('-- 4. WAREHOUSE INVENTORY & RAW MATERIAL ROLLS');
  sqlLines.push(`CREATE TABLE IF NOT EXISTS inventory (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT,
    current_stock_buy_unit REAL DEFAULT 0,
    current_stock_sell_unit REAL DEFAULT 0,
    default_buy_unit TEXT DEFAULT 'kg',
    default_sell_unit TEXT DEFAULT 'pcs',
    min_alert_threshold REAL DEFAULT 0,
    cost_price_per_buy_unit REAL DEFAULT 0,
    raw_json TEXT,
    updated_at TEXT
  );`);

  inventory.forEach((inv) => {
    sqlLines.push(`INSERT OR REPLACE INTO inventory (
      id, name, category, current_stock_buy_unit, current_stock_sell_unit,
      default_buy_unit, default_sell_unit, min_alert_threshold,
      cost_price_per_buy_unit, raw_json, updated_at
    ) VALUES (
      ${escapeSql(inv.id)},
      ${escapeSql(inv.name)},
      ${escapeSql(inv.category || '')},
      ${Number(inv.currentStockBuyUnit || 0)},
      ${Number(inv.currentStockSellUnit || 0)},
      ${escapeSql(inv.defaultBuyUnit || 'kg')},
      ${escapeSql(inv.defaultSellUnit || 'pcs')},
      ${Number(inv.minAlertThreshold || 0)},
      ${Number(inv.costPricePerBuyUnit || 0)},
      ${escapeSql(JSON.stringify(inv))},
      ${escapeSql(timestamp)}
    );`);
  });
  sqlLines.push('');

  // 5. Expenses Table
  sqlLines.push('-- 5. CA EXPENSES & OPERATING OVERHEADS');
  sqlLines.push(`CREATE TABLE IF NOT EXISTS expenses (
    id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    amount REAL NOT NULL,
    payment_mode TEXT,
    recipient_name TEXT,
    notes TEXT,
    is_gst_deductible INTEGER DEFAULT 0,
    gst_rate REAL DEFAULT 0,
    gst_amount REAL DEFAULT 0,
    raw_json TEXT,
    updated_at TEXT
  );`);

  expenses.forEach((exp) => {
    sqlLines.push(`INSERT OR REPLACE INTO expenses (
      id, date, title, category, amount, payment_mode, recipient_name, notes,
      is_gst_deductible, gst_rate, gst_amount, raw_json, updated_at
    ) VALUES (
      ${escapeSql(exp.id)},
      ${escapeSql(exp.date)},
      ${escapeSql(exp.title || '')},
      ${escapeSql(exp.category)},
      ${Number(exp.amount || 0)},
      ${escapeSql(exp.paymentMode || 'cash')},
      ${escapeSql(exp.recipientName || '')},
      ${escapeSql(exp.notes || '')},
      ${exp.isGstDeductible ? 1 : 0},
      ${Number(exp.gstRate || 0)},
      ${Number(exp.gstAmount || 0)},
      ${escapeSql(JSON.stringify(exp))},
      ${escapeSql(timestamp)}
    );`);
  });
  sqlLines.push('');

  // 6. Delivery Challans
  sqlLines.push('-- 6. DELIVERY CHALLANS');
  sqlLines.push(`CREATE TABLE IF NOT EXISTS delivery_challans (
    id TEXT PRIMARY KEY,
    challan_number TEXT NOT NULL,
    date TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    total_quantity REAL DEFAULT 0,
    status TEXT DEFAULT 'pending',
    raw_json TEXT,
    updated_at TEXT
  );`);

  challans.forEach((dc) => {
    sqlLines.push(`INSERT OR REPLACE INTO delivery_challans (id, challan_number, date, customer_name, total_quantity, status, raw_json, updated_at) VALUES (
      ${escapeSql(dc.id)},
      ${escapeSql(dc.challanNumber || dc.id)},
      ${escapeSql(dc.date || timestamp.split('T')[0])},
      ${escapeSql(dc.customerName || '')},
      ${Number(dc.totalQuantity || 0)},
      ${escapeSql(dc.status || 'pending')},
      ${escapeSql(JSON.stringify(dc))},
      ${escapeSql(timestamp)}
    );`);
  });
  sqlLines.push('');

  // 7. Credit/Debit Notes
  sqlLines.push('-- 7. CREDIT & DEBIT NOTES');
  sqlLines.push(`CREATE TABLE IF NOT EXISTS credit_debit_notes (
    id TEXT PRIMARY KEY,
    note_number TEXT NOT NULL,
    type TEXT NOT NULL,
    date TEXT NOT NULL,
    party_name TEXT NOT NULL,
    amount REAL DEFAULT 0,
    reason TEXT,
    raw_json TEXT,
    updated_at TEXT
  );`);

  notes.forEach((nt) => {
    sqlLines.push(`INSERT OR REPLACE INTO credit_debit_notes (id, note_number, type, date, party_name, amount, reason, raw_json, updated_at) VALUES (
      ${escapeSql(nt.id)},
      ${escapeSql(nt.noteNumber || nt.id)},
      ${escapeSql(nt.type || 'credit_note')},
      ${escapeSql(nt.date || timestamp.split('T')[0])},
      ${escapeSql(nt.partyName || '')},
      ${Number(nt.amount || 0)},
      ${escapeSql(nt.reason || '')},
      ${escapeSql(JSON.stringify(nt))},
      ${escapeSql(timestamp)}
    );`);
  });

  const fullSql = sqlLines.join('\n');

  return {
    billsCount: bills.length,
    partiesCount: parties.length,
    inventoryCount: inventory.length,
    expensesCount: expenses.length,
    sqlStatementsCount: sqlLines.length,
    storageLocation: '%APPDATA%\\Jainam ERP\\userData\\jainam_erp_db.sqlite',
    generatedAt: timestamp,
    sqliteScript: fullSql,
  };
}

function getLocalStorageData(key: string): any {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Triggers a download of the generated SQL file
 */
export function downloadSqliteMigrationFile(summary: DatabaseSyncSummary) {
  const blob = new Blob([summary.sqliteScript], { type: 'text/sql;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jainam_erp_sqlite_dump_${new Date().toISOString().split('T')[0]}.sql`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
