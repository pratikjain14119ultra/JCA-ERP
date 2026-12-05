import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Compass,
  Bot,
  Sparkles,
  Send,
  X,
  Maximize2,
  Minimize2,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Lightbulb,
  BookOpen,
  Keyboard,
  Layers,
  Search,
  RefreshCw,
  Plus,
  FileText,
  Users,
  Package,
  Scale,
  Building2,
  Lock,
  Printer,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  HelpCircle,
} from 'lucide-react';
import { VoiceMicButton } from './VoiceMicButton';
import {
  SCREEN_GUIDES,
  GUIDED_TOURS,
  PACKAGING_FORMULAS,
  KEYBOARD_SHORTCUTS,
  queryERPAppKnowledge,
  QuickActionItem,
  GuidedTour,
} from '../utils/erpAppKnowledge';
import { Bill, Party, InventoryItem } from '../types';

interface ERPGuideCopilotProps {
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  activeTab: string;
  onNavigateTab: (tab: any) => void;
  onNewBill: () => void;
  onOpenBagCalculator: () => void;
  onOpenGSTChecker: () => void;
  onOpenBulkWhatsApp: () => void;
  onOpenAdminControl: () => void;
  onOpenNonGstVault: () => void;
  onOpenBackupSettings: () => void;
  onOpenDataRecovery: () => void;
  bills?: Bill[];
  parties?: Party[];
  inventory?: InventoryItem[];
}

interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  actions?: QuickActionItem[];
  suggestedTourId?: string;
  isAiGenerated?: boolean;
}

export const ERPGuideCopilot: React.FC<ERPGuideCopilotProps> = ({
  isOpen,
  onOpen,
  onClose,
  activeTab,
  onNavigateTab,
  onNewBill,
  onOpenBagCalculator,
  onOpenGSTChecker,
  onOpenBulkWhatsApp,
  onOpenAdminControl,
  onOpenNonGstVault,
  onOpenBackupSettings,
  onOpenDataRecovery,
  bills = [],
  parties = [],
  inventory = [],
}) => {
  const [activeGuideTab, setActiveGuideTab] = useState<'chat' | 'screen' | 'tours' | 'cheatsheet'>('chat');
  const [isExpandedFull, setIsExpandedFull] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedTour, setSelectedTour] = useState<GuidedTour | null>(null);
  const [tourStepIndex, setTourStepIndex] = useState(0);

  // Chat message history
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome-1',
      sender: 'assistant',
      text: `Namaste! I am your **Jainam ERP Master Guide & Copilot**.\n\nI know everything about this application — from packaging bill costing (gauge, microns, 1 Kg to Pcs conversion, stereo dyes) and the Weekly Sales vs Expenses chart, to A4/A5 print previews, bank statement auto-reconciliation, and secret Non-GST vault.\n\nAsk me anything below, or explore the guided walkthroughs!`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      actions: [
        { id: 'a1', label: '🚀 Create New Bill', description: 'Open invoicing form', iconName: 'Plus', actionType: 'modal', target: 'new_bill' },
        { id: 'a2', label: '📊 View Weekly Chart', description: 'See sales vs expenses', iconName: 'LayoutDashboard', actionType: 'navigate', target: 'dashboard' },
        { id: 'a3', label: '🧮 Bag Price Calculator', description: 'Compute microns & pricing', iconName: 'Scale', actionType: 'modal', target: 'bag_calculator' },
      ],
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto scroll chat
  useEffect(() => {
    if (activeGuideTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeGuideTab]);

  // Global Keyboard Shortcut: Press '?' (Shift + /) or 'F1' to toggle Guide
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in an input/textarea
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select') {
        return;
      }

      if (e.key === '?' || e.key === 'F1') {
        e.preventDefault();
        if (isOpen) {
          onClose();
        } else {
          onOpen();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onOpen, onClose]);

  // Handle Action Trigger from Guide
  const handleExecuteAction = (action: QuickActionItem) => {
    if (action.actionType === 'navigate') {
      onNavigateTab(action.target);
    } else if (action.actionType === 'modal') {
      switch (action.target) {
        case 'new_bill':
          onNewBill();
          break;
        case 'bag_calculator':
          onOpenBagCalculator();
          break;
        case 'gst_checker':
          onOpenGSTChecker();
          break;
        case 'bulk_whatsapp':
          onOpenBulkWhatsApp();
          break;
        case 'admin_control':
          onOpenAdminControl();
          break;
        case 'non_gst_vault':
          onOpenNonGstVault();
          break;
        case 'backup_settings':
          onOpenBackupSettings();
          break;
        case 'data_recovery':
          onOpenDataRecovery();
          break;
        default:
          break;
      }
    }
  };

  // Helper to parse action tags from Gemini text (e.g., [ACTION:navigate:dashboard] or [ACTION:modal:new_bill])
  const parseActionTags = (rawText: string): { cleanText: string; actions: QuickActionItem[] } => {
    const actions: QuickActionItem[] = [];
    const actionRegex = /\[ACTION:(navigate|modal):([a-zA-Z0-9_\-]+)\]/g;

    let cleanText = rawText.replace(actionRegex, (_, type, target) => {
      let label = target.replace(/[-_]/g, ' ').toUpperCase();
      let icon = 'ArrowRight';

      if (target === 'dashboard') { label = '📊 Go to Dashboard'; icon = 'LayoutDashboard'; }
      else if (target === 'bills') { label = '📑 View Bills Register'; icon = 'FileText'; }
      else if (target === 'client-ledgers') { label = '👥 Customer Ledgers'; icon = 'Users'; }
      else if (target === 'inventory') { label = '📦 Warehouse Inventory'; icon = 'Package'; }
      else if (target === 'bank-importer') { label = '📥 Bank Importer'; icon = 'Building2'; }
      else if (target === 'expenses-ca') { label = '💰 CA & Expense Hub'; icon = 'Calculator'; }
      else if (target === 'sqlite-costing') { label = '🗄️ SQLite Engine'; icon = 'Database'; }
      else if (target === 'new_bill') { label = '🚀 Create New Bill'; icon = 'Plus'; }
      else if (target === 'bag_calculator') { label = '🧮 Bag Price Calculator'; icon = 'Scale'; }
      else if (target === 'bulk_whatsapp') { label = '💬 Broadcast WhatsApp'; icon = 'MessageSquare'; }
      else if (target === 'non_gst_vault') { label = '🔒 Stealth Vault (Ctrl+G)'; icon = 'Lock'; }
      else if (target === 'backup_settings') { label = '☁️ Backup Settings'; icon = 'CloudUpload'; }

      actions.push({
        id: `act-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        label,
        description: `Trigger ${target}`,
        iconName: icon,
        actionType: type as any,
        target,
      });

      return '';
    });

    return { cleanText: cleanText.trim(), actions };
  };

  // Handle Question Submission
  const handleAskQuestion = async (questionText?: string) => {
    const query = (questionText || inputText).trim();
    if (!query || isLoading) return;

    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: time,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setIsLoading(true);

    try {
      // 1. First consult server-side Gemini guide API
      const contextData = {
        currentTab: activeTab,
        totalBills: bills.length,
        totalParties: parties.length,
        totalInventory: inventory.length,
        totalSales: bills.reduce((acc, b) => acc + (b.totalSaleAmount || 0), 0),
        totalReceivables: bills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0),
      };

      const response = await fetch('/api/erp-guide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: query,
          currentTab: activeTab,
          contextData,
        }),
      });

      const data = await response.json();

      if (data && data.success && data.reply) {
        const { cleanText, actions } = parseActionTags(data.reply);
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: 'assistant',
            text: cleanText,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            actions: actions.length > 0 ? actions : undefined,
            isAiGenerated: true,
          },
        ]);
      } else {
        // Fallback to high-grade built-in offline knowledge engine
        const offlineResult = queryERPAppKnowledge(query);
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: 'assistant',
            text: offlineResult.reply,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            actions: offlineResult.suggestedActions,
            suggestedTourId: offlineResult.matchedTour?.id,
          },
        ]);
      }
    } catch {
      // Offline fallback
      const offlineResult = queryERPAppKnowledge(query);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          sender: 'assistant',
          text: offlineResult.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          actions: offlineResult.suggestedActions,
          suggestedTourId: offlineResult.matchedTour?.id,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const currentScreenGuide = SCREEN_GUIDES[activeTab] || SCREEN_GUIDES['dashboard'];

  // Start a guided tour
  const handleStartTour = (tour: GuidedTour) => {
    setSelectedTour(tour);
    setTourStepIndex(0);
    setActiveGuideTab('tours');
  };

  return (
    <>
      {/* 1. FLOATING LAUNCHER BADGE (ALWAYS VISIBLE AT BOTTOM-RIGHT) */}
      {!isOpen && (
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="fixed bottom-6 right-6 z-40 no-print"
        >
          <button
            onClick={onOpen}
            className="group relative flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-indigo-700 via-indigo-600 to-amber-600 hover:from-indigo-600 hover:to-amber-500 text-white rounded-full shadow-2xl hover:shadow-indigo-500/25 border-2 border-indigo-400/40 transition-all cursor-pointer"
            title="Ask ERP Guide & Copilot (Shortcut: ? or F1)"
          >
            {/* Pulsing indicator */}
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-300"></span>
            </span>

            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-300 animate-spin-slow group-hover:rotate-45 transition-transform" />
              <div className="text-left">
                <div className="text-xs font-black tracking-wide flex items-center gap-1.5 leading-tight">
                  <span>ERP Guide & Copilot</span>
                  <span className="bg-amber-400/30 text-amber-200 text-[9px] font-bold px-1.5 py-0.2 rounded border border-amber-300/40">
                    AI
                  </span>
                </div>
                <div className="text-[10px] text-indigo-100 font-medium opacity-90 leading-tight">
                  Knows all app features &bull; Press ?
                </div>
              </div>
            </div>
          </button>
        </motion.div>
      )}

      {/* 2. SLIDE-OVER / DOCKED GUIDE PANEL OR FULL MODAL */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 overflow-hidden no-print flex items-center justify-end">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="absolute inset-0 bg-slate-950/60 backdrop-blur-xs"
            />

            {/* Main Guide Drawer Panel */}
            <motion.div
              initial={{ x: '100%', opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className={`relative z-10 bg-slate-900 border-l border-slate-700/80 shadow-2xl flex flex-col text-slate-100 overflow-hidden ${
                isExpandedFull
                  ? 'w-full max-w-4xl h-full'
                  : 'w-full max-w-xl h-full'
              }`}
            >
              {/* Header */}
              <div className="p-4 bg-gradient-to-r from-slate-950 via-indigo-950 to-slate-900 border-b border-slate-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-amber-500 flex items-center justify-center text-white shadow-lg shrink-0">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-white tracking-wide">
                        Jainam ERP Master Guide
                      </h2>
                      <span className="text-[10px] font-bold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30">
                        In-App Copilot
                      </span>
                    </div>
                    <p className="text-xs text-indigo-200/90 truncate max-w-xs">
                      Knows all packaging formulas, workflows & ledgers
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setIsExpandedFull(!isExpandedFull)}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                    title={isExpandedFull ? 'Contract' : 'Expand Width'}
                  >
                    {isExpandedFull ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={onClose}
                    className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
                    title="Close Guide (Esc)"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="px-3 py-2 bg-slate-950 border-b border-slate-800 flex items-center justify-between gap-1 overflow-x-auto text-xs shrink-0">
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setActiveGuideTab('chat')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeGuideTab === 'chat'
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Ask Guide</span>
                  </button>

                  <button
                    onClick={() => setActiveGuideTab('screen')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeGuideTab === 'screen'
                        ? 'bg-amber-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>This Screen</span>
                    <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                  </button>

                  <button
                    onClick={() => setActiveGuideTab('tours')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeGuideTab === 'tours'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Walkthroughs ({GUIDED_TOURS.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveGuideTab('cheatsheet')}
                    className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeGuideTab === 'cheatsheet'
                        ? 'bg-slate-700 text-white shadow-md'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                    }`}
                  >
                    <Keyboard className="w-3.5 h-3.5 text-slate-300" />
                    <span>Formulas & Keys</span>
                  </button>
                </div>
              </div>

              {/* TAB 1: ASK GUIDE (CHAT & VOICE INTERACTION) */}
              {activeGuideTab === 'chat' && (
                <div className="flex-1 flex flex-col min-h-0 bg-slate-900">
                  {/* Messages Area */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${
                          m.sender === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[90%] p-4 rounded-2xl text-xs leading-relaxed shadow-sm ${
                            m.sender === 'user'
                              ? 'bg-indigo-600 text-white rounded-tr-none'
                              : 'bg-slate-800/90 text-slate-100 border border-slate-700/80 rounded-tl-none'
                          }`}
                        >
                          <div className="whitespace-pre-wrap">{m.text}</div>

                          {/* Quick Action Buttons inside message */}
                          {m.actions && m.actions.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-slate-700/60 flex flex-wrap gap-2">
                              {m.actions.map((act) => (
                                <button
                                  key={act.id}
                                  onClick={() => handleExecuteAction(act)}
                                  className="px-3 py-1.5 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-500/40 rounded-lg font-bold text-[11px] flex items-center gap-1.5 transition-all cursor-pointer"
                                >
                                  <span>{act.label}</span>
                                  <ArrowRight className="w-3 h-3 text-indigo-300" />
                                </button>
                              ))}
                            </div>
                          )}

                          {/* Suggested Tour Link if present */}
                          {m.suggestedTourId && (
                            <div className="mt-2.5">
                              <button
                                onClick={() => {
                                  const t = GUIDED_TOURS.find((tour) => tour.id === m.suggestedTourId);
                                  if (t) handleStartTour(t);
                                }}
                                className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 rounded-lg font-bold text-[10px] flex items-center gap-1 transition-all cursor-pointer"
                              >
                                <BookOpen className="w-3 h-3 text-amber-300" />
                                <span>Launch Step-by-Step Walkthrough</span>
                              </button>
                            </div>
                          )}

                          <span
                            className={`text-[9px] block text-right mt-1.5 font-mono ${
                              m.sender === 'user' ? 'text-indigo-200' : 'text-slate-400'
                            }`}
                          >
                            {m.timestamp}
                          </span>
                        </div>
                      </div>
                    ))}

                    {isLoading && (
                      <div className="flex items-center gap-2 text-xs text-indigo-300 font-mono p-3 bg-slate-800/60 rounded-xl w-max border border-slate-700">
                        <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                        <span>Searching Jainam ERP knowledge base...</span>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  {/* Suggested Prompts Bar */}
                  <div className="px-4 py-2 bg-slate-950/80 border-t border-slate-800/80 overflow-x-auto flex items-center gap-1.5 shrink-0 text-[11px]">
                    <span className="text-slate-400 font-bold shrink-0">Popular:</span>
                    <button
                      onClick={() => handleAskQuestion('How do I create a new bill?')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-200 rounded-lg whitespace-nowrap border border-slate-700 cursor-pointer"
                    >
                      + Create Bill
                    </button>
                    <button
                      onClick={() => handleAskQuestion('How does Print Preview work for A4 and A5?')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-200 rounded-lg whitespace-nowrap border border-slate-700 cursor-pointer"
                    >
                      🖨️ A4/A5 Print Preview
                    </button>
                    <button
                      onClick={() => handleAskQuestion('How to read the Weekly Sales vs Expenses chart?')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-200 rounded-lg whitespace-nowrap border border-slate-700 cursor-pointer"
                    >
                      📊 Weekly Sales Chart
                    </button>
                    <button
                      onClick={() => handleAskQuestion('How do I import bank statements?')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-200 rounded-lg whitespace-nowrap border border-slate-700 cursor-pointer"
                    >
                      📥 Bank Importer
                    </button>
                    <button
                      onClick={() => handleAskQuestion('How to access the secret Non-GST Vault?')}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-indigo-200 rounded-lg whitespace-nowrap border border-slate-700 cursor-pointer"
                    >
                      🔒 Non-GST Vault (Ctrl+G)
                    </button>
                  </div>

                  {/* Chat Input Bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAskQuestion();
                    }}
                    className="p-3 bg-slate-950 border-t border-slate-800 flex items-center gap-2 shrink-0"
                  >
                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder="Ask anything e.g. How to preview A5 bill or calculate microns?"
                      className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                    />

                    <VoiceMicButton
                      onTranscript={(spokenText) =>
                        setInputText((prev) => (prev ? `${prev} ${spokenText}` : spokenText))
                      }
                      title="Speak question via voice microphone"
                    />

                    <button
                      type="submit"
                      disabled={!inputText.trim() || isLoading}
                      className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-lg transition-all cursor-pointer"
                    >
                      <span>Ask</span>
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: CURRENT SCREEN GUIDE (CONTEXT AWARE) */}
              {activeGuideTab === 'screen' && (
                <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-900">
                  {/* Screen Header Card */}
                  <div className="p-4 bg-gradient-to-br from-indigo-950 via-slate-800 to-indigo-900 border border-indigo-700/40 rounded-2xl">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded border border-amber-500/30">
                        {currentScreenGuide.badge}
                      </span>
                      <span className="text-[11px] font-mono text-indigo-300">
                        Tab: {activeTab}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-white mb-1">
                      {currentScreenGuide.screenTitle}
                    </h3>
                    <p className="text-xs text-indigo-100 leading-relaxed">
                      {currentScreenGuide.description}
                    </p>
                  </div>

                  {/* What You Can Do */}
                  <div className="p-4 bg-slate-950/80 border border-slate-800 rounded-2xl">
                    <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      <span>What You Can Do Here</span>
                    </h4>
                    <ul className="space-y-2 text-xs text-slate-300">
                      {currentScreenGuide.whatYouCanDo.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-amber-400 font-bold shrink-0">&bull;</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Pro Tips & Shortcuts */}
                  <div className="p-4 bg-amber-950/30 border border-amber-800/40 rounded-2xl">
                    <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-400" />
                      <span>Pro Tips & Best Practices</span>
                    </h4>
                    <ul className="space-y-2 text-xs text-amber-100/90">
                      {currentScreenGuide.proTips.map((tip, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-amber-400 font-bold shrink-0">&rarr;</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Key Action Shortcuts on this screen */}
                  {currentScreenGuide.keyActions.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        Fast Shortcuts
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {currentScreenGuide.keyActions.map((act) => (
                          <button
                            key={act.id}
                            onClick={() => handleExecuteAction(act)}
                            className="p-3 bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 rounded-xl text-left transition-all cursor-pointer group"
                          >
                            <div className="font-bold text-xs text-white group-hover:text-amber-300 flex items-center justify-between">
                              <span>{act.label}</span>
                              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-1 transition-transform" />
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {act.description}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: STEP-BY-STEP INTERACTIVE WALKTHROUGHS */}
              {activeGuideTab === 'tours' && (
                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-900">
                  {selectedTour ? (
                    /* Active Tour Step View */
                    <div className="space-y-4">
                      {/* Tour Header with Back button */}
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() => setSelectedTour(null)}
                          className="text-xs font-bold text-indigo-300 hover:text-white flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>All Walkthroughs</span>
                        </button>
                        <span className="text-[11px] font-mono text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/30">
                          Step {tourStepIndex + 1} of {selectedTour.steps.length}
                        </span>
                      </div>

                      {/* Step Card */}
                      <div className="p-5 bg-slate-950 border border-indigo-700/50 rounded-2xl shadow-xl space-y-4">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-wider text-amber-400 mb-1">
                            {selectedTour.title}
                          </div>
                          <h3 className="text-base font-bold text-white">
                            {selectedTour.steps[tourStepIndex].title}
                          </h3>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">
                          {selectedTour.steps[tourStepIndex].description}
                        </p>

                        {selectedTour.steps[tourStepIndex].tips && (
                          <div className="p-3 bg-amber-950/40 border border-amber-700/50 rounded-xl text-xs text-amber-200 flex items-start gap-2">
                            <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                            <span>{selectedTour.steps[tourStepIndex].tips}</span>
                          </div>
                        )}

                        {/* Direct Action Trigger for this step */}
                        {selectedTour.steps[tourStepIndex].actionLabel && (
                          <button
                            onClick={() => {
                              const step = selectedTour.steps[tourStepIndex];
                              if (step.actionType && step.actionTarget) {
                                handleExecuteAction({
                                  id: `step-${tourStepIndex}`,
                                  label: step.actionLabel || 'Execute',
                                  description: 'Run step action',
                                  iconName: 'ArrowRight',
                                  actionType: step.actionType,
                                  target: step.actionTarget,
                                });
                              }
                            }}
                            className="w-full py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-bold text-xs rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-all"
                          >
                            <span>{selectedTour.steps[tourStepIndex].actionLabel}</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}

                        {/* Navigation controls for Tour */}
                        <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                          <button
                            disabled={tourStepIndex === 0}
                            onClick={() => setTourStepIndex((prev) => Math.max(0, prev - 1))}
                            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            <span>Previous</span>
                          </button>

                          {tourStepIndex < selectedTour.steps.length - 1 ? (
                            <button
                              onClick={() => setTourStepIndex((prev) => prev + 1)}
                              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shadow"
                            >
                              <span>Next Step</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                setSelectedTour(null);
                              }}
                              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer shadow"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Complete Tour</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Tour List Selection */
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                          Select an Interactive Walkthrough
                        </h3>
                        <span className="text-[10px] text-indigo-300 font-mono">
                          {GUIDED_TOURS.length} Guided Tours
                        </span>
                      </div>

                      {GUIDED_TOURS.map((tour) => (
                        <div
                          key={tour.id}
                          className="p-4 bg-slate-950 border border-slate-800 hover:border-indigo-600 rounded-2xl transition-all cursor-pointer group"
                          onClick={() => handleStartTour(tour)}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                              {tour.category} &bull; {tour.estimatedMinutes} min
                            </span>
                            <span className="text-[11px] text-slate-400 group-hover:text-amber-400 font-bold flex items-center gap-1">
                              <span>Start Walkthrough</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          </div>
                          <h4 className="text-sm font-bold text-white group-hover:text-indigo-200">
                            {tour.title}
                          </h4>
                          <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                            {tour.summary}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: FORMULAS & SHORTCUTS CHEAT SHEET */}
              {activeGuideTab === 'cheatsheet' && (
                <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-slate-900">
                  {/* Formulas Section */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-2">
                      <Scale className="w-4 h-4 text-amber-400" />
                      <span>Polyethylene Packaging Formulas</span>
                    </h3>

                    <div className="space-y-2.5">
                      {PACKAGING_FORMULAS.map((f, idx) => (
                        <div key={idx} className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1.5">
                          <div className="text-xs font-bold text-white">{f.name}</div>
                          <div className="px-2.5 py-1 bg-slate-900 border border-slate-800 rounded font-mono text-[11px] text-amber-300">
                            {f.formula}
                          </div>
                          <div className="text-[11px] text-slate-400">{f.details}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Keyboard Shortcuts */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-indigo-300 uppercase tracking-wider flex items-center gap-2">
                      <Keyboard className="w-4 h-4 text-indigo-400" />
                      <span>Keyboard Shortcuts</span>
                    </h3>

                    <div className="space-y-2">
                      {KEYBOARD_SHORTCUTS.map((k, idx) => (
                        <div
                          key={idx}
                          className="p-3 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-3 text-xs"
                        >
                          <span className="text-slate-300">{k.description}</span>
                          <kbd className="px-2.5 py-1 bg-slate-900 border border-slate-700 text-amber-300 rounded font-mono font-bold text-[11px] shadow-sm shrink-0">
                            {k.key}
                          </kbd>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
