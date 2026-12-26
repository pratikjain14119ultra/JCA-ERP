import { saveAutoSnapshot } from './snapshotManager';
import { createBackupSnapshot } from './dbEngine';
import { CURRENT_APP_VERSION } from './VersionManager';

export const AUTO_BACKUP_ENABLED_KEY = 'jainam_auto_backup_enabled';
export const LAST_AUTO_BACKUP_TIME_KEY = 'jainam_last_auto_download_backup_timestamp';
export const AUTO_BACKUP_INTERVAL_HOURS_KEY = 'jainam_auto_backup_interval_hours';

export const DEFAULT_AUTO_BACKUP_INTERVAL_HOURS = 24; // 24 hours of active use

export interface AutoBackupConfig {
  enabled: boolean;
  intervalHours: number;
  lastBackupTimestamp: number | null;
}

export function getAutoBackupConfig(): AutoBackupConfig {
  if (typeof window === 'undefined') {
    return { enabled: true, intervalHours: DEFAULT_AUTO_BACKUP_INTERVAL_HOURS, lastBackupTimestamp: null };
  }

  const enabledRaw = localStorage.getItem(AUTO_BACKUP_ENABLED_KEY);
  const enabled = enabledRaw !== null ? JSON.parse(enabledRaw) : true;

  const intervalRaw = localStorage.getItem(AUTO_BACKUP_INTERVAL_HOURS_KEY);
  const intervalHours = intervalRaw ? parseInt(intervalRaw, 10) : DEFAULT_AUTO_BACKUP_INTERVAL_HOURS;

  const lastTimeRaw = localStorage.getItem(LAST_AUTO_BACKUP_TIME_KEY);
  const lastBackupTimestamp = lastTimeRaw ? parseInt(lastTimeRaw, 10) : null;

  return { enabled, intervalHours, lastBackupTimestamp };
}

export function saveAutoBackupConfig(enabled: boolean, intervalHours: number): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(AUTO_BACKUP_ENABLED_KEY, JSON.stringify(enabled));
  localStorage.setItem(AUTO_BACKUP_INTERVAL_HOURS_KEY, intervalHours.toString());
}

/**
 * Triggers browser-based download of JSON backup and updates local snapshots
 */
export function executeBackupDownload(appData: any, triggerType: '24h_auto' | 'manual' = '24h_auto'): string {
  const now = new Date();
  const timestampStr = now.toISOString();

  // Create full structured backup payload
  const backupPayload = {
    appName: 'Jainam ERP (JCA Services)',
    version: CURRENT_APP_VERSION,
    exportDate: timestampStr,
    backupType: triggerType === '24h_auto' ? 'Automated 24-Hour Snapshot' : 'Manual User Backup',
    bills: appData.bills || [],
    parties: appData.parties || [],
    inventory: appData.inventory || [],
    inventoryMovements: appData.inventoryMovements || [],
    expenses: appData.expenses || [],
    fixedDeposits: appData.fixedDeposits || [],
    deliveryChallans: appData.deliveryChallans || [],
    creditDebitNotes: appData.creditDebitNotes || [],
    recurringBills: appData.recurringBills || [],
    catalogProducts: appData.catalogProducts || [],
    startingBillSeq: appData.startingBillSeq || 1,
    billPrefix: appData.billPrefix || 'JP-2627-',
  };

  // 1. Save to local auto snapshot archive (3 latest)
  saveAutoSnapshot(
    triggerType === '24h_auto' ? '24-Hour Automated Browser Backup' : 'Manual Backup Download',
    {
      bills: appData.bills || [],
      parties: appData.parties || [],
      inventory: appData.inventory || [],
      inventoryMovements: appData.inventoryMovements || [],
      expenses: appData.expenses || [],
      fixedDeposits: appData.fixedDeposits || [],
      deliveryChallans: appData.deliveryChallans || [],
      creditDebitNotes: appData.creditDebitNotes || [],
      recurringBills: appData.recurringBills || [],
    }
  );

  // 2. Save snapshot into IndexedDB/Local archive
  createBackupSnapshot(backupPayload);

  const dateStr = now.toISOString().split('T')[0];
  const filename = `JAINAM_ERP_AUTO_BACKUP_${dateStr}.json`;

  // 3. Persist silent snapshot metadata into jainam_auto_snapshots_v1
  try {
    const rawSnapshots = localStorage.getItem('jainam_auto_snapshots_v1');
    const existing = rawSnapshots ? JSON.parse(rawSnapshots) : [];
    const list = Array.isArray(existing) ? existing : [];
    const next = [
      {
        id: `snap-${Date.now()}`,
        filename,
        createdAt: timestampStr,
        triggerType,
        counts: {
          bills: backupPayload.bills.length,
          parties: backupPayload.parties.length,
          inventory: backupPayload.inventory.length,
          expenses: backupPayload.expenses.length,
        },
        payload: backupPayload,
      },
      ...list,
    ].slice(0, 5);
    localStorage.setItem('jainam_auto_snapshots_v1', JSON.stringify(next));
  } catch {
    // Ignore localStorage quota limits for large snapshots
  }

  // 4. Only trigger a browser file download when the user explicitly requests a manual download
  if (triggerType === 'manual' && typeof document !== 'undefined') {
    const jsonStr = JSON.stringify(backupPayload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const downloadLink = document.createElement('a');
    downloadLink.href = url;
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(url);
  }

  // 5. Update last auto backup timestamp
  if (typeof window !== 'undefined') {
    localStorage.setItem(LAST_AUTO_BACKUP_TIME_KEY, Date.now().toString());
  }

  return filename;
}

/**
 * Checks if 24 hours of active use have elapsed since last backup, and triggers download if due.
 */
export function checkAndTriggerAutoBackup(
  appData: any,
  onTriggered?: (filename: string) => void
): boolean {
  if (typeof window === 'undefined') return false;

  const config = getAutoBackupConfig();
  if (!config.enabled) return false;

  const now = Date.now();

  // If no previous backup timestamp recorded, set initial baseline to now so backup triggers after 24 hours
  if (!config.lastBackupTimestamp) {
    localStorage.setItem(LAST_AUTO_BACKUP_TIME_KEY, now.toString());
    return false;
  }

  const intervalMs = config.intervalHours * 60 * 60 * 1000; // 24 hours in ms
  const elapsedMs = now - config.lastBackupTimestamp;

  if (elapsedMs >= intervalMs) {
    const filename = executeBackupDownload(appData, '24h_auto');
    if (onTriggered) {
      onTriggered(filename);
    }
    return true;
  }

  return false;
}

/**
 * Helper to calculate time remaining until next auto backup download
 */
export function getTimeUntilNextBackup(): { hours: number; minutes: number; text: string; percentProgress: number } {
  const config = getAutoBackupConfig();
  const intervalMs = config.intervalHours * 60 * 60 * 1000;

  if (!config.lastBackupTimestamp) {
    return { hours: config.intervalHours, minutes: 0, text: 'In 24 hours', percentProgress: 0 };
  }

  const elapsedMs = Date.now() - config.lastBackupTimestamp;
  const remainingMs = Math.max(0, intervalMs - elapsedMs);

  const hours = Math.floor(remainingMs / (1000 * 60 * 60));
  const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));

  const percentProgress = Math.min(100, Math.max(0, Math.round((elapsedMs / intervalMs) * 100)));

  let text = '';
  if (remainingMs === 0) {
    text = 'Due Now';
  } else if (hours > 0) {
    text = `in ${hours}h ${minutes}m`;
  } else {
    text = `in ${minutes} mins`;
  }

  return { hours, minutes, text, percentProgress };
}

export interface DataHealthStatus {
  isHealthy: boolean; // true if auto-backup occurred within 24 hours
  isOverdue: boolean; // true if enabled and last backup > 24h or missing
  isDisabled: boolean; // true if auto-backup turned off
  lastBackupTimestamp: number | null;
  hoursSinceLastBackup: number | null;
  statusLabel: string;
  detailText: string;
}

/**
 * Calculates current Data Health Status based on auto backup history (<=24h is healthy)
 */
export function getDataHealthStatus(): DataHealthStatus {
  const config = getAutoBackupConfig();
  if (!config.enabled) {
    return {
      isHealthy: false,
      isOverdue: false,
      isDisabled: true,
      lastBackupTimestamp: config.lastBackupTimestamp,
      hoursSinceLastBackup: config.lastBackupTimestamp ? (Date.now() - config.lastBackupTimestamp) / (1000 * 60 * 60) : null,
      statusLabel: 'Auto-Backup Disabled',
      detailText: 'Auto-backup is disabled in settings',
    };
  }

  if (!config.lastBackupTimestamp) {
    return {
      isHealthy: false,
      isOverdue: true,
      isDisabled: false,
      lastBackupTimestamp: null,
      hoursSinceLastBackup: null,
      statusLabel: 'Backup Overdue',
      detailText: 'No auto-backup recorded yet',
    };
  }

  const elapsedMs = Date.now() - config.lastBackupTimestamp;
  const elapsedHours = elapsedMs / (1000 * 60 * 60);

  if (elapsedHours <= 24) {
    const hours = Math.floor(elapsedHours);
    const minutes = Math.floor((elapsedMs % (1000 * 60 * 60)) / (1000 * 60));
    const timeAgoStr = hours > 0 ? `${hours}h ${minutes}m ago` : `${minutes}m ago`;
    return {
      isHealthy: true,
      isOverdue: false,
      isDisabled: false,
      lastBackupTimestamp: config.lastBackupTimestamp,
      hoursSinceLastBackup: elapsedHours,
      statusLabel: 'Data Health OK',
      detailText: `Last backup: ${timeAgoStr}`,
    };
  } else {
    const hours = Math.floor(elapsedHours);
    return {
      isHealthy: false,
      isOverdue: true,
      isDisabled: false,
      lastBackupTimestamp: config.lastBackupTimestamp,
      hoursSinceLastBackup: elapsedHours,
      statusLabel: 'Backup Overdue (> 24h)',
      detailText: `Last backup was ${hours}h ago`,
    };
  }
}
