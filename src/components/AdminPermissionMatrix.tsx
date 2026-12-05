import React, { useState, useEffect } from 'react';
import {
  Shield,
  Bot,
  Users,
  Check,
  RotateCcw,
  Save,
  Lock,
  Eye,
  Edit3,
  Ban,
  Trash2,
  Download,
  CheckCircle2,
  Sparkles,
  Layers,
} from 'lucide-react';
import {
  UserRole,
  ALL_APP_MODULES,
  AppPermissionModule,
  PermissionLevel,
  getAllRoles,
  saveAllRoles,
  getActiveRoleId,
  setActiveRoleId,
  DEFAULT_ROLES,
} from '../utils/rbacEngine';
import { recordAuditLog } from '../utils/auditLogger';

interface AdminPermissionMatrixProps {
  onRequireAdminLock: (actionTitle: string, onAuthorized: () => void) => void;
  showNotice: (msg: string) => void;
}

export const AdminPermissionMatrix: React.FC<AdminPermissionMatrixProps> = ({
  onRequireAdminLock,
  showNotice,
}) => {
  const [roles, setRoles] = useState<UserRole[]>(getAllRoles());
  const [selectedRoleId, setSelectedRoleId] = useState<string>(getActiveRoleId());
  const [currentActiveRole, setCurrentActiveRole] = useState<string>(getActiveRoleId());
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  useEffect(() => {
    const loadedRoles = getAllRoles();
    setRoles(loadedRoles);
    const activeId = getActiveRoleId();
    setSelectedRoleId(activeId);
    setCurrentActiveRole(activeId);
  }, []);

  const currentRole = roles.find((r) => r.id === selectedRoleId) || roles[0];

  // Update a single module's access level (Read/Write/Restrict)
  const handleSetModuleAccessLevel = (module: AppPermissionModule, level: 'read' | 'write' | 'none') => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id === selectedRoleId) {
          const currentPerm = r.permissions[module] || { level: 'none', allowDelete: false, allowExport: false };
          const mappedLevel: PermissionLevel = level === 'write' ? (r.id === 'super_admin' ? 'full' : 'write') : level;
          return {
            ...r,
            permissions: {
              ...r.permissions,
              [module]: {
                ...currentPerm,
                level: mappedLevel,
                // If restricted, disable delete and export automatically
                allowDelete: level === 'none' ? false : (level === 'read' ? false : currentPerm.allowDelete),
                allowExport: level === 'none' ? false : currentPerm.allowExport,
              },
            },
          };
        }
        return r;
      })
    );
    setHasUnsavedChanges(true);
  };

  // Toggle allowDelete or allowExport flag
  const handleToggleFlag = (module: AppPermissionModule, flag: 'allowDelete' | 'allowExport') => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id === selectedRoleId) {
          const currentPerm = r.permissions[module] || { level: 'none', allowDelete: false, allowExport: false };
          return {
            ...r,
            permissions: {
              ...r.permissions,
              [module]: {
                ...currentPerm,
                [flag]: !currentPerm[flag],
              },
            },
          };
        }
        return r;
      })
    );
    setHasUnsavedChanges(true);
  };

  // Bulk Grants for current selected role
  const handleBulkSetLevel = (targetLevel: 'write' | 'read' | 'none') => {
    setRoles((prev) =>
      prev.map((r) => {
        if (r.id === selectedRoleId) {
          const updatedPermissions: any = {};
          ALL_APP_MODULES.forEach((mod) => {
            const mappedLevel: PermissionLevel = targetLevel === 'write' ? (r.id === 'super_admin' ? 'full' : 'write') : targetLevel;
            updatedPermissions[mod.id] = {
              level: mappedLevel,
              allowDelete: targetLevel === 'write',
              allowExport: targetLevel !== 'none',
            };
          });
          return {
            ...r,
            permissions: updatedPermissions,
          };
        }
        return r;
      })
    );
    setHasUnsavedChanges(true);
    showNotice(`Updated all modules to ${targetLevel.toUpperCase()} for ${currentRole.name}. Click 'Save Permission Matrix' to persist.`);
  };

  // Save all roles to `jainam_rbac_config`
  const handleSavePermissionMatrix = () => {
    saveAllRoles(roles);
    setHasUnsavedChanges(false);
    recordAuditLog(
      'ROLE_PERMISSIONS_UPDATED',
      'RBAC',
      `Permission Matrix configuration saved to jainam_rbac_config for ${roles.length} roles.`,
      selectedRoleId,
      { selectedRoleId, rolesCount: roles.length },
      'Super Admin',
      'warning'
    );
    showNotice('Permission Matrix successfully saved to jainam_rbac_config in local storage!');
  };

  // Role Simulation Switcher
  const handleActivateRoleSimulation = (roleId: string) => {
    setActiveRoleId(roleId);
    setCurrentActiveRole(roleId);
    recordAuditLog(
      'ROLE_PERMISSIONS_UPDATED',
      'RBAC',
      `Simulated active user session role switched to: ${roleId}`,
      roleId,
      { roleId },
      'Super Admin',
      'info'
    );
    showNotice(`Active ERP session role switched to ${roleId}. Interface access updated!`);
  };

  // Reset to default roles
  const handleResetToDefaults = () => {
    onRequireAdminLock('Reset RBAC Matrix to System Factory Defaults', () => {
      setRoles(DEFAULT_ROLES);
      saveAllRoles(DEFAULT_ROLES);
      setHasUnsavedChanges(false);
      showNotice('Reset all role permissions to system factory defaults.');
    });
  };

  // Categories list for filter
  const categories = ['all', ...Array.from(new Set(ALL_APP_MODULES.map((m) => m.category)))];

  const filteredModules = ALL_APP_MODULES.filter((m) => {
    if (selectedCategory === 'all') return true;
    return m.category === selectedCategory;
  });

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-4 bg-gradient-to-r from-purple-50 via-indigo-50 to-purple-50 border border-purple-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div>
          <h4 className="font-extrabold text-sm text-purple-950 flex items-center gap-2">
            <Shield className="w-4 h-4 text-purple-600" />
            <span>Interactive Visual Permission Matrix (`jainam_rbac_config`)</span>
          </h4>
          <p className="text-xs text-purple-900/80 mt-0.5">
            Toggle granular access levels (Read / Write / Restrict) and capabilities across all 15 ERP modules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleResetToDefaults}
            className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl border border-slate-300 transition-colors cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={handleSavePermissionMatrix}
            className={`px-4 py-1.5 text-xs font-extrabold rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 ${
              hasUnsavedChanges
                ? 'bg-purple-600 hover:bg-purple-700 text-white animate-pulse'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{hasUnsavedChanges ? 'Save Matrix (Unsaved Changes)' : 'Save Permission Matrix'}</span>
          </button>
        </div>
      </div>

      {/* Role Selection Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {roles.map((r) => {
          const isCurrentActive = currentActiveRole === r.id;
          const isSelected = selectedRoleId === r.id;

          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedRoleId(r.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap border ${
                isSelected
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {r.type === 'ai_worker' ? <Bot className="w-3.5 h-3.5 text-amber-400" /> : <Users className="w-3.5 h-3.5" />}
              <span>{r.name}</span>
              {isCurrentActive && (
                <span className="px-1.5 py-0.2 bg-emerald-500 text-white text-[9px] font-black rounded-full">
                  ACTIVE
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Role Summary Bar & Quick Batch Controls */}
      {currentRole && (
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm text-slate-900">{currentRole.name}</span>
              <span className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full border ${currentRole.badgeColor}`}>
                {currentRole.type === 'ai_worker' ? 'AUTONOMOUS AI WORKER' : 'HUMAN OPERATOR'}
              </span>
            </div>
            <p className="text-xs text-slate-600">{currentRole.description}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Quick Bulk Access Grants */}
            <div className="flex items-center bg-white border border-slate-200 p-0.5 rounded-xl text-[11px] font-bold">
              <button
                type="button"
                onClick={() => handleBulkSetLevel('write')}
                className="px-2.5 py-1 text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                title="Grant full write to all modules"
              >
                All Write
              </button>
              <button
                type="button"
                onClick={() => handleBulkSetLevel('read')}
                className="px-2.5 py-1 text-amber-700 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                title="Set read-only to all modules"
              >
                All Read
              </button>
              <button
                type="button"
                onClick={() => handleBulkSetLevel('none')}
                className="px-2.5 py-1 text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="Restrict all modules"
              >
                Restrict All
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleActivateRoleSimulation(currentRole.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer ${
                currentActiveRole === currentRole.id
                  ? 'bg-emerald-600 text-white cursor-default'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{currentActiveRole === currentRole.id ? 'Currently Active' : 'Simulate Role'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Category Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto text-xs font-bold text-slate-600 pb-1">
        <span className="text-[11px] text-slate-400 font-extrabold uppercase mr-1">Filter:</span>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer capitalize ${
              selectedCategory === cat
                ? 'bg-stone-800 text-stone-100 font-extrabold'
                : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Visual Permission Matrix Table */}
      {currentRole && (
        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="p-3 w-1/3">Module & Business Category</th>
                  <th className="p-3 text-center w-5/12">Access Level (Read / Write / Restrict)</th>
                  <th className="p-3 text-center">Allow Delete</th>
                  <th className="p-3 text-center">Allow Export</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {filteredModules.map((mod) => {
                  const perm = currentRole.permissions[mod.id] || {
                    level: 'none',
                    allowDelete: false,
                    allowExport: false,
                  };

                  const isRead = perm.level === 'read';
                  const isWrite = perm.level === 'write' || perm.level === 'full';
                  const isRestrict = perm.level === 'none';

                  return (
                    <tr key={mod.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Module & Category */}
                      <td className="p-3">
                        <div className="font-extrabold text-slate-900">{mod.label}</div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-slate-500 font-mono bg-slate-100 px-1.5 py-0.2 rounded">
                            {mod.category}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">id: {mod.id}</span>
                        </div>
                      </td>

                      {/* Visual Access Level Segmented Toggles */}
                      <td className="p-3">
                        <div className="flex items-center justify-center p-1 bg-slate-100 rounded-xl border border-slate-200 max-w-[280px] mx-auto gap-1">
                          {/* Read Toggle */}
                          <button
                            type="button"
                            onClick={() => handleSetModuleAccessLevel(mod.id, 'read')}
                            className={`flex-1 py-1 px-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              isRead
                                ? 'bg-amber-500 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-amber-800 hover:bg-amber-50/80'
                            }`}
                          >
                            <Eye className="w-3 h-3" />
                            <span>Read</span>
                          </button>

                          {/* Write Toggle */}
                          <button
                            type="button"
                            onClick={() => handleSetModuleAccessLevel(mod.id, 'write')}
                            className={`flex-1 py-1 px-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              isWrite
                                ? 'bg-indigo-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-indigo-800 hover:bg-indigo-50/80'
                            }`}
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Write</span>
                          </button>

                          {/* Restrict Toggle */}
                          <button
                            type="button"
                            onClick={() => handleSetModuleAccessLevel(mod.id, 'none')}
                            className={`flex-1 py-1 px-2 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              isRestrict
                                ? 'bg-rose-600 text-white shadow-2xs'
                                : 'text-slate-600 hover:text-rose-800 hover:bg-rose-50/80'
                            }`}
                          >
                            <Ban className="w-3 h-3" />
                            <span>Restrict</span>
                          </button>
                        </div>
                      </td>

                      {/* Allow Delete Toggle */}
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          disabled={isRestrict || isRead}
                          onClick={() => handleToggleFlag(mod.id, 'allowDelete')}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer inline-flex items-center justify-center ${
                            perm.allowDelete && !isRestrict && !isRead
                              ? 'bg-rose-50 text-rose-700 border-rose-300'
                              : 'bg-slate-50 text-slate-400 border-slate-200 opacity-60'
                          } disabled:opacity-30 disabled:cursor-not-allowed`}
                          title={isRead ? 'Delete disabled in Read-Only mode' : 'Toggle Delete permission'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>

                      {/* Allow Export Toggle */}
                      <td className="p-3 text-center">
                        <button
                          type="button"
                          disabled={isRestrict}
                          onClick={() => handleToggleFlag(mod.id, 'allowExport')}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer inline-flex items-center justify-center ${
                            perm.allowExport && !isRestrict
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : 'bg-slate-50 text-slate-400 border-slate-200 opacity-60'
                          } disabled:opacity-30 disabled:cursor-not-allowed`}
                          title={isRestrict ? 'Export disabled in Restricted mode' : 'Toggle Export permission'}
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
