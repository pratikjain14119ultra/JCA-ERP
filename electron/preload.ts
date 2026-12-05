import { contextBridge, ipcRenderer } from 'electron';

// Expose safe desktop IPC APIs to window.electronAPI
contextBridge.exposeInMainWorld('electronAPI', {
  // System Printers
  getSystemPrinters: () => ipcRenderer.invoke('get-system-printers'),

  // Silent Thermal Print
  printThermalReceipt: (options: { printerName?: string; htmlContent?: string; data?: any }) =>
    ipcRenderer.invoke('print-thermal-receipt', options),

  // Local Disk Storage Engine
  loadLocalDb: () => ipcRenderer.invoke('load-local-db'),
  saveLocalDb: (data: any) => ipcRenderer.invoke('save-local-db', data),

  // OTA Auto-Update Bridge
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  quitAndInstall: () => ipcRenderer.invoke('quit-and-install'),
  onUpdateAvailable: (callback: (info: any) => void) =>
    ipcRenderer.on('update-available', (_event, value) => callback(value)),
  onUpdateDownloaded: (callback: (info: any) => void) =>
    ipcRenderer.on('update-downloaded', (_event, value) => callback(value)),
});
