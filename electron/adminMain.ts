import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import * as fs from 'fs/promises';
import { setupAutoUpdater } from './updater';

let adminWindow: BrowserWindow | null = null;
const DB_FILE_PATH = path.join(app.getPath('userData'), 'jainam_erp_db.json');

async function createAdminWindow() {
  adminWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 600,
    title: 'Jainam ERP - Master Admin Control Hub (By JCA Services)',
    icon: path.join(__dirname, '../public/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  // Load app with admin mode parameter
  if (process.env.VITE_DEV_SERVER_URL) {
    adminWindow.loadURL(`${process.env.VITE_DEV_SERVER_URL}?mode=admin`);
  } else {
    adminWindow.loadFile(path.join(__dirname, '../dist/index.html'), { query: { mode: 'admin' } });
  }

  adminWindow.on('closed', () => {
    adminWindow = null;
  });

  // Initialize Updater
  setupAutoUpdater(adminWindow);
}

app.whenReady().then(createAdminWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (adminWindow === null) {
    createAdminWindow();
  }
});

// Native IPC for Admin Hub
ipcMain.handle('load-admin-db', async () => {
  try {
    const data = await fs.readFile(DB_FILE_PATH, 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
});

ipcMain.handle('save-admin-db', async (event, data: any) => {
  try {
    await fs.mkdir(path.dirname(DB_FILE_PATH), { recursive: true });
    await fs.writeFile(DB_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return { success: true, message: 'Admin state updated successfully.' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});
