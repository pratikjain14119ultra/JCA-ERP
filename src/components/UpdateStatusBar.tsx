import React, { useState, useEffect } from 'react';
import { RefreshCw, Check, Download, RotateCcw, ShieldCheck } from 'lucide-react';
import { VersionManager, CURRENT_APP_VERSION } from '../utils/VersionManager';

interface UpdateStatusBarProps {
  onNotify?: (msg: string) => void;
  className?: string;
}

export const UpdateStatusBar: React.FC<UpdateStatusBarProps> = ({ onNotify, className = '' }) => {
  const [currentVersion, setCurrentVersion] = useState<string>(CURRENT_APP_VERSION);
  const [status, setStatus] = useState<'idle' | 'checking' | 'downloading' | 'ready' | 'up_to_date' | 'error'>('idle');
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [latestVersion, setLatestVersion] = useState<string>(CURRENT_APP_VERSION);

  useEffect(() => {
    const unsubscribers: Array<() => void> = [];
    // Register typed Electron IPC update listeners if available
    if (window.electronAPI) {
      if (window.electronAPI.onUpdateAvailable) {
        const unsub = window.electronAPI.onUpdateAvailable((info: any) => {
          setStatus('downloading');
          if (info?.version) setLatestVersion(info.version);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateProgress) {
        const unsub = window.electronAPI.onUpdateProgress((progress) => {
          const pct = Math.max(0, Math.min(100, Math.round(progress.percent ?? 0)));
          setStatus(pct >= 100 ? 'ready' : 'downloading');
          setDownloadProgress(pct);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateDownloaded) {
        const unsub = window.electronAPI.onUpdateDownloaded((info: any) => {
          setStatus('ready');
          setDownloadProgress(100);
          if (info?.version) setLatestVersion(info.version);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateError) {
        const unsub = window.electronAPI.onUpdateError((err) => {
          setStatus('error');
          const msg = typeof err === 'string' ? err : err?.message || 'Update check failed.';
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
              setStatus('error');
              if (onNotify) onNotify(`Update download failed: ${dlRes.error || 'Please retry.'}`);
            }
          }
          return;
        } else if (desktopRes?.error) {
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
    } catch (err) {
      console.error('Check update error:', err);
      setStatus('error');
      setTimeout(() => setStatus('idle'), 4000);
    }
  };

  const handleRestartToUpdate = async () => {
    if (onNotify) onNotify(`Restarting Jainam ERP to apply v${latestVersion}...`);
    if (window.electronAPI) {
      if (window.electronAPI.quitAndInstall) {
        try {
          const res = await window.electronAPI.quitAndInstall();
          if (res && res.success === false) {
            if (onNotify) onNotify(`Update restart failed: ${res.error || 'Please try again.'}`);
          }
          return;
        } catch (err: any) {
          console.error('Electron quitAndInstall error:', err);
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
        <span className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-[#243333] text-white border border-[#C87D4B] rounded-lg shrink-0 tabular-nums">
          <Download className="w-3 h-3 text-[#C87D4B] animate-bounce" />
          <span>Downloading v{latestVersion} ({downloadProgress}%)</span>
        </span>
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
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200 rounded-lg cursor-pointer shrink-0"
        >
          <span>Retry Update Check</span>
        </button>
      )}
    </div>
  );
};
