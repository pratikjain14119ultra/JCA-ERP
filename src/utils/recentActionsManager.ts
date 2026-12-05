import { AppStateSnapshotData, DataSnapshot, saveAutoSnapshot } from './snapshotManager';

export const RECENT_BULK_ACTIONS_KEY = 'jainam_recent_bulk_actions_v1';
export const MAX_UNDOABLE_COUNT = 3;
export const MAX_HISTORY_STORED = 15;

export type BulkActionCategory =
  | 'bulk_delete_bills'
  | 'bulk_mark_paid'
  | 'bulk_import_bills'
  | 'bulk_payment_update'
  | 'bulk_reset'
  | 'custom_bulk';

export interface RecentActionItemSummary {
  id: string;
  label: string; // e.g. "Bill #1042"
  partyName?: string;
  amount?: number;
  date?: string;
  status?: string;
}

export interface RecentAction {
  id: string;
  actionType: BulkActionCategory;
  title: string; // e.g. "Bulk Delete (5 Bills)"
  description: string; // e.g. "Removed 5 bills worth ₹1,45,000 for 2 customers"
  timestamp: string; // ISO string
  displayTime: string; // "14 Aug 2026, 03:30 PM"
  affectedCount: number;
  totalAmount?: number;
  itemSummaries?: RecentActionItemSummary[];
  snapshotId: string;
  snapshotData: AppStateSnapshotData;
  isUndone: boolean;
  undoneAt?: string;
}

/**
 * Helper to format readable display time
 */
export function formatActionDisplayTime(date: Date = new Date()): string {
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

/**
 * Get relative time description (e.g., "Just now", "2m ago", "1h ago")
 */
export function getRelativeTimeSpan(isoDateStr: string): string {
  try {
    const past = new Date(isoDateStr).getTime();
    const now = Date.now();
    const diffSeconds = Math.max(0, Math.floor((now - past) / 1000));

    if (diffSeconds < 45) return 'Just now';
    if (diffSeconds < 90) return '1m ago';
    if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;
    if (diffSeconds < 86400) return `${Math.floor(diffSeconds / 3600)}h ago`;
    return `${Math.floor(diffSeconds / 86400)}d ago`;
  } catch {
    return 'Recent';
  }
}

/**
 * Fetch all stored recent actions from localStorage
 */
export function getStoredRecentActions(): RecentAction[] {
  try {
    const raw = localStorage.getItem(RECENT_BULK_ACTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch (err) {
    console.error('Error parsing stored recent actions:', err);
  }
  return [];
}

/**
 * Save updated list to localStorage and broadcast real-time event
 */
function persistRecentActions(actions: RecentAction[]): void {
  try {
    const trimmed = actions.slice(0, MAX_HISTORY_STORED);
    localStorage.setItem(RECENT_BULK_ACTIONS_KEY, JSON.stringify(trimmed));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('recent_bulk_actions_updated', { detail: { actions: trimmed } }));
    }
  } catch (err) {
    console.error('Error persisting recent actions:', err);
  }
}

/**
 * Get only the undoable actions (up to the last 3 non-undone operations)
 */
export function getUndoableRecentActions(): RecentAction[] {
  const all = getStoredRecentActions();
  return all.filter((a) => !a.isUndone).slice(0, MAX_UNDOABLE_COUNT);
}

/**
 * Check if a specific action is within the last 3 undoable actions window
 */
export function isActionUndoable(actionId: string): boolean {
  const undoable = getUndoableRecentActions();
  return undoable.some((a) => a.id === actionId);
}

/**
 * Record a new bulk operation into Recent Actions history
 */
export function recordRecentBulkAction(params: {
  actionType: BulkActionCategory;
  title: string;
  description: string;
  affectedCount: number;
  totalAmount?: number;
  itemSummaries?: RecentActionItemSummary[];
  snapshotData: AppStateSnapshotData;
}): RecentAction {
  const now = new Date();
  const actionId = `action_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const snapshotId = `snap_${actionId}`;

  // Also record into standard Auto-Saved Snapshots for dual redundancy
  saveAutoSnapshot(`Auto-saved before: ${params.title}`, params.snapshotData);

  const newAction: RecentAction = {
    id: actionId,
    actionType: params.actionType,
    title: params.title,
    description: params.description,
    timestamp: now.toISOString(),
    displayTime: formatActionDisplayTime(now),
    affectedCount: params.affectedCount,
    totalAmount: params.totalAmount,
    itemSummaries: params.itemSummaries || [],
    snapshotId,
    snapshotData: params.snapshotData,
    isUndone: false,
  };

  const existing = getStoredRecentActions();
  const updated = [newAction, ...existing];
  persistRecentActions(updated);

  // Dispatch toast notification trigger
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('bulk_action_toast_notify', {
        detail: { action: newAction },
      })
    );
  }

  return newAction;
}

/**
 * Mark an action as Undone
 */
export function markRecentActionAsUndone(actionId: string): RecentAction | null {
  const all = getStoredRecentActions();
  const idx = all.findIndex((a) => a.id === actionId);
  if (idx === -1) return null;

  all[idx].isUndone = true;
  all[idx].undoneAt = new Date().toISOString();
  persistRecentActions(all);
  return all[idx];
}

/**
 * Clear recent actions history
 */
export function clearRecentActionsHistory(): void {
  try {
    localStorage.removeItem(RECENT_BULK_ACTIONS_KEY);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('recent_bulk_actions_updated', { detail: { actions: [] } }));
    }
  } catch (err) {
    console.error('Error clearing recent actions history:', err);
  }
}
