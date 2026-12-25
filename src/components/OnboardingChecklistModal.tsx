import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  ShieldCheck,
  Lock,
  Building2,
  Package,
  Users,
  Key,
  Database,
  ArrowRight,
  Sparkles,
  X,
  RefreshCw,
  Download,
  ExternalLink,
  ChevronRight,
  Check,
  AlertCircle,
  BookOpen,
  Layers,
  FileText,
} from 'lucide-react';
import { Bill, Party, InventoryItem } from '../types';
import { getStoredGoLiveDate, saveGoLiveDate, formatIsoToDDMMYYYY } from '../utils/goLiveUtils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  parties: Party[];
  inventory?: InventoryItem[];
  onNavigateTab: (tab: any) => void;
  onOpenNonGstVault: () => void;
  onOpenBackupSettings: () => void;
  onExportAllData?: () => void;
  isNonGstUnlocked?: boolean;
  goLiveDate?: string;
  onUpdateGoLiveDate?: (isoDate: string) => void;
}

interface StepItem {
  id: string;
  title: string;
  category: string;
  description: string;
  icon: any;
  actionText: string;
  action: () => void;
  isCompleted: boolean;
  autoCheckReason?: string;
  details: string[];
}

const STORAGE_KEY = 'jainam_onboarding_completed_steps';
const SETUP_LOCKED_KEY = 'jainam_setup_environment_locked';

export const OnboardingChecklistModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bills,
  parties,
  inventory = [],
  onNavigateTab,
  onOpenNonGstVault,
  onOpenBackupSettings,
  onExportAllData,
  isNonGstUnlocked = false,
  goLiveDate,
  onUpdateGoLiveDate,
}) => {
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [isEnvironmentLocked, setIsEnvironmentLocked] = useState<boolean>(false);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [localGoLiveDate, setLocalGoLiveDate] = useState<string>(() => goLiveDate || getStoredGoLiveDate());

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setCompletedSteps(JSON.parse(saved));
      }
      const locked = localStorage.getItem(SETUP_LOCKED_KEY);
      if (locked === 'true') {
        setIsEnvironmentLocked(true);
      }
    } catch (e) {
      console.error('Error loading onboarding state', e);
    }
  }, [isOpen]);

  const toggleStepCompleted = (stepId: string) => {
    const updated = completedSteps.includes(stepId)
      ? completedSteps.filter((id) => id !== stepId)
      : [...completedSteps, stepId];
    setCompletedSteps(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  };

  const handleLockEnvironment = () => {
    setIsEnvironmentLocked(true);
    localStorage.setItem(SETUP_LOCKED_KEY, 'true');
    // Ensure step 5 is marked completed
    if (!completedSteps.includes('step-5')) {
      const updated = [...completedSteps, 'step-5'];
      setCompletedSteps(updated);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    }
  };

  const handleUnlockEnvironment = () => {
    setIsEnvironmentLocked(false);
    localStorage.setItem(SETUP_LOCKED_KEY, 'false');
  };

  if (!isOpen) return null;

  // Auto detect completion conditions
  const hasParties = parties.length > 0;
  const hasInventory = inventory.length > 0;
  const hasBills = bills.length > 0;
  const isPinConfigured = localStorage.getItem('jainam_nongst_pin') !== null;

  const steps: StepItem[] = [
    {
      id: 'step-1',
      title: 'Configure Company Master & Tax Details',
      category: 'System Setup',
      description: 'Set your business name, GSTIN, Bank A/C details, IFSC, and default invoice disclaimer terms.',
      icon: Building2,
      actionText: 'Open Backup & Company Settings',
      action: () => {
        onClose();
        onOpenBackupSettings();
      },
      isCompleted: completedSteps.includes('step-1') || isPinConfigured,
      autoCheckReason: isPinConfigured ? 'Company profile & PIN structure saved' : undefined,
      details: [
        'Enter Company Name: Jainam Poly Pack / Custom Entity',
        'Add GSTIN, PAN, and State Code for proper tax invoice generation',
        'Provide Bank Account, IFSC, and UPI ID for instant QR invoice payments',
      ],
    },
    {
      id: 'step-2',
      title: 'Import/Set Up Party Ledgers & Opening Balances',
      category: 'Ledger Masters',
      description: 'Create Client (Customer) and Manufacturer accounts with their respective opening debit/credit balances.',
      icon: Users,
      actionText: 'Manage Client Ledgers',
      action: () => {
        onClose();
        onNavigateTab('client-ledgers');
      },
      isCompleted: completedSteps.includes('step-2') || hasParties,
      autoCheckReason: hasParties ? `${parties.length} Party Ledger(s) existing` : undefined,
      details: [
        'Navigate to Client or Manufacturer Ledgers',
        'Enter Party Name, Phone, GSTIN, and Opening Balance (₹)',
        'Optionally use Excel Bulk Importer to load hundreds of parties in seconds',
      ],
    },
    {
      id: 'step-3',
      title: 'Configure Opening Stock Inventory & Bag Sizes',
      category: 'Inventory Setup',
      description: 'Record initial poly bags, rolls, films, or liner stock with GSM, Micron thickness, and min reorder thresholds.',
      icon: Package,
      actionText: 'Go to Stock Inventory',
      action: () => {
        onClose();
        onNavigateTab('inventory');
      },
      isCompleted: completedSteps.includes('step-3') || hasInventory,
      autoCheckReason: hasInventory ? `${inventory.length} Inventory Item(s) in catalog` : undefined,
      details: [
        'Define Bag Types (HM, LDPE, LLDPE, BOPP, Zipper, Rolls)',
        'Set conversion factor (e.g., 1 Bag = 25 Kg or 1000 Pcs)',
        'Input Opening Stock Quantities and Minimum Alert Level',
      ],
    },
    {
      id: 'step-4',
      title: 'Configure Security PIN & Non-GST Vault Lock',
      category: 'Security & Access',
      description: 'Protect non-GST estimates, internal costings, and profit margins behind a 4-digit security PIN.',
      icon: Key,
      actionText: 'Open Security PIN Vault',
      action: () => {
        onClose();
        onOpenNonGstVault();
      },
      isCompleted: completedSteps.includes('step-4') || isPinConfigured,
      autoCheckReason: isPinConfigured ? 'Non-GST Vault PIN is Active' : undefined,
      details: [
        'Set up a secret 4-digit PIN for Non-GST and internal costing privacy',
        'Prevents unauthorized staff from altering raw cost rates or profit margins',
        'Auto-locks vault when switching tabs or closing session',
      ],
    },
    {
      id: 'step-5',
      title: 'Verify Setup & Lock Environment Safety State',
      category: 'Environment Protection',
      description: 'Take a 1-click JSON backup of your initial setup data and lock the environment to avoid accidental overrides.',
      icon: ShieldCheck,
      actionText: 'Export Initial Backup JSON',
      action: () => {
        if (onExportAllData) onExportAllData();
      },
      isCompleted: completedSteps.includes('step-5') || isEnvironmentLocked,
      autoCheckReason: isEnvironmentLocked ? 'Environment Locked' : undefined,
      details: [
        'Generate an offline JSON backup of your clean initial state',
        'Click "Lock Setup Environment" below to secure initial configuration',
        'All future transactions will automatically append non-destructively',
      ],
    },
  ];

  const totalSteps = steps.length;
  const completedCount = steps.filter((s) => s.isCompleted).length;
  const progressPercent = Math.round((completedCount / totalSteps) * 100);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-xs p-3 sm:p-5"
    >
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full text-slate-800 border border-slate-200 relative animate-fade-in max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-2xl shadow-md shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg font-black tracking-tight text-white">
                  Initial Setup & Onboarding Guide
                </h3>
                {isEnvironmentLocked ? (
                  <span className="px-2.5 py-0.5 text-[10px] font-black bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 rounded-full flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Environment Locked
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 text-[10px] font-black bg-amber-500/30 text-amber-300 border border-amber-400/40 rounded-full flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Setup Mode Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Step-by-step master checklist to initialize ledgers, stock, tax rates, and lock system security.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Bar Header Banner */}
        <div className="bg-white border-b border-slate-200 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-semibold text-slate-900">Go-Live Date (Historical Cutover)</div>
            <div className="text-[11px] text-slate-500">
              Bills before{' '}
              <span className="font-mono font-medium text-slate-700">
                {formatIsoToDDMMYYYY(localGoLiveDate)}
              </span>{' '}
              are auto-marked Historical Backfill (won&apos;t double-count live balances or stock).
            </div>
          </div>
          <input
            type="date"
            value={localGoLiveDate}
            onChange={(e) => {
              const nextDate = e.target.value;
              setLocalGoLiveDate(nextDate);
              if (nextDate && /^\d{4}-\d{2}-\d{2}$/.test(nextDate)) {
                saveGoLiveDate(nextDate);
                onUpdateGoLiveDate?.(nextDate);
              }
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs text-slate-900"
          />
        </div>

        <div className="bg-slate-100 border-b border-slate-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:w-2/3 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-black text-slate-800">
              <span>Onboarding Progress</span>
              <span className="text-indigo-600">{completedCount} of {totalSteps} Completed ({progressPercent}%)</span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-[#C87D4B] h-full transition-all duration-500 ease-out"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isEnvironmentLocked ? (
              <button
                type="button"
                onClick={handleUnlockEnvironment}
                className="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5 text-amber-700" /> Unlock Setup Mode
              </button>
            ) : (
              <button
                type="button"
                onClick={handleLockEnvironment}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Lock Environment
              </button>
            )}
          </div>
        </div>

        {/* Body Steps List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs text-slate-700">
          {steps.map((step, index) => {
            const IconComp = step.icon;
            const isDone = step.isCompleted;

            return (
              <div
                key={step.id}
                className={`p-4 rounded-2xl border transition-all duration-200 ${
                  isDone
                    ? 'bg-emerald-50/50 border-emerald-200/90'
                    : activeStepIndex === index
                    ? 'bg-white border-indigo-500 shadow-md ring-2 ring-indigo-500/20'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleStepCompleted(step.id)}
                      className="mt-0.5 cursor-pointer text-slate-400 hover:text-indigo-600 transition-colors"
                      title={isDone ? 'Mark as pending' : 'Mark as completed'}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 fill-emerald-100" />
                      ) : (
                        <Circle className="w-5 h-5 text-slate-300 hover:text-indigo-600" />
                      )}
                    </button>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                          Step {index + 1}: {step.category}
                        </span>
                        {step.autoCheckReason && (
                          <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-200 flex items-center gap-1">
                            <Check className="w-3 h-3" /> {step.autoCheckReason}
                          </span>
                        )}
                      </div>

                      <h4
                        className={`text-sm font-black ${
                          isDone ? 'text-slate-700 line-through decoration-emerald-500/50' : 'text-slate-900'
                        }`}
                      >
                        {step.title}
                      </h4>

                      <p className="text-xs text-slate-600 font-medium leading-relaxed">
                        {step.description}
                      </p>

                      {/* Detail points */}
                      <ul className="pt-2 space-y-1 text-[11px] text-slate-500 list-disc pl-4">
                        {step.details.map((detail, dIdx) => (
                          <li key={dIdx}>{detail}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-2">
                    <button
                      type="button"
                      onClick={step.action}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-xl text-xs cursor-pointer flex items-center gap-1.5 shadow-2xs transition-all"
                    >
                      <span>{step.actionText}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Environmental Safety Guidance Card */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-5 rounded-2xl space-y-3 shadow-lg border border-slate-800 mt-6">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <h4 className="font-extrabold text-sm text-white">
                How to Safely Lock & Secure Your Production Environment
              </h4>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed font-normal">
              Once you finish setting up opening stock quantities, party ledgers, and company tax details, follow these 3 best practices to prevent unauthorized modifications:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3 bg-slate-800/80 border border-slate-700 rounded-xl space-y-1">
                <span className="text-[10px] font-black text-indigo-300 uppercase">1. Set Non-GST PIN</span>
                <p className="text-[11px] text-slate-200 font-medium">
                  Configures a 4-digit vault PIN so non-GST estimates & cost rates remain locked from unauthorized view.
                </p>
              </div>

              <div className="p-3 bg-slate-800/80 border border-slate-700 rounded-xl space-y-1">
                <span className="text-[10px] font-black text-emerald-300 uppercase">2. Take 1-Click JSON Backup</span>
                <p className="text-[11px] text-slate-200 font-medium">
                  Downloads an offline `.json` snapshot of your initial setup data to keep safe on local storage or drive.
                </p>
              </div>

              <div className="p-3 bg-slate-800/80 border border-slate-700 rounded-xl space-y-1">
                <span className="text-[10px] font-black text-purple-300 uppercase">3. Lock Environment</span>
                <p className="text-[11px] text-slate-200 font-medium">
                  Marks the setup environment locked so all future activity appends safely without structure loss.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            💡 You can re-open this Onboarding Guide anytime from the Navbar menu.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-black transition-all cursor-pointer"
          >
            Close Guide
          </button>
        </div>
      </div>
    </div>
  );
};
