const SAVED_CITIES_KEY = 'jainam_saved_cities';

function normalizeCity(raw?: string): string {
  return (raw || '').trim().replace(/\s+/g, ' ');
}

function readStoredCities(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_CITIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => (typeof item === 'string' ? normalizeCity(item) : ''))
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Returns deduplicated, alphabetically sorted city suggestions built strictly
 * from the user's own saved parties and previously typed cities (zero hardcoded defaults).
 */
export function getSavedCities(parties?: Array<{ city?: string }>): string[] {
  const seen = new Map<string, string>();

  const add = (value?: string) => {
    const cleaned = normalizeCity(value);
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, cleaned);
    }
  };

  if (parties && Array.isArray(parties)) {
    for (const p of parties) {
      add(p.city);
    }
  }

  for (const stored of readStoredCities()) {
    add(stored);
  }

  return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
}

/**
 * Persists a newly typed city so it appears in future autocomplete suggestions.
 */
export function rememberCity(city?: string): void {
  const cleaned = normalizeCity(city);
  if (!cleaned) return;
  try {
    const existing = readStoredCities();
    const key = cleaned.toLowerCase();
    if (existing.some((c) => c.toLowerCase() === key)) return;
    const next = [...existing, cleaned].sort((a, b) => a.localeCompare(b));
    localStorage.setItem(SAVED_CITIES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota/availability errors
  }
}
