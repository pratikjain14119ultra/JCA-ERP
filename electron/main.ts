import { app, BrowserWindow, ipcMain, Dialog, printer } from 'electron';
import * as path from 'path';
import * as fs from 'fs/promises';
import { setupAutoUpdater } from './updater';

let mainWindow: BrowserWindow | null = null;
const DB_FILE_PATH = path.join(app.getPath('userData'), 'jainam_erp_db.json');
const BACKUP_DIR_PATH = path.join(app.getPath('userData'), 'backups');

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1366,
    height: 768,
    minWidth: 1024,
    minHeight: 600,
    title: 'Jainam ERP (By JCA Services) - Packaging & Accounting ERP',
    icon: path.join(__dirname, '../public/icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  // Load Vite Dev Server in dev mode or index.html in production
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Initialize Auto Updater
  setupAutoUpdater(mainWindow);
}

// App Lifecycle
app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

/* ==========================================================================
   ELECTRON NATIVE IPC HANDLERS
   ========================================================================== */

// 1. Get List of System Printers
ipcMain.handle('get-system-printers', async () => {
  if (!mainWindow) return [];
  try {
    const printers = await mainWindow.webContents.getPrintersAsync();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: p.isDefault,
      status: p.status,
    }));
  } catch (error: any) {
    console.error('Error fetching system printers:', error);
    return [];
  }
});

// 2. Silent Thermal Receipt Printing (POS 80mm / 58mm)
ipcMain.handle('print-thermal-receipt', async (event, options: { printerName?: string; htmlContent?: string; data?: any }) => {
  if (!mainWindow) return { success: false, error: 'Main window unavailable' };

  try {
    // Create hidden printing window
    const printWindow = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true },
    });

    const html = options.htmlContent || `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: monospace; width: 78mm; margin: 0; padding: 5px; font-size: 11px; }
            .header { text-align: center; font-weight: bold; font-size: 14px; margin-bottom: 5px; }
            .line { border-bottom: 1px dashed #000; margin: 4px 0; }
            .row { display: flex; justify-content: space-between; }
            .bold { font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="header">${options.data?.companyName || 'JAINAM ERP'}</div>
          <div style="text-align: center; font-size: 9px;">By JCA Services • Jainam Corp & Allied Services</div>
          <div class="line"></div>
          <div>Invoice #: ${options.data?.billNumber || 'POS-001'}</div>
          <div>Date: ${options.data?.date || new Date().toLocaleDateString()}</div>
          <div>Customer: ${options.data?.customerName || 'Cash Party'}</div>
          <div class="line"></div>
          <div class="row bold"><span>Item</span><span>Amt (INR)</span></div>
          ${(options.data?.items || []).map((i: any) => `
            <div class="row">
              <span>${i.description} (${i.sellQty} ${i.sellUnit})</span>
              <span>${i.sellAmount}</span>
            </div>
          `).join('')}
          <div class="line"></div>
          <div class="row bold"><span>Total Payable</span><span>INR ${options.data?.totalSaleAmount || 0}</span></div>
          <div class="line"></div>
          <div style="text-align: center; margin-top: 8px;">Thank You! Visit Again</div>
        </body>
      </html>
    `;

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    return new Promise((resolve) => {
      printWindow.webContents.print(
        {
          silent: true,
          deviceName: options.printerName || '',
          margins: { marginType: 'none' },
        },
        (success, failureReason) => {
          printWindow.close();
          if (success) {
            resolve({ success: true, message: 'Thermal receipt printed silently' });
          } else {
            resolve({ success: false, error: failureReason });
          }
        }
      );
    });
  } catch (err: any) {
    return { success: false, error: err.message };
  }
});

// 3. Native Disk DB Load
ipcMain.handle('load-local-db', async () => {
  try {
    const exists = await fs.access(DB_FILE_PATH).then(() => true).catch(() => false);
    if (!exists) return null;
    const data = await fs.readFile(DB_FILE_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (error: any) {
    console.error('Error loading Electron disk DB:', error);
    return null;
  }
});

// 4. Native Disk DB Save & Automatic Snapshot Backup
ipcMain.handle('save-local-db', async (event, data: any) => {
  try {
    await fs.mkdir(path.dirname(DB_FILE_PATH), { recursive: true });
    await fs.writeFile(DB_FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');

    // Create Daily Backup in /backups
    await fs.mkdir(BACKUP_DIR_PATH, { recursive: true });
    const todayStr = new Date().toISOString().split('T')[0];
    const backupFilePath = path.join(BACKUP_DIR_PATH, `jainam_erp_backup_${todayStr}.json`);
    await fs.writeFile(backupFilePath, JSON.stringify(data, null, 2), 'utf-8');

    return { success: true, message: 'Saved to native local disk & backup generated' };
  } catch (error: any) {
    console.error('Error saving Electron disk DB:', error);
    return { success: false, error: error.message };
  }
});
