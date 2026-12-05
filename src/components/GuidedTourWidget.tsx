import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  X,
  FileText,
  Plus,
  Users,
  CreditCard,
  Printer,
  HelpCircle,
  Lightbulb,
  ShieldCheck,
  Eye,
  SlidersHorizontal,
} from 'lucide-react';
import { Bill, Party } from '../types';

interface Props {
  isEasyMode: boolean;
  onToggleEasyMode: (enabled: boolean) => void;
  onNewBill: () => void;
  onNavigateTab: (tab: any) => void;
  bills: Bill[];
  parties: Party[];
}

interface TourStep {
  id: number;
  title: string;
  hindiTitle: string;
  description: string;
  hindiDescription: string;
  icon: any;
  actionText: string;
  action: () => void;
  completedText: string;
  isDone: boolean;
}

export const GuidedTourWidget: React.FC<Props> = ({
  isEasyMode,
  onToggleEasyMode,
  onNewBill,
  onNavigateTab,
  bills,
  parties,
}) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showFullModal, setShowFullModal] = useState(false);

  // Auto-calculate completed steps based on real app data
  const hasParties = parties.length > 0;
  const hasBills = bills.length > 0;
  const hasPayments = bills.some((b) => (b.customerPayments && b.customerPayments.length > 0) || b.customerPaymentStatus === 'fully_paid');

  const tourSteps: TourStep[] = [
    {
      id: 1,
      title: 'Step 1: Check or Add Customer',
      hindiTitle: 'कस्टमर चेक करें या नया जोड़ें',
      description: 'Go to Client Ledgers to see customer accounts or add a new customer name and phone number.',
      hindiDescription: 'ग्राहक का नाम और फोन नंबर जोड़ने के लिए Client Ledgers में जाएं।',
      icon: Users,
      actionText: 'Open Client Ledgers',
      action: () => onNavigateTab('client-ledgers'),
      completedText: `${parties.length} customer accounts active`,
      isDone: hasParties,
    },
    {
      id: 2,
      title: 'Step 2: Create a Sales Bill',
      hindiTitle: 'पहला बिल या इनवॉइस बनाएं',
      description: 'Click "+ New Bill" button at the top right. Select customer, enter item bag quantity & price, then save.',
      hindiDescription: '+ New Bill बटन दबाएं, ग्राहक चुनें, सामान का रेट और क्वांटिटी डालकर सेव करें।',
      icon: Plus,
      actionText: '+ Create New Bill Now',
      action: () => onNewBill(),
      completedText: `${bills.length} bills saved in system`,
      isDone: hasBills,
    },
    {
      id: 3,
      title: 'Step 3: Collect & Settle Payment',
      hindiTitle: 'पेमेंट जमा करें (Quick Pay)',
      description: 'Click on any Bill from Bills List or Customer Ledger and press "Quick Pay" to record cash, UPI or bank payment.',
      hindiDescription: 'बिल पर क्लिक करके Quick Pay दबाएं और नकद या ऑनलाइन पेमेंट जमा करें।',
      icon: CreditCard,
      actionText: 'View Bills & Quick Pay',
      action: () => onNavigateTab('bills'),
      completedText: 'Payment recording verified',
      isDone: hasPayments,
    },
    {
      id: 4,
      title: 'Step 4: Print A5 Invoice or WhatsApp Share',
      hindiTitle: 'बिल प्रिंट करें या व्हाट्सएप पर भेजें',
      description: 'In Bill Details, click "Quick Print" (Alt+P) for clean printout or "Share via WhatsApp" for instant payment reminder.',
      hindiDescription: 'बिल डिटेल में Quick Print से प्रिंट निकालें या व्हाट्सएप पर मैसेज भेजें।',
      icon: Printer,
      actionText: 'Go to Bills List',
      action: () => onNavigateTab('bills'),
      completedText: 'Invoice print & share ready',
      isDone: hasBills,
    },
  ];

  const currentStep = tourSteps[currentStepIndex] || tourSteps[0];
  const totalSteps = tourSteps.length;
  const completedCount = tourSteps.filter((s) => s.isDone).length;

  if (!isEasyMode) {
    return null;
  }

  return (
    <>
      {/* PERSISTENT EASY MODE GUIDED BAR */}
      <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-amber-800 text-white shadow-md border-b border-amber-900/30 no-print sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
          {/* Left: Indicator & Step Info */}
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="px-2.5 py-1 bg-amber-950/40 rounded-lg border border-amber-400/30 text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
              <span>Easy Guided Mode</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs truncate">
              <span className="font-extrabold text-amber-100">
                {currentStep.title}
              </span>
              <span className="text-amber-200/80">•</span>
              <span className="text-amber-100/90 truncate">{currentStep.description}</span>
            </div>

            <div className="sm:hidden text-xs font-bold text-amber-100 truncate">
              {currentStep.title}
            </div>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={currentStep.action}
              className="px-3 py-1 bg-white text-amber-950 hover:bg-amber-50 font-black text-xs rounded-lg shadow-2xs transition-all cursor-pointer flex items-center gap-1"
            >
              <span>{currentStep.actionText}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowFullModal(true)}
              className="px-2.5 py-1 bg-amber-900/60 hover:bg-amber-950 text-amber-100 font-bold text-xs rounded-lg border border-amber-400/30 transition-all cursor-pointer hidden md:inline-flex items-center gap-1"
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-300" />
              <span>Guided Tour Guide ({completedCount}/{totalSteps})</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleEasyMode(false)}
              className="px-2 py-1 bg-amber-900/50 hover:bg-amber-950 text-amber-200 hover:text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
              title="Exit Easy Mode & show full advanced software view"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* DETAILED GUIDED TOUR MODAL OVERLAY */}
      <AnimatePresence>
        {showFullModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto no-print"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowFullModal(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200/90 my-8"
            >
              {/* MODAL HEADER */}
              <div className="bg-gradient-to-r from-amber-900 via-amber-800 to-amber-950 text-white p-5 flex items-center justify-between border-b border-amber-700">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-amber-500/20 text-amber-300 rounded-xl border border-amber-400/30">
                    <Sparkles className="w-6 h-6 text-amber-300" />
                  </div>
                  <div>
                    <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                      <span>Beginner's Easy Guided Tour</span>
                    </h3>
                    <p className="text-xs text-amber-200/90 mt-0.5">
                      4 Simple steps to run your bill book without needing computer expertise
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFullModal(false)}
                  className="p-1.5 text-amber-200 hover:text-white bg-amber-950/40 hover:bg-amber-950/60 rounded-xl transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* PROGRESS BAR */}
              <div className="bg-amber-50 p-3 border-b border-amber-100 flex items-center justify-between text-xs font-bold text-amber-900">
                <span>Progress: {completedCount} of {totalSteps} steps completed</span>
                <div className="w-36 bg-amber-200 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-600 h-full transition-all duration-300"
                    style={{ width: `${(completedCount / totalSteps) * 100}%` }}
                  />
                </div>
              </div>

              {/* STEPS ACCORDION LIST */}
              <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
                {tourSteps.map((step, idx) => {
                  const StepIcon = step.icon;
                  const isActive = idx === currentStepIndex;

                  return (
                    <div
                      key={step.id}
                      onClick={() => setCurrentStepIndex(idx)}
                      className={`p-4 rounded-xl border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-amber-50/70 border-amber-400 shadow-2xs'
                          : step.isDone
                          ? 'bg-emerald-50/50 border-emerald-200/90 hover:bg-emerald-50'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div
                            className={`p-2 rounded-xl text-white font-bold shrink-0 ${
                              step.isDone
                                ? 'bg-emerald-600'
                                : isActive
                                ? 'bg-amber-600'
                                : 'bg-slate-400'
                            }`}
                          >
                            <StepIcon className="w-5 h-5" />
                          </div>

                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-extrabold text-slate-900">
                                {step.title}
                              </h4>
                              {step.isDone && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>Done</span>
                                </span>
                              )}
                            </div>

                            <p className="text-xs font-semibold text-amber-900/90 mt-0.5">
                              🇮🇳 {step.hindiTitle}
                            </p>

                            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                              {step.description}
                            </p>
                            <p className="text-xs text-slate-500 italic mt-0.5">
                              {step.hindiDescription}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            step.action();
                            setShowFullModal(false);
                          }}
                          className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-2xs transition-all cursor-pointer shrink-0"
                        >
                          {step.actionText}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* FOOTER ACTIONS */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onToggleEasyMode(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl transition-all cursor-pointer"
                >
                  Switch to Advanced Software View
                </button>

                <button
                  type="button"
                  onClick={() => setShowFullModal(false)}
                  className="px-5 py-2 text-xs font-black text-white bg-amber-700 hover:bg-amber-800 rounded-xl shadow-xs transition-all cursor-pointer"
                >
                  Got It! Continue Working
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
