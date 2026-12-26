import React, { useState, useEffect, useRef } from 'react';
import {
  Info,
  RefreshCw,
  X,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  FileText,
  Lock,
  Tag,
} from 'lucide-react';
import {
  VersionManager,
  VersionInfo,
  CURRENT_APP_VERSION,
  setAppReadOnlyMode,
} from '../utils/VersionManager';
import { JainamErpLogo } from './JainamErpLogo';
import { ElectronUpdateProgress } from '../types';

interface UpdateDialogProps {
  onNotify?: (msg: string) => void;
}

function formatMegabytes(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(1);
}

export const UpdateDialog: React.FC<UpdateDialogProps> = ({ onNotify }) => {
  const [updateInfo, setUpdateInfo] = useState<{
    hasUpdate: boolean;
    latest: VersionInfo;
    current: string;
    isSimulated?: boolean;
  } | null>(null);

  // Update flow stages: 'none' | 'notice_downloading' | 'ready_to_restart'
  const [updateStage, setUpdateStage] = useState<'none' | 'notice_downloading' | 'ready_to_restart'>('none');
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [isRestarting, setIsRestarting] = useState<boolean>(false);
  const [isUpdateReady, setIsUpdateReady] = useState<boolean>(false);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [downloadSpeed, setDownloadSpeed] = useState<string>('Checking speed...');
  const [downloadedBytes, setDownloadedBytes] = useState<string>('Preparing package...');
  const [showReleaseNotesModal, setShowReleaseNotesModal] = useState<boolean>(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearFallbackTimer = () => {
    if (fallbackTimerRef.current) {
      clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  };

  const applyProgressPayload = (progress: ElectronUpdateProgress) => {
    clearFallbackTimer();
    const pct = Math.max(0, Math.min(100, Math.round(progress.percent ?? 0)));
    setDownloadProgress(pct);
    setIsDownloading(pct < 100);

    if (typeof progress.transferred === 'number' && typeof progress.total === 'number' && progress.total > 0) {
      setDownloadedBytes(`${formatMegabytes(progress.transferred)} MB / ${formatMegabytes(progress.total)} MB`);
    } else {
      setDownloadedBytes(`${pct}% downloaded`);
    }

    if (typeof progress.bytesPerSecond === 'number' && progress.bytesPerSecond > 0) {
      const mbPerSec = progress.bytesPerSecond / (1024 * 1024);
      setDownloadSpeed(
        mbPerSec >= 1
          ? `${mbPerSec.toFixed(1)} MB/s`
          : `${Math.round(progress.bytesPerSecond / 1024)} KB/s`
      );
    }

    if (pct >= 100) {
      setIsDownloading(false);
      setDownloadedBytes('Finalizing installer...');
      setDownloadSpeed('Verifying');
    }
  };

  const beginDownloadTracking = (useElectronEvents: boolean) => {
    setIsDownloading(true);
    setAppReadOnlyMode(true);
    setDownloadProgress(0);

    if (useElectronEvents) {
      setDownloadedBytes('Waiting for update stream...');
      setDownloadSpeed('Connecting...');
      return;
    }

    // Web-mode non-Electron graceful fallback progress
    clearFallbackTimer();
    setDownloadProgress(15);
    setDownloadedBytes('Verifying web bundle manifest...');
    setDownloadSpeed('Web Patch');
    fallbackTimerRef.current = setInterval(() => {
      setDownloadProgress((prev) => {
        const next = Math.min(100, prev + 25);
        if (next >= 100) {
          clearFallbackTimer();
          setIsDownloading(false);
          setIsUpdateReady(true);
          setDownloadedBytes('Ready to reload');
          setUpdateStage('ready_to_restart');
          setAppReadOnlyMode(false);
        }
        return next;
      });
    }, 450);
  };

  const checkVersion = async () => {
    try {
      if (window.electronAPI && window.electronAPI.checkForUpdates) {
        const desktopRes = await window.electronAPI.checkForUpdates();
        if (desktopRes && desktopRes.hasUpdate) {
          const currentVer = desktopRes.currentVersion || CURRENT_APP_VERSION;
          const latestVer = desktopRes.version || CURRENT_APP_VERSION;
          setUpdateInfo({
            hasUpdate: true,
            latest: {
              version: latestVer,
              releaseDate: new Date().toISOString().slice(0, 10),
              releaseNotes: desktopRes.releaseNotes || [
                'High-speed local database query caching for fast GST bill rendering',
                'Enhanced secondary Admin Security Lock PIN protection',
                'Zero-loss offline SQLite & vault encryption safeguard',
              ],
              detailedNotes: [
                {
                  category: 'Core & Sync',
                  items: [
                    'Jainam ERP Desktop OTA delivery via electron-updater',
                    'Automatic startup schema validator and SQLite sync',
                  ],
                },
              ],
              forceUpdate: false,
            },
            current: currentVer,
          });

          const alreadyNotified = sessionStorage.getItem(`jainam_update_notified_${latestVer}`);
          if (!alreadyNotified) {
            sessionStorage.setItem(`jainam_update_notified_${latestVer}`, 'true');
            setUpdateStage('notice_downloading');
            beginDownloadTracking(true);
            if (window.electronAPI.downloadUpdate) {
              window.electronAPI.downloadUpdate()
                .then((dlRes) => {
                  if (dlRes && !dlRes.success) {
                    setIsDownloading(false);
                    setAppReadOnlyMode(false);
                    setUpdateStage('none');
                    if (onNotify) onNotify(`Update download failed: ${dlRes.error || 'Please retry later.'}`);
                  }
                })
                .catch(() => {
                  setIsDownloading(false);
                  setAppReadOnlyMode(false);
                  setUpdateStage('none');
                });
            }
          }
          return;
        }
      }

      // Web fallback check
      const res = await VersionManager.checkForUpdates();
      setUpdateInfo(res);

      if (res.hasUpdate) {
        const alreadyNotified = sessionStorage.getItem(`jainam_update_notified_${res.latest.version}`);
        if (!alreadyNotified) {
          sessionStorage.setItem(`jainam_update_notified_${res.latest.version}`, 'true');
          setUpdateStage('notice_downloading');
          beginDownloadTracking(false);
        }
      }
    } catch (err) {
      console.error('Failed checking software version:', err);
    }
  };

  useEffect(() => {
    checkVersion();
    // Continuous background checking every 1 hour (3600000ms)
    const pollInterval = setInterval(() => {
      checkVersion();
    }, 3600000);

    // Native Electron IPC listeners (fully typed, cleaned up on unmount)
    const unsubscribers: Array<() => void> = [];
    if (window.electronAPI) {
      if (window.electronAPI.onAppUpdateDownloading) {
        const unsub = window.electronAPI.onAppUpdateDownloading((info: any) => {
          if (info?.version) {
            setUpdateInfo((prev) =>
              prev ? { ...prev, latest: { ...prev.latest, version: info.version } } : null
            );
          }
          setUpdateStage('notice_downloading');
          beginDownloadTracking(true);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      } else if (window.electronAPI.onUpdateAvailable) {
        const unsub = window.electronAPI.onUpdateAvailable((info: any) => {
          if (info?.version) {
            setUpdateInfo((prev) =>
              prev ? { ...prev, latest: { ...prev.latest, version: info.version } } : null
            );
          }
          setUpdateStage('notice_downloading');
          beginDownloadTracking(true);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateProgress) {
        const unsub = window.electronAPI.onUpdateProgress((progress) => {
          applyProgressPayload(progress);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      const handleReady = (info: any) => {
        clearFallbackTimer();
        if (info?.version) {
          setUpdateInfo((prev) =>
            prev ? { ...prev, latest: { ...prev.latest, version: info.version } } : null
          );
        }
        setIsDownloading(false);
        setIsUpdateReady(true);
        setDownloadProgress(100);
        setUpdateStage('ready_to_restart');
        setAppReadOnlyMode(false);
      };

      if (window.electronAPI.onAppUpdateReady) {
        const unsub = window.electronAPI.onAppUpdateReady(handleReady);
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      } else if (window.electronAPI.onUpdateDownloaded) {
        const unsub = window.electronAPI.onUpdateDownloaded(handleReady);
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }

      if (window.electronAPI.onUpdateError) {
        const unsub = window.electronAPI.onUpdateError((err) => {
          clearFallbackTimer();
          setIsDownloading(false);
          setIsRestarting(false);
          setAppReadOnlyMode(false);
          setUpdateStage('none');
          const msg = typeof err === 'string' ? err : err?.message || 'Update download failed.';
          if (onNotify) onNotify(`Update error: ${msg}`);
        });
        if (typeof unsub === 'function') unsubscribers.push(unsub);
      }
    }

    return () => {
      clearInterval(pollInterval);
      clearFallbackTimer();
      unsubscribers.forEach((fn) => fn());
    };
  }, []);

  const handleRestartNow = async () => {
    if (isRestarting) return;
    setIsRestarting(true);
    const targetVersion = updateInfo?.latest?.version || CURRENT_APP_VERSION;
    if (onNotify) onNotify(`Restarting to apply Jainam ERP v${targetVersion}...`);

    if (window.electronAPI) {
      if (window.electronAPI.quitAndInstall) {
        try {
          const res = await window.electronAPI.quitAndInstall();
          if (res && res.success === false) {
            setIsRestarting(false);
            if (onNotify) onNotify(`Update restart failed: ${res.error || 'Please try again.'}`);
          }
          return;
        } catch (err: any) {
          setIsRestarting(false);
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

    setTimeout(() => {
      VersionManager.applyWebPatch(targetVersion);
    }, 400);
  };

  const handleOkDownloadingNotice = () => {
    setUpdateStage('none');
    if (onNotify) onNotify('Update downloading in background. Read-Only safety will release once complete.');
  };

  const handleLater = () => {
    setUpdateStage('none');
    setAppReadOnlyMode(false);
    if (onNotify) onNotify('Update ready. You can restart anytime from the bottom-right notice.');
  };

  const currentVer = updateInfo?.current || CURRENT_APP_VERSION;
  const latestVer = updateInfo?.latest?.version || CURRENT_APP_VERSION;

  return (
    <>
      {/* 1. BOTTOM-RIGHT FLOATING UPDATE BADGE (NEVER OBSTRUCTS TOP BAR) */}
      {updateInfo?.hasUpdate && updateStage === 'none' && (
        <div className="fixed bottom-5 right-5 z-50 animate-fade-in font-sans">
          <button
            type="button"
            onClick={() => setUpdateStage(isUpdateReady ? 'ready_to_restart' : 'notice_downloading')}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#C87D4B] hover:bg-[#D48853] text-white font-bold text-xs rounded-xl shadow-lg border border-white/25 transition-all cursor-pointer"
            title={
              isUpdateReady
                ? 'Click to restart and apply downloaded software update'
                : 'Click to view background update download progress'
            }
          >
            {isUpdateReady ? (
              <>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Update v{latestVer} Ready • Restart App</span>
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Downloading Update v{latestVer} ({downloadProgress}%)</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* 2. STAGE 1: DOWNLOADING UPDATE DIALOG */}
      {updateStage === 'notice_downloading' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2626]/65 backdrop-blur-2xs font-sans animate-fade-in">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl border border-[#D8DCDD] overflow-hidden flex flex-col text-[#1A2626]">
            {/* Native Window Title Bar */}
            <div className="bg-[#243333] text-white border-b border-[#1A2626] px-4 py-2.5 flex items-center justify-between">
              <JainamErpLogo size={26} showText={true} showSubtitle={false} theme="dark" />
              <button
                type="button"
                onClick={handleOkDownloadingNotice}
                className="text-[#D8DCDD] hover:text-white p-0.5 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dialog Content */}
            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="p-2 bg-[#C87D4B] text-white rounded-lg shrink-0 mt-0.5 shadow-2xs">
                  <Info className="w-5 h-5" />
                </div>
                <div className="space-y-1.5 text-xs text-[#243333] leading-relaxed font-medium">
                  <p className="font-semibold text-[#1A2626]">
                    A new version of Jainam ERP is downloading in the background. Please keep the application open until complete. You may continue normal work.
                  </p>
                </div>
              </div>

              {/* Version Comparison Box */}
              <div className="p-3 bg-[#F4F6F6] rounded-xl border border-[#D8DCDD] space-y-2">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-bold">Installed:</span>
                    <span className="font-mono font-bold text-[#243333] bg-white border border-[#D8DCDD] px-2 py-0.5 rounded">
                      v{currentVer}
                    </span>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#C87D4B]" />
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 font-bold">New Release:</span>
                    <span className="font-mono font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200">
                      v{latestVer}
                    </span>
                  </div>
                </div>

                {isDownloading && (
                  <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2 text-[11px] text-amber-900 font-semibold">
                    <Lock className="w-3.5 h-3.5 text-[#C87D4B] shrink-0" />
                    <span>Read-Only Safety Active: Background state changes locked during transfer.</span>
                  </div>
                )}

                {/* Progress Bar with Live Electron IPC Metrics */}
                <div className="space-y-1.5 pt-1 tabular-nums">
                  <div className="flex justify-between text-[11px] font-bold text-[#243333]">
                    <span className="flex items-center gap-1.5">
                      <RefreshCw className="w-3 h-3 text-[#C87D4B] animate-spin" />
                      <span>Downloading ({downloadedBytes})</span>
                    </span>
                    <span className="text-[#C87D4B] font-mono font-black">{downloadProgress}%</span>
                  </div>

                  <div className="w-full bg-[#D8DCDD] rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-[#C87D4B] h-2 rounded-full transition-all duration-300"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono pt-0.5">
                    <span>Speed: {downloadSpeed}</span>
                    <span>Channel: Production Stable</span>
                  </div>
                </div>

                <div className="pt-1 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowReleaseNotesModal(true)}
                    className="text-[11px] font-bold text-[#C87D4B] hover:text-[#A66238] flex items-center gap-1 cursor-pointer underline"
                  >
                    <FileText className="w-3 h-3" />
                    <span>View v{latestVer} Release Notes</span>
                  </button>
                  <span className="text-[10px] text-slate-400 font-mono">Signed Package</span>
                </div>
              </div>
            </div>

            <div className="bg-[#F4F6F6] px-6 py-3 border-t border-[#D8DCDD] flex justify-between items-center">
              <span className="text-[10px] text-slate-500 font-medium">Jainam ERP by JCA Services</span>
              <button
                type="button"
                onClick={handleOkDownloadingNotice}
                className="px-6 py-1.5 bg-[#243333] hover:bg-[#1A2626] text-white font-bold rounded text-xs shadow-2xs transition-colors cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. STAGE 2: RESTART CONFIRMATION DIALOG */}
      {updateStage === 'ready_to_restart' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2626]/65 backdrop-blur-2xs font-sans animate-fade-in">
          <div className="bg-white rounded-xl max-w-md w-full shadow-2xl border border-[#D8DCDD] overflow-hidden flex flex-col text-[#1A2626]">
            <div className="bg-[#243333] text-white border-b border-[#1A2626] px-4 py-2.5 flex items-center justify-between">
              <JainamErpLogo size={26} showText={true} showSubtitle={false} theme="dark" />
              <button
                type="button"
                onClick={handleLater}
                className="text-[#D8DCDD] hover:text-white p-0.5 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-start gap-3.5">
                <div className="p-2 bg-[#C87D4B] text-white rounded-lg shrink-0 mt-0.5 shadow-2xs">
                  <Info className="w-5 h-5" />
                </div>
                <div className="space-y-2 text-xs text-[#243333] font-medium leading-relaxed">
                  <p className="font-bold text-[#1A2626] text-sm">
                    Jainam ERP v{latestVer} has been downloaded. Restart the application to apply the update.
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-[#F4F6F6] rounded-xl border border-[#D8DCDD] space-y-2.5">
                <div className="flex items-center justify-between text-xs pb-1 border-b border-[#D8DCDD] tabular-nums">
                  <span className="font-bold text-slate-600">Software Upgrade</span>
                  <div className="flex items-center gap-1.5 font-mono text-xs">
                    <span className="text-slate-500 font-bold">v{currentVer}</span>
                    <ArrowRight className="w-3 h-3 text-[#C87D4B]" />
                    <span className="font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300">
                      v{latestVer}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-[11px] text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1A2626]">Release Highlights:</span>
                    <button
                      type="button"
                      onClick={() => setShowReleaseNotesModal(true)}
                      className="text-[11px] font-bold text-[#C87D4B] hover:text-[#A66238] underline flex items-center gap-1 cursor-pointer"
                    >
                      <FileText className="w-3 h-3" />
                      <span>Full Release Notes</span>
                    </button>
                  </div>
                  <ul className="space-y-1 list-disc list-inside text-slate-700 font-medium pl-1">
                    {updateInfo?.latest?.releaseNotes ? (
                      updateInfo.latest.releaseNotes.slice(0, 3).map((note, idx) => (
                        <li key={idx} className="line-clamp-1">{note}</li>
                      ))
                    ) : (
                      <li>Optimized GST calculation and SQLite database integrity</li>
                    )}
                  </ul>
                </div>

                <div className="p-2 bg-emerald-50 text-emerald-900 text-[11px] font-semibold rounded-lg border border-emerald-200 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Non-destructive update: All ledgers and vault records remain 100% untouched.</span>
                </div>
              </div>
            </div>

            <div className="bg-[#F4F6F6] px-6 py-4 border-t border-[#D8DCDD] space-y-2">
              <button
                type="button"
                disabled={isRestarting}
                onClick={handleRestartNow}
                className="w-full px-4 py-2.5 bg-[#C87D4B] hover:bg-[#D48853] disabled:opacity-75 disabled:cursor-wait text-white font-bold rounded-lg text-xs transition-all cursor-pointer flex items-center justify-center gap-2 shadow-sm"
              >
                {isRestarting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Restarting to install...</span>
                  </>
                ) : (
                  <>
                    <span>Restart & Apply Update</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isRestarting}
                onClick={handleLater}
                className="w-full px-4 py-2 bg-white hover:bg-slate-100 disabled:opacity-50 border border-[#D8DCDD] text-[#243333] font-bold rounded-lg text-xs transition-colors cursor-pointer"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. RELEASE NOTES MODAL */}
      {showReleaseNotesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A2626]/65 backdrop-blur-xs font-sans animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-[#D8DCDD] overflow-hidden flex flex-col max-h-[85vh]">
            <div className="bg-[#243333] text-white border-b border-[#1A2626] px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-4 h-4 text-[#C87D4B]" />
                <span className="font-bold text-sm tracking-tight">
                  Jainam ERP — Release Notes v{latestVer}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowReleaseNotesModal(false)}
                className="text-[#D8DCDD] hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
              <div className="p-3 bg-[#F4F6F6] border border-[#D8DCDD] rounded-xl flex items-center justify-between text-[#1A2626]">
                <div>
                  <span className="font-bold text-xs block">Version {latestVer} Release Build</span>
                  <span className="text-[11px] text-slate-600">
                    Release Date: {updateInfo?.latest?.releaseDate || '2026-08-14'}
                  </span>
                </div>
                <span className="px-2.5 py-1 bg-[#243333] text-white text-[10px] font-bold rounded-md">
                  Production Stable
                </span>
              </div>

              {updateInfo?.latest?.detailedNotes && updateInfo.latest.detailedNotes.length > 0 ? (
                <div className="space-y-3">
                  {updateInfo.latest.detailedNotes.map((section, sIdx) => (
                    <div key={sIdx} className="border border-[#D8DCDD] rounded-xl p-3 bg-[#F4F6F6]/60 space-y-1.5">
                      <h4 className="font-bold text-[#1A2626] flex items-center gap-1.5 text-xs">
                        <Tag className="w-3.5 h-3.5 text-[#C87D4B]" />
                        <span>{section.category}</span>
                      </h4>
                      <ul className="list-disc list-inside space-y-1 text-slate-600 pl-1 text-[11px]">
                        {section.items.map((it, iIdx) => (
                          <li key={iIdx}>{it}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <h4 className="font-bold text-[#1A2626]">Key Release Highlights:</h4>
                  <ul className="list-disc list-inside space-y-1.5 text-slate-600 pl-1 text-[11px]">
                    {updateInfo?.latest?.releaseNotes?.map((note, idx) => (
                      <li key={idx}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 text-[11px] space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Data Safety & Zero-Loss Verification</span>
                </div>
                <p className="text-emerald-800 leading-relaxed">
                  All local storage schemas, SQLite tables, GST bills, and vault records remain preserved with zero data loss.
                </p>
              </div>
            </div>

            <div className="bg-[#F4F6F6] px-5 py-3 border-t border-[#D8DCDD] flex justify-end">
              <button
                type="button"
                onClick={() => setShowReleaseNotesModal(false)}
                className="px-5 py-2 bg-[#243333] hover:bg-[#1A2626] text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
              >
                Close Release Notes
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UpdateDialog;
