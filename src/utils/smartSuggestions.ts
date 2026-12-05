import { Bill } from '../types';
import { formatCurrency, formatDate } from './formatters';

export const SMART_THRESHOLD_KEY = 'jainam_smart_suggestions_threshold';
export const SMART_AUTO_CREATE_KEY = 'jainam_smart_suggestions_auto_create';
export const CUSTOM_TASKS_KEY = 'jainam_daily_todo_custom_tasks';

export interface SmartSuggestionItem {
  bill: Bill;
  isHighValue: boolean;
  thresholdExceededBy: number;
  suggestionTitle: string;
  aiInsightText: string;
  recommendedAction: string;
  hasTaskCreated: boolean;
  taskTitle: string;
}

/** Get user-configured threshold amount (default: ₹1,00,000) */
export const getSmartThreshold = (): number => {
  try {
    const val = localStorage.getItem(SMART_THRESHOLD_KEY);
    if (val) {
      const num = parseFloat(val);
      if (!isNaN(num) && num > 0) return num;
    }
  } catch (e) {
    console.error('Error reading smart threshold', e);
  }
  return 100000; // Default ₹1,00,000
};

/** Save user-configured threshold amount */
export const setSmartThreshold = (amount: number): void => {
  try {
    localStorage.setItem(SMART_THRESHOLD_KEY, amount.toString());
  } catch (e) {
    console.error('Error saving smart threshold', e);
  }
};

/** Get user auto-create tasks setting (default: true) */
export const getAutoCreateTasksSetting = (): boolean => {
  try {
    const val = localStorage.getItem(SMART_AUTO_CREATE_KEY);
    if (val !== null) {
      return val === 'true';
    }
  } catch (e) {
    console.error('Error reading auto create setting', e);
  }
  return true; // Default enabled
};

/** Save user auto-create tasks setting */
export const setAutoCreateTasksSetting = (enabled: boolean): void => {
  try {
    localStorage.setItem(SMART_AUTO_CREATE_KEY, enabled.toString());
  } catch (e) {
    console.error('Error saving auto create setting', e);
  }
};

/** Generate Smart Suggestion details for a bill */
export const analyzeBillForSmartSuggestion = (
  bill: Bill,
  threshold: number,
  existingTasks: any[] = []
): SmartSuggestionItem => {
  const billTotal = Math.max(bill.totalSaleAmount || 0, bill.totalCostAmount || 0);
  const balanceDue = bill.customerBalanceDue || 0;
  const isHighValue = billTotal >= threshold;
  const thresholdExceededBy = Math.max(0, billTotal - threshold);

  const taskTitle = `[High Value] Follow up payment for Bill #${bill.billNumber} (${bill.customerName} - ${formatCurrency(billTotal)})`;

  // Check if task exists in custom tasks
  const hasTaskCreated = existingTasks.some(
    (t: any) =>
      t.id === `smart-task-${bill.id}` ||
      (t.title && t.title.toLowerCase().includes(bill.billNumber.toLowerCase()))
  );

  let aiInsightText = '';
  let recommendedAction = '';

  if (isHighValue) {
    if (balanceDue > 0) {
      aiInsightText = `High-value invoice (${formatCurrency(billTotal)}) exceeds your threshold of ${formatCurrency(
        threshold
      )} by ${formatCurrency(thresholdExceededBy)}. Outstanding client balance is ${formatCurrency(balanceDue)}.`;
      recommendedAction = `Schedule a high-priority payment follow-up with ${bill.customerName} before due date (${formatDate(
        bill.dueDate
      )}) to secure liquidity.`;
    } else {
      aiInsightText = `High-value contract of ${formatCurrency(
        billTotal
      )} fully settled by customer. Manufacturer payable remains ${formatCurrency(
        bill.manufacturerBalanceDue
      )}.`;
      recommendedAction = `Verify goods delivery and clear manufacturer payment (${bill.manufacturerName}) via UPI QR or Bank Transfer.`;
    }
  } else {
    aiInsightText = `Bill total ${formatCurrency(billTotal)} is within normal threshold (${formatCurrency(threshold)}).`;
    recommendedAction = `Standard tracking applies.`;
  }

  return {
    bill,
    isHighValue,
    thresholdExceededBy,
    suggestionTitle: `High-Value Bill Alert: ${bill.customerName}`,
    aiInsightText,
    recommendedAction,
    hasTaskCreated,
    taskTitle,
  };
};

/**
 * Scan a single bill upon creation or update.
 * If bill total >= threshold and auto-create is ON, adds task to localStorage tasks.
 */
export const checkAndAutoCreateTaskForBill = (
  bill: Bill
): { created: boolean; taskTitle?: string; threshold: number } => {
  const threshold = getSmartThreshold();
  const autoCreate = getAutoCreateTasksSetting();

  if (!autoCreate) return { created: false, threshold };

  const billTotal = Math.max(bill.totalSaleAmount || 0, bill.totalCostAmount || 0);
  if (billTotal < threshold) return { created: false, threshold };

  try {
    const savedTasksRaw = localStorage.getItem(CUSTOM_TASKS_KEY);
    const customTasks: any[] = savedTasksRaw ? JSON.parse(savedTasksRaw) : [];

    const taskId = `smart-task-${bill.id}`;
    const alreadyExists = customTasks.some(
      (t) => t.id === taskId || (t.title && t.title.includes(bill.billNumber))
    );

    if (!alreadyExists) {
      const taskTitle = `[High Value] Follow up payment for Bill #${bill.billNumber} (${bill.customerName} - ${formatCurrency(billTotal)})`;
      const newTask = {
        id: taskId,
        title: taskTitle,
        priority: 'high' as const,
        category: 'sales' as const,
        createdAt: new Date().toISOString(),
      };

      const updatedTasks = [newTask, ...customTasks];
      localStorage.setItem(CUSTOM_TASKS_KEY, JSON.stringify(updatedTasks));
      return { created: true, taskTitle, threshold };
    }
  } catch (e) {
    console.error('Error auto creating task for bill', e);
  }

  return { created: false, threshold };
};

/**
 * Bulk scan all bills and auto-create missing tasks for high value bills.
 */
export const scanAllBillsAndCreateTasks = (
  bills: Bill[]
): { totalHighValue: number; createdCount: number; threshold: number } => {
  const threshold = getSmartThreshold();
  let createdCount = 0;
  let totalHighValue = 0;

  try {
    const savedTasksRaw = localStorage.getItem(CUSTOM_TASKS_KEY);
    let customTasks: any[] = savedTasksRaw ? JSON.parse(savedTasksRaw) : [];

    const newTasksToAdd: any[] = [];

    bills.forEach((bill) => {
      const billTotal = Math.max(bill.totalSaleAmount || 0, bill.totalCostAmount || 0);
      if (billTotal >= threshold) {
        totalHighValue++;
        const taskId = `smart-task-${bill.id}`;
        const alreadyExists = customTasks.some(
          (t) => t.id === taskId || (t.title && t.title.includes(bill.billNumber))
        );

        if (!alreadyExists) {
          const taskTitle = `[High Value] Follow up payment for Bill #${bill.billNumber} (${bill.customerName} - ${formatCurrency(billTotal)})`;
          newTasksToAdd.push({
            id: taskId,
            title: taskTitle,
            priority: 'high' as const,
            category: 'sales' as const,
            createdAt: new Date().toISOString(),
          });
          createdCount++;
        }
      }
    });

    if (newTasksToAdd.length > 0) {
      customTasks = [...newTasksToAdd, ...customTasks];
      localStorage.setItem(CUSTOM_TASKS_KEY, JSON.stringify(customTasks));
    }
  } catch (e) {
    console.error('Error scanning all bills for smart suggestions', e);
  }

  return { totalHighValue, createdCount, threshold };
};
