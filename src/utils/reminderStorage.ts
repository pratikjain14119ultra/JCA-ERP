import { ScheduledReminder, AutomatedReminderScheduleRule } from '../types';

const STORAGE_KEY = 'jainam_scheduled_reminders';
const RULES_STORAGE_KEY = 'jainam_auto_reminder_schedule_rules';

export const DEFAULT_AUTOMATED_REMINDER_RULES: AutomatedReminderScheduleRule[] = [
  {
    id: 'rule-before-3d',
    name: '3 Days Before Due Date Courtesy Notice',
    enabled: true,
    triggerType: 'before_due',
    daysOffset: 3,
    timeOfDay: '09:30',
    templateId: 'friendly',
    appliesTo: 'all',
    customMessageTemplate: `Namaste *{customer_name}* 🙏\n\nFriendly payment reminder from *Jainam ERP Accounts*.\n\n📌 *Bill No:* #{bill_number}\n💰 *Amount Due:* {balance_due}\n📅 *Due Date:* {due_date} (In 3 days)\n\nKindly arrange payment at your convenience.`,
  },
  {
    id: 'rule-on-due',
    name: 'On Due Date Payment Alert',
    enabled: true,
    triggerType: 'on_due',
    daysOffset: 0,
    timeOfDay: '10:00',
    templateId: 'formal',
    appliesTo: 'all',
    customMessageTemplate: `📌 *PAYMENT DUE TODAY* 📌\n\nDear *{customer_name}*,\n\nGreetings!\n\nInvoice *#{bill_number}* for *{balance_due}* is due for settlement TODAY ({due_date}).\n\nKindly process payment today. Thank you!`,
  },
  {
    id: 'rule-after-5d',
    name: '5 Days Past Due Escalation',
    enabled: true,
    triggerType: 'after_due',
    daysOffset: 5,
    timeOfDay: '10:30',
    templateId: 'urgent',
    appliesTo: 'all',
    customMessageTemplate: `⚡ *OVERDUE PAYMENT FOLLOW-UP (5 DAYS PAST DUE)* ⚡\n\nDear *{customer_name}*,\n\nYour invoice *#{bill_number}* is now *5 days past due* (Due Date: {due_date}).\n\n📌 *Balance Due:* {balance_due}\n\nKindly clear this balance today to avoid account credit hold.`,
  },
  {
    id: 'rule-after-15d',
    name: '15 Days Past Due Audit Alert',
    enabled: false,
    triggerType: 'after_due',
    daysOffset: 15,
    timeOfDay: '11:00',
    templateId: 'urgent',
    appliesTo: 'balance_gt_1000',
    customMessageTemplate: `🚨 *CRITICAL OVERDUE ESCALATION (15 DAYS OVERDUE)* 🚨\n\nAttention: *{customer_name}*\n\nYour account has an overdue balance of *{balance_due}* for Invoice *#{bill_number}* which is 15 days past due date.\n\nPlease process immediate settlement.`,
  },
];

export function getAutomatedReminderRules(): AutomatedReminderScheduleRule[] {
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY);
    if (!raw) return DEFAULT_AUTOMATED_REMINDER_RULES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_AUTOMATED_REMINDER_RULES;
  } catch (err) {
    console.error('Failed to load automated reminder rules:', err);
    return DEFAULT_AUTOMATED_REMINDER_RULES;
  }
}

export function saveAutomatedReminderRules(rules: AutomatedReminderScheduleRule[]): void {
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
  } catch (err) {
    console.error('Failed to save automated reminder rules:', err);
  }
}

export function getScheduledReminders(): ScheduledReminder[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (err) {
    console.error('Failed to load scheduled reminders:', err);
    return [];
  }
}

export function saveScheduledReminders(reminders: ScheduledReminder[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
  } catch (err) {
    console.error('Failed to save scheduled reminders:', err);
  }
}

export function addScheduledReminder(reminder: Omit<ScheduledReminder, 'id' | 'createdAt'>): ScheduledReminder {
  const all = getScheduledReminders();
  const newReminder: ScheduledReminder = {
    ...reminder,
    id: `rem_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    createdAt: new Date().toISOString(),
  };
  all.unshift(newReminder);
  saveScheduledReminders(all);

  // Sync to whatsapp_reminders_queue
  try {
    const rawQueue = localStorage.getItem('whatsapp_reminders_queue');
    const queue = rawQueue ? JSON.parse(rawQueue) : [];
    if (Array.isArray(queue)) {
      queue.unshift({
        id: newReminder.id,
        partyId: newReminder.customerId,
        partyName: newReminder.customerName,
        phone: newReminder.phone,
        scheduledDate: newReminder.scheduledDate,
        scheduledTime: newReminder.scheduledTime || '10:00',
        billIds: newReminder.billId ? [newReminder.billId] : [],
        billNumbers: newReminder.billNumber ? [newReminder.billNumber] : [],
        totalAmountDue: newReminder.amountDue,
        message: newReminder.message || `Payment reminder for Invoice #${newReminder.billNumber || ''}. Amount due: ₹${newReminder.amountDue}`,
        createdAt: newReminder.createdAt,
        status: newReminder.status,
        notes: newReminder.notes,
      });
      localStorage.setItem('whatsapp_reminders_queue', JSON.stringify(queue));
      window.dispatchEvent(new Event('storage'));
    }
  } catch (e) {
    console.error('Failed to sync to whatsapp_reminders_queue', e);
  }

  return newReminder;
}

export function updateScheduledReminder(id: string, updates: Partial<ScheduledReminder>): ScheduledReminder | null {
  const all = getScheduledReminders();
  const index = all.findIndex((r) => r.id === id);
  if (index === -1) return null;

  all[index] = { ...all[index], ...updates };
  saveScheduledReminders(all);

  // Sync update to whatsapp_reminders_queue
  try {
    const rawQueue = localStorage.getItem('whatsapp_reminders_queue');
    const queue = rawQueue ? JSON.parse(rawQueue) : [];
    if (Array.isArray(queue)) {
      const qIndex = queue.findIndex((q: any) => q.id === id);
      if (qIndex !== -1) {
        if (updates.status) queue[qIndex].status = updates.status;
        if (updates.scheduledDate) queue[qIndex].scheduledDate = updates.scheduledDate;
        if (updates.scheduledTime) queue[qIndex].scheduledTime = updates.scheduledTime;
        if (updates.notes !== undefined) queue[qIndex].notes = updates.notes;
        if (updates.sentAt) queue[qIndex].sentAt = updates.sentAt;
        localStorage.setItem('whatsapp_reminders_queue', JSON.stringify(queue));
        window.dispatchEvent(new Event('storage'));
      }
    }
  } catch (e) {
    console.error('Failed to update in whatsapp_reminders_queue', e);
  }

  return all[index];
}

export function deleteScheduledReminder(id: string): void {
  const all = getScheduledReminders();
  const filtered = all.filter((r) => r.id !== id);
  saveScheduledReminders(filtered);

  // Sync deletion to whatsapp_reminders_queue
  try {
    const rawQueue = localStorage.getItem('whatsapp_reminders_queue');
    const queue = rawQueue ? JSON.parse(rawQueue) : [];
    if (Array.isArray(queue)) {
      const filteredQueue = queue.filter((q: any) => q.id !== id);
      localStorage.setItem('whatsapp_reminders_queue', JSON.stringify(filteredQueue));
      window.dispatchEvent(new Event('storage'));
    }
  } catch (e) {
    console.error('Failed to delete from whatsapp_reminders_queue', e);
  }
}

export function getRemindersForCustomer(customerId: string): ScheduledReminder[] {
  const all = getScheduledReminders();
  return all.filter((r) => r.customerId === customerId);
}

export function getRemindersForBill(billId: string): ScheduledReminder[] {
  const all = getScheduledReminders();
  return all.filter((r) => r.billId === billId);
}

export function getDueReminders(todayDateStr?: string): ScheduledReminder[] {
  const today = todayDateStr || new Date().toISOString().split('T')[0];
  const all = getScheduledReminders();
  return all.filter(
    (r) => r.status === 'pending' && r.scheduledDate <= today
  );
}

export const OVERDUE_REMINDERS_TOGGLE_KEY = 'jainam_auto_overdue_reminders_enabled';

export function getAutomatedOverdueRemindersEnabled(): boolean {
  try {
    if (typeof window === 'undefined') return true;
    const raw = localStorage.getItem(OVERDUE_REMINDERS_TOGGLE_KEY);
    if (raw === null) return true; // Enabled by default
    return raw === 'true';
  } catch (err) {
    return true;
  }
}

export function setAutomatedOverdueRemindersEnabled(enabled: boolean): void {
  try {
    if (typeof window === 'undefined') return;
    localStorage.setItem(OVERDUE_REMINDERS_TOGGLE_KEY, enabled ? 'true' : 'false');
    window.dispatchEvent(new Event('storage'));
    window.dispatchEvent(
      new CustomEvent('overdue-reminder-settings-changed', {
        detail: { enabled, timestamp: Date.now() },
      })
    );
  } catch (err) {
    console.error('Failed to save automated overdue reminders setting:', err);
  }
}

