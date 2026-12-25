import React, { useState } from 'react';
import { Bill, Party, AutomatedReminderScheduleRule, ReminderTriggerType, QueuedWhatsAppReminder } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { getStaleProductionOrders } from '../utils/orderCleanup';
import {
  getAutomatedReminderRules,
  saveAutomatedReminderRules,
  DEFAULT_AUTOMATED_REMINDER_RULES,
} from '../utils/reminderStorage';
import { WhatsAppStatementModal } from './WhatsAppStatementModal';
import { OutstandingBalanceTrendChart } from './OutstandingBalanceTrendChart';
import { getGlobalBankDetails } from '../hooks/usePrintSettings';
import {
  MessageSquare,
  PhoneCall,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Send,
  Copy,
  Factory,
  UserCheck,
  Search,
  Filter,
  ExternalLink,
  FileSpreadsheet,
  CheckSquare,
  Square,
  X,
  Check,
  Sparkles,
  Plus,
  Edit3,
  Trash2,
  Zap,
  Play,
  Pause,
  Calendar,
  Bell,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Sliders,
  Eye,
  Flame,
} from 'lucide-react';

interface Props {
  bills: Bill[];
  parties: Party[];
  onUpdateOrderStatus?: (billId: string, status: any) => void;
  onBatchUpdateOrderStatus?: (updates: { billId: string; status: any }[]) => void;
  onOpenBulkWhatsApp?: (preselectedBillIds?: string[]) => void;
  whatsapp_reminders_queue?: QueuedWhatsAppReminder[];
}

export const FollowUpHub: React.FC<Props> = ({
  bills,
  parties,
  onUpdateOrderStatus,
  onBatchUpdateOrderStatus,
  onOpenBulkWhatsApp,
  whatsapp_reminders_queue = [],
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'urgent_overdue_30' | 'customer_payments' | 'mfg_orders' | 'automated_reminders'>('customer_payments');
  const [searchQuery, setSearchQuery] = useState('');
  const [agingFilter, setAgingFilter] = useState<'all' | 'due_today' | 'overdue_7' | 'overdue_15' | 'overdue_30'>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [activeTemplateId, setActiveTemplateId] = useState<'formal_7d' | 'urgent_escalation' | 'friendly_upi' | 'standard' | 'auto_followup_3d'>('formal_7d');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string | null>(null);

  // Urgent Overdue (>30 Days) Reminders Feature State
  const [waTargetMode, setWaTargetMode] = useState<'web' | 'direct'>('web');
  const [urgentStatusFilter, setUrgentStatusFilter] = useState<'all' | 'pending' | 'triggered'>('all');
  const [triggeredWaBillIds, setTriggeredWaBillIds] = useState<Record<string, string>>(() => {
    try {
      const saved = sessionStorage.getItem('jp_triggered_wa_reminders');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
  const [urgentMessageDrafts, setUrgentMessageDrafts] = useState<Record<string, string>>({});
  const [expandedUrgentBillId, setExpandedUrgentBillId] = useState<string | null>(null);
  const [singleClickSuccessToast, setSingleClickSuccessToast] = useState<string | null>(null);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);

  // Automated WhatsApp Reminders Engine & Schedule Rules State
  const [reminderRules, setReminderRules] = useState<AutomatedReminderScheduleRule[]>(() => getAutomatedReminderRules());
  const [isEngineActive, setIsEngineActive] = useState<boolean>(true);
  const [isRuleModalOpen, setIsRuleModalOpen] = useState<boolean>(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);

  // Form State for Adding / Editing a Schedule Rule
  const [ruleName, setRuleName] = useState<string>('3 Days Before Due Date Courtesy Notice');
  const [ruleTriggerType, setRuleTriggerType] = useState<ReminderTriggerType>('before_due');
  const [ruleDaysOffset, setRuleDaysOffset] = useState<number>(3);
  const [ruleTimeOfDay, setRuleTimeOfDay] = useState<string>('09:30');
  const [ruleTemplateId, setRuleTemplateId] = useState<'friendly' | 'formal' | 'urgent' | 'custom'>('friendly');
  const [ruleAppliesTo, setRuleAppliesTo] = useState<'all' | 'balance_gt_1000' | 'balance_gt_5000' | 'credit_customers'>('all');
  const [ruleCustomTemplate, setRuleCustomTemplate] = useState<string>(
    `Namaste *{customer_name}* 🙏\n\nFriendly payment reminder from *JAINAM ERP*.\n\n📌 *Bill No:* #{bill_number}\n💰 *Amount Due:* {balance_due}\n📅 *Due Date:* {due_date} (In {days} days)\n\nKindly arrange payment. {upi_id}`
  );

  // Auto-Followup Toggle State (>3 Days Overdue)
  const [autoFollowupEnabled, setAutoFollowupEnabled] = useState<boolean>(false);

  // Stale Order Cleanup Helper State (Fully Paid >14 Days)
  const staleProductionOrders = getStaleProductionOrders(bills, 14);
  const [showCleanupBanner, setShowCleanupBanner] = useState<boolean>(true);
  const [autoCleanupToast, setAutoCleanupToast] = useState<string | null>(null);

  const handleRunCleanup = (idsToClean?: string[]) => {
    const targetItems = idsToClean
      ? staleProductionOrders.filter((item) => idsToClean.includes(item.bill.id))
      : staleProductionOrders;

    if (targetItems.length === 0) return;

    const updates = targetItems.map((item) => ({
      billId: item.bill.id,
      status: 'completed' as const,
    }));

    if (onBatchUpdateOrderStatus) {
      onBatchUpdateOrderStatus(updates);
    } else if (onUpdateOrderStatus) {
      targetItems.forEach((item) => onUpdateOrderStatus(item.bill.id, 'completed'));
    }

    const billNums = targetItems.map((i) => `#${i.bill.billNumber}`).join(', ');
    setAutoCleanupToast(
      `✓ Successfully auto-cleaned ${targetItems.length} order(s) fully paid for >14 days (${billNums}). Moved to 'Completed'.`
    );
    setTimeout(() => setAutoCleanupToast(null), 6000);
  };

  // Batch Selection State
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [showBatchModal, setShowBatchModal] = useState<boolean>(false);
  const [sentBatchIds, setSentBatchIds] = useState<string[]>([]);

  // Available Locations list
  const availableLocations = Array.from(
    new Set([
      ...bills.map((b) => b.customerCity).filter(Boolean),
      'Valsad', 'Vyara', 'Chikhli', 'Navsari', 'Silvassa', 'Bilimora', 'Buhari', 'Kamrej'
    ])
  ) as string[];

  // Statement modal state
  const [statementParty, setStatementParty] = useState<Party | null>(null);
  const [isStatementModalOpen, setIsStatementModalOpen] = useState(false);

  // Helper to calculate days difference from today
  const getDaysOverdue = (dueDateStr: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dueDateStr);
    due.setHours(0, 0, 0, 0);
    const diffTime = today.getTime() - due.getTime();
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  };

  // --- AUTOMATED REMINDER SCHEDULE MATCHING HELPERS ---
  const calculateMatchingBillsForRule = (rule: AutomatedReminderScheduleRule) => {
    if (!rule.enabled) return [];
    return bills.filter((b) => {
      if (b.isHistorical) return false;
      if (b.customerBalanceDue <= 0) return false;

      if (rule.appliesTo === 'balance_gt_1000' && b.customerBalanceDue < 1000) return false;
      if (rule.appliesTo === 'balance_gt_5000' && b.customerBalanceDue < 5000) return false;

      const daysOverdue = getDaysOverdue(b.dueDate);

      if (rule.triggerType === 'before_due') {
        return daysOverdue === -Math.abs(rule.daysOffset);
      } else if (rule.triggerType === 'on_due') {
        return daysOverdue === 0;
      } else if (rule.triggerType === 'after_due') {
        return daysOverdue === Math.abs(rule.daysOffset);
      }
      return false;
    });
  };

  const generateRuleMessageText = (rule: AutomatedReminderScheduleRule, b: Bill) => {
    const days = Math.abs(getDaysOverdue(b.dueDate));
    const template = rule.customMessageTemplate || `Payment reminder for #{bill_number}. Amount due: {balance_due}`;
    return template
      .replace(/\{customer_name\}/g, b.customerName)
      .replace(/\{bill_number\}/g, b.billNumber)
      .replace(/\{balance_due\}/g, formatCurrency(b.customerBalanceDue))
      .replace(/\{total_amount\}/g, formatCurrency(b.totalSaleAmount))
      .replace(/\{due_date\}/g, formatDate(b.dueDate))
      .replace(/\{days\}/g, days.toString())
      .replace(/\{upi_id\}/g, getGlobalBankDetails().upiId || '');
  };

  const handleOpenAddRuleModal = () => {
    setEditingRuleId(null);
    setRuleName('Custom Schedule Reminder');
    setRuleTriggerType('before_due');
    setRuleDaysOffset(1);
    setRuleTimeOfDay('09:30');
    setRuleTemplateId('friendly');
    setRuleAppliesTo('all');
    setRuleCustomTemplate(
      `Namaste *{customer_name}* 🙏\n\nFriendly reminder from *${localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP'}* regarding Invoice *#{bill_number}*.\n\n💰 *Balance Due:* {balance_due}\n📅 *Due Date:* {due_date}\n\nKindly arrange payment. Thank you!`
    );
    setIsRuleModalOpen(true);
  };

  const handleOpenEditRuleModal = (rule: AutomatedReminderScheduleRule) => {
    setEditingRuleId(rule.id);
    setRuleName(rule.name);
    setRuleTriggerType(rule.triggerType);
    setRuleDaysOffset(rule.daysOffset);
    setRuleTimeOfDay(rule.timeOfDay || '09:30');
    setRuleTemplateId(rule.templateId || 'friendly');
    setRuleAppliesTo(rule.appliesTo || 'all');
    setRuleCustomTemplate(rule.customMessageTemplate || '');
    setIsRuleModalOpen(true);
  };

  const handleSaveRule = () => {
    if (!ruleName.trim()) return;

    let updatedRules: AutomatedReminderScheduleRule[];
    if (editingRuleId) {
      updatedRules = reminderRules.map((r) =>
        r.id === editingRuleId
          ? {
              ...r,
              name: ruleName.trim(),
              triggerType: ruleTriggerType,
              daysOffset: Math.abs(ruleDaysOffset),
              timeOfDay: ruleTimeOfDay,
              templateId: ruleTemplateId,
              appliesTo: ruleAppliesTo,
              customMessageTemplate: ruleCustomTemplate,
            }
          : r
      );
    } else {
      const newRule: AutomatedReminderScheduleRule = {
        id: `rule-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        name: ruleName.trim(),
        enabled: true,
        triggerType: ruleTriggerType,
        daysOffset: Math.abs(ruleDaysOffset),
        timeOfDay: ruleTimeOfDay,
        templateId: ruleTemplateId,
        appliesTo: ruleAppliesTo,
        customMessageTemplate: ruleCustomTemplate,
        createdDate: new Date().toISOString(),
      };
      updatedRules = [...reminderRules, newRule];
    }

    setReminderRules(updatedRules);
    saveAutomatedReminderRules(updatedRules);
    setIsRuleModalOpen(false);
  };

  const handleToggleRuleEnabled = (ruleId: string, currentEnabled: boolean) => {
    const updated = reminderRules.map((r) => (r.id === ruleId ? { ...r, enabled: !currentEnabled } : r));
    setReminderRules(updated);
    saveAutomatedReminderRules(updated);
  };

  const handleDeleteRule = (ruleId: string) => {
    if (window.confirm('Are you sure you want to delete this reminder schedule rule?')) {
      const updated = reminderRules.filter((r) => r.id !== ruleId);
      setReminderRules(updated);
      saveAutomatedReminderRules(updated);
    }
  };

  const handleResetDefaultRules = () => {
    if (window.confirm('Reset schedule rules back to standard default configuration?')) {
      setReminderRules(DEFAULT_AUTOMATED_REMINDER_RULES);
      saveAutomatedReminderRules(DEFAULT_AUTOMATED_REMINDER_RULES);
    }
  };

  // Helper to resolve customer location for bill
  const getBillLocation = (b: Bill) => {
    if (b.customerCity) return b.customerCity;
    const p = parties.find(
      (party) => party.id === b.customerId || party.name.toLowerCase() === b.customerName.toLowerCase()
    );
    return p?.city || '';
  };

  // Filter bills with Customer Balance Due > 0
  const customerUnpaidBills = bills.filter((b) => {
    if (b.isHistorical) return false;
    if (b.customerBalanceDue <= 0) return false;

    // Location check
    if (locationFilter !== 'all') {
      const loc = getBillLocation(b);
      if (loc.toLowerCase() !== locationFilter.toLowerCase()) return false;
    }

    const daysOverdue = getDaysOverdue(b.dueDate);
    const matchesSearch =
      b.customerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.billNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.customerCity || '').toLowerCase().includes(searchQuery.toLowerCase());

    if (!matchesSearch) return false;

    // Filter by selected billing month from Bar Chart
    if (selectedMonthFilter) {
      const bDate = b.date || b.dueDate;
      if (!bDate || !bDate.startsWith(selectedMonthFilter)) return false;
    }

    if (agingFilter === 'due_today') return daysOverdue === 0;
    if (agingFilter === 'overdue_7') return daysOverdue > 7;
    if (agingFilter === 'overdue_15') return daysOverdue >= 1 && daysOverdue <= 15;
    if (agingFilter === 'overdue_30') return daysOverdue > 30;

    return true;
  });

  // Calculate >30 Days Overdue Bills specifically for Urgent Reminders Engine
  const overdue30Bills = bills
    .filter((b) => !b.isHistorical && b.customerBalanceDue > 0 && getDaysOverdue(b.dueDate) > 30)
    .sort((a, b) => getDaysOverdue(b.dueDate) - getDaysOverdue(a.dueDate));
  const totalOverdue30Amount = overdue30Bills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

  // Filtered urgent 30 bills for the dedicated Urgent Reminders list
  const filteredUrgent30Bills = overdue30Bills.filter((b) => {
    if (locationFilter !== 'all') {
      const loc = getBillLocation(b);
      if (loc.toLowerCase() !== locationFilter.toLowerCase()) return false;
    }
    // Filter by selected billing month from Bar Chart
    if (selectedMonthFilter) {
      const bDate = b.date || b.dueDate;
      if (!bDate || !bDate.startsWith(selectedMonthFilter)) return false;
    }
    if (urgentStatusFilter === 'pending' && triggeredWaBillIds[b.id]) return false;
    if (urgentStatusFilter === 'triggered' && !triggeredWaBillIds[b.id]) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.customerName.toLowerCase().includes(q) ||
      b.billNumber.toLowerCase().includes(q) ||
      (b.customerCity || '').toLowerCase().includes(q)
    );
  });

  // Calculate >7 Days Overdue Bills specifically
  const overdue7Bills = bills.filter((b) => !b.isHistorical && b.customerBalanceDue > 0 && getDaysOverdue(b.dueDate) > 7);
  const totalOverdue7Amount = overdue7Bills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

  // Calculate >3 Days Overdue Bills specifically for Auto-Followup
  const overdue3Bills = bills.filter((b) => !b.isHistorical && b.customerBalanceDue > 0 && getDaysOverdue(b.dueDate) > 3);
  const totalOverdue3Amount = overdue3Bills.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

  const handleToggleAutoFollowup = (enabled: boolean) => {
    setAutoFollowupEnabled(enabled);
    if (enabled) {
      setActiveTemplateId('auto_followup_3d');
      const overdue3Ids = overdue3Bills.map((b) => b.id);
      setSelectedBillIds(overdue3Ids);
      if (overdue3Ids.length > 0) {
        setShowBatchModal(true);
      }
    } else {
      setActiveTemplateId('formal_7d');
    }
  };

  // Filter pending Manufacturer Orders
  const pendingMfgBills = bills.filter((b) => {
    const isPending = b.orderStatus === 'pending' || b.orderStatus === 'in_production';
    if (!isPending) return false;

    if (locationFilter !== 'all') {
      const loc = getBillLocation(b);
      if (loc.toLowerCase() !== locationFilter.toLowerCase()) return false;
    }

    return (
      b.manufacturerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.billNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.customerName.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  // Get Party Phone Number
  const getPartyPhone = (partyName: string, fallbackPhone = '+919825012345') => {
    const matched = parties.find((p) => p.name.toLowerCase() === partyName.toLowerCase());
    return matched?.phone || fallbackPhone;
  };

  // Clean phone string for wa.me link
  const formatPhoneForWhatsApp = (phoneStr: string) => {
    const cleaned = phoneStr.replace(/\D/g, '');
    if (cleaned.length === 10) return `91${cleaned}`;
    return cleaned;
  };

  // Automatically generate 'Urgent' WhatsApp reminder message for bills overdue by >30 days
  const generateUrgent30ReminderText = (b: Bill) => {
    const days = getDaysOverdue(b.dueDate);
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    const bank = getGlobalBankDetails();
    const bankLines = [
      bank.upiId ? `• *Instant UPI:* ${bank.upiId}` : '',
      bank.bankName ? `• *Bank Account:* ${bank.bankName}` : '',
      bank.accountNumber ? `• *Account Number:* ${bank.accountNumber}` : '',
      bank.ifscCode ? `• *IFSC Code:* ${bank.ifscCode}` : '',
    ].filter(Boolean);
    const bankBlock = bankLines.length > 0 ? `\n💳 *Immediate Clearing Options:*\n${bankLines.join('\n')}\n` : '';

    return `🚨 *CRITICAL PAYMENT ESCALATION NOTICE (>30 DAYS OVERDUE)* 🚨

To: *${b.customerName}*
Ref: Tax Invoice *#${b.billNumber}* (Dated: ${formatDate(b.date)})

Dear Customer,

Greetings from *${companyName}*.

This is an urgent and critical payment notice regarding your outstanding account. Invoice *#${b.billNumber}* is currently *${days} DAYS PAST THE AGREED DUE DATE* (${formatDate(b.dueDate)}).

⚠️ *Account Notice:* In accordance with packaging trade terms, balances overdue by more than 30 days are flagged for *immediate credit hold and dispatch suspension*.

📌 *Invoice & Balance Details:*
• *Bill Number:* #${b.billNumber}
• *Total Invoice Amount:* ${formatCurrency(b.totalSaleAmount)}
• Amount Received to Date: ${formatCurrency(b.customerPaidAmount)}
• *🚨 CRITICAL OVERDUE BALANCE: ${formatCurrency(b.customerBalanceDue)}*
• *Aging:* ${days} Days Overdue
${bankBlock}
Please arrange payment of *${formatCurrency(b.customerBalanceDue)}* immediately today and share the UTR reference number or payment confirmation screenshot on this chat to clear your account.

If payment has already been sent, please share the transaction receipt so our accounts team can reconcile your ledger immediately.

Thank you,
*Credit Control & Accounts Department*
*${companyName}*`;
  };

  // Single-Click Trigger to Open WhatsApp Web
  const handleOpenWhatsAppWeb = (bill: Bill, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const rawPhone = bill.customerWhatsapp || getPartyPhone(bill.customerName);
    const cleanPhone = formatPhoneForWhatsApp(rawPhone);
    const message = urgentMessageDrafts[bill.id] || generateUrgent30ReminderText(bill);

    // Single-click trigger targeting web.whatsapp.com directly or wa.me protocol
    const targetUrl = waTargetMode === 'web'
      ? `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(message)}`
      : `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;

    // Open WhatsApp Web in a new window/tab
    window.open(targetUrl, '_blank', 'noopener,noreferrer');

    // Automatically record timestamp and mark as triggered
    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setTriggeredWaBillIds((prev) => {
      const next = { ...prev, [bill.id]: timeStr };
      try {
        sessionStorage.setItem('jp_triggered_wa_reminders', JSON.stringify(next));
      } catch (err) {
        // ignore
      }
      return next;
    });

    setSingleClickSuccessToast(`🚀 Launched WhatsApp Web for #${bill.billNumber} (${bill.customerName})`);
    setTimeout(() => setSingleClickSuccessToast(null), 4000);
  };

  // Single-Click Master: Trigger Next Pending Reminder in WhatsApp Web
  const handleTriggerNextPending = () => {
    const nextBill = filteredUrgent30Bills.find((b) => !triggeredWaBillIds[b.id]);
    if (nextBill) {
      handleOpenWhatsAppWeb(nextBill);
    } else if (filteredUrgent30Bills.length > 0) {
      handleOpenWhatsAppWeb(filteredUrgent30Bills[0]);
    }
  };

  // Toggle or Reset Triggered Status
  const handleToggleTriggeredStatus = (billId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setTriggeredWaBillIds((prev) => {
      const next = { ...prev };
      if (next[billId]) {
        delete next[billId];
      } else {
        next[billId] = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      }
      try {
        sessionStorage.setItem('jp_triggered_wa_reminders', JSON.stringify(next));
      } catch (err) {
        // ignore
      }
      return next;
    });
  };

  // Generate Automated Customer Reminder Message Text with Template Options
  const generateCustomerReminderText = (
    b: Bill,
    templateId: 'formal_7d' | 'urgent_escalation' | 'friendly_upi' | 'standard' | 'auto_followup_3d' = activeTemplateId
  ) => {
    const days = getDaysOverdue(b.dueDate);
    const daysText = days > 0 ? ` (${days} days overdue)` : '';
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    const bank = getGlobalBankDetails();
    const bankLines = [
      bank.accountHolderName ? `• Account Name: ${bank.accountHolderName}` : '',
      bank.bankName ? `• Bank: ${bank.bankName}` : '',
      bank.accountNumber ? `• Account No: ${bank.accountNumber}` : '',
      bank.ifscCode ? `• IFSC Code: ${bank.ifscCode}` : '',
      bank.upiId ? `• UPI ID: ${bank.upiId}` : '',
    ].filter(Boolean);
    const bankSection = bankLines.length > 0 ? `\n💳 *Bank / UPI Payment Details:*\n${bankLines.join('\n')}\n` : '';

    if (templateId === 'auto_followup_3d') {
      return `⚡ *AUTOMATED PAYMENT FOLLOW-UP (>3 DAYS OVERDUE)* ⚡

Dear *${b.customerName}*,

Greetings from *${companyName}*!

This is an automated follow-up regarding your invoice which is currently *${days} days past due date* (Due Date: ${formatDate(b.dueDate)}).

📌 *Invoice Balance Details:*
• *Bill Number:* #${b.billNumber}
• *Total Invoice Amount:* ${formatCurrency(b.totalSaleAmount)}
• Amount Received: ${formatCurrency(b.customerPaidAmount)}
• *Remaining Balance Due:* ${formatCurrency(b.customerBalanceDue)} (${days} days overdue)
${bankSection}
Kindly arrange to clear the remaining balance of *${formatCurrency(b.customerBalanceDue)}* today.

Thank you for your business!
_${companyName} Accounts_`;
    }

    if (templateId === 'formal_7d' || (days > 7 && templateId === 'standard')) {
      return `📌 *FORMAL PAYMENT NOTICE (>7 DAYS OVERDUE)* 📌

Dear *${b.customerName}*,

Greetings from *${companyName}*!

This is a formal payment notice regarding Invoice *#${b.billNumber}* dated ${formatDate(b.date)}.
This invoice is currently *${days} days past due date* (Due Date: ${formatDate(b.dueDate)}).

📌 *Invoice Balance Details:*
• Total Invoice Value: ${formatCurrency(b.totalSaleAmount)}
• Amount Received: ${formatCurrency(b.customerPaidAmount)}
• *Outstanding Due: ${formatCurrency(b.customerBalanceDue)}* (${days} days overdue)
${bankSection}
Kindly arrange to clear this balance today to maintain credit terms and avoid billing delays.

Thank you for your cooperation!
_${companyName} Accounts Dept_`;
    }

    if (templateId === 'urgent_escalation') {
      return `🚨 *URGENT PAYMENT ESCALATION NOTICE* 🚨

To: *${b.customerName}*
Ref: Overdue Invoice *#${b.billNumber}*

Dear Customer,

Your payment of *${formatCurrency(b.customerBalanceDue)}* for Invoice #${b.billNumber} is now *${days} days overdue* (Due Date: ${formatDate(b.dueDate)}).

As per company policy, outstanding balances exceeding 7 days are escalated for immediate review. We request you to clear this balance today.

📌 *Payment Amount Due: ${formatCurrency(b.customerBalanceDue)}*
${bankSection}
Please send a screenshot of the payment or UTR number once processed.

Thank you for your immediate attention.
_${companyName} Finance Dept_`;
    }

    if (templateId === 'friendly_upi') {
      return `Namaste *${b.customerName}* 🙏

Hope you are doing well!

A quick friendly reminder from *${companyName}* regarding unpaid Invoice *#${b.billNumber}* (${days} days overdue).

💰 *Balance Due: ${formatCurrency(b.customerBalanceDue)}*
${bank.upiId ? `\nYou can quickly scan & pay via UPI:\n👉 *${bank.upiId}*\n` : ''}${bank.accountNumber ? `\nBank A/C: ${bank.accountNumber}${bank.ifscCode ? ` (IFSC: ${bank.ifscCode})` : ''}\n` : ''}
If payment has already been sent, please reply with the confirmation screenshot so we can update your ledger!

Best regards,
_${companyName}_`;
    }

    // Standard fallback template
    return `Dear ${b.customerName},

Greetings from *${companyName}*!

This is a gentle reminder regarding payment for Invoice *#${b.billNumber}* dated ${formatDate(b.date)}.

📌 *Invoice Summary:*
• Total Sale Amount: ${formatCurrency(b.totalSaleAmount)}
• Amount Received: ${formatCurrency(b.customerPaidAmount)}
• *Outstanding Due: ${formatCurrency(b.customerBalanceDue)}*${daysText}
• Payment Due Date: ${formatDate(b.dueDate)}
${bankSection}
Kindly clear the balance at your earliest convenience. If already paid, please ignore this message.

Thank you for your business!
_${companyName}_`;
  };

  // Generate Manufacturer Order Inquiry Text
  const generateMfgInquiryText = (b: Bill) => {
    const companyName = localStorage.getItem('jainam_company_header_title') || 'JAINAM ERP';
    const itemsList = b.items
      .map((i) => `• ${i.description} (Qty: ${i.buyQty} ${i.buyUnit})`)
      .join('\n');

    return `Dear ${b.manufacturerName},

Greetings from *${companyName}*!

Requesting dispatch & status update for our Purchase Order *#${b.billNumber}* dated ${formatDate(b.date)}.

📦 *Ordered Items:*
${itemsList}

📌 Current Status in Ledger: *${b.orderStatus.replace('_', ' ').toUpperCase()}*
Target Lead Date: ${formatDate(b.dueDate)}

Please reply with the estimated dispatch date, LR/Transport details, or driver contact number.

Thank you!
_${companyName}_`;
  };

  // Batch selection helpers
  const toggleSelectBill = (id: string) => {
    setSelectedBillIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedBillIds.length === customerUnpaidBills.length) {
      setSelectedBillIds([]);
    } else {
      setSelectedBillIds(customerUnpaidBills.map((b) => b.id));
    }
  };

  const selectedBillsList = customerUnpaidBills.filter((b) => selectedBillIds.includes(b.id));
  const totalSelectedBalance = selectedBillsList.reduce((acc, b) => acc + (b.customerBalanceDue || 0), 0);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Payment & Manufacturer Order Follow-up Hub
            </h2>
            <p className="text-xs text-slate-500">
              Auto-generate WhatsApp reminders for customer receivables & manufacturer dispatch updates
            </p>
          </div>
        </div>

        {/* Auto-Followup (>3d Overdue) Toggle */}
        <div className="flex items-center gap-3 bg-[#FAF8F5] text-stone-900 p-2.5 px-3.5 rounded-2xl border border-[#DFD8CC] shadow-2xs shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className={`w-4 h-4 ${autoFollowupEnabled ? 'text-amber-700 animate-pulse' : 'text-stone-400'}`} />
            <div>
              <div className="text-xs font-black text-stone-900 flex items-center gap-1.5">
                <span>Auto-Followup</span>
                <span className="px-1.5 py-0.2 text-[9px] font-black bg-amber-100 text-amber-900 rounded border border-amber-300">
                  &gt;3d Overdue
                </span>
              </div>
              <p className="text-[10px] text-stone-500 font-medium">
                {overdue3Bills.length} Bill{overdue3Bills.length === 1 ? '' : 's'} Qualified ({formatCurrency(totalOverdue3Amount)})
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={autoFollowupEnabled}
            onClick={() => handleToggleAutoFollowup(!autoFollowupEnabled)}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              autoFollowupEnabled ? 'bg-emerald-500' : 'bg-slate-700'
            }`}
            title="Toggle Auto-Followup for bills overdue by >3 days"
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                autoFollowupEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Scheduled Reminders Queue Quick Badge */}
        {whatsapp_reminders_queue.filter((q) => q.status === 'pending').length > 0 && (
          <button
            type="button"
            onClick={() => onOpenBulkWhatsApp?.()}
            className="flex items-center gap-2 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-black text-xs px-3.5 py-2.5 rounded-2xl shadow-sm border border-amber-600/30 transition-all cursor-pointer shrink-0 animate-in fade-in"
            title="Open Scheduled Reminders Queue in Bulk WhatsApp Hub"
          >
            <Clock className="w-4 h-4 text-slate-950" />
            <span>
              ⏰ {whatsapp_reminders_queue.filter((q) => q.status === 'pending').length} Reminder
              {whatsapp_reminders_queue.filter((q) => q.status === 'pending').length > 1 ? 's' : ''} Queued
            </span>
          </button>
        )}

        {/* Tab Toggle */}
        <div className="inline-flex p-1 bg-slate-100 rounded-xl text-xs font-bold border border-slate-200 flex-wrap gap-1">
          <button
            onClick={() => setActiveSubTab('urgent_overdue_30')}
            id="tab-urgent-overdue-30"
            className={`px-4 py-2 rounded-lg transition-all cursor-pointer flex items-center gap-2 ${
              activeSubTab === 'urgent_overdue_30'
                ? 'bg-rose-600 text-white shadow-xs font-black'
                : 'text-rose-700 hover:text-rose-900 hover:bg-rose-50'
            }`}
          >
            <Flame className={`w-4 h-4 ${activeSubTab === 'urgent_overdue_30' ? 'text-rose-200' : 'text-rose-600'}`} />
            <span>🚨 Urgent (&gt;30d Overdue)</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                activeSubTab === 'urgent_overdue_30'
                  ? 'bg-white text-rose-800'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {overdue30Bills.length}
            </span>
          </button>

          <button
            onClick={() => setActiveSubTab('customer_payments')}
            className={`px-4 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${
              activeSubTab === 'customer_payments'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Customer Payments ({bills.filter((b) => b.customerBalanceDue > 0).length})</span>
          </button>

          <button
            onClick={() => setActiveSubTab('mfg_orders')}
            className={`px-4 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${
              activeSubTab === 'mfg_orders'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Factory className="w-4 h-4" />
            <span>Mfg Pending Orders ({bills.filter((b) => b.orderStatus === 'pending' || b.orderStatus === 'in_production').length})</span>
            {staleProductionOrders.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-slate-950 animate-pulse border border-amber-500/40">
                🧹 {staleProductionOrders.length} Auto-Cleanable
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveSubTab('automated_reminders')}
            className={`px-4 py-2 rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${
              activeSubTab === 'automated_reminders'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4" />
            <span>Automated Reminders ({reminderRules.filter((r) => r.enabled).length} Rules)</span>
          </button>
        </div>
      </div>

      {/* Recharts Outstanding Balance Trends Bar Chart (Current Month vs Previous Months) */}
      <OutstandingBalanceTrendChart
        bills={bills}
        selectedMonthFilter={selectedMonthFilter}
        onSelectMonth={(monthKey) => setSelectedMonthFilter(monthKey)}
      />

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search party or bill no..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          {/* Location Filter */}
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-700">City / Location:</span>
            <select
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="px-3 py-2 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded-xl font-bold cursor-pointer"
            >
              <option value="all">📍 All Locations</option>
              {availableLocations.map((loc) => (
                <option key={loc} value={loc}>
                  📍 {loc}
                </option>
              ))}
            </select>
          </div>

          {activeSubTab === 'customer_payments' && (
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-500" />
              <span className="font-bold text-slate-700">Aging:</span>
              <select
                value={agingFilter}
                onChange={(e) => setAgingFilter(e.target.value as any)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 cursor-pointer"
              >
                <option value="all">All Overdue Bills</option>
                <option value="due_today">Due Today</option>
                <option value="overdue_7">🔴 &gt;7 Days Overdue ({overdue7Bills.length})</option>
                <option value="overdue_15">1-15 Days Overdue</option>
                <option value="overdue_30">🚨 &gt;30 Days Overdue ({overdue30Bills.length})</option>
              </select>
            </div>
          )}
        </div>
      </div>

      {/* SUBTAB: URGENT WHATSAPP REMINDERS (>30 DAYS OVERDUE) */}
      {activeSubTab === 'urgent_overdue_30' && (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Header Action & Automation Banner */}
          <div className="bg-gradient-to-r from-rose-950 via-slate-950 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-rose-600/40 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <div className="p-3.5 bg-rose-600/30 text-rose-400 rounded-2xl border border-rose-500/40 shrink-0">
                  <Flame className="w-7 h-7 animate-pulse text-rose-500" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-lg font-black text-white tracking-tight flex items-center gap-2">
                      <span>Urgent WhatsApp Escalation Engine</span>
                      <span className="px-2 py-0.5 text-xs font-black bg-rose-600 text-white rounded-md uppercase tracking-wider">
                        &gt;30 Days Overdue
                      </span>
                    </h3>
                  </div>
                  <p className="text-xs text-rose-200/90 mt-1 max-w-2xl leading-relaxed">
                    Auto-compiles formal trade escalation notices with itemized invoice breakdown, bank wire &amp; UPI coordinates.
                    Single-click trigger automatically launches WhatsApp Web with pre-filled customer message.
                  </p>
                </div>
              </div>

              {/* Quick Launch & Target Mode Selector */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                {/* Target Mode Toggle */}
                <div className="bg-slate-900/90 border border-slate-700/80 p-1 rounded-xl flex items-center text-xs">
                  <button
                    type="button"
                    onClick={() => setWaTargetMode('web')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      waTargetMode === 'web'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Opens directly in web.whatsapp.com for desktop browser users"
                  >
                    WhatsApp Web
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaTargetMode('direct')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                      waTargetMode === 'direct'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Opens via wa.me protocol (prompts to open Desktop App or mobile)"
                  >
                    wa.me Protocol
                  </button>
                </div>

                {/* Single-Click Trigger Next Button */}
                <button
                  type="button"
                  id="trigger-next-whatsapp-web-btn"
                  onClick={handleTriggerNextPending}
                  disabled={filteredUrgent30Bills.length === 0}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 ring-2 ring-emerald-500/30"
                  title="Single-click trigger: Automatically open WhatsApp Web for the next pending overdue bill"
                >
                  <Zap className="w-4 h-4 text-emerald-200 fill-emerald-200" />
                  <span>Single-Click: Open Next in {waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'}</span>
                </button>
              </div>
            </div>

            {/* Metrics & Progress Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-rose-500/20 text-xs">
              <div className="bg-slate-900/70 p-3 rounded-xl border border-rose-500/20">
                <span className="text-slate-400 text-[11px] font-semibold block">Total Critical Invoices</span>
                <span className="text-lg font-black text-white">{overdue30Bills.length} Bills</span>
                <span className="text-[10px] text-rose-400 font-bold block mt-0.5">Exceeding 30 days credit</span>
              </div>
              <div className="bg-slate-900/70 p-3 rounded-xl border border-rose-500/20">
                <span className="text-slate-400 text-[11px] font-semibold block">Total Critical Receivables</span>
                <span className="text-lg font-black text-rose-400">{formatCurrency(totalOverdue30Amount)}</span>
                <span className="text-[10px] text-slate-400 font-medium block mt-0.5">High-priority recovery pool</span>
              </div>
              <div className="bg-slate-900/70 p-3 rounded-xl border border-rose-500/20 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 text-[11px] font-semibold">Session Trigger Progress</span>
                    <span className="font-extrabold text-emerald-400">
                      {Object.keys(triggeredWaBillIds).length} of {overdue30Bills.length} Sent
                    </span>
                  </div>
                  <div className="w-full bg-slate-800 rounded-full h-2 mt-2 overflow-hidden border border-slate-700">
                    <div
                      className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${overdue30Bills.length > 0 ? (Object.keys(triggeredWaBillIds).length / overdue30Bills.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                  <span>Pending: {Math.max(0, overdue30Bills.length - Object.keys(triggeredWaBillIds).length)}</span>
                  {onOpenBulkWhatsApp && overdue30Bills.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenBulkWhatsApp(overdue30Bills.map((b) => b.id))}
                      className="text-emerald-400 hover:text-emerald-300 underline font-bold cursor-pointer"
                    >
                      Bulk WhatsApp Queue →
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Filter & Status Sub-bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="font-bold text-slate-700">Filter Reminders:</span>
              <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setUrgentStatusFilter('all')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    urgentStatusFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All ({overdue30Bills.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentStatusFilter('pending')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    urgentStatusFilter === 'pending'
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pending ({overdue30Bills.filter((b) => !triggeredWaBillIds[b.id]).length})
                </button>
                <button
                  type="button"
                  onClick={() => setUrgentStatusFilter('triggered')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    urgentStatusFilter === 'triggered'
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Triggered ({overdue30Bills.filter((b) => triggeredWaBillIds[b.id]).length})
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <span className="text-slate-500 font-medium">
                Showing <strong>{filteredUrgent30Bills.length}</strong> overdue reminders
              </span>
              {filteredUrgent30Bills.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const allText = filteredUrgent30Bills
                      .map((b) => {
                        const rawPhone = b.customerWhatsapp || getPartyPhone(b.customerName);
                        return `• ${b.customerName} (${rawPhone}) - Bill #${b.billNumber}: ${formatCurrency(b.customerBalanceDue)} (${getDaysOverdue(b.dueDate)}d overdue)`;
                      })
                      .join('\n');
                    navigator.clipboard.writeText(allText);
                    setSingleClickSuccessToast(`Copied summary of ${filteredUrgent30Bills.length} urgent bills to clipboard!`);
                    setTimeout(() => setSingleClickSuccessToast(null), 3000);
                  }}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                  title="Copy concise list of all urgent overdue customers and balances"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy List</span>
                </button>
              )}
            </div>
          </div>

          {/* List of Automatically Generated Urgent Reminders */}
          {filteredUrgent30Bills.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center shadow-xs">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h4 className="text-base font-extrabold text-slate-900">
                {overdue30Bills.length === 0
                  ? 'No Invoices Over 30 Days Overdue!'
                  : 'No Reminders Match Current Filters'}
              </h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                {overdue30Bills.length === 0
                  ? 'Outstanding receivables are under control. All active customer invoices are within acceptable payment aging.'
                  : 'Try adjusting the search query, location filter, or switching between Pending/Triggered tabs.'}
              </p>
              {overdue30Bills.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setUrgentStatusFilter('all');
                    setSearchQuery('');
                    setLocationFilter('all');
                  }}
                  className="mt-4 px-4 py-2 bg-slate-900 text-white font-bold text-xs rounded-xl cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredUrgent30Bills.map((b) => {
                const days = getDaysOverdue(b.dueDate);
                const rawPhone = b.customerWhatsapp || getPartyPhone(b.customerName);
                const cleanPhone = formatPhoneForWhatsApp(rawPhone);
                const isTriggered = !!triggeredWaBillIds[b.id];
                const triggeredTime = triggeredWaBillIds[b.id];
                const reminderText = urgentMessageDrafts[b.id] || generateUrgent30ReminderText(b);
                const isExpanded = expandedUrgentBillId === b.id;
                const isEditing = editingDraftId === b.id;

                return (
                  <div
                    key={b.id}
                    className={`bg-white rounded-2xl border transition-all p-5 shadow-xs ${
                      isTriggered
                        ? 'border-emerald-300/80 bg-emerald-50/20'
                        : 'border-rose-200 hover:border-rose-400'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                      {/* Left: Customer & Invoice Details */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <h4 className="text-base font-black text-slate-900 tracking-tight">
                            {b.customerName}
                          </h4>
                          {b.customerCity && (
                            <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                              📍 {b.customerCity}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-600 text-white shadow-2xs">
                            <Flame className="w-3.5 h-3.5 text-rose-200 animate-pulse" />
                            <span>{days} Days Overdue</span>
                          </span>

                          {isTriggered ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Opened at {triggeredTime}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Action Pending</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap">
                          <span>
                            Bill: <strong className="text-slate-900 font-mono">#{b.billNumber}</strong>
                          </span>
                          <span>•</span>
                          <span>Bill Date: {formatDate(b.date)}</span>
                          <span>•</span>
                          <span>
                            Due Date:{' '}
                            <strong className="text-rose-700 font-semibold">{formatDate(b.dueDate)}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            WhatsApp Phone:{' '}
                            <strong className="text-emerald-700 font-mono">+{cleanPhone}</strong>
                          </span>
                        </div>
                      </div>

                      {/* Middle: Financials */}
                      <div className="flex items-center gap-6 shrink-0 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80">
                        <div>
                          <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                            Invoice Total
                          </span>
                          <span className="text-xs font-bold text-slate-700">
                            {formatCurrency(b.totalSaleAmount)}
                          </span>
                        </div>
                        <div className="border-l border-slate-200 pl-4">
                          <span className="text-[10px] text-rose-700 font-bold uppercase tracking-wider block flex items-center gap-1">
                            <span>Balance Due</span>
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-ping" />
                          </span>
                          <span className="text-base font-black text-rose-700">
                            {formatCurrency(b.customerBalanceDue)}
                          </span>
                        </div>
                      </div>

                      {/* Right: Single-Click WhatsApp Web Trigger Action */}
                      <div className="flex items-center gap-2 w-full lg:w-auto justify-end">
                        <button
                          type="button"
                          onClick={(e) => handleOpenWhatsAppWeb(b, e)}
                          id={`trigger-wa-web-btn-${b.id}`}
                          className={`w-full lg:w-auto px-5 py-2.5 font-black text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 text-white ${
                            isTriggered
                              ? 'bg-emerald-700 hover:bg-emerald-600 ring-2 ring-emerald-400/50'
                              : 'bg-emerald-600 hover:bg-emerald-500 ring-2 ring-emerald-500/30 shadow-emerald-900/20'
                          }`}
                          title={`Single-click trigger: Open ${waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'} directly for #${b.billNumber}`}
                        >
                          <Send className="w-4 h-4 text-emerald-100" />
                          <span>
                            {isTriggered
                              ? `Re-open in ${waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'}`
                              : `⚡ Open in ${waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'}`}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setExpandedUrgentBillId(isExpanded ? null : b.id)}
                          className="p-2.5 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer border border-slate-200 shrink-0"
                          title="Preview or edit generated WhatsApp message text"
                        >
                          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Expandable Auto-Generated Message Preview & Editor */}
                    {isExpanded && (
                      <div className="mt-4 pt-4 border-t border-slate-200 text-xs space-y-3 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-700 flex items-center gap-1.5">
                            <MessageSquare className="w-4 h-4 text-emerald-600" />
                            <span>Auto-Generated WhatsApp Reminder Text (Ready to Send):</span>
                          </span>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(reminderText);
                                copyToClipboard(reminderText, `msg-${b.id}`);
                              }}
                              className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              {copiedId === `msg-${b.id}` ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  <span className="text-emerald-700">Copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Copy Text</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingDraftId(isEditing ? null : b.id)}
                              className="px-2.5 py-1 text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-300 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                              <span>{isEditing ? 'Done Editing' : 'Customize Draft'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(e) => handleToggleTriggeredStatus(b.id, e)}
                              className="px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                            >
                              {isTriggered ? 'Mark as Unsent' : 'Mark as Sent Manually'}
                            </button>
                          </div>
                        </div>

                        {isEditing ? (
                          <textarea
                            value={reminderText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setUrgentMessageDrafts((prev) => ({ ...prev, [b.id]: val }));
                            }}
                            rows={8}
                            className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                          />
                        ) : (
                          <div className="p-3.5 bg-slate-950 text-slate-100 font-mono text-[11px] rounded-xl whitespace-pre-wrap leading-relaxed border border-slate-800 shadow-inner max-h-64 overflow-y-auto">
                            {reminderText}
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            Target URL Preview:{' '}
                            <code className="text-emerald-700 font-mono text-[10px]">
                              {waTargetMode === 'web'
                                ? `https://web.whatsapp.com/send?phone=${cleanPhone}&text=...`
                                : `https://wa.me/${cleanPhone}?text=...`}
                            </code>
                          </span>

                          <button
                            type="button"
                            onClick={(e) => handleOpenWhatsAppWeb(b, e)}
                            className="font-black text-emerald-700 hover:text-emerald-800 underline cursor-pointer"
                          >
                            Launch in {waTargetMode === 'web' ? 'WhatsApp Web' : 'WhatsApp'} Now →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 1: CUSTOMER PAYMENT REMINDERS */}
      {activeSubTab === 'customer_payments' && (
        <div className="space-y-4">
          {/* Urgent Overdue (>30 Days) Spotlight Alert Banner */}
          {overdue30Bills.length > 0 && (
            <div className="bg-gradient-to-r from-rose-950 via-slate-900 to-rose-900 text-white rounded-2xl p-4 shadow-sm border border-rose-500/50 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/40 shrink-0">
                  <Flame className="w-5 h-5 animate-pulse text-rose-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-black text-white">
                      🚨 {overdue30Bills.length} Invoices are Over 30 Days Overdue ({formatCurrency(totalOverdue30Amount)})
                    </h4>
                    <span className="px-2 py-0.5 text-[10px] font-black bg-rose-600 text-white rounded-full">
                      Immediate Action Required
                    </span>
                  </div>
                  <p className="text-xs text-rose-200 mt-0.5">
                    Critical credit risk. Automatically generate formal escalation WhatsApp reminders with 1-click WhatsApp Web launch.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('urgent_overdue_30')}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer w-full md:w-auto shrink-0"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Open Urgent Reminders Hub ({overdue30Bills.length})</span>
                </button>
              </div>
            </div>
          )}
          {/* >7 DAYS OVERDUE AUTOMATED WHATSAPP TEMPLATES BANNER */}
          <div className="bg-gradient-to-r from-emerald-900 via-slate-900 to-indigo-950 text-white rounded-2xl p-5 shadow-md border border-emerald-500/30 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-3 bg-emerald-500/20 text-emerald-400 rounded-2xl border border-emerald-500/30 shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-black text-white tracking-tight">
                      Automated WhatsApp Follow-Up Engine (&gt;7 Days Overdue)
                    </h3>
                    <span className="px-2.5 py-0.5 text-xs font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded-full">
                      {overdue7Bills.length} Invoices &gt;7 Days Overdue
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Select a high-conversion automated template to send personalized WhatsApp reminders to customers past their 7-day credit period.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const overdue7Ids = overdue7Bills.map((b) => b.id);
                    setSelectedBillIds(overdue7Ids);
                  }}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-extrabold rounded-xl border border-slate-700 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                  <span>Select All &gt;7d ({overdue7Bills.length})</span>
                </button>

                <button
                  type="button"
                  disabled={overdue7Bills.length === 0}
                  onClick={() => {
                    const overdue7Ids = overdue7Bills.map((b) => b.id);
                    if (onOpenBulkWhatsApp) {
                      onOpenBulkWhatsApp(overdue7Ids);
                    } else {
                      setSelectedBillIds(overdue7Ids);
                      setShowBatchModal(true);
                    }
                  }}
                  className={`px-4 py-2 text-xs font-black rounded-xl transition-all shadow-md flex items-center gap-2 ${
                    overdue7Bills.length > 0
                      ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  }`}
                >
                  <Send className="w-4 h-4" />
                  <span>Send WhatsApp to All &gt;7 Days Overdue ({overdue7Bills.length})</span>
                </button>
              </div>
            </div>

            {/* Template Chooser Bar */}
            <div className="pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-emerald-400 uppercase text-[11px] tracking-wider">
                  Select Automated Template:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTemplateId('auto_followup_3d');
                      setAutoFollowupEnabled(true);
                    }}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'auto_followup_3d'
                        ? 'bg-amber-400 text-slate-950 shadow-xs ring-2 ring-amber-300'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>⚡ Auto Follow-up (&gt;3d)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('formal_7d')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'formal_7d'
                        ? 'bg-emerald-500 text-slate-950 shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>📋 Formal Notice (&gt;7 Days)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('urgent_escalation')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'urgent_escalation'
                        ? 'bg-rose-500 text-white shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>🚨 Urgent Escalation Notice</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('friendly_upi')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'friendly_upi'
                        ? 'bg-indigo-500 text-white shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>📲 Quick UPI Reminder</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTemplateId('standard')}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                      activeTemplateId === 'standard'
                        ? 'bg-slate-200 text-slate-900 shadow-xs'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
                    }`}
                  >
                    <span>📝 Standard Reminder</span>
                  </button>
                </div>
              </div>

              <div className="text-[11px] font-mono text-emerald-300/80">
                &gt;7d Total Due: <strong className="text-white">{formatCurrency(totalOverdue7Amount)}</strong>
              </div>
            </div>
          </div>

          {customerUnpaidBills.length > 0 && (
            <div className="bg-emerald-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm border border-emerald-800">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="flex items-center gap-2 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-700 text-emerald-100 rounded-xl text-xs font-bold transition-colors cursor-pointer border border-emerald-700"
                >
                  <input
                    type="checkbox"
                    checked={
                      customerUnpaidBills.length > 0 &&
                      selectedBillIds.length === customerUnpaidBills.length
                    }
                    onChange={handleSelectAll}
                    className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                  />
                  <span>Select All ({customerUnpaidBills.length})</span>
                </button>
                <div className="text-xs">
                  <span className="font-extrabold text-white">
                    {selectedBillIds.length} Selected
                  </span>
                  {selectedBillIds.length > 0 && (
                    <span className="text-emerald-200 ml-2 font-medium">
                      (Total Overdue: {formatCurrency(totalSelectedBalance)})
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                disabled={selectedBillIds.length === 0}
                onClick={() => {
                  if (onOpenBulkWhatsApp) {
                    onOpenBulkWhatsApp(selectedBillIds);
                  } else {
                    setShowBatchModal(true);
                  }
                }}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all shadow-xs ${
                  selectedBillIds.length > 0
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 cursor-pointer'
                    : 'bg-emerald-950 text-emerald-700 cursor-not-allowed border border-emerald-800'
                }`}
              >
                <Send className="w-4 h-4" />
                <span>Send Bulk WhatsApp Reminders ({selectedBillIds.length})</span>
              </button>
            </div>
          )}

          {customerUnpaidBills.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">No Outstanding Payment Follow-ups!</h3>
              <p className="text-xs text-slate-500">All customer invoices in this view are fully settled.</p>
            </div>
          ) : (
            customerUnpaidBills.map((b) => {
              const days = getDaysOverdue(b.dueDate);
              const phone = getPartyPhone(b.customerName);
              const waPhone = formatPhoneForWhatsApp(phone);
              const reminderText = generateCustomerReminderText(b);
              const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(reminderText)}`;
              const isSelected = selectedBillIds.includes(b.id);

              return (
                <div
                  key={b.id}
                  className={`bg-white rounded-2xl border p-5 shadow-xs transition-colors space-y-4 ${
                    isSelected
                      ? 'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/10'
                      : 'border-slate-200/80 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectBill(b.id)}
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer shrink-0 mt-1"
                      />
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-slate-900 text-base">{b.customerName}</span>
                          <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-100">
                            Bill #{b.billNumber}
                          </span>
                        {days > 7 ? (
                          <span className="text-xs font-black text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-rose-300">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" /> {days} Days Overdue (&gt;7d Urgent)
                          </span>
                        ) : days > 0 ? (
                          <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full flex items-center gap-1 border border-rose-200">
                            <Clock className="w-3 h-3" /> {days} Days Overdue
                          </span>
                        ) : days === 0 ? (
                          <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            Due Today
                          </span>
                        ) : (
                          <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full">
                            Upcoming
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                        <span>Invoice Date: {formatDate(b.date)}</span>
                        <span>•</span>
                        <span>Due Date: {formatDate(b.dueDate)}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1.5 font-bold text-slate-700">
                          <PhoneCall className="w-3 h-3 text-slate-400" />
                          <span>{phone}</span>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-emerald-600 hover:bg-emerald-500 text-white px-2 py-0.5 rounded-md shadow-2xs transition-all cursor-pointer ml-1"
                            title="Open pre-filled WhatsApp pending balance reminder draft"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-500">Balance Due</div>
                    <div className="text-xl font-extrabold text-rose-600">
                      {formatCurrency(b.customerBalanceDue)}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Total Sale: {formatCurrency(b.totalSaleAmount)}
                    </div>
                  </div>
                </div>

                  {/* Pre-written WhatsApp Message Preview Box */}
                  <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-emerald-900 font-bold flex-wrap gap-2">
                      <span className="flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          Auto-Generated WhatsApp Message (
                          {activeTemplateId === 'auto_followup_3d'
                            ? 'Auto-Followup >3d Notice'
                            : activeTemplateId === 'formal_7d'
                            ? 'Formal >7d Notice'
                            : activeTemplateId === 'urgent_escalation'
                            ? 'Urgent Escalation'
                            : activeTemplateId === 'friendly_upi'
                            ? 'Quick UPI Reminder'
                            : 'Standard'}
                          )
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        {days > 7 && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 bg-rose-100 text-rose-900 border border-rose-300 rounded-md">
                            ⚡ &gt;7d Automated Template
                          </span>
                        )}
                        <span className="text-[11px] text-emerald-700">Ready to Send</span>
                      </div>
                    </div>

                    <pre className="text-xs font-sans text-slate-800 whitespace-pre-wrap bg-white p-3 rounded-lg border border-emerald-100 shadow-2xs leading-relaxed max-h-36 overflow-y-auto">
                      {reminderText}
                    </pre>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        onClick={() => {
                          const matchedParty = parties.find((p) => p.name.toLowerCase() === b.customerName.toLowerCase()) || {
                            id: b.customerId,
                            name: b.customerName,
                            type: 'customer',
                            phone,
                            preferredPaymentMode: 'bank_transfer',
                            taxPreference: 'gst',
                          };
                          setStatementParty(matchedParty as Party);
                          setIsStatementModalOpen(true);
                        }}
                        className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>View Attachment Table Format</span>
                      </button>

                      <button
                        onClick={() => copyToClipboard(reminderText, b.id)}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>{copiedId === b.id ? 'Copied!' : 'Copy Text'}</span>
                      </button>

                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send via WhatsApp</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUBTAB 2: MANUFACTURER PENDING ORDERS */}
      {activeSubTab === 'mfg_orders' && (
        <div className="space-y-4">
          {/* Toast Notification for Cleanup */}
          {autoCleanupToast && (
            <div className="bg-emerald-950 text-emerald-200 border border-emerald-500/80 p-4 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span>{autoCleanupToast}</span>
              </div>
              <button
                type="button"
                onClick={() => setAutoCleanupToast(null)}
                className="text-emerald-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* STALE ORDER AUTO-CLEANUP HELPER BANNER */}
          {staleProductionOrders.length > 0 && showCleanupBanner && (
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 border border-amber-500/40 shadow-xl space-y-4 animate-in fade-in duration-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-700/80">
                <div className="flex items-start gap-3">
                  <div className="p-3 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded-2xl shrink-0">
                    <Sparkles className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-white flex items-center gap-2">
                        <span>Auto-Cleanup Helper Active</span>
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                        14+ Days Fully Paid
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-black border border-emerald-500/30">
                        {staleProductionOrders.length} Order{staleProductionOrders.length > 1 ? 's' : ''} Ready for Cleanup
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-1">
                      Found {staleProductionOrders.length} order(s) currently marked as <code className="text-amber-300 font-mono bg-slate-800 px-1.5 py-0.5 rounded">in_production</code> whose associated bills have been fully paid for over 14 days. Move them to <code className="text-emerald-300 font-mono bg-slate-800 px-1.5 py-0.5 rounded">completed</code> status to reduce clutter in your FollowUpHub.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRunCleanup()}
                    className="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 text-xs font-black rounded-xl transition-all shadow-lg cursor-pointer flex items-center gap-2 hover:scale-[1.02]"
                  >
                    <Sparkles className="w-4 h-4 fill-slate-950" />
                    <span>Move All {staleProductionOrders.length} to 'Completed'</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCleanupBanner(false)}
                    className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
                    title="Dismiss cleanup banner"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Stale Items Preview Grid */}
              <div className="bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-amber-400 uppercase tracking-wider flex items-center justify-between">
                  <span>Eligible Orders for Auto-Completion ({staleProductionOrders.length}):</span>
                  <span className="text-slate-400 text-[10px] lowercase">paid threshold &ge; 14 days</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-48 overflow-y-auto pr-1">
                  {staleProductionOrders.map((item) => (
                    <div
                      key={item.bill.id}
                      className="p-3 bg-slate-900 border border-slate-700/80 rounded-xl flex items-center justify-between gap-2 text-xs hover:border-amber-500/50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-white truncate">{item.bill.customerName}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                          <span>Bill #{item.bill.billNumber}</span>
                          <span>•</span>
                          <span className="text-emerald-400 font-bold">Paid {item.daysPaid}d ago</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRunCleanup([item.bill.id])}
                        className="px-2.5 py-1 text-[10px] font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg transition-colors cursor-pointer shrink-0"
                        title="Move this bill to Completed"
                      >
                        Complete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {pendingMfgBills.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-indigo-500 mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">No Pending Manufacturer Production Orders!</h3>
              <p className="text-xs text-slate-500">All purchase orders are dispatched or completed.</p>
            </div>
          ) : (
            pendingMfgBills.map((b) => {
              const phone = getPartyPhone(b.manufacturerName);
              const waPhone = formatPhoneForWhatsApp(phone);
              const inquiryText = generateMfgInquiryText(b);
              const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(inquiryText)}`;
              const staleMatch = staleProductionOrders.find((s) => s.bill.id === b.id);

              return (
                <div
                  key={b.id}
                  className={`bg-white rounded-2xl border p-5 shadow-xs transition-colors space-y-4 ${
                    staleMatch ? 'border-amber-300 ring-2 ring-amber-400/30' : 'border-slate-200/80 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-extrabold text-slate-900 text-base">{b.manufacturerName}</span>
                        <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-100">
                          Bill #{b.billNumber}
                        </span>
                        <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200 uppercase">
                          Status: {b.orderStatus.replace('_', ' ')}
                        </span>
                        {staleMatch && (
                          <span className="text-xs font-extrabold text-amber-950 bg-amber-200 border border-amber-400 px-2.5 py-0.5 rounded-full flex items-center gap-1 shadow-2xs">
                            <Sparkles className="w-3.5 h-3.5 text-amber-800" /> Fully Paid {staleMatch.daysPaid}d ago (14d Auto-Cleanable)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-3">
                        <span>Customer Order: <strong className="text-slate-800">{b.customerName}</strong></span>
                        <span>•</span>
                        <span>Target Date: {formatDate(b.dueDate)}</span>
                        <span>•</span>
                        <span className="flex items-center gap-1.5 font-bold text-slate-700">
                          <PhoneCall className="w-3 h-3 text-slate-400" />
                          <span>{phone}</span>
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-0.5 rounded-md shadow-2xs transition-all cursor-pointer ml-1"
                            title="Open pre-filled WhatsApp order inquiry draft"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </a>
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-500">Mfg Total Cost</div>
                      <div className="text-xl font-extrabold text-purple-800">
                        {formatCurrency(b.totalCostAmount)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Paid: {formatCurrency(b.manufacturerPaidAmount)}
                      </div>
                    </div>
                  </div>

                  {/* Pre-written Manufacturer WhatsApp Inquiry Box */}
                  <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-indigo-900 font-bold">
                      <span className="flex items-center gap-1.5">
                        <Factory className="w-3.5 h-3.5 text-indigo-600" />
                        Auto-Generated Manufacturer Dispatch Inquiry Message
                      </span>
                      <span className="text-[11px] text-indigo-700">Ready to Send</span>
                    </div>

                    <pre className="text-xs font-sans text-slate-800 whitespace-pre-wrap bg-white p-3 rounded-lg border border-indigo-100 shadow-2xs leading-relaxed max-h-36 overflow-y-auto">
                      {inquiryText}
                    </pre>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      {staleMatch && (
                        <button
                          type="button"
                          onClick={() => handleRunCleanup([b.id])}
                          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                          title="Auto-Clean: Move order to Completed status"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-200" />
                          <span>Auto-Complete Order</span>
                        </button>
                      )}

                      <button
                        onClick={() => copyToClipboard(inquiryText, b.id)}
                        className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
                      >
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>{copiedId === b.id ? 'Copied!' : 'Copy Text'}</span>
                      </button>

                      <a
                        href={waLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Inquire on WhatsApp</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
      {/* SUBTAB 3: AUTOMATED REMINDERS CONFIGURATION & SCHEDULE RULES */}
      {activeSubTab === 'automated_reminders' && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Top Engine Control & Overview Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-purple-950 to-slate-900 text-white p-6 rounded-2xl border border-purple-500/30 shadow-xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="p-3 bg-purple-500/20 text-purple-300 rounded-2xl border border-purple-500/30 shrink-0">
                  <Clock className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-lg font-black text-white tracking-tight">
                      Automated WhatsApp Payment Reminders Engine
                    </h3>
                    <span
                      className={`px-3 py-0.5 rounded-full text-xs font-black border flex items-center gap-1.5 ${
                        isEngineActive
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${isEngineActive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
                      {isEngineActive ? 'Engine Active & Monitoring' : 'Engine Paused'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Configure recurring dispatch schedules for WhatsApp payment collection alerts. Messages auto-trigger relative to invoice due dates.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEngineActive(!isEngineActive)}
                  className={`px-4 py-2.5 text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-md ${
                    isEngineActive
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {isEngineActive ? <Pause className="w-4 h-4 text-amber-400" /> : <Play className="w-4 h-4 text-emerald-300" />}
                  <span>{isEngineActive ? 'Pause Engine' : 'Activate Engine'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAddRuleModal}
                  className="px-4 py-2.5 bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-lg hover:scale-[1.02]"
                >
                  <Plus className="w-4 h-4" />
                  <span>New Schedule Rule</span>
                </button>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-800 text-xs">
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 text-[11px] font-bold block">Configured Rules</span>
                <span className="text-lg font-black text-white">{reminderRules.length} Schedules</span>
              </div>
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 text-[11px] font-bold block">Active Enabled Rules</span>
                <span className="text-lg font-black text-emerald-400">{reminderRules.filter((r) => r.enabled).length} Rules Active</span>
              </div>
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 text-[11px] font-bold block">Matches Today</span>
                <span className="text-lg font-black text-purple-300">
                  {reminderRules.reduce((acc, rule) => acc + calculateMatchingBillsForRule(rule).length, 0)} Bills
                </span>
              </div>
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                <span className="text-slate-400 text-[11px] font-bold block">Daily Dispatch Window</span>
                <span className="text-lg font-black text-amber-300">09:30 AM IST</span>
              </div>
            </div>
          </div>

          {/* Configured Reminder Schedule Rules Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-purple-600" />
                  <span>Configured Recurring Reminder Schedules</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Rules defined below dictate when payment reminders are drafted and sent for customer receivables.
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetDefaultRules}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 underline transition-colors cursor-pointer flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reminderRules.map((rule) => {
                const matchedBills = calculateMatchingBillsForRule(rule);

                return (
                  <div
                    key={rule.id}
                    className={`p-5 rounded-2xl border transition-all duration-200 flex flex-col justify-between space-y-4 ${
                      rule.enabled
                        ? 'bg-white border-purple-200 shadow-sm hover:border-purple-300'
                        : 'bg-slate-50 border-slate-200 opacity-75'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Top Header Row */}
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                rule.triggerType === 'before_due'
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : rule.triggerType === 'on_due'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {rule.triggerType === 'before_due' && `📅 ${rule.daysOffset} Days Before Due`}
                              {rule.triggerType === 'on_due' && `🎯 On Due Date`}
                              {rule.triggerType === 'after_due' && `⚡ ${rule.daysOffset} Days Past Due`}
                            </span>

                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              ⏰ {rule.timeOfDay || '09:30 AM'}
                            </span>
                          </div>

                          <h4 className="text-sm font-extrabold text-slate-900 mt-1.5">{rule.name}</h4>
                        </div>

                        {/* Enable/Disable Toggle */}
                        <button
                          type="button"
                          role="switch"
                          aria-checked={rule.enabled}
                          onClick={() => handleToggleRuleEnabled(rule.id, rule.enabled)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            rule.enabled ? 'bg-purple-600' : 'bg-slate-300'
                          }`}
                          title={rule.enabled ? 'Disable Schedule Rule' : 'Enable Schedule Rule'}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              rule.enabled ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Rule Trigger Details */}
                      <div className="text-xs text-slate-600 space-y-1 bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-500">Audience Filter:</span>
                          <span className="font-extrabold text-slate-800">
                            {rule.appliesTo === 'balance_gt_1000'
                              ? 'Balance > ₹1,000'
                              : rule.appliesTo === 'balance_gt_5000'
                              ? 'Balance > ₹5,000'
                              : 'All Receivable Customers'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-500">Today's Qualified Bills:</span>
                          <span
                            className={`font-black ${
                              matchedBills.length > 0 ? 'text-purple-700' : 'text-slate-400'
                            }`}
                          >
                            {matchedBills.length} Bill{matchedBills.length === 1 ? '' : 's'} Matched
                          </span>
                        </div>
                      </div>

                      {/* Message Template Draft Preview */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          WhatsApp Template Format:
                        </span>
                        <pre className="text-[11px] font-sans text-slate-700 bg-emerald-50/50 p-2.5 rounded-lg border border-emerald-100/80 whitespace-pre-wrap max-h-24 overflow-y-auto leading-relaxed">
                          {rule.customMessageTemplate}
                        </pre>
                      </div>
                    </div>

                    {/* Bottom Action Buttons */}
                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                      <span className="text-[11px] font-bold text-slate-400">
                        {rule.enabled ? 'Rule Active' : 'Rule Inactive'}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEditRuleModal(rule)}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-purple-100 text-slate-700 hover:text-purple-900 rounded-lg font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                          <span>Edit Schedule</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Delete Schedule Rule"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Today's Scheduled Reminders Execution Queue */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Bell className="w-5 h-5 text-purple-600" />
                  <span>Today's Automated Dispatch Queue</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Bills that currently meet your active recurring reminder schedules today.
                </p>
              </div>

              {reminderRules.some((r) => calculateMatchingBillsForRule(r).length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    const allMatchedBillIds = Array.from(
                      new Set(
                        reminderRules.flatMap((r) => calculateMatchingBillsForRule(r).map((b) => b.id))
                      )
                    );
                    setSelectedBillIds(allMatchedBillIds);
                    setShowBatchModal(true);
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Dispatch All Scheduled Today via WhatsApp</span>
                </button>
              )}
            </div>

            {/* List of Today's Matched Bills */}
            {(() => {
              const matchedItems = reminderRules.flatMap((rule) => {
                const billsMatched = calculateMatchingBillsForRule(rule);
                return billsMatched.map((b) => ({ rule, bill: b }));
              });

              if (matchedItems.length === 0) {
                return (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">No Reminders Scheduled for Today</p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      None of your customer bills hit a trigger date (e.g. 3 days before due, on due date, or 5 days overdue) today based on active schedule rules.
                    </p>
                  </div>
                );
              }

              return (
                <div className="divide-y divide-slate-100">
                  {matchedItems.map(({ rule, bill }) => {
                    const phone = getPartyPhone(bill.customerName);
                    const waPhone = formatPhoneForWhatsApp(phone);
                    const msgText = generateRuleMessageText(rule, bill);
                    const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(msgText)}`;

                    return (
                      <div
                        key={`${rule.id}-${bill.id}`}
                        className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/80 p-3 rounded-xl transition-colors"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-extrabold text-sm text-slate-900">{bill.customerName}</span>
                            <span className="text-xs text-slate-500">Bill #{bill.billNumber}</span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">
                              {rule.name}
                            </span>
                          </div>

                          <div className="text-xs text-slate-500 flex items-center gap-3 flex-wrap">
                            <span>
                              Due Date: <strong className="text-slate-800">{formatDate(bill.dueDate)}</strong>
                            </span>
                            <span>•</span>
                            <span>
                              Balance Due: <strong className="text-emerald-700">{formatCurrency(bill.customerBalanceDue)}</strong>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-1 font-medium text-slate-600">
                              <PhoneCall className="w-3 h-3 text-slate-400" />
                              {phone}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => copyToClipboard(msgText, `${rule.id}-${bill.id}`)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                          >
                            <Copy className="w-3.5 h-3.5 text-slate-500" />
                            <span>{copiedId === `${rule.id}-${bill.id}` ? 'Copied!' : 'Copy Text'}</span>
                          </button>

                          <a
                            href={waLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Send via WhatsApp</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* RULE EDITOR MODAL */}
      {isRuleModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-5 border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col justify-between overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {editingRuleId ? 'Edit Reminder Schedule Rule' : 'Create New Reminder Schedule Rule'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Define custom schedules for recurring WhatsApp payment reminders
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRuleModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Content */}
            <div className="space-y-4 text-xs">
              {/* Rule Name */}
              <div>
                <label className="block text-xs font-extrabold text-slate-700 mb-1">
                  Schedule Rule Name:
                </label>
                <input
                  type="text"
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="e.g., 3 Days Before Due Date Courtesy Notice"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              {/* Trigger Condition Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    Trigger Schedule Event:
                  </label>
                  <select
                    value={ruleTriggerType}
                    onChange={(e) => setRuleTriggerType(e.target.value as ReminderTriggerType)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="before_due">📅 BEFORE Due Date (Courtesy)</option>
                    <option value="on_due">🎯 ON Due Date (Due Today)</option>
                    <option value="after_due">⚡ AFTER Due Date (Overdue)</option>
                  </select>
                </div>

                {ruleTriggerType !== 'on_due' && (
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-1">
                      Days Offset ({ruleTriggerType === 'before_due' ? 'Days Before' : 'Days After'}):
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={ruleDaysOffset}
                      onChange={(e) => setRuleDaysOffset(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                )}
              </div>

              {/* Dispatch Time & Audience */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    Preferred Daily Dispatch Time:
                  </label>
                  <input
                    type="time"
                    value={ruleTimeOfDay}
                    onChange={(e) => setRuleTimeOfDay(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1">
                    Audience Scope Filter:
                  </label>
                  <select
                    value={ruleAppliesTo}
                    onChange={(e) => setRuleAppliesTo(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-purple-500"
                  >
                    <option value="all">All Outstanding Customers</option>
                    <option value="balance_gt_1000">Balance Greater than ₹1,000</option>
                    <option value="balance_gt_5000">Balance Greater than ₹5,000</option>
                  </select>
                </div>
              </div>

              {/* Quick Template Variable Chips */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-extrabold text-slate-700">
                    Custom WhatsApp Message Draft Template:
                  </label>
                  <span className="text-[10px] text-slate-400 font-bold">Click tags to insert variable:</span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[
                    '{customer_name}',
                    '{bill_number}',
                    '{balance_due}',
                    '{due_date}',
                    '{days}',
                    '{upi_id}',
                  ].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setRuleCustomTemplate((prev) => `${prev} ${chip}`)}
                      className="px-2 py-0.5 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 rounded-md text-[11px] font-mono font-bold transition-colors cursor-pointer"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>

                <textarea
                  rows={5}
                  value={ruleCustomTemplate}
                  onChange={(e) => setRuleCustomTemplate(e.target.value)}
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl font-sans text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 leading-relaxed"
                />
              </div>

              {/* Real-time Rendered WhatsApp Preview Bubble */}
              <div className="bg-emerald-950 p-4 rounded-xl text-white space-y-2">
                <div className="flex items-center justify-between text-[11px] text-emerald-400 font-bold">
                  <span className="flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5" />
                    Live WhatsApp Sample Render Preview
                  </span>
                  <span>Sample: Ramesh Traders</span>
                </div>
                <div className="bg-emerald-900/90 text-emerald-50 p-3 rounded-lg text-xs font-sans whitespace-pre-wrap border border-emerald-800 shadow-inner leading-relaxed">
                  {ruleCustomTemplate
                    .replace(/\{customer_name\}/g, 'Ramesh Traders')
                    .replace(/\{bill_number\}/g, '1042')
                    .replace(/\{balance_due\}/g, formatCurrency(12500))
                    .replace(/\{total_amount\}/g, formatCurrency(25000))
                    .replace(/\{due_date\}/g, '12-Aug-2026')
                    .replace(/\{days\}/g, ruleDaysOffset.toString())
                    .replace(/\{upi_id\}/g, getGlobalBankDetails().upiId || '')}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRuleModalOpen(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveRule}
                className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-extrabold rounded-xl text-xs transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Save Schedule Rule</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BATCH WHATSAPP REMINDERS LAUNCHER MODAL */}
      {showBatchModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-5 border border-slate-200 shadow-2xl max-h-[90vh] flex flex-col justify-between">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-600 text-white rounded-xl shadow-xs">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    Batch WhatsApp Reminders ({selectedBillsList.length} Selected)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Send personalized WhatsApp payment reminders to multiple customers in one batch action
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 rounded-lg text-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Summary Stat Badge */}
            <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-emerald-950">Total Selected Receivables:</span>
                <span className="text-sm font-black text-emerald-700">{formatCurrency(totalSelectedBalance)}</span>
              </div>
              <div className="text-[11px] font-bold text-emerald-800">
                {sentBatchIds.length} / {selectedBillsList.length} Reminders Opened
              </div>
            </div>

            {/* Client Items List */}
            <div className="overflow-y-auto space-y-3 pr-1 max-h-[55vh]">
              {selectedBillsList.map((b, idx) => {
                const days = getDaysOverdue(b.dueDate);
                const phone = getPartyPhone(b.customerName);
                const waPhone = formatPhoneForWhatsApp(phone);
                const reminderText = generateCustomerReminderText(b);
                const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(reminderText)}`;
                const isSent = sentBatchIds.includes(b.id);

                return (
                  <div
                    key={b.id}
                    className={`p-4 rounded-xl border transition-all space-y-3 ${
                      isSent
                        ? 'bg-emerald-50/50 border-emerald-300'
                        : 'bg-slate-50 border-slate-200/90 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-700 text-white font-bold text-[10px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-extrabold text-slate-900 text-sm">{b.customerName}</span>
                          <p className="text-slate-500 text-[11px]">
                            Bill #{b.billNumber} • Phone: <strong className="text-slate-700">{phone}</strong> • Due: {formatDate(b.dueDate)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 self-end sm:self-center">
                        <div className="text-right">
                          <span className="font-black text-rose-600 text-sm block">
                            {formatCurrency(b.customerBalanceDue)}
                          </span>
                          {days > 0 && (
                            <span className="text-[10px] text-rose-700 font-bold">
                              {days} days overdue
                            </span>
                          )}
                        </div>

                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            if (!sentBatchIds.includes(b.id)) {
                              setSentBatchIds((prev) => [...prev, b.id]);
                            }
                          }}
                          className={`px-3.5 py-2 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs ${
                            isSent
                              ? 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{isSent ? 'Sent / Re-open' : 'Send WhatsApp'}</span>
                          <ExternalLink className="w-3 h-3 opacity-70" />
                        </a>
                      </div>
                    </div>

                    {/* Pre-filled Message Accordion / Textbox */}
                    <div className="bg-white p-3 rounded-lg border border-slate-200/80 text-[11px] font-sans text-slate-700 space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-slate-500">
                        <span>Personalized Message Draft:</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(reminderText, b.id)}
                          className="text-indigo-600 hover:text-indigo-800 text-[10px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedId === b.id ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <p className="whitespace-pre-wrap bg-slate-50 p-2 rounded border border-slate-100 text-[11px] leading-relaxed">
                        {reminderText}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-[11px] text-slate-500">
                Clicking <strong>Send WhatsApp</strong> opens WhatsApp with pre-filled reminder text for each customer.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    selectedBillsList.forEach((b, index) => {
                      setTimeout(() => {
                        const phone = getPartyPhone(b.customerName);
                        const waPhone = formatPhoneForWhatsApp(phone);
                        const reminderText = generateCustomerReminderText(b);
                        const waLink = `https://wa.me/${waPhone}?text=${encodeURIComponent(reminderText)}`;
                        window.open(waLink, '_blank');
                        if (!sentBatchIds.includes(b.id)) {
                          setSentBatchIds((prev) => [...prev, b.id]);
                        }
                      }, index * 400);
                    });
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Open All Selected WhatsApp Tabs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single-Click WhatsApp Web Success Toast */}
      {singleClickSuccessToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-emerald-500/50 flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-bottom-3 duration-200">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>{singleClickSuccessToast}</span>
          <button
            type="button"
            onClick={() => setSingleClickSuccessToast(null)}
            className="ml-2 text-slate-400 hover:text-white p-0.5 rounded cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Statement Table Modal */}
      <WhatsAppStatementModal
        isOpen={isStatementModalOpen}
        onClose={() => setIsStatementModalOpen(false)}
        party={statementParty}
        partyBills={bills.filter(
          (b) =>
            b.customerId === statementParty?.id ||
            b.customerName.toLowerCase() === statementParty?.name.toLowerCase()
        )}
      />
    </div>
  );
};
