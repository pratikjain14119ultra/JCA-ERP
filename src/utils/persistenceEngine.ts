/**
 * Local Disk Persistence Engine for Jainam ERP
 * Automatically synchronizes full application state (Bills, Parties, Inventory, Vault, Expenses, Bank)
 * directly to local disk (jainam_erp_db.json / Electron IPC) to prevent browser cache data loss.
 */

export interface ErpBackupState {
  bills: any[];
  parties: any[];
  inventoryItems?: any[];
  inventory?: any[];
  inventoryMovements?: any[];
  catalogProducts?: any[];
  expenses: any[];
  fixedDeposits?: any[];
  bankTransactions?: any[];
  deliveryChallans?: any[];
  creditDebitNotes?: any[];
  recurringBills?: any[];
  billPrefix?: string;
  nextBillSeq?: number;
  goLiveDate?: string;
  vaultPinHash?: string;
  nonGstBillsEncrypted?: string;
  lastSavedAt?: string;
}

// Load State from Local Disk (or Electron IPC, or LocalStorage)
export async function loadErpStateFromDisk(): Promise<Partial<ErpBackupState> | null> {
  // 1. Electron Native IPC
  if (typeof window !== 'undefined' && (window as any).electronAPI?.loadLocalDb) {
    try {
      const electronDb = await (window as any).electronAPI.loadLocalDb();
      if (electronDb && typeof electronDb === 'object') {
        return electronDb;
      }
    } catch (err) {
      console.warn('Electron IPC loadLocalDb warning:', err);
    }
  }

  // 2. Server API (/api/db)
  try {
    const res = await fetch('/api/db');
    if (res.ok) {
      const json = await res.json();
      if (json && json.success && json.data && typeof json.data === 'object') {
        return json.data;
      }
      if (json && typeof json === 'object' && Array.isArray(json.bills)) {
        return json;
      }
    }
  } catch (err) {
    console.warn('Server API /api/db fetch error:', err);
  }

  // 3. Fallback: Browser LocalStorage
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const savedBills = localStorage.getItem('jainam_bills_data') || localStorage.getItem('jainam_bills');
      const savedParties = localStorage.getItem('jainam_parties_data') || localStorage.getItem('jainam_parties');
      const savedInventory = localStorage.getItem('jainam_inventory_data') || localStorage.getItem('jainam_inventory');
      const savedPinHash = localStorage.getItem('jainam_nongst_pin_hash') || localStorage.getItem('jainam_nongst_pin');

      if (savedBills || savedParties || savedInventory) {
        return {
          bills: savedBills ? JSON.parse(savedBills) : [],
          parties: savedParties ? JSON.parse(savedParties) : [],
          inventoryItems: savedInventory ? JSON.parse(savedInventory) : [],
          inventory: savedInventory ? JSON.parse(savedInventory) : [],
          vaultPinHash: savedPinHash || undefined,
        };
      }
    } catch (err) {
      console.error('LocalStorage fallback load failed:', err);
    }
  }

  return null;
}

// Save State to Local Disk (Electron IPC or /api/db JSON + SQLite bridge)
export async function saveErpStateToDisk(state: ErpBackupState): Promise<{ success: boolean; message: string }> {
  const payload = {
    ...state,
    lastSavedAt: new Date().toISOString(),
  };

  let savedLocally = false;
  let message = 'Saved to browser cache';

  // 1. Electron Native IPC
  if (typeof window !== 'undefined' && (window as any).electronAPI?.saveLocalDb) {
    try {
      const res = await (window as any).electronAPI.saveLocalDb(payload);
      if (res && res.success) {
        savedLocally = true;
        message = 'Saved to Electron native disk storage (jainam_erp_db.json)';
      }
    } catch (err) {
      console.warn('Electron IPC saveLocalDb failed:', err);
    }
  }

  // 2. Server API (/api/db)
  if (!savedLocally) {
    try {
      const res = await fetch('/api/db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          savedLocally = true;
          message = 'Saved directly to local disk (jainam_erp_db.json)';
        }
      }
    } catch (err) {
      console.warn('Server API /api/db save failed:', err);
    }
  }

  return { success: savedLocally, message };
}
