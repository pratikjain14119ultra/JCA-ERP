/**
 * Audit Logger & System Activity Trail Engine
 * Tracks critical operations (deletions, bulk edits, data restorations, resets,
 * permission modifications, PIN updates, and vault access) with timestamps and user identifiers.
 */

export type AuditActionType =
  | 'CREATE_BILL'
  | 'UPDATE_BILL'
  | 'DELETE_BILL'
  | 'EMAIL_INVOICE'
  | 'BULK_DELETE_BILLS'
  | 'BULK_EDIT'
  | 'CREATE_PARTY'
  | 'UPDATE_PARTY'
  | 'DELETE_PARTY'
  | 'VAULT_ACCESS'
  | 'VAULT_PURGE'
  | 'BACKUP_CREATED'
  | 'DATA_RESTORE'
  | 'FACTORY_RESET'
  | 'SYSTEM_CONFIG'
  | 'ADMIN_LOCK_UNLOCKED'
  | 'ADMIN_LOCK_TRIGGERED'
  | 'ADMIN_PIN_CHANGED'
  | 'AI_WORKER_TOGGLED'
  | 'ROLE_PERMISSIONS_UPDATED'
  | 'SCHEMA_INTEGRITY_AUDIT'
  | 'DATA_RECONCILED';

export type AuditEntityType =
  | 'Bill'
  | 'Party'
  | 'Inventory'
  | 'Artwork'
  | 'Vault'
  | 'System'
  | 'Security'
  | 'AI_Worker'
  | 'RBAC';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: AuditActionType;
  entityType: AuditEntityType;
  entityId?: string;
  description: string;
  performedBy: string;
  severity: 'info' | 'warning' | 'critical';
  metadata?: Record<string, any>;
}

const AUDIT_LOG_STORAGE_KEY = 'jainam_erp_audit_logs_v2';
const MAX_AUDIT_LOGS = 1000;

/**
 * Add a new audit log entry
 */
export function recordAuditLog(
  action: AuditActionType,
  entityType: AuditEntityType,
  description: string,
  entityId?: string,
  metadata?: Record<string, any>,
  performedBy: string = 'Super Admin',
  severity?: 'info' | 'warning' | 'critical'
): void {
  if (typeof window === 'undefined') return;

  // Auto-determine severity if not provided
  let computedSeverity: 'info' | 'warning' | 'critical' = severity || 'info';
  if (!severity) {
    if (action.includes('DELETE') || action.includes('RESET') || action.includes('PURGE')) {
      computedSeverity = 'critical';
    } else if (action.includes('RESTORE') || action.includes('PIN') || action.includes('CONFIG') || action.includes('BULK')) {
      computedSeverity = 'warning';
    }
  }

  const entry: AuditLogEntry = {
    id: 'LOG_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    timestamp: new Date().toISOString(),
    action,
    entityType,
    entityId,
    description,
    performedBy,
    severity: computedSeverity,
    metadata,
  };

  try {
    const raw = localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    const existingLogs: AuditLogEntry[] = raw ? JSON.parse(raw) : [];
    const updated = [entry, ...existingLogs].slice(0, MAX_AUDIT_LOGS);
    localStorage.setItem(AUDIT_LOG_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('audit_log_added', { detail: { entry } }));
  } catch (err) {
    console.warn('Failed to persist audit log:', err);
  }
}

/**
 * Retrieve all recorded audit logs
 */
export function getAuditLogs(): AuditLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(AUDIT_LOG_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
    // Check legacy key for migration
    const legacyRaw = localStorage.getItem('jainam_erp_audit_logs_v1');
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw);
      return Array.isArray(parsed) ? parsed : [];
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Export all recorded audit logs as a downloadable CSV report
 */
export function exportAuditLogsToCSV(customLogs?: AuditLogEntry[]): boolean {
  if (typeof window === 'undefined') return false;
  const logsToExport = customLogs || getAuditLogs();
  if (logsToExport.length === 0) return false;

  const headers = ['Log ID', 'Timestamp (ISO)', 'Action Type', 'Entity Type', 'Entity ID', 'Description', 'Performed By', 'Severity Level'];
  const rows = logsToExport.map((l) => [
    `"${l.id}"`,
    `"${l.timestamp}"`,
    `"${l.action}"`,
    `"${l.entityType}"`,
    `"${l.entityId || ''}"`,
    `"${(l.description || '').replace(/"/g, '""')}"`,
    `"${l.performedBy}"`,
    `"${l.severity}"`,
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `jainam_activity_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}

/**
 * Clear audit logs (Requires secondary PIN authorization)
 */
export function clearAuditLogs(authorizedBy: string = 'Super Admin'): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(AUDIT_LOG_STORAGE_KEY);
    localStorage.removeItem('jainam_erp_audit_logs_v1');
    // Keep a fresh trace indicating logs were reset
    recordAuditLog(
      'SYSTEM_CONFIG',
      'Security',
      'Audit log trail was cleared by authorized administrator.',
      undefined,
      { clearedAt: new Date().toISOString() },
      authorizedBy,
      'warning'
    );
  } catch (err) {
    console.error('Failed to clear audit logs:', err);
  }
}
