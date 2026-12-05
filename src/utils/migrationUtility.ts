import { Bill, Party, InventoryItem, Expense, DeliveryChallan, CreditDebitNote, RecurringBill, CatalogProduct } from '../types';

export const CURRENT_SCHEMA_VERSION = 'v2.4';
export const SCHEMA_VERSION_KEY = 'jainam_schema_version';
export const MIGRATION_HISTORY_KEY = 'jainam_migration_history';

export interface MigrationLog {
  timestamp: string;
  fromVersion: string;
  toVersion: string;
  billsMigrated: number;
  partiesMigrated: number;
  fieldsUpdated: string[];
  status: 'success' | 'warning' | 'error';
  details: string[];
}

/** Get currently stored schema version */
export function getSchemaVersion(): string {
  return localStorage.getItem(SCHEMA_VERSION_KEY) || 'v1.0';
}

/**
 * Non-Destructive Data Schema Migration Engine.
 * Safely transforms existing bills, parties, inventory, and settings into the latest software structure
 * WITHOUT deleting or dropping any user entries.
 */
export function runNonDestructiveMigration(): {
  success: boolean;
  log: MigrationLog;
  updatedCounts: { bills: number; parties: number; inventory: number };
} {
  const previousVersion = getSchemaVersion();
  const details: string[] = [];
  const fieldsUpdatedSet = new Set<string>();

  let billsMigratedCount = 0;
  let partiesMigratedCount = 0;
  let inventoryMigratedCount = 0;

  try {
    // 1. Migrate Bills
    const rawBills = localStorage.getItem('jainam_bills');
    if (rawBills) {
      const bills: Bill[] = JSON.parse(rawBills);
      const migratedBills = bills.map((b) => {
        let modified = false;

        // Ensure masterRefNo
        if (!b.masterRefNo && b.billNumber) {
          b.masterRefNo = b.billNumber;
          modified = true;
          fieldsUpdatedSet.add('masterRefNo');
        }

        // Ensure customerTaxType
        if (!b.customerTaxType) {
          b.customerTaxType = b.billNumber?.startsWith('EST') ? 'non_gst' : 'gst';
          modified = true;
          fieldsUpdatedSet.add('customerTaxType');
        }

        // Ensure manufacturerTaxType
        if (!b.manufacturerTaxType) {
          b.manufacturerTaxType = 'gst';
          modified = true;
          fieldsUpdatedSet.add('manufacturerTaxType');
        }

        // Ensure customerBalanceDue calculation
        const saleTotal = b.totalSaleAmount || 0;
        const paid = b.customerPaidAmount || 0;
        if (b.customerBalanceDue === undefined) {
          b.customerBalanceDue = Math.max(0, saleTotal - paid);
          modified = true;
          fieldsUpdatedSet.add('customerBalanceDue');
        }

        // Ensure manufacturerBalanceDue calculation
        const costTotal = b.totalCostAmount || 0;
        const mfgPaid = b.manufacturerPaidAmount || 0;
        if (b.manufacturerBalanceDue === undefined) {
          b.manufacturerBalanceDue = Math.max(0, costTotal - mfgPaid);
          modified = true;
          fieldsUpdatedSet.add('manufacturerBalanceDue');
        }

        // Ensure netProfit & profitMarginPercent
        if (b.netProfit === undefined) {
          b.netProfit = saleTotal - costTotal;
          modified = true;
          fieldsUpdatedSet.add('netProfit');
        }

        if (b.profitMarginPercent === undefined) {
          b.profitMarginPercent = saleTotal > 0 ? ((saleTotal - costTotal) / saleTotal) * 100 : 0;
          modified = true;
          fieldsUpdatedSet.add('profitMarginPercent');
        }

        // Ensure items array structure
        if (Array.isArray(b.items)) {
          b.items = b.items.map((item) => ({
            ...item,
            conversionFactor: item.conversionFactor || 1,
            buyUnit: (item.buyUnit || 'kg') as any,
            sellUnit: (item.sellUnit || 'pcs') as any,
          }));
        }

        if (modified) billsMigratedCount++;
        return b;
      });

      localStorage.setItem('jainam_bills', JSON.stringify(migratedBills));
      details.push(`Normalized ${migratedBills.length} existing bills (Updated fields: ${billsMigratedCount}).`);
    }

    // 2. Migrate Parties
    const rawParties = localStorage.getItem('jainam_parties');
    if (rawParties) {
      const parties: Party[] = JSON.parse(rawParties);
      const migratedParties = parties.map((p) => {
        let modified = false;

        if (!p.taxPreference) {
          p.taxPreference = p.gstin ? 'gst' : 'non_gst';
          modified = true;
          fieldsUpdatedSet.add('party.taxPreference');
        }

        if (p.openingBalance === undefined) {
          p.openingBalance = 0;
          modified = true;
          fieldsUpdatedSet.add('party.openingBalance');
        }

        if (modified) partiesMigratedCount++;
        return p;
      });

      localStorage.setItem('jainam_parties', JSON.stringify(migratedParties));
      details.push(`Normalized ${migratedParties.length} existing customer & manufacturer parties.`);
    }

    // 3. Migrate Inventory
    const rawInventory = localStorage.getItem('jainam_inventory');
    if (rawInventory) {
      const inventory: InventoryItem[] = JSON.parse(rawInventory);
      const migratedInv = inventory.map((inv) => {
        if (!inv.minAlertThreshold) inv.minAlertThreshold = 500;
        inventoryMigratedCount++;
        return inv;
      });
      localStorage.setItem('jainam_inventory', JSON.stringify(migratedInv));
      details.push(`Checked ${inventory.length} inventory stock catalog items.`);
    }

    // Update stored schema version
    localStorage.setItem(SCHEMA_VERSION_KEY, CURRENT_SCHEMA_VERSION);

    // Save Migration Log
    const log: MigrationLog = {
      timestamp: new Date().toISOString(),
      fromVersion: previousVersion,
      toVersion: CURRENT_SCHEMA_VERSION,
      billsMigrated: billsMigratedCount,
      partiesMigrated: partiesMigratedCount,
      fieldsUpdated: Array.from(fieldsUpdatedSet),
      status: 'success',
      details,
    };

    saveMigrationLog(log);

    return {
      success: true,
      log,
      updatedCounts: {
        bills: billsMigratedCount,
        parties: partiesMigratedCount,
        inventory: inventoryMigratedCount,
      },
    };
  } catch (error: any) {
    console.error('Migration failed:', error);
    const errLog: MigrationLog = {
      timestamp: new Date().toISOString(),
      fromVersion: previousVersion,
      toVersion: CURRENT_SCHEMA_VERSION,
      billsMigrated: 0,
      partiesMigrated: 0,
      fieldsUpdated: [],
      status: 'error',
      details: [`Migration error: ${error?.message || String(error)}`],
    };
    saveMigrationLog(errLog);

    return {
      success: false,
      log: errLog,
      updatedCounts: { bills: 0, parties: 0, inventory: 0 },
    };
  }
}

function saveMigrationLog(log: MigrationLog) {
  try {
    const existingRaw = localStorage.getItem(MIGRATION_HISTORY_KEY);
    const history: MigrationLog[] = existingRaw ? JSON.parse(existingRaw) : [];
    history.unshift(log);
    // Keep last 10 logs
    localStorage.setItem(MIGRATION_HISTORY_KEY, JSON.stringify(history.slice(0, 10)));
  } catch (e) {
    console.error('Error saving migration log', e);
  }
}

export function getMigrationHistory(): MigrationLog[] {
  try {
    const raw = localStorage.getItem(MIGRATION_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}
