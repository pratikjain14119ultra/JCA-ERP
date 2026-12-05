import { Party } from '../types';
import { getGlobalDefaultPaperSize } from '../hooks/usePrintSettings';

/**
 * Gets the saved default print format preference (A4 or A5) for a specific customer/party.
 * Checks localStorage customer override keys first, then jainam_parties_data / jainam_parties.
 * Defaults to global print paper size setting if no customer-specific preference is configured.
 */
export function getCustomerPrintPreference(customerId?: string, customerName?: string): 'A4' | 'A5' {
  if (customerId) {
    const saved = localStorage.getItem(`jpack_customer_print_format_${customerId}`);
    if (saved === 'A4' || saved === 'A5') return saved;
  }
  if (customerName) {
    const savedName = localStorage.getItem(`jpack_customer_print_format_name_${customerName.trim().toLowerCase()}`);
    if (savedName === 'A4' || savedName === 'A5') return savedName;
  }
  try {
    const key = localStorage.getItem('jainam_parties_data') ? 'jainam_parties_data' : 'jainam_parties';
    const rawParties = localStorage.getItem(key);
    if (rawParties) {
      const parties: Party[] = JSON.parse(rawParties);
      const party = parties.find(
        (p) =>
          (customerId && p.id === customerId) ||
          (customerName && p.name.toLowerCase() === customerName.trim().toLowerCase())
      );
      if (party?.defaultPrintFormat) return party.defaultPrintFormat;
    }
  } catch (e) {
    // silent fallback
  }
  return getGlobalDefaultPaperSize();
}

/**
 * Saves the default print format preference (A4 or A5) for a specific customer/party.
 * Persists to localStorage keys and updates stored party entities.
 */
export function saveCustomerPrintPreference(
  customerId: string,
  customerName: string,
  format: 'A4' | 'A5'
): void {
  if (customerId) {
    localStorage.setItem(`jpack_customer_print_format_${customerId}`, format);
  }
  if (customerName) {
    localStorage.setItem(`jpack_customer_print_format_name_${customerName.trim().toLowerCase()}`, format);
  }

  // Update parties array in localStorage if present
  try {
    const keys = ['jainam_parties_data', 'jainam_parties'];
    for (const key of keys) {
      const rawParties = localStorage.getItem(key);
      if (rawParties) {
        const parties: Party[] = JSON.parse(rawParties);
        let found = false;
        const updated = parties.map((p) => {
          if (
            (customerId && p.id === customerId) ||
            (customerName && p.name.toLowerCase() === customerName.trim().toLowerCase())
          ) {
            found = true;
            return { ...p, defaultPrintFormat: format };
          }
          return p;
        });
        if (found) {
          localStorage.setItem(key, JSON.stringify(updated));
        }
      }
    }
  } catch (e) {
    console.error('Error persisting print format to party store:', e);
  }
}
