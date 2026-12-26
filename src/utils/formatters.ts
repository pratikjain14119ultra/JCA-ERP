export function formatCurrency(
  amount: number | string | null | undefined,
  options?: { showDecimals?: boolean; compact?: boolean; symbol?: string; decimals?: number }
): string {
  const symbol = options?.symbol ?? '₹';
  if (amount === null || amount === undefined || amount === '') {
    const showDec = options?.showDecimals !== false && options?.decimals !== 0;
    return `${symbol}0${showDec ? '.00' : ''}`;
  }
  const rawNum = typeof amount === 'string' ? parseFloat(amount) : amount;
  const num = isNaN(rawNum) ? 0 : rawNum;
  const isNegative = num < 0;
  const absNum = Math.abs(num);

  if (options?.compact) {
    let compactStr = '';
    if (absNum >= 10000000) {
      compactStr = `${(absNum / 10000000).toFixed(2)} Cr`;
    } else if (absNum >= 100000) {
      compactStr = `${(absNum / 100000).toFixed(2)} L`;
    } else if (absNum >= 1000) {
      compactStr = `${(absNum / 1000).toFixed(1)}k`;
    }
    if (compactStr) {
      return `${isNegative ? '-' : ''}${symbol}${compactStr}`;
    }
  }

  const showDec = options?.showDecimals !== false;
  const fracDigits = options?.decimals !== undefined ? options.decimals : (showDec ? 2 : 0);
  const formatted = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: fracDigits,
    minimumFractionDigits: fracDigits,
  }).format(absNum);

  return `${isNegative ? '-' : ''}${symbol}${formatted}`;
}

export function formatNumber(value: number, decimals: number = 2): string {
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: decimals,
  }).format(value || 0);
}

export function formatDate(dateString: string): string {
  if (!dateString) return '-';
  const trimmed = String(dateString).trim();
  if (!trimmed) return '-';
  // Already in DD-MM-YYYY format
  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) return trimmed;
  // ISO YYYY-MM-DD (optionally with time) — parse directly to avoid timezone shifts
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}-${isoMatch[2]}-${isoMatch[1]}`;
  }
  const date = new Date(trimmed);
  if (isNaN(date.getTime())) return trimmed;
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

export function isOverdue(dueDateString: string, balanceDue: number): boolean {
  if (balanceDue <= 0) return false;
  if (!dueDateString) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = new Date(dueDateString);
  return dueDate < today;
}

export function getDaysOverdue(dueDateString: string): number {
  if (!dueDateString) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDate = new Date(dueDateString);
  const diffTime = today.getTime() - dueDate.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : 0;
}

/** True when a bill record represents a pure Purchase Bill (no customer sale side). */
export function isPurePurchaseBill(b: {
  customerId?: string;
  totalSaleAmount?: number;
  totalCostAmount?: number;
}): boolean {
  if (b.customerId === 'self_warehouse') return true;
  if ((b.totalSaleAmount || 0) <= 0 && (b.totalCostAmount || 0) > 0) return true;
  return false;
}

/**
 * Strict 3-Series Vault Classifier:
 * - Series 2 (Stealth Vault): strictly Non-GST Purchase Bills and Non-GST Sales Bills.
 * - Series 1 (Regular GST): strictly GST Purchase Bills and GST Sales Bills.
 * - Series 3 (Master Combined): both combined.
 */
export function isNonGstVaultBill(b: {
  isNonGstVault?: boolean;
  customerId?: string;
  totalSaleAmount?: number;
  totalCostAmount?: number;
  customerTaxType?: string;
  manufacturerTaxType?: string;
}): boolean {
  if (b.isNonGstVault === true) return true;
  if (isPurePurchaseBill(b)) {
    return b.manufacturerTaxType === 'non_gst';
  }
  return b.customerTaxType === 'non_gst';
}

/**
 * Generates next sequential bill numbers for SALES bills only.
 * Purchase Bills ALWAYS preserve the vendor's original invoice number and never advance JP-/NGST- sequences.
 * - Series 1 (gstBillNo): sequential across GST sales bills only (JP-2627-XXX)
 * - Series 2 (nonGstBillNo): sequential across Non-GST sales bills only (NGST-XXX)
 * - Series 3 (masterRefNo): single continuous sequence across BOTH GST and Non-GST sales bills (JP-2627-XXX)
 */
export function calculateNextBillNumbers(
  existingBills: {
    masterRefNo?: string;
    billNumber?: string;
    customerId?: string;
    totalSaleAmount?: number;
    totalCostAmount?: number;
    customerTaxType?: string;
    manufacturerTaxType?: string;
    isNonGstVault?: boolean;
  }[] = []
) {
  let maxMaster = 0;
  let maxGst = 0;
  let maxNonGst = 0;

  existingBills.forEach((b) => {
    // Strictly skip Purchase Bills so vendor invoice numbers (e.g. RI/2026-27/369) never alter sales sequences
    if (isPurePurchaseBill(b)) return;

    const isVault = isNonGstVaultBill(b);

    if (b.masterRefNo) {
      const nums = b.masterRefNo.match(/\d+/g);
      if (nums) {
        const val = parseInt(nums[nums.length - 1], 10);
        if (!isNaN(val) && val > maxMaster) maxMaster = val;
      }
    }

    if (b.billNumber) {
      const nums = b.billNumber.match(/\d+/g);
      if (nums) {
        const val = parseInt(nums[nums.length - 1], 10);
        if (!isNaN(val)) {
          if (val > maxMaster) maxMaster = val;
          if (isVault) {
            if (val > maxNonGst) maxNonGst = val;
          } else {
            if (val > maxGst) maxGst = val;
          }
        }
      }
    }
  });

  const nextMasterSeq = maxMaster + 1;
  const nextGstSeq = maxGst + 1;
  const nextNonGstSeq = maxNonGst + 1;

  return {
    masterRefNo: `JP-2627-${String(nextMasterSeq).padStart(3, '0')}`,
    gstBillNo: `JP-2627-${String(nextGstSeq).padStart(3, '0')}`,
    nonGstBillNo: `NGST-${String(nextNonGstSeq).padStart(3, '0')}`,
  };
}

export function amountToWordsIndian(amount: number): string {
  if (!amount || isNaN(amount) || amount === 0) return 'Zero Rupees Only';

  const singleDigits = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const twoDigits = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function convertTwoDigits(num: number): string {
    if (num === 0) return '';
    if (num < 10) return singleDigits[num];
    if (num < 20) return twoDigits[num - 10];
    const t = Math.floor(num / 10);
    const u = num % 10;
    return `${tens[t]}${u !== 0 ? ' ' + singleDigits[u] : ''}`;
  }

  function convertThreeDigits(num: number): string {
    const h = Math.floor(num / 100);
    const rem = num % 100;
    let res = '';
    if (h > 0) {
      res += `${singleDigits[h]} Hundred`;
      if (rem > 0) res += ' ';
    }
    if (rem > 0) {
      res += convertTwoDigits(rem);
    }
    return res;
  }

  let n = Math.floor(Math.abs(amount));
  if (n === 0) return 'Zero Rupees Only';

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const remainder = n;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${convertThreeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${convertTwoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${convertTwoDigits(thousand)} Thousand`);
  if (remainder > 0) parts.push(convertThreeDigits(remainder));

  return `${parts.join(' ')} Rupees Only`.replace(/\s+/g, ' ').trim();
}

