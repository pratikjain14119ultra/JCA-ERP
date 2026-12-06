/**
 * RBAC (Role-Based Access Control) & AI Employee Permission Engine
 * Manages user roles, AI worker capabilities, and tab/module access permissions.
 */

export type AppPermissionModule =
  | 'dashboard'
  | 'bills'
  | 'parties'
  | 'customer-ledger'
  | 'manufacturer-ledger'
  | 'inventory'
  | 'artworks'
  | 'bank-reconciliation'
  | 'bank-importer'
  | 'expenses-ca'
  | 'challans'
  | 'notes'
  | 'recurring'
  | 'non-gst-vault'
  | 'admin-hub';

export type PermissionLevel = 'none' | 'read' | 'write' | 'full';

export interface ModulePermission {
  module: AppPermissionModule;
  label: string;
  level: PermissionLevel;
  allowDelete: boolean;
  allowExport: boolean;
}

export interface UserRole {
  id: string;
  name: string;
  type: 'human' | 'ai_worker';
  description: string;
  badgeColor: string;
  permissions: Record<AppPermissionModule, {
    level: PermissionLevel;
    allowDelete: boolean;
    allowExport: boolean;
  }>;
}

export const ALL_APP_MODULES: { id: AppPermissionModule; label: string; category: string }[] = [
  { id: 'dashboard', label: 'Executive Dashboard & Analytics', category: 'General' },
  { id: 'bills', label: 'Invoicing & Bills Register', category: 'Sales & Billing' },
  { id: 'parties', label: 'Party Directory & KYC', category: 'Sales & Billing' },
  { id: 'customer-ledger', label: 'Customer Payment Ledgers', category: 'Accounts' },
  { id: 'manufacturer-ledger', label: 'Manufacturer & Vendor Ledgers', category: 'Accounts' },
  { id: 'inventory', label: 'Raw Materials & Bag Stock Inventory', category: 'Production' },
  { id: 'artworks', label: 'Artwork & CDR File Archive', category: 'Production' },
  { id: 'bank-reconciliation', label: 'Bank Statement Reconciliation', category: 'Accounts' },
  { id: 'bank-importer', label: 'Bank CSV Statement Importer', category: 'Accounts' },
  { id: 'expenses-ca', label: 'CA Expenses & GSTR Reports', category: 'Compliance' },
  { id: 'challans', label: 'Delivery Challans Hub', category: 'Dispatch' },
  { id: 'notes', label: 'Credit & Debit Notes', category: 'Sales & Billing' },
  { id: 'recurring', label: 'Recurring Contracts & AMC', category: 'Sales & Billing' },
  { id: 'non-gst-vault', label: 'Stealth Non-GST Cash Vault', category: 'Security' },
  { id: 'admin-hub', label: 'Master Admin Control & AI Orchestrator', category: 'System' },
];

export const DEFAULT_ROLES: UserRole[] = [
  {
    id: 'super_admin',
    name: 'Super Administrator',
    type: 'human',
    description: 'Unrestricted master access to all system features, database controls, encryption vaults, and governance flags.',
    badgeColor: 'bg-rose-100 text-rose-800 border-rose-300',
    permissions: {
      dashboard: { level: 'full', allowDelete: true, allowExport: true },
      bills: { level: 'full', allowDelete: true, allowExport: true },
      parties: { level: 'full', allowDelete: true, allowExport: true },
      'customer-ledger': { level: 'full', allowDelete: true, allowExport: true },
      'manufacturer-ledger': { level: 'full', allowDelete: true, allowExport: true },
      inventory: { level: 'full', allowDelete: true, allowExport: true },
      artworks: { level: 'full', allowDelete: true, allowExport: true },
      'bank-reconciliation': { level: 'full', allowDelete: true, allowExport: true },
      'bank-importer': { level: 'full', allowDelete: true, allowExport: true },
      'expenses-ca': { level: 'full', allowDelete: true, allowExport: true },
      challans: { level: 'full', allowDelete: true, allowExport: true },
      notes: { level: 'full', allowDelete: true, allowExport: true },
      recurring: { level: 'full', allowDelete: true, allowExport: true },
      'non-gst-vault': { level: 'full', allowDelete: true, allowExport: true },
      'admin-hub': { level: 'full', allowDelete: true, allowExport: true },
    },
  },
  {
    id: 'sales_manager',
    name: 'Sales & Billing Manager',
    type: 'human',
    description: 'Generates GST invoices, manages customer accounts, delivery challans, and price calculations.',
    badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    permissions: {
      dashboard: { level: 'read', allowDelete: false, allowExport: true },
      bills: { level: 'write', allowDelete: false, allowExport: true },
      parties: { level: 'write', allowDelete: false, allowExport: true },
      'customer-ledger': { level: 'write', allowDelete: false, allowExport: true },
      'manufacturer-ledger': { level: 'read', allowDelete: false, allowExport: false },
      inventory: { level: 'read', allowDelete: false, allowExport: false },
      artworks: { level: 'read', allowDelete: false, allowExport: false },
      'bank-reconciliation': { level: 'none', allowDelete: false, allowExport: false },
      'bank-importer': { level: 'none', allowDelete: false, allowExport: false },
      'expenses-ca': { level: 'none', allowDelete: false, allowExport: false },
      challans: { level: 'write', allowDelete: false, allowExport: true },
      notes: { level: 'write', allowDelete: false, allowExport: true },
      recurring: { level: 'write', allowDelete: false, allowExport: true },
      'non-gst-vault': { level: 'none', allowDelete: false, allowExport: false },
      'admin-hub': { level: 'none', allowDelete: false, allowExport: false },
    },
  },
  {
    id: 'production_supervisor',
    name: 'Production & Plant Supervisor',
    type: 'human',
    description: 'Controls raw materials inventory, bag stock movements, CDR artwork files, and printing jobs.',
    badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
    permissions: {
      dashboard: { level: 'read', allowDelete: false, allowExport: false },
      bills: { level: 'read', allowDelete: false, allowExport: false },
      parties: { level: 'read', allowDelete: false, allowExport: false },
      'customer-ledger': { level: 'none', allowDelete: false, allowExport: false },
      'manufacturer-ledger': { level: 'read', allowDelete: false, allowExport: false },
      inventory: { level: 'full', allowDelete: true, allowExport: true },
      artworks: { level: 'full', allowDelete: true, allowExport: true },
      'bank-reconciliation': { level: 'none', allowDelete: false, allowExport: false },
      'bank-importer': { level: 'none', allowDelete: false, allowExport: false },
      'expenses-ca': { level: 'none', allowDelete: false, allowExport: false },
      challans: { level: 'write', allowDelete: false, allowExport: true },
      notes: { level: 'none', allowDelete: false, allowExport: false },
      recurring: { level: 'none', allowDelete: false, allowExport: false },
      'non-gst-vault': { level: 'none', allowDelete: false, allowExport: false },
      'admin-hub': { level: 'none', allowDelete: false, allowExport: false },
    },
  },
  {
    id: 'accountant_ca',
    name: 'Senior Accountant & CA Auditor',
    type: 'human',
    description: 'Handles financial compliance, bank reconciliation, expense audits, GSTR returns, and vendor ledgers.',
    badgeColor: 'bg-amber-100 text-amber-800 border-amber-300',
    permissions: {
      dashboard: { level: 'read', allowDelete: false, allowExport: true },
      bills: { level: 'read', allowDelete: false, allowExport: true },
      parties: { level: 'read', allowDelete: false, allowExport: true },
      'customer-ledger': { level: 'full', allowDelete: false, allowExport: true },
      'manufacturer-ledger': { level: 'full', allowDelete: false, allowExport: true },
      inventory: { level: 'read', allowDelete: false, allowExport: true },
      artworks: { level: 'none', allowDelete: false, allowExport: false },
      'bank-reconciliation': { level: 'full', allowDelete: true, allowExport: true },
      'bank-importer': { level: 'full', allowDelete: true, allowExport: true },
      'expenses-ca': { level: 'full', allowDelete: true, allowExport: true },
      challans: { level: 'read', allowDelete: false, allowExport: true },
      notes: { level: 'full', allowDelete: true, allowExport: true },
      recurring: { level: 'read', allowDelete: false, allowExport: true },
      'non-gst-vault': { level: 'none', allowDelete: false, allowExport: false },
      'admin-hub': { level: 'none', allowDelete: false, allowExport: false },
    },
  },
  {
    id: 'ai_aarav',
    name: 'AI Employee: AARAV',
    type: 'ai_worker',
    description: 'Autonomous Design Specialist: Reads & watermarks CDR artworks, verifies print dimension tolerances, and requests customer approvals.',
    badgeColor: 'bg-purple-100 text-purple-800 border-purple-300',
    permissions: {
      dashboard: { level: 'read', allowDelete: false, allowExport: false },
      bills: { level: 'read', allowDelete: false, allowExport: false },
      parties: { level: 'read', allowDelete: false, allowExport: false },
      'customer-ledger': { level: 'none', allowDelete: false, allowExport: false },
      'manufacturer-ledger': { level: 'none', allowDelete: false, allowExport: false },
      inventory: { level: 'read', allowDelete: false, allowExport: false },
      artworks: { level: 'full', allowDelete: false, allowExport: true },
      'bank-reconciliation': { level: 'none', allowDelete: false, allowExport: false },
      'bank-importer': { level: 'none', allowDelete: false, allowExport: false },
      'expenses-ca': { level: 'none', allowDelete: false, allowExport: false },
      challans: { level: 'none', allowDelete: false, allowExport: false },
      notes: { level: 'none', allowDelete: false, allowExport: false },
      recurring: { level: 'none', allowDelete: false, allowExport: false },
      'non-gst-vault': { level: 'none', allowDelete: false, allowExport: false },
      'admin-hub': { level: 'none', allowDelete: false, allowExport: false },
    },
  },
  {
    id: 'ai_riya',
    name: 'AI Employee: RIYA',
    type: 'ai_worker',
    description: 'Autonomous Sales Specialist: Performs instant polymer weight costing, generates quotation drafts, and handles CRM inquiries.',
    badgeColor: 'bg-teal-100 text-teal-800 border-teal-300',
    permissions: {
      dashboard: { level: 'read', allowDelete: false, allowExport: true },
      bills: { level: 'write', allowDelete: false, allowExport: true },
      parties: { level: 'write', allowDelete: false, allowExport: true },
      'customer-ledger': { level: 'read', allowDelete: false, allowExport: false },
      'manufacturer-ledger': { level: 'none', allowDelete: false, allowExport: false },
      inventory: { level: 'read', allowDelete: false, allowExport: false },
      artworks: { level: 'read', allowDelete: false, allowExport: false },
      'bank-reconciliation': { level: 'none', allowDelete: false, allowExport: false },
      'bank-importer': { level: 'none', allowDelete: false, allowExport: false },
      'expenses-ca': { level: 'none', allowDelete: false, allowExport: false },
      challans: { level: 'read', allowDelete: false, allowExport: false },
      notes: { level: 'read', allowDelete: false, allowExport: false },
      recurring: { level: 'write', allowDelete: false, allowExport: true },
      'non-gst-vault': { level: 'none', allowDelete: false, allowExport: false },
      'admin-hub': { level: 'none', allowDelete: false, allowExport: false },
    },
  },
  {
    id: 'ai_kabir',
    name: 'AI Employee: KABIR',
    type: 'ai_worker',
    description: 'Autonomous Procurement Specialist: Tracks LDPE/HDPE raw material costs, issues cylinder dye POs, and logs vendor delivery dates.',
    badgeColor: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    permissions: {
      dashboard: { level: 'read', allowDelete: false, allowExport: false },
      bills: { level: 'read', allowDelete: false, allowExport: false },
      parties: { level: 'read', allowDelete: false, allowExport: false },
      'customer-ledger': { level: 'none', allowDelete: false, allowExport: false },
      'manufacturer-ledger': { level: 'write', allowDelete: false, allowExport: true },
      inventory: { level: 'write', allowDelete: false, allowExport: true },
      artworks: { level: 'read', allowDelete: false, allowExport: false },
      'bank-reconciliation': { level: 'none', allowDelete: false, allowExport: false },
      'bank-importer': { level: 'none', allowDelete: false, allowExport: false },
      'expenses-ca': { level: 'read', allowDelete: false, allowExport: false },
      challans: { level: 'none', allowDelete: false, allowExport: false },
      notes: { level: 'none', allowDelete: false, allowExport: false },
      recurring: { level: 'none', allowDelete: false, allowExport: false },
      'non-gst-vault': { level: 'none', allowDelete: false, allowExport: false },
      'admin-hub': { level: 'none', allowDelete: false, allowExport: false },
    },
  },
  {
    id: 'ai_neha',
    name: 'AI Employee: NEHA',
    type: 'ai_worker',
    description: 'Autonomous Recovery Specialist: Automates payment reminders, generates dynamic UPI payment links, and reconciles bank deposits.',
    badgeColor: 'bg-pink-100 text-pink-800 border-pink-300',
    permissions: {
      dashboard: { level: 'read', allowDelete: false, allowExport: true },
      bills: { level: 'read', allowDelete: false, allowExport: true },
      parties: { level: 'read', allowDelete: false, allowExport: true },
      'customer-ledger': { level: 'write', allowDelete: false, allowExport: true },
      'manufacturer-ledger': { level: 'read', allowDelete: false, allowExport: false },
      inventory: { level: 'none', allowDelete: false, allowExport: false },
      artworks: { level: 'none', allowDelete: false, allowExport: false },
      'bank-reconciliation': { level: 'write', allowDelete: false, allowExport: true },
      'bank-importer': { level: 'write', allowDelete: false, allowExport: true },
      'expenses-ca': { level: 'read', allowDelete: false, allowExport: false },
      challans: { level: 'read', allowDelete: false, allowExport: false },
      notes: { level: 'read', allowDelete: false, allowExport: false },
      recurring: { level: 'read', allowDelete: false, allowExport: false },
      'non-gst-vault': { level: 'none', allowDelete: false, allowExport: false },
      'admin-hub': { level: 'none', allowDelete: false, allowExport: false },
    },
  },
];

const ROLES_STORAGE_KEY = 'jainam_rbac_config';
const LEGACY_ROLES_STORAGE_KEY = 'jainam_rbac_roles_v2';
const ACTIVE_ROLE_STORAGE_KEY = 'jainam_current_active_role_id';

/** Get all defined roles */
export function getAllRoles(): UserRole[] {
  if (typeof window === 'undefined') return DEFAULT_ROLES;
  try {
    let raw = localStorage.getItem(ROLES_STORAGE_KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_ROLES_STORAGE_KEY);
    }
    if (!raw) return DEFAULT_ROLES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_ROLES;
  } catch {
    return DEFAULT_ROLES;
  }
}

/** Save role definitions */
export function saveAllRoles(roles: UserRole[]): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = JSON.stringify(roles);
    localStorage.setItem(ROLES_STORAGE_KEY, serialized);
    localStorage.setItem(LEGACY_ROLES_STORAGE_KEY, serialized);
    window.dispatchEvent(new CustomEvent('rbac_roles_updated', { detail: { roles } }));
  } catch (err) {
    console.error('Failed saving RBAC roles:', err);
  }
}

/** Get currently active active role ID */
export function getActiveRoleId(): string {
  if (typeof window === 'undefined') return 'super_admin';
  return localStorage.getItem(ACTIVE_ROLE_STORAGE_KEY) || 'super_admin';
}

/** Set active role */
export function setActiveRoleId(roleId: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACTIVE_ROLE_STORAGE_KEY, roleId);
  window.dispatchEvent(new CustomEvent('rbac_role_changed', { detail: { roleId } }));
}

/** Map UI ActiveTab names to canonical RBAC permission keys */
const MODULE_PERMISSION_ALIASES: Record<string, AppPermissionModule> = {
  'client-ledgers': 'customer-ledger',
  'manufacturer-ledgers': 'manufacturer-ledger',
  followups: 'bills',
  'invoice-designer': 'bills',
  'sqlite-costing': 'bills',
  converter: 'dashboard',
  'offline-sync': 'dashboard',
};

/** Check if current role has permission for a specific module */
export function checkModulePermission(
  module: AppPermissionModule | string,
  requiredLevel: 'read' | 'write' | 'full' = 'read',
  roles: UserRole[] = getAllRoles()
): boolean {
  const rawModule = String(module);
  // Excel and Screenshot OCR batch importer is universally accessible without role checks
  if (rawModule === 'importer' || rawModule === 'bank-importer') {
    return true;
  }
  const activeId = getActiveRoleId();
  const currentRole = roles.find((r) => r.id === activeId) || roles[0];
  if (!currentRole) return true;

  // Super Admin always has unrestricted access across all valid modules
  if (currentRole.id === 'super_admin') {
    return true;
  }

  const canonicalModule = (MODULE_PERMISSION_ALIASES[rawModule] || rawModule) as AppPermissionModule;
  const perm = currentRole.permissions[canonicalModule];
  if (!perm) return false;

  if (requiredLevel === 'read') return perm.level !== 'none';
  if (requiredLevel === 'write') return perm.level === 'write' || perm.level === 'full';
  if (requiredLevel === 'full') return perm.level === 'full';
  return false;
}
