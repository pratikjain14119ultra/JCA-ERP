import React, { useState, useEffect } from 'react';
import { AnimatePresence } from 'motion/react';
import { Bill, Party, CustomerPayment, ManufacturerPayment, InventoryItem, InventoryMovement, Expense, FixedDeposit, DeliveryChallan, CreditDebitNote, RecurringBill, RecurringFrequency, CatalogProduct, QueuedWhatsAppReminder, SalePurchaseLink } from './types';
import {
  loadSalePurchaseLinks,
  saveSalePurchaseLinks,
  upsertSalePurchaseLink,
  removeSalePurchaseLink,
  createSalePurchaseLink,
  getBillPreGstSale,
  getBillPreGstPurchase,
  SALE_PURCHASE_LINKS_KEY,
} from './utils/salePurchaseLinks';
import { SalePurchaseLinkingHub } from './components/SalePurchaseLinkingHub';
import { encryptVaultData, decryptVaultData } from './utils/vaultCrypto';
import { Navbar, ActiveTab } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { BillsList } from './components/BillsList';
import { BillDetailModal } from './components/BillDetailModal';
import { BillForm } from './components/BillForm';
import { CustomerLedger } from './components/CustomerLedger';
import { ManufacturerLedger } from './components/ManufacturerLedger';
import { ExcelImporter } from './components/ExcelImporter';
import { UnitConverter } from './components/UnitConverter';
import { InvoiceDesigner } from './components/InvoiceDesigner';
import { OfflineActivitySyncTab } from './components/OfflineActivitySyncTab';
import { SqliteCostingHub } from './components/SqliteCostingHub';
import { MigrateDataModal } from './components/MigrateDataModal';
import { UploadInstructionsModal } from './components/UploadInstructionsModal';
import { FollowUpHub } from './components/FollowUpHub';
import { BackupSettingsModal } from './components/BackupSettingsModal';

// New Features Modals & Views
import { InstallGuideModal } from './components/InstallGuideModal';
import { NonGstVaultModal } from './components/NonGstVaultModal';
import { BagPriceCalculatorModal } from './components/BagPriceCalculatorModal';
import { AIAssistantModal } from './components/AIAssistantModal';
import { ERPGuideCopilot } from './components/ERPGuideCopilot';
import { GSTCheckerModal } from './components/GSTCheckerModal';
import { InventoryManager } from './components/InventoryManager';
import { ArtworkManager } from './components/ArtworkManager';
import { BankStatementImporter } from './components/BankStatementImporter';
import { BankReconciliationReport } from './components/BankReconciliationReport';
import { ExpenseAndCaHub } from './components/ExpenseAndCaHub';
import { DeliveryChallanHub } from './components/DeliveryChallanHub';
import { CreditDebitNoteHub } from './components/CreditDebitNoteHub';
import { PaymentQRModal } from './components/PaymentQRModal';
import { RecurringBillsHub } from './components/RecurringBillsHub';
import { DataRecoveryModal } from './components/DataRecoveryModal';
import { BulkWhatsAppModal } from './components/BulkWhatsAppModal';
import { MasterFeatureCatalogModal } from './components/MasterFeatureCatalogModal';
import { UpdateUtilityModal } from './components/UpdateUtilityModal';
import { OnboardingChecklistModal } from './components/OnboardingChecklistModal';
import { UpdateDialog } from './components/VersionUpdateNotifier';
import { GlobalCommandPalette } from './components/GlobalCommandPalette';
import { AdminControlHub } from './components/AdminControlHub';
import { SessionLockOverlay } from './components/SessionLockOverlay';
import { RecentActionsModal } from './components/RecentActionsModal';
import { RecentBulkActionToast } from './components/RecentBulkActionToast';
import { AutomatedBillExtractorModal } from './components/AutomatedBillExtractorModal';
import { BulkQueueReviewModal } from './components/BulkQueueReviewModal';
import { SmartInvoiceImporter } from './components/SmartInvoiceImporter';
import { ReportsCenterModal } from './components/ReportsCenterModal';
import { LowStockLoginToast } from './components/LowStockLoginToast';
import { ShieldCheck, X, AlertTriangle, Lock } from 'lucide-react';
import { saveAutoSnapshot, getAutoSnapshots, DataSnapshot, AppStateSnapshotData } from './utils/snapshotManager';
import { recordRecentBulkAction } from './utils/recentActionsManager';
import { checkAndTriggerAutoBackup } from './utils/autoBackupEngine';
import { recordOfflineAction } from './components/OfflineSyncManager';
import { formatCurrency, isOverdue } from './utils/formatters';
import { computeProfitAndMargin, computeBalanceDue, computePaymentStatus, round2 } from './utils/billingMath';
import {
  notifyStorageSynced,
  debouncedSaveToStorage,
  setupCrossTabSyncListener,
  flushAllPendingWrites,
} from './utils/storageSync';
import { checkAndAutoCreateTaskForBill } from './utils/smartSuggestions';
import { ChangesSavedToast, notifyChangesSaved } from './components/ChangesSavedToast';
import { isAutoEmailOnSaveEnabled, autoDispatchInvoiceEmail } from './utils/emailInvoiceManager';
import { recordAuditLog } from './utils/auditLogger';
import { getActiveRoleId, getAllRoles, checkModulePermission, AppPermissionModule } from './utils/rbacEngine';
import { CURRENT_APP_VERSION, isAppInReadOnlyMode } from './utils/VersionManager';
import { useStartupIntegrityCheck } from './hooks/useStartupIntegrityCheck';
import { initDatabase } from './utils/database';
import { loadErpStateFromDisk, saveErpStateToDisk } from './utils/persistenceEngine';
import { getStoredGoLiveDate, saveGoLiveDate } from './utils/goLiveUtils';
import { isNonGstVaultBill } from './utils/formatters';

function serializeBillsForStorage(billsList: Bill[], pin: string): any[] {
  return billsList.map((b) => {
    const isVault = isNonGstVaultBill(b);
    if (isVault) {
      return {
        id: b.id,
        isEncryptedVault: true,
        encryptedPayload: encryptVaultData(b, pin),
      };
    }
    return b;
  });
}

function deserializeBillsFromStorage(rawList: any[], pin: string): Bill[] {
  if (!Array.isArray(rawList)) return [];
  const fallbackPin = '1234';
  const result: Bill[] = [];
  for (const entry of rawList) {
    if (entry && entry.isEncryptedVault && typeof entry.encryptedPayload === 'string') {
      const decrypted =
        decryptVaultData<Bill>(entry.encryptedPayload, pin) ||
        decryptVaultData<Bill>(entry.encryptedPayload, fallbackPin);
      if (decrypted && decrypted.id) {
        result.push(decrypted);
      }
    } else if (entry && entry.id) {
      result.push(entry as Bill);
    }
  }
  return result;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isSessionLocked, setIsSessionLocked] = useState(false);
  const [isReadOnlyActive, setIsReadOnlyActive] = useState(() => isAppInReadOnlyMode());

  // Collapsible Enterprise Sidebar State Persistence
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('jainam_sidebar_state') === 'collapsed';
  });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  const handleToggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('jainam_sidebar_state', next ? 'collapsed' : 'expanded');
      return next;
    });
  };

  // Startup Database Schema Integrity Check & Auto-Repair Sentinel
  const { integrityStatus, showIntegrityBanner, dismissBanner } = useStartupIntegrityCheck();

  // Listen for Read-Only safeguard mode events during simulated installation
  useEffect(() => {
    const handleReadOnlyEvent = (e: any) => {
      setIsReadOnlyActive(Boolean(e.detail?.enabled));
    };
    window.addEventListener('app_readonly_state_changed', handleReadOnlyEvent);
    return () => window.removeEventListener('app_readonly_state_changed', handleReadOnlyEvent);
  }, []);

  // 60-Minute Inactivity Auto-Lock Sentinel
  useEffect(() => {
    const INACTIVITY_TIMEOUT_MS = 60 * 60 * 1000; // 60 minutes
    let inactivityTimer: any;

    const resetTimer = () => {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      inactivityTimer = setTimeout(() => {
        setIsSessionLocked(true);
        recordAuditLog(
          'ADMIN_LOCK_TRIGGERED',
          'Security',
          'Application session automatically locked after 60 minutes of inactivity.',
          undefined,
          { timeoutMinutes: 60 },
          'Security Sentinel',
          'warning'
        );
      }, INACTIVITY_TIMEOUT_MS);
    };

    const activityEvents = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    const handleManualLockTrigger = () => {
      setIsSessionLocked(true);
    };
    window.addEventListener('trigger_session_lock', handleManualLockTrigger);

    resetTimer();

    return () => {
      if (inactivityTimer) clearTimeout(inactivityTimer);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetTimer));
      window.removeEventListener('trigger_session_lock', handleManualLockTrigger);
    };
  }, []);

  // LocalStorage persistence helpers - defaults strictly to [] so demo mocks never re-inject
  const [bills, setBills] = useState<Bill[]>(() => {
    const saved = localStorage.getItem('jainam_bills_data');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        const storedPin = localStorage.getItem('jainam_nongst_pin') || '1234';
        if (Array.isArray(parsed)) return deserializeBillsFromStorage(parsed, storedPin);
      } catch (e) {}
    }
    return [];
  });

  const [parties, setParties] = useState<Party[]>(() => {
    const saved = localStorage.getItem('jainam_parties_data');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [salePurchaseLinks, setSalePurchaseLinks] = useState<SalePurchaseLink[]>(() =>
    loadSalePurchaseLinks()
  );

  const handleUpsertSalePurchaseLink = (nextLink: SalePurchaseLink) => {
    setSalePurchaseLinks((prev) => upsertSalePurchaseLink(prev, nextLink));
  };

  const handleRemoveSalePurchaseLink = (linkId: string) => {
    setSalePurchaseLinks((prev) => removeSalePurchaseLink(prev, linkId));
  };

  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    const saved = localStorage.getItem('jainam_inventory_data');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>(() => {
    const saved = localStorage.getItem('jainam_inventory_movements');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem('jainam_expenses_data');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [fixedDeposits, setFixedDeposits] = useState<FixedDeposit[]>(() => {
    const saved = localStorage.getItem('jainam_fds_data');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [deliveryChallans, setDeliveryChallans] = useState<DeliveryChallan[]>(() => {
    const saved = localStorage.getItem('jainam_delivery_challans');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [creditDebitNotes, setCreditDebitNotes] = useState<CreditDebitNote[]>(() => {
    const saved = localStorage.getItem('jainam_credit_debit_notes');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Recurring Bills State - defaults to [] to prevent mock re-injection
  const [recurringBills, setRecurringBills] = useState<RecurringBill[]>(() => {
    const saved = localStorage.getItem('jainam_recurring_bills');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Product Catalog State - defaults strictly to [] for clean launch guarantee
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>(() => {
    const saved = localStorage.getItem('jainam_catalog_products');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  const [isPaymentQROpen, setIsPaymentQROpen] = useState(false);
  const [isAdminControlOpen, setIsAdminControlOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [selectedManufacturerId, setSelectedManufacturerId] = useState<string>('');

  const handleSelectParty = (party: Party) => {
    if (party.type === 'customer') {
      setSelectedCustomerId(party.id);
      setActiveTab('client-ledgers');
    } else if (party.type === 'manufacturer') {
      setSelectedManufacturerId(party.id);
      setActiveTab('manufacturer-ledgers');
    }
  };

  // Cross-Tab Concurrency & Sync Coordinator
  useEffect(() => {
    const unsubscribe = setupCrossTabSyncListener({
      onBillsUpdate: (newBills) => {
        const activePin = localStorage.getItem('jainam_nongst_pin') || '1234';
        setBills(deserializeBillsFromStorage(newBills, activePin));
      },
      onPartiesUpdate: (newParties) => setParties(newParties),
      onInventoryUpdate: (newInventory) => setInventory(newInventory),
      onGenericUpdate: (key, data) => {
        if (key === 'jainam_delivery_challans' && Array.isArray(data)) setDeliveryChallans(data);
        else if (key === 'jainam_credit_debit_notes' && Array.isArray(data)) setCreditDebitNotes(data);
        else if (key === 'jainam_recurring_bills' && Array.isArray(data)) setRecurringBills(data);
        else if (key === 'jainam_catalog_products' && Array.isArray(data)) setCatalogProducts(data);
      },
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    debouncedSaveToStorage('jainam_delivery_challans', deliveryChallans, 'Saved Delivery Challans');
  }, [deliveryChallans]);

  useEffect(() => {
    debouncedSaveToStorage('jainam_credit_debit_notes', creditDebitNotes, 'Saved Credit/Debit Notes');
  }, [creditDebitNotes]);

  useEffect(() => {
    debouncedSaveToStorage('jainam_recurring_bills', recurringBills, 'Saved Recurring Bills');
  }, [recurringBills]);

  useEffect(() => {
    debouncedSaveToStorage('jainam_catalog_products', catalogProducts, 'Saved Catalog Products');
  }, [catalogProducts]);

  const handleAddOrUpdateCatalogProduct = (product: CatalogProduct) => {
    setCatalogProducts((prev) => {
      const exists = prev.some((p) => p.id === product.id);
      if (exists) {
        return prev.map((p) => (p.id === product.id ? product : p));
      }
      return [product, ...prev];
    });
    notifyChangesSaved('Changes Saved');
  };

  const handleDeleteCatalogProduct = (id: string) => {
    setCatalogProducts((prev) => prev.filter((p) => p.id !== id));
  };

  // Handler to add recurring bill template
  const handleAddRecurringBill = (newTemplate: RecurringBill) => {
    setRecurringBills((prev) => [newTemplate, ...prev]);
    recordOfflineAction('CREATE_BILL', `Created Recurring Template "${newTemplate.title}"`);
  };

  const handleUpdateRecurringBill = (updatedTemplate: RecurringBill) => {
    setRecurringBills((prev) =>
      prev.map((r) => (r.id === updatedTemplate.id ? updatedTemplate : r))
    );
  };

  const handleDeleteRecurringBill = (id: string) => {
    setRecurringBills((prev) => prev.filter((r) => r.id !== id));
  };

  // Helper function to advance due date
  const advanceDueDate = (day: number, frequency: RecurringFrequency, baseDateStr?: string): string => {
    const base = baseDateStr ? new Date(baseDateStr) : new Date();
    let year = base.getFullYear();
    let month = base.getMonth();

    if (frequency === 'monthly') month += 1;
    else if (frequency === 'bi_monthly') month += 2;
    else if (frequency === 'quarterly') month += 3;
    else if (frequency === 'yearly') month += 12;

    const nextDate = new Date(year, month, Math.min(day, 28));
    return nextDate.toISOString().split('T')[0];
  };

  // Generate real Bills from Templates
  const handleGenerateBillsFromTemplates = (templates: RecurringBill[]) => {
    if (templates.length === 0) return;

    const todayStr = new Date().toISOString().split('T')[0];
    const dueDateStr = new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0];

    const generatedBills: Bill[] = [];
    let currentSeq = nextBillSeq;

    const updatedTemplates = recurringBills.map((rb) => {
      const isTarget = templates.some((t) => t.id === rb.id);
      if (!isTarget) return rb;

      const billNum =
        rb.customerTaxType === 'gst'
          ? `${billPrefix}${String(currentSeq).padStart(3, '0')}`
          : `EST/2026/${String(currentSeq).padStart(3, '0')}`;

      currentSeq++;

      const netProf = rb.totalSaleAmount - rb.totalCostAmount;
      const marginPct = rb.totalSaleAmount > 0 ? (netProf / rb.totalSaleAmount) * 100 : 0;

      const newBill: Bill = {
        id: `bill_rec_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        masterRefNo: billNum,
        billNumber: billNum,
        date: todayStr,
        dueDate: dueDateStr,
        customerId: rb.customerId,
        customerName: rb.customerName,
        customerCity: rb.customerCity,
        customerAddress: rb.customerAddress,
        customerGstin: rb.customerGstin,
        customerTaxType: rb.customerTaxType,
        manufacturerId: rb.manufacturerId,
        manufacturerName: rb.manufacturerName,
        manufacturerTaxType: rb.manufacturerTaxType,
        items: rb.items,
        subtotalSale: rb.subtotalSale,
        gstAmountSale: rb.gstAmountSale,
        totalSaleAmount: rb.totalSaleAmount,
        subtotalCost: rb.subtotalCost,
        gstAmountCost: rb.gstAmountCost,
        totalCostAmount: rb.totalCostAmount,
        netProfit: netProf,
        profitMarginPercent: marginPct,
        customerPaidAmount: 0,
        customerBalanceDue: rb.totalSaleAmount,
        customerPaymentStatus: 'unpaid',
        customerPayments: [],
        manufacturerPaidAmount: 0,
        manufacturerBalanceDue: rb.totalCostAmount,
        manufacturerPaymentStatus: 'unpaid',
        manufacturerPayments: [],
        orderStatus: 'pending',
      };


      generatedBills.push(newBill);

      const nextDue = advanceDueDate(rb.dayOfMonth, rb.frequency, todayStr);

      return {
        ...rb,
        lastGeneratedDate: todayStr,
        nextDueDate: nextDue,
        totalGeneratedCount: rb.totalGeneratedCount + 1,
      };
    });

    setNextBillSeq(currentSeq);
    setBills((prev) => [...generatedBills, ...prev]);
    setRecurringBills(updatedTemplates);

    recordOfflineAction('CREATE_BILL', `Generated ${generatedBills.length} recurring bill(s)`);
    notifyChangesSaved(`⚡ Successfully generated ${generatedBills.length} recurring bill(s)! Added to Bills & Costing register.`);
  };



  const handleAddExpense = (newExpense: Expense) => {
    setExpenses((prev) => [newExpense, ...prev]);
    recordOfflineAction('EXPENSE', `Added Expense ${formatCurrency(newExpense.amount)} (${newExpense.category})`);
  };

  const handleUpdateExpense = (updatedExpense: Expense) => {
    setExpenses((prev) => prev.map((e) => (e.id === updatedExpense.id ? updatedExpense : e)));
    recordOfflineAction('EXPENSE', `Updated Expense ${formatCurrency(updatedExpense.amount)} (${updatedExpense.category})`);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  const handleAddFixedDeposit = (newFd: FixedDeposit) => {
    setFixedDeposits((prev) => [newFd, ...prev]);
    recordOfflineAction('EXPENSE', `Added FD ${formatCurrency(newFd.principalAmount)} (${newFd.bankName})`);
  };

  const handleDeleteFixedDeposit = (id: string) => {
    setFixedDeposits((prev) => prev.filter((fd) => fd.id !== id));
  };



  // Non-GST Vault State - Locked by default for privacy/stealth
  const [isNonGstUnlocked, setIsNonGstUnlocked] = useState(false);
  const [ledgerSeriesFilter, setLedgerSeriesFilter] = useState<'gst' | 'non_gst' | 'master'>('gst');

  useEffect(() => {
    if (!isNonGstUnlocked && ledgerSeriesFilter !== 'gst') {
      setLedgerSeriesFilter('gst');
    }
  }, [isNonGstUnlocked, ledgerSeriesFilter]);
  const [nonGstPin, setNonGstPin] = useState(() => {
    return localStorage.getItem('jainam_nongst_pin') || '1234';
  });

  // Global Stealth Keyboard Shortcut: Ctrl + G / Cmd + G opens Secret Non-GST Vault
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'g' || e.key === 'G')) {
        e.preventDefault();
        setIsNonGstVaultOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Modals state
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [billPrintTriggerCount, setBillPrintTriggerCount] = useState<number>(0);

  // Global Keyboard Shortcut: Alt + P triggers Print action when BillDetailModal is active (selectedBill !== null)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'p' || e.key === 'P')) {
        if (selectedBill) {
          e.preventDefault();
          setBillPrintTriggerCount((prev) => prev + 1);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBill]);
  const [billToDuplicate, setBillToDuplicate] = useState<Bill | null>(null);
  const [billToEdit, setBillToEdit] = useState<Bill | null>(null);
  const [isNewBillOpen, setIsNewBillOpen] = useState<boolean>(false);
  // Guided Tour / Easy Mode State for non-computer-savvy users
  const [isEasyMode, setIsEasyMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('jainam_easy_mode_enabled') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleEasyMode = (enabled: boolean) => {
    setIsEasyMode(enabled);
    localStorage.setItem('jainam_easy_mode_enabled', enabled ? 'true' : 'false');
  };

  const [isUploadHelpOpen, setIsUploadHelpOpen] = useState<boolean>(false);
  const [isBackupSettingsOpen, setIsBackupSettingsOpen] = useState<boolean>(false);

  // New Modals
  const [isInstallGuideOpen, setIsInstallGuideOpen] = useState<boolean>(false);
  const [isNonGstVaultOpen, setIsNonGstVaultOpen] = useState<boolean>(false);
  const [isBagCalculatorOpen, setIsBagCalculatorOpen] = useState<boolean>(false);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState<boolean>(false);
  const [isERPGuideOpen, setIsERPGuideOpen] = useState<boolean>(false);
  const [isGSTCheckerOpen, setIsGSTCheckerOpen] = useState<boolean>(false);
  const [isDataRecoveryOpen, setIsDataRecoveryOpen] = useState<boolean>(false);
  const [isRecentActionsOpen, setIsRecentActionsOpen] = useState<boolean>(false);
  const [isBulkWhatsAppOpen, setIsBulkWhatsAppOpen] = useState<boolean>(false);
  const [isMasterCatalogOpen, setIsMasterCatalogOpen] = useState<boolean>(false);
  const [isUpdateUtilityOpen, setIsUpdateUtilityOpen] = useState<boolean>(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [isMigrateModalOpen, setIsMigrateModalOpen] = useState<boolean>(false);
  const [isAutoExtractorOpen, setIsAutoExtractorOpen] = useState<boolean>(false);
  const [isBulkQueueOpen, setIsBulkQueueOpen] = useState<boolean>(false);
  const [isSmartImporterOpen, setIsSmartImporterOpen] = useState<boolean>(false);
  const [smartImporterInitialFiles, setSmartImporterInitialFiles] = useState<File[] | undefined>(undefined);
  const [isReportsCenterOpen, setIsReportsCenterOpen] = useState<boolean>(false);
  const [autoExtractorDocType, setAutoExtractorDocType] = useState<'sales_bill' | 'purchase_bill'>('sales_bill');
  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>('');
  const [preselectedWhatsAppBillIds, setPreselectedWhatsAppBillIds] = useState<string[]>([]);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);

  const handleOpenSmartImporter = (files?: File[], docType: 'sales_bill' | 'purchase_bill' = 'sales_bill') => {
    setAutoExtractorDocType(docType);
    setSmartImporterInitialFiles(files && files.length > 0 ? files : undefined);
    setIsSmartImporterOpen(true);
  };

  // Global Keyboard Shortcut for Command Palette (Cmd+K / Ctrl+K)
  useEffect(() => {
    const handleGlobalPaletteKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalPaletteKey);
    return () => window.removeEventListener('keydown', handleGlobalPaletteKey);
  }, []);

  // WhatsApp Scheduled Reminders Queue State
  const [whatsapp_reminders_queue, setWhatsappRemindersQueue] = useState<QueuedWhatsAppReminder[]>(() => {
    const saved = localStorage.getItem('whatsapp_reminders_queue');
    if (saved !== null) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });

  // Sync whatsapp_reminders_queue to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('whatsapp_reminders_queue', JSON.stringify(whatsapp_reminders_queue));
    } catch (e) {
      console.error('Failed to save whatsapp_reminders_queue to localStorage', e);
    }
  }, [whatsapp_reminders_queue]);

  // Listen for global open_bill_extractor custom event
  useEffect(() => {
    const handleOpenExtractor = (e: any) => {
      const docType = e.detail?.docType === 'purchase_bill' ? 'purchase_bill' : 'sales_bill';
      handleOpenSmartImporter(undefined, docType);
    };
    window.addEventListener('open_bill_extractor', handleOpenExtractor);
    return () => window.removeEventListener('open_bill_extractor', handleOpenExtractor);
  }, []);

  // Listen for global open_bulk_queue_wizard custom event
  useEffect(() => {
    const handleOpenBulkQueue = () => {
      handleOpenSmartImporter(undefined, 'sales_bill');
    };
    window.addEventListener('open_bulk_queue_wizard', handleOpenBulkQueue);
    return () => window.removeEventListener('open_bulk_queue_wizard', handleOpenBulkQueue);
  }, []);

  // RBAC Current Role State & Listener
  const [currentRoleId, setCurrentRoleId] = useState<string>(() => getActiveRoleId());
  const [allDefinedRoles, setAllDefinedRoles] = useState(() => getAllRoles());

  useEffect(() => {
    const handleRoleChanged = (e: any) => {
      const newRole = e.detail?.roleId || getActiveRoleId();
      setCurrentRoleId(newRole);
      setAllDefinedRoles(getAllRoles());
    };
    window.addEventListener('rbac_role_changed', handleRoleChanged);
    return () => window.removeEventListener('rbac_role_changed', handleRoleChanged);
  }, []);

  // 6-Hour Automated Version Check Hook comparing localStorage with runtime constant
  useEffect(() => {
    const checkVersionPeriodic = () => {
      try {
        const storedVer = localStorage.getItem('app_version');
        if (!storedVer) {
          localStorage.setItem('app_version', CURRENT_APP_VERSION);
        } else if (storedVer !== CURRENT_APP_VERSION) {
          // Trigger OTA update prompt
          localStorage.setItem('jainam_simulated_update_available', 'true');
          window.dispatchEvent(new Event('check_for_updates'));
        }
      } catch (e) {
        console.error('Failed to run periodic version check', e);
      }
    };

    // Initial check on mount
    checkVersionPeriodic();

    // Run periodic interval every 6 hours (21,600,000 ms)
    const interval = setInterval(checkVersionPeriodic, 6 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Initialize local SQLite database connection on mount for fast relational queries
  useEffect(() => {
    initDatabase().catch((err) => {
      console.warn('[App] SQLite database initialization note:', err);
    });
  }, []);

  // Helper to test if current active role can view or write to a module
  const canAccessModule = (module: AppPermissionModule, requiredLevel: 'read' | 'write' | 'full' = 'read') => {
    // Universal access for batch importer and visual dropzone (zero RBAC restrictions)
    if ((module as string) === 'importer' || (module as string) === 'bank-importer') {
      return true;
    }
    return checkModulePermission(module, requiredLevel, allDefinedRoles);
  };

  const handleOpenBulkWhatsApp = (preselectedIds?: string[]) => {
    setPreselectedWhatsAppBillIds(preselectedIds || []);
    setIsBulkWhatsAppOpen(true);
  };

  // Helper to extract current state payload for snapshots
  const getCurrentAppState = (): AppStateSnapshotData => ({
    bills,
    parties,
    inventory,
    inventoryMovements,
    expenses,
    fixedDeposits,
    deliveryChallans,
    creditDebitNotes,
    recurringBills,
  });

  // Handle Snapshot Restoration
  const handleRestoreSnapshotData = (snapshot: DataSnapshot) => {
    // Preserve current state before overwriting with snapshot
    saveAutoSnapshot(`Pre-restoration snapshot (before applying ${snapshot.displayDate})`, getCurrentAppState());

    const data = snapshot.data;
    if (data.bills) setBills(data.bills);
    if (data.parties) setParties(data.parties);
    if (data.inventory) setInventory(data.inventory);
    if (data.inventoryMovements) setInventoryMovements(data.inventoryMovements);
    if (data.expenses) setExpenses(data.expenses);
    if (data.fixedDeposits) setFixedDeposits(data.fixedDeposits);
    if (data.deliveryChallans) setDeliveryChallans(data.deliveryChallans);
    if (data.creditDebitNotes) setCreditDebitNotes(data.creditDebitNotes);
    if (data.recurringBills) setRecurringBills(data.recurringBills);

    recordAuditLog(
      'DATA_RESTORE',
      'System',
      `Restored snapshot from ${snapshot.displayDate} with ${data.bills?.length || 0} bill(s) and ${data.parties?.length || 0} party record(s)`,
      snapshot.id,
      { snapshotDate: snapshot.displayDate, billsRestored: data.bills?.length, partiesRestored: data.parties?.length },
      'Super Admin',
      'warning'
    );
  };

  // Handle Recent Bulk Action State Reversion / Undo
  const handleRestoreRecentActionSnapshot = (snapshotData: AppStateSnapshotData, actionTitle: string) => {
    // Preserve current state before overwriting with snapshot (allows undoing the undo)
    saveAutoSnapshot(`Pre-undo snapshot (before reverting ${actionTitle})`, getCurrentAppState());

    if (snapshotData.bills) setBills(snapshotData.bills);
    if (snapshotData.parties) setParties(snapshotData.parties);
    if (snapshotData.inventory) setInventory(snapshotData.inventory);
    if (snapshotData.inventoryMovements) setInventoryMovements(snapshotData.inventoryMovements);
    if (snapshotData.expenses) setExpenses(snapshotData.expenses);
    if (snapshotData.fixedDeposits) setFixedDeposits(snapshotData.fixedDeposits);
    if (snapshotData.deliveryChallans) setDeliveryChallans(snapshotData.deliveryChallans);
    if (snapshotData.creditDebitNotes) setCreditDebitNotes(snapshotData.creditDebitNotes);
    if (snapshotData.recurringBills) setRecurringBills(snapshotData.recurringBills);

    notifyStorageSynced(`✓ Reverted "${actionTitle}". Previous database snapshot restored.`);
  };

  const handleExportAllData = () => {
    const exportPayload = {
      exportDate: new Date().toISOString(),
      version: `v${CURRENT_APP_VERSION}`,
      appState: getCurrentAppState(),
    };
    const jsonStr = JSON.stringify(exportPayload, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Jainam_ERP_Backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Bill Sequence State (Persisted to LocalStorage & derived from existing bills if absent)
  const [billPrefix, setBillPrefix] = useState<string>(() => {
    if (typeof window === 'undefined') return 'JP-2627-';
    return localStorage.getItem('jainam_bill_prefix') || 'JP-2627-';
  });
  const [nextBillSeq, setNextBillSeq] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const savedSeq = parseInt(localStorage.getItem('jainam_next_bill_seq') || '', 10);
    if (!Number.isNaN(savedSeq) && savedSeq >= 1) return savedSeq;
    const maxFromBills = bills.reduce((max, b) => {
      const m = String(b.billNumber || '').match(/(\d+)\s*$/);
      const num = m ? parseInt(m[1], 10) : 0;
      return num > max ? num : max;
    }, 0);
    return maxFromBills + 1;
  });

  const [goLiveDate, setGoLiveDate] = useState<string>(() => getStoredGoLiveDate());

  useEffect(() => {
    saveGoLiveDate(goLiveDate);
  }, [goLiveDate]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('jainam_bill_prefix', billPrefix);
    }
  }, [billPrefix]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('jainam_next_bill_seq', String(nextBillSeq));
    }
  }, [nextBillSeq]);

  // Hydrate from local disk (/api/db or Electron IPC) once if browser cache is completely empty
  const hasHydratedDiskRef = React.useRef(false);
  const isDiskHydratedRef = React.useRef(false);
  useEffect(() => {
    if (hasHydratedDiskRef.current) return;
    hasHydratedDiskRef.current = true;
    const hasLocalBills = Boolean(localStorage.getItem('jainam_bills_data'));
    const hasLocalParties = Boolean(localStorage.getItem('jainam_parties_data'));
    if (hasLocalBills || hasLocalParties) {
      isDiskHydratedRef.current = true;
      return;
    }

    loadErpStateFromDisk()
      .then((disk) => {
        if (!disk) return;
        const activePin = localStorage.getItem('jainam_nongst_pin') || '1234';
        if (Array.isArray(disk.bills) && disk.bills.length > 0) {
          setBills(deserializeBillsFromStorage(disk.bills, activePin));
        }
        if (Array.isArray(disk.parties) && disk.parties.length > 0) {
          setParties(disk.parties);
        }
        const diskInv = Array.isArray(disk.inventory) ? disk.inventory : disk.inventoryItems;
        if (Array.isArray(diskInv) && diskInv.length > 0) {
          setInventory(diskInv);
        }
        if (Array.isArray(disk.expenses) && disk.expenses.length > 0) {
          setExpenses(disk.expenses);
        }
        if (Array.isArray(disk.deliveryChallans) && disk.deliveryChallans.length > 0) {
          setDeliveryChallans(disk.deliveryChallans);
        }
        if (Array.isArray(disk.creditDebitNotes) && disk.creditDebitNotes.length > 0) {
          setCreditDebitNotes(disk.creditDebitNotes);
        }
        if (Array.isArray(disk.recurringBills) && disk.recurringBills.length > 0) {
          setRecurringBills(disk.recurringBills);
        }
        if (typeof disk.billPrefix === 'string' && disk.billPrefix.trim()) {
          setBillPrefix(disk.billPrefix);
        }
        if (typeof disk.nextBillSeq === 'number' && disk.nextBillSeq >= 1) {
          setNextBillSeq(disk.nextBillSeq);
        }
        if (typeof disk.goLiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(disk.goLiveDate)) {
          setGoLiveDate(disk.goLiveDate);
        }
      })
      .catch((err) => console.warn('[PersistenceEngine] Startup disk hydration notice:', err))
      .finally(() => {
        isDiskHydratedRef.current = true;
      });
  }, []);

  // Debounced background sync to local disk (/api/db + SQLite relational sync + Electron IPC)
  const diskSyncInitialSkipRef = React.useRef(true);
  useEffect(() => {
    if (diskSyncInitialSkipRef.current) {
      diskSyncInitialSkipRef.current = false;
      return;
    }
    if (!isDiskHydratedRef.current) {
      return;
    }
    const timer = setTimeout(() => {
      saveErpStateToDisk({
        bills: serializeBillsForStorage(bills, nonGstPin),
        parties,
        inventory,
        inventoryItems: inventory,
        inventoryMovements,
        catalogProducts,
        expenses,
        fixedDeposits,
        deliveryChallans,
        creditDebitNotes,
        recurringBills,
        billPrefix,
        nextBillSeq,
        goLiveDate,
      }).catch((err) => console.warn('[PersistenceEngine] Background disk sync notice:', err));
    }, 1500);
    return () => clearTimeout(timer);
  }, [
    bills,
    parties,
    inventory,
    inventoryMovements,
    catalogProducts,
    expenses,
    fixedDeposits,
    deliveryChallans,
    creditDebitNotes,
    recurringBills,
    billPrefix,
    nextBillSeq,
    goLiveDate,
    nonGstPin,
  ]);

  // 24-Hour Automated Backup Toast State
  const [autoBackupToast, setAutoBackupToast] = useState<{ show: boolean; filename: string; timestamp: string } | null>(null);

  useEffect(() => {
    const runAutoBackupCheck = () => {
      const appData = {
        bills,
        parties,
        inventory,
        inventoryMovements,
        expenses,
        fixedDeposits,
        deliveryChallans,
        creditDebitNotes,
        recurringBills,
        catalogProducts,
        startingBillSeq: nextBillSeq,
        billPrefix,
        goLiveDate,
      };

      checkAndTriggerAutoBackup(appData, () => {
        // Silent 24-hour snapshot saved to localStorage/disk without interrupting the user
        notifyStorageSynced('Silent 24-hour snapshot saved');
      });
    };

    // Run check on mount after short delay (3s) to allow initial data load
    const timerOnMount = setTimeout(runAutoBackupCheck, 3000);

    // Periodically check every 60 seconds of active use
    const interval = setInterval(runAutoBackupCheck, 60000);

    return () => {
      clearTimeout(timerOnMount);
      clearInterval(interval);
    };
  }, [
    bills,
    parties,
    inventory,
    inventoryMovements,
    expenses,
    fixedDeposits,
    deliveryChallans,
    creditDebitNotes,
    recurringBills,
    catalogProducts,
    nextBillSeq,
    billPrefix,
  ]);

  // Debounced Sync to LocalStorage on change with Stealth Vault encryption & concurrency protection
  useEffect(() => {
    const serialized = serializeBillsForStorage(bills, nonGstPin);
    debouncedSaveToStorage('jainam_bills_data', serialized, 'Saved Bills Data');
  }, [bills, nonGstPin]);

  useEffect(() => {
    debouncedSaveToStorage('jainam_parties_data', parties, 'Saved Parties Data');
  }, [parties]);

  useEffect(() => {
    debouncedSaveToStorage('jainam_inventory_data', inventory, 'Saved Inventory Data');
  }, [inventory]);

  const handleUpdateInventoryThreshold = (itemId: string, newThreshold: number) => {
    setInventory((prev) =>
      prev.map((item) =>
        item.id === itemId ? { ...item, minAlertThreshold: newThreshold } : item
      )
    );
    notifyChangesSaved('Changes Saved');
  };

  useEffect(() => {
    debouncedSaveToStorage('jainam_inventory_movements', inventoryMovements, 'Saved Inventory Movements');
  }, [inventoryMovements]);

  useEffect(() => {
    debouncedSaveToStorage('jainam_expenses_data', expenses, 'Saved Expenses Data');
  }, [expenses]);

  useEffect(() => {
    debouncedSaveToStorage('jainam_fds_data', fixedDeposits, 'Saved FDs Data');
  }, [fixedDeposits]);



  useEffect(() => {
    localStorage.setItem('jainam_nongst_pin', nonGstPin);
  }, [nonGstPin]);

  // Filter visible bills strictly based on Stealth Vault state & active 3-Series switcher
  const visibleBills = bills.filter((b) => {
    const isVault = isNonGstVaultBill(b);
    if (!isNonGstUnlocked) {
      return !isVault;
    }
    if (ledgerSeriesFilter === 'gst') return !isVault;
    if (ledgerSeriesFilter === 'non_gst') return isVault;
    return true; // 'master' shows all combined
  });

  // Filter visible parties
  const visibleParties = parties.filter((p) => {
    const isVault = p.taxPreference === 'non_gst';
    if (!isNonGstUnlocked) {
      return !isVault;
    }
    if (ledgerSeriesFilter === 'gst') return !isVault;
    if (ledgerSeriesFilter === 'non_gst') return isVault;
    return true;
  });

  // Pending Followups Count (respects Stealth Vault visibility & excludes historical backfill records)
  const pendingFollowupsCount = visibleBills.filter(
    (b) => !b.isHistorical && ((b.customerBalanceDue || 0) > 0 || b.orderStatus === 'pending' || b.orderStatus === 'in_production')
  ).length;

  // Add Customer Payment Receipt
  const handleAddCustomerPayment = (
    billId: string,
    payment: Omit<CustomerPayment, 'id'>
  ) => {
    const newPaymentId = `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newPayment: CustomerPayment = {
      ...payment,
      id: newPaymentId,
    };

    setBills((prev) =>
      prev.map((b) => {
        if (b.id !== billId) return b;

        const existingPayments = Array.isArray(b.customerPayments) ? b.customerPayments : [];
        const updatedPaid = (b.customerPaidAmount || 0) + payment.amount;
        const updatedBal = Math.max(0, (b.totalSaleAmount || 0) - updatedPaid);

        const newAuditLog = {
          id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
          user: 'System/User',
          action: 'Customer Payment Logged',
          changes: `Received payment ${formatCurrency(payment.amount)} via ${payment.mode.toUpperCase()} (${payment.referenceNo || 'Direct'}). Balance: ${formatCurrency(updatedBal)}`,
        };

        return {
          ...b,
          customerPaidAmount: updatedPaid,
          customerBalanceDue: updatedBal,
          customerPaymentStatus:
            updatedBal === 0
              ? 'fully_paid'
              : updatedPaid > 0
              ? 'partially_paid'
              : 'unpaid',
          customerPayments: [...existingPayments, newPayment],
          auditTrail: [newAuditLog, ...(b.auditTrail || [])],
        };
      })
    );

    // Keep selected bill synced in detail modal safely via functional updater
    setSelectedBill((prev) => {
      if (!prev || prev.id !== billId) return prev;
      const existingPayments = Array.isArray(prev.customerPayments) ? prev.customerPayments : [];
      const newPaid = (prev.customerPaidAmount || 0) + payment.amount;
      const newBal = Math.max(0, (prev.totalSaleAmount || 0) - newPaid);
      return {
        ...prev,
        customerPaidAmount: newPaid,
        customerBalanceDue: newBal,
        customerPaymentStatus:
          newBal === 0
            ? 'fully_paid'
            : newPaid > 0
            ? 'partially_paid'
            : 'unpaid',
        customerPayments: [...existingPayments, newPayment],
      };
    });

    recordOfflineAction('PAYMENT', `Received Customer Payment ${formatCurrency(payment.amount)} (Ref: ${payment.referenceNo || 'Cash/Bank'})`);
  };

  // Add Manufacturer Payment
  const handleAddManufacturerPayment = (
    billId: string,
    payment: Omit<ManufacturerPayment, 'id'>
  ) => {
    const newPaymentId = `mp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newPayment: ManufacturerPayment = {
      ...payment,
      id: newPaymentId,
    };

    setBills((prev) =>
      prev.map((b) => {
        if (b.id !== billId) return b;

        const existingPayments = Array.isArray(b.manufacturerPayments) ? b.manufacturerPayments : [];
        const updatedPaid = (b.manufacturerPaidAmount || 0) + payment.amount;
        const updatedBal = Math.max(0, (b.totalCostAmount || 0) - updatedPaid);

        return {
          ...b,
          customerPaidAmount: b.customerPaidAmount,
          customerBalanceDue: b.customerBalanceDue,
          manufacturerPaidAmount: updatedPaid,
          manufacturerBalanceDue: updatedBal,
          manufacturerPaymentStatus:
            updatedBal === 0
              ? 'fully_paid'
              : updatedPaid > 0
              ? 'partially_paid'
              : 'unpaid',
          manufacturerPayments: [...existingPayments, newPayment],
        };
      })
    );

    setSelectedBill((prev) => {
      if (!prev || prev.id !== billId) return prev;
      const existingPayments = Array.isArray(prev.manufacturerPayments) ? prev.manufacturerPayments : [];
      const newPaid = (prev.manufacturerPaidAmount || 0) + payment.amount;
      const newBal = Math.max(0, (prev.totalCostAmount || 0) - newPaid);
      return {
        ...prev,
        manufacturerPaidAmount: newPaid,
        manufacturerBalanceDue: newBal,
        manufacturerPaymentStatus:
          newBal === 0
            ? 'fully_paid'
            : newPaid > 0
            ? 'partially_paid'
            : 'unpaid',
        manufacturerPayments: [...existingPayments, newPayment],
      };
    });

    recordOfflineAction('PAYMENT', `Paid Manufacturer ${formatCurrency(payment.amount)} (Ref: ${payment.referenceNo || 'Bank'})`);
  };

  // Update Order Status
  const handleUpdateOrderStatus = (billId: string, newStatus: any) => {
    setBills((prev) =>
      prev.map((b) => (b.id === billId ? { ...b, orderStatus: newStatus } : b))
    );
    if (selectedBill && selectedBill.id === billId) {
      setSelectedBill((prev) => (prev ? { ...prev, orderStatus: newStatus } : null));
    }
  };

  // Batch Update Order Status
  const handleBatchUpdateOrderStatus = (updates: { billId: string; status: any }[]) => {
    const updateMap = new Map(updates.map((u) => [u.billId, u.status]));
    setBills((prev) =>
      prev.map((b) => (updateMap.has(b.id) ? { ...b, orderStatus: updateMap.get(b.id)! } : b))
    );
  };

  // Edit Bill Trigger
  const handleEditBill = (bill: Bill) => {
    setBillToEdit(bill);
    setBillToDuplicate(null);
    setIsNewBillOpen(true);
  };

  // Bi-Directional Old Stock Sync Helper (-1 = deduct stock, +1 = reverse/restore stock)
  const applyBillOldStockDelta = (bill: Bill, direction: -1 | 1, logMovement: boolean) => {
    if (bill.isHistorical) return;
    const itemsList = Array.isArray(bill.items) ? bill.items : [];
    itemsList.forEach((item) => {
      if (!(item.isFromOldStock || bill.fulfilledFromOldStock)) return;
      const qtyBuy = item.buyQty || 0;
      const qtySell = item.sellQty || 0;
      if (qtyBuy === 0 && qtySell === 0) return;

      setInventory((prev) => {
        const itemDesc = (item.description || 'Poly Bags').toLowerCase().trim();
        const existingIdx = prev.findIndex(
          (i) => i.id === item.inventoryItemId || i.name.toLowerCase().trim() === itemDesc
        );

        if (existingIdx >= 0) {
          const updated = [...prev];
          const cur = updated[existingIdx];
          updated[existingIdx] = {
            ...cur,
            currentStockBuyUnit: cur.currentStockBuyUnit + direction * qtyBuy,
            currentStockSellUnit: cur.currentStockSellUnit + direction * qtySell,
          };
          return updated;
        }
        if (direction === -1) {
          const newItem: InventoryItem = {
            id: `inv-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
            name: item.description || 'Custom Bag Stock',
            defaultBuyUnit: item.buyUnit || 'kg',
            defaultSellUnit: item.sellUnit || 'pcs',
            defaultConversionFactor: item.conversionFactor || 25,
            currentStockBuyUnit: -qtyBuy,
            currentStockSellUnit: -qtySell,
            minAlertThreshold: 50,
            notes: 'Created automatically via Old Stock Bill Fulfillment',
          };
          return [newItem, ...prev];
        }
        return prev;
      });

      if (logMovement) {
        const newMvt: InventoryMovement = {
          id: `mvt-oldstock-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          itemId: item.inventoryItemId || `inv-${item.description}`,
          date: bill.date || new Date().toISOString().split('T')[0],
          type: direction === -1 ? 'sale' : 'adjustment',
          qtyBuyUnit: direction === -1 ? qtyBuy : -qtyBuy,
          qtySellUnit: direction === -1 ? qtySell : -qtySell,
          referenceNo: `Bill #${bill.billNumber}`,
          notes:
            direction === -1
              ? `Old Stock Fulfillment for ${bill.customerName}`
              : `Reversed Old Stock Deduction (Edited/Deleted Bill #${bill.billNumber})`,
        };
        setInventoryMovements((prev) => [newMvt, ...prev]);
      }
    });
  };

  // Save/Update Bill with Bi-Directional Balance, Margin & Inventory Sync
  const handleSaveBill = (rawSavedBill: Bill) => {
    const previousBill = bills.find((b) => b.id === rawSavedBill.id) || null;
    const isExisting = previousBill !== null;

    // Normalize & recalculate live balances and margins so edits ripple immediately
    const custPayments = Array.isArray(rawSavedBill.customerPayments) ? rawSavedBill.customerPayments : [];
    const mfgPayments = Array.isArray(rawSavedBill.manufacturerPayments) ? rawSavedBill.manufacturerPayments : [];
    const custPaid =
      custPayments.length > 0
        ? custPayments.reduce((s, p) => s + (p.amount || 0), 0)
        : rawSavedBill.customerPaidAmount || 0;
    const mfgPaid =
      mfgPayments.length > 0
        ? mfgPayments.reduce((s, p) => s + (p.amount || 0), 0)
        : rawSavedBill.manufacturerPaidAmount || 0;
    const saleTotal = rawSavedBill.totalSaleAmount || 0;
    const costTotal = rawSavedBill.totalCostAmount || 0;
    const isHistorical = Boolean(rawSavedBill.isHistorical);
    const custBal = computeBalanceDue(saleTotal, custPaid, isHistorical);
    const mfgBal = computeBalanceDue(costTotal, mfgPaid, isHistorical);
    const { netProfit: computedProfit, profitMarginPercent: computedMargin } = computeProfitAndMargin(rawSavedBill);

    const savedBill: Bill = {
      ...rawSavedBill,
      isHistorical,
      customerPayments: custPayments,
      manufacturerPayments: mfgPayments,
      customerPaidAmount: custPaid,
      customerBalanceDue: custBal,
      customerPaymentStatus: computePaymentStatus(saleTotal, custPaid, isHistorical),
      manufacturerPaidAmount: mfgPaid,
      manufacturerBalanceDue: mfgBal,
      manufacturerPaymentStatus: computePaymentStatus(costTotal, mfgPaid, isHistorical),
      netProfit: computedProfit,
      profitMarginPercent: computedMargin,
    };

    setBills((prev) => {
      const exists = prev.some((b) => b.id === savedBill.id);
      if (exists) {
        return prev.map((b) => (b.id === savedBill.id ? savedBill : b));
      }
      return [savedBill, ...prev];
    });

    notifyChangesSaved(isExisting ? 'Changes Saved' : 'Bill Saved');

    if (!isExisting) {
      setNextBillSeq((prev) => prev + 1);
    }

    // AI Smart Suggestions scan & auto-create follow-up task if exceeding threshold
    const smartRes = checkAndAutoCreateTaskForBill(savedBill);
    if (smartRes.created) {
      recordOfflineAction('CREATE_BILL', `🤖 AI Smart Suggestion: Auto-created task for high-value Bill #${savedBill.billNumber}`);
    }

    // Auto-email PDF Tax Invoice to customer upon saving if enabled and email address is available
    if (isAutoEmailOnSaveEnabled() && savedBill.customerEmail && savedBill.customerEmail.includes('@')) {
      const customerParty = parties.find(
        (p) => p.id === savedBill.customerId || p.name.toLowerCase() === savedBill.customerName.toLowerCase()
      );
      autoDispatchInvoiceEmail(savedBill, customerParty, {
        customNote: 'Auto-dispatched upon saving bill record in Jainam ERP',
      })
        .then((res) => {
          if (res.success) {
            notifyChangesSaved(`Invoice PDF dispatched to ${res.recipient}`);
            recordOfflineAction(
              'EMAIL_INVOICE',
              `✉️ Auto-emailed PDF Tax Invoice #${savedBill.billNumber} to ${res.recipient}`
            );
          }
        })
        .catch((err) => {
          console.warn('[Auto-Email] Dispatch encountered an issue:', err);
        });
    }

    if (selectedBill && selectedBill.id === savedBill.id) {
      setSelectedBill(savedBill);
    }

    // Atomic functional Party Master sync (avoids stale-closure duplicates & skips internal placeholders)
    setParties((prev) => {
      let next = prev;
      const isPlaceholderParty = (id?: string, name?: string) => {
        const cleanId = (id || '').trim().toLowerCase();
        const cleanName = (name || '').trim().toLowerCase();
        if (!cleanId || !cleanName) return true;
        return (
          cleanId === 'self_warehouse' ||
          cleanId === 'direct_mill' ||
          cleanName === 'self / warehouse stock' ||
          cleanName === 'in-house / mill direct'
        );
      };

      if (!isPlaceholderParty(savedBill.customerId, savedBill.customerName)) {
        const custLower = savedBill.customerName.trim().toLowerCase();
        const idx = next.findIndex(
          (p) =>
            p.id === savedBill.customerId ||
            ((p.type === 'customer' || p.type === 'both') && p.name.trim().toLowerCase() === custLower)
        );
        if (idx < 0) {
          next = [
            ...next,
            {
              id: savedBill.customerId,
              name: savedBill.customerName.trim(),
              type: 'customer',
              city: savedBill.customerCity || '',
              phone: savedBill.customerWhatsapp || '',
              whatsappNumbers: savedBill.customerWhatsapp,
              email: savedBill.customerEmail,
              gstin: savedBill.customerGstin,
              address: savedBill.customerAddress,
              preferredPaymentMode: 'bank_transfer',
              taxPreference: savedBill.customerTaxType,
              creditLimit: savedBill.customerCreditLimit,
            },
          ];
        } else if (
          savedBill.customerCreditLimit !== undefined &&
          next[idx].creditLimit !== savedBill.customerCreditLimit
        ) {
          next = [...next];
          next[idx] = { ...next[idx], creditLimit: savedBill.customerCreditLimit };
        }
      }

      if (!isPlaceholderParty(savedBill.manufacturerId, savedBill.manufacturerName)) {
        const mfgLower = savedBill.manufacturerName.trim().toLowerCase();
        const mfgIdx = next.findIndex(
          (p) =>
            p.id === savedBill.manufacturerId ||
            ((p.type === 'manufacturer' || p.type === 'both') && p.name.trim().toLowerCase() === mfgLower)
        );
        if (mfgIdx < 0) {
          next = [
            ...next,
            {
              id: savedBill.manufacturerId,
              name: savedBill.manufacturerName.trim(),
              shortName: savedBill.manufacturerShortName || undefined,
              type: 'manufacturer',
              city: savedBill.manufacturerCity || '',
              phone: '',
              gstin: savedBill.manufacturerGstin,
              bankAccount: savedBill.manufacturerBankAccount,
              ifscCode: savedBill.manufacturerIfscCode,
              qrCodeDetail: savedBill.manufacturerQrDetail,
              paymentModeType:
                savedBill.manufacturerPaymentModeType ||
                (savedBill.manufacturerTaxType === 'non_gst' ? 'direct_qr' : 'gst_bank'),
              preferredPaymentMode: savedBill.manufacturerTaxType === 'non_gst' ? 'qr_code' : 'bank_transfer',
              taxPreference: savedBill.manufacturerTaxType,
            },
          ];
        } else {
          const existingMfg = next[mfgIdx];
          const updatedMfg = {
            ...existingMfg,
            shortName: savedBill.manufacturerShortName || existingMfg.shortName,
            city: savedBill.manufacturerCity || existingMfg.city,
            gstin: savedBill.manufacturerGstin || existingMfg.gstin,
            bankAccount: savedBill.manufacturerBankAccount || existingMfg.bankAccount,
            ifscCode: savedBill.manufacturerIfscCode || existingMfg.ifscCode,
            qrCodeDetail: savedBill.manufacturerQrDetail || existingMfg.qrCodeDetail,
            paymentModeType: savedBill.manufacturerPaymentModeType || existingMfg.paymentModeType,
          };
          next = [...next];
          next[mfgIdx] = updatedMfg;
        }
      }

      return next;
    });

    // Bi-Directional Old Stock Sync: reverse prior deductions on edit, then apply current bill deductions
    if (previousBill) {
      applyBillOldStockDelta(previousBill, 1, false);
      setInventoryMovements((prev) =>
        prev.filter((m) => m.referenceNo !== `Bill #${previousBill.billNumber}` || m.type !== 'sale')
      );
    }
    applyBillOldStockDelta(savedBill, -1, true);

    recordOfflineAction(
      isExisting ? 'EDIT_BILL' : 'CREATE_BILL',
      `${isExisting ? 'Updated' : 'Created'} Bill #${savedBill.billNumber} for ${savedBill.customerName} (${formatCurrency(savedBill.totalSaleAmount)})`
    );
  };

  // Delete Bill with Bi-Directional Inventory Stock Reversal & Cascade Join-Table Link Cleanup
  const handleDeleteBill = (billId: string) => {
    const target = bills.find((b) => b.id === billId);
    saveAutoSnapshot(
      `Auto-saved before deleting Bill #${target?.billNumber || billId}`,
      getCurrentAppState()
    );
    if (target) {
      applyBillOldStockDelta(target, 1, true);
    }
    setBills((prev) => prev.filter((b) => b.id !== billId));

    // Cascade-clean M:N salePurchaseLinks referencing this bill (never delete counterpart bills)
    const remainingLinks = salePurchaseLinks.filter(
      (l) => l.saleId !== billId && l.purchaseId !== billId
    );
    const removedLinksCount = salePurchaseLinks.length - remainingLinks.length;
    if (removedLinksCount > 0) {
      setSalePurchaseLinks(remainingLinks);
      saveSalePurchaseLinks(remainingLinks);
    }

    if (selectedBill?.id === billId) {
      setSelectedBill(null);
    }
    if (target) {
      recordOfflineAction('DELETE_BILL', `Deleted Bill #${target.billNumber} (Inventory, Links & Ledgers synced)`);
      recordAuditLog(
        'DELETE_BILL',
        'Bill',
        `Deleted Bill #${target.billNumber} for ${target.customerName} (${formatCurrency(target.totalSaleAmount)})${removedLinksCount > 0 ? ` · Unlinked ${removedLinksCount} sale/purchase link(s)` : ''}`,
        billId,
        {
          billNumber: target.billNumber,
          totalSaleAmount: target.totalSaleAmount,
          customerName: target.customerName,
          removedLinksCount,
        },
        'Admin',
        'critical'
      );
    }
  };

  // Bi-Directional Credit / Debit Note Sync with Linked Original Bills
  // Keeps original GST totalSaleAmount/totalCostAmount intact while adjusting due balances & net profit
  const applyCreditDebitNoteToLinkedBill = (note: CreditDebitNote, direction: 1 | -1) => {
    if (!note.originalBillId && !note.originalBillNumber) return;
    const amt = (note.totalAmount || 0) * direction;
    if (amt === 0) return;

    setBills((prev) =>
      prev.map((b) => {
        const matches =
          (note.originalBillId && b.id === note.originalBillId) ||
          (note.originalBillNumber &&
            b.billNumber.trim().toLowerCase() === note.originalBillNumber.trim().toLowerCase());
        if (!matches) return b;

        if (note.partyType === 'customer') {
          // Customer Credit Note reduces customer balance due & net profit; Debit Note increases them
          const signedDelta = note.type === 'credit_note' ? -amt : amt;
          const nextBal = b.isHistorical ? 0 : Math.max(0, round2((b.customerBalanceDue || 0) + signedDelta));
          const { netProfit: baseProfit, taxableSale } = computeProfitAndMargin(b);
          const nextProfit = round2((b.netProfit ?? baseProfit) + signedDelta);
          const nextMargin = taxableSale > 0 ? round2((nextProfit / taxableSale) * 100) : 0;
          return {
            ...b,
            customerBalanceDue: nextBal,
            customerPaymentStatus: b.isHistorical
              ? 'fully_paid'
              : (b.totalSaleAmount || 0) <= 0 || nextBal === 0
              ? 'fully_paid'
              : nextBal < (b.totalSaleAmount || 0)
              ? 'partially_paid'
              : 'unpaid',
            netProfit: nextProfit,
            profitMarginPercent: nextMargin,
          };
        } else {
          // Manufacturer Debit Note reduces vendor payable & increases net profit; Credit Note increases payable
          const payableDelta = note.type === 'debit_note' ? -amt : amt;
          const profitDelta = note.type === 'debit_note' ? amt : -amt;
          const nextMfgBal = b.isHistorical ? 0 : Math.max(0, round2((b.manufacturerBalanceDue || 0) + payableDelta));
          const { netProfit: baseProfit, taxableSale } = computeProfitAndMargin(b);
          const nextProfit = round2((b.netProfit ?? baseProfit) + profitDelta);
          const nextMargin = taxableSale > 0 ? round2((nextProfit / taxableSale) * 100) : 0;
          return {
            ...b,
            manufacturerBalanceDue: nextMfgBal,
            manufacturerPaymentStatus: b.isHistorical
              ? 'fully_paid'
              : (b.totalCostAmount || 0) <= 0 || nextMfgBal === 0
              ? 'fully_paid'
              : nextMfgBal < (b.totalCostAmount || 0)
              ? 'partially_paid'
              : 'unpaid',
            netProfit: nextProfit,
            profitMarginPercent: nextMargin,
          };
        }
      })
    );
  };

  const handleAddCreditDebitNote = (newNote: CreditDebitNote) => {
    setCreditDebitNotes((prev) => [newNote, ...prev]);
    applyCreditDebitNoteToLinkedBill(newNote, 1);
    notifyChangesSaved(`${newNote.type === 'credit_note' ? 'Credit' : 'Debit'} Note #${newNote.noteNumber} applied & linked balances updated.`);
  };

  const handleDeleteCreditDebitNote = (noteId: string) => {
    const existing = creditDebitNotes.find((n) => n.id === noteId);
    setCreditDebitNotes((prev) => prev.filter((n) => n.id !== noteId));
    if (existing) {
      applyCreditDebitNoteToLinkedBill(existing, -1);
      notifyChangesSaved(`Deleted Note #${existing.noteNumber} & reversed linked invoice adjustment.`);
    }
  };

  // Bulk Mark as Paid
  const handleBulkMarkAsPaid = (billIds: string[]) => {
    if (billIds.length === 0) return;

    // Capture pre-action state snapshot for 1-click Undo rollback
    const preSnapshot = getCurrentAppState();
    const affectedBills = bills.filter((b) => billIds.includes(b.id));
    const totalAmount = affectedBills.reduce(
      (acc, b) => acc + (b.customerBalanceDue > 0 ? b.customerBalanceDue : b.totalSaleAmount || 0),
      0
    );

    setBills((prev) =>
      prev.map((b) => {
        if (!billIds.includes(b.id)) return b;
        const todayStr = new Date().toISOString().split('T')[0];
        const autoPayment: CustomerPayment = {
          id: `cp-bulk-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
          date: todayStr,
          amount: b.customerBalanceDue > 0 ? b.customerBalanceDue : b.totalSaleAmount,
          mode: 'bank_transfer',
          referenceNo: 'BULK-PAID',
          notes: 'Marked as Fully Paid via Bulk Action',
        };
        const existingPayments = b.customerPayments || [];
        return {
          ...b,
          customerPaidAmount: b.totalSaleAmount,
          customerBalanceDue: 0,
          customerPaymentStatus: 'fully_paid',
          customerPayments: b.customerBalanceDue > 0 ? [...existingPayments, autoPayment] : existingPayments,
        };
      })
    );

    // Record in Recent Actions Manager (for Undo last 3 bulk actions)
    recordRecentBulkAction({
      actionType: 'bulk_mark_paid',
      title: `Bulk Mark as Paid (${billIds.length} Bills)`,
      description: `Settled payment for ${billIds.length} invoice(s) totalling ${formatCurrency(totalAmount)}`,
      affectedCount: billIds.length,
      totalAmount,
      itemSummaries: affectedBills.map((b) => ({
        id: b.id,
        label: `Bill #${b.billNumber}`,
        partyName: b.customerName,
        amount: b.totalSaleAmount,
        date: b.date,
        status: 'Paid',
      })),
      snapshotData: preSnapshot,
    });

    recordOfflineAction('PAYMENT', `Bulk marked ${billIds.length} bill(s) as Fully Paid`);
    recordAuditLog(
      'BULK_EDIT',
      'Bill',
      `Bulk marked ${billIds.length} bill(s) as fully paid`,
      undefined,
      { billIdsCount: billIds.length, totalAmount },
      'Admin',
      'warning'
    );
  };

  // Bulk Delete Bills
  const handleBulkDeleteBills = (billIds: string[]) => {
    if (billIds.length === 0) return;

    // Capture pre-action state snapshot for 1-click Undo rollback
    const preSnapshot = getCurrentAppState();
    const affectedBills = bills.filter((b) => billIds.includes(b.id));
    const totalAmount = affectedBills.reduce((acc, b) => acc + (b.totalSaleAmount || 0), 0);

    const idSet = new Set(billIds);
    setBills((prev) => prev.filter((b) => !idSet.has(b.id)));

    // Cascade-clean M:N salePurchaseLinks referencing any deleted bill
    const remainingLinks = salePurchaseLinks.filter(
      (l) => !idSet.has(l.saleId) && !idSet.has(l.purchaseId)
    );
    if (remainingLinks.length !== salePurchaseLinks.length) {
      setSalePurchaseLinks(remainingLinks);
      saveSalePurchaseLinks(remainingLinks);
    }

    if (selectedBill && idSet.has(selectedBill.id)) {
      setSelectedBill(null);
    }

    // Record in Recent Actions Manager (for Undo last 3 bulk actions)
    recordRecentBulkAction({
      actionType: 'bulk_delete_bills',
      title: `Bulk Delete (${billIds.length} Bills)`,
      description: `Deleted ${billIds.length} invoice(s) worth ${formatCurrency(totalAmount)}`,
      affectedCount: billIds.length,
      totalAmount,
      itemSummaries: affectedBills.map((b) => ({
        id: b.id,
        label: `Bill #${b.billNumber}`,
        partyName: b.customerName,
        amount: b.totalSaleAmount,
        date: b.date,
      })),
      snapshotData: preSnapshot,
    });

    recordOfflineAction('DELETE_BILL', `Bulk deleted ${billIds.length} bill(s)`);
    recordAuditLog(
      'BULK_DELETE_BILLS',
      'Bill',
      `Bulk deleted ${billIds.length} bill(s) from system`,
      undefined,
      { deletedCount: billIds.length, billIds, totalAmount },
      'Admin',
      'critical'
    );
  };

  // Add or Update Party directly
  const handleAddParty = (newParty: Party) => {
    setParties((prev) => {
      const idx = prev.findIndex((p) => p.id === newParty.id);
      if (idx >= 0) {
        const updated = [...prev];
        updated[idx] = newParty;
        return updated;
      }
      return [...prev, newParty];
    });
    recordOfflineAction('PARTY_UPDATE', `Saved Party ${newParty.name} (${newParty.type})`);
  };

  // Import Bills from Excel Importer
  const handleImportBills = (importedBills: Bill[]) => {
    const preSnapshot = getCurrentAppState();
    setBills((prev) => [...importedBills, ...prev]);

    recordRecentBulkAction({
      actionType: 'bulk_import_bills',
      title: `Bulk Import (${importedBills.length} Bills)`,
      description: `Imported ${importedBills.length} invoice(s) into database`,
      affectedCount: importedBills.length,
      totalAmount: importedBills.reduce((acc, b) => acc + (b.totalSaleAmount || 0), 0),
      itemSummaries: importedBills.slice(0, 10).map((b) => ({
        id: b.id,
        label: `Bill #${b.billNumber}`,
        partyName: b.customerName,
        amount: b.totalSaleAmount,
        date: b.date,
      })),
      snapshotData: preSnapshot,
    });

    // Add unique imported parties
    const newParties: Party[] = [];
    importedBills.forEach((b) => {
      if (
        !parties.some((p) => p.id === b.customerId) &&
        !newParties.some((p) => p.id === b.customerId)
      ) {
        newParties.push({
          id: b.customerId,
          name: b.customerName,
          type: 'customer',
          phone: '',
          preferredPaymentMode: 'bank_transfer',
          taxPreference: b.customerTaxType,
        });
      }
      if (
        !parties.some((p) => p.id === b.manufacturerId) &&
        !newParties.some((p) => p.id === b.manufacturerId)
      ) {
        newParties.push({
          id: b.manufacturerId,
          name: b.manufacturerName,
          type: 'manufacturer',
          phone: '',
          preferredPaymentMode: b.manufacturerTaxType === 'non_gst' ? 'qr_code' : 'bank_transfer',
          taxPreference: b.manufacturerTaxType,
        });
      }
    });

    if (newParties.length > 0) {
      setParties((prev) => [...prev, ...newParties]);
    }
  };

  // Restore Backup
  const handleRestoreBackup = (restoredBills: Bill[], restoredParties: Party[]) => {
    saveAutoSnapshot('Auto-saved before restoring JSON backup', getCurrentAppState());
    setBills(restoredBills);
    if (restoredParties.length > 0) {
      setParties(restoredParties);
    }
    recordAuditLog(
      'DATA_RESTORE',
      'System',
      `Restored manual JSON backup with ${restoredBills.length} bill(s) and ${restoredParties.length} party record(s)`,
      undefined,
      { billsCount: restoredBills.length, partiesCount: restoredParties.length },
      'Admin',
      'warning'
    );
  };

  const clearAllErpData = () => {
    setBills([]);
    setParties([]);
    setExpenses([]);
    setInventory([]);
    setFixedDeposits([]);
    setInventoryMovements([]);
    setDeliveryChallans([]);
    setCreditDebitNotes([]);
    setRecurringBills([]);
    setWhatsappRemindersQueue([]);
    setSalePurchaseLinks([]);
    setNextBillSeq(1);
    localStorage.setItem('jainam_bills_data', JSON.stringify([]));
    localStorage.setItem('jainam_parties_data', JSON.stringify([]));
    localStorage.setItem('jainam_inventory_data', JSON.stringify([]));
    localStorage.setItem('jainam_inventory_movements', JSON.stringify([]));
    localStorage.setItem('jainam_expenses_data', JSON.stringify([]));
    localStorage.setItem('jainam_fds_data', JSON.stringify([]));
    localStorage.setItem('jainam_artworks_data', JSON.stringify([]));
    localStorage.setItem('jainam_delivery_challans', JSON.stringify([]));
    localStorage.setItem('jainam_credit_debit_notes', JSON.stringify([]));
    localStorage.setItem('jainam_recurring_bills', JSON.stringify([]));
    localStorage.setItem(SALE_PURCHASE_LINKS_KEY, JSON.stringify([]));
    localStorage.setItem('whatsapp_reminders_queue', JSON.stringify([]));
    localStorage.setItem('jainam_next_bill_seq', '1');
    localStorage.removeItem('jainam_bank_posted_keys');
    saveErpStateToDisk({
      bills: [],
      parties: [],
      inventory: [],
      inventoryItems: [],
      inventoryMovements: [],
      catalogProducts,
      expenses: [],
      fixedDeposits: [],
      deliveryChallans: [],
      creditDebitNotes: [],
      recurringBills: [],
      billPrefix,
      nextBillSeq: 1,
      goLiveDate,
    }).catch(() => {});
  };

  const handleResetAllData = () => {
    if (
      window.confirm(
        'Are you sure you want to delete all bills, parties, expenses, and transaction ledgers to start completely fresh?'
      )
    ) {
      saveAutoSnapshot('Auto-saved before database reset', getCurrentAppState());
      clearAllErpData();

      recordAuditLog(
        'FACTORY_RESET',
        'System',
        'Full factory database reset triggered. All bills, parties, inventory, and expense tables cleared.',
        undefined,
        undefined,
        'Admin',
        'critical'
      );

      notifyChangesSaved('Database completely reset. All records cleared.');
    }
  };

  // Reset Dataset to clean
  const handleResetData = () => {
    if (confirm('Clear all data and start completely fresh?')) {
      saveAutoSnapshot('Auto-saved before dataset reset', getCurrentAppState());
      clearAllErpData();

      recordAuditLog(
        'FACTORY_RESET',
        'System',
        'Dataset reset executed from Navbar action.',
        undefined,
        undefined,
        'Admin',
        'critical'
      );

      notifyChangesSaved('Dataset reset executed. Ready for production data.');
    }
  };

  const nextAutoBillNumber = `${billPrefix}${String(nextBillSeq).padStart(3, '0')}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans antialiased flex flex-col">
      {/* Enterprise Collapsible Left Navigation Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onOpenSaleModal={() => {
          setBillToDuplicate(null);
          setBillToEdit(null);
          setIsNewBillOpen(true);
        }}
        onOpenPurchaseModal={() => {
          setBillToDuplicate(null);
          setBillToEdit(null);
          setIsNewBillOpen(true);
        }}
        onOpenGlobalSearch={() => {
          setIsCommandPaletteOpen(true);
        }}
        onOpenBagCalculator={() => setIsBagCalculatorOpen(true)}
        onOpenGSTChecker={() => setIsGSTCheckerOpen(true)}
        onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
        onOpenERPGuide={() => setIsERPGuideOpen(true)}
        onOpenBulkWhatsApp={() => handleOpenBulkWhatsApp()}
        onOpenAdminControl={() => setIsAdminControlOpen(true)}
        onOpenNonGstVault={() => setIsNonGstVaultOpen(true)}
        onOpenBackupSettings={() => setIsBackupSettingsOpen(true)}
        onOpenDataRecovery={() => setIsDataRecoveryOpen(true)}
        onOpenRecentActions={() => setIsRecentActionsOpen(true)}
        onOpenMasterCatalog={() => setIsMasterCatalogOpen(true)}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenSmartImporter={() => handleOpenSmartImporter(undefined, 'sales_bill')}
        onOpenReportsCenter={() => setIsReportsCenterOpen(true)}
        isNonGstUnlocked={isNonGstUnlocked}
        billsCount={visibleBills.length}
        criticalPendingBillsCount={visibleBills.filter((b) => (b.customerBalanceDue || 0) > 0 && isOverdue(b.dueDate, b.customerBalanceDue)).length}
        partiesCount={visibleParties.length}
        inventoryCount={inventory.length}
        lowStockCount={inventory.filter((i) => i.minAlertThreshold !== undefined && i.minAlertThreshold !== null && Number(i.minAlertThreshold) > 0 && i.currentStockBuyUnit <= i.minAlertThreshold).length}
        pendingFollowupsCount={pendingFollowupsCount}
        recurringDueCount={recurringBills.filter((rb) => rb.status === 'active' && rb.nextDueDate <= new Date().toISOString().split('T')[0]).length}
      />

      {/* Main App Content Wrapper with Smooth Width Transition */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          isSidebarCollapsed ? 'lg:ml-[76px]' : 'lg:ml-[260px]'
        }`}
      >
        {/* Top Header Navbar */}
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          globalSearchQuery={globalSearchQuery}
          onGlobalSearchChange={setGlobalSearchQuery}
          parties={visibleParties}
          bills={visibleBills}
          inventory={inventory}
          expenses={expenses}
          onApplyCloudData={(cloudData) => {
            if (cloudData.bills && cloudData.bills.length > 0) setBills(cloudData.bills);
            if (cloudData.parties && cloudData.parties.length > 0) setParties(cloudData.parties);
            if (cloudData.inventory && cloudData.inventory.length > 0) setInventory(cloudData.inventory);
            if (cloudData.expenses && cloudData.expenses.length > 0) setExpenses(cloudData.expenses);
            notifyChangesSaved('Cloud Firestore Data Synced Successfully!');
          }}
          onNotify={(msg) => notifyChangesSaved(msg)}
          onSelectParty={handleSelectParty}
          onSelectBill={(b) => setSelectedBill(b)}
          onSelectInventoryItem={() => setActiveTab('inventory')}
          onOpenUploadHelp={() => setIsUploadHelpOpen(true)}
          onOpenBackupSettings={() => setIsBackupSettingsOpen(true)}
          onOpenDataRecovery={() => setIsDataRecoveryOpen(true)}
          onOpenRecentActions={() => setIsRecentActionsOpen(true)}
          onOpenInstallGuide={() => setIsInstallGuideOpen(true)}
          onOpenNonGstVault={() => setIsNonGstVaultOpen(true)}
          onOpenBagCalculator={() => setIsBagCalculatorOpen(true)}
          onOpenGSTChecker={() => setIsGSTCheckerOpen(true)}
          onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
          onOpenERPGuide={() => setIsERPGuideOpen(true)}
          onOpenPaymentQR={() => setIsPaymentQROpen(true)}
          onOpenBulkWhatsApp={() => handleOpenBulkWhatsApp()}
          onOpenMasterCatalog={() => setIsMasterCatalogOpen(true)}
          onOpenOnboarding={() => setIsOnboardingOpen(true)}
          onOpenAdminControl={() => setIsAdminControlOpen(true)}
          isNonGstUnlocked={isNonGstUnlocked}
          ledgerSeriesFilter={ledgerSeriesFilter}
          onChangeLedgerSeries={setLedgerSeriesFilter}
          isEasyMode={isEasyMode}
          onToggleEasyMode={handleToggleEasyMode}
          onNewBill={() => {
            setBillToDuplicate(null);
            setBillToEdit(null);
            setIsNewBillOpen(true);
          }}
          onNewPurchase={() => {
            setBillToDuplicate(null);
            setBillToEdit(null);
            setIsNewBillOpen(true);
          }}
          onOpenAutoExtractor={() => handleOpenSmartImporter(undefined, 'sales_bill')}
          onOpenReportsCenter={() => setIsReportsCenterOpen(true)}
          onOpenBankImporter={() => setActiveTab('bank-importer')}
          onLockSession={() => setIsSessionLocked(true)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          onResetData={handleResetData}
          pendingFollowupsCount={pendingFollowupsCount}
          recurringDueCount={recurringBills.filter((rb) => rb.status === 'active' && rb.nextDueDate <= new Date().toISOString().split('T')[0]).length}
          billsCount={visibleBills.length}
          partiesCount={visibleParties.length}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        />

      {/* Read-Only Safeguard Banner during Live Installation */}
      {isReadOnlyActive && (
        <div className="bg-amber-600 text-amber-50 px-4 py-2 text-xs font-bold flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2 max-w-7xl mx-auto w-full">
            <Lock className="w-4 h-4 text-amber-200 shrink-0" />
            <span>
              🔒 Safe Mode: App is in Read-Only state during package installation to prevent data collision.
            </span>
          </div>
        </div>
      )}

      {/* Startup Integrity & Auto-Repair Sentinel Banner */}
      {showIntegrityBanner && (
        <div className="bg-emerald-700 text-white px-4 py-2 text-xs font-bold flex items-center justify-between shadow-md animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-2 max-w-7xl mx-auto w-full justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-200 shrink-0" />
              <span>
                {integrityStatus.status === 'repaired'
                  ? `Startup Integrity Sentinel: Auto-repaired ${integrityStatus.fixedCount} schema anomalies. Local database verified healthy.`
                  : `Startup Integrity Sentinel: Verified database schemas for v${integrityStatus.lastCheckedVersion}. Zero data loss.`}
              </span>
            </div>
            <button
              type="button"
              onClick={dismissBanner}
              className="text-emerald-200 hover:text-white p-0.5 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
        {/* Permission Access Guard Check */}
        {!canAccessModule(activeTab as AppPermissionModule, 'read') ? (
          <div className="p-8 my-6 bg-white border border-rose-200 rounded-2xl shadow-sm text-center max-w-xl mx-auto space-y-4">
            <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-lg font-black text-stone-900">Access Restricted</h3>
              <p className="text-sm text-stone-600 mt-1">
                Your current active role (<strong className="text-stone-900 capitalize">{allDefinedRoles.find((r) => r.id === currentRoleId)?.name || currentRoleId}</strong>) does not have permission to access the <strong>{activeTab}</strong> module.
              </p>
            </div>
            <div className="pt-2 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="px-4 py-2 bg-stone-800 hover:bg-stone-900 text-[#FBF9F5] font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Go to Dashboard
              </button>
              <button
                type="button"
                onClick={() => setIsAdminControlOpen(true)}
                className="px-4 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs rounded-xl border border-amber-300 transition-colors cursor-pointer"
              >
                Switch Role in Admin Hub
              </button>
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <Dashboard
                bills={visibleBills}
                parties={visibleParties}
                inventory={inventory}
                expenses={expenses}
                onAddParty={handleAddParty}
                onUpdateInventoryThreshold={handleUpdateInventoryThreshold}
                onSelectBill={(b) => setSelectedBill(b)}
                onNavigateTab={(tab) => setActiveTab(tab)}
                onNewBill={() => setIsNewBillOpen(true)}
                onOpenUploadHelp={() => setIsUploadHelpOpen(true)}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onOpenCalculator={() => setIsBagCalculatorOpen(true)}
                onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
                onOpenGSTChecker={() => setIsGSTCheckerOpen(true)}
                onOpenPaymentQR={() => setIsPaymentQROpen(true)}
                onOpenBulkWhatsApp={handleOpenBulkWhatsApp}
                onGenerateBillsFromTemplates={handleGenerateBillsFromTemplates}
                onOpenBackupSettings={() => setIsBackupSettingsOpen(true)}
                onOpenMigrateModal={() => setIsMigrateModalOpen(true)}
                recurringBills={recurringBills}
                pendingFollowupsCount={pendingFollowupsCount}
                onOpenSmartImporter={handleOpenSmartImporter}
                onOpenReportsCenter={() => setIsReportsCenterOpen(true)}
                isNonGstUnlocked={isNonGstUnlocked}
                onOpenNonGstVault={() => setIsNonGstVaultOpen(true)}
              />
            )}

            {activeTab === 'bills' && (
              visibleBills.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-slate-900">No invoices yet</h2>
                    <p className="text-sm text-slate-500">
                      No invoices yet — Create your first bill or Restore from Backup
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setBillToDuplicate(null);
                        setBillToEdit(null);
                        setIsNewBillOpen(true);
                      }}
                      className="px-4 py-2 text-xs font-bold bg-[#243333] hover:bg-[#182222] text-white rounded-xl cursor-pointer transition-colors"
                    >
                      + Create First Bill
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsBackupSettingsOpen(true)}
                      className="px-4 py-2 text-xs font-bold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl cursor-pointer transition-colors"
                    >
                      Restore from Backup
                    </button>
                  </div>
                </div>
              ) : (
                <BillsList
                  bills={visibleBills}
                  parties={visibleParties}
                  isNonGstUnlocked={isNonGstUnlocked}
                  globalSearchQuery={globalSearchQuery}
                  onClearGlobalSearch={() => setGlobalSearchQuery('')}
                  onSelectBill={(b) => setSelectedBill(b)}
                  onNewBill={() => {
                    setBillToDuplicate(null);
                    setBillToEdit(null);
                    setIsNewBillOpen(true);
                  }}
                  onEditBill={handleEditBill}
                  onDuplicateBill={(b) => {
                    setBillToEdit(null);
                    setBillToDuplicate(b);
                    setIsNewBillOpen(true);
                  }}
                  onDeleteBill={handleDeleteBill}
                  onBulkMarkAsPaid={handleBulkMarkAsPaid}
                  onBulkDeleteBills={handleBulkDeleteBills}
                  onOpenBulkWhatsApp={handleOpenBulkWhatsApp}
                  onOpenRecentActions={() => setIsRecentActionsOpen(true)}
                  onAddCustomerPayment={handleAddCustomerPayment}
                  onNotify={(msg) => notifyChangesSaved(msg)}
                />
              )
            )}

            {activeTab === 'bill-linking' && (
              <SalePurchaseLinkingHub
                bills={visibleBills}
                links={salePurchaseLinks}
                onUpsertLink={handleUpsertSalePurchaseLink}
                onRemoveLink={handleRemoveSalePurchaseLink}
                onCreateBill={() => {
                  setBillToDuplicate(null);
                  setBillToEdit(null);
                  setIsNewBillOpen(true);
                }}
                onOpenBackup={() => setIsBackupSettingsOpen(true)}
              />
            )}

            {activeTab === 'recurring' && (
              <RecurringBillsHub
                recurringBills={recurringBills}
                parties={parties}
                bills={bills}
                onAddRecurringBill={handleAddRecurringBill}
                onUpdateRecurringBill={handleUpdateRecurringBill}
                onDeleteRecurringBill={handleDeleteRecurringBill}
                onGenerateBillsFromTemplates={handleGenerateBillsFromTemplates}
                isNonGstUnlocked={isNonGstUnlocked}
              />
            )}

            {activeTab === 'followups' && (
              <FollowUpHub
                bills={visibleBills}
                parties={visibleParties}
                onUpdateOrderStatus={handleUpdateOrderStatus}
                onBatchUpdateOrderStatus={handleBatchUpdateOrderStatus}
                onOpenBulkWhatsApp={handleOpenBulkWhatsApp}
                whatsapp_reminders_queue={whatsapp_reminders_queue}
              />
            )}

            {activeTab === 'client-ledgers' && (
              <CustomerLedger
                bills={visibleBills}
                parties={visibleParties}
                selectedCustomerId={selectedCustomerId}
                onAddCustomerPayment={handleAddCustomerPayment}
                onAddParty={handleAddParty}
                onSelectBill={(b) => setSelectedBill(b)}
                onEditBill={handleEditBill}
              />
            )}

            {activeTab === 'manufacturer-ledgers' && (
              <ManufacturerLedger
                bills={visibleBills}
                parties={visibleParties}
                selectedManufacturerId={selectedManufacturerId}
                onAddManufacturerPayment={handleAddManufacturerPayment}
                onAddParty={handleAddParty}
                onSelectBill={(b) => setSelectedBill(b)}
                onEditBill={handleEditBill}
              />
            )}

            {activeTab === 'inventory' && (
              <InventoryManager
                inventory={inventory}
                movements={inventoryMovements}
                catalogProducts={catalogProducts}
                bills={bills}
                onAddOrUpdateCatalogProduct={handleAddOrUpdateCatalogProduct}
                onDeleteCatalogProduct={handleDeleteCatalogProduct}
                onAddOrUpdateItem={(newItem) => {
                  setInventory((prev) => {
                    const idx = prev.findIndex((i) => i.id === newItem.id);
                    if (idx >= 0) {
                      const updated = [...prev];
                      updated[idx] = newItem;
                      return updated;
                    }
                    return [...prev, newItem];
                  });
                  notifyChangesSaved('Changes Saved');
                }}
                onRecordMovement={(mov) => {
                  const newMov: InventoryMovement = {
                    ...mov,
                    id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  };
                  setInventoryMovements((prev) => [newMov, ...prev]);

                  // Update stock count in item
                  setInventory((prev) =>
                    prev.map((item) => {
                      if (item.id !== mov.itemId) return item;
                      const newBuy = item.currentStockBuyUnit + mov.qtyBuyUnit;
                      const newSell = item.currentStockSellUnit + mov.qtySellUnit;
                      return {
                        ...item,
                        currentStockBuyUnit: newBuy,
                        currentStockSellUnit: newSell,
                      };
                    })
                  );
                  notifyChangesSaved('Changes Saved');
                }}
                onConvertStock={(payload) => {
                  const refNo = payload.linkedBillNumber || `CONV-${Date.now().toString().slice(-5)}`;
                  const totalLandedValue = payload.totalValueOut + payload.overheadCost;
                  const outId = `mov-${Date.now()}-out-${Math.random().toString(36).slice(2, 5)}`;
                  const inId = `mov-${Date.now()}-in-${Math.random().toString(36).slice(2, 5)}`;

                  const sourceItem = inventory.find((i) => i.id === payload.sourceItemId);
                  const targetName =
                    payload.createTargetItem?.name ||
                    inventory.find((i) => i.id === payload.targetItemId)?.name ||
                    'Target SKU';

                  const outNote = `Converted OUT → ${targetName} | Value ₹${payload.totalValueOut.toFixed(2)}${payload.overheadCost > 0 ? ` + Overhead ₹${payload.overheadCost.toFixed(2)}` : ''}${payload.notes ? ` · ${payload.notes}` : ''}`;
                  const inNote = `Converted IN ← ${sourceItem?.name || 'Source'} | Yield ${payload.actualYield.toFixed(2)} | Landed ₹${payload.landedCostPerUnit.toFixed(2)}/unit${payload.notes ? ` · ${payload.notes}` : ''}`;

                  setInventory((prev) => {
                    let next = prev.map((item) => {
                      if (item.id === payload.sourceItemId) {
                        return {
                          ...item,
                          currentStockBuyUnit: Math.round((item.currentStockBuyUnit - payload.sourceQtyOut) * 1000) / 1000,
                        };
                      }
                      if (item.id === payload.targetItemId) {
                        const prevQty = Math.max(0, item.currentStockSellUnit || 0);
                        const prevUnitCost = item.costPricePerSellUnit || 0;
                        const newQty = prevQty + payload.targetQtyIn;
                        const weightedUnitCost =
                          newQty > 0
                            ? Math.round(((prevQty * prevUnitCost + totalLandedValue) / newQty) * 100) / 100
                            : payload.landedCostPerUnit;
                        return {
                          ...item,
                          currentStockSellUnit: newQty,
                          defaultConversionFactor: payload.actualYield,
                          costPricePerSellUnit: weightedUnitCost,
                        };
                      }
                      return item;
                    });

                    if (payload.createTargetItem) {
                      next = [
                        ...next,
                        {
                          ...payload.createTargetItem,
                          currentStockSellUnit: payload.targetQtyIn,
                          defaultConversionFactor: payload.actualYield,
                          costPricePerSellUnit: payload.landedCostPerUnit,
                        },
                      ];
                    }

                    return next;
                  });

                  setInventoryMovements((prevMovs) => [
                    {
                      id: inId,
                      itemId: payload.targetItemId,
                      date: payload.date,
                      type: 'conversion_in',
                      qtyBuyUnit: 0,
                      qtySellUnit: payload.targetQtyIn,
                      referenceNo: refNo,
                      notes: inNote,
                    },
                    {
                      id: outId,
                      itemId: payload.sourceItemId,
                      date: payload.date,
                      type: 'conversion_out',
                      qtyBuyUnit: -payload.sourceQtyOut,
                      qtySellUnit: 0,
                      referenceNo: refNo,
                      notes: outNote,
                    },
                    ...prevMovs,
                  ]);

                  notifyChangesSaved('Stock conversion posted — yield & landed cost updated.');
                }}
              />
            )}

            {activeTab === 'challans' && (
              <DeliveryChallanHub
                challans={deliveryChallans}
                customers={parties.filter((p) => p.type === 'customer' || p.type === 'both')}
                onAddChallan={(newDc) => setDeliveryChallans((prev) => [newDc, ...prev])}
                onConvertChallanToBill={(dc) => {
                  // Convert DC to Bill form auto-fill
                  const rawSub = dc.totalQuantity * 165;
                  const gstSale = Math.round(rawSub * 0.18);
                  const totalSale = rawSub + gstSale;
                  const subCost = dc.totalQuantity * 140;
                  const gstCost = Math.round(subCost * 0.18);
                  const totalCost = subCost + gstCost;

                  const draftBill: Bill = {
                    id: `bill_${Date.now()}`,
                    billNumber: nextAutoBillNumber,
                    date: new Date().toISOString().split('T')[0],
                    dueDate: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
                    customerId: dc.customerId || 'cust_temp',
                    customerName: dc.customerName,
                    customerCity: dc.customerCity || 'Valsad',
                    customerGstin: dc.customerGstin || '',
                    customerTaxType: 'gst',
                    manufacturerId: 'mfg_temp',
                    manufacturerName: 'Jain Plastics Direct Manufacturing',
                    manufacturerCity: 'Valsad',
                    manufacturerTaxType: 'gst',
                    items: dc.items.map((item) => ({
                      id: item.id,
                      description: item.description,
                      buyUnit: 'kg',
                      sellUnit: 'kg',
                      buyQty: item.quantity,
                      sellQty: item.quantity,
                      conversionFactor: 1,
                      sellRate: 165,
                      sellAmount: item.quantity * 165,
                      buyRate: 140,
                      buyAmount: item.quantity * 140,
                      bagSize: item.size || 'Standard',
                      micronGauge: item.gauge || '150 Micron',
                    })),
                    subtotalSale: rawSub,
                    gstAmountSale: gstSale,
                    totalSaleAmount: totalSale,
                    subtotalCost: subCost,
                    gstAmountCost: gstCost,
                    totalCostAmount: totalCost,
                    ...(() => {
                      const p = computeProfitAndMargin({ subtotalSale: rawSub, subtotalCost: subCost });
                      return { netProfit: p.netProfit, profitMarginPercent: p.profitMarginPercent };
                    })(),
                    customerPaidAmount: 0,
                    customerBalanceDue: totalSale,
                    customerPaymentStatus: 'unpaid',
                    customerPayments: [],
                    manufacturerPaidAmount: 0,
                    manufacturerBalanceDue: totalCost,
                    manufacturerPaymentStatus: 'unpaid',
                    manufacturerPayments: [],
                    orderStatus: 'dispatched',
                    transportName: dc.transportName,
                  };

                  setBillToDuplicate(draftBill);
                  setIsNewBillOpen(true);

                  // Mark DC as invoiced
                  setDeliveryChallans((prev) =>
                    prev.map((c) => (c.id === dc.id ? { ...c, status: 'invoiced' } : c))
                  );
                }}
                onDeleteChallan={(id) =>
                  setDeliveryChallans((prev) => prev.filter((c) => c.id !== id))
                }
              />
            )}

            {activeTab === 'notes' && (
              <CreditDebitNoteHub
                notes={creditDebitNotes}
                customers={visibleParties.filter((p) => p.type === 'customer' || p.type === 'both')}
                manufacturers={visibleParties.filter((p) => p.type === 'manufacturer' || p.type === 'both')}
                bills={visibleBills}
                onAddNote={handleAddCreditDebitNote}
                onDeleteNote={handleDeleteCreditDebitNote}
              />
            )}

            {activeTab === 'artworks' && (
              <ArtworkManager
                parties={visibleParties}
                bills={visibleBills}
                onNewBillWithArtwork={(custName, desc, size, gauge, dye) => {
                  setIsNewBillOpen(true);
                }}
              />
            )}

            {activeTab === 'expenses-ca' && (
              <ExpenseAndCaHub
                bills={bills}
                expenses={expenses}
                fixedDeposits={fixedDeposits}
                parties={parties}
                onAddExpense={handleAddExpense}
                onUpdateExpense={handleUpdateExpense}
                onDeleteExpense={handleDeleteExpense}
                onAddFixedDeposit={handleAddFixedDeposit}
                onDeleteFixedDeposit={handleDeleteFixedDeposit}
                onAddCustomerPayment={handleAddCustomerPayment}
              />
            )}

            {activeTab === 'bank-reconciliation' && (
              <BankReconciliationReport
                bills={bills}
                parties={parties}
                onAddCustomerPayment={handleAddCustomerPayment}
              />
            )}

            {activeTab === 'bank-importer' && (
              <BankStatementImporter
                parties={parties}
                bills={bills}
                onAddCustomerPayment={handleAddCustomerPayment}
                onAddManufacturerPayment={handleAddManufacturerPayment}
                onAddExpense={handleAddExpense}
                onAddParty={handleAddParty}
                isNonGstUnlocked={isNonGstUnlocked}
              />
            )}

            {activeTab === 'importer' && (
              <ExcelImporter
                existingBills={bills}
                onImportBills={handleImportBills}
                onOpenUploadHelp={() => setIsUploadHelpOpen(true)}
              />
            )}

            {activeTab === 'converter' && <UnitConverter />}

            {activeTab === 'invoice-designer' && (
              <InvoiceDesigner
                bills={bills}
                parties={parties}
                onSelectBill={(b) => setSelectedBill(b)}
              />
            )}

            {activeTab === 'offline-sync' && (
              <OfflineActivitySyncTab
                billsCount={bills.length}
                partiesCount={parties.length}
                onNotify={(msg) => notifyChangesSaved(msg)}
                onOpenSqliteCosting={() => setActiveTab('sqlite-costing')}
              />
            )}

            {activeTab === 'sqlite-costing' && (
              <SqliteCostingHub
                bills={bills}
                onSelectBill={(b) => setSelectedBill(b)}
                onNotify={(msg) => notifyChangesSaved(msg)}
                onOpenMigrateModal={() => setIsMigrateModalOpen(true)}
              />
            )}
          </>
        )}
      </main>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {selectedBill && (
          <BillDetailModal
            bill={selectedBill}
            parties={parties}
            autoPrintTrigger={billPrintTriggerCount}
            onClose={() => setSelectedBill(null)}
            onViewCustomerHistory={(customerId) => {
              setSelectedCustomerId(customerId);
              setActiveTab('client-ledgers');
              setSelectedBill(null);
            }}
            onAddCustomerPayment={handleAddCustomerPayment}
            onAddManufacturerPayment={handleAddManufacturerPayment}
            onUpdateBill={(updatedBill) => {
              setBills((prev) => prev.map((b) => (b.id === updatedBill.id ? updatedBill : b)));
              setSelectedBill(updatedBill);
              notifyChangesSaved('Changes Saved');
            }}
            onUpdateParty={(updatedParty) => {
              setParties((prev) => prev.map((p) => (p.id === updatedParty.id ? updatedParty : p)));
            }}
            onEditBill={(b) => {
              setSelectedBill(null);
              handleEditBill(b);
            }}
            onDeleteBill={handleDeleteBill}
            onDuplicateBill={(b) => {
              setBillToEdit(null);
              setBillToDuplicate(b);
              setIsNewBillOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isNewBillOpen && (
          <BillForm
            parties={parties}
            existingBills={bills}
            initialBillNumber={nextAutoBillNumber}
            initialBillToDuplicate={billToDuplicate || undefined}
            initialBillToEdit={billToEdit || undefined}
            isNonGstUnlocked={isNonGstUnlocked}
            catalogProducts={catalogProducts}
            goLiveDate={goLiveDate}
            onOpenSecretVault={() => setIsNonGstVaultOpen(true)}
            onSaveBill={(b) => {
              handleSaveBill(b);
              setBillToDuplicate(null);
              setBillToEdit(null);
              setIsNewBillOpen(false);
            }}
            onSaveAndPrint={(b) => {
              handleSaveBill(b);
              setBillToDuplicate(null);
              setBillToEdit(null);
              setIsNewBillOpen(false);
              setSelectedBill(b);
              setBillPrintTriggerCount((prev) => prev + 1);
            }}
            onQuickLinkPurchases={(saleBill, purchaseIds) => {
              setSalePurchaseLinks((prev) => {
                let updated = [...prev];
                const totalSalePreGst = getBillPreGstSale(saleBill);
                const perLinkSale = purchaseIds.length > 0 ? Math.round((totalSalePreGst / purchaseIds.length) * 100) / 100 : 0;
                purchaseIds.forEach((pId) => {
                  const purBill = bills.find((pb) => pb.id === pId);
                  if (!purBill) return;
                  const link = createSalePurchaseLink({
                    saleId: saleBill.id,
                    purchaseId: pId,
                    allocatedSaleAmount: perLinkSale,
                    allocatedPurchaseAmount: getBillPreGstPurchase(purBill),
                    notes: 'Linked on bill creation',
                  });
                  updated = [link, ...updated];
                });
                saveSalePurchaseLinks(updated);
                return updated;
              });
              notifyChangesSaved(`Linked ${purchaseIds.length} purchase bill(s) to #${saleBill.billNumber}`);
            }}
            onClose={() => {
              setIsNewBillOpen(false);
              setBillToDuplicate(null);
              setBillToEdit(null);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBackupSettingsOpen && (
          <BackupSettingsModal
            bills={bills}
            parties={parties}
            inventory={inventory}
            expenses={expenses}
            salePurchaseLinks={salePurchaseLinks}
            startingBillSeq={nextBillSeq}
            billPrefix={billPrefix}
            goLiveDate={goLiveDate}
            onUpdateGoLiveDate={setGoLiveDate}
            onUpdateBillSequence={(prefix, seq) => {
              setBillPrefix(prefix);
              setNextBillSeq(seq);
            }}
            onRestoreBackup={handleRestoreBackup}
            onFullBackupRestored={(payload) => {
              setBills(payload.bills || []);
              setParties(payload.parties || []);
              setInventory(payload.inventory || []);
              setInventoryMovements(payload.inventoryMovements || []);
              setExpenses(payload.expenses || []);
              setFixedDeposits(payload.fixedDeposits || []);
              setDeliveryChallans(payload.deliveryChallans || []);
              setCreditDebitNotes(payload.creditDebitNotes || []);
              setRecurringBills(payload.recurringBills || []);
              setSalePurchaseLinks(payload.salePurchaseLinks || []);
              if (Array.isArray(payload.catalogProducts)) {
                setCatalogProducts(payload.catalogProducts);
              }
              notifyChangesSaved('Full backup restored atomically across all modules!');
            }}
            onOpenDataRecovery={() => setIsDataRecoveryOpen(true)}
            onResetAllData={handleResetAllData}
            onClose={() => setIsBackupSettingsOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isDataRecoveryOpen && (
          <DataRecoveryModal
            currentAppData={getCurrentAppState()}
            onRestoreSnapshotData={handleRestoreSnapshotData}
            onClose={() => setIsDataRecoveryOpen(false)}
          />
        )}
      </AnimatePresence>

      <InstallGuideModal
        isOpen={isInstallGuideOpen}
        onClose={() => setIsInstallGuideOpen(false)}
      />

      <AnimatePresence>
        {isNonGstVaultOpen && (
          <NonGstVaultModal
            isOpen={isNonGstVaultOpen}
            onClose={() => setIsNonGstVaultOpen(false)}
            isUnlocked={isNonGstUnlocked}
            onUnlock={() => setIsNonGstUnlocked(true)}
            onLock={() => setIsNonGstUnlocked(false)}
            currentPin={nonGstPin}
            onUpdatePin={(newPin) => setNonGstPin(newPin)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBagCalculatorOpen && (
          <BagPriceCalculatorModal
            isOpen={isBagCalculatorOpen}
            onClose={() => setIsBagCalculatorOpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isAIAssistantOpen && (
          <AIAssistantModal
            isOpen={isAIAssistantOpen}
            onClose={() => setIsAIAssistantOpen(false)}
            bills={bills}
            parties={parties}
            inventory={inventory}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isGSTCheckerOpen && (
          <GSTCheckerModal
            isOpen={isGSTCheckerOpen}
            onClose={() => setIsGSTCheckerOpen(false)}
            bills={bills}
            expenses={expenses}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isAdminControlOpen && (
          <AdminControlHub
            isOpen={isAdminControlOpen}
            onClose={() => setIsAdminControlOpen(false)}
            fullStateData={{ bills, parties, inventory, expenses, deliveryChallans, creditDebitNotes }}
            onRestoreStateData={(restored) => {
              if (restored.bills) setBills(restored.bills);
              if (restored.parties) setParties(restored.parties);
              if (restored.inventory) setInventory(restored.inventory);
              if (restored.expenses) setExpenses(restored.expenses);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isUploadHelpOpen && (
          <UploadInstructionsModal
            isOpen={isUploadHelpOpen}
            onClose={() => setIsUploadHelpOpen(false)}
            onOpenImporter={() => setActiveTab('importer')}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isPaymentQROpen && (
          <PaymentQRModal
            bill={selectedBill}
            customer={null}
            onClose={() => setIsPaymentQROpen(false)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isBulkWhatsAppOpen && (
          <BulkWhatsAppModal
            isOpen={isBulkWhatsAppOpen}
            onClose={() => setIsBulkWhatsAppOpen(false)}
            bills={visibleBills}
            parties={parties}
            preselectedBillIds={preselectedWhatsAppBillIds}
            whatsapp_reminders_queue={whatsapp_reminders_queue}
            onScheduleReminders={(newTasks) => {
              setWhatsappRemindersQueue((prev) => [...prev, ...newTasks]);
            }}
            onUpdateQueue={setWhatsappRemindersQueue}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isMasterCatalogOpen && (
          <MasterFeatureCatalogModal
            isOpen={isMasterCatalogOpen}
            onClose={() => setIsMasterCatalogOpen(false)}
            bills={bills}
            parties={parties}
            onNavigateTab={(tab) => {
              setActiveTab(tab);
              setIsMasterCatalogOpen(false);
            }}
            onOpenBulkWhatsApp={() => handleOpenBulkWhatsApp()}
            onOpenPaymentQR={() => setIsPaymentQROpen(true)}
            onOpenBagCalculator={() => setIsBagCalculatorOpen(true)}
            onOpenGSTChecker={() => setIsGSTCheckerOpen(true)}
            onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
            onOpenDataRecovery={() => setIsDataRecoveryOpen(true)}
            onExportAllData={handleExportAllData}
            onImportAllData={() => {
              setIsMasterCatalogOpen(false);
              setIsBackupSettingsOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      <GlobalCommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        bills={visibleBills}
        parties={visibleParties}
        activeTab={activeTab}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setIsCommandPaletteOpen(false);
        }}
        onOpenSaleModal={() => {
          setBillToDuplicate(null);
          setBillToEdit(null);
          setIsNewBillOpen(true);
        }}
        onOpenPurchaseModal={() => {
          setBillToDuplicate(null);
          setBillToEdit(null);
          setIsNewBillOpen(true);
        }}
        onOpenNonGstVault={() => setIsNonGstVaultOpen(true)}
        onOpenBulkWhatsApp={() => handleOpenBulkWhatsApp()}
        onOpenPaymentQR={() => setIsPaymentQROpen(true)}
        onOpenBagCalculator={() => setIsBagCalculatorOpen(true)}
        onOpenGSTChecker={() => setIsGSTCheckerOpen(true)}
        onOpenAutoExtractor={() => handleOpenSmartImporter(undefined, 'sales_bill')}
        onOpenReportsCenter={() => setIsReportsCenterOpen(true)}
        onOpenDataRecovery={() => setIsDataRecoveryOpen(true)}
        onOpenBackupSettings={() => setIsBackupSettingsOpen(true)}
        onSelectBill={(b) => {
          setSelectedBill(b);
          setActiveTab('bills');
        }}
        onSelectParty={(p) => handleSelectParty(p)}
      />

      <UpdateUtilityModal
        isOpen={isUpdateUtilityOpen}
        onClose={() => setIsUpdateUtilityOpen(false)}
        bills={bills}
        parties={parties}
        onRefreshData={() => {
          const savedBills = localStorage.getItem('jainam_bills_data') || localStorage.getItem('jainam_bills');
          if (savedBills) {
            try {
              const activePin = localStorage.getItem('jainam_nongst_pin') || '1234';
              setBills(deserializeBillsFromStorage(JSON.parse(savedBills), activePin));
            } catch {}
          }
          const savedParties = localStorage.getItem('jainam_parties_data') || localStorage.getItem('jainam_parties');
          if (savedParties) setParties(JSON.parse(savedParties));
        }}
        onExportAllData={handleExportAllData}
        onImportAllData={() => {
          setIsUpdateUtilityOpen(false);
          setIsBackupSettingsOpen(true);
        }}
      />

      <OnboardingChecklistModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        bills={bills}
        parties={parties}
        inventory={inventory}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setIsOnboardingOpen(false);
        }}
        onOpenNonGstVault={() => {
          setIsOnboardingOpen(false);
          setIsNonGstVaultOpen(true);
        }}
        onOpenBackupSettings={() => {
          setIsOnboardingOpen(false);
          setIsBackupSettingsOpen(true);
        }}
        onExportAllData={handleExportAllData}
        isNonGstUnlocked={isNonGstUnlocked}
        goLiveDate={goLiveDate}
        onUpdateGoLiveDate={setGoLiveDate}
      />

      <UpdateDialog onNotify={(msg) => notifyStorageSynced(msg)} />

      {/* 24-Hour Auto-Backup Notification Toast Banner */}
      {autoBackupToast?.show && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#FAF8F5] text-stone-900 p-4 rounded-2xl shadow-xl border border-[#DFD8CC] flex items-start gap-3 max-w-sm animate-fade-in">
          <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl shrink-0 mt-0.5 border border-emerald-200">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="space-y-1 flex-1">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-xs text-emerald-800 uppercase tracking-wider">
                ⚡ 24h Auto-Backup Downloaded
              </span>
              <span className="text-[10px] text-stone-500 font-mono">{autoBackupToast.timestamp}</span>
            </div>
            <p className="text-xs text-stone-600">
              Complete business JSON snapshot (<strong className="text-stone-900">{autoBackupToast.filename}</strong>) saved to downloads!
            </p>
            <div className="pt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setAutoBackupToast(null);
                  setIsBackupSettingsOpen(true);
                }}
                className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer"
              >
                Manage Backup Settings &rarr;
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAutoBackupToast(null)}
            className="text-slate-400 hover:text-white p-1 rounded-md transition-colors cursor-pointer"
            title="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 15-Minute Inactivity Session Lock Overlay */}
      <SessionLockOverlay
        isLocked={isSessionLocked}
        onUnlock={() => setIsSessionLocked(false)}
      />

      {/* Recent Actions & Bulk Undo Modal */}
      <RecentActionsModal
        isOpen={isRecentActionsOpen}
        onClose={() => setIsRecentActionsOpen(false)}
        onRestoreSnapshot={handleRestoreRecentActionSnapshot}
        onOpenFullDataRecovery={() => setIsDataRecoveryOpen(true)}
      />

      {/* Instant Interactive Bulk Action Undo Toast */}
      <RecentBulkActionToast
        onRestoreSnapshot={handleRestoreRecentActionSnapshot}
        onOpenRecentActionsModal={() => setIsRecentActionsOpen(true)}
      />

      {/* One-Time Low Stock Inventory Login Toast Notification */}
      <LowStockLoginToast
        inventory={inventory}
        onNavigateTab={(tab) => setActiveTab(tab as any)}
      />

      {/* Automated AI Bill Extractor Modal */}
      <AutomatedBillExtractorModal
        isOpen={isAutoExtractorOpen}
        onClose={() => setIsAutoExtractorOpen(false)}
        onSaveBill={(extractedBill) => {
          handleSaveBill(extractedBill);
          setIsAutoExtractorOpen(false);
          notifyChangesSaved(`Saved extracted bill #${extractedBill.billNumber} to register!`);
        }}
        onOpenInFullEditor={(extractedBill) => {
          setIsAutoExtractorOpen(false);
          setBillToEdit(extractedBill);
          setIsNewBillOpen(true);
        }}
        existingBills={bills}
        existingParties={parties}
        existingCatalog={catalogProducts}
        initialDocTypeHint={autoExtractorDocType}
      />

      {/* Enterprise 100+ Bulk Document Queue & Assisted Entry Wizard */}
      <BulkQueueReviewModal
        isOpen={isBulkQueueOpen}
        onClose={() => setIsBulkQueueOpen(false)}
        onSaveBill={handleSaveBill}
        existingBills={bills}
        existingParties={parties}
        existingCatalog={catalogProducts}
      />

      {/* Unified Smart Invoice & Bulk Review Engine */}
      <SmartInvoiceImporter
        isOpen={isSmartImporterOpen}
        onClose={() => {
          setIsSmartImporterOpen(false);
          setSmartImporterInitialFiles(undefined);
        }}
        onSaveBill={(savedBill) => {
          handleSaveBill(savedBill);
        }}
        onAddParty={handleAddParty}
        existingBills={bills}
        existingParties={parties}
        existingCatalog={catalogProducts}
        initialDocTypeHint={autoExtractorDocType}
        initialFiles={smartImporterInitialFiles}
        goLiveDate={goLiveDate}
        onOpenSettings={() => setIsBackupSettingsOpen(true)}
      />

      {/* On-Demand Reports Center (8 Enterprise Reports — PDF & Excel) */}
      <ReportsCenterModal
        isOpen={isReportsCenterOpen}
        onClose={() => setIsReportsCenterOpen(false)}
        bills={visibleBills}
        parties={visibleParties}
        creditDebitNotes={creditDebitNotes}
        expenses={expenses}
        isNonGstUnlocked={isNonGstUnlocked}
      />

      {/* Zero-Loss JSON to SQLite Data Migration & Validation Modal */}
      <MigrateDataModal
        isOpen={isMigrateModalOpen}
        onClose={() => setIsMigrateModalOpen(false)}
        bills={bills}
        onNotify={(msg) => notifyChangesSaved(msg)}
        onNavigateToSqliteHub={() => {
          setIsMigrateModalOpen(false);
          setActiveTab('sqlite-costing');
        }}
      />

      {/* Master In-App ERP Guide & Copilot (Answers all app questions & guides user) */}
      <ERPGuideCopilot
        isOpen={isERPGuideOpen}
        onOpen={() => setIsERPGuideOpen(true)}
        onClose={() => setIsERPGuideOpen(false)}
        activeTab={activeTab}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setIsERPGuideOpen(false);
        }}
        onNewBill={() => {
          setBillToDuplicate(null);
          setBillToEdit(null);
          setIsNewBillOpen(true);
        }}
        onOpenBagCalculator={() => setIsBagCalculatorOpen(true)}
        onOpenGSTChecker={() => setIsGSTCheckerOpen(true)}
        onOpenBulkWhatsApp={() => handleOpenBulkWhatsApp()}
        onOpenAdminControl={() => setIsAdminControlOpen(true)}
        onOpenNonGstVault={() => setIsNonGstVaultOpen(true)}
        onOpenBackupSettings={() => setIsBackupSettingsOpen(true)}
        onOpenDataRecovery={() => setIsDataRecoveryOpen(true)}
        bills={visibleBills}
        parties={visibleParties}
        inventory={inventory}
      />

      {/* Changes Saved Toast Notification */}
      <ChangesSavedToast />
    </div>
  );
}

