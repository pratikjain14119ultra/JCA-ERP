import React, { useState, useEffect, useRef } from 'react';
import { Database, AlertTriangle, CheckCircle2, ShieldCheck, Clock, ChevronRight, HardDriveDownload } from 'lucide-react';
import { getDataHealthStatus, DataHealthStatus as HealthStatusType } from '../utils/autoBackupEngine';

interface Props {
  onOpenBackupSettings: () => void;
}

export const DataHealthStatusIndicator: React.FC<Props> = ({ onOpenBackupSettings }) => {
  const [healthStatus, setHealthStatus] = useState<HealthStatusType>(() => getDataHealthStatus());
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Periodic refresh & focus event update
  useEffect(() => {
    const updateStatus = () => {
      setHealthStatus(getDataHealthStatus());
    };

    updateStatus();
    const interval = setInterval(updateStatus, 15000); // Check every 15s

    window.addEventListener('focus', updateStatus);

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', updateStatus);
    };
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const { isHealthy, isOverdue, isDisabled, statusLabel, detailText, lastBackupTimestamp } = healthStatus;

  return (
    <div className="relative inline-block" ref={containerRef}>
      {/* NAVBAR PILL BUTTON */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer border shadow-2xs ${
          isHealthy
            ? 'bg-emerald-50/90 hover:bg-emerald-100 text-emerald-950 border-emerald-300'
            : isOverdue
            ? 'bg-amber-50 hover:bg-amber-100 text-amber-950 border-amber-300 animate-pulse'
            : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
        }`}
        title={`Data Health Status: ${statusLabel} (${detailText})`}
      >
        {isHealthy ? (
          <div className="relative flex items-center justify-center">
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block animate-ping absolute opacity-75"></span>
            <span className="w-2.5 h-2.5 bg-emerald-600 rounded-full inline-block relative"></span>
          </div>
        ) : isOverdue ? (
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        ) : (
          <Database className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        )}

        <span className="hidden sm:inline text-[11px] font-extrabold">
          {isHealthy ? 'Data Health OK' : isOverdue ? 'Backup Overdue' : 'Backup Disabled'}
        </span>
      </button>

      {/* POPOVER MENU */}
      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border border-slate-200 p-3.5 z-50 text-xs text-slate-800 space-y-3">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <ShieldCheck className={`w-4 h-4 ${isHealthy ? 'text-emerald-600' : 'text-amber-600'}`} />
              <span className="font-black text-slate-900">Data Health Monitor</span>
            </div>
            <span
              className={`px-2 py-0.5 text-[10px] font-extrabold rounded-full border ${
                isHealthy
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                  : isOverdue
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-slate-100 text-slate-700 border-slate-300'
              }`}
            >
              {isHealthy ? 'Healthy (<24h)' : isOverdue ? 'Action Needed' : 'Disabled'}
            </span>
          </div>

          {/* Details */}
          <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200/80 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-400" />
                <span>Last Auto-Backup:</span>
              </span>
              <strong className={isHealthy ? 'text-emerald-800' : 'text-amber-800'}>
                {lastBackupTimestamp ? new Date(lastBackupTimestamp).toLocaleString('en-IN', {
                  dateStyle: 'short',
                  timeStyle: 'short',
                }) : 'None Recorded'}
              </strong>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-slate-500 font-semibold flex items-center gap-1">
                <HardDriveDownload className="w-3 h-3 text-slate-400" />
                <span>Status Detail:</span>
              </span>
              <span className="font-bold text-slate-800">{detailText}</span>
            </div>
          </div>

          {/* Explanation */}
          <p className="text-[10px] text-slate-500 leading-relaxed">
            {isHealthy
              ? '✅ Your application data was automatically backed up within the last 24 hours. Your offline ERP state is secure.'
              : isOverdue
              ? '⚠️ It has been more than 24 hours since the last automated backup. Open Backup Settings to download a fresh snapshot.'
              : 'Auto-backup downloads are currently disabled. You can re-enable 24-hour auto-backups in settings.'}
          </p>

          {/* Action Button */}
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onOpenBackupSettings();
            }}
            className="w-full py-2 bg-stone-800 hover:bg-stone-700 text-stone-50 font-extrabold rounded-lg text-xs transition-colors shadow-2xs flex items-center justify-center gap-1.5 cursor-pointer border border-stone-700"
          >
            <span>Open Backup Settings</span>
            <ChevronRight className="w-3.5 h-3.5 text-stone-300" />
          </button>
        </div>
      )}
    </div>
  );
};
