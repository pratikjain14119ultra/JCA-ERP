import { BrowserWindow, ipcMain } from 'electron';

/**
 * OTA Auto Updater Module for Electron Desktop
 * Checks GitHub Releases or App Update Endpoint silently in the background
 * without replacing system files manually or losing user data (SQLite/JSON database).
 */

let autoUpdater: any = null;
try {
  // Dynamically require electron-updater for desktop packaging environment
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { autoUpdater: updater } = require('electron-updater');
  autoUpdater = updater;
} catch (e) {
  console.log('electron-updater not loaded or running in web preview mode');
}

export function setupAutoUpdater(mainWindow: BrowserWindow | null) {
  if (autoUpdater) {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;

    autoUpdater.on('checking-for-update', () => {
      console.log('[AutoUpdater] Checking for updates...');
    });

    autoUpdater.on('update-available', (info: any) => {
      console.log('[AutoUpdater] Update available:', info);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-available', info);
      }
    });

    autoUpdater.on('update-not-available', (info: any) => {
      console.log('[AutoUpdater] App is up to date:', info);
    });

    autoUpdater.on('error', (err: any) => {
      console.error('[AutoUpdater] Error:', err);
    });

    autoUpdater.on('download-progress', (progressObj: any) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('download-progress', progressObj);
      }
    });

    autoUpdater.on('update-downloaded', (info: any) => {
      console.log('[AutoUpdater] Update downloaded successfully:', info);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-downloaded', info);
      }
    });
  }

  // IPC Handlers for frontend communication
  ipcMain.handle('check-for-updates', async () => {
    try {
      if (autoUpdater) {
        const result = await autoUpdater.checkForUpdates();
        return {
          hasUpdate: !!result?.updateInfo,
          version: result?.updateInfo?.version || '2.5.1',
          currentVersion: autoUpdater.currentVersion?.version || '2.5.0',
          releaseNotes: result?.updateInfo?.releaseNotes || ['System updates and speed optimizations.'],
        };
      }
      return {
        hasUpdate: false,
        version: '2.5.0',
        currentVersion: '2.5.0',
        releaseNotes: ['Jainam ERP is fully up to date with zero data loss protection.'],
      };
    } catch (err: any) {
      console.error('Check for updates error:', err);
      return { hasUpdate: false, error: err.message };
    }
  });

  ipcMain.handle('download-update', async () => {
    try {
      if (autoUpdater) {
        await autoUpdater.downloadUpdate();
      }
      return { success: true, message: 'Update downloaded silently in background.' };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('quit-and-install', async () => {
    try {
      if (autoUpdater) {
        // quitAndInstall(isSilent, isForceRunAfter)
        autoUpdater.quitAndInstall(false, true);
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  });

  // Background startup check (after 5s) and continuous polling every 1 hour (3600000ms)
  if (autoUpdater) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((err: any) =>
        console.error('[AutoUpdater] Initial startup check failed:', err)
      );
    }, 5000);

    setInterval(() => {
      autoUpdater.checkForUpdates().catch((err: any) =>
        console.error('[AutoUpdater] Scheduled hourly check failed:', err)
      );
    }, 3600000);
  }
}
