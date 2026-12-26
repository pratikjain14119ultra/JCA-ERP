const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const fsPromises = fs.promises;
const writeFileAtomic = require('write-file-atomic');

let mainWindow = null;
let isQuittingForUpdate = false;
let isUpdateDownloaded = false;
let isDownloadInProgress = false;

const USER_DATA_PATH = app.getPath('userData');
const DB_PATH = path.join(USER_DATA_PATH, 'jainam_erp_db.json');
const SQLITE_DB_PATH = path.join(USER_DATA_PATH, 'jainam_erp.sqlite');
const BACKUP_DIR_PATH = path.join(USER_DATA_PATH, 'backups');

const isAdminMode = process.argv.includes('--mode=admin') || process.env.ELECTRON_MODE === 'admin';

function createWindow() {
  const preloadPath = path.join(__dirname, 'electron/preload.js');
  const hasPreload = fs.existsSync(preloadPath);

  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: isAdminMode
      ? 'Jainam ERP - Master Admin Control Hub Executable'
      : 'Jainam ERP — Enterprise Business & Manufacturing ERP by JCA Services',
    autoHideMenuBar: false,
    icon: path.join(__dirname, 'public/favicon.ico'),
    webPreferences: {
      preload: hasPreload ? preloadPath : undefined,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      sandbox: false,
    },
    show: false,
  });

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev && process.env.ELECTRON_START_URL) {
    const startUrl = isAdminMode
      ? `${process.env.ELECTRON_START_URL}?mode=admin`
      : process.env.ELECTRON_START_URL;
    mainWindow.loadURL(startUrl);
  } else {
    const indexPath = path.join(__dirname, 'dist/index.html');
    if (fs.existsSync(indexPath)) {
      if (isAdminMode) {
        mainWindow.loadFile(indexPath, { query: { mode: 'admin' } });
      } else {
        mainWindow.loadFile(indexPath);
      }
    } else {
      mainWindow.loadURL(isAdminMode ? 'http://localhost:3000?mode=admin' : 'http://localhost:3000');
    }
  }

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('http:') ||
      url.startsWith('https:') ||
      url.startsWith('mailto:') ||
      url.startsWith('https://wa.me/')
    ) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.on('close', () => {
    if (isQuittingForUpdate) return;
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', () => {
  // Never block exit when restarting to apply an update
});

app.on('window-all-closed', () => {
  if (isQuittingForUpdate) return;
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/* ==========================================================================
   DESKTOP IPC & ATOMIC DISK PERSISTENCE HANDLERS (SAFE CONCURRENCY GUARD)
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
  } catch (error) {
    console.error('Error fetching system printers:', error);
    return [];
  }
});

// 2. Silent Thermal Receipt Printing (POS 80mm / 58mm)
ipcMain.handle('print-thermal-receipt', async (event, options = {}) => {
  if (!mainWindow) return { success: false, error: 'Main window unavailable' };

  try {
    const printWindow = new BrowserWindow({
      show: false,
      webPreferences: { nodeIntegration: false, contextIsolation: true },
    });

    const data = options.data || {};
    const html =
      options.htmlContent ||
      `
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
          <div class="header">JAINAM ERP</div>
          <div style="text-align: center; font-size: 9px;">by JCA Services • Dual-Costing ERP</div>
          <div class="line"></div>
          <div>Invoice #: ${data.billNumber || 'POS-001'}</div>
          <div>Date: ${data.date || new Date().toLocaleDateString()}</div>
          <div>Customer: ${data.customerName || 'Cash Party'}</div>
          <div class="line"></div>
          <div class="row bold"><span>Item</span><span>Amt (INR)</span></div>
          ${(data.items || [])
            .map(
              (i) => `
            <div class="row">
              <span>${i.description} (${i.sellQty} ${i.sellUnit})</span>
              <span>${i.sellAmount}</span>
            </div>
          `
            )
            .join('')}
          <div class="line"></div>
          <div class="row bold"><span>Total Payable</span><span>INR ${data.totalSaleAmount || 0}</span></div>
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
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// 3. Native Disk DB Load
ipcMain.handle('load-local-db', async () => {
  try {
    const exists = await fsPromises
      .access(DB_PATH)
      .then(() => true)
      .catch(() => false);
    if (!exists) return null;
    const data = await fsPromises.readFile(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error loading Electron disk DB:', error);
    return null;
  }
});

// 4. Safe Atomic Database Persistence Guard (Prevents concurrency collisions)
ipcMain.handle('save-database-state', async (event, data) => {
  try {
    await fsPromises.mkdir(USER_DATA_PATH, { recursive: true });
    await writeFileAtomic(DB_PATH, JSON.stringify(data, null, 2), { encoding: 'utf8' });

    // Daily Backup Snapshot in userData/backups
    await fsPromises.mkdir(BACKUP_DIR_PATH, { recursive: true });
    const todayStr = new Date().toISOString().split('T')[0];
    const backupFilePath = path.join(BACKUP_DIR_PATH, `jainam_erp_backup_${todayStr}.json`);
    await writeFileAtomic(backupFilePath, JSON.stringify(data, null, 2), { encoding: 'utf8' });

    return { success: true, message: 'Atomic DB write completed successfully' };
  } catch (err) {
    console.error('Atomic DB write failed:', err);
    return { success: false, error: err.message };
  }
});

// Compatibility alias for save-local-db
ipcMain.handle('save-local-db', async (event, data) => {
  try {
    await fsPromises.mkdir(USER_DATA_PATH, { recursive: true });
    await writeFileAtomic(DB_PATH, JSON.stringify(data, null, 2), { encoding: 'utf8' });

    await fsPromises.mkdir(BACKUP_DIR_PATH, { recursive: true });
    const todayStr = new Date().toISOString().split('T')[0];
    const backupFilePath = path.join(BACKUP_DIR_PATH, `jainam_erp_backup_${todayStr}.json`);
    await writeFileAtomic(backupFilePath, JSON.stringify(data, null, 2), { encoding: 'utf8' });

    return { success: true, message: 'Saved to native local disk & backup generated' };
  } catch (error) {
    console.error('Error saving Electron disk DB:', error);
    return { success: false, error: error.message };
  }
});

// 5. Admin Specific DB Load / Save
ipcMain.handle('load-admin-db', async () => {
  try {
    const exists = await fsPromises
      .access(DB_PATH)
      .then(() => true)
      .catch(() => false);
    if (!exists) return null;
    const data = await fsPromises.readFile(DB_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    return null;
  }
});

ipcMain.handle('save-admin-db', async (event, data) => {
  try {
    await fsPromises.mkdir(USER_DATA_PATH, { recursive: true });
    await writeFileAtomic(DB_PATH, JSON.stringify(data, null, 2), { encoding: 'utf8' });
    return { success: true, message: 'Admin state updated atomically.' };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// 6. SQLite Relational Provider Handlers (better-sqlite3 / sql.js desktop support)
let desktopSqliteDb = null;
let desktopDriverType = 'none';

async function initDesktopSqlite() {
  if (desktopSqliteDb) return desktopSqliteDb;
  
  // Try loading better-sqlite3 first
  try {
    const BetterSqlite3 = require('better-sqlite3');
    desktopSqliteDb = new BetterSqlite3(SQLITE_DB_PATH);
    desktopDriverType = 'better-sqlite3';
    console.log('[Electron SQLite] better-sqlite3 loaded at:', SQLITE_DB_PATH);
  } catch (e) {
    // Fall back to sql.js if better-sqlite3 native binary not compiled
    try {
      const initSqlJs = require('sql.js');
      const SQL = await initSqlJs();
      let buffer = null;
      if (fs.existsSync(SQLITE_DB_PATH)) {
        buffer = fs.readFileSync(SQLITE_DB_PATH);
      }
      desktopSqliteDb = buffer ? new SQL.Database(buffer) : new SQL.Database();
      desktopDriverType = 'sql.js (WebAssembly)';
      console.log('[Electron SQLite] sql.js WebAssembly loaded');
    } catch (err) {
      console.warn('[Electron SQLite] SQLite provider not active:', err.message);
    }
  }

  // Ensure tables exist (aligned 1:1 with src/utils/database.ts SCHEMA_SQL)
  if (desktopSqliteDb) {
    const schemaSql = `
      CREATE TABLE IF NOT EXISTS bills (
        id TEXT PRIMARY KEY,
        bill_number TEXT,
        master_ref_no TEXT,
        date TEXT,
        due_date TEXT,
        customer_id TEXT,
        customer_name TEXT,
        customer_city TEXT,
        customer_tax_type TEXT,
        manufacturer_id TEXT,
        manufacturer_name TEXT,
        manufacturer_tax_type TEXT,
        order_status TEXT,
        category TEXT,
        stereo_dye_cost REAL DEFAULT 0,
        stereo_dye_sale REAL DEFAULT 0,
        dye_code TEXT,
        subtotal_sale REAL DEFAULT 0,
        gst_amount_sale REAL DEFAULT 0,
        total_sale_amount REAL DEFAULT 0,
        subtotal_cost REAL DEFAULT 0,
        gst_amount_cost REAL DEFAULT 0,
        total_cost_amount REAL DEFAULT 0,
        net_profit REAL DEFAULT 0,
        profit_margin_percent REAL DEFAULT 0,
        customer_paid_amount REAL DEFAULT 0,
        customer_balance_due REAL DEFAULT 0,
        manufacturer_paid_amount REAL DEFAULT 0,
        manufacturer_balance_due REAL DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      );
      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        bill_id TEXT NOT NULL,
        description TEXT,
        bag_size TEXT,
        micron_gauge TEXT,
        material_type TEXT,
        dye_code TEXT,
        buy_unit TEXT,
        sell_unit TEXT,
        buy_qty REAL DEFAULT 0,
        sell_qty REAL DEFAULT 0,
        conversion_factor REAL DEFAULT 1,
        buy_rate REAL DEFAULT 0,
        buy_amount REAL DEFAULT 0,
        sell_rate REAL DEFAULT 0,
        sell_amount REAL DEFAULT 0,
        item_margin REAL DEFAULT 0,
        item_margin_percent REAL DEFAULT 0,
        cost_per_sell_unit REAL DEFAULT 0,
        FOREIGN KEY(bill_id) REFERENCES bills(id) ON DELETE CASCADE
      );
      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        bill_id TEXT NOT NULL,
        party_type TEXT NOT NULL,
        date TEXT,
        amount REAL DEFAULT 0,
        mode TEXT,
        reference_no TEXT,
        notes TEXT,
        FOREIGN KEY(bill_id) REFERENCES bills(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_items_bill_id ON items(bill_id);
      CREATE INDEX IF NOT EXISTS idx_items_description ON items(description);
      CREATE INDEX IF NOT EXISTS idx_items_material ON items(material_type);
      CREATE INDEX IF NOT EXISTS idx_payments_bill_id ON payments(bill_id);
      CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(date);
      CREATE INDEX IF NOT EXISTS idx_bills_customer ON bills(customer_name);
      CREATE INDEX IF NOT EXISTS idx_bills_manufacturer ON bills(manufacturer_name);
    `;
    if (desktopDriverType === 'better-sqlite3') {
      desktopSqliteDb.exec(schemaSql);
    } else if (desktopSqliteDb.run) {
      desktopSqliteDb.run(schemaSql);
    }
  }

  return desktopSqliteDb;
}

ipcMain.handle('get-sqlite-status', async () => {
  await initDesktopSqlite();
  let fileSizeBytes = 0;
  try {
    if (fs.existsSync(SQLITE_DB_PATH)) {
      fileSizeBytes = fs.statSync(SQLITE_DB_PATH).size;
    }
  } catch (e) {}

  return {
    driver: desktopDriverType,
    dbPath: SQLITE_DB_PATH,
    isPersistent: true,
    fileSizeBytes
  };
});

ipcMain.handle('query-sqlite', async (event, { sql, params = [] }) => {
  await initDesktopSqlite();
  if (!desktopSqliteDb) {
    return { success: false, error: 'Desktop SQLite provider unavailable' };
  }

  const startTime = Date.now();
  const trimmedSql = String(sql || '').trim();
  const isReadQuery = /^(SELECT|PRAGMA|EXPLAIN|WITH)\b/i.test(trimmedSql);

  try {
    if (desktopDriverType === 'better-sqlite3') {
      const stmt = desktopSqliteDb.prepare(trimmedSql);
      if (isReadQuery) {
        const rows = stmt.all(...params);
        const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
        return {
          success: true,
          columns,
          rows,
          rowCount: rows.length,
          executionMs: Date.now() - startTime,
          driver: desktopDriverType
        };
      } else {
        const info = stmt.run(...params);
        return {
          success: true,
          columns: [],
          rows: [],
          rowCount: 0,
          changes: info?.changes || 0,
          lastInsertRowid: info?.lastInsertRowid ? Number(info.lastInsertRowid) : 0,
          executionMs: Date.now() - startTime,
          driver: desktopDriverType
        };
      }
    } else {
      if (isReadQuery) {
        const stmt = desktopSqliteDb.prepare(trimmedSql);
        if (params.length > 0) stmt.bind(params);
        const rows = [];
        let columns = [];
        while (stmt.step()) {
          const row = stmt.getAsObject();
          if (columns.length === 0) columns = Object.keys(row);
          rows.push(row);
        }
        stmt.free();
        return {
          success: true,
          columns,
          rows,
          rowCount: rows.length,
          executionMs: Date.now() - startTime,
          driver: desktopDriverType
        };
      } else {
        if (params.length > 0) {
          desktopSqliteDb.run(trimmedSql, params);
        } else {
          desktopSqliteDb.run(trimmedSql);
        }
        const changes = typeof desktopSqliteDb.getRowsModified === 'function' ? desktopSqliteDb.getRowsModified() : 0;
        // Persist sql.js changes to disk safely
        try {
          if (typeof desktopSqliteDb.export === 'function') {
            const exported = Buffer.from(desktopSqliteDb.export());
            await fsPromises.mkdir(USER_DATA_PATH, { recursive: true });
            await writeFileAtomic(SQLITE_DB_PATH, exported);
          }
        } catch (persistErr) {
          console.warn('[Electron SQLite] Failed persisting sql.js snapshot:', persistErr.message);
        }
        return {
          success: true,
          columns: [],
          rows: [],
          rowCount: 0,
          changes,
          executionMs: Date.now() - startTime,
          driver: desktopDriverType
        };
      }
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// Export SQLite Database File to User-Specified Path
ipcMain.handle('export-sqlite-file', async (event, options = {}) => {
  try {
    await initDesktopSqlite();
    let targetPath = options.targetPath;

    if (!targetPath && mainWindow) {
      const saveRes = await dialog.showSaveDialog(mainWindow, {
        title: 'Export SQLite Database File',
        defaultPath: path.join(app.getPath('documents'), `jainam_erp_backup_${Date.now()}.sqlite`),
        filters: [
          { name: 'SQLite Database', extensions: ['sqlite', 'db'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });
      if (saveRes.canceled || !saveRes.filePath) {
        return { success: false, canceled: true };
      }
      targetPath = saveRes.filePath;
    }

    if (!targetPath) {
      return { success: false, error: 'No target file path specified' };
    }

    if (fs.existsSync(SQLITE_DB_PATH)) {
      await fsPromises.copyFile(SQLITE_DB_PATH, targetPath);
      return { success: true, savedPath: targetPath };
    } else {
      return { success: false, error: 'Source SQLite database file does not exist on disk yet' };
    }
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// 7. OTA Auto-Update Handlers (electron-updater + 1-hour background polling)
let autoUpdater = null;
try {
  autoUpdater = require('electron-updater').autoUpdater;
} catch (e) {
  console.log('[ElectronMain] electron-updater module not active');
}

function compareSemver(v1, v2) {
  const clean = (v) => String(v || '0.0.0').replace(/^v/i, '').split('-')[0];
  const p1 = clean(v1).split('.').map((n) => parseInt(n, 10) || 0);
  const p2 = clean(v2).split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(p1.length, p2.length);
  for (let i = 0; i < maxLen; i++) {
    const a = p1[i] || 0;
    const b = p2[i] || 0;
    if (a > b) return 1;
    if (a < b) return -1;
  }
  return 0;
}

function normalizeReleaseNotes(rawNotes) {
  if (Array.isArray(rawNotes)) {
    return rawNotes
      .map((item) => (typeof item === 'string' ? item : item?.note || ''))
      .map((s) => s.replace(/<[^>]+>/g, '').trim())
      .filter(Boolean);
  }
  if (typeof rawNotes === 'string' && rawNotes.trim()) {
    return rawNotes
      .replace(/<[^>]+>/g, '')
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);
  }
  return ['System performance, stability, and zero data-loss updates.'];
}

function sendUpdateError(message) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('update-error', { message });
  }
}

function performQuitAndInstall() {
  if (!autoUpdater) {
    app.relaunch();
    app.exit(0);
    return { success: true };
  }

  if (!isUpdateDownloaded) {
    const msg = 'Update package is still finalizing download. Please wait a moment and click Restart again.';
    console.warn('[ElectronMain] quitAndInstall requested before update-downloaded');
    sendUpdateError(msg);
    return { success: false, error: msg };
  }

  isQuittingForUpdate = true;
  console.log('[ElectronMain] Quitting to install update (isSilent=false, isForceRunAfter=true)...');

  setTimeout(() => {
    try {
      app.removeAllListeners('window-all-closed');
      for (const win of BrowserWindow.getAllWindows()) {
        if (win && !win.isDestroyed()) {
          win.removeAllListeners('close');
          win.destroy();
        }
      }
      autoUpdater.quitAndInstall(false, true);
    } catch (err) {
      isQuittingForUpdate = false;
      const msg = err?.message || 'Failed to launch the update installer.';
      console.error('[ElectronMain] autoUpdater.quitAndInstall error:', err);
      if (mainWindow && !mainWindow.isDestroyed()) {
        sendUpdateError(msg);
      } else {
        dialog.showErrorBox('Jainam ERP Update Error', msg);
      }
    }
  }, 150);

  return { success: true };
}

if (autoUpdater) {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.disableDifferentialDownload = true;
  autoUpdater.logger = console;

  autoUpdater.on('checking-for-update', () => {
    console.log('[ElectronMain] autoUpdater: checking-for-update...');
  });

  autoUpdater.on('update-available', (info) => {
    console.log('[ElectronMain] autoUpdater: update-available ->', info?.version);
    isDownloadInProgress = true;
    isUpdateDownloaded = false;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app-update-downloading', info);
      mainWindow.webContents.send('update-available', info);
    }
  });

  autoUpdater.on('update-not-available', (info) => {
    console.log('[ElectronMain] autoUpdater: update-not-available ->', info?.version);
    isDownloadInProgress = false;
  });

  autoUpdater.on('download-progress', (progressObj) => {
    isDownloadInProgress = true;
    const total = Number(progressObj?.total || 0);
    const transferred = Number(progressObj?.transferred || 0);
    const bytesPerSecond = Number(progressObj?.bytesPerSecond || 0);
    const rawPercent = progressObj?.percent || (total > 0 ? (transferred / total) * 100 : 0);
    const percent = Math.max(0, Math.min(100, Math.round(rawPercent)));
    const transferredMB = Number((transferred / (1024 * 1024)).toFixed(1));
    const totalMB = Number((total / (1024 * 1024)).toFixed(1));
    const speedMBs = Number((bytesPerSecond / (1024 * 1024)).toFixed(1));

    const payload = {
      percent,
      transferred,
      total,
      bytesPerSecond,
      transferredMB,
      totalMB,
      speedMBs,
    };

    console.log(
      `[ElectronMain] autoUpdater: download-progress ${percent}% (${transferredMB}/${totalMB} MB @ ${speedMBs} MB/s)`
    );

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('download-progress', payload);
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    console.log('[ElectronMain] autoUpdater: update-downloaded ->', info?.version);
    isDownloadInProgress = false;
    isUpdateDownloaded = true;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('app-update-ready', info);
      mainWindow.webContents.send('update-downloaded', info);
    }
  });

  autoUpdater.on('error', (err) => {
    isDownloadInProgress = false;
    const message = err?.message || String(err || 'Unable to check or download software update.');
    console.error('[ElectronMain] autoUpdater error:', message);
    sendUpdateError(message);
  });

  // Background check 5-10 seconds after startup (7s) and 1-hour interval polling
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.error('[ElectronMain] startup checkForUpdates failed:', err?.message || err);
    });
  }, 7000);

  setInterval(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.error('[ElectronMain] interval checkForUpdates failed:', err?.message || err);
    });
  }, 3600000);
}

// Stage 2 IPC Event to apply downloaded update and restart
ipcMain.on('apply-app-update', () => {
  performQuitAndInstall();
});

ipcMain.handle('check-for-updates', async () => {
  const currentVersion = app.getVersion();
  if (autoUpdater) {
    try {
      const res = await autoUpdater.checkForUpdates();
      const remoteVersion = res?.updateInfo?.version || currentVersion;
      const hasUpdate = Boolean(remoteVersion && compareSemver(remoteVersion, currentVersion) > 0);
      return {
        hasUpdate,
        version: remoteVersion,
        currentVersion,
        releaseNotes: normalizeReleaseNotes(res?.updateInfo?.releaseNotes),
      };
    } catch (e) {
      return {
        hasUpdate: false,
        version: currentVersion,
        currentVersion,
        error: e?.message || 'Failed to check for updates.',
      };
    }
  }
  return {
    hasUpdate: false,
    version: currentVersion,
    currentVersion,
    releaseNotes: ['Jainam ERP (by JCA Services) is fully up to date with zero data loss protection.'],
  };
});

ipcMain.handle('download-update', async () => {
  if (autoUpdater) {
    if (isUpdateDownloaded) {
      return { success: true, message: 'Update is already downloaded and ready to install.' };
    }
    if (isDownloadInProgress) {
      return { success: true, message: 'Update download is already in progress.' };
    }
    try {
      isDownloadInProgress = true;
      await autoUpdater.downloadUpdate();
      return { success: true, message: 'Update downloaded silently in background.' };
    } catch (e) {
      isDownloadInProgress = false;
      const msg = e?.message || 'Failed to download update package.';
      sendUpdateError(msg);
      return { success: false, error: msg };
    }
  }
  return { success: false, error: 'Desktop auto-updater is not active in this runtime.' };
});

ipcMain.handle('quit-and-install', async () => {
  return performQuitAndInstall();
});
