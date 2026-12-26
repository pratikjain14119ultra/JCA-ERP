import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Bill, Party, InventoryItem, Expense, SalePurchaseLink } from '../types';
import { ActiveSeriesTracker } from './bills/ActiveSeriesTracker';
import { JainamErpLogo } from './JainamErpLogo';
import { exportBillsToExcel, exportFullAppStateToCSV } from '../utils/excelParser';
import { CURRENT_APP_VERSION } from '../utils/VersionManager';
import {
  downloadFullErpBackupJson,
  validateBackupJsonText,
  applyValidatedFullBackupAtomically,
  type FullErpBackupPayload,
} from '../utils/fullBackupRestore';
import {
  getAutoBackupConfig,
  saveAutoBackupConfig,
  getTimeUntilNextBackup,
  executeBackupDownload,
} from '../utils/autoBackupEngine';
import {
  Download,
  Upload,
  Database,
  CheckCircle2,
  AlertCircle,
  X,
  FileSpreadsheet,
  FileText,
  Monitor,
  Hash,
  Save,
  RotateCcw,
  Trash2,
  Clock,
  ShieldCheck,
  Zap,
  RefreshCw,
  History,
  Eye,
  EyeOff,
  KeyRound,
  HardDrive,
  Sparkles,
  Printer,
  Bell,
  AlertTriangle,
  Wrench,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { getStoredGeminiApiKey, saveGeminiApiKey } from '../utils/billExtractorEngine';
import { usePrintSettings } from '../hooks/usePrintSettings';
import {
  getAutomatedOverdueRemindersEnabled,
  setAutomatedOverdueRemindersEnabled,
} from '../utils/reminderStorage';
import {
  getAutoSnapshots,
  saveAutoSnapshot,
  getSnapshotFileSize,
  DataSnapshot,
  deleteSnapshotById,
} from '../utils/snapshotManager';

interface Props {
  bills: Bill[];
  parties: Party[];
  inventory?: InventoryItem[];
  expenses?: Expense[];
  salePurchaseLinks?: SalePurchaseLink[];
  startingBillSeq: number;
  billPrefix: string;
  goLiveDate?: string;
  onUpdateBillSequence: (prefix: string, nextSeq: number) => void;
  onUpdateGoLiveDate?: (dateIso: string) => void;
  onRestoreBackup: (restoredBills: Bill[], restoredParties: Party[]) => void;
  onFullBackupRestored?: (payload: FullErpBackupPayload) => void;
  onOpenDataRecovery?: () => void;
  onResetAllData?: () => void;
  onClose: () => void;
}

export const BackupSettingsModal: React.FC<Props> = ({
  bills,
  parties,
  inventory = [],
  expenses = [],
  salePurchaseLinks = [],
  startingBillSeq,
  billPrefix,
  goLiveDate,
  onUpdateBillSequence,
  onUpdateGoLiveDate,
  onRestoreBackup,
  onFullBackupRestored,
  onOpenDataRecovery,
  onResetAllData,
  onClose,
}) => {
  const [prefixInput, setPrefixInput] = useState(billPrefix);
  const [seqInput, setSeqInput] = useState(startingBillSeq);
  const [goLiveDateInput, setGoLiveDateInput] = useState<string>(() => {
    if (goLiveDate && /^\d{4}-\d{2}-\d{2}$/.test(goLiveDate)) return goLiveDate;
    const saved = typeof window !== 'undefined' ? localStorage.getItem('jainam_go_live_date') : null;
    if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) return saved;
    return new Date().toISOString().split('T')[0];
  });
  const [seqSavedSuccess, setSeqSavedSuccess] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState<string>(() => getStoredGeminiApiKey());
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [geminiKeySaved, setGeminiKeySaved] = useState<'saved' | 'cleared' | null>(null);
  const [restoreLog, setRestoreLog] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const handleSaveGeminiKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveGeminiApiKey(geminiKeyInput);
    setGeminiKeySaved(geminiKeyInput.trim() ? 'saved' : 'cleared');
    setTimeout(() => setGeminiKeySaved(null), 3000);
  };

  const handleClearGeminiKey = () => {
    setGeminiKeyInput('');
    saveGeminiApiKey('');
    setGeminiKeySaved('cleared');
    setTimeout(() => setGeminiKeySaved(null), 3000);
  };

  // Global Default Printer & Paper Size Settings
  const { defaultPaperSize, setDefaultPaperSize, thermalReceiptMode, setThermalReceiptMode } = usePrintSettings();
  const [printSettingSavedMsg, setPrintSettingSavedMsg] = useState(false);

  const handleSelectPaperSize = (size: 'A4' | 'A5') => {
    setDefaultPaperSize(size);
    setPrintSettingSavedMsg(true);
    setTimeout(() => setPrintSettingSavedMsg(false), 3000);
  };

  const handleToggleThermalMode = (enabled: boolean) => {
    setThermalReceiptMode(enabled);
    setPrintSettingSavedMsg(true);
    setTimeout(() => setPrintSettingSavedMsg(false), 3000);
  };

  // Automated Overdue Payment Reminders State
  const [autoOverdueReminders, setAutoOverdueReminders] = useState<boolean>(() => getAutomatedOverdueRemindersEnabled());
  const [overdueSettingMsg, setOverdueSettingMsg] = useState<string | null>(null);

  const handleToggleAutoOverdueReminders = (enabled: boolean) => {
    setAutoOverdueReminders(enabled);
    setAutomatedOverdueRemindersEnabled(enabled);
    setOverdueSettingMsg(
      enabled
        ? '⚡ Automated Overdue Payment Reminders ENABLED! Scheduled task activated to highlight past-due bills.'
        : '⏸️ Automated Overdue Payment Reminders PAUSED.'
    );
    setTimeout(() => setOverdueSettingMsg(null), 4000);
  };

  // 24-Hour Auto-Backup State
  const [autoBackupConfig, setAutoBackupConfig] = useState(() => getAutoBackupConfig());
  const [nextBackupInfo, setNextBackupInfo] = useState(() => getTimeUntilNextBackup());
  const [autoBackupTriggeredMsg, setAutoBackupTriggeredMsg] = useState<string | null>(null);

  // Snapshot History (Last 5 Automated Snapshots)
  const [snapshots, setSnapshots] = useState<DataSnapshot[]>([]);
  const [inspectingSnapshot, setInspectingSnapshot] = useState<DataSnapshot | null>(null);

  // Diagnostic Tool State: Check for Errors & Fix References
  const [diagnosticResult, setDiagnosticResult] = useState<{
    totalBills: number;
    clean: boolean;
    orphanedBills: Array<{
      billId: string;
      billNumber: string;
      customerName: string;
      manufacturerName?: string;
      missingCustomer: boolean;
      missingManufacturer: boolean;
    }>;
  } | null>(null);
  const [fixSuccessMsg, setFixSuccessMsg] = useState<string | null>(null);

  const handleCheckForErrors = () => {
    const partyIdSet = new Set(parties.map((p) => p.id));
    const orphaned: Array<{
      billId: string;
      billNumber: string;
      customerName: string;
      manufacturerName?: string;
      missingCustomer: boolean;
      missingManufacturer: boolean;
    }> = [];

    bills.forEach((b) => {
      const missingCustomer = !b.customerId || !partyIdSet.has(b.customerId);
      const missingManufacturer = Boolean(
        b.manufacturerName &&
          b.manufacturerName.trim() !== '' &&
          (!b.manufacturerId || !partyIdSet.has(b.manufacturerId))
      );
      if (missingCustomer || missingManufacturer) {
        orphaned.push({
          billId: b.id,
          billNumber: b.billNumber || b.masterRefNo || b.id.slice(-6),
          customerName: b.customerName || 'Standard Client',
          manufacturerName: b.manufacturerName,
          missingCustomer,
          missingManufacturer,
        });
      }
    });

    setDiagnosticResult({
      totalBills: bills.length,
      clean: orphaned.length === 0,
      orphanedBills: orphaned,
    });
  };

  const handleFixReferences = () => {
    const updatedParties = [...parties];
    const partyNameLookup = new Map<string, Party>(
      updatedParties.map((p) => [p.name.trim().toLowerCase(), p])
    );
    let createdPartiesCount = 0;
    let fixedBillsCount = 0;

    const updatedBills = bills.map((b) => {
      let modified = false;
      let newCustId = b.customerId;
      let newMfrId = b.manufacturerId;

      // Fix missing/orphaned customer reference
      if (!b.customerId || !updatedParties.some((p) => p.id === b.customerId)) {
        const cName = (b.customerName || 'Standard Client').trim();
        const existing = partyNameLookup.get(cName.toLowerCase());
        if (existing) {
          newCustId = existing.id;
        } else {
          const newP: Party = {
            id: `party_auto_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: cName,
            type: 'customer',
            openingBalance: 0,
            preferredPaymentMode: 'bank_transfer',
            taxPreference: 'gst',
            phone: b.customerWhatsapp || '',
            city: b.customerCity || '',
          };
          updatedParties.push(newP);
          partyNameLookup.set(cName.toLowerCase(), newP);
          newCustId = newP.id;
          createdPartiesCount++;
        }
        modified = true;
      }

      // Fix missing/orphaned manufacturer reference
      if (
        b.manufacturerName &&
        b.manufacturerName.trim() !== '' &&
        (!b.manufacturerId || !updatedParties.some((p) => p.id === b.manufacturerId))
      ) {
        const mName = b.manufacturerName.trim();
        const existing = partyNameLookup.get(mName.toLowerCase());
        if (existing) {
          newMfrId = existing.id;
        } else {
          const newP: Party = {
            id: `party_auto_mfr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: mName,
            type: 'manufacturer',
            openingBalance: 0,
            preferredPaymentMode: 'bank_transfer',
            taxPreference: 'gst',
            phone: '',
          };
          updatedParties.push(newP);
          partyNameLookup.set(mName.toLowerCase(), newP);
          newMfrId = newP.id;
          createdPartiesCount++;
        }
        modified = true;
      }

      if (modified) {
        fixedBillsCount++;
        return {
          ...b,
          customerId: newCustId,
          manufacturerId: newMfrId,
        };
      }
      return b;
    });

    onRestoreBackup(updatedBills, updatedParties);

    // Re-verify after fix
    const partyIdSet = new Set(updatedParties.map((p) => p.id));
    const remainingOrphaned: any[] = [];
    updatedBills.forEach((b) => {
      const missingCustomer = !b.customerId || !partyIdSet.has(b.customerId);
      const missingManufacturer = Boolean(
        b.manufacturerName &&
          b.manufacturerName.trim() !== '' &&
          (!b.manufacturerId || !partyIdSet.has(b.manufacturerId))
      );
      if (missingCustomer || missingManufacturer) {
        remainingOrphaned.push({
          billId: b.id,
          billNumber: b.billNumber || b.masterRefNo || b.id.slice(-6),
          customerName: b.customerName || 'Standard Client',
          manufacturerName: b.manufacturerName,
          missingCustomer,
          missingManufacturer,
        });
      }
    });

    setDiagnosticResult({
      totalBills: updatedBills.length,
      clean: remainingOrphaned.length === 0,
      orphanedBills: remainingOrphaned,
    });

    setFixSuccessMsg(
      `⚡ Reference Fix Completed! Auto-resolved ${fixedBillsCount} bill reference(s) and restored ${createdPartiesCount} party record(s) in database.`
    );
    setTimeout(() => setFixSuccessMsg(null), 6000);
  };

  // Load / Initialize snapshots
  useEffect(() => {
    let list = getAutoSnapshots();
    if (list.length === 0) {
      list = saveAutoSnapshot('Initial System Checkpoint', {
        bills,
        parties,
        inventory,
        expenses,
      });
    }
    setSnapshots(list);
  }, []);

  const refreshSnapshots = () => {
    setSnapshots(getAutoSnapshots());
  };

  const handleCreateNewSnapshot = () => {
    const updated = saveAutoSnapshot('Manual User Snapshot', {
      bills,
      parties,
      inventory,
      expenses,
    });
    setSnapshots(updated);
    setAutoBackupTriggeredMsg('⚡ Fresh JSON snapshot captured & stored in history!');
    setTimeout(() => setAutoBackupTriggeredMsg(null), 4000);
  };

  const handleQuickRestoreSnapshot = (snap: DataSnapshot) => {
    const billCount = snap.counts?.bills ?? snap.data?.bills?.length ?? 0;
    const partyCount = snap.counts?.parties ?? snap.data?.parties?.length ?? 0;

    if (
      window.confirm(
        `Are you sure you want to restore data from snapshot (${snap.displayDate})?\n\nThis action will restore ${billCount} bills and ${partyCount} party records.`
      )
    ) {
      const restoredBills = snap.data?.bills || [];
      const restoredParties = snap.data?.parties || [];
      onRestoreBackup(restoredBills, restoredParties);
      setRestoreLog(
        `Successfully restored ${restoredBills.length} bills and ${restoredParties.length} party records from snapshot (${snap.displayDate})!`
      );
    }
  };

  const handleDownloadSnapshotJsonFile = (snap: DataSnapshot) => {
    const jsonStr = JSON.stringify(
      {
        appName: 'Jainam ERP (by JCA Services)',
        version: CURRENT_APP_VERSION,
        snapshotId: snap.id,
        exportDate: snap.timestamp,
        triggerReason: snap.triggerReason,
        counts: snap.counts,
        data: snap.data,
      },
      null,
      2
    );
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const downloadLink = document.createElement('a');
    downloadLink.href = url;
    downloadLink.download = `JAINAM_SNAPSHOT_${snap.id.slice(-6)}_${new Date(snap.timestamp).toISOString().split('T')[0]}.json`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(url);
  };

  const handleDeleteSnapshotItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this snapshot record from history?')) {
      const updated = deleteSnapshotById(id);
      setSnapshots(updated);
      if (inspectingSnapshot?.id === id) setInspectingSnapshot(null);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setNextBackupInfo(getTimeUntilNextBackup());
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleToggleAutoBackup = () => {
    const newEnabled = !autoBackupConfig.enabled;
    saveAutoBackupConfig(newEnabled, autoBackupConfig.intervalHours);
    setAutoBackupConfig((prev) => ({ ...prev, enabled: newEnabled }));
  };

  const handleManualAutoBackupTrigger = () => {
    const appData = {
      bills,
      parties,
      inventory,
      expenses,
      startingBillSeq: seqInput,
      billPrefix: prefixInput,
    };
    const filename = executeBackupDownload(appData, 'manual');
    setAutoBackupConfig(getAutoBackupConfig());
    setNextBackupInfo(getTimeUntilNextBackup());
    refreshSnapshots();
    setAutoBackupTriggeredMsg(`⚡ Snapshot downloaded: "${filename}"`);
    setTimeout(() => setAutoBackupTriggeredMsg(null), 5000);
  };

  // Keyboard Escape key handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Download Full Backup JSON (all tables including salePurchaseLinks, settings, auditTrail, printLogs)
  const handleDownloadJsonBackup = () => {
    setRestoreError(null);
    const { filename, payload } = downloadFullErpBackupJson({
      bills,
      parties,
      inventory,
      expenses,
      salePurchaseLinks,
    });
    setRestoreLog(
      `Exported Full Backup "${filename}" (Schema v${payload.schemaVersion} · ${payload.exportedAt}): ${payload.bills.length} bills, ${payload.parties.length} parties, ${payload.salePurchaseLinks.length} links.`
    );
  };

  // Export to Excel
  const handleExportExcel = () => {
    const excelRows = bills.map((b) => ({
      'Bill No': b.billNumber,
      Date: b.date,
      Customer: b.customerName,
      'Customer Tax': b.customerTaxType,
      'Total Sale (₹)': b.totalSaleAmount,
      'Customer Paid (₹)': b.customerPaidAmount,
      'Customer Due (₹)': b.customerBalanceDue,
      Manufacturer: b.manufacturerName,
      'Mfg Tax Mode': b.manufacturerTaxType,
      'Mfg Total Cost (₹)': b.totalCostAmount,
      'Mfg Paid (₹)': b.manufacturerPaidAmount,
      'Mfg Due (₹)': b.manufacturerBalanceDue,
      'Net Profit (₹)': b.netProfit,
      'Profit Margin %': b.profitMarginPercent + '%',
      'Order Status': b.orderStatus,
    }));

    exportBillsToExcel(excelRows as any, `Jainam_ERP_Full_Ledger_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Export Full App State to CSV
  const handleExportCsv = () => {
    exportFullAppStateToCSV(
      bills,
      parties,
      inventory,
      expenses,
      `Jainam_ERP_Full_App_Data_${new Date().toISOString().slice(0, 10)}.csv`
    );
  };

  // Validated Atomic Restore from JSON Backup (aborts cleanly on corrupt/invalid file without wiping data)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setRestoreError(null);
    setRestoreLog(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = String(event.target?.result || '');
        const check = validateBackupJsonText(content);
        if (!check.valid || !check.payload || !check.summary) {
          setRestoreError(check.error || 'Invalid or corrupted backup file. Existing data was NOT modified.');
          return;
        }

        const { summary, payload } = check;
        const confirmed = window.confirm(
          `Restore Full Backup (Schema v${summary.schemaVersion})?\n\n` +
            `Exported: ${summary.exportedAt}\n` +
            `• Bills: ${summary.billsCount}\n` +
            `• Parties: ${summary.partiesCount}\n` +
            `• Items / Inventory: ${summary.itemsCount}\n` +
            `• Expenses: ${summary.expensesCount}\n` +
            `• Sale ↔ Purchase Links: ${summary.linksCount}\n\n` +
            `A pre-restore safety backup of your current data will be created automatically before overwriting.`
        );
        if (!confirmed) return;

        const writeRes = applyValidatedFullBackupAtomically(payload, true);
        if (!writeRes.ok) {
          setRestoreError(writeRes.error || 'Restore failed. Existing data remains protected.');
          return;
        }

        onRestoreBackup(payload.bills, payload.parties);
        if (onFullBackupRestored) {
          onFullBackupRestored(payload);
        }
        if (payload.settings?.billPrefix && payload.settings?.nextBillSeq) {
          const parsedSeq = parseInt(payload.settings.nextBillSeq, 10);
          if (!isNaN(parsedSeq) && parsedSeq >= 1) {
            onUpdateBillSequence(payload.settings.billPrefix, parsedSeq);
          }
        }
        setRestoreLog(
          `Restored Schema v${summary.schemaVersion} backup: ${summary.billsCount} bills, ${summary.partiesCount} parties, ${summary.itemsCount} items, ${summary.expensesCount} expenses, ${summary.linksCount} Sale↔Purchase links.`
        );
      } catch (err: any) {
        setRestoreError(`Restore aborted safely: ${err?.message || 'Unexpected error parsing backup.'}`);
      }
    };
    reader.onerror = () => {
      setRestoreError('Could not read the selected file. Existing data was NOT modified.');
    };
    reader.readAsText(file);
  };

  // Save Sequence Number & Go-Live Date
  const handleSaveSequence = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateBillSequence(prefixInput, seqInput);
    if (goLiveDateInput && /^\d{4}-\d{2}-\d{2}$/.test(goLiveDateInput)) {
      localStorage.setItem('jainam_go_live_date', goLiveDateInput);
      onUpdateGoLiveDate?.(goLiveDateInput);
    }
    setSeqSavedSuccess(true);
    setTimeout(() => setSeqSavedSuccess(false), 2500);
  };

  // Company Logo & Header Customization States
  const [companyLogo, setCompanyLogo] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('jainam_company_logo');
  });
  const [logoUrlInput, setLogoUrlInput] = useState<string>('');
  const [headerTitle, setHeaderTitle] = useState<string>(() => {
    if (typeof window === 'undefined') return 'JAINAM ERP';
    return localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
  });
  const [headerSubtitle, setHeaderSubtitle] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Industrial Packaging Material & Allied Services';
    return (
      localStorage.getItem('jainam_company_header_subtitle') ||
      'Industrial Packaging Material & Allied Services'
    );
  });
  const [headerAddress, setHeaderAddress] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Jainam Corp & Allied Services (JCA Services)';
    return (
      localStorage.getItem('jainam_company_header_address') ||
      'Jainam Corp & Allied Services (JCA Services)'
    );
  });
  const [logoSavedMsg, setLogoSavedMsg] = useState(false);
  const [headerSavedMsg, setHeaderSavedMsg] = useState(false);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert('Logo file size must be less than 2MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setCompanyLogo(dataUrl);
      localStorage.setItem('jainam_company_logo', dataUrl);
      setLogoSavedMsg(true);
      setTimeout(() => setLogoSavedMsg(false), 3000);
    };
    reader.readAsDataURL(file);
  };

  const handleApplyLogoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = logoUrlInput.trim();
    if (!trimmed) return;
    setCompanyLogo(trimmed);
    localStorage.setItem('jainam_company_logo', trimmed);
    setLogoUrlInput('');
    setLogoSavedMsg(true);
    setTimeout(() => setLogoSavedMsg(false), 3000);
  };

  const handleRemoveLogo = () => {
    setCompanyLogo(null);
    localStorage.removeItem('jainam_company_logo');
  };

  const handleSaveHeaderBranding = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('jainam_company_header_title', headerTitle.trim() || 'JAINAM ERP');
    localStorage.setItem('jainam_company_header_subtitle', headerSubtitle.trim() || 'Industrial Packaging Material & Allied Services');
    localStorage.setItem('jainam_company_header_address', headerAddress.trim() || 'Jainam Corp & Allied Services (JCA Services)');
    setHeaderSavedMsg(true);
    setTimeout(() => setHeaderSavedMsg(false), 3000);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative w-full max-w-4xl max-h-[90vh] rounded-2xl flex flex-col overflow-hidden my-auto bg-white shadow-2xl text-slate-800 border border-slate-200"
      >
        <div className="flex items-center justify-between p-6 border-b border-[#C87D4B]/40 shrink-0 bg-[#243333] text-white">
          <div className="flex items-center gap-3">
            <JainamErpLogo size="md" theme="cube" />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white">
                  Data Backup, Restore & System Settings
                </h2>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-[#C87D4B]/20 text-[#D48853] border border-[#C87D4B]/40">
                  JAINAM ERP
                </span>
              </div>
              <p className="text-xs text-[#D8DCDD]/80">
                Keep your business ledger safe, export to Excel/JSON, or set starting bill number • BY JCA SERVICES
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-2 bg-[#1A2626] hover:bg-[#141E1E] text-[#D8DCDD] font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 text-xs border border-[#C87D4B]/40 shadow-xs"
              title="Close (Esc)"
            >
              <X className="w-4 h-4 text-[#C87D4B]" />
              <span>Close (Esc)</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* SECTION 0: Company Logo & Printable Header Branding */}
          <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Monitor className="w-4 h-4 text-teal-400" />
                Company Logo & Printable Header Branding
              </h3>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-teal-500/20 text-teal-300 border border-teal-500/30">
                Invoice Personalization
              </span>
            </div>
            <p className="text-slate-300 text-xs">
              Upload your official business logo or enter an image URL, and customize your printed invoice header. Changes automatically reflect across all A4/A5 tax invoices and payment receipts.
            </p>

            {/* Logo Upload & URL Box */}
            <div className="flex flex-col sm:flex-row items-start gap-4 bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/80">
              <div className="w-24 h-24 bg-slate-950 rounded-xl border border-slate-700 flex items-center justify-center overflow-hidden shrink-0 relative group">
                {companyLogo ? (
                  <img src={companyLogo} alt="Company Logo" className="w-full h-full object-contain p-1" />
                ) : (
                  <div className="text-center p-2 text-slate-500">
                    <Upload className="w-6 h-6 mx-auto mb-1 opacity-50" />
                    <span className="text-[10px] block leading-tight font-semibold">No Logo Set</span>
                  </div>
                )}
              </div>

              <div className="space-y-3 flex-1 w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-500 text-white font-bold rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm text-xs">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{companyLogo ? 'Change File' : 'Upload File'}</span>
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>

                  {companyLogo && (
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="px-3 py-1.5 bg-slate-700 hover:bg-rose-900/80 text-rose-300 font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-1 text-xs"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Logo</span>
                    </button>
                  )}
                </div>

                {/* Direct Logo Image URL Input Form */}
                <form onSubmit={handleApplyLogoUrl} className="flex items-center gap-2">
                  <input
                    type="url"
                    value={logoUrlInput}
                    onChange={(e) => setLogoUrlInput(e.target.value)}
                    placeholder="Or enter direct Logo Image URL (https://...)"
                    className="flex-1 bg-slate-950 border border-slate-700 text-slate-100 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-teal-400 outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!logoUrlInput.trim()}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold rounded-xl text-xs transition-all cursor-pointer shrink-0 shadow-xs"
                  >
                    Apply URL
                  </button>
                </form>

                {logoSavedMsg && (
                  <div className="text-emerald-400 font-bold flex items-center gap-1 text-xs animate-fade-in">
                    <CheckCircle2 className="w-4 h-4" /> Company logo saved & applied to all invoices!
                  </div>
                )}
              </div>
            </div>

            {/* Custom Header Text Form */}
            <form onSubmit={handleSaveHeaderBranding} className="space-y-3 bg-slate-800/50 p-3.5 rounded-xl border border-slate-700/60">
              <h4 className="font-bold text-xs text-slate-200 uppercase tracking-wider flex items-center justify-between">
                <span>Custom Printed Invoice Header Text</span>
                <span className="text-[10px] text-slate-400 font-normal">Header Details</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Company / Trade Title
                  </label>
                  <input
                    type="text"
                    value={headerTitle}
                    onChange={(e) => setHeaderTitle(e.target.value)}
                    placeholder="e.g. JAINAM ERP"
                    className="w-full bg-slate-950 border border-slate-700 text-slate-100 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-teal-400 outline-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Subtitle / Tagline
                  </label>
                  <input
                    type="text"
                    value={headerSubtitle}
                    onChange={(e) => setHeaderSubtitle(e.target.value)}
                    placeholder="e.g. Industrial Packaging Material & Metal Hardware"
                    className="w-full bg-slate-950 border border-slate-700 text-slate-100 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-teal-400 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Address & Contact Sub-Line
                </label>
                <input
                  type="text"
                  value={headerAddress}
                  onChange={(e) => setHeaderAddress(e.target.value)}
                  placeholder="e.g. Plot 142, GIDC Phase III, Valsad - 396001 | Mob: +91 98250 12345"
                  className="w-full bg-slate-950 border border-slate-700 text-slate-100 rounded-xl px-3 py-1.5 text-xs focus:ring-1 focus:ring-teal-400 outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all cursor-pointer inline-flex items-center gap-1.5 shadow-sm text-xs"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Header Customization</span>
                </button>

                {headerSavedMsg && (
                  <span className="text-emerald-400 font-bold flex items-center gap-1 text-xs">
                    <CheckCircle2 className="w-4 h-4" /> Custom header saved!
                  </span>
                )}
              </div>
            </form>

            {/* Live Invoice Header Preview */}
            <div className="bg-white text-slate-900 p-3.5 rounded-xl border border-slate-300 space-y-2 shadow-inner">
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider block">
                Live Printed Header Preview
              </span>
              <div className="border-b border-slate-300 pb-2.5 flex items-start gap-3">
                {companyLogo ? (
                  <img
                    src={companyLogo}
                    alt="Company Logo Preview"
                    className="h-10 w-auto max-w-[100px] object-contain shrink-0 mt-0.5"
                  />
                ) : (
                  <div className="h-10 w-10 bg-slate-100 border border-dashed border-slate-300 rounded flex items-center justify-center text-[9px] text-slate-400 shrink-0 font-mono">
                    LOGO
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h1 className="text-sm font-extrabold uppercase tracking-wide text-slate-900 truncate">
                    {headerTitle || 'JAINAM ERP'}
                  </h1>
                  <p className="text-[10px] text-slate-600 font-medium truncate">
                    {headerSubtitle || 'Industrial Packaging Material & Metal Hardware Supplies'}
                  </p>
                  <p className="text-[9px] text-slate-500 truncate">
                    {headerAddress || 'GIDC Estate, Valsad, Gujarat - 396001'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-1.5 py-0.5 text-[9px] font-extrabold uppercase border border-slate-800 rounded bg-slate-50">
                    TAX INVOICE
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION: Global Default Printer & Paper Size Preference */}
          <div className="bg-slate-50 border border-slate-200/90 p-4 rounded-xl space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Printer className="w-4 h-4 text-indigo-600" />
                Global Invoice Printer & Paper Size Preference
              </h3>
              <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center gap-1">
                <span>Active Global Setting:</span>
                <span className="bg-indigo-600 text-white px-2 py-0.5 rounded-md font-black">{defaultPaperSize}</span>
              </span>
            </div>

            <p className="text-slate-600 text-xs">
              Select your default paper size preference for tax invoices and payment receipts. Customers without an explicit paper format override will automatically use this setting.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 bg-white p-3 rounded-xl border border-slate-200">
              <div className="flex-1 space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  Quick Dropdown Selection
                </label>
                <select
                  value={defaultPaperSize}
                  onChange={(e) => handleSelectPaperSize(e.target.value as 'A4' | 'A5')}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                >
                  <option value="A4">A4 - Full Page Vertical Format (210 × 297 mm)</option>
                  <option value="A5">A5 - Half Page Landscape Format (148 × 210 mm)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label
                onClick={() => handleSelectPaperSize('A4')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  defaultPaperSize === 'A4'
                    ? 'bg-indigo-50/90 border-indigo-500 shadow-xs ring-1 ring-indigo-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="globalDefaultPaperSize"
                  value="A4"
                  checked={defaultPaperSize === 'A4'}
                  onChange={() => handleSelectPaperSize('A4')}
                  className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer shrink-0"
                />
                <div className={`p-2 rounded-lg shrink-0 ${defaultPaperSize === 'A4' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-extrabold text-slate-900 text-xs">
                    <span>A4 Full Page Format</span>
                    {defaultPaperSize === 'A4' && <span className="text-[10px] font-black bg-indigo-600 text-white px-1.5 py-0.2 rounded-full">Default</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Standard 210 x 297 mm vertical invoice layout with full item table spacing.
                  </p>
                </div>
              </label>

              <label
                onClick={() => handleSelectPaperSize('A5')}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 ${
                  defaultPaperSize === 'A5'
                    ? 'bg-indigo-50/90 border-indigo-500 shadow-xs ring-1 ring-indigo-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="globalDefaultPaperSize"
                  value="A5"
                  checked={defaultPaperSize === 'A5'}
                  onChange={() => handleSelectPaperSize('A5')}
                  className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-slate-300 cursor-pointer shrink-0"
                />
                <div className={`p-2 rounded-lg shrink-0 ${defaultPaperSize === 'A5' ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-extrabold text-slate-900 text-xs">
                    <span>A5 Half Page Format</span>
                    {defaultPaperSize === 'A5' && <span className="text-[10px] font-black bg-indigo-600 text-white px-1.5 py-0.2 rounded-full">Default</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Compact 148 x 210 mm landscape invoice format ideal for fast printing.
                  </p>
                </div>
              </label>
            </div>

            {/* A5 Thermal Receipt Mode Toggle Option */}
            <div className="mt-3 pt-3 border-t border-slate-200">
              <div
                className={`p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                  thermalReceiptMode
                    ? 'bg-amber-50/80 border-amber-300 shadow-xs'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${thermalReceiptMode ? 'bg-amber-500 text-slate-950 font-black' : 'bg-slate-100 text-slate-600'}`}>
                    <Printer className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-slate-900 text-xs">80mm Thermal Receipt Mode for A5 Invoices</span>
                      {thermalReceiptMode ? (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 uppercase tracking-wide">
                          Enabled (80mm POS)
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                          Standard Sheet Layout
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      Formats bill content to a narrow 80mm column width with stacked item lines, centered shop header, and thermal receipt bounds (<code className="bg-slate-100 px-1 py-0.5 rounded text-[10px] font-mono text-slate-800">@page &#123; size: 80mm auto &#125;</code>). Suitable for TVS, Epson, Star, and TSC thermal receipt printers.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleThermalMode(!thermalReceiptMode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                    thermalReceiptMode
                      ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 font-black shadow-sm'
                      : 'bg-slate-800 text-white hover:bg-slate-700'
                  }`}
                >
                  <span>{thermalReceiptMode ? 'Disable Thermal' : 'Enable 80mm Thermal'}</span>
                </button>
              </div>
            </div>

            {printSettingSavedMsg && (
              <div className="text-emerald-700 font-bold flex items-center gap-1 text-xs pt-1">
                <CheckCircle2 className="w-4 h-4" /> Global default paper size preference updated to {defaultPaperSize}!
              </div>
            )}
          </div>

          {/* SECTION 0.5: Automated Overdue Payment Reminders Setting */}
          <div className="bg-amber-50/70 border border-amber-200/90 p-4 rounded-xl space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-amber-600 text-white rounded-xl shadow-xs shrink-0">
                  <Bell className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                    Automated Overdue Payment Reminders
                    <span
                      className={`px-2 py-0.5 text-[10px] font-black rounded-full border uppercase ${
                        autoOverdueReminders
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          : 'bg-slate-200 text-slate-700 border-slate-300'
                      }`}
                    >
                      {autoOverdueReminders ? 'Active' : 'Disabled'}
                    </span>
                  </h3>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Triggers a scheduled task to continuously highlight unpaid client invoices past their due date on the Dashboard with alert badges and follow-up queues.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleToggleAutoOverdueReminders(!autoOverdueReminders)}
                className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer border shrink-0 flex items-center gap-1.5 ${
                  autoOverdueReminders
                    ? 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700 shadow-xs'
                    : 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700 shadow-xs'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{autoOverdueReminders ? 'Disable Overdue Alerts' : 'Enable Automated Overdue Reminders'}</span>
              </button>
            </div>

            {overdueSettingMsg && (
              <div className="text-amber-900 font-bold flex items-center gap-1.5 text-xs pt-1 bg-amber-100/80 p-2 rounded-lg border border-amber-200">
                <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0" />
                <span>{overdueSettingMsg}</span>
              </div>
            )}
          </div>

          {/* SECTION 1: Starting Bill Sequence & Go-Live Date Configuration */}
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Hash className="w-4 h-4 text-[#C87D4B]" />
              Configure Bill Number Sequence & Go-Live Date
            </h3>
            <p className="text-slate-600 text-xs">
              Set your bill sequence and Go-Live Date. Bills dated before the Go-Live Date are automatically flagged as Historical Backfill so they never double-count party balances or live stock.
            </p>

            <ActiveSeriesTracker
              bills={bills}
              editable
              title="Active 3-Series Numbering Tracker (Click pencil to override)"
            />

            <form onSubmit={handleSaveSequence} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Prefix</label>
                <input
                  type="text"
                  value={prefixInput}
                  onChange={(e) => setPrefixInput(e.target.value)}
                  placeholder="e.g. JP-2627-"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Next Counter</label>
                <input
                  type="number"
                  value={seqInput}
                  onChange={(e) => setSeqInput(parseInt(e.target.value) || 1)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Go-Live Date (DD-MM-YYYY)
                </label>
                <input
                  type="date"
                  value={goLiveDateInput}
                  onChange={(e) => setGoLiveDateInput(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-bold text-slate-900"
                />
              </div>

              <button
                type="submit"
                className="px-4 py-2 bg-[#1E2929] hover:bg-[#243333] text-white font-bold rounded-xl transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Save className="w-4 h-4 text-[#C87D4B]" />
                <span>Save Settings</span>
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-700 pt-1">
              <span>
                Next Bill: <strong className="font-mono">{prefixInput}{String(seqInput).padStart(3, '0')}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Go-Live Date:{' '}
                <strong className="font-mono">
                  {goLiveDateInput
                    ? goLiveDateInput.split('-').reverse().join('-')
                    : ''}
                </strong>
              </span>
            </div>

            {seqSavedSuccess && (
              <div className="text-emerald-700 font-bold flex items-center gap-1 text-xs">
                <CheckCircle2 className="w-4 h-4" /> Sequence & Go-Live Date saved!
              </div>
            )}
          </div>

          {/* SECTION 1B: AI OCR Engine (Gemini Vision API Key) */}
          <div className="bg-amber-50/60 border border-amber-200/90 p-4 rounded-xl space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#C87D4B]" />
                  AI OCR Engine (Gemini API Key)
                </h3>
                <p className="text-slate-600 text-xs mt-0.5">
                  Powers instant reading of PDF &amp; photo invoices using Gemini 2.5 Flash Vision. Stored locally in this browser/desktop app only.
                </p>
              </div>
              <span
                className={`px-2 py-0.5 text-[10px] font-bold rounded-full border shrink-0 ${
                  getStoredGeminiApiKey()
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-100 text-amber-800 border-amber-300'
                }`}
              >
                {getStoredGeminiApiKey() ? 'Configured' : 'Not Set'}
              </span>
            </div>

            <form onSubmit={handleSaveGeminiKey} className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
              <div className="relative flex-1">
                <input
                  type={showGeminiKey ? 'text' : 'password'}
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIza..."
                  autoComplete="off"
                  className="w-full pl-3 pr-10 py-2 bg-white border border-slate-200 rounded-xl font-mono text-xs text-slate-900 focus:outline-none focus:border-[#243333]"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showGeminiKey ? 'Hide API key' : 'Show API key'}
                >
                  {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-[#1E2929] hover:bg-[#243333] text-white font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-xs shrink-0"
              >
                <Save className="w-3.5 h-3.5 text-[#C87D4B]" />
                <span>Save Key</span>
              </button>
              {geminiKeyInput && (
                <button
                  type="button"
                  onClick={handleClearGeminiKey}
                  className="px-3 py-2 bg-white border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1 text-xs shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </form>

            {geminiKeySaved === 'saved' && (
              <div className="text-emerald-700 font-bold flex items-center gap-1 text-xs">
                <CheckCircle2 className="w-4 h-4" /> Gemini API Key saved locally for Smart Invoice OCR!
              </div>
            )}
            {geminiKeySaved === 'cleared' && (
              <div className="text-slate-600 font-semibold flex items-center gap-1 text-xs">
                <AlertCircle className="w-4 h-4" /> Saved Gemini API Key removed.
              </div>
            )}
          </div>

          {/* SECTION 2: 24-Hour Automated JSON Backup & Downloads */}
          <div className="bg-gradient-to-r from-emerald-50/90 to-teal-50/90 border border-emerald-200/90 p-4.5 rounded-xl space-y-4 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-200/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-xs shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                    Automated 24-Hour JSON Backup Engine
                    <span className={`px-2 py-0.5 text-[10px] font-black rounded-full border uppercase ${
                      autoBackupConfig.enabled
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                        : 'bg-slate-200 text-slate-700 border-slate-300'
                    }`}>
                      {autoBackupConfig.enabled ? 'Active (Enabled)' : 'Paused'}
                    </span>
                  </h3>
                  <p className="text-slate-600 text-xs mt-0.5">
                    Automatically triggers a browser JSON snapshot download every 24 hours of active use to protect your business ledger.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleAutoBackup}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer border shrink-0 ${
                  autoBackupConfig.enabled
                    ? 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                }`}
              >
                {autoBackupConfig.enabled ? 'Pause Auto Downloads' : 'Enable 24h Auto Backup'}
              </button>
            </div>

            {/* Auto Backup Timer & Progress Bar */}
            <div className="bg-white/80 p-3.5 rounded-xl border border-emerald-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span className="flex items-center gap-1.5 text-emerald-950">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  <span>Next Automated Backup Download:</span>
                  <strong className="text-emerald-700">{nextBackupInfo.text}</strong>
                </span>

                <span className="text-slate-500 text-[11px] font-mono">
                  Cycle: 24 Hours ({nextBackupInfo.percentProgress}% Elapsed)
                </span>
              </div>

              {/* Progress Bar */}
              <div className="w-full bg-emerald-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-600 h-full transition-all duration-500"
                  style={{ width: `${nextBackupInfo.percentProgress}%` }}
                ></div>
              </div>

              <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-500 pt-1">
                <span>
                  Last Downloaded:{' '}
                  <strong className="text-slate-700">
                    {autoBackupConfig.lastBackupTimestamp
                      ? new Date(autoBackupConfig.lastBackupTimestamp).toLocaleString('en-IN')
                      : 'Not yet triggered (will trigger in 24 hours)'}
                  </strong>
                </span>

                <span className="text-emerald-800 font-semibold">
                  Zero Data Loss Guaranteed
                </span>
              </div>
            </div>

            {/* Quick Download Buttons */}
            <div className="space-y-2">
              <span className="font-bold text-slate-800 block text-xs">
                Manual Export & Instant Download Controls:
              </span>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleManualAutoBackupTrigger}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-2 text-xs"
                >
                  <Zap className="w-4 h-4 text-amber-300" />
                  <span>Trigger 24h Auto-Backup Download Now</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJsonBackup}
                  className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-2 text-xs border border-slate-300"
                >
                  <Database className="w-4 h-4 text-indigo-600" />
                  <span>Download Full JSON Backup</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-colors shadow-xs cursor-pointer flex items-center gap-2 text-xs"
                  title="Download entire app state (bills, parties, inventory, expenses) in CSV format"
                >
                  <FileText className="w-4 h-4" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-800 font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-2 text-xs border border-slate-300"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  <span>Export Ledgers Excel</span>
                </button>
              </div>

              {autoBackupTriggeredMsg && (
                <div className="p-2.5 bg-emerald-100 border border-emerald-300 rounded-xl text-emerald-950 font-extrabold flex items-center gap-2 text-xs animate-fade-in">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>{autoBackupTriggeredMsg}</span>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2.5: Backup History (Last 5 Automated JSON Snapshots) */}
          <div className="bg-slate-900 text-white p-4.5 rounded-xl border border-slate-800 space-y-3.5 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div>
                <h3 className="font-extrabold text-white text-sm flex items-center gap-2">
                  <History className="w-4.5 h-4.5 text-indigo-400" />
                  <span>Backup History (Last 5 Automated JSON Snapshots)</span>
                </h3>
                <p className="text-slate-400 text-xs mt-0.5">
                  Inspect file sizes, exact timestamps, or perform a quick 1-click restore for any of the last 5 automated JSON snapshots.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCreateNewSnapshot}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  title="Capture a new automated JSON snapshot right now"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>Capture Snapshot Now</span>
                </button>
              </div>
            </div>

            {/* Snapshot Cards List */}
            <div className="space-y-2">
              {snapshots.length === 0 ? (
                <div className="p-4 bg-slate-800/60 rounded-xl text-center text-slate-400 text-xs italic border border-slate-800">
                  No automated JSON snapshots recorded yet. Click "Capture Snapshot Now" to save your first snapshot.
                </div>
              ) : (
                snapshots.slice(0, 5).map((snap, idx) => {
                  const fileSizeStr = getSnapshotFileSize(snap);
                  const billCount = snap.counts?.bills ?? snap.data?.bills?.length ?? 0;
                  const partyCount = snap.counts?.parties ?? snap.data?.parties?.length ?? 0;
                  const inventoryCount = snap.counts?.inventory ?? snap.data?.inventory?.length ?? 0;

                  return (
                    <div
                      key={snap.id || idx}
                      className="p-3 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-xl transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-xs text-slate-100 flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                            <span>{snap.displayDate || new Date(snap.timestamp).toLocaleString('en-IN')}</span>
                          </span>
                          <span className="px-2 py-0.5 bg-indigo-950 text-indigo-300 border border-indigo-800 text-[10px] font-extrabold rounded-md uppercase">
                            {snap.triggerReason || 'Automated Snapshot'}
                          </span>
                          <span className="px-2 py-0.5 bg-slate-950 text-emerald-400 border border-slate-700 font-mono text-[10px] font-extrabold rounded-md flex items-center gap-1">
                            <HardDrive className="w-3 h-3 text-emerald-500" />
                            <span>Size: {fileSizeStr}</span>
                          </span>
                        </div>

                        <div className="text-[11px] text-slate-300 flex items-center gap-2.5">
                          <span>
                            Bills: <strong className="text-white font-mono">{billCount}</strong>
                          </span>
                          <span className="text-slate-600">•</span>
                          <span>
                            Parties: <strong className="text-white font-mono">{partyCount}</strong>
                          </span>
                          <span className="text-slate-600">•</span>
                          <span>
                            Items: <strong className="text-white font-mono">{inventoryCount}</strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickRestoreSnapshot(snap)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-lg transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                          title="Instantly restore bills and party records from this JSON snapshot"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadSnapshotJsonFile(snap)}
                          className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-xs rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                          title="Download this JSON snapshot file"
                        >
                          <Download className="w-3.5 h-3.5 text-slate-300" />
                          <span>Download</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setInspectingSnapshot(snap)}
                          className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-xs rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                          title="View metadata and inspect JSON snapshot payload"
                        >
                          <Eye className="w-3.5 h-3.5 text-indigo-300" />
                          <span>Details</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteSnapshotItem(snap.id, e)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-700/60 rounded-lg transition-colors cursor-pointer"
                          title="Delete snapshot from history"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* SECTION 3: Recover Deleted Data from Hidden Auto-Save Key */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 p-4 rounded-xl space-y-3">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-amber-600" />
              Recover Deleted Data (Auto-Saved Snapshots)
            </h3>
            <p className="text-slate-600">
              The application automatically saves the last 3 state snapshots into browser storage key <code className="bg-amber-100 text-amber-900 px-1 py-0.5 rounded font-mono font-bold text-[11px]">jainam_auto_snapshots_v1</code> before items are deleted or modified.
            </p>

            {onOpenDataRecovery && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDataRecovery();
                }}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Open Data Recovery Hub (View 3 Snapshots)</span>
              </button>
            )}
          </div>

          {/* SECTION 3.5: Check for Errors Diagnostic Tool */}
          <div className="bg-indigo-950 text-white border border-indigo-800/80 p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                Data Integrity Diagnostic Tool (Check for Errors)
              </h3>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Database Auditor
              </span>
            </div>
            <p className="text-indigo-200 text-xs">
              Scans all billing records for orphaned entries where customer or manufacturer party IDs are missing or unlinked from the main parties registry.
            </p>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={handleCheckForErrors}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold rounded-xl transition-all cursor-pointer flex items-center gap-2 text-xs shadow-md"
              >
                <Search className="w-4 h-4 text-amber-300" />
                <span>Check for Errors & Orphaned Records</span>
              </button>

              {diagnosticResult && diagnosticResult.clean && (
                <span className="text-emerald-400 text-xs font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> All {diagnosticResult.totalBills} bill records are clean & fully linked!
                </span>
              )}
            </div>

            {fixSuccessMsg && (
              <div className="p-3 bg-emerald-950/90 border border-emerald-500/50 rounded-xl text-emerald-300 font-bold text-xs flex items-center gap-2 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{fixSuccessMsg}</span>
              </div>
            )}

            {diagnosticResult && !diagnosticResult.clean && (
              <div className="bg-rose-950/90 border border-rose-600/80 p-3.5 rounded-xl space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-rose-200 font-bold text-xs">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>Found {diagnosticResult.orphanedBills.length} Orphaned Bill Record(s)</span>
                  </div>

                  <button
                    type="button"
                    onClick={handleFixReferences}
                    className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl transition-all cursor-pointer shadow-md flex items-center gap-1.5 active:scale-95"
                  >
                    <Wrench className="w-4 h-4 text-amber-300" />
                    <span>Fix References (Auto-Resolve Inconsistencies)</span>
                  </button>
                </div>

                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 text-[11px] font-mono">
                  {diagnosticResult.orphanedBills.map((ob, idx) => (
                    <div key={idx} className="bg-rose-900/60 p-2 rounded-lg border border-rose-800/80 flex items-center justify-between text-rose-100">
                      <div>
                        <span className="font-bold text-amber-300">Bill #{ob.billNumber}</span> • Customer: {ob.customerName}
                        {ob.manufacturerName && <span> • Mfg: {ob.manufacturerName}</span>}
                      </div>
                      <span className="text-[10px] bg-rose-950 px-2 py-0.5 rounded text-rose-300 font-sans font-bold">
                        {ob.missingCustomer && ob.missingManufacturer
                          ? 'Missing Both IDs'
                          : ob.missingCustomer
                          ? 'Missing Customer ID'
                          : 'Missing Mfg ID'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* SECTION 4: Restore Data */}
          <div className="bg-white border border-slate-200/80 p-4 rounded-xl space-y-3">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Upload className="w-4 h-4 text-purple-600" />
              Restore Previously Saved Data
            </h3>
            <p className="text-slate-600">
              Select a previously saved `.json` backup file to restore your entire database instantly.
            </p>

            <label className="inline-flex items-center gap-2 px-4 py-2 bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-900 rounded-xl font-bold cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>Browse & Select Backup JSON File</span>
              <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
            </label>

            {restoreError && (
              <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{restoreError}</span>
              </div>
            )}

            {restoreLog && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-800 font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{restoreLog}</span>
              </div>
            )}
          </div>

          {/* SECTION 4: Desktop App Installation Guide */}
          <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Monitor className="w-4 h-4 text-slate-700" />
              Desktop App Shortcut Guide for Beginners
            </h3>
            <p className="text-slate-600 text-xs">
              To use this software like a regular desktop app on your Windows/Mac computer:
            </p>
            <ol className="list-decimal list-inside text-slate-700 space-y-1 font-medium text-[11px]">
              <li>Open this web application in Google Chrome or Microsoft Edge browser.</li>
              <li>Click the 3 vertical dots menu (<strong>⋮</strong>) at the top-right corner of your browser.</li>
              <li>Select <strong>Save and Share</strong> &rarr; <strong>Install page as app</strong> or <strong>Create Shortcut...</strong></li>
              <li>Check the option <strong>"Open as window"</strong> and click <strong>Create</strong>.</li>
              <li>An icon named <strong>Jainam ERP</strong> will appear on your Desktop! Double click it anytime to open immediately.</li>
            </ol>
          </div>

          {/* SECTION 5: Reset Data & Start Fresh */}
          {onResetAllData && (
            <div className="bg-rose-50/70 border border-rose-200/80 p-4 rounded-xl space-y-3">
              <h3 className="font-bold text-rose-950 text-sm flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-600" />
                Start Fresh: Reset All Transactions & Sample Data
              </h3>
              <p className="text-rose-800 text-xs">
                Clear all sample bills, expenses, and transaction logs so you can start entering your real Jainam ERP business data from scratch.
              </p>
              <button
                onClick={() => {
                  onResetAllData();
                  onClose();
                }}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl transition-colors shadow-xs cursor-pointer inline-flex items-center gap-2 text-xs"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Delete Sample Transactions & Start Fresh</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">Press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[11px] font-mono">Esc</kbd> or click Close to return to Dashboard</span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-2 text-xs"
          >
            <X className="w-4 h-4" />
            <span>Close & Return to Dashboard</span>
          </button>
        </div>
      </motion.div>

      {/* Snapshot Inspection Details Modal Overlay */}
      {inspectingSnapshot && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setInspectingSnapshot(null);
          }}
          className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
        >
          <div className="bg-slate-900 border border-slate-700 text-white rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-indigo-400" />
                <h3 className="font-extrabold text-sm text-white">
                  JSON Snapshot Inspection Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingSnapshot(null)}
                className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-850 p-3.5 rounded-xl border border-slate-800 font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px] font-sans font-bold uppercase tracking-wider">Snapshot ID:</span>
                  <span className="text-indigo-300 font-bold truncate block">{inspectingSnapshot.id}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-sans font-bold uppercase tracking-wider">File Size:</span>
                  <span className="text-emerald-400 font-bold block">{getSnapshotFileSize(inspectingSnapshot)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-sans font-bold uppercase tracking-wider">Captured Timestamp:</span>
                  <span className="text-slate-200 block text-[11px]">{inspectingSnapshot.displayDate || inspectingSnapshot.timestamp}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] font-sans font-bold uppercase tracking-wider">Trigger Source:</span>
                  <span className="text-amber-300 block text-[11px] font-sans font-semibold">{inspectingSnapshot.triggerReason}</span>
                </div>
              </div>

              <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 space-y-2">
                <span className="text-slate-300 font-bold block text-xs">Record Counts Breakdown:</span>
                <div className="grid grid-cols-3 gap-2 text-slate-200 text-center font-mono text-[11px]">
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-indigo-400 font-bold block text-base">{inspectingSnapshot.counts?.bills ?? inspectingSnapshot.data?.bills?.length ?? 0}</span>
                    <span className="text-[10px] text-slate-400 font-sans uppercase font-bold">Bills</span>
                  </div>
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-emerald-400 font-bold block text-base">{inspectingSnapshot.counts?.parties ?? inspectingSnapshot.data?.parties?.length ?? 0}</span>
                    <span className="text-[10px] text-slate-400 font-sans uppercase font-bold">Parties</span>
                  </div>
                  <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                    <span className="text-amber-400 font-bold block text-base">{inspectingSnapshot.counts?.inventory ?? inspectingSnapshot.data?.inventory?.length ?? 0}</span>
                    <span className="text-[10px] text-slate-400 font-sans uppercase font-bold">Inventory</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  handleQuickRestoreSnapshot(inspectingSnapshot);
                  setInspectingSnapshot(null);
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Quick Restore Snapshot</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectingSnapshot(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};
