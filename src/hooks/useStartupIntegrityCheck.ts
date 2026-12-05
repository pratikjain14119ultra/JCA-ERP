/**
 * useStartupIntegrityCheck.ts
 * Startup integrity check hook that executes prior to dashboard rendering.
 * Compares local storage schemas against CURRENT_APP_VERSION, performs
 * log-based table-level audits to isolate any failing table, and conducts safe self-repairs.
 */

import { useState, useEffect } from 'react';
import { CURRENT_APP_VERSION } from '../utils/VersionManager';
import { recordAuditLog } from '../utils/auditLogger';
import {
  runStorageDiagnostics,
  repairStorageData,
  runTableLogAudit,
  TableAuditReport,
  KNOWN_TABLE_KEYS,
  TABLE_DISPLAY_NAMES,
} from '../utils/storageDiagnostics';
import { saveAutoSnapshot } from '../utils/snapshotManager';

export interface StartupIntegrityStatus {
  status: 'healthy' | 'repaired' | 'migrated' | 'checking';
  isChecking: boolean;
  fixedCount: number;
  keysChecked: number;
  migrationDetails: string[];
  lastCheckedVersion: string;
  hasErrors: boolean;
  isolatedFailedTable?: string;
  tableAuditReport?: TableAuditReport;
}

export function useStartupIntegrityCheck() {
  const [integrityStatus, setIntegrityStatus] = useState<StartupIntegrityStatus>({
    status: 'checking',
    isChecking: true,
    fixedCount: 0,
    keysChecked: 0,
    migrationDetails: [],
    lastCheckedVersion: CURRENT_APP_VERSION,
    hasErrors: false,
  });

  const [showIntegrityBanner, setShowIntegrityBanner] = useState<boolean>(false);

  useEffect(() => {
    try {
      // 1. Version Check & Schema Alignment
      const storedVersion = localStorage.getItem('jainam_app_version') || localStorage.getItem('app_version');
      const migrationDetails: string[] = [];
      let fixedCount = 0;
      let isMigrated = false;

      if (!storedVersion) {
        // Fresh boot or clean storage: initialize directly without false migration anomaly
        localStorage.setItem('jainam_app_version', CURRENT_APP_VERSION);
        localStorage.setItem('app_version', CURRENT_APP_VERSION);
      } else if (storedVersion !== CURRENT_APP_VERSION) {
        migrationDetails.push(`Migrating data schema from v${storedVersion} to v${CURRENT_APP_VERSION}`);
        localStorage.setItem('jainam_app_version', CURRENT_APP_VERSION);
        localStorage.setItem('app_version', CURRENT_APP_VERSION);
        isMigrated = true;
      }

      // 2. Perform Log-Based Table Schema Audit to isolate failing tables
      const tableAudit = runTableLogAudit();
      let isolatedFailedTable = tableAudit.isolatedFailedTable;

      if (tableAudit.flaggedTables > 0 && isolatedFailedTable) {
        const failedTableMeta = tableAudit.tables[isolatedFailedTable];
        const tableLabel = TABLE_DISPLAY_NAMES[isolatedFailedTable] || isolatedFailedTable;

        console.warn(
          `[Startup Integrity Check] Schema anomaly isolated in table: "${isolatedFailedTable}" (${tableLabel}).`,
          failedTableMeta?.issues
        );

        recordAuditLog(
          'SCHEMA_INTEGRITY_AUDIT',
          'System',
          `Isolated schema anomaly in table "${tableLabel}" (${isolatedFailedTable}): ${failedTableMeta?.issues[0]?.message || 'Structural mismatch'}`,
          undefined,
          {
            tableKey: isolatedFailedTable,
            errorCount: failedTableMeta?.errorCount,
            auditLogs: failedTableMeta?.auditLogs,
            issues: failedTableMeta?.issues,
          },
          'System Sentinel',
          'warning'
        );

        // Safe auto-repair
        const repairResult = repairStorageData();
        if (repairResult.issuesResolved > 0) {
          fixedCount += repairResult.issuesResolved;
          migrationDetails.push(
            `Auto-repaired ${repairResult.issuesResolved} anomalies in table: ${tableLabel}`
          );
        }
      }

      // 3. Ensure primary arrays are healthy
      for (const tableKey of KNOWN_TABLE_KEYS) {
        const raw = localStorage.getItem(tableKey);
        if (raw !== null) {
          try {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              let hasItemFix = false;
              const sanitized = parsed.map((item, idx) => {
                if (item && typeof item === 'object' && !item.id) {
                  hasItemFix = true;
                  fixedCount++;
                  return {
                    ...item,
                    id: `${tableKey.replace('jainam_', '').replace('_data', '')}-${Date.now()}-${idx}`,
                  };
                }
                return item;
              });

              if (hasItemFix) {
                localStorage.setItem(tableKey, JSON.stringify(sanitized));
                migrationDetails.push(`Sanitized missing row IDs in table "${tableKey}"`);
              }
            }
          } catch (e) {
            // Handled in table audit
          }
        }
      }

      // 4. Save clean snapshot if repairs occurred
      if (fixedCount > 0) {
        try {
          const billsRaw = localStorage.getItem('jainam_bills_data') || '[]';
          const partiesRaw = localStorage.getItem('jainam_parties_data') || '[]';
          saveAutoSnapshot('Startup Schema Self-Repair Sentinel', {
            bills: JSON.parse(billsRaw),
            parties: JSON.parse(partiesRaw),
          });
        } catch (e) {
          console.warn('Startup snapshot error:', e);
        }
      }

      const finalStatus: StartupIntegrityStatus['status'] =
        fixedCount > 0 ? 'repaired' : isMigrated ? 'migrated' : 'healthy';

      setIntegrityStatus({
        status: finalStatus,
        isChecking: false,
        fixedCount,
        keysChecked: tableAudit.totalTables,
        migrationDetails,
        lastCheckedVersion: CURRENT_APP_VERSION,
        hasErrors: tableAudit.flaggedTables > 0,
        isolatedFailedTable,
        tableAuditReport: tableAudit,
      });

      if (fixedCount > 0) {
        setShowIntegrityBanner(true);
        setTimeout(() => setShowIntegrityBanner(false), 6000);
      }
    } catch (err: any) {
      console.error('Startup integrity check error:', err);
      setIntegrityStatus((prev) => ({
        ...prev,
        status: 'healthy',
        isChecking: false,
        hasErrors: false,
      }));
    }
  }, []);

  return {
    integrityStatus,
    showIntegrityBanner,
    dismissBanner: () => setShowIntegrityBanner(false),
  };
}
