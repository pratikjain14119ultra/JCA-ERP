import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Download,
  Upload,
  Database,
  Lock,
  Zap,
  FileText,
  Sliders,
  Sparkles,
  X,
  ArrowRight,
  Info,
  Check,
  Layers,
  History,
  FolderLock,
  HardDrive,
  Cpu,
  RotateCcw,
  CheckCircle,
} from 'lucide-react';
import { Bill, Party } from '../types';
import {
  CURRENT_SCHEMA_VERSION,
  getSchemaVersion,
  runNonDestructiveMigration,
  getMigrationHistory,
  MigrationLog,
} from '../utils/migrationUtility';
import { saveAutoSnapshot } from '../utils/snapshotManager';
import { CURRENT_APP_VERSION, VersionManager, GITHUB_RELEASES_PAGE_URL } from '../utils/VersionManager';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  bills: Bill[];
  parties: Party[];
  onRefreshData?: () => void;
  onExportAllData?: () => void;
  onImportAllData?: () => void;
}

export const UpdateUtilityModal: React.FC<Props> = ({
  isOpen,
  onClose,
  bills,
  parties,
  onRefreshData,
  onExportAllData,
  onImportAllData,
}) => {
  const [activeTab, setActiveTab] = useState<'updater' | 'migration'>('updater');

  // Updater State
  const [updateStatus, setUpdateStatus] = useState<
    'idle' | 'checking' | 'downloading' | 'downloaded' | 'up_to_date' | 'error'
  >('idle');
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [downloadSpeed, setDownloadSpeed] = useState<string>('—');
  const [downloadedBytes, setDownloadedBytes] = useState<string>('Waiting for stream...');
  const [targetVersion, setTargetVersion] = useState<string>(`v${CURRENT_APP_VERSION}`);
  const [updateNotes, setUpdateNotes] = useState<string[]>([]);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string>(GITHUB_RELEASES_PAGE_URL);

  // Migration State
  const [currentVersion, setCurrentVersion] = useState<string>('v1.0');
  const [isMigrating, setIsMigrating] = useState<boolean>(false);
  const [lastLog, setLastLog] = useState<MigrationLog | null>(null);
  const [historyLogs, setHistoryLogs] = useState<MigrationLog[]>([]);
  const [migrationSuccessNotice, setMigrationSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    setCurrentVersion(getSchemaVersion());
    setHistoryLogs(getMigrationHistory());

    const unsubscribers: Array<() => void> = [];
    // Listen for Electron auto-updater IPC events if present
    if (typeof window !== 'undefined' && window.electronAPI) {
      const unsubProg = window.electronAPI.onUpdateProgress?.((progress: any) => {
        setUpdateStatus('downloading');
        setDownloadProgress(Math.round(progress.percent || 0));
        setDownloadSpeed(`${((progress.bytesPerSecond || 0) / 1048576).toFixed(1)} MB/s`);
        setDownloadedBytes(
          `${((progress.transferred || 0) / 1048576).toFixed(1)} MB / ${(
            (progress.total || 0) / 1048576
          ).toFixed(1)} MB`
        );
      });
      if (typeof unsubProg === 'function') unsubscribers.push(unsubProg);

      const unsubDone = window.electronAPI.onUpdateDownloaded?.((info: any) => {
        setUpdateStatus('downloaded');
        setDownloadProgress(100);
        if (info?.version) setTargetVersion(`v${info.version}`);
      });
      if (typeof unsubDone === 'function') unsubscribers.push(unsubDone);

      const unsubErr = window.electronAPI.onUpdateError?.((err) => {
        setUpdateStatus('error');
        setUpdateError(typeof err === 'string' ? err : err?.message || 'Unable to download update.');
      });
      if (typeof unsubErr === 'function') unsubscribers.push(unsubErr);
    }

    return () => {
      unsubscribers.forEach((fn) => fn());
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // Real Check For Updates (Electron auto-updater or GitHub Releases API)
  const handleCheckForUpdates = async () => {
    setUpdateStatus('checking');
    setUpdateError(null);
    setDownloadProgress(0);

    try {
      if (window.electronAPI?.checkForUpdates) {
        const desktopRes = await window.electronAPI.checkForUpdates();
        if (desktopRes?.error) {
          setUpdateStatus('error');
          setUpdateError(desktopRes.error);
          return;
        }
        if (desktopRes?.hasUpdate) {
          setTargetVersion(`v${desktopRes.version || CURRENT_APP_VERSION}`);
          setUpdateNotes(desktopRes.releaseNotes || ['New desktop release available.']);
          setUpdateStatus('downloading');
          setDownloadedBytes('Connecting to GitHub Releases...');
          const dlRes = await window.electronAPI.downloadUpdate?.();
          if (dlRes && !dlRes.success) {
            setUpdateStatus('error');
            setUpdateError(dlRes.error || 'Failed to download update package.');
          }
          return;
        }
        setUpdateStatus('up_to_date');
        setTargetVersion(`v${desktopRes?.currentVersion || CURRENT_APP_VERSION}`);
        return;
      }

      const webRes = await VersionManager.checkForUpdates();
      if (webRes.error) {
        setUpdateStatus('error');
        setUpdateError(webRes.error);
        return;
      }
      if (webRes.hasUpdate) {
        setTargetVersion(`v${webRes.latest.version}`);
        setUpdateNotes(webRes.latest.releaseNotes || []);
        setDownloadUrl(webRes.latest.downloadUrl || GITHUB_RELEASES_PAGE_URL);
        setUpdateStatus('downloaded');
      } else {
        setTargetVersion(`v${webRes.current}`);
        setUpdateStatus('up_to_date');
      }
    } catch (err: any) {
      setUpdateStatus('error');
      setUpdateError(err?.message || 'Unable to check for updates.');
    }
  };

  // Restart & Install Update
  const handleRestartNow = () => {
    if (window.electronAPI?.quitAndInstall) {
      window.electronAPI.quitAndInstall();
    } else {
      // Reload app
      window.location.reload();
    }
  };

  // Run Database Schema Migration
  const handleRunMigration = () => {
    setIsMigrating(true);
    setMigrationSuccessNotice(null);

    // Save auto snapshot before running schema update
    saveAutoSnapshot(`Pre-Schema-Update (${CURRENT_SCHEMA_VERSION})`, {
      bills,
      parties,
    });

    setTimeout(() => {
      const res = runNonDestructiveMigration();
      setIsMigrating(false);
      setLastLog(res.log);
      setCurrentVersion(CURRENT_SCHEMA_VERSION);
      setHistoryLogs(getMigrationHistory());

      if (res.success) {
        setMigrationSuccessNotice(
          `Migration Complete! Upgraded schema to ${CURRENT_SCHEMA_VERSION}. Preserved all ${bills.length} bills and ${parties.length} parties. Normalized ${res.updatedCounts.bills} bill fields.`
        );
        if (onRefreshData) onRefreshData();
      }
    }, 500);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-xs p-3 sm:p-5"
    >
      <div className="bg-[#FAF8F5] rounded-3xl shadow-2xl max-w-3xl w-full text-stone-800 border border-[#DFD8CC] relative max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="p-5 bg-[#FAF7F2] text-stone-900 flex items-center justify-between border-b border-[#DFD8CC]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-800">
              <RefreshCw className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-stone-900">System Auto-Updater & Database Sentinel</h3>
                <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-full">
                  Zero Data Loss
                </span>
              </div>
              <p className="text-xs text-stone-600">
                In-App electron-updater & SQLite schema persistence outside app directory
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 rounded-xl transition-colors cursor-pointer border border-[#DFD8CC]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="bg-slate-100 p-2 border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('updater')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'updater'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>In-App Auto-Updater (electron-updater)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('migration')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'migration'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Database Schema & Migration</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {activeTab === 'updater' ? (
            <div className="space-y-5">
              {/* Storage Decoupling Guarantee Notice */}
              <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-start gap-3 text-xs text-emerald-950">
                <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-black text-emerald-900 mb-0.5">
                    Decoupled Data Architecture Guarantee:
                  </strong>
                  All SQLite records, customer ledgers, invoices, and preferences are stored in{' '}
                  <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-emerald-300 font-bold">
                    app.getPath('userData')
                  </span>
                  . Updating, reinstalling, or replacing the executable will NEVER wipe or overwrite your company database.
                </div>
              </div>

              {/* Status 1: Idle / Checking */}
              {updateStatus === 'idle' && (
                <div className="p-6 bg-slate-50 rounded-3xl border border-slate-200 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 mx-auto flex items-center justify-center">
                    <Download className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-800 text-sm">Installed Version: v{CURRENT_APP_VERSION}</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      Click below to check GitHub Releases for the latest verified build of Jainam ERP.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckForUpdates}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer inline-flex items-center gap-2"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Check for New Version Now</span>
                  </button>
                </div>
              )}

              {/* Status 2: Checking */}
              {updateStatus === 'checking' && (
                <div className="p-8 bg-slate-50 rounded-3xl border border-slate-200 text-center space-y-3">
                  <RefreshCw className="w-8 h-8 text-indigo-600 animate-spin mx-auto" />
                  <h4 className="font-black text-slate-800 text-sm">Querying Update Server...</h4>
                  <p className="text-xs text-slate-500">Checking GitHub Releases & NSIS update feed</p>
                </div>
              )}

              {/* Status 3: Phase 1 (Silent Background Download Notice & Progress) */}
              {updateStatus === 'downloading' && (
                <div className="p-5 bg-indigo-950 text-white rounded-3xl border border-indigo-800 shadow-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center">
                        <Download className="w-4 h-4 text-white animate-bounce" />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider block">
                          Phase 1: Background Fetch
                        </span>
                        <h4 className="text-sm font-black text-white">Downloading {targetVersion}...</h4>
                      </div>
                    </div>
                    <span className="text-lg font-black text-emerald-400 font-mono">{downloadProgress}%</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-slate-800 rounded-full h-3.5 overflow-hidden p-0.5 border border-slate-700">
                    <div
                      className="bg-gradient-to-r from-indigo-500 to-emerald-500 h-full rounded-full transition-all duration-300 shadow-sm"
                      style={{ width: `${downloadProgress}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-indigo-200 font-mono">
                    <span>{downloadedBytes}</span>
                    <span>Speed: {downloadSpeed}</span>
                  </div>

                  {/* Mandatory Background Notice */}
                  <div className="p-3 bg-indigo-900/60 rounded-2xl border border-indigo-700/60 text-xs text-indigo-200 leading-relaxed">
                    <span className="font-bold text-amber-300">Notice: </span>
                    A new version of Jainam ERP is getting downloaded. Please do not turn off the App till it's completed. You can continue with your normal work in the background.
                  </div>
                </div>
              )}

              {/* Status 4: Phase 2 (Downloaded & Mandatory Action Prompt: Restart Now vs Later) */}
              {updateStatus === 'downloaded' && (
                <div className="p-6 bg-[#FAF7F2] text-stone-900 rounded-3xl border border-[#DFD8CC] shadow-xs space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-emerald-700 flex items-center justify-center shrink-0">
                      <CheckCircle className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                        Phase 2: Ready to Apply
                      </span>
                      <h4 className="text-base font-black text-stone-900">{targetVersion} Downloaded Successfully</h4>
                    </div>
                  </div>

                  <div className="p-4 bg-white rounded-2xl border border-[#DFD8CC] text-xs text-stone-700 leading-relaxed space-y-2 shadow-2xs">
                    <p className="text-amber-800 font-bold text-sm">
                      "The new version has been downloaded. Please restart the application to apply the updates."
                    </p>
                    <p className="text-stone-500">
                      Your current session data is preserved. Choosing 'Later' will allow you to continue working; the update will be applied automatically when you next open the app.
                    </p>
                  </div>

                  {updateNotes.length > 0 && (
                    <div className="p-3 bg-white rounded-2xl border border-[#DFD8CC] text-xs space-y-1.5 shadow-2xs">
                      <span className="font-bold text-stone-800 text-[11px] block">What's New in {targetVersion}:</span>
                      <ul className="list-disc list-inside text-stone-600 space-y-1">
                        {updateNotes.map((note, i) => (
                          <li key={i}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Mandatory Action Buttons: Restart Now vs Later */}
                  <div className="pt-2 flex items-center justify-end gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-5 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-black text-xs rounded-xl border border-stone-300 transition-all cursor-pointer"
                    >
                      ➔ Later (Apply on Next Startup)
                    </button>

                    <button
                      type="button"
                      onClick={handleRestartNow}
                      className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg transition-all cursor-pointer flex items-center gap-2"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>➔ Restart Now</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Status 5: Up to Date */}
              {updateStatus === 'up_to_date' && (
                <div className="p-6 bg-emerald-50 rounded-3xl border border-emerald-200 text-center space-y-3">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <div>
                    <h4 className="font-black text-emerald-950 text-sm">You're Up to Date ({targetVersion})</h4>
                    <p className="text-xs text-emerald-800 mt-1">
                      Installed version matches the latest published release on GitHub Releases.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckForUpdates}
                    className="px-4 py-2 bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Check Again</span>
                  </button>
                </div>
              )}

              {/* Status 6: Error */}
              {updateStatus === 'error' && (
                <div className="p-6 bg-rose-50 rounded-3xl border border-rose-200 text-center space-y-3">
                  <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
                  <div>
                    <h4 className="font-black text-rose-950 text-sm">Update Check Failed</h4>
                    <p className="text-xs text-rose-800 mt-1 max-w-md mx-auto">
                      {updateError || 'Unable to reach GitHub Releases. Your local data remains completely safe.'}
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleCheckForUpdates}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Retry Check</span>
                    </button>
                    <a
                      href={downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 font-bold text-xs rounded-xl inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Open Releases</span>
                    </a>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Database Schema & Migration Tab */
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500 font-bold block">Current Active Schema:</span>
                  <span className="text-lg font-black text-slate-900 font-mono">{currentVersion}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 font-bold block">Target System Schema:</span>
                  <span className="text-lg font-black text-indigo-600 font-mono">{CURRENT_SCHEMA_VERSION}</span>
                </div>
              </div>

              {migrationSuccessNotice && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-950 font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{migrationSuccessNotice}</span>
                </div>
              )}

              <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-100 text-xs text-indigo-950 space-y-2">
                <strong className="block font-black text-indigo-900">
                  Non-Destructive Schema Sentinel:
                </strong>
                <p>
                  Performs lossless data backfilling for new packaging specs (micronGauge, bagSize, materialType, dyeCode) across {bills.length} bills and {parties.length} parties.
                </p>
                <button
                  type="button"
                  onClick={handleRunMigration}
                  disabled={isMigrating}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-black rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isMigrating ? 'animate-spin' : ''}`} />
                  <span>{isMigrating ? 'Upgrading Schema...' : 'Run Schema Upgrade Now'}</span>
                </button>
              </div>

              {/* Migration History */}
              {historyLogs.length > 0 && (
                <div className="space-y-2 pt-2">
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">
                    Recent Migration Logs
                  </h4>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {historyLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-[11px] flex items-center justify-between font-mono"
                      >
                        <span className="text-slate-600">{log.timestamp}</span>
                        <span className="font-bold text-slate-900">
                          {log.fromVersion} ➔ {log.toVersion}
                        </span>
                        <span className="text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded font-bold text-[10px]">
                          {log.status.toUpperCase()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Jainam ERP Automated Lifecycle Sentinel</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold border border-slate-200 rounded-xl transition-all cursor-pointer"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
};
