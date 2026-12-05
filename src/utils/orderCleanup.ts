import { Bill, OrderStatus } from '../types';

export interface StaleProductionOrderItem {
  bill: Bill;
  daysPaid: number;
  lastPaymentDate: string;
}

/**
 * Identifies orders in 'in_production' status whose associated bill balance
 * has been fully paid for more than 14 days.
 */
export function getStaleProductionOrders(
  bills: Bill[],
  thresholdDays: number = 14
): StaleProductionOrderItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return bills
    .filter((b) => b.orderStatus === 'in_production')
    .filter((b) => (b.customerBalanceDue || 0) <= 0 || b.customerPaymentStatus === 'fully_paid')
    .map((b) => {
      // Determine the date when payment was fully completed
      let lastPayDateStr = b.date || b.dueDate;

      if (b.customerPayments && b.customerPayments.length > 0) {
        // Find latest customer payment date
        const dates = b.customerPayments
          .map((p) => p.date)
          .filter(Boolean)
          .map((dStr) => new Date(dStr).getTime())
          .filter((ts) => !isNaN(ts));
        if (dates.length > 0) {
          const maxTs = Math.max(...dates);
          lastPayDateStr = new Date(maxTs).toISOString().split('T')[0];
        }
      }

      let daysPaid = 0;
      if (lastPayDateStr) {
        const payDate = new Date(lastPayDateStr);
        if (!isNaN(payDate.getTime())) {
          payDate.setHours(0, 0, 0, 0);
          daysPaid = Math.max(
            0,
            Math.floor((today.getTime() - payDate.getTime()) / (1000 * 60 * 60 * 24))
          );
        }
      }

      return {
        bill: b,
        daysPaid,
        lastPaymentDate: lastPayDateStr,
      };
    })
    .filter((item) => item.daysPaid >= thresholdDays);
}

/**
 * Moves eligible 'in_production' orders to 'completed' if fully paid for >= 14 days.
 */
export function cleanupStaleProductionOrders(
  bills: Bill[],
  thresholdDays: number = 14
): {
  updatedBills: Bill[];
  cleanedCount: number;
  cleanedBillNumbers: string[];
  cleanedBillIds: string[];
} {
  const staleItems = getStaleProductionOrders(bills, thresholdDays);
  if (staleItems.length === 0) {
    return {
      updatedBills: bills,
      cleanedCount: 0,
      cleanedBillNumbers: [],
      cleanedBillIds: [],
    };
  }

  const staleIds = new Set(staleItems.map((i) => i.bill.id));
  const cleanedBillNumbers = staleItems.map((i) => i.bill.billNumber);
  const cleanedBillIds = staleItems.map((i) => i.bill.id);

  const updatedBills = bills.map((b) => {
    if (staleIds.has(b.id)) {
      return {
        ...b,
        orderStatus: 'completed' as OrderStatus,
      };
    }
    return b;
  });

  return {
    updatedBills,
    cleanedCount: staleIds.size,
    cleanedBillNumbers,
    cleanedBillIds,
  };
}
