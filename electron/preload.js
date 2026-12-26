const { contextBridge, ipcRenderer } = require('electron');

// Expose safe desktop IPC APIs to window.electronAPI
contextBridge.exposeInMainWorld('electronAPI', {
  // System Printers
  getSystemPrinters: () => ipcRenderer.invoke('get-system-printers'),

  // Silent Thermal Print
  printThermalReceipt: (options) =>
    ipcRenderer.invoke('print-thermal-receipt', options),

  // Local Disk Storage Engine (Atomic safe writes)
  loadLocalDb: () => ipcRenderer.invoke('load-local-db'),
  saveLocalDb: (data) => ipcRenderer.invoke('save-local-db', data),
  saveDatabaseState: (data) => ipcRenderer.invoke('save-database-state', data),
  loadAdminDb: () => ipcRenderer.invoke('load-admin-db'),
  saveAdminDb: (data) => ipcRenderer.invoke('save-admin-db', data),

  // SQLite Relational Database Engine Bridge
  getSqliteStatus: () => ipcRenderer.invoke('get-sqlite-status'),
  querySqlite: (options) => ipcRenderer.invoke('query-sqlite', options),
  exportSqliteFile: (options) => ipcRenderer.invoke('export-sqlite-file', options),

  // OTA Auto-Update Bridge
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  quitAndInstall: () => ipcRenderer.invoke('quit-and-install'),
  applyAppUpdate: () => ipcRenderer.send('apply-app-update'),
  onUpdateAvailable: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('update-available', handler);
    return () => ipcRenderer.removeListener('update-available', handler);
  },
  onAppUpdateDownloading: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('app-update-downloading', handler);
    return () => ipcRenderer.removeListener('app-update-downloading', handler);
  },
  onUpdateProgress: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('download-progress', handler);
    return () => ipcRenderer.removeListener('download-progress', handler);
  },
  onUpdateDownloaded: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('update-downloaded', handler);
    return () => ipcRenderer.removeListener('update-downloaded', handler);
  },
  onAppUpdateReady: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('app-update-ready', handler);
    return () => ipcRenderer.removeListener('app-update-ready', handler);
  },
  onUpdateError: (callback) => {
    const handler = (_event, value) => callback(value);
    ipcRenderer.on('update-error', handler);
    return () => ipcRenderer.removeListener('update-error', handler);
  },
});
