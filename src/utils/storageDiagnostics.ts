import {
  Bill,
  Party,
  InventoryItem,
  Expense,
  FixedDeposit,
  DeliveryChallan,
  CreditDebitNote,
  RecurringBill,
  CatalogProduct,
} from '../types';

export interface StorageIssue {
  key: string;
  type: 'syntax_error' | 'type_mismatch' | 'missing_field' | 'corrupted_item' | 'invalid_value';
  severity: 'error' | 'warning';
  message: string;
  itemIndex?: number;
  itemId?: string;
  field?: string;
  remediation?: string;
}

export interface KeyStat {
  sizeBytes: number;
  itemCount?: number;
  status: 'ok' | 'warning' | 'error' | 'empty';
}

export interface DiagnosticResult {
  timestamp: string;
  totalKeysExamined: number;
  isValid: boolean;
  errorCount: number;
  warningCount: number;
  issues: StorageIssue[];
  keyStats: Record<string, KeyStat>;
}

export interface TableAuditEntry {
  tableName: string;
  tableKey: string;
  rowCount: number;
  status: 'healthy' | 'anomaly_detected' | 'empty' | 'corrupted';
  errorCount: number;
  warningCount: number;
  auditLogs: string[];
  issues: StorageIssue[];
}

export interface TableAuditReport {
  timestamp: string;
  totalTables: number;
  healthyTables: number;
  flaggedTables: number;
  isolatedFailedTable?: string;
  tables: Record<string, TableAuditEntry>;
  summaryLogs: string[];
}

/** Explicit catalog of known relational entity tables in localStorage */
export const KNOWN_TABLE_KEYS = [
  'jainam_bills_data',
  'jainam_parties_data',
  'jainam_inventory_data',
  'jainam_inventory_movements',
  'jainam_expenses_data',
  'jainam_delivery_challans',
  'jainam_credit_debit_notes',
  'jainam_recurring_bills',
  'jainam_catalog_products',
  'jainam_fds_data',
  'jainam_artworks_data',
  'jainam_quotations_data',
  'jainam_job_cards_data',
  'jainam_reminders_data',
] as const;

export const TABLE_DISPLAY_NAMES: Record<string, string> = {
  jainam_bills_data: 'Bills & Invoices Ledger',
  jainam_parties_data: 'Customer & Manufacturer Directory',
  jainam_inventory_data: 'Warehouse Inventory & Finished Goods',
  jainam_inventory_movements: 'Inventory Stock Movements',
  jainam_expenses_data: 'Factory Expenses Ledger',
  jainam_delivery_challans: 'Delivery Challans & Dispatch',
  jainam_credit_debit_notes: 'Credit & Debit Notes',
  jainam_recurring_bills: 'Recurring Client Contracts',
  jainam_catalog_products: 'Standard Product Catalog',
  jainam_fds_data: 'Fixed Deposits & Bank Guarantees',
  jainam_artworks_data: 'Vector Artworks & Job Cards',
  jainam_quotations_data: 'Sales Quotations',
  jainam_job_cards_data: 'Production Job Cards',
  jainam_reminders_data: 'Payment & Follow-up Reminders',
};

/** Check if a string is valid JSON */
function safeJsonParse<T = any>(raw: string): { data: T | null; error: string | null } {
  try {
    const parsed = JSON.parse(raw);
    return { data: parsed, error: null };
  } catch (err: any) {
    return { data: null, error: err?.message || 'Invalid JSON syntax' };
  }
}

/** Format byte size */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Log-based table auditor that isolates the specific table causing any validation failure
 */
export function runTableLogAudit(): TableAuditReport {
  const tables: Record<string, TableAuditEntry> = {};
  const summaryLogs: string[] = [];
  let healthyTables = 0;
  let flaggedTables = 0;
  let isolatedFailedTable: string | undefined = undefined;

  for (const tableKey of KNOWN_TABLE_KEYS) {
    const displayName = TABLE_DISPLAY_NAMES[tableKey] || tableKey;
    const raw = typeof window !== 'undefined' ? localStorage.getItem(tableKey) : null;
    const tableLogs: string[] = [];
    const tableIssues: StorageIssue[] = [];

    if (raw === null || raw === undefined) {
      // Table is not initialized or empty
      tables[tableKey] = {
        tableName: displayName,
        tableKey,
        rowCount: 0,
        status: 'empty',
        errorCount: 0,
        warningCount: 0,
        auditLogs: [`[Table Audit: ${tableKey}] Table uninitialized in localStorage. Defaults will seed on demand.`],
        issues: [],
      };
      healthyTables++;
      continue;
    }

    const { data, error } = safeJsonParse(raw);
    if (error) {
      const issue: StorageIssue = {
        key: tableKey,
        type: 'syntax_error',
        severity: 'error',
        message: `Corrupted JSON syntax in table "${tableKey}": ${error}`,
        remediation: `Re-initialize with safe empty array [].`,
      };
      tableIssues.push(issue);
      tableLogs.push(`[CRITICAL ERROR] JSON syntax failure in table ${tableKey}: ${error}`);

      tables[tableKey] = {
        tableName: displayName,
        tableKey,
        rowCount: 0,
        status: 'corrupted',
        errorCount: 1,
        warningCount: 0,
        auditLogs: tableLogs,
        issues: tableIssues,
      };
      flaggedTables++;
      if (!isolatedFailedTable) isolatedFailedTable = tableKey;
      continue;
    }

    if (!Array.isArray(data)) {
      const issue: StorageIssue = {
        key: tableKey,
        type: 'type_mismatch',
        severity: 'error',
        message: `Table "${tableKey}" must hold an array of records, but found ${typeof data}.`,
        remediation: `Reset to empty array [] or wrap object.`,
      };
      tableIssues.push(issue);
      tableLogs.push(`[CRITICAL ERROR] Type mismatch: ${tableKey} holds ${typeof data} instead of Array.`);

      tables[tableKey] = {
        tableName: displayName,
        tableKey,
        rowCount: 0,
        status: 'anomaly_detected',
        errorCount: 1,
        warningCount: 0,
        auditLogs: tableLogs,
        issues: tableIssues,
      };
      flaggedTables++;
      if (!isolatedFailedTable) isolatedFailedTable = tableKey;
      continue;
    }

    // Inspect individual rows for table-specific schema rules
    const rowCount = data.length;
    const seenIds = new Set<string>();

    data.forEach((row: any, idx: number) => {
      if (!row || typeof row !== 'object') {
        const iss: StorageIssue = {
          key: tableKey,
          type: 'corrupted_item',
          severity: 'error',
          message: `Record at row #${idx} in "${tableKey}" is null or primitive type.`,
          itemIndex: idx,
        };
        tableIssues.push(iss);
        tableLogs.push(`[Row Anomaly] Row #${idx} is corrupted (${typeof row}).`);
        return;
      }

      // Check ID
      if (!row.id) {
        const iss: StorageIssue = {
          key: tableKey,
          type: 'missing_field',
          severity: 'error',
          message: `Record at row #${idx} in "${tableKey}" is missing primary key "id".`,
          itemIndex: idx,
          field: 'id',
        };
        tableIssues.push(iss);
        tableLogs.push(`[Row Anomaly] Row #${idx} missing primary key 'id'.`);
      } else {
        if (seenIds.has(row.id)) {
          const iss: StorageIssue = {
            key: tableKey,
            type: 'invalid_value',
            severity: 'warning',
            message: `Duplicate primary key "${row.id}" detected at row #${idx} in "${tableKey}".`,
            itemIndex: idx,
            itemId: row.id,
            field: 'id',
          };
          tableIssues.push(iss);
          tableLogs.push(`[Duplicate Warning] Duplicate ID '${row.id}' at row #${idx}.`);
        }
        seenIds.add(row.id);
      }

      // Table-specific required field validations
      if (tableKey === 'jainam_bills_data') {
        if (!row.billNumber && !row.invoiceNumber) {
          tableIssues.push({
            key: tableKey,
            type: 'missing_field',
            severity: 'warning',
            message: `Bill ID "${row.id || idx}" missing "billNumber".`,
            itemIndex: idx,
            itemId: row.id,
            field: 'billNumber',
          });
          tableLogs.push(`[Bill Warning] Row #${idx} (ID: ${row.id}) missing billNumber.`);
        }
        const totalVal = row.totalSaleAmount ?? row.totalAmount;
        if (totalVal !== undefined && (typeof totalVal !== 'number' || isNaN(totalVal))) {
          tableIssues.push({
            key: tableKey,
            type: 'invalid_value',
            severity: 'warning',
            message: `Bill ID "${row.id || idx}" totalSaleAmount is non-numeric.`,
            itemIndex: idx,
            itemId: row.id,
            field: 'totalSaleAmount',
          });
          tableLogs.push(`[Bill Warning] Row #${idx} (ID: ${row.id}) totalSaleAmount is invalid: ${totalVal}`);
        }
      } else if (tableKey === 'jainam_parties_data') {
        if (!row.name && !row.companyName) {
          tableIssues.push({
            key: tableKey,
            type: 'missing_field',
            severity: 'warning',
            message: `Party ID "${row.id || idx}" missing "name".`,
            itemIndex: idx,
            itemId: row.id,
            field: 'name',
          });
          tableLogs.push(`[Party Warning] Row #${idx} (ID: ${row.id}) missing name.`);
        }
      } else if (tableKey === 'jainam_inventory_data') {
        const name = row.name || row.itemName || row.productName;
        if (!name) {
          tableIssues.push({
            key: tableKey,
            type: 'missing_field',
            severity: 'warning',
            message: `Inventory item ID "${row.id || idx}" missing "name".`,
            itemIndex: idx,
            itemId: row.id,
            field: 'name',
          });
          tableLogs.push(`[Inventory Warning] Row #${idx} (ID: ${row.id}) missing name.`);
        }
      }
    });

    const errorCount = tableIssues.filter((i) => i.severity === 'error').length;
    const warningCount = tableIssues.filter((i) => i.severity === 'warning').length;
    const isHealthy = errorCount === 0;

    if (isHealthy) {
      healthyTables++;
      tableLogs.push(`[Audit: ${tableKey}] Table is healthy. Verified ${rowCount} records without errors.`);
    } else {
      flaggedTables++;
      if (!isolatedFailedTable) isolatedFailedTable = tableKey;
      tableLogs.push(`[Audit FAILED: ${tableKey}] Found ${errorCount} schema errors across ${rowCount} records.`);
    }

    tables[tableKey] = {
      tableName: displayName,
      tableKey,
      rowCount,
      status: isHealthy ? 'healthy' : 'anomaly_detected',
      errorCount,
      warningCount,
      auditLogs: tableLogs,
      issues: tableIssues,
    };
  }

  summaryLogs.push(
    `Schema audit completed across ${KNOWN_TABLE_KEYS.length} tables: ${healthyTables} healthy, ${flaggedTables} flagged.`
  );
  if (isolatedFailedTable) {
    summaryLogs.push(`Isolated failure table: "${isolatedFailedTable}" (${TABLE_DISPLAY_NAMES[isolatedFailedTable] || isolatedFailedTable}).`);
  }

  const report: TableAuditReport = {
    timestamp: new Date().toISOString(),
    totalTables: KNOWN_TABLE_KEYS.length,
    healthyTables,
    flaggedTables,
    isolatedFailedTable,
    tables,
    summaryLogs,
  };

  // Cache last audit result
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem('jainam_last_table_audit', JSON.stringify(report));
    } catch (e) {}
  }

  return report;
}

/** Primary storage diagnostic runner */
export function runStorageDiagnostics(): DiagnosticResult {
  const issues: StorageIssue[] = [];
  const keyStats: DiagnosticResult['keyStats'] = {};
  let totalKeys = 0;

  if (typeof window === 'undefined') {
    return {
      timestamp: new Date().toISOString(),
      totalKeysExamined: 0,
      isValid: true,
      errorCount: 0,
      warningCount: 0,
      issues: [],
      keyStats: {},
    };
  }

  // Scan all localStorage items
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    totalKeys++;

    const rawValue = localStorage.getItem(key) || '';
    const sizeBytes = new Blob([rawValue]).size;

    keyStats[key] = { sizeBytes, status: 'ok' };

    if (!rawValue.trim()) {
      keyStats[key].status = 'empty';
      continue;
    }

    if (rawValue.startsWith('[') || rawValue.startsWith('{')) {
      const { data, error } = safeJsonParse(rawValue);
      if (error) {
        issues.push({
          key,
          type: 'syntax_error',
          severity: 'error',
          message: `Malformed JSON syntax in localStorage key "${key}": ${error}`,
        });
        keyStats[key].status = 'error';
        continue;
      }

      validateKeyData(key, data, issues, keyStats);
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    timestamp: new Date().toISOString(),
    totalKeysExamined: totalKeys,
    isValid: errorCount === 0,
    errorCount,
    warningCount,
    issues,
    keyStats,
  };
}

/** Internal schema validators strictly checking known collection keys */
function validateKeyData(
  key: string,
  data: any,
  issues: StorageIssue[],
  keyStats: DiagnosticResult['keyStats']
): void {
  // Only evaluate known table collection keys. Ignore scalars/numbers like _seq, _time, etc.
  const isKnownTable = (KNOWN_TABLE_KEYS as readonly string[]).includes(key);

  if (!isKnownTable) {
    return;
  }

  if (!Array.isArray(data)) {
    issues.push({
      key,
      type: 'type_mismatch',
      severity: 'error',
      message: `Table collection "${key}" expected an array, but holds type ${typeof data}.`,
    });
    keyStats[key].status = 'error';
    return;
  }

  keyStats[key].itemCount = data.length;
  const seenIds = new Set<string>();

  data.forEach((item: any, idx: number) => {
    if (!item || typeof item !== 'object') {
      issues.push({
        key,
        type: 'corrupted_item',
        severity: 'error',
        message: `Item at index ${idx} in "${key}" is not a valid object.`,
        itemIndex: idx,
      });
      return;
    }

    if (!item.id) {
      issues.push({
        key,
        type: 'missing_field',
        severity: 'error',
        message: `Record at index ${idx} in table "${key}" is missing required "id".`,
        itemIndex: idx,
        field: 'id',
      });
    } else {
      if (seenIds.has(item.id)) {
        issues.push({
          key,
          type: 'invalid_value',
          severity: 'warning',
          message: `Duplicate ID "${item.id}" detected in "${key}" at row #${idx}.`,
          itemIndex: idx,
          itemId: item.id,
        });
      }
      seenIds.add(item.id);
    }
  });

  if (issues.some((i) => i.key === key && i.severity === 'error')) {
    keyStats[key].status = 'error';
  } else if (issues.some((i) => i.key === key && i.severity === 'warning')) {
    keyStats[key].status = 'warning';
  }
}

/** Automatically attempt safe repairs on corrupted or malformed keys */
export function repairStorageData(): { fixedKeys: string[]; issuesResolved: number } {
  if (typeof window === 'undefined') return { fixedKeys: [], issuesResolved: 0 };
  const diagnostic = runStorageDiagnostics();
  const fixedKeys: string[] = [];
  let issuesResolved = 0;

  diagnostic.issues.forEach((issue) => {
    const raw = localStorage.getItem(issue.key);
    if (!raw) return;

    if (issue.type === 'syntax_error') {
      // Re-initialize corrupt JSON arrays to empty array backup
      if ((KNOWN_TABLE_KEYS as readonly string[]).includes(issue.key)) {
        localStorage.setItem(issue.key, JSON.stringify([]));
        if (!fixedKeys.includes(issue.key)) fixedKeys.push(issue.key);
        issuesResolved++;
      }
    } else if (issue.type === 'type_mismatch') {
      // Only reset exact known table collection keys
      if ((KNOWN_TABLE_KEYS as readonly string[]).includes(issue.key)) {
        localStorage.setItem(issue.key, JSON.stringify([]));
        if (!fixedKeys.includes(issue.key)) fixedKeys.push(issue.key);
        issuesResolved++;
      }
    }
  });

  return { fixedKeys, issuesResolved };
}

export interface OrphanBillInfo {
  id: string;
  billNumber: string;
  customerName: string;
  totalAmount: number;
  date: string;
  reason: 'missing_party_id' | 'party_not_found_in_db';
  partyId?: string;
}

export interface DuplicateBillInfo {
  billNumber: string;
  count: number;
  billIds: string[];
  customerNames: string[];
  dates: string[];
}

export interface DuplicatePartyInfo {
  name: string;
  count: number;
  partyIds: string[];
  gstins: string[];
}

export interface DuplicateInventoryInfo {
  name: string;
  count: number;
  itemIds: string[];
  categoryOrType: string[];
}

export interface DatabaseIntegrityReport {
  timestamp: string;
  totalBillsExamined: number;
  totalPartiesExamined: number;
  totalInventoryExamined: number;
  orphanBillsCount: number;
  orphanBills: OrphanBillInfo[];
  duplicateBillsCount: number;
  duplicateBills: DuplicateBillInfo[];
  duplicatePartiesCount: number;
  duplicateParties: DuplicatePartyInfo[];
  duplicateInventoryCount: number;
  duplicateInventory: DuplicateInventoryInfo[];
}

export function getDatabaseIntegrityReport(): DatabaseIntegrityReport {
  if (typeof window === 'undefined') {
    return {
      timestamp: new Date().toISOString(),
      totalBillsExamined: 0,
      totalPartiesExamined: 0,
      totalInventoryExamined: 0,
      orphanBillsCount: 0,
      orphanBills: [],
      duplicateBillsCount: 0,
      duplicateBills: [],
      duplicatePartiesCount: 0,
      duplicateParties: [],
      duplicateInventoryCount: 0,
      duplicateInventory: [],
    };
  }

  const rawBills = localStorage.getItem('jainam_bills_data') || '[]';
  const rawParties = localStorage.getItem('jainam_parties_data') || '[]';
  const rawInventory = localStorage.getItem('jainam_inventory_data') || '[]';

  const bills: any[] = safeJsonParse(rawBills).data || [];
  const parties: any[] = safeJsonParse(rawParties).data || [];
  const inventory: any[] = safeJsonParse(rawInventory).data || [];

  const safeBills = Array.isArray(bills) ? bills : [];
  const safeParties = Array.isArray(parties) ? parties : [];
  const safeInventory = Array.isArray(inventory) ? inventory : [];

  const partyIdSet = new Set<string>();
  const partyNameGroups: Record<string, { partyIds: string[]; names: string[]; gstins: string[] }> = {};

  safeParties.forEach((p) => {
    if (!p || typeof p !== 'object') return;
    if (p.id) partyIdSet.add(p.id);

    const normName = (p.name || p.companyName || '').toString().trim().toLowerCase();
    if (normName) {
      if (!partyNameGroups[normName]) {
        partyNameGroups[normName] = { partyIds: [], names: [], gstins: [] };
      }
      partyNameGroups[normName].partyIds.push(p.id || 'N/A');
      partyNameGroups[normName].names.push(p.name || p.companyName || 'Unnamed Party');
      if (p.gstin) partyNameGroups[normName].gstins.push(p.gstin);
    }
  });

  const orphanBills: OrphanBillInfo[] = [];
  const billNumberGroups: Record<string, { billIds: string[]; customerNames: string[]; dates: string[]; originalNum: string }> = {};

  safeBills.forEach((bill, idx) => {
    if (!bill || typeof bill !== 'object') return;

    const partyId = bill.partyId || bill.customerId;
    const billNumber = (bill.billNumber || bill.invoiceNumber || bill.id || `Bill-${idx + 1}`).toString();
    const customerName = bill.customerName || bill.partyName || 'Unknown Customer';
    const totalAmount = Number(bill.totalAmount || bill.grandTotal || bill.total || 0);
    const date = bill.date || bill.createdAt || new Date().toISOString().split('T')[0];

    if (!partyId || typeof partyId !== 'string' || partyId.trim() === '') {
      orphanBills.push({
        id: bill.id || `bill-${idx}`,
        billNumber,
        customerName,
        totalAmount,
        date,
        reason: 'missing_party_id',
      });
    } else if (!partyIdSet.has(partyId)) {
      orphanBills.push({
        id: bill.id || `bill-${idx}`,
        billNumber,
        customerName,
        totalAmount,
        date,
        reason: 'party_not_found_in_db',
        partyId,
      });
    }

    const normBillNum = billNumber.trim().toLowerCase();
    if (normBillNum) {
      if (!billNumberGroups[normBillNum]) {
        billNumberGroups[normBillNum] = { billIds: [], customerNames: [], dates: [], originalNum: billNumber };
      }
      billNumberGroups[normBillNum].billIds.push(bill.id || `idx-${idx}`);
      billNumberGroups[normBillNum].customerNames.push(customerName);
      billNumberGroups[normBillNum].dates.push(date);
    }
  });

  const duplicateBills: DuplicateBillInfo[] = Object.values(billNumberGroups)
    .filter((grp) => grp.billIds.length > 1)
    .map((grp) => ({
      billNumber: grp.originalNum,
      count: grp.billIds.length,
      billIds: grp.billIds,
      customerNames: Array.from(new Set(grp.customerNames)),
      dates: Array.from(new Set(grp.dates)),
    }));

  const duplicateParties: DuplicatePartyInfo[] = Object.entries(partyNameGroups)
    .filter(([, grp]) => grp.partyIds.length > 1)
    .map(([, grp]) => ({
      name: grp.names[0],
      count: grp.partyIds.length,
      partyIds: grp.partyIds,
      gstins: Array.from(new Set(grp.gstins)),
    }));

  const inventoryGroups: Record<string, { itemIds: string[]; categories: string[]; names: string }> = {};
  safeInventory.forEach((inv, idx) => {
    if (!inv || typeof inv !== 'object') return;
    const name = (inv.name || inv.itemName || inv.description || '').toString().trim();
    const category = inv.category || inv.bagType || inv.type || 'General';
    const normKey = `${name.toLowerCase()}||${category.toLowerCase()}`;

    if (name) {
      if (!inventoryGroups[normKey]) {
        inventoryGroups[normKey] = { itemIds: [], categories: [], names: name };
      }
      inventoryGroups[normKey].itemIds.push(inv.id || `inv-${idx}`);
      inventoryGroups[normKey].categories.push(category);
    }
  });

  const duplicateInventory: DuplicateInventoryInfo[] = Object.values(inventoryGroups)
    .filter((grp) => grp.itemIds.length > 1)
    .map((grp) => ({
      name: grp.names,
      count: grp.itemIds.length,
      itemIds: grp.itemIds,
      categoryOrType: Array.from(new Set(grp.categories)),
    }));

  return {
    timestamp: new Date().toISOString(),
    totalBillsExamined: safeBills.length,
    totalPartiesExamined: safeParties.length,
    totalInventoryExamined: safeInventory.length,
    orphanBillsCount: orphanBills.length,
    orphanBills,
    duplicateBillsCount: duplicateBills.length,
    duplicateBills,
    duplicatePartiesCount: duplicateParties.length,
    duplicateParties,
    duplicateInventoryCount: duplicateInventory.length,
    duplicateInventory,
  };
}
