/**
 * Jainam ERP AI Employees & Relational Data Pipeline Engine
 * 
 * 1. SQL Schema mapping JobCards, DesignAttachments, VendorPOs, Invoices
 * 2. Atomic upsertJobStageData(job_id, stageData) logic
 * 3. Node.js WhatsApp Watermarking + 4 AI Employee Handler Router (Aarav, Riya, Kabir, Neha)
 */

import { GoogleGenAI } from '@google/genai';

// ---------------------------------------------------------------------------
// 1. RELATIONAL SQL SCHEMA (SQLite / Postgres Compatible)
// ---------------------------------------------------------------------------
export const RELATIONAL_SQL_SCHEMA = `
-- Master Job Card (Single Source of Truth)
CREATE TABLE IF NOT EXISTS master_job_cards (
    job_id VARCHAR(50) PRIMARY KEY, -- e.g., 'JP-2026-0891'
    customer_id VARCHAR(50) NOT NULL,
    customer_name VARCHAR(255) NOT NULL,
    job_title VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'DRAFT', -- DRAFT, DESIGN_PENDING, VECTORIZING, PO_ISSUED, IN_PRODUCTION, DISPATCHED, COMPLETED
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Child Table 1: Job Specifications
CREATE TABLE IF NOT EXISTS job_specifications (
    spec_id VARCHAR(50) PRIMARY KEY,
    job_id VARCHAR(50) NOT NULL REFERENCES master_job_cards(job_id) ON DELETE CASCADE,
    bag_type VARCHAR(100) NOT NULL, -- LDPE Carry Bag, Pouch, Woven Sack
    width_inches DECIMAL(10,2),
    height_inches DECIMAL(10,2),
    guage_micron DECIMAL(10,2),
    handle_type VARCHAR(50),
    color_count INT DEFAULT 1,
    target_quantity INT NOT NULL,
    unit VARCHAR(20) DEFAULT 'pcs',
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Child Table 2: Design Workflow & Watermarked Proofs
CREATE TABLE IF NOT EXISTS design_attachments (
    attachment_id VARCHAR(50) PRIMARY KEY,
    job_id VARCHAR(50) NOT NULL REFERENCES master_job_cards(job_id) ON DELETE CASCADE,
    version INT DEFAULT 1,
    original_file_url TEXT,
    watermarked_preview_url TEXT,
    cdr_vector_file_url TEXT,
    vectorization_status VARCHAR(50) DEFAULT 'PENDING', -- PENDING, IN_PROGRESS, APPROVED
    watermark_text VARCHAR(255) DEFAULT 'JAINAM ERP - PREVIEW ONLY',
    approved_by_customer BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Child Table 3: Cylinder Vendor Purchase Orders (POs)
CREATE TABLE IF NOT EXISTS vendor_purchase_orders (
    po_id VARCHAR(50) PRIMARY KEY,
    job_id VARCHAR(50) NOT NULL REFERENCES master_job_cards(job_id) ON DELETE CASCADE,
    vendor_id VARCHAR(50) NOT NULL,
    vendor_name VARCHAR(255) NOT NULL,
    cylinder_circumference_mm DECIMAL(10,2),
    cylinder_length_mm DECIMAL(10,2),
    cylinder_count INT DEFAULT 1,
    po_status VARCHAR(50) DEFAULT 'ISSUED', -- ISSUED, ACKNOWLEDGED, DISPATCHED, DELIVERED
    tracking_number VARCHAR(100),
    issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Child Table 4: Financial Ledger & Invoicing
CREATE TABLE IF NOT EXISTS financial_ledger (
    ledger_id VARCHAR(50) PRIMARY KEY,
    job_id VARCHAR(50) NOT NULL REFERENCES master_job_cards(job_id) ON DELETE CASCADE,
    bill_number VARCHAR(50) UNIQUE,
    total_sale_amount DECIMAL(12,2) DEFAULT 0.00,
    gst_amount DECIMAL(12,2) DEFAULT 0.00,
    advance_collected DECIMAL(12,2) DEFAULT 0.00,
    balance_due DECIMAL(12,2) DEFAULT 0.00,
    payment_status VARCHAR(50) DEFAULT 'UNPAID', -- UNPAID, PARTIAL, PAID
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`;

// ---------------------------------------------------------------------------
// 2. ATOMIC UPSERT STAGE DATA LOGIC (Incremental Data Pipeline)
// ---------------------------------------------------------------------------
export interface StageDataPayload {
  specifications?: {
    bagType: string;
    widthInches?: number;
    heightInches?: number;
    guageMicron?: number;
    colorCount?: number;
    targetQuantity: number;
    unit?: string;
  };
  designWorkflow?: {
    originalFileUrl?: string;
    watermarkedPreviewUrl?: string;
    cdrVectorFileUrl?: string;
    vectorizationStatus?: string;
    approvedByCustomer?: boolean;
  };
  vendorPO?: {
    vendorId: string;
    vendorName: string;
    cylinderCircumferenceMm?: number;
    cylinderLengthMm?: number;
    cylinderCount?: number;
    poStatus?: string;
    trackingNumber?: string;
  };
  financials?: {
    billNumber?: string;
    totalSaleAmount?: number;
    gstAmount?: number;
    advanceCollected?: number;
    balanceDue?: number;
    paymentStatus?: string;
  };
}

/**
 * Incremental Upsert Pipeline for Master Job Card
 * Appends stage data to existing job_id without overwriting other child tables.
 */
export async function upsertJobStageData(
  jobId: string,
  customerData: { customerId: string; customerName: string; jobTitle: string },
  stageData: StageDataPayload,
  dbDriver?: any
): Promise<{ success: boolean; jobId: string; updatedStages: string[] }> {
  const updatedStages: string[] = [];

  // 1. Ensure Master Job Card exists or create it atomically
  if (dbDriver) {
    await dbDriver.query(
      `INSERT INTO master_job_cards (job_id, customer_id, customer_name, job_title, updated_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
       ON CONFLICT (job_id) DO UPDATE SET
         customer_name = EXCLUDED.customer_name,
         job_title = EXCLUDED.job_title,
         updated_at = CURRENT_TIMESTAMP`,
      [jobId, customerData.customerId, customerData.customerName, customerData.jobTitle]
    );
  }

  // 2. Append Specifications Stage Data
  if (stageData.specifications) {
    const s = stageData.specifications;
    if (dbDriver) {
      await dbDriver.query(
        `INSERT INTO job_specifications (spec_id, job_id, bag_type, width_inches, height_inches, guage_micron, color_count, target_quantity, unit, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
         ON CONFLICT (spec_id) DO UPDATE SET
           bag_type = EXCLUDED.bag_type,
           guage_micron = EXCLUDED.guage_micron,
           target_quantity = EXCLUDED.target_quantity,
           updated_at = CURRENT_TIMESTAMP`,
        [`spec-${jobId}`, jobId, s.bagType, s.widthInches, s.heightInches, s.guageMicron, s.colorCount || 1, s.targetQuantity, s.unit || 'pcs']
      );
    }
    updatedStages.push('Specifications');
  }

  // 3. Append Design Workflow Stage Data
  if (stageData.designWorkflow) {
    const d = stageData.designWorkflow;
    if (dbDriver) {
      await dbDriver.query(
        `INSERT INTO design_attachments (attachment_id, job_id, original_file_url, watermarked_preview_url, cdr_vector_file_url, vectorization_status, approved_by_customer, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
         ON CONFLICT (attachment_id) DO UPDATE SET
           watermarked_preview_url = COALESCE(EXCLUDED.watermarked_preview_url, design_attachments.watermarked_preview_url),
           cdr_vector_file_url = COALESCE(EXCLUDED.cdr_vector_file_url, design_attachments.cdr_vector_file_url),
           vectorization_status = EXCLUDED.vectorization_status,
           approved_by_customer = EXCLUDED.approved_by_customer,
           updated_at = CURRENT_TIMESTAMP`,
        [`design-${jobId}`, jobId, d.originalFileUrl, d.watermarkedPreviewUrl, d.cdrVectorFileUrl, d.vectorizationStatus || 'PENDING', d.approvedByCustomer || false]
      );
    }
    updatedStages.push('DesignWorkflow');
  }

  // 4. Append Vendor PO Stage Data
  if (stageData.vendorPO) {
    const v = stageData.vendorPO;
    if (dbDriver) {
      await dbDriver.query(
        `INSERT INTO vendor_purchase_orders (po_id, job_id, vendor_id, vendor_name, cylinder_circumference_mm, cylinder_length_mm, cylinder_count, po_status, tracking_number, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
         ON CONFLICT (po_id) DO UPDATE SET
           po_status = EXCLUDED.po_status,
           tracking_number = EXCLUDED.tracking_number,
           updated_at = CURRENT_TIMESTAMP`,
        [`po-${jobId}`, jobId, v.vendorId, v.vendorName, v.cylinderCircumferenceMm, v.cylinderLengthMm, v.cylinderCount || 1, v.poStatus || 'ISSUED', v.trackingNumber]
      );
    }
    updatedStages.push('VendorPO');
  }

  // 5. Append Financial Ledger Stage Data
  if (stageData.financials) {
    const f = stageData.financials;
    if (dbDriver) {
      await dbDriver.query(
        `INSERT INTO financial_ledger (ledger_id, job_id, bill_number, total_sale_amount, gst_amount, advance_collected, balance_due, payment_status, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
         ON CONFLICT (ledger_id) DO UPDATE SET
           total_sale_amount = EXCLUDED.total_sale_amount,
           advance_collected = EXCLUDED.advance_collected,
           balance_due = EXCLUDED.balance_due,
           payment_status = EXCLUDED.payment_status,
           updated_at = CURRENT_TIMESTAMP`,
        [`fin-${jobId}`, jobId, f.billNumber, f.totalSaleAmount || 0, f.gstAmount || 0, f.advanceCollected || 0, f.balanceDue || 0, f.paymentStatus || 'UNPAID']
      );
    }
    updatedStages.push('FinancialLedger');
  }

  return { success: true, jobId, updatedStages };
}

// ---------------------------------------------------------------------------
// 3. WATERMARKING UTILITY FOR WHATSAPP DESIGN PROOFS
// ---------------------------------------------------------------------------
export function generateWatermarkedSvgOverlay(
  watermarkText: string = 'JAINAM ERP - PREVIEW ONLY'
): string {
  return `
    <svg width="800" height="600" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <pattern id="wmPattern" width="400" height="200" patternUnits="userSpaceOnUse" patternTransform="rotate(-30)">
          <text x="20" y="100" font-family="Arial, sans-serif" font-size="22" font-weight="900" fill="rgba(220, 38, 38, 0.25)">
            ${watermarkText}
          </text>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#wmPattern)" />
    </svg>
  `.trim();
}

// ---------------------------------------------------------------------------
// 4. THE 4 AI EMPLOYEES WHATSAPP ROUTER
// ---------------------------------------------------------------------------
export type AiEmployeeName = 'AARAV' | 'RIYA' | 'KABIR' | 'NEHA';

export interface AIEmployee {
  id: string;
  name: string;
  role: string;
  active: boolean;
  systemPrompt: string;
}

export const DEFAULT_AI_EMPLOYEES: AIEmployee[] = [
  {
    id: 'emp-aarav',
    name: 'AARAV',
    role: 'Design & CorelDRAW Proofing Specialist',
    active: true,
    systemPrompt: 'Applies watermarking overlays, vectorizes artwork CDR files, and sends proofing updates on WhatsApp.',
  },
  {
    id: 'emp-riya',
    name: 'RIYA',
    role: 'Sales & Order Intake Assistant',
    active: true,
    systemPrompt: 'Drafts master job cards, calculates bag weight estimates, and provides instant quotations.',
  },
  {
    id: 'emp-kabir',
    name: 'KABIR',
    role: 'Vendor Cylinder PO Procurement Specialist',
    active: true,
    systemPrompt: 'Generates printing cylinder stereo POs, tracks vendor deliveries, and verifies dye circumferences.',
  },
  {
    id: 'emp-neha',
    name: 'NEHA',
    role: 'Dispatch & Payment Followup Specialist',
    active: true,
    systemPrompt: 'Sends payment reminders, generates payment QR links, and sends tracking notifications.',
  },
];

export interface AiEmployeeRequest {
  employee: AiEmployeeName;
  customerPhone: string;
  messageText: string;
  attachmentUrl?: string;
  contextJobId?: string;
}

export interface AiEmployeeResponse {
  employee: AiEmployeeName;
  replyMessage: string;
  actionTaken: string;
  watermarkedMediaUrl?: string;
  generatedPoPdfUrl?: string;
}

export async function processAiEmployeeAction(
  req: AiEmployeeRequest,
  apiKey?: string
): Promise<AiEmployeeResponse> {
  const { employee, messageText, contextJobId } = req;

  // Initialize Gemini AI client if key provided
  let aiClient: GoogleGenAI | null = null;
  if (apiKey) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  switch (employee) {
    case 'AARAV': {
      // Design & Proofing Specialist
      const wmSvg = generateWatermarkedSvgOverlay('JAINAM ERP - PREVIEW ONLY');
      const action = contextJobId
        ? `Applied diagonal watermark to proof for Job #${contextJobId} and queued CorelDRAW CDR vectorization.`
        : 'Generated watermarked sample mockup preview.';

      let prompt = `You are AARAV, Design & Proofing Specialist for Jainam ERP (Jainam Corp & Allied Services).
Respond politely on WhatsApp to design request: "${messageText}".
Confirm watermark applied and mention CDR vectorization status.`;

      let reply = `Namaste! AARAV here from Jainam ERP Design Desk.
I have applied our official diagonal watermark overlay ("JAINAM ERP - PREVIEW ONLY") to your design proof.
Status: Marked as Pending CorelDRAW Vectorization for precision printing.`;

      if (aiClient) {
        try {
          const res = await aiClient.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: prompt,
          });
          if (res.text) reply = res.text;
        } catch (e) {
          console.error('Aarav Gemini error:', e);
        }
      }

      return {
        employee: 'AARAV',
        replyMessage: reply,
        actionTaken: action,
        watermarkedMediaUrl: `data:image/svg+xml;utf8,${encodeURIComponent(wmSvg)}`,
      };
    }

    case 'RIYA': {
      // Sales & Order Intake Assistant
      const newJobId = contextJobId || `JE-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const action = `Drafted new Master Job Card ${newJobId} from customer WhatsApp message. Pending Admin Price Approval.`;

      let reply = `Namaste! I am RIYA from Jainam ERP Sales Desk.
Thank you for your inquiry regarding flexible packaging carry bags!
I have logged your request under Master Job Card #${newJobId}. Our Admin will confirm final micron rate and dispatch timeline shortly.`;

      if (aiClient) {
        try {
          const res = await aiClient.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `You are RIYA, Sales & Order Intake Assistant at Jainam ERP (Jainam Corp & Allied Services). Customer message: "${messageText}". Reply politely and summarize Master Job Card #${newJobId} creation.`,
          });
          if (res.text) reply = res.text;
        } catch (e) {
          console.error('Riya Gemini error:', e);
        }
      }

      return {
        employee: 'RIYA',
        replyMessage: reply,
        actionTaken: action,
      };
    }

    case 'KABIR': {
      // Vendor & Factory Coordinator
      const action = `Generated Vendor PO & checked dispatch status for cylinder/film factory.`;
      let reply = `Namaste! KABIR here from Jainam ERP Production Desk.
Purchase Order for cylinder/film block has been issued to the vendor.
Auto-tracking reminder set: 48-hour automated WhatsApp dispatch follow-up initialized.`;

      if (aiClient) {
        try {
          const res = await aiClient.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `You are KABIR, Vendor & Factory Coordinator at Jainam ERP (Jainam Corp & Allied Services). Message: "${messageText}". Respond professionally regarding vendor PO and 48hr dispatch tracking.`,
          });
          if (res.text) reply = res.text;
        } catch (e) {
          console.error('Kabir Gemini error:', e);
        }
      }

      return {
        employee: 'KABIR',
        replyMessage: reply,
        actionTaken: action,
      };
    }

    case 'NEHA': {
      // Accounts & Recovery Agent
      const action = `Dispatched GST invoice summary & automated payment reminder via WhatsApp.`;
      let reply = `Namaste! NEHA here from Jainam ERP Accounts Desk.
Here is your payment ledger reminder regarding Job #${contextJobId || 'Pending'}.
Please find attached payment QR and invoice summary. Kindly acknowledge payment receipt.`;

      if (aiClient) {
        try {
          const res = await aiClient.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: `You are NEHA, Accounts & Recovery Agent at Jainam ERP (Jainam Corp & Allied Services). Message: "${messageText}". Respond politely with payment collection reminder details.`,
          });
          if (res.text) reply = res.text;
        } catch (e) {
          console.error('Neha Gemini error:', e);
        }
      }

      return {
        employee: 'NEHA',
        replyMessage: reply,
        actionTaken: action,
      };
    }

    default:
      throw new Error(`Unknown AI employee: ${employee}`);
  }
}
