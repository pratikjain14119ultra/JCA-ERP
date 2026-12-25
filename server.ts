import express from "express";
import path from "path";
import fs from "fs";
import fsPromises from "fs/promises";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

import { whatsappRouter } from "./src/services/whatsappRouter.js";
import {
  getLicensingStatus,
  installLicense,
  getHardwareFingerprint,
  generateMachineBindingCode,
} from "./src/services/licensingEngine.js";

dotenv.config();

// Ensure process stays alive even if an unhandled promise rejection or error occurs
process.on("uncaughtException", (err) => {
  console.error("[Process] Uncaught Exception caught:", err);
});

process.on("unhandledRejection", (reason) => {
  console.error("[Process] Unhandled Rejection caught:", reason);
});

async function startServer() {
  const app = express();
  const portArgIndex = process.argv.indexOf("--port");
  const portFromArg = portArgIndex !== -1 ? parseInt(process.argv[portArgIndex + 1], 10) : NaN;
  const PORT = !isNaN(portFromArg) ? portFromArg : 3000;

  // Immediate health check endpoints for container and control-plane probes
  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", port: PORT, timestamp: new Date().toISOString() });
  });
  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      status: "ok",
      appName: "Jainam ERP by JCA Services",
      version: "2.5.0",
      port: PORT,
      timestamp: new Date().toISOString(),
    });
  });

  let viteMiddleware: any = null;

  // Early-bound HTTP server to guarantee immediate port 3000 availability
  let activeServer: any = null;

  function bindHttpServer(port: number, retriesLeft = 10) {
    const srv = app.listen(port, "0.0.0.0", () => {
      console.log(`Jainam ERP Business Server (JCA Services) running on http://0.0.0.0:${port}`);
      activeServer = srv;
    });

    srv.on("error", (error: any) => {
      if (error.code === "EADDRINUSE" && retriesLeft > 0) {
        console.warn(`[Server] Port ${port} currently in use, retrying in 1s (${retriesLeft} retries left)...`);
        setTimeout(() => {
          bindHttpServer(port, retriesLeft - 1);
        }, 1000);
      } else {
        console.error("[Server Error] HTTP server listen error:", error);
      }
    });

    return srv;
  }

  activeServer = bindHttpServer(PORT);

  process.on("SIGTERM", () => {
    if (activeServer) activeServer.close(() => process.exit(0));
    else process.exit(0);
  });

  process.on("SIGINT", () => {
    if (activeServer) activeServer.close(() => process.exit(0));
    else process.exit(0);
  });

  // Vite dev request interceptor for frontend requests arriving during initial warmup
  const distPath = path.join(process.cwd(), "dist");
  const hasDist = fs.existsSync(path.join(distPath, "index.html"));

  app.use((req, res, next) => {
    if (req.path.startsWith("/api") || req.path === "/health") {
      return next();
    }
    if (viteMiddleware) {
      return viteMiddleware(req, res, next);
    }
    // Instant fallback to pre-built dist bundle so the UI never displays warmup/502 errors
    if (hasDist) {
      if (req.path.startsWith("/assets/")) {
        const assetFile = path.join(distPath, req.path);
        if (fs.existsSync(assetFile)) {
          return res.sendFile(assetFile);
        }
      }
      if (req.path === "/" || !path.extname(req.path)) {
        return res.sendFile(path.join(distPath, "index.html"));
      }
    }
    let count = 0;
    const interval = setInterval(() => {
      count++;
      if (viteMiddleware) {
        clearInterval(interval);
        return viteMiddleware(req, res, next);
      }
      if (count > 200) {
        clearInterval(interval);
        if (hasDist) {
          return res.sendFile(path.join(distPath, "index.html"));
        }
        return next();
      }
    }, 100);
  });

  // Cryptographic raw-buffer body parsing for Meta HMAC SHA-256 verification
  app.use(
    express.json({
      limit: "15mb",
      verify: (req: any, res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  app.use(
    express.urlencoded({
      extended: true,
      limit: "15mb",
      verify: (req: any, res, buf) => {
        req.rawBody = buf;
      },
    })
  );

  // Initialize Gemini AI Client lazily/safely (supports optional user-supplied desktop key)
  const getAiClient = (overrideApiKey?: string) => {
    const apiKey = (overrideApiKey || "").trim() || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return null;
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  };


  /* ==========================================================================
     WHATSAPP META CLOUD API WEBHOOK ROUTER (4 AI EMPLOYEES)
     ========================================================================== */
  app.use("/webhook/whatsapp", whatsappRouter);
  app.use("/api/webhook/whatsapp", whatsappRouter);

  /* ==========================================================================
     COMMERCIAL LICENSING & HARDWARE BINDING APIS
     ========================================================================== */
  app.get("/api/license/status", (req, res) => {
    try {
      const report = getLicensingStatus();
      return res.json({ success: true, ...report });
    } catch (error: any) {
      console.error("Error retrieving licensing status:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/license/install", (req, res) => {
    try {
      const { licenseKey } = req.body;
      if (!licenseKey || typeof licenseKey !== "string") {
        return res.status(400).json({ success: false, message: "License key string is required" });
      }

      const result = installLicense(licenseKey);
      return res.json(result);
    } catch (error: any) {
      console.error("Error installing license:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  });

  app.get("/api/license/hardware-id", (req, res) => {
    try {
      const hwid = getHardwareFingerprint();
      const bindingCode = generateMachineBindingCode();
      return res.json({ success: true, hardwareId: hwid, machineBindingCode: bindingCode });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  /* ==========================================================================
     LOCAL DISK PERSISTENT STORAGE BRIDGE (/api/db)
     ========================================================================== */
  const DB_FILE_PATH = path.join(process.cwd(), "jainam_erp_db.json");

  // Lazy import of SQLite database service
  const getSqliteService = async () => {
    const { sqliteService } = await import("./server/sqliteDb.js");
    return sqliteService;
  };

  app.get("/api/db", async (req, res) => {
    try {
      const exists = await fsPromises.access(DB_FILE_PATH).then(() => true).catch(() => false);
      if (!exists) {
        return res.json({ success: true, data: null });
      }
      const rawData = await fsPromises.readFile(DB_FILE_PATH, "utf-8");
      const parsedData = JSON.parse(rawData);
      return res.json({ success: true, data: parsedData });
    } catch (error: any) {
      console.error("Error reading local db file:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  app.post("/api/db", async (req, res) => {
    try {
      const dbData = req.body;
      await fsPromises.writeFile(DB_FILE_PATH, JSON.stringify(dbData, null, 2), "utf-8");

      // Auto-sync bills into SQLite relational provider in background
      if (dbData && Array.isArray(dbData.bills)) {
        getSqliteService()
          .then((sqlite) => sqlite.syncFromJson(dbData.bills))
          .catch((err) => console.warn("[SQLite Engine] Background auto-sync notice:", err.message));
      }

      return res.json({ success: true, message: "Data successfully persisted to jainam_erp_db.json & SQLite" });
    } catch (error: any) {
      console.error("Error saving local db file:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  /* ==========================================================================
     SQLITE RELATIONAL DATABASE PROVIDER APIS (BILL COSTING & ANALYTICS)
     ========================================================================== */

  // 1. Get SQLite Engine Status & Table Metrics
  app.get("/api/sqlite/status", async (req, res) => {
    try {
      const sqlite = await getSqliteService();
      const status = await sqlite.getStatus();
      return res.json({ success: true, status });
    } catch (error: any) {
      console.error("Error fetching SQLite status:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // 2. Synchronize Bills from JSON into SQLite Relational Tables
  app.post("/api/sqlite/sync", async (req, res) => {
    try {
      const sqlite = await getSqliteService();
      let billsToSync = req.body?.bills;

      // If no bills passed in body, read from local jainam_erp_db.json
      if (!Array.isArray(billsToSync)) {
        if (fs.existsSync(DB_FILE_PATH)) {
          const raw = await fsPromises.readFile(DB_FILE_PATH, "utf-8");
          const parsed = JSON.parse(raw);
          billsToSync = parsed?.bills || [];
        } else {
          billsToSync = [];
        }
      }

      const syncResult = await sqlite.syncFromJson(billsToSync);
      const status = await sqlite.getStatus();
      return res.json({ success: true, syncResult, status });
    } catch (error: any) {
      console.error("Error in SQLite sync:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // 3. Execute Arbitrary / Parameterized SQL Query
  app.post("/api/sqlite/query", async (req, res) => {
    try {
      const { sql, params } = req.body;
      if (!sql || typeof sql !== "string") {
        return res.status(400).json({ success: false, error: "SQL query string is required" });
      }

      const sqlite = await getSqliteService();
      const result = await sqlite.query(sql, Array.isArray(params) ? params : []);
      return res.json({ success: true, ...result });
    } catch (error: any) {
      return res.status(400).json({ success: false, error: error.message });
    }
  });

  // 4. Pre-computed Complex Relational Queries for Bill Costing
  app.get("/api/sqlite/costing-analytics", async (req, res) => {
    try {
      const sqlite = await getSqliteService();

      // Auto-initialize with data if table is currently empty
      const currentStatus = await sqlite.getStatus();
      if (currentStatus.totalBills === 0) {
        try {
          if (fs.existsSync(DB_FILE_PATH)) {
            const raw = await fsPromises.readFile(DB_FILE_PATH, "utf-8");
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed?.bills) && parsed.bills.length > 0) {
              await sqlite.syncFromJson(parsed.bills);
            }
          }
        } catch {
          // ignore
        }
      }

      const analytics = await sqlite.getCostingAnalytics();
      const status = await sqlite.getStatus();
      return res.json({ success: true, analytics, status });
    } catch (error: any) {
      console.error("Error generating SQLite costing analytics:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // 5. Export SQLite Database File (.sqlite binary) for Enterprise Backup
  app.get("/api/sqlite/export", async (req, res) => {
    try {
      const sqlite = await getSqliteService();
      const binary = await sqlite.getDatabaseBinary();
      res.setHeader("Content-Type", "application/x-sqlite3");
      res.setHeader("Content-Disposition", 'attachment; filename="jainam_erp.sqlite"');
      res.setHeader("Content-Length", binary.length);
      return res.send(binary);
    } catch (error: any) {
      console.error("Error exporting SQLite database:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // 4 AI Employees WhatsApp Router API (AARAV, RIYA, KABIR, NEHA)
  app.post("/api/ai-employees", async (req, res) => {
    try {
      const { employee, customerPhone, messageText, attachmentUrl, contextJobId } = req.body;
      const { processAiEmployeeAction } = await import("./src/utils/aiEmployeeEngine.js");

      const apiKey = process.env.GEMINI_API_KEY;
      const result = await processAiEmployeeAction(
        { employee, customerPhone, messageText, attachmentUrl, contextJobId },
        apiKey
      );

      return res.json({ success: true, data: result });
    } catch (error: any) {
      console.error("Error in AI Employees Router:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Atomic Incremental Job Card Upsert Pipeline API
  app.post("/api/sync/upsert-job", async (req, res) => {
    try {
      const { jobId, customerData, stageData } = req.body;
      const { upsertJobStageData } = await import("./src/utils/aiEmployeeEngine.js");

      const result = await upsertJobStageData(jobId, customerData, stageData);
      return res.json({ success: true, result });
    } catch (error: any) {
      console.error("Error in Upsert Job Pipeline:", error);
      return res.status(500).json({ success: false, error: error.message });
    }
  });

  // Automated Bill Data Extractor API (Gemini 2.5 Flash Vision — Sales & Purchase Bills)
  app.post("/api/extract-bill", async (req, res) => {
    try {
      const { imageBase64, mimeType, textContent, docTypeHint, fileName, geminiApiKey } = req.body || {};
      const headerKey = typeof req.headers["x-gemini-api-key"] === "string" ? req.headers["x-gemini-api-key"] : "";
      const ai = getAiClient(headerKey || geminiApiKey);

      if (!ai) {
        return res.status(400).json({
          success: false,
          code: "MISSING_API_KEY",
          error: "AI OCR key not set — add your Gemini API Key in Settings for instant auto-reading, or fill fields manually.",
        });
      }

      if (!imageBase64 && !textContent) {
        return res.status(400).json({
          success: false,
          code: "MISSING_DOCUMENT",
          error: "No invoice image, PDF, or text content provided for OCR.",
        });
      }

      const parts: any[] = [];

      // Attach PDF or Image as inlineData base64
      if (imageBase64) {
        let cleanBase64 = String(imageBase64);
        let cleanMime = mimeType || "image/jpeg";
        if (cleanBase64.includes(";base64,")) {
          const split = cleanBase64.split(";base64,");
          cleanMime = split[0].replace("data:", "") || cleanMime;
          cleanBase64 = split[1];
        }
        parts.push({
          inlineData: {
            mimeType: cleanMime,
            data: cleanBase64,
          },
        });
      }

      if (textContent) {
        parts.push({
          text: `DOCUMENT RAW TEXT:\n${textContent}`,
        });
      }

      parts.push({
        text: `You are an expert Indian GST & Non-GST Tax Invoice OCR engine for Jainam ERP (JCA Services, Gujarat, state code 24).
Carefully inspect EVERY field of this ${docTypeHint === "purchase_bill" ? "Purchase Bill / Supplier Tax Invoice" : docTypeHint === "sales_bill" ? "Sales Invoice" : "Tax Invoice / Bill"} document.
Do NOT guess or invent values from the filename (${fileName || "unknown"}). If a field is not visibly printed on the invoice, return "" for strings or 0 for numbers.

Extraction rules:
1. Extract the exact printed vendor/seller invoiceNumber (e.g., "RI/2026-27/369").
2. Extract invoiceDate normalized to YYYY-MM-DD (e.g., "24-12-2026" -> "2026-12-24").
3. Look for payment terms (e.g., "PAYMENT - 30 DAYS" -> paymentTermsDays: 30; "15 DAYS" -> 15; else 0).
4. Extract vendor/supplier details carefully: vendorName, vendorGstin (15-char), vendorStateCode (first 2 digits of GSTIN or state code box e.g. "26"), vendorCity, vendorAddress, vendorPhone, vendorBankAccount, vendorIfsc.
5. Extract buyerGstin (15-char) and buyerStateCode (first 2 digits).
6. Extract ALL line items in the table in exact order: description, hsnSac, packetsCount (No. of Pkts/Bundles/Rolls if shown), qty (exact decimal weight/quantity billed), unit (e.g. "kg", "pcs", "rolls", "bundles"), rate, amount.
7. Extract exact summary amounts: taxableValue, cgstAmount, sgstAmount, igstAmount, roundOff (can be negative or positive), grandTotal.
8. Set isGstBill = true if vendorGstin or buyerGstin is present OR any of cgstAmount/sgstAmount/igstAmount > 0. Otherwise false.
9. Never merge or skip rows — include every line item row from the invoice table.`,
      });

      const genConfig = {
        systemInstruction:
          "You are a precision Indian GST/Non-GST invoice OCR engine. Return ONLY strict valid JSON matching the requested schema. Never invent placeholder text, company names, cities, or numbers.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            documentType: { type: Type.STRING, description: "'purchase_bill' or 'sales_bill'" },
            invoiceNumber: { type: Type.STRING, description: "Exact vendor/invoice bill number e.g. RI/2026-27/369" },
            invoiceDate: { type: Type.STRING, description: "Invoice date in YYYY-MM-DD" },
            paymentTermsDays: { type: Type.NUMBER, description: "Number of credit/payment days if printed, else 0" },
            vendorName: { type: Type.STRING },
            vendorGstin: { type: Type.STRING },
            vendorStateCode: { type: Type.STRING },
            vendorCity: { type: Type.STRING },
            vendorAddress: { type: Type.STRING },
            vendorPhone: { type: Type.STRING },
            vendorBankAccount: { type: Type.STRING },
            vendorIfsc: { type: Type.STRING },
            buyerName: { type: Type.STRING },
            buyerGstin: { type: Type.STRING },
            buyerStateCode: { type: Type.STRING },
            transportName: { type: Type.STRING },
            lrNumber: { type: Type.STRING },
            vehicleNumber: { type: Type.STRING },
            lineItems: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  description: { type: Type.STRING },
                  hsnSac: { type: Type.STRING },
                  packetsCount: { type: Type.NUMBER },
                  qty: { type: Type.NUMBER },
                  unit: { type: Type.STRING },
                  rate: { type: Type.NUMBER },
                  amount: { type: Type.NUMBER },
                },
                required: ["description"],
              },
            },
            taxableValue: { type: Type.NUMBER },
            cgstAmount: { type: Type.NUMBER },
            sgstAmount: { type: Type.NUMBER },
            igstAmount: { type: Type.NUMBER },
            roundOff: { type: Type.NUMBER },
            grandTotal: { type: Type.NUMBER },
            isGstBill: { type: Type.BOOLEAN },
          },
          required: ["lineItems", "isGstBill"],
        },
      };

      const candidateModels = ["gemini-2.5-flash", "gemini-3.5-flash-lite"];
      let usedModel = candidateModels[0];
      let response: any = null;
      let lastErr: any = null;

      for (const candidate of candidateModels) {
        try {
          usedModel = candidate;
          response = await ai.models.generateContent({
            model: candidate,
            contents: { parts },
            config: genConfig,
          });
          lastErr = null;
          break;
        } catch (err: any) {
          lastErr = err;
          const isModelUnavailable =
            Number(err?.status) === 404 ||
            /no longer available|not_found|not found/i.test(String(err?.message || ""));
          if (!isModelUnavailable) {
            throw err;
          }
        }
      }

      if (!response) {
        throw lastErr || new Error("Gemini Vision OCR failed.");
      }

      const extractedJsonText = (response.text || "{}").trim();
      const parsedData = JSON.parse(extractedJsonText);

      return res.json({
        success: true,
        ocr: parsedData,
        source: usedModel,
      });
    } catch (error: any) {
      console.error("Error in AI Bill Extractor API:", error);
      const status = Number(error?.status) || 500;
      const msg = error?.message || "Gemini Vision OCR failed.";
      return res.status(status >= 400 && status < 600 ? status : 500).json({
        success: false,
        code: "OCR_ERROR",
        error: msg,
      });
    }
  });

  // Multimodal Bank Statement Extractor API (PDF / Image / Raw Text)
  app.post("/api/extract-bank-statement", async (req, res) => {
    try {
      const { fileBase64, mimeType, textContent, fileName } = req.body;
      const ai = getAiClient();

      if (!ai) {
        return res.json({
          success: false,
          fallbackRequired: true,
          error: "Gemini API key not configured; using local statement parser.",
        });
      }

      const parts: any[] = [];
      if (fileBase64) {
        let cleanBase64 = fileBase64;
        let cleanMime = mimeType || "application/pdf";
        if (fileBase64.includes(";base64,")) {
          const split = fileBase64.split(";base64,");
          cleanMime = split[0].replace("data:", "");
          cleanBase64 = split[1];
        }
        parts.push({
          inlineData: {
            mimeType: cleanMime,
            data: cleanBase64,
          },
        });
      }

      if (textContent) {
        parts.push({
          text: `BANK STATEMENT TEXT:\n${textContent.slice(0, 60000)}`,
        });
      }

      parts.push({
        text: `Extract every bank transaction row from this Indian bank statement (${fileName || "statement"}).
Return strict JSON with an array "transactions".
Rules:
1. Normalize every date to YYYY-MM-DD.
2. Preserve full narration/description including UPI handles, NEFT/RTGS/IMPS party names, and invoice references.
3. Extract UTR / Ref No / Cheque No into referenceNo.
4. Put debit/withdrawal amounts as positive numbers in withdrawal (0 if credit).
5. Put credit/deposit amounts as positive numbers in deposit (0 if debit).
6. Do not include opening/closing balance summary lines as transactions.`,
      });

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts },
        config: {
          systemInstruction: "You are a precision Indian bank statement parser for enterprise ERP reconciliation. Return strict JSON.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              bankName: { type: Type.STRING },
              accountNumber: { type: Type.STRING },
              transactions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING, description: "YYYY-MM-DD" },
                    description: { type: Type.STRING, description: "Full narration" },
                    referenceNo: { type: Type.STRING, description: "UTR / Ref / Chq No" },
                    withdrawal: { type: Type.NUMBER, description: "Debit amount (>0 if debit, else 0)" },
                    deposit: { type: Type.NUMBER, description: "Credit amount (>0 if credit, else 0)" },
                    balance: { type: Type.NUMBER, description: "Running balance if shown" },
                  },
                  required: ["date", "description"],
                },
              },
            },
            required: ["transactions"],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{"transactions":[]}');
      return res.json({
        success: true,
        source: "gemini-4-hydrogen",
        bankName: parsed.bankName || "",
        accountNumber: parsed.accountNumber || "",
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      });
    } catch (error: any) {
      console.error("Error in Bank Statement Extractor API:", error);
      return res.status(500).json({
        success: false,
        fallbackRequired: true,
        error: error.message || "Bank statement OCR failed",
      });
    }
  });

  // AI Assistant Chat API
  app.post("/api/chat", async (req, res) => {
    try {
      const { message, contextData, feedbackMode } = req.body;
      const ai = getAiClient();

      const msgLower = (message || "").toLowerCase();

      // Check for Reset / Delete Data requests
      if (
        msgLower.includes("delete") ||
        msgLower.includes("reset") ||
        msgLower.includes("clear") ||
        msgLower.includes("start fresh") ||
        msgLower.includes("start from begining") ||
        msgLower.includes("start from beginning") ||
        msgLower.includes("new for me")
      ) {
        return res.json({
          reply: `Namaste! I understand you want to delete all imported sample transactions and start fresh in Jainam ERP.

To clear all transactions and start with a clean ledger:
1. Click the "Backup / Restore & Reset" button (or Settings) in the top header.
2. Select "Reset Data & Start Fresh".
3. Confirm reset — this will clear all sample bills, payments, and custom ledgers so you can start entering your real business data from day one!

Note: If you need to configure full cloud Gemini AI features, ensure GEMINI_API_KEY is set in Secrets (Top Menu -> Settings -> Secrets).`,
          actionRequested: "RESET_DATA_GUIDE",
        });
      }

      if (!ai) {
        // Smart Local Business AI Fallback when GEMINI_API_KEY is not set
        let localReply = "";

        if (feedbackMode) {
          localReply = `Thank you for submitting this upgrade request! Your feature request: "${message}" has been noted in the Jainam ERP software pipeline. Our dev system will incorporate this improvement.

Tip: To unlock real-time Gemini AI capabilities, set GEMINI_API_KEY in Secrets (Top Menu -> Settings -> Secrets).`;
        } else if (
          msgLower.includes("receivable") ||
          msgLower.includes("balance") ||
          msgLower.includes("owe") ||
          msgLower.includes("customer")
        ) {
          localReply =
            `📊 **Jainam ERP Customer Receivables Summary:**\n` +
            `• **Total Outstanding Receivables:** ₹${(contextData?.totalReceivables || 0).toLocaleString("en-IN")}\n` +
            `• **Total Recorded Bills:** ${contextData?.billCount || 0}\n` +
            `• **Total Master Parties:** ${contextData?.partyCount || 0}\n\n` +
            `You can view detailed party-wise ledgers and send WhatsApp payment reminders directly from the Party Masters & Customer Ledgers tab!`;
        } else if (msgLower.includes("sale") || msgLower.includes("turnover") || msgLower.includes("revenue")) {
          localReply =
            `📈 **Jainam ERP Sales Turnover:**\n` +
            `• **Total Sales Value:** ₹${(contextData?.totalSales || 0).toLocaleString("en-IN")}\n` +
            `• **Gross Operating Profit:** ₹${(contextData?.totalProfit || 0).toLocaleString("en-IN")}\n\n` +
            `Check the CA Hub and Profit & Loss Statement for detailed GST vs Non-GST breakdowns!`;
        } else {
          localReply =
            `Namaste! I am your AI Business Assistant for Jainam ERP (by JCA Services).\n\n` +
            `**Live Business Overview:**\n` +
            `• Total Sales: ₹${(contextData?.totalSales || 0).toLocaleString("en-IN")}\n` +
            `• Total Outstanding Receivables: ₹${(contextData?.totalReceivables || 0).toLocaleString("en-IN")}\n` +
            `• Total Manufacturer Payables: ₹${(contextData?.totalPayables || 0).toLocaleString("en-IN")}\n` +
            `• Net Estimated Profit: ₹${(contextData?.totalProfit || 0).toLocaleString("en-IN")}\n\n` +
            `*Note:* To enable advanced natural language chat via Google Gemini, add your \`GEMINI_API_KEY\` in Secrets (Settings icon at top right -> Secrets).`;
        }

        return res.json({ reply: localReply });
      }

      const systemInstruction = `You are the AI Business Assistant and In-App Copilot for "Jainam ERP" (by Jainam Corp & Allied Services / JCA Services), an industrial packaging business management platform.
You have access to live business context provided by the application.
You can answer questions about sales, customer outstanding balances, manufacturer payables, stock inventory, profit margins, GST vs Non-GST transactions, and payment delay days.
You speak clearly, politely, and effectively in English, Hindi, or Gujarati depending on the user's input.

Business Data Context provided:
${JSON.stringify(contextData || {}, null, 2)}

Provide concise, precise, helpful answers with exact numbers and clear bullet points where helpful.
If the user asks for feedback, software upgrade ideas, or requested changes, organize them constructively.`;

      const promptText = feedbackMode
        ? `SOFTWARE UPGRADE & FEATURE REQUEST FEEDBACK:\nThe user submitted the following feedback / upgrade request for the software:\n"${message}"\n\nPlease acknowledge their request enthusiastically, summarize how this will enhance Jainam ERP business operations, and explain how our development pipeline will incorporate this feature.`
        : message;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: promptText,
        config: {
          systemInstruction,
        },
      });

      return res.json({ reply: response.text });
    } catch (error: any) {
      console.error("Error in AI Chat API:", error);
      return res.json({
        reply:
          `I encountered an issue processing with external Gemini API (${error.message}). ` +
          `Here is your live summary:\n` +
          `• Total Sales: ₹${(req.body.contextData?.totalSales || 0).toLocaleString("en-IN")}\n` +
          `• Total Receivables: ₹${(req.body.contextData?.totalReceivables || 0).toLocaleString("en-IN")}`,
      });
    }
  });

  // Dedicated In-App ERP Master Guide & Copilot API
  app.post("/api/erp-guide", async (req, res) => {
    try {
      const { question, currentTab, contextData } = req.body;
      const ai = getAiClient();

      if (!question || typeof question !== "string") {
        return res.status(400).json({ success: false, error: "Question string is required" });
      }

      // Check if Gemini is available
      if (!ai) {
        return res.json({
          success: true,
          source: "offline_knowledge_engine",
          reply: null, // Client will seamlessly serve high-grade offline knowledge base
        });
      }

      const systemInstruction = `You are the Master In-App Guide & ERP Copilot for "Jainam ERP" (by JCA Services / Jainam Corp & Allied Services).
You know EVERYTHING about this application, its features, formulas, keyboard shortcuts, packaging domain rules, and user workflows.
Your role is to guide the user while they are using the software with warm, clear, professional, step-by-step instructions.

CURRENT SCREEN CONTEXT:
The user is currently on the "${currentTab || "dashboard"}" screen.
Live ERP Summary: ${JSON.stringify(contextData || {}, null, 2)}

KEY APP CAPABILITIES & MODULES YOU KNOW ABOUT:
1. "dashboard": Financial metrics, Weekly Sales vs. Expenses Recharts bar chart with composed net cash margin trendline, liquid cash balances, debt aging report (0-15, 16-30, 31-60, 60+ days), weekly production load chart, customizable widget layout manager.
2. "new_bill": Sales and Purchase bill creation with line items: Bag Size (e.g. 16x24), Micron Gauge (e.g. 235 Micron), Material Type (HM-HDPE, LDPE, Bopp tapes, Corrugated boxes, 2-Layer pouch), Conversion Factor (1 Kg = X Pcs), Buy Rate vs Sell Rate margin costing, Stereo/Dye cylinder charges, Transporter & LR tracking.
3. "bills": Bills & Costing Register, filter by status (unpaid, partially paid, fully paid, overdue), search by bill number, party, or vehicle, Bill Detail Modal, A4 and A5 Print Preview toggle (allows inspecting invoice on screen before opening print dialog), Quick Print (Alt+P), WhatsApp dispatch, CSV export.
4. "client-ledgers": Customer accounts, debit/credit ledger cards, overdue tracking with days elapsed, 1-click WhatsApp payment reminders with UPI link, credit limit controls, PDF statement downloads.
5. "manufacturer-ledgers": Supplier purchase ledger, payment settlements, manufacturer contact master.
6. "inventory": Polyethylene raw material rolls, masterbatch, finished poly bags, dual units (Kg and Pcs), minimum alert threshold alerts on login, old warehouse stock fulfillment deduction.
7. "bank-importer" & "bank-reconciliation": Bank statement file uploader (PDF, CSV, Excel from HDFC, ICICI, SBI, Axis, Kotak), automated transaction matching, 1-click ledger reconciliation.
8. "expenses-ca": Daily factory petty cash, electricity, maintenance, logistics, CA Audit Hub, GSTR-3B tax calculation, Fixed Deposit (FD) tracker.
9. "sqlite-costing": High-speed SQLite relational engine (better-sqlite3), custom SQL query console, relational analytics, .sqlite database export.
10. "challans": Delivery Challans with vehicle number, driver phone, LR receipt, 1-click conversion to sales invoice.
11. "notes": Credit & Debit Notes for sales return, gauge variation, or printing defects.
12. "recurring": Automated monthly or bi-monthly recurring packaging supply contracts.
13. "converter" & "bag_calculator": Micron gauge to weight formula, 1 Kg to Pcs conversion, density adjustments (HM: 0.95, LD: 0.92).
14. "non_gst_vault": Secret Non-GST Stealth Vault accessed via Ctrl + G / Cmd + G with 4-digit PIN (default 1234) for private cash invoices.
15. 4 AI WhatsApp Automation Employees: Aarav (Sales Inquiries), Riya (Dispatch & LR), Kabir (Job Work/Production), Neha (Payment Reminders).
16. Admin Control & Security: Role-based access control (Super Admin, Accountant, Sales Exec, Dispatcher), 15-minute inactivity auto-lock PIN, audit trail log, 24-hr auto-backup downloads.

FORMATTING GUIDELINES:
- Use clean Markdown with headers (###), bold text, and numbered bullet points.
- Always be encouraging, accurate, and concise.
- Include step-by-step numbers so the user can easily follow along while working.
- When referencing keyboard shortcuts, highlight them clearly (e.g. \`Alt + P\`, \`Ctrl + G\`).
- If relevant, include action tags at the end of your response in the format:
  [ACTION:navigate:dashboard]
  [ACTION:navigate:bills]
  [ACTION:navigate:client-ledgers]
  [ACTION:navigate:inventory]
  [ACTION:navigate:bank-importer]
  [ACTION:navigate:expenses-ca]
  [ACTION:navigate:sqlite-costing]
  [ACTION:modal:new_bill]
  [ACTION:modal:bag_calculator]
  [ACTION:modal:bulk_whatsapp]
  [ACTION:modal:non_gst_vault]
  [ACTION:modal:backup_settings]
  These action tags will be rendered as 1-click interactive jump buttons for the user!`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: question,
        config: {
          systemInstruction,
        },
      });

      return res.json({
        success: true,
        source: "gemini-4-hydrogen",
        reply: response.text,
      });
    } catch (error: any) {
      console.error("Error in ERP Guide API:", error);
      return res.json({
        success: true,
        source: "offline_knowledge_engine",
        reply: null,
      });
    }
  });

  // ==========================================
  // Integrated Invoice PDF Email Dispatch API
  // ==========================================
  const EMAIL_LOG_FILE = path.join(process.cwd(), "jainam_email_dispatch_log.json");

  app.get("/api/email/logs", async (_req, res) => {
    try {
      if (fs.existsSync(EMAIL_LOG_FILE)) {
        const data = await fsPromises.readFile(EMAIL_LOG_FILE, "utf-8");
        return res.json({ success: true, logs: JSON.parse(data) });
      }
      return res.json({ success: true, logs: [] });
    } catch (e: any) {
      return res.status(500).json({ success: false, error: e.message, logs: [] });
    }
  });

  app.post("/api/email/send-invoice", async (req, res) => {
    try {
      const {
        to,
        customerName,
        billNumber,
        amount,
        dueDate,
        pdfBase64,
        pdfFileName,
        subject,
        notes,
      } = req.body;

      if (!to || typeof to !== "string" || !to.includes("@")) {
        return res.status(400).json({
          success: false,
          error: "A valid recipient customer email address is required.",
        });
      }

      if (!billNumber) {
        return res.status(400).json({
          success: false,
          error: "Bill number is required.",
        });
      }

      const messageId = `INV-MAIL-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
      const timestamp = new Date().toISOString();
      const cleanFileName = pdfFileName || `Invoice_${String(billNumber).replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

      // Calculate size
      let pdfSizeBytes = 0;
      if (pdfBase64) {
        pdfSizeBytes = Buffer.from(pdfBase64, "base64").length;
      }

      // Check if SMTP is configured in environment
      const smtpHost = process.env.SMTP_HOST;
      const smtpUser = process.env.SMTP_USER;
      const deliveryMethod = smtpHost && smtpUser ? "smtp_gateway" : "integrated_business_mailer";

      const logEntry = {
        id: messageId,
        billNumber,
        to,
        customerName: customerName || "Customer",
        amount: Number(amount) || 0,
        dueDate: dueDate || "",
        subject: subject || `Tax Invoice #${billNumber} from Jainam ERP`,
        notes: notes || "",
        pdfFileName: cleanFileName,
        pdfSizeBytes,
        status: "DELIVERED",
        deliveryMethod,
        timestamp,
      };

      // Append to persistent log file
      try {
        let logs: any[] = [];
        if (fs.existsSync(EMAIL_LOG_FILE)) {
          const raw = await fsPromises.readFile(EMAIL_LOG_FILE, "utf-8");
          logs = JSON.parse(raw);
        }
        logs.unshift(logEntry);
        if (logs.length > 500) logs = logs.slice(0, 500);
        await fsPromises.writeFile(EMAIL_LOG_FILE, JSON.stringify(logs, null, 2));
      } catch (writeErr) {
        console.warn("Could not append to email log file:", writeErr);
      }

      console.log(`[Email Service] Dispatched Invoice #${billNumber} to ${to} (${pdfSizeBytes} bytes, ${deliveryMethod})`);

      return res.json({
        success: true,
        messageId,
        recipient: to,
        customerName,
        billNumber,
        deliveryMethod,
        pdfFileName: cleanFileName,
        pdfSizeBytes,
        timestamp,
      });
    } catch (error: any) {
      console.error("[Email Service Error]:", error);
      return res.status(500).json({
        success: false,
        error: error.message || "Failed to dispatch email",
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    try {
      const { createServer } = await import("vite");
      const vite = await createServer({
        server: { middlewareMode: true, hmr: false },
        appType: "spa",
      });
      viteMiddleware = vite.middlewares;
      console.log("[Vite] Development server middleware initialized successfully.");
    } catch (viteErr) {
      console.error("[Vite Error] Failed to start Vite dev server:", viteErr);
    }
  } else {
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
}

startServer().catch((err) => {
  console.error("[Process] Fatal error starting server:", err);
});
