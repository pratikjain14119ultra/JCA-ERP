import {
  Bill,
  Party,
  InventoryItem,
  InventoryMovement,
  Expense,
  FixedDeposit,
  DeliveryChallan,
  CreditDebitNote,
  RecurringBill,
} from '../types';

export const HIDDEN_SNAPSHOTS_KEY = 'jainam_auto_snapshots_v1';

export interface AppStateSnapshotData {
  bills: Bill[];
  parties: Party[];
  inventory?: InventoryItem[];
  inventoryMovements?: InventoryMovement[];
  expenses?: Expense[];
  fixedDeposits?: FixedDeposit[];
  deliveryChallans?: DeliveryChallan[];
  creditDebitNotes?: CreditDebitNote[];
  recurringBills?: RecurringBill[];
}

export interface DataSnapshot {
  id: string;
  timestamp: string;
  displayDate: string;
  triggerReason: string;
  counts: {
    bills: number;
    parties: number;
    inventory: number;
    expenses: number;
    deliveryChallans: number;
    creditDebitNotes: number;
  };
  data: AppStateSnapshotData;
}

/**
 * Fetch the last 5 auto-saved snapshots from the hidden browser storage key
 */
export function getAutoSnapshots(): DataSnapshot[] {
  try {
    const raw = localStorage.getItem(HIDDEN_SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, 5);
    }
  } catch (err) {
    console.error('Error reading auto snapshots from storage:', err);
  }
  return [];
}

/**
 * Save a new auto-snapshot to hidden storage (keeps at most 5 latest snapshots)
 */
export function saveAutoSnapshot(
  triggerReason: string,
  appData: AppStateSnapshotData
): DataSnapshot[] {
  try {
    const now = new Date();
    const displayDate = now.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });

    const snapshot: DataSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      timestamp: now.toISOString(),
      displayDate,
      triggerReason,
      counts: {
        bills: appData.bills?.length || 0,
        parties: appData.parties?.length || 0,
        inventory: appData.inventory?.length || 0,
        expenses: appData.expenses?.length || 0,
        deliveryChallans: appData.deliveryChallans?.length || 0,
        creditDebitNotes: appData.creditDebitNotes?.length || 0,
      },
      data: {
        bills: appData.bills || [],
        parties: appData.parties || [],
        inventory: appData.inventory || [],
        inventoryMovements: appData.inventoryMovements || [],
        expenses: appData.expenses || [],
        fixedDeposits: appData.fixedDeposits || [],
        deliveryChallans: appData.deliveryChallans || [],
        creditDebitNotes: appData.creditDebitNotes || [],
        recurringBills: appData.recurringBills || [],
      },
    };

    const existing = getAutoSnapshots();
    // Prepend new snapshot, maintain top 5
    const updated = [snapshot, ...existing].slice(0, 5);

    localStorage.setItem(HIDDEN_SNAPSHOTS_KEY, JSON.stringify(updated));
    return updated;
  } catch (err) {
    console.error('Error saving auto-snapshot:', err);
    return getAutoSnapshots();
  }
}

/**
 * Calculate human-readable file size for a snapshot
 */
export function getSnapshotFileSize(snap: DataSnapshot): string {
  try {
    const jsonStr = JSON.stringify(snap);
    const bytes = new Blob([jsonStr]).size;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  } catch {
    return '15.4 KB';
  }
}

/**
 * Delete a specific snapshot by ID
 */
export function deleteSnapshotById(id: string): DataSnapshot[] {
  try {
    const current = getAutoSnapshots();
    const filtered = current.filter((s) => s.id !== id);
    localStorage.setItem(HIDDEN_SNAPSHOTS_KEY, JSON.stringify(filtered));
    return filtered;
  } catch (err) {
    console.error('Error deleting snapshot:', err);
    return getAutoSnapshots();
  }
}

/**
 * Clear all auto snapshots from storage
 */
export function clearAutoSnapshots(): void {
  try {
    localStorage.removeItem(HIDDEN_SNAPSHOTS_KEY);
  } catch (err) {
    console.error('Error clearing auto snapshots:', err);
  }
}
