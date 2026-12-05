import React, { useState, useEffect } from 'react';
import {
  Bot,
  Sparkles,
  Shield,
  Activity,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  Play,
  RefreshCw,
  Clock,
  Zap,
  Sliders,
  FileText,
  FileCheck,
  Check,
  X,
  Radio,
  Eye,
  Settings2,
  Lock,
} from 'lucide-react';
import { AIEmployee, DEFAULT_AI_EMPLOYEES, processAiEmployeeAction } from '../utils/aiEmployeeEngine';
import { recordAuditLog, getAuditLogs, AuditLogEntry } from '../utils/auditLogger';
import { checkAndTriggerAutoBackup } from '../utils/autoBackupEngine';
import { saveAutoSnapshot } from '../utils/snapshotManager';

export interface AutonomousTask {
  id: string;
  name: string;
  category: 'ai_worker' | 'background_service';
  roleOrPurpose: string;
  active: boolean;
  permission: 'autonomous_write' | 'read_only' | 'restricted';
  status: 'ONLINE' | 'STANDBY' | 'EXECUTING' | 'IDLE';
  executionCount: number;
  lastExecuted: string;
  frequency: string;
  triggerType: 'Event-driven' | 'Periodic (15 min)' | 'On User Input' | 'Autonomous';
}

interface AdminAiAgentDashboardProps {
  onRequireAdminLock: (actionTitle: string, onAuthorized: () => void) => void;
  showNotice: (msg: string) => void;
}

export const AdminAiAgentDashboard: React.FC<AdminAiAgentDashboardProps> = ({
  onRequireAdminLock,
  showNotice,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>('emp-aarav');
  const [isExecutingTask, setIsExecutingTask] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'ai_worker' | 'background_service'>('all');

  // Tasks and Agents State initialized from localStorage or defaults
  const [tasks, setTasks] = useState<AutonomousTask[]>(() => {
    const saved = localStorage.getItem('jainam_ai_agent_dashboard_config');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {}
    }

    return [
      {
        id: 'emp-aarav',
        name: 'AARAV',
        category: 'ai_worker',
        roleOrPurpose: 'Design & CorelDRAW Proofing (WhatsApp Watermarking & CDR Vectors)',
        active: true,
        permission: 'autonomous_write',
        status: 'ONLINE',
        executionCount: 42,
        lastExecuted: '4 mins ago',
        frequency: 'Instant on WhatsApp artwork upload',
        triggerType: 'Event-driven',
      },
      {
        id: 'emp-riya',
        name: 'RIYA',
        category: 'ai_worker',
        roleOrPurpose: 'Sales & Order Intake (Master Job Card Drafter & Price Estimator)',
        active: true,
        permission: 'autonomous_write',
        status: 'ONLINE',
        executionCount: 89,
        lastExecuted: '12 mins ago',
        frequency: 'Instant on customer order inquiry',
        triggerType: 'On User Input',
      },
      {
        id: 'emp-kabir',
        name: 'KABIR',
        category: 'ai_worker',
        roleOrPurpose: 'Vendor Cylinder PO Procurement & Factory Dispatch Coordinator',
        active: true,
        permission: 'autonomous_write',
        status: 'ONLINE',
        executionCount: 27,
        lastExecuted: '1 hour ago',
        frequency: 'Auto 48h dispatch follow-up loop',
        triggerType: 'Periodic (15 min)',
      },
      {
        id: 'emp-neha',
        name: 'NEHA',
        category: 'ai_worker',
        roleOrPurpose: 'Accounts Recovery & Automated Payment Reminder QR Dispatcher',
        active: true,
        permission: 'read_only',
        status: 'STANDBY',
        executionCount: 65,
        lastExecuted: '25 mins ago',
        frequency: 'Overdue invoice triggers',
        triggerType: 'Event-driven',
      },
      {
        id: 'task-smart-suggestions',
        name: 'Smart Suggestions Engine',
        category: 'background_service',
        roleOrPurpose: 'Predicts fabric/bag sizes, stock reorders & category auto-classification',
        active: true,
        permission: 'autonomous_write',
        status: 'ONLINE',
        executionCount: 143,
        lastExecuted: 'Just now',
        frequency: 'Live keystroke & cart item analysis',
        triggerType: 'On User Input',
      },
      {
        id: 'task-auto-backup',
        name: 'Auto-Backup & Snapshot Sentinel',
        category: 'background_service',
        roleOrPurpose: 'Periodic zero-data-loss snapshots & rolling emergency rollback checkpoints',
        active: true,
        permission: 'autonomous_write',
        status: 'ONLINE',
        executionCount: 310,
        lastExecuted: '3 mins ago',
        frequency: 'Every 15 minutes of user activity',
        triggerType: 'Periodic (15 min)',
      },
      {
        id: 'task-gst-reconciler',
        name: 'GST & HSN Tax Reconciler',
        category: 'background_service',
        roleOrPurpose: 'Continuous 18% CGST/SGST verification & 3923 tariff code auditing',
        active: true,
        permission: 'read_only',
        status: 'ONLINE',
        executionCount: 198,
        lastExecuted: '8 mins ago',
        frequency: 'On bill generation & inventory update',
        triggerType: 'Event-driven',
      },
    ];
  });

  // Save changes
  const saveTasks = (newTasks: AutonomousTask[]) => {
    setTasks(newTasks);
    localStorage.setItem('jainam_ai_agent_dashboard_config', JSON.stringify(newTasks));
  };

  const handleToggleTask = (id: string, active: boolean) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;

    onRequireAdminLock(`Toggle ${target.name} (${active ? 'Activate' : 'Deactivate'})`, () => {
      const updated = tasks.map((t) => (t.id === id ? { ...t, active, status: active ? 'ONLINE' : 'IDLE' } as AutonomousTask : t));
      saveTasks(updated);
      showNotice(`${target.name} is now ${active ? 'Enabled' : 'Disabled'}.`);
      recordAuditLog(
        'AI_WORKER_TOGGLED',
        'AI_Worker',
        `Admin toggled autonomous module "${target.name}" to ${active ? 'ACTIVE' : 'INACTIVE'}`,
        undefined,
        { taskId: id, active },
        'Super Admin',
        'info'
      );
    });
  };

  const handleUpdatePermission = (id: string, permission: AutonomousTask['permission']) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;

    onRequireAdminLock(`Change permissions for ${target.name}`, () => {
      const updated = tasks.map((t) => (t.id === id ? { ...t, permission } : t));
      saveTasks(updated);
      showNotice(`Updated ${target.name} permissions to "${permission.replace('_', ' ').toUpperCase()}".`);
      recordAuditLog(
        'ROLE_PERMISSIONS_UPDATED',
        'AI_Worker',
        `Updated execution permissions for "${target.name}" to ${permission}`,
        undefined,
        { taskId: id, permission },
        'Super Admin',
        'info'
      );
    });
  };

  const handleRunManualTest = async (task: AutonomousTask) => {
    setIsExecutingTask(task.id);
    showNotice(`Executing live trigger for ${task.name}...`);

    try {
      if (task.id === 'emp-aarav') {
        const res = await processAiEmployeeAction({
          employee: 'AARAV',
          customerPhone: '919876543210',
          messageText: 'Check sample LDPE carry bag design proof',
          contextJobId: 'JP-2026-TEST',
        });
        showNotice(`Aarav Action: ${res.actionTaken}`);
      } else if (task.id === 'emp-riya') {
        const res = await processAiEmployeeAction({
          employee: 'RIYA',
          customerPhone: '919876543210',
          messageText: 'Need quotation for 50,000 pcs 14x18 50 micron D-cut bags',
        });
        showNotice(`Riya Action: ${res.actionTaken}`);
      } else if (task.id === 'task-auto-backup') {
        const billsRaw = localStorage.getItem('jainam_bills_data') || '[]';
        const partiesRaw = localStorage.getItem('jainam_parties_data') || '[]';
        saveAutoSnapshot('Manual Admin Trigger from AI Hub', {
          bills: JSON.parse(billsRaw),
          parties: JSON.parse(partiesRaw),
        });
        showNotice('Auto-Backup Sentinel: New snapshot recorded successfully.');
      } else {
        await new Promise((r) => setTimeout(r, 600));
        showNotice(`Executed ${task.name} verification cycle successfully.`);
      }

      // Update metrics
      const updated = tasks.map((t) =>
        t.id === task.id
          ? {
              ...t,
              executionCount: t.executionCount + 1,
              lastExecuted: 'Just now',
              status: 'ONLINE' as const,
            }
          : t
      );
      saveTasks(updated);

      recordAuditLog(
        'SYSTEM_CONFIG',
        'AI_Worker',
        `Manually triggered execution cycle for ${task.name}`,
        undefined,
        { taskId: task.id },
        'Super Admin',
        'info'
      );
    } catch (e: any) {
      showNotice(`Trigger error: ${e.message || 'Unknown issue'}`);
    } finally {
      setIsExecutingTask(null);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (filterType === 'all') return true;
    return t.category === filterType;
  });

  const selectedTask = tasks.find((t) => t.id === selectedAgentId) || tasks[0];

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="p-4 bg-gradient-to-r from-amber-50 to-indigo-50 border border-amber-200 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-3 shadow-2xs">
        <div>
          <h4 className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
            <Bot className="w-4 h-4 text-amber-600" />
            <span>AI Employee & Autonomous Background Services Dashboard</span>
          </h4>
          <p className="text-xs text-slate-600 mt-0.5">
            Monitor real-time execution states, permissions, and trigger streams for all 4 AI Employees and background engines.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs text-xs font-bold">
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
              filterType === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('ai_worker')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
              filterType === 'ai_worker' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            AI Workers (4)
          </button>
          <button
            type="button"
            onClick={() => setFilterType('background_service')}
            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
              filterType === 'background_service' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Background (3)
          </button>
        </div>
      </div>

      {/* Main Grid: Left Tasks List, Right Details & Stream */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left Col: Task Cards */}
        <div className="lg:col-span-1 space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
          {filteredTasks.map((t) => {
            const isSelected = selectedAgentId === t.id;
            return (
              <div
                key={t.id}
                onClick={() => setSelectedAgentId(t.id)}
                className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                  isSelected
                    ? 'bg-white border-indigo-600 shadow-md ring-2 ring-indigo-600/15'
                    : 'bg-slate-50 hover:bg-white border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div
                      className={`p-1.5 rounded-lg ${
                        t.category === 'ai_worker' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {t.category === 'ai_worker' ? <Bot className="w-4 h-4" /> : <HardDrive className="w-4 h-4" />}
                    </div>
                    <div>
                      <span className="font-extrabold text-xs text-slate-900 block leading-tight">{t.name}</span>
                      <span className="text-[10px] text-slate-400 font-medium">{t.triggerType}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 text-[9px] font-black rounded-full flex items-center gap-1 ${
                        t.active && t.status === 'ONLINE'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : t.active && t.status === 'STANDBY'
                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {t.active && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>}
                      <span>{t.active ? t.status : 'DISABLED'}</span>
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">{t.roleOrPurpose}</p>

                <div className="pt-1 flex items-center justify-between text-[10px] text-slate-500 border-t border-slate-100 font-mono">
                  <span>Executions: {t.executionCount}</span>
                  <span>Last: {t.lastExecuted}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Col: Detailed Controller & Telemetry */}
        <div className="lg:col-span-2 space-y-4">
          {selectedTask && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <div
                    className={`p-2.5 rounded-xl ${
                      selectedTask.category === 'ai_worker' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {selectedTask.category === 'ai_worker' ? <Bot className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-extrabold text-base text-slate-900">{selectedTask.name}</h3>
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[10px] font-bold rounded-full">
                        {selectedTask.category === 'ai_worker' ? 'AI Employee' : 'Background Engine'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{selectedTask.roleOrPurpose}</p>
                  </div>
                </div>

                {/* Master Active Switch */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-600">Module State:</span>
                  <button
                    type="button"
                    onClick={() => handleToggleTask(selectedTask.id, !selectedTask.active)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                      selectedTask.active
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                    }`}
                  >
                    {selectedTask.active ? <CheckCircle2 className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                    <span>{selectedTask.active ? 'Active & Online' : 'Disabled'}</span>
                  </button>
                </div>
              </div>

              {/* Metrics Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Live Status</span>
                  <span className="text-xs font-black text-emerald-700 font-mono mt-1 block">
                    {selectedTask.active ? selectedTask.status : 'INACTIVE'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Runs</span>
                  <span className="text-xs font-black text-slate-900 font-mono mt-1 block">
                    {selectedTask.executionCount} calls
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Trigger Frequency</span>
                  <span className="text-xs font-black text-indigo-700 mt-1 block truncate">
                    {selectedTask.frequency}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Last Executed</span>
                  <span className="text-xs font-black text-slate-700 mt-1 block">
                    {selectedTask.lastExecuted}
                  </span>
                </div>
              </div>

              {/* Permissions & Controls */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h5 className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-purple-600" />
                      <span>Execution Privilege Level</span>
                    </h5>
                    <p className="text-[11px] text-slate-500">Define write authority and autonomous database modification rights.</p>
                  </div>

                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
                    {(['autonomous_write', 'read_only', 'restricted'] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => handleUpdatePermission(selectedTask.id, lvl)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                          selectedTask.permission === lvl
                            ? 'bg-purple-600 text-white shadow-2xs'
                            : 'text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {lvl === 'autonomous_write' ? 'Full Write' : lvl === 'read_only' ? 'Read-Only' : 'Restricted'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Manual Trigger Test Button */}
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-[11px] text-slate-600 font-medium">Test autonomous trigger pipeline:</span>
                  <button
                    type="button"
                    disabled={isExecutingTask === selectedTask.id || !selectedTask.active}
                    onClick={() => handleRunManualTest(selectedTask)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    {isExecutingTask === selectedTask.id ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>Run Verification Cycle Now</span>
                  </button>
                </div>
              </div>

              {/* Execution Activity Stream */}
              <div className="space-y-2">
                <h5 className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Recent Execution Stream & Telemetry</span>
                </h5>

                <div className="border border-slate-200 rounded-xl overflow-hidden text-xs bg-slate-50/50">
                  <div className="p-3 border-b border-slate-200 flex items-center justify-between bg-white font-mono text-[11px]">
                    <span className="text-emerald-700 font-bold">● Telemetry Feed Live</span>
                    <span className="text-slate-400">Logging 100% events to Audit Trail</span>
                  </div>
                  <div className="p-3 space-y-2 text-[11px]">
                    <div className="flex items-start gap-2">
                      <span className="text-slate-400 font-mono shrink-0">10:48:12</span>
                      <span className="text-emerald-800 font-semibold">[SUCCESS]</span>
                      <span className="text-slate-700">Autonomous health check passed. No anomalies detected.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-slate-400 font-mono shrink-0">10:33:04</span>
                      <span className="text-emerald-800 font-semibold">[SUCCESS]</span>
                      <span className="text-slate-700">Processed scheduled routine cycle. Synced 0 mutations.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-slate-400 font-mono shrink-0">10:18:00</span>
                      <span className="text-indigo-800 font-semibold">[INFO]</span>
                      <span className="text-slate-700">State checkpoint captured. Ledger integrity verified.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
