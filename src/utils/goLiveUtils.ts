export const GO_LIVE_DATE_STORAGE_KEY = 'jainam_go_live_date';

/** Returns today's date in ISO YYYY-MM-DD format */
export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Retrieves persisted Go-Live Date (YYYY-MM-DD), defaulting to today */
export function getStoredGoLiveDate(): string {
  if (typeof window === 'undefined') return getTodayIsoDate();
  const saved = localStorage.getItem(GO_LIVE_DATE_STORAGE_KEY);
  if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) {
    return saved;
  }
  return getTodayIsoDate();
}

/** Persists Go-Live Date (YYYY-MM-DD) to localStorage */
export function saveGoLiveDate(isoDate: string): void {
  if (typeof window === 'undefined') return;
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    localStorage.setItem(GO_LIVE_DATE_STORAGE_KEY, isoDate);
  }
}

/** Formats YYYY-MM-DD to DD-MM-YYYY for display */
export function formatIsoToDDMMYYYY(isoDate?: string): string {
  if (!isoDate) return '';
  const match = String(isoDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

/** Normalizes YYYY-MM-DD or DD-MM-YYYY / DD/MM/YYYY to YYYY-MM-DD */
export function normalizeToIsoDate(dateStr?: string): string {
  if (!dateStr) return '';
  const s = String(dateStr).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return '';
}

/** True strictly when billDate < goLiveDate */
export function isDateBeforeGoLive(billDate?: string, goLiveDate?: string): boolean {
  const b = normalizeToIsoDate(billDate);
  const g = normalizeToIsoDate(goLiveDate || getStoredGoLiveDate());
  if (!b || !g) return false;
  return b < g;
}
