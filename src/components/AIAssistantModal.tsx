import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Bot, Send, Sparkles, MessageSquarePlus, CheckCircle2, RefreshCw, Lightbulb, ShieldCheck } from 'lucide-react';
import { Bill, Party, InventoryItem } from '../types';
import { VoiceMicButton } from './VoiceMicButton';

interface AIAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  parties: Party[];
  inventory: InventoryItem[];
}

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  isOpen,
  onClose,
  bills,
  parties,
  inventory,
}) => {
  const [messages, setMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string; time: string }>>([
    {
      sender: 'ai',
      text: 'Namaste! I am your AI software and accounting assistant for Jainam ERP. You can ask me business queries OR instruct me on new software features, formulas, GST additions, and custom reports you want created!',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isFeedbackMode, setIsFeedbackMode] = useState(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState(false);

  // Keyboard Escape listener
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Prepare live context data to send to server Gemini API
  const totalSales = bills.reduce((acc, b) => acc + b.totalSaleAmount, 0);
  const totalReceivables = bills.reduce((acc, b) => acc + b.customerBalanceDue, 0);
  const totalPayables = bills.reduce((acc, b) => acc + b.manufacturerBalanceDue, 0);
  const totalProfit = bills.reduce((acc, b) => acc + b.netProfit, 0);

  const contextData = {
    totalSales,
    totalReceivables,
    totalPayables,
    totalProfit,
    billCount: bills.length,
    partyCount: parties.length,
    parties: parties.map((p) => ({ name: p.name, type: p.type, city: p.city })),
    recentBills: bills.slice(-5).map((b) => ({
      billNumber: b.billNumber,
      customerName: b.customerName,
      totalSaleAmount: b.totalSaleAmount,
      customerBalanceDue: b.customerBalanceDue,
      netProfit: b.netProfit,
    })),
    stockInventory: inventory.map((i) => ({
      name: i.name,
      stockKg: i.currentStockBuyUnit,
      stockPcs: i.currentStockSellUnit,
    })),
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isLoading) return;

    const userMsg = inputText.trim();
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setMessages((prev) => [...prev, { sender: 'user', text: userMsg, time }]);
    setInputText('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          contextData,
          feedbackMode: isFeedbackMode,
        }),
      });

      const data = await response.json();
      const aiReply = data.reply || data.error || 'I am ready to assist with your software query.';

      setMessages((prev) => [...prev, { sender: 'ai', text: aiReply, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }]);

      if (isFeedbackMode) {
        setFeedbackSuccess(true);
        setTimeout(() => setFeedbackSuccess(false), 3000);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: 'I received your message. You can also review your financial reports directly in the Dashboard and Ledgers.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-4"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="bg-[#FAF8F5] border border-[#DFD8CC] rounded-2xl w-full max-w-xl h-[85vh] shadow-2xl overflow-hidden flex flex-col text-stone-900"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#FAF7F2] border-b border-[#DFD8CC] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-800 shadow-2xs">
              <Bot className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                <span>Jainam ERP AI Assistant</span>
                <span className="text-[10px] font-semibold bg-amber-100 text-amber-900 px-2 py-0.5 rounded-full border border-amber-300">
                  Gemini
                </span>
              </h2>
              <p className="text-xs text-stone-600">Knows all software bills, ledgers, stock & upgrade ideas</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-lg cursor-pointer border border-[#DFD8CC]">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Toggle */}
        <div className="px-6 py-2.5 bg-[#F5F2EB] border-b border-[#DFD8CC] flex items-center justify-between shrink-0 text-xs">
          <span className="text-stone-600 flex items-center gap-1.5 font-medium">
            <Lightbulb className="w-3.5 h-3.5 text-amber-700" />
            <span>Mode:</span>
          </span>
          <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-[#DFD8CC] shadow-2xs">
            <button
              onClick={() => setIsFeedbackMode(false)}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                !isFeedbackMode ? 'bg-stone-800 text-stone-50 shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Ask Business AI Query
            </button>
            <button
              onClick={() => setIsFeedbackMode(true)}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                isFeedbackMode ? 'bg-amber-700 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <MessageSquarePlus className="w-3 h-3" />
              <span>Submit Upgrade Idea</span>
            </button>
          </div>
        </div>

        {/* Message Chat List */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4 bg-[#FAF8F5]">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] p-3.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                  m.sender === 'user'
                    ? 'bg-stone-800 text-stone-50 rounded-tr-none'
                    : 'bg-white text-stone-800 border border-[#DFD8CC] rounded-tl-none shadow-2xs'
                }`}
              >
                <p className="whitespace-pre-wrap">{m.text}</p>
                <span
                  className={`text-[9px] block text-right mt-1.5 font-mono ${
                    m.sender === 'user' ? 'text-stone-400' : 'text-stone-500'
                  }`}
                >
                  {m.time}
                </span>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-amber-800 font-mono p-3 bg-amber-50 border border-amber-200 rounded-xl w-max">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-700" />
              <span>Analyzing Jainam ERP Business Data...</span>
            </div>
          )}

          {feedbackSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>Your upgrade idea has been logged! We will incorporate it in future edits.</span>
            </div>
          )}
        </div>

        {/* Chat Input */}
        <form onSubmit={handleSendMessage} className="p-4 bg-[#FAF7F2] border-t border-[#DFD8CC] flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={
              isFeedbackMode
                ? "Describe feature upgrade ideas or changes you want..."
                : "Ask AI e.g. Who owes us the highest balance?"
            }
            className="flex-1 bg-white border border-[#DFD8CC] rounded-xl px-4 py-2.5 text-xs text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 font-medium shadow-2xs"
          />

          <VoiceMicButton
            onTranscript={(spokenText) =>
              setInputText((prev) => (prev ? `${prev} ${spokenText}` : spokenText))
            }
            title="Speak your prompt or software upgrade request via Voice"
          />

          <button
            type="submit"
            disabled={!inputText.trim() || isLoading}
            className={`px-5 py-2.5 rounded-xl font-bold text-xs text-white flex items-center gap-2 shadow-xs transition-all cursor-pointer ${
              isFeedbackMode
                ? 'bg-amber-700 hover:bg-amber-600 disabled:bg-stone-200 disabled:text-stone-400'
                : 'bg-stone-800 hover:bg-stone-700 disabled:bg-stone-200 disabled:text-stone-400 border border-stone-700'
            }`}
          >
            <span>Send</span>
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </motion.div>
    </motion.div>
  );
};
