import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldAlert,
  Sliders,
  Bot,
  Laptop,
  HardDrive,
  CheckCircle2,
  X,
  Lock,
  Unlock,
  RefreshCw,
  Download,
  Upload,
  Cpu,
  Smartphone,
  Globe,
  Radio,
  Sparkles,
  KeyRound,
  FileCheck,
  AlertTriangle,
  Activity,
  Database,
  Wrench,
  ShieldCheck,
  XCircle,
  FileText,
  UserX,
  Copy,
  Layers,
  Users,
  Shield,
  Trash2,
  RotateCcw,
  Eye,
  Check,
} from 'lucide-react';
import { getSystemConfig, saveSystemConfig, SystemConfigFlags, getBackupSnapshots, downloadSystemBackupJson, BackupSnapshot } from '../utils/dbEngine';
import { JainamErpLogo } from './JainamErpLogo';
import { getAuditLogs, recordAuditLog, AuditLogEntry, exportAuditLogsToCSV } from '../utils/auditLogger';
import { AIEmployee, DEFAULT_AI_EMPLOYEES } from '../utils/aiEmployeeEngine';
import { runStorageDiagnostics, repairStorageData, DiagnosticResult, KeyStat, formatBytes, getDatabaseIntegrityReport, DatabaseIntegrityReport } from '../utils/storageDiagnostics';
import { AdminActivityLog } from './AdminActivityLog';
import { AdminAccountSecurity } from './AdminAccountSecurity';
import { AdminPermissionMatrix } from './AdminPermissionMatrix';
import { AdminAiAgentDashboard } from './AdminAiAgentDashboard';
import { triggerDesktopBuildKitDownload } from '../utils/DesktopInstallManager';
import { AdminLockModal, getStoredAdminPin, isAdminLockSessionActive, clearAdminLockSession } from './AdminLockModal';
import {
  UserRole,
  ALL_APP_MODULES,
  AppPermissionModule,
  PermissionLevel,
  getAllRoles,
  saveAllRoles,
  getActiveRoleId,
  setActiveRoleId,
  DEFAULT_ROLES,
} from '../utils/rbacEngine';

interface AdminControlHubProps {
  isOpen: boolean;
  onClose: () => void;
  aiEmployees?: AIEmployee[];
  onToggleAiEmployee?: (id: string, active: boolean) => void;
  fullStateData?: any;
  onRestoreStateData?: (restoredData: any) => void;
}

export const AdminControlHub: React.FC<AdminControlHubProps> = ({
  isOpen,
  onClose,
  aiEmployees = DEFAULT_AI_EMPLOYEES,
  onToggleAiEmployee,
  fullStateData,
  onRestoreStateData,
}) => {
  const [activeTab, setActiveTab] = useState<
    'governance' | 'ai_workers' | 'rbac' | 'account_security' | 'sessions' | 'backups' | 'data_health' | 'audit_logs'
  >('governance');

  const [masterPassword, setMasterPassword] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  // Secondary Admin Lock Modal State
  const [adminLockModal, setAdminLockModal] = useState<{
    isOpen: boolean;
    actionTitle: string;
    actionDescription?: string;
    severity: 'warning' | 'critical';
    onAuthorized?: () => void;
  }>({
    isOpen: false,
    actionTitle: '',
    severity: 'critical',
  });

  // Config Flags State
  const [config, setConfig] = useState<SystemConfigFlags>(getSystemConfig());

  // Snapshot History & Diagnostic State
  const [snapshots, setSnapshots] = useState<BackupSnapshot[]>(getBackupSnapshots());
  const [diagnostic, setDiagnostic] = useState<DiagnosticResult | null>(null);
  const [integrityReport, setIntegrityReport] = useState<DatabaseIntegrityReport | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // RBAC Roles State
  const [roles, setRoles] = useState<UserRole[]>(getAllRoles());
  const [selectedRoleId, setSelectedRoleId] = useState<string>(getActiveRoleId());
  const [currentActiveRole, setCurrentActiveRole] = useState<string>(getActiveRoleId());

  useEffect(() => {
    if (isOpen) {
      setSnapshots(getBackupSnapshots());
      setConfig(getSystemConfig());
      setDiagnostic(runStorageDiagnostics());
      setIntegrityReport(getDatabaseIntegrityReport());
      const loadedRoles = getAllRoles();
      setRoles(loadedRoles);
      const activeId = getActiveRoleId();
      setSelectedRoleId(activeId);
      setCurrentActiveRole(activeId);
    }
  }, [isOpen]);

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3500);
  };

  const requireAdminLock = (
    actionTitle: string,
    actionDescription: string,
    severity: 'warning' | 'critical',
    onAuthorized: () => void
  ) => {
    // If active 5-minute session is alive, execute directly without re-prompting
    if (isAdminLockSessionActive()) {
      recordAuditLog(
        'ADMIN_LOCK_UNLOCKED',
        'Security',
        `Admin Action executed via active 5-minute unlocked session: ${actionTitle}`,
        undefined,
        { actionTitle, sessionBypass: true },
        'Super Admin (Session Active)',
        'info'
      );
      onAuthorized();
      return;
    }

    setAdminLockModal({
      isOpen: true,
      actionTitle,
      actionDescription,
      severity,
      onAuthorized,
    });
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (masterPassword === 'admin123' || masterPassword === 'jainam2026') {
      setIsUnlocked(true);
      setUnlockError('');
      setMasterPassword('');
      recordAuditLog(
        'ADMIN_LOCK_UNLOCKED',
        'Security',
        'Primary Master Root Password verified successfully.',
        undefined,
        undefined,
        'Super Admin',
        'info'
      );
    } else {
      setUnlockError('Invalid Master Password. Access Denied.');
    }
  };

  const handleToggleFlag = (key: keyof SystemConfigFlags) => {
    if (key === 'emergencyLockdown') {
      // Guard emergency lockdown with secondary PIN
      requireAdminLock(
        config.emergencyLockdown ? 'Deactivate Emergency Lockdown' : 'Activate Emergency Lockdown',
        'This affects non-admin users across the application immediately.',
        'critical',
        () => {
          const updated = { ...config, [key]: !config[key] };
          setConfig(updated);
          saveSystemConfig(updated);
          recordAuditLog(
            'SYSTEM_CONFIG',
            'Security',
            `Emergency Lockdown changed to: ${updated.emergencyLockdown ? 'ACTIVE' : 'INACTIVE'}`,
            undefined,
            { emergencyLockdown: updated.emergencyLockdown },
            'Super Admin',
            'critical'
          );
          showNotice('System configuration updated successfully.');
        }
      );
      return;
    }

    const updated = { ...config, [key]: !config[key] };
    setConfig(updated);
    saveSystemConfig(updated);
    recordAuditLog(
      'SYSTEM_CONFIG',
      'System',
      `Toggled flag ${String(key)}: ${updated[key]}`,
      undefined,
      { flag: key, value: updated[key] },
      'Super Admin',
      'info'
    );
    showNotice('System configuration updated successfully.');
  };

  const handleRunDiagnosticScan = () => {
    const res = runStorageDiagnostics();
    const rep = getDatabaseIntegrityReport();
    setDiagnostic(res);
    setIntegrityReport(rep);
    showNotice(`Diagnostic scan completed! Examined ${res.totalKeysExamined} keys.`);
  };

  const handleRepairData = () => {
    const { fixedKeys, issuesResolved } = repairStorageData();
    const updatedRes = runStorageDiagnostics();
    const rep = getDatabaseIntegrityReport();
    setDiagnostic(updatedRes);
    setIntegrityReport(rep);
    if (issuesResolved > 0) {
      recordAuditLog(
        'DATA_RESTORE',
        'System',
        `Auto-repair resolved ${issuesResolved} issues across keys: ${fixedKeys.join(', ')}`,
        undefined,
        { fixedKeys, issuesResolved },
        'Super Admin',
        'warning'
      );
      showNotice(`Auto-repair successful! Fixed ${issuesResolved} issues across keys: ${fixedKeys.join(', ')}.`);
    } else {
      showNotice('Data scan checked: No repairable corrupted keys found.');
    }
  };

  const handleFileRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    requireAdminLock(
      'Restore Database from JSON Snapshot File',
      `Restoring data from ${file.name} will merge or overwrite current records.`,
      'critical',
      () => {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const json = JSON.parse(event.target?.result as string);
            const payload = json.payload || json;
            if (onRestoreStateData) {
              onRestoreStateData(payload);
              recordAuditLog(
                'DATA_RESTORE',
                'System',
                `Restored database from external JSON file (${file.name})`,
                undefined,
                { filename: file.name },
                'Super Admin (PIN Verified)',
                'critical'
              );
              showNotice('System state restored successfully from backup snapshot!');
            }
          } catch {
            alert('Invalid JSON backup file format.');
          }
        };
        reader.readAsText(file);
      }
    );
  };

  const handleRestoreSnapshot = (snap: BackupSnapshot) => {
    requireAdminLock(
      `Restore Automated Snapshot (${snap.id})`,
      `Restoring snapshot from ${new Date(snap.timestamp).toLocaleString()} (${snap.recordCounts.bills} bills, ${snap.recordCounts.parties} parties).`,
      'critical',
      () => {
        if (onRestoreStateData && snap.payload) {
          onRestoreStateData(snap.payload);
          recordAuditLog(
            'DATA_RESTORE',
            'System',
            `Restored automated database snapshot ${snap.id}`,
            snap.id,
            { snapshotId: snap.id, timestamp: snap.timestamp },
            'Super Admin (PIN Verified)',
            'critical'
          );
          showNotice(`Restored snapshot ${snap.id} successfully!`);
        }
      }
    );
  };

  const handleFactoryResetData = () => {
    requireAdminLock(
      'Factory Reset & Purge All ERP Records',
      'WARNING: This will permanently wipe all local bills, parties, inventory, artworks, and customer ledgers.',
      'critical',
      () => {
        localStorage.clear();
        recordAuditLog(
          'FACTORY_RESET',
          'System',
          'Full factory data purge executed by administrator.',
          undefined,
          undefined,
          'Super Admin (PIN Verified)',
          'critical'
        );
        alert('All local data has been purged. Application will now reload in initial setup state.');
        window.location.reload();
      }
    );
  };

  // RBAC Permission change handlers
  const handleUpdatePermissionLevel = (
    module: AppPermissionModule,
    level: PermissionLevel
  ) => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id === selectedRoleId) {
          const currentPerm = r.permissions[module] || { level: 'none', allowDelete: false, allowExport: false };
          return {
            ...r,
            permissions: {
              ...r.permissions,
              [module]: { ...currentPerm, level },
            },
          };
        }
        return r;
      })
    );
  };

  const handleTogglePermissionFlag = (
    module: AppPermissionModule,
    flag: 'allowDelete' | 'allowExport'
  ) => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id === selectedRoleId) {
          const currentPerm = r.permissions[module] || { level: 'none', allowDelete: false, allowExport: false };
          return {
            ...r,
            permissions: {
              ...r.permissions,
              [module]: { ...currentPerm, [flag]: !currentPerm[flag] },
            },
          };
        }
        return r;
      })
    );
  };

  const handleSaveRoles = () => {
    saveAllRoles(roles);
    recordAuditLog(
      'ROLE_PERMISSIONS_UPDATED',
      'RBAC',
      `Updated permissions matrix for roles including ${selectedRoleId}.`,
      selectedRoleId,
      { selectedRoleId },
      'Super Admin',
      'warning'
    );
    showNotice('Role definitions & module permissions saved successfully!');
  };

  const handleActivateRoleSimulation = (roleId: string) => {
    setActiveRoleId(roleId);
    setCurrentActiveRole(roleId);
    recordAuditLog(
      'ROLE_PERMISSIONS_UPDATED',
      'RBAC',
      `Active session role switched to: ${roleId}`,
      roleId,
      { roleId },
      'Super Admin',
      'info'
    );
    showNotice(`Active application session switched to ${roleId}. Interface permissions now active!`);
  };

  const handleResetRolesToDefault = () => {
    requireAdminLock(
      'Reset All Roles to System Defaults',
      'This will overwrite customized module permissions for all user and AI employee profiles.',
      'warning',
      () => {
        setRoles(DEFAULT_ROLES);
        saveAllRoles(DEFAULT_ROLES);
        showNotice('Reset all role permissions to factory defaults.');
      }
    );
  };

  if (!isOpen) return null;

  const currentSelectedRole = roles.find((r) => r.id === selectedRoleId) || roles[0];

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 z-50 font-sans"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="bg-[#FAF8F5] rounded-2xl max-w-5xl w-full shadow-2xl overflow-hidden border border-[#DFD8CC] flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="bg-[#243333] text-white border-b border-[#C87D4B]/40 p-5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <JainamErpLogo size="md" theme="cube" />
              <div>
                <h3 className="font-extrabold text-base tracking-tight text-white flex items-center gap-2 flex-wrap">
                  <span>Master Admin Control & AI Orchestrator</span>
                  <span className="text-[10px] bg-[#C87D4B]/20 text-[#D48853] px-2 py-0.5 rounded-full font-mono border border-[#C87D4B]/40">
                    ROOT ACCESS
                  </span>
                  <span className="text-[10px] bg-[#1A2626] text-[#D8DCDD] px-2 py-0.5 rounded-full font-mono border border-[#D8DCDD]/20 flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5 text-[#C87D4B]" /> PIN PROTECTED
                  </span>
                </h3>
                <p className="text-xs text-[#D8DCDD]/80 mt-0.5">
                  Jainam ERP • By JCA Services — Central governance, AI worker triggers, RBAC & zero-loss backups
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-[#D8DCDD] hover:text-white rounded-xl hover:bg-[#1A2626] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Master Lock Overlay if not authenticated */}
          {!isUnlocked ? (
            <div className="p-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="p-4 bg-amber-50 rounded-2xl text-amber-600 border border-amber-200">
                <KeyRound className="w-10 h-10" />
              </div>
              <div>
                <h4 className="font-extrabold text-lg text-slate-900">Enter Master Root Password</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md">
                  Master Admin features control system-wide security, global feature flags, AI worker permissions, and database snapshot restores.
                </p>
              </div>

              <form onSubmit={handleUnlock} className="w-full max-w-xs space-y-3 pt-2">
                <input
                  type="password"
                  value={masterPassword}
                  onChange={(e) => setMasterPassword(e.target.value)}
                  placeholder="Enter Master Password (default: admin123)"
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 focus:border-indigo-600 focus:bg-white rounded-xl text-xs font-bold text-center outline-none"
                />
                {unlockError && <p className="text-xs font-bold text-rose-600">{unlockError}</p>}
                <button
                  type="submit"
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs cursor-pointer transition-all"
                >
                  Unlock Master Control Panel
                </button>
              </form>
            </div>
          ) : (
            <>
              {/* Tab Navigation */}
              <div className="bg-slate-100 px-5 pt-3 border-b border-slate-200 flex items-center justify-between shrink-0 overflow-x-auto">
                <div className="flex space-x-1 text-xs font-bold text-slate-600">
                  <button
                    type="button"
                    onClick={() => setActiveTab('governance')}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'governance'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <Sliders className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Governance</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('ai_workers')}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'ai_workers'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5 text-amber-500" />
                    <span>AI Agent Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('rbac')}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'rbac'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5 text-purple-600" />
                    <span>Permission Matrix</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('account_security')}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'account_security'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Account Security</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('sessions')}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'sessions'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5 text-emerald-500" />
                    <span>OTA & Sessions</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('backups')}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'backups'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <HardDrive className="w-3.5 h-3.5 text-blue-500" />
                    <span>Backups & Restore</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('data_health');
                      setDiagnostic(runStorageDiagnostics());
                    }}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'data_health'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <Activity className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Data Health</span>
                    {diagnostic && (diagnostic.errorCount > 0 || diagnostic.warningCount > 0) && (
                      <span className={`px-1.5 py-0.2 text-[10px] font-extrabold rounded-full ${
                        diagnostic.errorCount > 0 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                      }`}>
                        {diagnostic.errorCount + diagnostic.warningCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('audit_logs')}
                    className={`pb-2.5 px-3 pt-1.5 rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                      activeTab === 'audit_logs'
                        ? 'bg-white text-indigo-600 font-extrabold border-t-2 border-indigo-600 shadow-2xs'
                        : 'hover:text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5 text-purple-500" />
                    <span>Audit Logs</span>
                  </button>
                </div>

                <div className="pb-2 flex items-center gap-2 shrink-0 pl-2">
                  <button
                    type="button"
                    onClick={() => {
                      const success = exportAuditLogsToCSV();
                      if (success) {
                        showNotice('Exported audit activity log as CSV report successfully.');
                      } else {
                        showNotice('No activity logs found to export.');
                      }
                    }}
                    className="px-2.5 py-1 text-[11px] font-bold text-slate-700 bg-white hover:bg-slate-200 border border-slate-300 rounded-lg flex items-center gap-1 transition-all shadow-2xs cursor-pointer"
                    title="Export complete activity log audit trail to CSV file"
                  >
                    <Download className="w-3 h-3 text-purple-600" />
                    <span>Export Activity Log</span>
                  </button>

                  <div className="text-[11px] font-mono text-emerald-700 font-bold flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>ONLINE</span>
                  </div>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-5 overflow-y-auto space-y-5 flex-1">
                {statusMessage && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{statusMessage}</span>
                  </div>
                )}

                {/* TAB 1: GOVERNANCE & FEATURE TOGGLES */}
                {activeTab === 'governance' && (
                  <div className="space-y-4">
                    <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                      Global Feature Flags & Security Rules
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* GST Module Toggle */}
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                        <div>
                          <span className="font-extrabold text-xs text-slate-900 block">GST Billing & Tax Calculation</span>
                          <span className="text-[11px] text-slate-500">Enable GSTR-1, GSTR-3B and official tax summaries</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleFlag('enableGstModule')}
                          className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                            config.enableGstModule ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white transition-transform ${
                              config.enableGstModule ? 'translate-x-6' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Non-GST Stealth Vault Toggle */}
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                        <div>
                          <span className="font-extrabold text-xs text-slate-900 block">Stealth Non-GST Vault</span>
                          <span className="text-[11px] text-slate-500">AES-256 local encrypted vault for cash records</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleFlag('enableNonGstVault')}
                          className={`w-12 h-6 rounded-full p-1 transition-colors cursor-pointer ${
                            config.enableNonGstVault ? 'bg-indigo-600' : 'bg-slate-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-white transition-transform ${
                              config.enableNonGstVault ? 'translate-x-6' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Emergency Lockdown Mode (Guarded by Admin PIN) */}
                      <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between col-span-1 md:col-span-2">
                        <div className="flex items-center gap-3">
                          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
                          <div>
                            <span className="font-extrabold text-xs text-rose-950 flex items-center gap-1.5">
                              <span>Emergency System Lockdown</span>
                              <span className="text-[10px] bg-rose-200 text-rose-900 px-1.5 py-0.2 rounded font-mono">🔒 PIN REQUIRED</span>
                            </span>
                            <span className="text-[11px] text-rose-800">
                              Locks financial views and restricts non-admin edits immediately
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleFlag('emergencyLockdown')}
                          className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all ${
                            config.emergencyLockdown
                              ? 'bg-rose-600 text-white'
                              : 'bg-white text-rose-900 border border-rose-300 hover:bg-rose-100'
                          }`}
                        >
                          {config.emergencyLockdown ? 'LOCKDOWN ACTIVE' : 'Activate Lockdown'}
                        </button>
                      </div>
                      {/* Desktop Standalone Installer Builder (.exe) */}
                      <div className="p-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl col-span-1 md:col-span-2 space-y-3 border border-slate-700 shadow-md">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="p-2.5 bg-amber-500/20 text-amber-400 rounded-xl border border-amber-500/30">
                              <Laptop className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold text-sm text-white">Desktop Windows .exe Installer Builder</span>
                                <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold rounded-md border border-emerald-500/30">
                                  Standalone Package Kit
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 mt-0.5">
                                Compiles the unified ERP & Admin Control Hub into a distributable desktop setup with automated scripts, InnoSetup script, and Electron main runner.
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              requireAdminLock(
                                'Compile and Download Desktop Installer Setup Kit',
                                'Generate and download the production build script bundle and installer manifests.',
                                'warning',
                                () => {
                                  triggerDesktopBuildKitDownload();
                                  showNotice('Downloaded JainamERP_Desktop_BuildKit containing build scripts, Electron runner, and NSIS installer config.');
                                  recordAuditLog(
                                    'SYSTEM_CONFIG',
                                    'System',
                                    'Administrator generated and downloaded Desktop Setup Build Kit (.exe bundle scripts)',
                                    undefined,
                                    undefined,
                                    'Super Admin',
                                    'info'
                                  );
                                }
                              );
                            }}
                            className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 shrink-0 border border-amber-300"
                          >
                            <Download className="w-4 h-4" />
                            <span>Build Setup (.exe Kit)</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: AI EMPLOYEES & AUTONOMOUS AGENT DASHBOARD */}
                {activeTab === 'ai_workers' && (
                  <AdminAiAgentDashboard
                    onRequireAdminLock={(actionTitle, onAuth) => {
                      requireAdminLock(actionTitle, 'Confirm administrative action with Master PIN.', 'warning', onAuth);
                    }}
                    showNotice={showNotice}
                  />
                )}

                {/* TAB 3: ROLES & PERMISSIONS MATRIX (RBAC / jainam_rbac_config) */}
                {activeTab === 'rbac' && (
                  <AdminPermissionMatrix
                    onRequireAdminLock={(actionTitle, onAuth) => {
                      requireAdminLock(actionTitle, 'Confirm administrative action with high-privilege PIN.', 'critical', onAuth);
                    }}
                    showNotice={showNotice}
                  />
                )}

                {/* TAB: ACCOUNT SECURITY & PIN GOVERNANCE */}
                {activeTab === 'account_security' && (
                  <AdminAccountSecurity
                    onRequireAdminLock={(actionTitle, onAuth) => {
                      requireAdminLock(actionTitle, 'Confirm administrative action with high-privilege PIN.', 'critical', onAuth);
                    }}
                    showNotice={showNotice}
                  />
                )}

                {/* TAB 4: OTA & SESSIONS */}
                {activeTab === 'sessions' && (
                  <div className="space-y-4">
                    <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                      Connected Devices & OTA License Status
                    </h4>

                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <div className="flex items-center gap-2">
                          <Laptop className="w-5 h-5 text-indigo-600" />
                          <div>
                            <span className="font-extrabold text-xs text-slate-900 block">Electron Desktop ERP (Current Device)</span>
                            <span className="text-[10px] text-slate-500 font-mono">v2.5.0 • Windows 11 / macOS</span>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                          Primary Node
                        </span>
                      </div>

                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <div className="flex items-center gap-2">
                          <Globe className="w-5 h-5 text-blue-600" />
                          <div>
                            <span className="font-extrabold text-xs text-slate-900 block">Cloud Web PWA Bridge</span>
                            <span className="text-[10px] text-slate-500 font-mono">Synced • Live Web Session</span>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200">
                          Online
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Smartphone className="w-5 h-5 text-emerald-600" />
                          <div>
                            <span className="font-extrabold text-xs text-slate-900 block">Mobile Field Manager App</span>
                            <span className="text-[10px] text-slate-500 font-mono">Android / iOS Companion</span>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-slate-500 bg-slate-200 px-2.5 py-1 rounded-md">
                          Ready to Connect
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: BACKUPS & SNAPSHOT RESTORE (Guarded by Admin Lock PIN) */}
                {activeTab === 'backups' && (
                  <div className="space-y-4">
                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                          Database Snapshots & Zero Data Loss Restore
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Download full JSON snapshots or restore previous backups directly (Guarded with Admin Lock PIN)
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer border border-slate-300 transition-colors">
                          <Upload className="w-3.5 h-3.5 text-slate-600" />
                          <span>Restore JSON (PIN)</span>
                          <input type="file" accept=".json" onChange={handleFileRestore} className="hidden" />
                        </label>

                        <button
                          type="button"
                          onClick={() => downloadSystemBackupJson(fullStateData)}
                          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export Full DB Snapshot</span>
                        </button>
                      </div>
                    </div>

                    {/* Snapshots Table */}
                    {snapshots.length === 0 ? (
                      <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                        No local automated snapshots stored yet. Daily snapshots are created automatically upon state saving.
                      </div>
                    ) : (
                      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200">
                            <tr>
                              <th className="p-2.5">Snapshot ID</th>
                              <th className="p-2.5">Timestamp</th>
                              <th className="p-2.5">Version</th>
                              <th className="p-2.5 text-right">Bills / Parties</th>
                              <th className="p-2.5 text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 font-medium">
                            {snapshots.map((snap) => (
                              <tr key={snap.id} className="hover:bg-slate-50">
                                <td className="p-2.5 font-mono text-indigo-700 font-bold">{snap.id}</td>
                                <td className="p-2.5 text-slate-600">{new Date(snap.timestamp).toLocaleString()}</td>
                                <td className="p-2.5 text-slate-500 font-mono">{snap.version}</td>
                                <td className="p-2.5 text-right font-bold text-slate-900">
                                  {snap.recordCounts.bills} bills • {snap.recordCounts.parties} parties
                                </td>
                                <td className="p-2.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreSnapshot(snap)}
                                    className="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-[11px] cursor-pointer flex items-center gap-1 mx-auto"
                                    title="Restore snapshot with Secondary PIN"
                                  >
                                    <Lock className="w-2.5 h-2.5" />
                                    <span>Restore</span>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Danger Zone: Factory Reset & Purge (PIN Guarded) */}
                    <div className="p-4 bg-rose-50/70 border border-rose-200 rounded-2xl space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <AlertTriangle className="w-5 h-5 text-rose-600" />
                          <div>
                            <span className="font-extrabold text-xs text-rose-950 block">Destructive Operations & Factory Reset</span>
                            <span className="text-[11px] text-rose-700">Requires high-privilege Admin Lock PIN authorization</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleFactoryResetData}
                          className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Factory Reset (Purge All Data)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 6: DATA HEALTH CHECK */}
                {activeTab === 'data_health' && (
                  <div className="space-y-5">
                    {/* Top Banner Controls */}
                    <div className="p-4 bg-[#FAF7F2] text-stone-900 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs border border-[#DFD8CC]">
                      <div className="flex items-center gap-3">
                        <div className="p-3 bg-emerald-500/10 text-emerald-800 rounded-xl border border-emerald-500/20">
                          <Activity className="w-6 h-6 text-emerald-700" />
                        </div>
                        <div>
                          <h4 className="font-extrabold text-sm text-stone-900 flex items-center gap-2">
                            <span>LocalStorage Health & Relational Diagnostics</span>
                            <span className="text-[10px] bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded-full font-mono">
                              JSON & Relational Integrity
                            </span>
                          </h4>
                          <p className="text-xs text-stone-600 mt-0.5">
                            Scans localStorage keys for malformed JSON, missing fields, and bill-inventory/party linkages
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                        <button
                          type="button"
                          onClick={handleRunDiagnosticScan}
                          className="px-3.5 py-2 bg-[#EFECE6] hover:bg-[#E5DFD5] text-stone-800 text-xs font-extrabold rounded-xl border border-[#DFD8CC] flex items-center gap-1.5 cursor-pointer transition-all shadow-2xs"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-amber-700" />
                          <span>Rescan Storage</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleRepairData}
                          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-all"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          <span>Auto-Repair & Fix Linkages</span>
                        </button>
                      </div>
                    </div>

                    {/* Summary Metric Cards */}
                    {diagnostic && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Overall Status</span>
                          <div className="mt-1.5 flex items-center gap-1.5 font-black text-sm">
                            {diagnostic.errorCount > 0 ? (
                              <span className="text-rose-600 flex items-center gap-1">
                                <XCircle className="w-4 h-4 shrink-0" />
                                <span>Errors Detected</span>
                              </span>
                            ) : diagnostic.warningCount > 0 ? (
                              <span className="text-amber-600 flex items-center gap-1">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>Warnings Found</span>
                              </span>
                            ) : (
                              <span className="text-emerald-600 flex items-center gap-1">
                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                <span>100% Healthy</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Keys Examined</span>
                          <div className="mt-1 font-mono font-black text-lg text-slate-900">
                            {diagnostic.totalKeysExamined} <span className="text-xs text-slate-400 font-sans font-normal">keys</span>
                          </div>
                        </div>

                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Errors / Warnings</span>
                          <div className="mt-1 font-mono font-black text-lg flex items-center gap-2">
                            <span className={diagnostic.errorCount > 0 ? 'text-rose-600 font-black' : 'text-slate-400'}>{diagnostic.errorCount} Err</span>
                            <span className="text-slate-300">•</span>
                            <span className={diagnostic.warningCount > 0 ? 'text-amber-600 font-black' : 'text-slate-400'}>{diagnostic.warningCount} Warn</span>
                          </div>
                        </div>

                        <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
                          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider block">Diagnostic Time</span>
                          <div className="mt-1 font-mono font-bold text-xs text-slate-700">
                            {new Date(diagnostic.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Detected Diagnostic Issues */}
                    {diagnostic && (
                      <div className="space-y-3">
                        <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-amber-500" />
                          <span>Diagnostic Findings & Integrity Report ({diagnostic.issues.length})</span>
                        </h4>

                        {diagnostic.issues.length === 0 ? (
                          <div className="p-6 bg-emerald-50/70 border border-emerald-200 rounded-2xl text-center space-y-1">
                            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                            <h5 className="font-extrabold text-sm text-emerald-950">No Corrupted JSON or Broken Linkages Found</h5>
                            <p className="text-xs text-emerald-800">
                              All scanned localStorage records parse cleanly with zero malformed JSON syntax errors or orphaned bill-inventory linkages.
                            </p>
                          </div>
                        ) : (
                          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                              {diagnostic.issues.map((issue, idx) => (
                                <div key={idx} className="p-3 hover:bg-slate-50/80 text-xs flex items-start gap-3 transition-colors">
                                  <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-extrabold shrink-0 mt-0.5 ${
                                    issue.severity === 'error'
                                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                                  }`}>
                                    {issue.severity.toUpperCase()}
                                  </span>

                                  <div className="space-y-0.5 flex-1 min-w-0">
                                    <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-slate-800">
                                      <span className="text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">{issue.key}</span>
                                      {issue.itemId && <span className="text-slate-400 font-normal">ID: {issue.itemId}</span>}
                                      {issue.itemIndex !== undefined && <span className="text-slate-400 font-normal">#Idx: {issue.itemIndex}</span>}
                                    </div>
                                    <p className="text-slate-700 text-xs font-medium leading-relaxed">{issue.message}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Database Integrity Report */}
                    {integrityReport && (
                      <div className="space-y-4 pt-3 border-t border-slate-200">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-2">
                            <Database className="w-4 h-4 text-indigo-600" />
                            <span>Database Integrity Report (Orphan Bills & Duplicates)</span>
                          </h4>
                          <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200">
                            Scanned: {integrityReport.totalBillsExamined} Bills • {integrityReport.totalPartiesExamined} Parties
                          </span>
                        </div>

                        {/* Orphan Bills Detailed List */}
                        <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
                          <div className="flex items-center justify-between">
                            <h5 className="text-xs font-extrabold text-slate-900 flex items-center gap-2">
                              <UserX className="w-4 h-4 text-amber-600" />
                              <span>Orphan Bills Detail ({integrityReport.orphanBillsCount})</span>
                            </h5>
                          </div>

                          {integrityReport.orphanBillsCount === 0 ? (
                            <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>Zero Orphan Bills — Every bill in the ledger is mapped to a valid customer record.</span>
                            </div>
                          ) : (
                            <div className="border border-slate-200 rounded-xl overflow-hidden">
                              <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-700 font-extrabold border-b border-slate-200">
                                  <tr>
                                    <th className="p-2.5">Bill No.</th>
                                    <th className="p-2.5">Customer Name</th>
                                    <th className="p-2.5">Date</th>
                                    <th className="p-2.5 text-right">Amount</th>
                                    <th className="p-2.5 text-center">Integrity Issue</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 font-medium">
                                  {integrityReport.orphanBills.map((orb) => (
                                    <tr key={orb.id} className="hover:bg-slate-50">
                                      <td className="p-2.5 font-mono font-bold text-indigo-700">{orb.billNumber}</td>
                                      <td className="p-2.5 font-bold text-slate-800">{orb.customerName}</td>
                                      <td className="p-2.5 font-mono text-slate-600">{orb.date}</td>
                                      <td className="p-2.5 font-mono font-bold text-right text-slate-900">₹{orb.totalAmount.toLocaleString('en-IN')}</td>
                                      <td className="p-2.5 text-center">
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                          orb.reason === 'missing_party_id'
                                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                                            : 'bg-rose-50 text-rose-800 border-rose-200'
                                        }`}>
                                          {orb.reason === 'missing_party_id' ? 'Missing Party ID' : `Unmatched Party ID (${orb.partyId})`}
                                        </span>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* TAB 7: SYSTEM ACTIVITY & AUDIT TRAIL (AdminActivityLog Component) */}
                {activeTab === 'audit_logs' && (
                  <AdminActivityLog
                    onRequireAdminLock={(actionTitle, onAuth) => {
                      requireAdminLock(actionTitle, 'Confirm administrative action with high-privilege PIN.', 'critical', onAuth);
                    }}
                    showNotice={showNotice}
                  />
                )}
              </div>
            </>
          )}

          {/* Footer */}
          <div className="p-4 bg-[#1A2626] border-t border-[#C87D4B]/30 flex items-center justify-between text-xs text-[#D8DCDD] font-medium shrink-0">
            <span>Jainam ERP • By JCA Services • Release v2.5.1 • Protected by Admin Lock</span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-[#C87D4B] hover:bg-[#D48853] text-white font-bold rounded-xl cursor-pointer"
            >
              Close
            </button>
          </div>
        </motion.div>
      </motion.div>

      {/* Admin Lock Modal */}
      <AdminLockModal
        isOpen={adminLockModal.isOpen}
        actionTitle={adminLockModal.actionTitle}
        actionDescription={adminLockModal.actionDescription}
        severity={adminLockModal.severity}
        onSuccess={(authorizedBy) => {
          setAdminLockModal((prev) => ({ ...prev, isOpen: false }));
          if (adminLockModal.onAuthorized) {
            adminLockModal.onAuthorized();
          }
        }}
        onCancel={() => {
          setAdminLockModal((prev) => ({ ...prev, isOpen: false }));
        }}
      />
    </>
  );
};
