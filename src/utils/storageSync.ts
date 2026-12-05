/**
 * storageSync.ts
 * Enterprise Debounced LocalStorage Persistence & Concurrent Multi-Tab Conflict Resolver
 * Jainam ERP (by JCA Services)
 */

import { recordAuditLog } from './auditLogger';

// Unique identifier per browser tab session
const TAB_ID = (() => {
  if (typeof window === 'undefined') return 'server';
  let id = sessionStorage.getItem('jainam_tab_session_id');
  if (!id) {
    id = `tab-${Math.random().toString(36).substring(2, 9)}-${Date.now()}`;
    sessionStorage.setItem('jainam_tab_session_id', id);
  }
  return id;
})();

export interface StorageRevisionMeta {
  key: string;
  version: number;
  timestamp: number;
  tabId: string;
  itemCount?: number;
}

export interface StorageConflictEvent {
  key: string;
  localVersion: number;
  remoteVersion: number;
  resolvedAt: string;
  strategy: 'LWW_ENTITY_MERGE' | 'REMOTE_ADOPT' | 'LOCAL_PRESERVED';
  summary: string;
}

// In-memory queues for debouncing
const pendingTimers: Record<string, any> = {};
const pendingPayloads: Record<string, { data: any; taskName: string }> = {};
const activeWriteLocks = new Set<string>();

/**
 * Get the current storage revision registry
 */
export function getStorageRevisions(): Record<string, StorageRevisionMeta> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem('jainam_storage_revisions');
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

/**
 * Update the storage revision for a key
 */
function updateKeyRevision(key: string, itemCount?: number): StorageRevisionMeta {
  const revisions = getStorageRevisions();
  const current = revisions[key] || { key, version: 0, timestamp: 0, tabId: TAB_ID };
  const nextMeta: StorageRevisionMeta = {
    key,
    version: current.version + 1,
    timestamp: Date.now(),
    tabId: TAB_ID,
    itemCount,
  };
  revisions[key] = nextMeta;
  try {
    localStorage.setItem('jainam_storage_revisions', JSON.stringify(revisions));
  } catch (e) {
    console.warn('[StorageSync] Failed updating revisions meta:', e);
  }
  return nextMeta;
}

/**
 * Dispatches a UI notification event without spamming
 */
let lastNotificationTime = 0;
let notificationTimeout: any = null;

export function notifyStorageSynced(taskName?: string) {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  const timestamp = new Date().toISOString();

  // Update save timestamp
  try {
    localStorage.setItem('jainam_last_storage_save_time', timestamp);
  } catch (e) {}

  // Throttle rapid consecutive UI notification events to 250ms
  if (now - lastNotificationTime < 250) {
    if (notificationTimeout) clearTimeout(notificationTimeout);
    notificationTimeout = setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent('jainam_storage_synced', {
          detail: { timestamp, taskName: taskName || 'LocalStorage Auto-Saved' },
        })
      );
      lastNotificationTime = Date.now();
    }, 250);
    return;
  }

  lastNotificationTime = now;
  window.dispatchEvent(
    new CustomEvent('jainam_storage_synced', {
      detail: { timestamp, taskName: taskName || 'LocalStorage Auto-Saved' },
    })
  );
}

/**
 * Immediately flushes any pending debounced writes to localStorage.
 * Invoked on page unload or before critical data exports.
 */
export function flushAllPendingWrites() {
  if (typeof window === 'undefined') return;
  const keys = Object.keys(pendingPayloads);
  for (const key of keys) {
    if (pendingTimers[key]) {
      clearTimeout(pendingTimers[key]);
      delete pendingTimers[key];
    }
    const item = pendingPayloads[key];
    if (item) {
      try {
        activeWriteLocks.add(key);
        const serialized = JSON.stringify(item.data);
        localStorage.setItem(key, serialized);
        const count = Array.isArray(item.data) ? item.data.length : undefined;
        updateKeyRevision(key, count);
      } catch (err) {
        console.error(`[StorageSync] Error during emergency flush of "${key}":`, err);
      } finally {
        activeWriteLocks.delete(key);
      }
      delete pendingPayloads[key];
    }
  }
}

// Auto-register unload flush
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => flushAllPendingWrites());
  window.addEventListener('pagehide', () => flushAllPendingWrites());
}

/**
 * High-performance debounced write to localStorage with concurrency revisions.
 * @param key The localStorage key (e.g. 'jainam_bills_data')
 * @param data The state payload
 * @param taskName Label for notification / audit log
 * @param delayMs Debounce delay in milliseconds (default: 300ms)
 */
export function debouncedSaveToStorage(
  key: string,
  data: any,
  taskName: string,
  delayMs = 300
) {
  if (typeof window === 'undefined') return;

  // Stash in pending buffer
  pendingPayloads[key] = { data, taskName };

  if (pendingTimers[key]) {
    clearTimeout(pendingTimers[key]);
  }

  pendingTimers[key] = setTimeout(() => {
    delete pendingTimers[key];
    const payload = pendingPayloads[key];
    if (!payload) return;
    delete pendingPayloads[key];

    try {
      activeWriteLocks.add(key);
      const serialized = JSON.stringify(payload.data);
      localStorage.setItem(key, serialized);
      const count = Array.isArray(payload.data) ? payload.data.length : undefined;
      updateKeyRevision(key, count);
      notifyStorageSynced(payload.taskName);
    } catch (err: any) {
      console.error(`[StorageSync] Failed writing debounced key "${key}":`, err);
    } finally {
      setTimeout(() => activeWriteLocks.delete(key), 50);
    }
  }, delayMs);
}

/**
 * Reconciles array-based collections when concurrent updates occur across browser tabs
 * using Last-Write-Wins (LWW) entity-level resolution.
 */
export function reconcileConcurrentArray<T extends { id?: string; updatedAt?: string; createdAt?: string }>(
  localItems: T[],
  remoteItems: T[]
): { merged: T[]; conflictCount: number } {
  const mergedMap = new Map<string, T>();
  let conflictCount = 0;

  // Index local items
  localItems.forEach((item, idx) => {
    const id = item.id || `idx-${idx}`;
    mergedMap.set(id, item);
  });

  // Reconcile with remote items
  remoteItems.forEach((remoteItem, idx) => {
    const id = remoteItem.id || `idx-${idx}`;
    const localItem = mergedMap.get(id);

    if (!localItem) {
      // New item created in remote tab
      mergedMap.set(id, remoteItem);
    } else {
      // Same entity exists in both tabs: compare timestamps for Last-Write-Wins
      const localTime = new Date(localItem.updatedAt || localItem.createdAt || 0).getTime();
      const remoteTime = new Date(remoteItem.updatedAt || remoteItem.createdAt || 0).getTime();

      if (remoteTime > localTime) {
        mergedMap.set(id, remoteItem);
        conflictCount++;
      } else if (remoteTime === localTime) {
        // Equal timestamps or missing timestamps: prefer deeper/non-empty object properties
        mergedMap.set(id, { ...localItem, ...remoteItem });
      }
    }
  });

  return {
    merged: Array.from(mergedMap.values()),
    conflictCount,
  };
}

/**
 * Subscribes to browser 'storage' events for cross-tab coordination.
 * Ignores writes performed by this local tab.
 */
export function setupCrossTabSyncListener(
  handlers: {
    onBillsUpdate?: (bills: any[]) => void;
    onPartiesUpdate?: (parties: any[]) => void;
    onInventoryUpdate?: (inventory: any[]) => void;
    onGenericUpdate?: (key: string, data: any) => void;
    onConflict?: (conflict: StorageConflictEvent) => void;
  }
) {
  if (typeof window === 'undefined') return () => {};

  const handleStorageEvent = (e: StorageEvent) => {
    if (!e.key || !e.newValue || activeWriteLocks.has(e.key)) {
      return;
    }

    try {
      const parsedRemote = JSON.parse(e.newValue);
      const revisions = getStorageRevisions();
      const meta = revisions[e.key];

      // Ignore if update originated from our own tab
      if (meta && meta.tabId === TAB_ID) {
        return;
      }

      // Check if we have uncommitted pending writes to this same key in this tab
      const hasLocalPending = Boolean(pendingPayloads[e.key]);

      if (hasLocalPending && Array.isArray(parsedRemote)) {
        const localData = pendingPayloads[e.key].data;
        if (Array.isArray(localData)) {
          // Perform entity-level LWW reconciliation
          const { merged, conflictCount } = reconcileConcurrentArray(localData, parsedRemote);
          pendingPayloads[e.key].data = merged;

          const conflictEvt: StorageConflictEvent = {
            key: e.key,
            localVersion: meta ? meta.version : 1,
            remoteVersion: (meta ? meta.version : 1) + 1,
            resolvedAt: new Date().toISOString(),
            strategy: 'LWW_ENTITY_MERGE',
            summary: `Reconciled ${conflictCount} concurrent item updates in "${e.key}" across browser tabs.`,
          };

          if (handlers.onConflict) handlers.onConflict(conflictEvt);

          recordAuditLog(
            'DATA_RECONCILED',
            'System',
            `Auto-reconciled concurrent multi-tab edits for "${e.key}".`,
            undefined,
            conflictEvt,
            'Tab Coordinator',
            'info'
          );

          if (e.key === 'jainam_bills_data' && handlers.onBillsUpdate) handlers.onBillsUpdate(merged);
          if (e.key === 'jainam_parties_data' && handlers.onPartiesUpdate) handlers.onPartiesUpdate(merged);
          if (e.key === 'jainam_inventory_data' && handlers.onInventoryUpdate) handlers.onInventoryUpdate(merged);
          return;
        }
      }

      // No pending local edit: adopt remote changes directly
      if (e.key === 'jainam_bills_data' && handlers.onBillsUpdate && Array.isArray(parsedRemote)) {
        handlers.onBillsUpdate(parsedRemote);
      } else if (e.key === 'jainam_parties_data' && handlers.onPartiesUpdate && Array.isArray(parsedRemote)) {
        handlers.onPartiesUpdate(parsedRemote);
      } else if (e.key === 'jainam_inventory_data' && handlers.onInventoryUpdate && Array.isArray(parsedRemote)) {
        handlers.onInventoryUpdate(parsedRemote);
      } else if (handlers.onGenericUpdate) {
        handlers.onGenericUpdate(e.key, parsedRemote);
      }
    } catch (err) {
      console.warn(`[StorageSync] Error handling cross-tab storage event for "${e.key}":`, err);
    }
  };

  window.addEventListener('storage', handleStorageEvent);
  return () => window.removeEventListener('storage', handleStorageEvent);
}
