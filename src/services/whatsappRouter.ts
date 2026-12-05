/**
 * whatsappRouter.ts
 * Production Express Router for Meta Cloud API WhatsApp Webhook
 * 
 * Capabilities:
 * 1. Meta Webhook Handshake (GET /webhook/whatsapp) with hub.verify_token validation
 * 2. Cryptographic HMAC SHA-256 Signature Verification (X-Hub-Signature-256)
 * 3. Intelligent Inbound Routing to 4 AI Employee Desks:
 *    - Aarav (Design, Artwork, CDR Vectorization & Watermarking)
 *    - Riya (Sales Intake, Micron Gauge Calculations, Master Job Cards)
 *    - Kabir (Vendor & Factory POs, Cylinder & Film Production Tracking)
 *    - Neha (Accounts & Recovery, GST Invoicing, Balance Reconciliation)
 * 4. Outbound Meta Graph API Message Dispatcher
 */

import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { processAiEmployeeAction, AiEmployeeName } from '../utils/aiEmployeeEngine';

export const whatsappRouter = Router();

// Environment configuration with production defaults
const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || 'jainam_erp_whatsapp_verify_token_2026';
const APP_SECRET = process.env.WHATSAPP_APP_SECRET || process.env.META_APP_SECRET || '';
const ACCESS_TOKEN = process.env.WHATSAPP_TOKEN || process.env.META_ACCESS_TOKEN || '';
const PHONE_NUMBER_ID = process.env.META_PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_NUMBER_ID || '';
const META_GRAPH_VERSION = 'v19.0';

/**
 * Middleware: Verify Meta Webhook HMAC SHA-256 Signature
 */
export function verifyMetaSignature(req: Request, res: Response, next: NextFunction): void {
  // If APP_SECRET is not configured in local environment, allow pass-through with warning
  if (!APP_SECRET) {
    return next();
  }

  const signatureHeader = req.headers['x-hub-signature-256'] as string;
  if (!signatureHeader) {
    console.warn('[WhatsApp Webhook] Missing X-Hub-Signature-256 header.');
    res.status(401).json({ error: 'Missing webhook signature' });
    return;
  }

  const parts = signatureHeader.split('=');
  const signature = parts[1];
  if (!signature) {
    res.status(401).json({ error: 'Malformed signature header' });
    return;
  }

  try {
    // Obtain raw buffer from body parsing middleware or fallback to stringified body
    const rawPayload = (req as any).rawBody || Buffer.from(JSON.stringify(req.body));
    const expectedSignature = crypto
      .createHmac('sha256', APP_SECRET)
      .update(rawPayload)
      .digest('hex');

    const signatureBuffer = Buffer.from(signature, 'hex');
    const expectedBuffer = Buffer.from(expectedSignature, 'hex');

    if (
      signatureBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
    ) {
      console.error('[WhatsApp Webhook] HMAC SHA-256 signature verification failed.');
      res.status(401).json({ error: 'Invalid webhook signature' });
      return;
    }

    next();
  } catch (error: any) {
    console.error('[WhatsApp Webhook] Error verifying cryptographic signature:', error.message);
    res.status(500).json({ error: 'Signature verification error' });
  }
}

/**
 * GET /webhook/whatsapp
 * Meta Cloud API Verification Handshake
 */
whatsappRouter.get('/', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode && token) {
    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('[WhatsApp Webhook] Handshake verified successfully with Meta Cloud API.');
      res.status(200).send(challenge);
      return;
    } else {
      console.warn('[WhatsApp Webhook] Handshake rejected: Token mismatch or invalid mode.', { mode, token });
      res.status(403).json({ error: 'Forbidden: Verify token mismatch' });
      return;
    }
  }

  res.status(400).json({ error: 'Missing hub.mode or hub.verify_token parameters' });
});

/**
 * Route classifier determining which AI Employee handles the message
 */
export function classifyAiEmployeeDesk(messageText: string): AiEmployeeName {
  const text = messageText.toLowerCase();

  // 1. Aarav: Design & Proofing
  if (
    text.includes('design') ||
    text.includes('artwork') ||
    text.includes('proof') ||
    text.includes('cdr') ||
    text.includes('vector') ||
    text.includes('watermark') ||
    text.includes('logo') ||
    text.includes('sample') ||
    text.includes('dye') ||
    text.includes('stereo') ||
    text.includes('mockup')
  ) {
    return 'AARAV';
  }

  // 2. Kabir: Factory & Vendor Purchase Orders
  if (
    text.includes('vendor') ||
    text.includes('factory') ||
    text.includes('po') ||
    text.includes('purchase order') ||
    text.includes('cylinder') ||
    text.includes('film') ||
    text.includes('raw material') ||
    text.includes('dispatch status') ||
    text.includes('machine') ||
    text.includes('roll')
  ) {
    return 'KABIR';
  }

  // 3. Neha: Accounts & Payment Recovery
  if (
    text.includes('payment') ||
    text.includes('account') ||
    text.includes('invoice') ||
    text.includes('bill') ||
    text.includes('gst') ||
    text.includes('outstanding') ||
    text.includes('balance') ||
    text.includes('ledger') ||
    text.includes('pay') ||
    text.includes('qr') ||
    text.includes('receipt') ||
    text.includes('overdue')
  ) {
    return 'NEHA';
  }

  // 4. Riya: Sales Intake & Pricing (Default)
  return 'RIYA';
}

/**
 * Outbound WhatsApp Dispatcher via Meta Graph API
 */
export async function sendWhatsAppMessage(toPhone: string, textBody: string): Promise<boolean> {
  if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
    console.log(`[WhatsApp Outbound MOCK] To: ${toPhone} | Message: ${textBody}`);
    return true;
  }

  // Normalize phone number (strip leading +, spaces, hyphens)
  const cleanPhone = toPhone.replace(/\D/g, '');

  try {
    const response = await fetch(`https://graph.facebook.com/${META_GRAPH_VERSION}/${PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: cleanPhone,
        type: 'text',
        text: {
          preview_url: false,
          body: textBody,
        },
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('[WhatsApp Outbound Error] Meta API response:', data);
      return false;
    }

    console.log(`[WhatsApp Outbound] Successfully sent to ${cleanPhone}:`, data);
    return true;
  } catch (error: any) {
    console.error('[WhatsApp Outbound Exception]:', error.message);
    return false;
  }
}

/**
 * POST /webhook/whatsapp
 * Inbound Webhook Event Processor
 */
whatsappRouter.post('/', verifyMetaSignature, async (req: Request, res: Response) => {
  const body = req.body;

  // Immediate 200 OK acknowledgment to prevent Meta delivery retries
  res.status(200).json({ status: 'EVENT_RECEIVED' });

  if (body.object !== 'whatsapp_business_account') {
    return;
  }

  try {
    const entries = body.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const value = change.value;
        if (!value || !value.messages) continue;

        const messages = value.messages || [];
        const contacts = value.contacts || [];
        const senderContact = contacts[0] || {};
        const senderName = senderContact.profile?.name || 'Customer';

        for (const msg of messages) {
          const from = msg.from;
          const messageId = msg.id;
          const msgType = msg.type;

          let messageText = '';
          if (msgType === 'text') {
            messageText = msg.text?.body || '';
          } else if (msgType === 'image') {
            messageText = msg.image?.caption || 'Customer sent an image for design proofing';
          } else if (msgType === 'document') {
            messageText = msg.document?.caption || `Customer attached document: ${msg.document?.filename || 'File'}`;
          } else if (msgType === 'interactive') {
            messageText = msg.interactive?.button_reply?.title || msg.interactive?.list_reply?.title || 'Interactive response';
          }

          if (!messageText) continue;

          console.log(`[WhatsApp Inbound] From: ${senderName} (${from}) | Text: "${messageText}"`);

          // 1. Determine destination AI Employee Desk
          const assignedEmployee = classifyAiEmployeeDesk(messageText);

          // 2. Execute AI Employee Action via Engine
          const apiKey = process.env.GEMINI_API_KEY;
          const actionResult = await processAiEmployeeAction(
            {
              employee: assignedEmployee,
              customerPhone: from,
              messageText: `[Customer: ${senderName}] ${messageText}`,
              attachmentUrl: msg.image?.id || msg.document?.id,
            },
            apiKey
          );

          console.log(`[AI Employee Desk: ${assignedEmployee}] Generated response for ${from}:`, actionResult.actionTaken);

          // 3. Dispatch automated reply back to WhatsApp
          if (actionResult.replyMessage) {
            await sendWhatsAppMessage(from, actionResult.replyMessage);
          }
        }
      }
    }
  } catch (err: any) {
    console.error('[WhatsApp Webhook Handler Exception]:', err.message);
  }
});

/**
 * Status Check & Diagnostic Info
 */
whatsappRouter.get('/status', (req: Request, res: Response) => {
  res.json({
    status: 'ACTIVE',
    webhookConfigured: Boolean(VERIFY_TOKEN),
    appSecretConfigured: Boolean(APP_SECRET),
    metaTokenConfigured: Boolean(ACCESS_TOKEN),
    phoneNumberIdConfigured: Boolean(PHONE_NUMBER_ID),
    activeEmployeeDesks: ['AARAV', 'RIYA', 'KABIR', 'NEHA'],
    timestamp: new Date().toISOString(),
  });
});
