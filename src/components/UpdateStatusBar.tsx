import React, { useState, useEffect } from 'react';
import { RefreshCw, Check, Download, RotateCcw, ShieldCheck, AlertCircle, X } from 'lucide-react';
import { VersionManager, CURRENT_APP_VERSION } from '../utils/VersionManager';
import type { ElectronUpdateProgress } from '../types';

interface UpdateStatusBarProps {
  onNotify?: (msg: string) => void;
  className?: string;
}

export const UpdateStatusBar: React.FC<UpdateStatusBarProps> = ({ onNotify, className = '' }) => {
  const [currentVersion, setCurrentVersion] = useState<string>(CURRENT_APP_VERSION);
  const [status, setStatus] = useState<'idle' | 'checking' | 'downloading' | 'ready' | 'up_to_date' | 'error'>('idle');
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [transferredMB, setTransferredMB] = useState<number>(0);
  const [totalMB, setTotalMB] = useState<number>(0);
  const [speedMBs, setSpeedMBs] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [latestVersion, setLatestVersion] = useState<string>(CURRENT_APP_VERSION);

  useEffect(() => {
    const unsubscribers: Array<() => void> = [];
    if (window.electronAPI) {
      if (window.electronAPI.onUpdateAvailable) {
        const unsub = window.electronAPI.onUpdateAvailable((info: any) => {
          setStatus('downloading');
          setErrorMessage('');
          setDownloadProgress(0);
          setTransferredMB(0);
          setTotalMB(0);
          setSpeedMBs(0);
          if (info?.version) setLatestVersion(info.version);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateProgress) {
        const unsub = window.electronAPI.onUpdateProgress((progress: ElectronUpdateProgress) => {
          const total = Number(progress.total || 0);
          const transferred = Number(progress.transferred || 0);
          const rawPct = progress.percent ?? (total > 0 ? (transferred / total) * 100 : 0);
          const pct = Math.max(0, Math.min(100, Math.round(rawPct)));
          const tMB =
            typeof progress.transferredMB === 'number'
              ? progress.transferredMB
              : Number((transferred / (1024 * 1024)).toFixed(1));
          const totMB =
            typeof progress.totalMB === 'number'
              ? progress.totalMB
              : Number((total / (1024 * 1024)).toFixed(1));
          const spd =
            typeof progress.speedMBs === 'number'
              ? progress.speedMBs
              : Number((Number(progress.bytesPerSecond || 0) / (1024 * 1024)).toFixed(1));

          setErrorMessage('');
          setStatus(pct >= 100 ? 'ready' : 'downloading');
          setDownloadProgress(pct);
          setTransferredMB(tMB);
          setTotalMB(totMB);
          setSpeedMBs(spd);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateDownloaded) {
        const unsub = window.electronAPI.onUpdateDownloaded((info: any) => {
          setErrorMessage('');
          setStatus('ready');
          setDownloadProgress(100);
          if (info?.version) setLatestVersion(info.version);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateError) {
        const unsub = window.electronAPI.onUpdateError((err) => {
          const msg = typeof err === 'string' ? err : err?.message || 'Update download failed.';
          setErrorMessage(msg);
          setStatus('error');
          if (onNotify) onNotify(`Update error: ${msg}`);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }
    }

    return () => {
      unsubscribers.forEach((fn) => fn());
    };
  }, []);

  const handleCheckForUpdates = async () => {
    setStatus('checking');
    setErrorMessage('');
    setDownloadProgress(0);
    setTransferredMB(0);
    setTotalMB(0);
    setSpeedMBs(0);
    if (onNotify) onNotify('Checking for software updates...');

    try {
      if (window.electronAPI && window.electronAPI.checkForUpdates) {
        const desktopRes = await window.electronAPI.checkForUpdates();
        if (desktopRes && desktopRes.hasUpdate) {
          setLatestVersion(desktopRes.version || CURRENT_APP_VERSION);
          setCurrentVersion(desktopRes.currentVersion || CURRENT_APP_VERSION);
          setStatus('downloading');

          if (window.electronAPI.downloadUpdate) {
            const dlRes = await window.electronAPI.downloadUpdate();
            if (dlRes && !dlRes.success) {
              const msg = dlRes.error || 'Please retry.';
              setErrorMessage(msg);
              setStatus('error');
              if (onNotify) onNotify(`Update download failed: ${msg}`);
            }
          }
          return;
        } else if (desktopRes?.error) {
          setErrorMessage(desktopRes.error);
          setStatus('error');
          if (onNotify) onNotify(`Update check failed: ${desktopRes.error}`);
          return;
        } else {
          const ver = desktopRes?.currentVersion || CURRENT_APP_VERSION;
          setCurrentVersion(ver);
          setStatus('up_to_date');
          if (onNotify) onNotify(`Jainam ERP is fully up to date (v${ver}).`);
          setTimeout(() => setStatus('idle'), 4000);
          return;
        }
      }

      // Web Fallback via VersionManager
      const res = await VersionManager.checkForUpdates();
      setCurrentVersion(res.current || CURRENT_APP_VERSION);
      if (res.hasUpdate) {
        setLatestVersion(res.latest.version);
        setStatus('ready');
        if (onNotify) onNotify(`Update v${res.latest.version} is available!`);
      } else {
        setStatus('up_to_date');
        if (onNotify) onNotify(`Jainam ERP is fully up to date (v${res.current || CURRENT_APP_VERSION}).`);
        setTimeout(() => setStatus('idle'), 4000);
      }
    } catch (err: any) {
      console.error('Check update error:', err);
      setErrorMessage(err?.message || 'Unable to reach update server.');
      setStatus('error');
    }
  };

  const handleRestartToUpdate = async () => {
    if (onNotify) onNotify(`Restarting Jainam ERP to apply v${latestVersion}...`);
    if (window.electronAPI) {
      if (window.electronAPI.quitAndInstall) {
        try {
          const res = await window.electronAPI.quitAndInstall();
          if (res && res.success === false) {
            const msg = res.error || 'Please try again.';
            setErrorMessage(msg);
            setStatus('error');
            if (onNotify) onNotify(`Update restart failed: ${msg}`);
          }
          return;
        } catch (err: any) {
          console.error('Electron quitAndInstall error:', err);
          setErrorMessage(err?.message || 'Please restart manually.');
          setStatus('error');
          if (onNotify) onNotify(`Update restart error: ${err?.message || 'Please restart manually.'}`);
          return;
        }
      }
      if (window.electronAPI.applyAppUpdate) {
        window.electronAPI.applyAppUpdate();
        return;
      }
    }
    VersionManager.applyWebPatch(latestVersion);
  };

  const isStarting = status === 'downloading' && downloadProgress === 0 && totalMB <= 0;
  const progressMeta =
    totalMB > 0
      ? `${transferredMB.toFixed(1)} / ${totalMB.toFixed(1)} MB${speedMBs > 0 ? ` • ${speedMBs.toFixed(1)} MB/s` : ''}`
      : '';

  return (
    <div className={`flex items-center gap-1.5 font-sans ${className}`}>
      {/* Current Version Badge */}
      <span
        className="text-[10px] font-bold bg-[#243333] text-[#D8DCDD] border border-[#C87D4B]/40 px-2 py-0.5 rounded-md shrink-0 flex items-center gap-1 tabular-nums"
        title={`Current Application Version: v${currentVersion}`}
      >
        <ShieldCheck className="w-3 h-3 text-[#C87D4B]" />
        <span>v{currentVersion}</span>
      </span>

      {/* Dynamic Status / Check for Updates Button */}
      {status === 'idle' && (
        <button
          type="button"
          onClick={handleCheckForUpdates}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#F4F6F6] hover:bg-[#D8DCDD]/60 text-[#243333] border border-[#D8DCDD] rounded-lg transition-all cursor-pointer active:scale-95 shrink-0"
          title="Check for software updates via electron-updater"
        >
          <RefreshCw className="w-3 h-3 text-[#C87D4B]" />
          <span>Check for Updates</span>
        </button>
      )}

      {status === 'checking' && (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-slate-100 text-[#243333] border border-[#D8DCDD] rounded-lg animate-pulse shrink-0">
          <RefreshCw className="w-3 h-3 text-[#C87D4B] animate-spin" />
          <span>Checking...</span>
        </span>
      )}

      {status === 'downloading' && (
        <div className="group relative flex flex-col gap-1 px-2.5 py-1.5 bg-[#243333] text-white border border-[#C87D4B] rounded-lg shrink-0 tabular-nums min-w-[205px]">
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold leading-none">
            <span className="inline-flex items-center gap-1.5 truncate">
              {isStarting ? (
                <RefreshCw className="w-3 h-3 text-[#C87D4B] animate-spin shrink-0" />
              ) : (
                <Download className="w-3 h-3 text-[#C87D4B] shrink-0" />
              )}
              <span className="truncate">
                {isStarting
                  ? 'Starting download…'
                  : `Downloading v${latestVersion} • ${downloadProgress}%`}
              </span>
            </span>
            <div className="hidden group-hover:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleCheckForUpdates}
                className="p-0.5 text-slate-300 hover:text-amber-300 cursor-pointer"
                title="Retry download"
              >
                <RotateCcw className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={() => setStatus('idle')}
                className="p-0.5 text-slate-300 hover:text-rose-300 cursor-pointer"
                title="Dismiss status"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
          <div className="w-full h-1 bg-white/15 rounded-full overflow-hidden">
            {isStarting ? (
              <div className="h-full w-2/5 bg-[#C87D4B] rounded-full animate-pulse" />
            ) : (
              <div
                className="h-full bg-[#C87D4B] rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, downloadProgress)}%` }}
              />
            )}
          </div>
          {progressMeta && (
            <div className="text-[9.5px] text-slate-300 font-mono leading-none truncate">
              {progressMeta}
            </div>
          )}
        </div>
      )}

      {status === 'ready' && (
        <button
          type="button"
          onClick={handleRestartToUpdate}
          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-bold bg-[#C87D4B] hover:bg-[#D48853] text-white rounded-lg shadow-sm transition-all cursor-pointer shrink-0"
          title="Click to restart and apply update with zero data loss"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Restart to Update (v{latestVersion})</span>
        </button>
      )}

      {status === 'up_to_date' && (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg shrink-0">
          <Check className="w-3 h-3 text-emerald-600" />
          <span>Up to Date</span>
        </span>
      )}

      {status === 'error' && (
        <button
          type="button"
          onClick={handleCheckForUpdates}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-rose-600 hover:bg-rose-700 text-white border border-rose-700 rounded-lg cursor-pointer shrink-0 shadow-2xs"
          title={errorMessage || 'Update download failed — click to retry'}
        >
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span className="max-w-[160px] truncate">{errorMessage ? `Error: ${errorMessage}` : 'Update Failed'}</span>
          <span className="underline ml-0.5">Retry</span>
        </button>
      )}
    </div>
  );
};
