import path from "path";
import fs from "fs";
import fsPromises from "fs/promises";
import initSqlJs, { Database, SqlJsStatic } from "sql.js";

export interface SqliteStatus {
  driver: "better-sqlite3" | "sql.js (WebAssembly)";
  dbPath: string;
  isPersistent: boolean;
  totalBills: number;
  totalItems: number;
  totalPayments: number;
  fileSizeBytes: number;
  lastSyncedAt?: string;
}

export interface QueryResult {
  columns: string[];
  rows: any[];
  rowCount: number;
  executionMs: number;
  driver: string;
}

class SqliteDbService {
  private db: any = null;
  private sqlJsEngine: SqlJsStatic | null = null;
  private driverType: "better-sqlite3" | "sql.js (WebAssembly)" = "sql.js (WebAssembly)";
  private dbPath: string;
  private isInitialized = false;
  private lastSyncedAt: string | null = null;

  constructor() {
    this.dbPath = path.join(process.cwd(), "jainam_erp.sqlite");
  }

  /**
   * Initializes SQLite with better-sqlite3 if available on the system,
   * falling back smoothly to WebAssembly sql.js for sandboxed environments.
   */
  async init(): Promise<void> {
    if (this.isInitialized && this.db) {
      return;
    }

    // 1. Attempt to load native better-sqlite3 first
    try {
      // Dynamic import to avoid crash if native binary is not installed
      const betterSqlite3Module = await import("better-sqlite3").then(m => m.default || m);
      if (typeof betterSqlite3Module === "function") {
        this.db = new betterSqlite3Module(this.dbPath);
        this.driverType = "better-sqlite3";
        console.log("[SQLite Engine] Successfully loaded native better-sqlite3 database at:", this.dbPath);
      }
    } catch (e: any) {
      // Native module not compiled or missing in environment -> Use WebAssembly SQLite
      this.driverType = "sql.js (WebAssembly)";
    }

    // 2. If better-sqlite3 wasn't loaded, use WebAssembly sql.js
    if (!this.db) {
      try {
        this.sqlJsEngine = await initSqlJs();
        let existingBuffer: Buffer | null = null;
        try {
          if (fs.existsSync(this.dbPath)) {
            existingBuffer = await fsPromises.readFile(this.dbPath);
          }
        } catch {
          // File not created yet
        }

        this.db = existingBuffer ? new this.sqlJsEngine.Database(existingBuffer) : new this.sqlJsEngine.Database();
        this.driverType = "sql.js (WebAssembly)";
        console.log("[SQLite Engine] Loaded WebAssembly sql.js database provider (relational SQL active)");
      } catch (err: any) {
        console.error("[SQLite Engine] Failed to initialize SQLite engine:", err);
        throw err;
      }
    }

    this.createSchema();
    this.isInitialized = true;
  }

  private createSchema(): void {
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
        manufacturer_balance_due REAL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS bill_items (
        id TEXT PRIMARY KEY,
        bill_id TEXT,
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

      CREATE TABLE IF NOT EXISTS items (
        id TEXT PRIMARY KEY,
        bill_id TEXT,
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

      CREATE TABLE IF NOT EXISTS customer_payments (
        id TEXT PRIMARY KEY,
        bill_id TEXT,
        date TEXT,
        amount REAL,
        mode TEXT,
        reference_no TEXT,
        notes TEXT,
        FOREIGN KEY(bill_id) REFERENCES bills(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS manufacturer_payments (
        id TEXT PRIMARY KEY,
        bill_id TEXT,
        date TEXT,
        amount REAL,
        mode TEXT,
        reference_no TEXT,
        notes TEXT,
        FOREIGN KEY(bill_id) REFERENCES bills(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        bill_id TEXT,
        party_type TEXT,
        date TEXT,
        amount REAL,
        mode TEXT,
        reference_no TEXT,
        notes TEXT,
        FOREIGN KEY(bill_id) REFERENCES bills(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_bill_items_bill_id ON bill_items(bill_id);
      CREATE INDEX IF NOT EXISTS idx_bill_items_material ON bill_items(material_type);
      CREATE INDEX IF NOT EXISTS idx_bill_items_bag_size ON bill_items(bag_size);
      CREATE INDEX IF NOT EXISTS idx_items_bill_id ON items(bill_id);
      CREATE INDEX IF NOT EXISTS idx_items_description ON items(description);
      CREATE INDEX IF NOT EXISTS idx_items_material ON items(material_type);
      CREATE INDEX IF NOT EXISTS idx_payments_bill_id ON payments(bill_id);
      CREATE INDEX IF NOT EXISTS idx_bills_customer ON bills(customer_name);
      CREATE INDEX IF NOT EXISTS idx_bills_manufacturer ON bills(manufacturer_name);
      CREATE INDEX IF NOT EXISTS idx_bills_date ON bills(date);
    `;

    this.runExec(schemaSql);
  }

  private runExec(sql: string): void {
    if (!this.db) return;
    if (this.driverType === "better-sqlite3") {
      this.db.exec(sql);
    } else {
      this.db.run(sql);
    }
  }

  /**
   * Persists in-memory SQLite buffer to disk (for WebAssembly engine)
   */
  async persistToDisk(): Promise<void> {
    if (this.driverType === "better-sqlite3") {
      // better-sqlite3 automatically writes synchronously to file
      return;
    }

    if (this.db && typeof this.db.export === "function") {
      try {
        const data = this.db.export();
        const buffer = Buffer.from(data);
        await fsPromises.writeFile(this.dbPath, buffer);
      } catch (err) {
        console.error("[SQLite Engine] Error saving sqlite binary to disk:", err);
      }
    }
  }

  /**
   * Retrieves SQLite database binary content for enterprise backup / export
   */
  async getDatabaseBinary(): Promise<Buffer> {
    await this.init();
    if (this.driverType === "better-sqlite3") {
      if (fs.existsSync(this.dbPath)) {
        return await fsPromises.readFile(this.dbPath);
      }
    } else {
      if (this.db && typeof this.db.export === "function") {
        const data = this.db.export();
        return Buffer.from(data);
      }
      if (fs.existsSync(this.dbPath)) {
        return await fsPromises.readFile(this.dbPath);
      }
    }
    return Buffer.from("");
  }

  /**
   * Synchronize JSON bills into relational tables in SQLite
   */
  async syncFromJson(bills: any[]): Promise<{ billsSynced: number; itemsSynced: number; paymentsSynced: number }> {
    await this.init();

    let billsSynced = 0;
    let itemsSynced = 0;
    let paymentsSynced = 0;

    // Begin fresh sync
    this.runExec("BEGIN TRANSACTION;");
    try {
      this.runExec("DELETE FROM customer_payments;");
      this.runExec("DELETE FROM manufacturer_payments;");
      this.runExec("DELETE FROM payments;");
      this.runExec("DELETE FROM bill_items;");
      this.runExec("DELETE FROM items;");
      this.runExec("DELETE FROM bills;");

      for (const bill of bills) {
        if (!bill || bill.isEncryptedVault || !bill.billNumber) continue;
        const billId = bill.id || `bill_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        
        const insertBillSql = `
          INSERT INTO bills (
            id, bill_number, master_ref_no, date, due_date,
            customer_id, customer_name, customer_city, customer_tax_type,
            manufacturer_id, manufacturer_name, manufacturer_tax_type,
            order_status, category, stereo_dye_cost, stereo_dye_sale, dye_code,
            subtotal_sale, gst_amount_sale, total_sale_amount,
            subtotal_cost, gst_amount_cost, total_cost_amount,
            net_profit, profit_margin_percent,
            customer_paid_amount, customer_balance_due,
            manufacturer_paid_amount, manufacturer_balance_due
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
        `;

        const billParams = [
          billId,
          bill.billNumber || "",
          bill.masterRefNo || "",
          bill.date || "",
          bill.dueDate || "",
          bill.customerId || "",
          bill.customerName || "Unassigned",
          bill.customerCity || "",
          bill.customerTaxType || "gst",
          bill.manufacturerId || "",
          bill.manufacturerName || "Unassigned",
          bill.manufacturerTaxType || "gst",
          bill.orderStatus || "pending",
          bill.category || "General",
          Number(bill.stereoDyeCost || 0),
          Number(bill.stereoDyeSale || 0),
          bill.dyeCode || "",
          Number(bill.subtotalSale || 0),
          Number(bill.gstAmountSale || 0),
          Number(bill.totalSaleAmount || 0),
          Number(bill.subtotalCost || 0),
          Number(bill.gstAmountCost || 0),
          Number(bill.totalCostAmount || 0),
          Number(bill.netProfit || 0),
          Number(bill.profitMarginPercent || 0),
          Number(bill.customerPaidAmount || 0),
          Number(bill.customerBalanceDue || 0),
          Number(bill.manufacturerPaidAmount || 0),
          Number(bill.manufacturerBalanceDue || 0)
        ];

        this.executeParameterized(insertBillSql, billParams);
        billsSynced++;

        // Insert Line Items
        if (Array.isArray(bill.items)) {
          for (const item of bill.items) {
            const itemId = item.id || `item_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
            const buyAmt = Number(item.buyAmount || 0);
            const sellAmt = Number(item.sellAmount || 0);
            const itemMargin = sellAmt - buyAmt;
            const itemMarginPct = sellAmt > 0 ? (itemMargin * 100) / sellAmt : 0;
            const sellQty = Number(item.sellQty || 0);
            const costPerSellUnit = sellQty > 0 ? buyAmt / sellQty : 0;

            const insertItemSql = `
              INSERT INTO bill_items (
                id, bill_id, description, bag_size, micron_gauge, material_type, dye_code,
                buy_unit, sell_unit, buy_qty, sell_qty, conversion_factor,
                buy_rate, buy_amount, sell_rate, sell_amount,
                item_margin, item_margin_percent, cost_per_sell_unit
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            `;

            const itemParams = [
              itemId,
              billId,
              item.description || "",
              item.bagSize || "",
              item.micronGauge || "",
              item.materialType || "",
              item.dyeCode || "",
              item.buyUnit || "kg",
              item.sellUnit || "pcs",
              Number(item.buyQty || 0),
              sellQty,
              Number(item.conversionFactor || 1),
              Number(item.buyRate || 0),
              buyAmt,
              Number(item.sellRate || 0),
              sellAmt,
              itemMargin,
              itemMarginPct,
              costPerSellUnit
            ];

            this.executeParameterized(insertItemSql, itemParams);

            const insertStandardItemSql = `
              INSERT INTO items (
                id, bill_id, description, bag_size, micron_gauge, material_type, dye_code,
                buy_unit, sell_unit, buy_qty, sell_qty, conversion_factor,
                buy_rate, buy_amount, sell_rate, sell_amount,
                item_margin, item_margin_percent, cost_per_sell_unit
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
            `;
            this.executeParameterized(insertStandardItemSql, itemParams);
            itemsSynced++;
          }
        }

        // Insert Customer Payments
        if (Array.isArray(bill.customerPayments)) {
          for (const payment of bill.customerPayments) {
            const pId = payment.id || `cp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
            const insertCpSql = `
              INSERT INTO customer_payments (id, bill_id, date, amount, mode, reference_no, notes)
              VALUES (?, ?, ?, ?, ?, ?, ?);
            `;
            const cpParams = [
              pId,
              billId,
              payment.date || "",
              Number(payment.amount || 0),
              payment.mode || "bank_transfer",
              payment.referenceNo || "",
              payment.notes || ""
            ];
            this.executeParameterized(insertCpSql, cpParams);

            const insertGeneralPaymentSql = `
              INSERT INTO payments (id, bill_id, party_type, date, amount, mode, reference_no, notes)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?);
            `;
            this.executeParameterized(insertGeneralPaymentSql, [
              pId,
              billId,
              "customer",
              payment.date || "",
              Number(payment.amount || 0),
              payment.mode || "bank_transfer",
              payment.referenceNo || "",
              payment.notes || ""
            ]);
            paymentsSynced++;
          }
        }

        // Insert Manufacturer Payments
        if (Array.isArray(bill.manufacturerPayments)) {
          for (const payment of bill.manufacturerPayments) {
            const pId = payment.id || `mp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
            const insertMpSql = `
              INSERT INTO manufacturer_payments (id, bill_id, date, amount, mode, reference_no, notes)
              VALUES (?, ?, ?, ?, ?, ?, ?);
            `;
            const mpParams = [
              pId,
              billId,
              payment.date || "",
              Number(payment.amount || 0),
              payment.mode || "bank_transfer",
              payment.referenceNo || "",
              payment.notes || ""
            ];
            this.executeParameterized(insertMpSql, mpParams);

            const insertGeneralPaymentSql = `
              INSERT INTO payments (id, bill_id, party_type, date, amount, mode, reference_no, notes)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?);
            `;
            this.executeParameterized(insertGeneralPaymentSql, [
              pId,
              billId,
              "manufacturer",
              payment.date || "",
              Number(payment.amount || 0),
              payment.mode || "bank_transfer",
              payment.referenceNo || "",
              payment.notes || ""
            ]);
            paymentsSynced++;
          }
        }
      }

      this.runExec("COMMIT;");
      this.lastSyncedAt = new Date().toISOString();
      await this.persistToDisk();
    } catch (err) {
      this.runExec("ROLLBACK;");
      console.error("[SQLite Engine] Sync failed, rolled back:", err);
      throw err;
    }

    return { billsSynced, itemsSynced, paymentsSynced };
  }

  private executeParameterized(sql: string, params: any[]): void {
    if (this.driverType === "better-sqlite3") {
      this.db.prepare(sql).run(...params);
    } else {
      this.db.run(sql, params);
    }
  }

  /**
   * Run arbitrary read query or custom SQL statement
   */
  async query(sql: string, params: any[] = []): Promise<QueryResult> {
    await this.init();
    const startTime = Date.now();

    if (this.driverType === "better-sqlite3") {
      try {
        const stmt = this.db.prepare(sql);
        const rows = stmt.all(...params);
        const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
        return {
          columns,
          rows,
          rowCount: rows.length,
          executionMs: Date.now() - startTime,
          driver: this.driverType
        };
      } catch (err: any) {
        throw new Error(`[better-sqlite3 Query Error]: ${err.message}`);
      }
    } else {
      // sql.js WebAssembly
      try {
        const stmt = this.db.prepare(sql);
        if (params.length > 0) {
          stmt.bind(params);
        }

        const rows: any[] = [];
        let columns: string[] = [];
        
        while (stmt.step()) {
          const rowObj = stmt.getAsObject();
          if (columns.length === 0) {
            columns = Object.keys(rowObj);
          }
          rows.push(rowObj);
        }
        stmt.free();

        return {
          columns,
          rows,
          rowCount: rows.length,
          executionMs: Date.now() - startTime,
          driver: this.driverType
        };
      } catch (err: any) {
        throw new Error(`[sql.js Query Error]: ${err.message}`);
      }
    }
  }

  /**
   * Returns pre-computed analytical views for Bill Costing
   */
  async getCostingAnalytics(): Promise<any> {
    await this.init();

    // 1. Material Cost Spread & Margins
    const materialCostSpread = await this.query(`
      SELECT 
        COALESCE(NULLIF(material_type, ''), 'Standard Poly') AS material,
        COUNT(id) AS total_items,
        ROUND(SUM(buy_qty), 2) AS total_buy_qty,
        ROUND(SUM(sell_qty), 2) AS total_sell_qty,
        ROUND(AVG(buy_rate), 2) AS avg_buy_rate,
        ROUND(AVG(sell_rate), 2) AS avg_sell_rate,
        ROUND(SUM(buy_amount), 2) AS total_cost,
        ROUND(SUM(sell_amount), 2) AS total_revenue,
        ROUND(SUM(item_margin), 2) AS gross_profit,
        ROUND(CASE WHEN SUM(sell_amount) > 0 THEN (SUM(item_margin) * 100.0 / SUM(sell_amount)) ELSE 0 END, 2) AS profit_margin_pct
      FROM bill_items
      GROUP BY material
      ORDER BY gross_profit DESC;
    `);

    // 2. Bag Size & Gauge Unit Piece Costing
    const bagSizeCosting = await this.query(`
      SELECT 
        COALESCE(NULLIF(bag_size, ''), 'Standard') AS bag_size,
        COALESCE(NULLIF(micron_gauge, ''), 'N/A') AS micron_gauge,
        COUNT(*) AS order_frequency,
        ROUND(AVG(conversion_factor), 2) AS avg_conversion_factor,
        ROUND(AVG(cost_per_sell_unit), 3) AS avg_cost_per_piece,
        ROUND(AVG(sell_rate), 3) AS avg_sell_price_per_piece,
        ROUND(AVG(sell_rate - cost_per_sell_unit), 3) AS avg_piece_margin,
        ROUND(SUM(buy_amount), 2) AS total_cost_incurred,
        ROUND(SUM(sell_amount), 2) AS total_revenue_generated
      FROM bill_items
      GROUP BY bag_size, micron_gauge
      HAVING COUNT(*) > 0
      ORDER BY order_frequency DESC, total_revenue_generated DESC
      LIMIT 20;
    `);

    // 3. Manufacturer Conversion Yield & Spread
    const manufacturerYield = await this.query(`
      SELECT 
        b.manufacturer_name,
        COUNT(DISTINCT b.id) AS total_bills,
        COUNT(i.id) AS total_line_items,
        ROUND(SUM(i.buy_qty), 2) AS total_kg_procured,
        ROUND(SUM(i.buy_amount), 2) AS total_procurement_cost,
        ROUND(SUM(i.sell_amount), 2) AS total_customer_sales,
        ROUND(SUM(i.sell_amount - i.buy_amount), 2) AS net_trading_margin,
        ROUND(CASE WHEN SUM(i.sell_amount) > 0 THEN ((SUM(i.sell_amount - i.buy_amount) * 100.0) / SUM(i.sell_amount)) ELSE 0 END, 2) AS margin_percentage,
        ROUND(AVG(i.buy_rate), 2) AS avg_procurement_rate_kg
      FROM bills b
      JOIN bill_items i ON b.id = i.bill_id
      GROUP BY b.manufacturer_name
      ORDER BY total_procurement_cost DESC;
    `);

    // 4. Stereo & Dye Cost Recovery
    const stereoDyeRecovery = await this.query(`
      SELECT 
        COALESCE(NULLIF(dye_code, ''), 'General / None') AS dye_code,
        customer_name,
        COUNT(*) AS bills_used,
        ROUND(SUM(stereo_dye_cost), 2) AS total_dye_cost,
        ROUND(SUM(stereo_dye_sale), 2) AS total_dye_billed,
        ROUND(SUM(stereo_dye_sale - stereo_dye_cost), 2) AS net_dye_recovery
      FROM bills
      WHERE stereo_dye_cost > 0 OR stereo_dye_sale > 0 OR (dye_code IS NOT NULL AND dye_code != '')
      GROUP BY dye_code, customer_name
      ORDER BY net_dye_recovery ASC
      LIMIT 15;
    `);

    // 5. Low Margin Outliers (< 8% or negative)
    const lowMarginOutliers = await this.query(`
      SELECT 
        b.bill_number,
        b.date,
        b.customer_name,
        b.manufacturer_name,
        i.description,
        i.bag_size,
        i.material_type,
        ROUND(i.buy_rate, 2) AS buy_rate,
        ROUND(i.sell_rate, 2) AS sell_rate,
        ROUND(i.buy_amount, 2) AS cost_amount,
        ROUND(i.sell_amount, 2) AS sale_amount,
        ROUND(i.item_margin, 2) AS margin_rupees,
        ROUND(i.item_margin_percent, 2) AS margin_pct
      FROM bill_items i
      JOIN bills b ON b.id = i.bill_id
      WHERE i.item_margin_percent < 8.0 OR i.item_margin < 0
      ORDER BY i.item_margin_percent ASC
      LIMIT 20;
    `);

    // 6. Overall Key Costing Totals
    const overallTotals = await this.query(`
      SELECT 
        COUNT(DISTINCT b.id) AS total_bills,
        COUNT(i.id) AS total_items,
        ROUND(SUM(i.buy_amount), 2) AS total_procurement_cost,
        ROUND(SUM(i.sell_amount), 2) AS total_sales_revenue,
        ROUND(SUM(i.item_margin), 2) AS total_gross_margin,
        ROUND(CASE WHEN SUM(i.sell_amount) > 0 THEN (SUM(i.item_margin) * 100.0 / SUM(i.sell_amount)) ELSE 0 END, 2) AS overall_margin_pct,
        ROUND(AVG(i.conversion_factor), 2) AS avg_conversion_factor
      FROM bills b
      LEFT JOIN bill_items i ON b.id = i.bill_id;
    `);

    return {
      overall: overallTotals.rows[0] || {},
      materialCostSpread: materialCostSpread.rows,
      bagSizeCosting: bagSizeCosting.rows,
      manufacturerYield: manufacturerYield.rows,
      stereoDyeRecovery: stereoDyeRecovery.rows,
      lowMarginOutliers: lowMarginOutliers.rows
    };
  }

  /**
   * Get system status of SQLite database
   */
  async getStatus(): Promise<SqliteStatus> {
    await this.init();

    let totalBills = 0;
    let totalItems = 0;
    let totalPayments = 0;
    let fileSizeBytes = 0;

    try {
      const bRes = await this.query("SELECT COUNT(*) as count FROM bills;");
      totalBills = bRes.rows[0]?.count || 0;

      const iRes = await this.query("SELECT COUNT(*) as count FROM bill_items;");
      totalItems = iRes.rows[0]?.count || 0;

      const cpRes = await this.query("SELECT COUNT(*) as count FROM customer_payments;");
      const mpRes = await this.query("SELECT COUNT(*) as count FROM manufacturer_payments;");
      totalPayments = (cpRes.rows[0]?.count || 0) + (mpRes.rows[0]?.count || 0);

      if (fs.existsSync(this.dbPath)) {
        const stats = await fsPromises.stat(this.dbPath);
        fileSizeBytes = stats.size;
      }
    } catch {
      // ignore
    }

    return {
      driver: this.driverType,
      dbPath: this.dbPath,
      isPersistent: true,
      totalBills,
      totalItems,
      totalPayments,
      fileSizeBytes,
      lastSyncedAt: this.lastSyncedAt || undefined
    };
  }
}

export const sqliteService = new SqliteDbService();
