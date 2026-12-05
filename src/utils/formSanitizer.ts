/**
 * Financial & Data Input Integrity Sanitizer Engine
 * Enforces enterprise-grade validation guardrails to prevent calculation corruption,
 * NaN totals, negative inventory/quantities, and duplicate entity references.
 */

import { Bill, Party, LineItem } from '../types';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validate & Sanitize Line Items for Bills
 */
export function validateBillLineItems(items: LineItem[]): ValidationResult {
  const errors: string[] = [];

  if (!items || items.length === 0) {
    errors.push('At least one line item is required to issue a bill.');
    return { isValid: false, errors };
  }

  items.forEach((item, index) => {
    const itemNum = index + 1;
    if (!item.description || item.description.trim() === '') {
      errors.push(`Item #${itemNum} is missing a description.`);
    }

    if (isNaN(item.sellQty) || item.sellQty <= 0) {
      errors.push(`Item #${itemNum} must have a valid sell quantity greater than 0.`);
    }

    if (isNaN(item.sellRate) || item.sellRate < 0) {
      errors.push(`Item #${itemNum} must have a non-negative sell rate.`);
    }

    if (isNaN(item.sellAmount) || item.sellAmount < 0) {
      errors.push(`Item #${itemNum} total sell amount is invalid.`);
    }
  });

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Check for Duplicate Bill / Invoice Reference Numbers
 */
export function checkDuplicateBillRef(
  billNumber: string,
  existingBills: Bill[],
  currentBillId?: string
): boolean {
  if (!billNumber || !billNumber.trim()) return false;

  const normalized = billNumber.trim().toLowerCase();
  return existingBills.some(
    (b) => b.id !== currentBillId && b.billNumber && b.billNumber.trim().toLowerCase() === normalized
  );
}

/**
 * Check for Duplicate Party / Customer Names
 */
export function checkDuplicatePartyName(
  partyName: string,
  existingParties: Party[],
  currentPartyId?: string
): boolean {
  if (!partyName || !partyName.trim()) return false;

  const normalized = partyName.trim().toLowerCase();
  return existingParties.some(
    (p) => p.id !== currentPartyId && p.name && p.name.trim().toLowerCase() === normalized
  );
}

/**
 * Sanitize Financial Numeric Inputs
 */
export function sanitizeNumber(value: any, fallback: number = 0): number {
  if (value === null || value === undefined || value === '') return fallback;
  const parsed = typeof value === 'number' ? value : parseFloat(String(value));
  return isNaN(parsed) || !isFinite(parsed) ? fallback : Math.max(0, parsed);
}
