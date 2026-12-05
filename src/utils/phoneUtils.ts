/**
 * Phone Number & WhatsApp Normalization Utility
 * Ensures consistent phone formatting, country code resolution,
 * and reliable WhatsApp direct links across Jainam ERP party ledger views.
 */

export interface WhatsAppLinkItem {
  url: string;
  number: string;
  formattedNumber: string;
  cleanDigits: string;
}

/**
 * Normalizes a raw phone string into standard WhatsApp-compatible numeric digits with country code.
 * E.g.,
 * "98250 12345" -> "919825012345"
 * "+91 98250-12345" -> "919825012345"
 * "098250 12345" -> "919825012345"
 * "+1 (555) 012-3456" -> "15550123456"
 */
export function normalizePhoneNumber(rawPhone: string, defaultCountryCode: string = '91'): string {
  if (!rawPhone) return '';

  // Extract all numeric digits
  const digits = rawPhone.replace(/[^0-9]/g, '');
  if (!digits) return '';

  // If 10 digits (Standard Indian Mobile number), prepend country code (91)
  if (digits.length === 10) {
    return `${defaultCountryCode}${digits}`;
  }

  // If 11 digits starting with '0' (e.g. 09825012345), strip leading 0 and add country code
  if (digits.length === 11 && digits.startsWith('0')) {
    return `${defaultCountryCode}${digits.slice(1)}`;
  }

  // If 12 digits starting with '91' (e.g. 919825012345), return directly
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }

  // Otherwise return extracted digits
  return digits;
}

/**
 * Formats a phone number or multi-number string for clean display in tables & UI headers.
 * E.g.,
 * "9825012345" -> "+91 98250 12345"
 * "9825012345, 9876543210" -> "+91 98250 12345 / +91 98765 43210"
 */
export function formatPhoneDisplay(rawPhone: string, defaultCountryCode: string = '91'): string {
  if (!rawPhone || !rawPhone.trim()) return '-';

  // Split multi-number input on commas, slashes, or semicolons
  const parts = rawPhone.split(/[,/;]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return '-';

  return parts
    .map((part) => {
      const cleanDigits = normalizePhoneNumber(part, defaultCountryCode);
      if (!cleanDigits) return part;

      // Format Indian numbers cleanly as +91 XXXXX XXXXX
      if (cleanDigits.length === 12 && cleanDigits.startsWith('91')) {
        const cc = cleanDigits.slice(0, 2);
        const area = cleanDigits.slice(2, 7);
        const rest = cleanDigits.slice(7);
        return `+${cc} ${area} ${rest}`;
      }

      if (cleanDigits.length === 10) {
        return `+${defaultCountryCode} ${cleanDigits.slice(0, 5)} ${cleanDigits.slice(5)}`;
      }

      return `+${cleanDigits}`;
    })
    .join(' / ');
}

/**
 * Generates WhatsApp click-to-chat links with normalized numbers and optional encoded pre-filled text.
 */
export function getWhatsAppDirectLink(
  phoneOrNumbers: string,
  customMessage?: string,
  defaultCountryCode: string = '91'
): WhatsAppLinkItem[] {
  if (!phoneOrNumbers) return [];

  // Split multiple numbers on comma, slash, or semicolon
  const rawList = phoneOrNumbers
    .split(/[,/;]+/)
    .map((n) => n.trim())
    .filter(Boolean);

  const encodedMsg = customMessage ? encodeURIComponent(customMessage) : '';

  return rawList.map((num) => {
    const cleanDigits = normalizePhoneNumber(num, defaultCountryCode);
    const formattedNumber = formatPhoneDisplay(num, defaultCountryCode);

    const url = cleanDigits
      ? `https://wa.me/${cleanDigits}${encodedMsg ? `?text=${encodedMsg}` : ''}`
      : `https://wa.me/?text=${encodedMsg}`;

    return {
      url,
      number: num,
      formattedNumber,
      cleanDigits,
    };
  });
}
