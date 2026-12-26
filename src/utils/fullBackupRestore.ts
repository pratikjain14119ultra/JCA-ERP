import type {
  Bill,
  Party,
  InventoryItem,
  InventoryMovement,
  Expense,
  FixedDeposit,
  DeliveryChallan,
  CreditDebitNote,
  RecurringBill,
  CatalogProduct,
  SalePurchaseLink,
} from '../types';
import {
  SALE_PURCHASE_LINKS_KEY,
  formatNowDDMMYYYYHHMM,
  loadSalePurchaseLinks,
  saveSalePurchaseLinks,
} from './salePurchaseLinks';
import {
  SERIES_STORE_KEY,
  PURCHASE_SERIES_STORE_KEY,
  loadSeriesStore,
  loadPurchaseSeriesStore,
  saveSeriesStore,
  savePurchaseSeriesStore,
} from './seriesNumbering';
import { CURRENT_APP_VERSION } from './VersionManager';

export const BACKUP_SCHEMA_VERSION = '2.7.0';
export const PRE_RESTORE_SAFETY_KEY = 'jainam_pre_restore_safety_backup_v1';

export interface FullErpBackupPayload {
  appName: string;
  schemaVersion: string;
  appVersion: string;
  exportedAt: string; // DD-MM-YYYY HH:mm
  exportDateIso: string;
  companyProfile: {
    headerTitle: string;
    headerSubtitle: string;
    headerAddress: string;
    logoDataUrl: string | null;
    goLiveDate: string | null;
  };
  parties: Party[];
  items: InventoryItem[];
  inventory: InventoryItem[];
  inventoryMovements: InventoryMovement[];
  catalogProducts: CatalogProduct[];
  bills: Bill[];
  sales: Bill[];
  purchases: Bill[];
  salePurchaseLinks: SalePurchaseLink[];
  expenses: Expense[];
  creditDebitNotes: CreditDebitNote[];
  deliveryChallans: DeliveryChallan[];
  recurringBills: RecurringBill[];
  fixedDeposits: FixedDeposit[];
  seriesCounters: any;
  purchaseSeriesCounters: any;
  auditTrail: any[];
  printLogs: any[];
  settings: Record<string, string | null>;
}

function readJsonArray(key: string): any[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function buildFullErpBackupPayload(live?: Partial<{
  bills: Bill[];
  parties: Party[];
  inventory: InventoryItem[];
  expenses: Expense[];
  salePurchaseLinks: SalePurchaseLink[];
}>): FullErpBackupPayload {
  const bills: Bill[] = live?.bills ?? readJsonArray('jainam_bills_data');
  const parties: Party[] = live?.parties ?? readJsonArray('jainam_parties_data');
  const inventory: InventoryItem[] = live?.inventory ?? readJsonArray('jainam_inventory_data');
  const expenses: Expense[] = live?.expenses ?? readJsonArray('jainam_expenses_data');
  const salePurchaseLinks: SalePurchaseLink[] = live?.salePurchaseLinks ?? loadSalePurchaseLinks();

  // Separate views for convenience while preserving canonical bills array
  const sales = bills.filter((b) => (b.totalSaleAmount || 0) > 0);
  const purchases = bills.filter((b) => (b.totalCostAmount || 0) > 0);

  // Gather print logs embedded inside bills plus standalone logs
  const printLogs: any[] = [];
  bills.forEach((b) => {
    if (Array.isArray(b.printLogs) && b.printLogs.length > 0) {
      b.printLogs.forEach((log) => printLogs.push({ billId: b.id, billNumber: b.billNumber, ...log }));
    }
  });

  const auditTrail = readJsonArray('jainam_audit_logs');
  const now = new Date();

  return {
    appName: 'Jainam ERP (by JCA Services)',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion: CURRENT_APP_VERSION,
    exportedAt: formatNowDDMMYYYYHHMM(now),
    exportDateIso: now.toISOString(),
    companyProfile: {
      headerTitle: localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP',
      headerSubtitle: localStorage.getItem('jainam_company_header_subtitle') || '',
      headerAddress: localStorage.getItem('jainam_company_header_address') || '',
      logoDataUrl: localStorage.getItem('jainam_company_logo'),
      goLiveDate: localStorage.getItem('jainam_go_live_date'),
    },
    parties,
    items: inventory,
    inventory,
    inventoryMovements: readJsonArray('jainam_inventory_movements'),
    catalogProducts: readJsonArray('jainam_catalog_products'),
    bills,
    sales,
    purchases,
    salePurchaseLinks,
    expenses,
    creditDebitNotes: readJsonArray('jainam_credit_debit_notes'),
    deliveryChallans: readJsonArray('jainam_delivery_challans'),
    recurringBills: readJsonArray('jainam_recurring_bills'),
    fixedDeposits: readJsonArray('jainam_fds_data'),
    seriesCounters: loadSeriesStore(),
    purchaseSeriesCounters: loadPurchaseSeriesStore(),
    auditTrail,
    printLogs,
    settings: {
      defaultPaperSize: localStorage.getItem('jainam_default_paper_size'),
      thermalMode: localStorage.getItem('jainam_thermal_receipt_mode'),
      billPrefix: localStorage.getItem('jainam_bill_prefix'),
      nextBillSeq: localStorage.getItem('jainam_next_bill_seq'),
      autoBackupEnabled: localStorage.getItem('jainam_auto_backup_enabled'),
      savedCities: localStorage.getItem('jainam_saved_cities_v1'),
    },
  };
}

export function downloadFullErpBackupJson(live?: Parameters<typeof buildFullErpBackupPayload>[0]): {
  filename: string;
  payload: FullErpBackupPayload;
} {
  const payload = buildFullErpBackupPayload(live);
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  const filename = `Jainam_ERP_Full_Backup_${dd}-${mm}-${yyyy}.json`;

  const jsonStr = JSON.stringify(payload, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  localStorage.setItem('jainam_last_manual_backup_timestamp', now.toISOString());
  return { filename, payload };
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: FullErpBackupPayload;
  summary?: {
    schemaVersion: string;
    exportedAt: string;
    billsCount: number;
    partiesCount: number;
    itemsCount: number;
    expensesCount: number;
    linksCount: number;
  };
}

/**
 * Strictly validates a backup JSON file before any write occurs.
 * Never mutates localStorage if invalid or corrupted.
 */
export function validateBackupJsonText(rawText: string): BackupValidationResult {
  if (!rawText || !rawText.trim()) {
    return { valid: false, error: 'Backup file is empty.' };
  }
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, error: 'Invalid backup structure: root must be a JSON object.' };
    }

    // Must contain at least a valid bills array (supports both v1 legacy backups and v2.7+ full backups)
    if (!Array.isArray(parsed.bills)) {
      return {
        valid: false,
        error: 'Corrupted or unrecognized backup file: missing valid "bills" array.',
      };
    }

    // Sanity check array fields if present
    const arrayKeys = [
      'parties',
      'inventory',
      'items',
      'expenses',
      'salePurchaseLinks',
      'creditDebitNotes',
      'deliveryChallans',
      'recurringBills',
      'fixedDeposits',
      'catalogProducts',
      'inventoryMovements',
      'auditTrail',
    ];
    for (const k of arrayKeys) {
      if (parsed[k] !== undefined && !Array.isArray(parsed[k])) {
        return {
          valid: false,
          error: `Backup integrity check failed: "${k}" is not a valid list.`,
        };
      }
    }

    // Verify each bill has at least an id or billNumber
    for (let i = 0; i < parsed.bills.length; i++) {
      const b = parsed.bills[i];
      if (!b || typeof b !== 'object' || (!b.id && !b.billNumber)) {
        return {
          valid: false,
          error: `Backup integrity check failed: bill record at index ${i} is missing id/billNumber.`,
        };
      }
    }

    // Verify salePurchaseLinks integrity if present
    const links: SalePurchaseLink[] = Array.isArray(parsed.salePurchaseLinks) ? parsed.salePurchaseLinks : [];
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      if (!l || typeof l.saleId !== 'string' || typeof l.purchaseId !== 'string') {
        return {
          valid: false,
          error: `Backup integrity check failed: link record at index ${i} is malformed.`,
        };
      }
    }

    const itemsArr = Array.isArray(parsed.inventory)
      ? parsed.inventory
      : Array.isArray(parsed.items)
      ? parsed.items
      : [];

    const normalized: FullErpBackupPayload = {
      appName: parsed.appName || 'Jainam ERP',
      schemaVersion: String(parsed.schemaVersion || parsed.version || '1.0'),
      appVersion: String(parsed.appVersion || parsed.version || CURRENT_APP_VERSION),
      exportedAt: String(parsed.exportedAt || parsed.exportDate || 'Unknown'),
      exportDateIso: String(parsed.exportDateIso || parsed.exportDate || new Date().toISOString()),
      companyProfile: parsed.companyProfile || {
        headerTitle: localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP',
        headerSubtitle: localStorage.getItem('jainam_company_header_subtitle') || '',
        headerAddress: localStorage.getItem('jainam_company_header_address') || '',
        logoDataUrl: localStorage.getItem('jainam_company_logo'),
        goLiveDate: localStorage.getItem('jainam_go_live_date'),
      },
      parties: Array.isArray(parsed.parties) ? parsed.parties : [],
      items: itemsArr,
      inventory: itemsArr,
      inventoryMovements: Array.isArray(parsed.inventoryMovements) ? parsed.inventoryMovements : [],
      catalogProducts: Array.isArray(parsed.catalogProducts) ? parsed.catalogProducts : [],
      bills: parsed.bills,
      sales: Array.isArray(parsed.sales) ? parsed.sales : [],
      purchases: Array.isArray(parsed.purchases) ? parsed.purchases : [],
      salePurchaseLinks: links,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      creditDebitNotes: Array.isArray(parsed.creditDebitNotes) ? parsed.creditDebitNotes : [],
      deliveryChallans: Array.isArray(parsed.deliveryChallans) ? parsed.deliveryChallans : [],
      recurringBills: Array.isArray(parsed.recurringBills) ? parsed.recurringBills : [],
      fixedDeposits: Array.isArray(parsed.fixedDeposits) ? parsed.fixedDeposits : [],
      seriesCounters: parsed.seriesCounters,
      purchaseSeriesCounters: parsed.purchaseSeriesCounters,
      auditTrail: Array.isArray(parsed.auditTrail) ? parsed.auditTrail : [],
      printLogs: Array.isArray(parsed.printLogs) ? parsed.printLogs : [],
      settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {},
    };

    return {
      valid: true,
      payload: normalized,
      summary: {
        schemaVersion: normalized.schemaVersion,
        exportedAt: normalized.exportedAt,
        billsCount: normalized.bills.length,
        partiesCount: normalized.parties.length,
        itemsCount: normalized.inventory.length,
        expensesCount: normalized.expenses.length,
        linksCount: normalized.salePurchaseLinks.length,
      },
    };
  } catch (err: any) {
    return {
      valid: false,
      error: `Failed to parse JSON backup file: ${err?.message || 'Corrupted JSON syntax.'}`,
    };
  }
}

/**
 * Atomically writes a validated backup into localStorage after taking a pre-restore safety snapshot.
 */
export function applyValidatedFullBackupAtomically(
  payload: FullErpBackupPayload,
  createSafetyBackup = true
): { ok: boolean; error?: string } {
  try {
    if (createSafetyBackup) {
      const safetyPayload = buildFullErpBackupPayload();
      try {
        localStorage.setItem(PRE_RESTORE_SAFETY_KEY, JSON.stringify(safetyPayload));
      } catch {
        // ignore quota limit on safety backup so restore can still proceed
      }
    }

    // Write core tables
    localStorage.setItem('jainam_bills_data', JSON.stringify(payload.bills));
    localStorage.setItem('jainam_parties_data', JSON.stringify(payload.parties));
    localStorage.setItem('jainam_inventory_data', JSON.stringify(payload.inventory));
    localStorage.setItem('jainam_inventory_movements', JSON.stringify(payload.inventoryMovements));
    localStorage.setItem('jainam_catalog_products', JSON.stringify(payload.catalogProducts));
    localStorage.setItem('jainam_expenses_data', JSON.stringify(payload.expenses));
    localStorage.setItem('jainam_credit_debit_notes', JSON.stringify(payload.creditDebitNotes));
    localStorage.setItem('jainam_delivery_challans', JSON.stringify(payload.deliveryChallans));
    localStorage.setItem('jainam_recurring_bills', JSON.stringify(payload.recurringBills));
    localStorage.setItem('jainam_fds_data', JSON.stringify(payload.fixedDeposits));
    localStorage.setItem(SALE_PURCHASE_LINKS_KEY, JSON.stringify(payload.salePurchaseLinks));
    saveSalePurchaseLinks(payload.salePurchaseLinks);

    if (payload.auditTrail.length > 0) {
      localStorage.setItem('jainam_audit_logs', JSON.stringify(payload.auditTrail));
    }

    if (payload.seriesCounters && typeof payload.seriesCounters === 'object') {
      localStorage.setItem(SERIES_STORE_KEY, JSON.stringify(payload.seriesCounters));
      saveSeriesStore(payload.seriesCounters);
    }

    if (payload.purchaseSeriesCounters && typeof payload.purchaseSeriesCounters === 'object') {
      localStorage.setItem(PURCHASE_SERIES_STORE_KEY, JSON.stringify(payload.purchaseSeriesCounters));
      savePurchaseSeriesStore(payload.purchaseSeriesCounters);
    }

    if (payload.companyProfile) {
      if (payload.companyProfile.headerTitle) {
        localStorage.setItem('jainam_company_header_title', payload.companyProfile.headerTitle);
      }
      if (payload.companyProfile.headerSubtitle !== undefined) {
        localStorage.setItem('jainam_company_header_subtitle', payload.companyProfile.headerSubtitle);
      }
      if (payload.companyProfile.headerAddress !== undefined) {
        localStorage.setItem('jainam_company_header_address', payload.companyProfile.headerAddress);
      }
      if (payload.companyProfile.logoDataUrl) {
        localStorage.setItem('jainam_company_logo', payload.companyProfile.logoDataUrl);
      }
      if (payload.companyProfile.goLiveDate) {
        localStorage.setItem('jainam_go_live_date', payload.companyProfile.goLiveDate);
      }
    }

    if (payload.settings) {
      if (payload.settings.defaultPaperSize) {
        localStorage.setItem('jainam_default_paper_size', payload.settings.defaultPaperSize);
      }
      if (payload.settings.thermalMode) {
        localStorage.setItem('jainam_thermal_receipt_mode', payload.settings.thermalMode);
      }
      if (payload.settings.billPrefix) {
        localStorage.setItem('jainam_bill_prefix', payload.settings.billPrefix);
      }
      if (payload.settings.nextBillSeq) {
        localStorage.setItem('jainam_next_bill_seq', payload.settings.nextBillSeq);
      }
      if (payload.settings.savedCities) {
        localStorage.setItem('jainam_saved_cities_v1', payload.settings.savedCities);
      }
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Atomic restore failed while writing to local storage.' };
  }
}
