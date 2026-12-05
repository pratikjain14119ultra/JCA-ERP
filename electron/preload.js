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
  onUpdateAvailable: (callback) =>
    ipcRenderer.on('update-available', (_event, value) => callback(value)),
  onAppUpdateDownloading: (callback) =>
    ipcRenderer.on('app-update-downloading', (_event, value) => callback(value)),
  onUpdateProgress: (callback) =>
    ipcRenderer.on('download-progress', (_event, value) => callback(value)),
  onUpdateDownloaded: (callback) =>
    ipcRenderer.on('update-downloaded', (_event, value) => callback(value)),
  onAppUpdateReady: (callback) =>
    ipcRenderer.on('app-update-ready', (_event, value) => callback(value)),
});
