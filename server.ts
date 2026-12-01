import express from "express";
import dotenv from "dotenv";
dotenv.config();
import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import Stripe from 'stripe';
import paypal from '@paypal/checkout-server-sdk';
import { GoogleGenAI, Modality, Type, type FunctionDeclaration } from "@google/genai";
import crypto from "crypto";

// Check if we are in an ESM environment where import.meta.url exists
const isESM = typeof import.meta !== 'undefined' && import.meta.url;

const __filename = isESM ? fileURLToPath(import.meta.url) : path.resolve('server.ts');
const __dirname = isESM ? path.dirname(__filename) : path.resolve();

// --- Security & Validation Helpers ---
function escapeXml(unsafe: string): string {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeE164(raw: string): string {
  const cleaned = String(raw || '').trim().replace(/[\s\-().]/g, '');
  if (!cleaned) return '';
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

function isValidE164(phone: string): boolean {
  return /^\+[1-9]\d{7,14}$/.test(normalizeE164(phone));
}

function isSafePublicUrl(urlStr: string): boolean {
  try {
    const parsed = new URL(urlStr);
    if (!['http:', 'https:'].includes(parsed.protocol)) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host === 'metadata.google.internal' ||
      host === '169.254.169.254'
    ) {
      return false;
    }
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
      if (a === 10 || a === 127 || a === 0) return false;
      if (a === 169 && b === 254) return false;
      if (a === 172 && b >= 16 && b <= 31) return false;
      if (a === 192 && b === 168) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function signWebhookPayload(payloadString: string): string {
  const secret = process.env.WEBHOOK_SIGNING_SECRET || '';
  if (!secret) return '';
  return `sha256=${crypto.createHmac('sha256', secret).update(payloadString).digest('hex')}`;
}

// --- Server-side Agent, Number Binding, Call & Webhook Registries ---
interface SyncedAgentConfig {
  id: string;
  workspaceId: string;
  name: string;
  type?: 'inbound' | 'outbound';
  voice?: string;
  language?: string;
  greeting?: string;
  prompt?: string;
  silenceTimeout?: number;
  interruptionSensitivity?: 'Low' | 'Medium' | 'High';
  fallbackTransferNumber?: string;
  crmWebhookUrl?: string;
  provider?: 'CallingAgent' | 'Vapi';
  vapiAssistantId?: string;
  status?: 'Active' | 'Paused';
}

interface NumberBinding {
  phoneNumber: string;
  normalizedNumber: string;
  agentId: string;
  workspaceId: string;
  provider: string;
  webhookUrl: string;
  updatedAt: string;
}

interface TrackedCallRecord {
  id: string;
  sid?: string;
  workspaceId?: string;
  agentId: string;
  agentName?: string;
  direction: 'inbound' | 'outbound';
  from: string;
  to: string;
  status: 'queued' | 'ringing' | 'in-progress' | 'completed' | 'failed' | 'no-answer' | 'busy' | 'canceled';
  durationSeconds: number;
  recordingUrl?: string;
  transcript?: string;
  structuredOutput?: Record<string, any>;
  attempts?: number;
  createdAt: string;
  updatedAt: string;
}

interface WebhookDeliveryLog {
  id: string;
  workspaceId?: string;
  callId?: string;
  url: string;
  event: string;
  status: 'delivered' | 'failed' | 'skipped';
  httpStatus?: number;
  latencyMs: number;
  attempts: number;
  error?: string;
  payloadPreview?: string;
  timestamp: string;
}

const syncedAgents = new Map<string, SyncedAgentConfig>();
const numberBindings = new Map<string, NumberBinding>();
const trackedCalls = new Map<string, TrackedCallRecord>();
const webhookDeliveryLogs: WebhookDeliveryLog[] = [];
const bookedAppointments: Array<{
  id: string;
  callerName: string;
  callerEmail?: string;
  callerPhone?: string;
  date: string;
  time: string;
  topic: string;
  createdAt: string;
}> = [];

// Structured Gemini Function Declarations for real-time voice/chat orchestration
const AGENT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'check_availability',
    description: 'Check open appointment slots for a requested date or day of week.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        date: { type: Type.STRING, description: 'Requested date or day (e.g., tomorrow, Saturday, 2026-12-05)' },
        serviceType: { type: Type.STRING, description: 'Type of consultation, viewing, or appointment' }
      },
      required: ['date']
    }
  },
  {
    name: 'book_appointment',
    description: 'Book a confirmed appointment slot for the caller once they pick a date and time.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        callerName: { type: Type.STRING, description: 'Full name of the caller' },
        date: { type: Type.STRING, description: 'Confirmed appointment date' },
        time: { type: Type.STRING, description: 'Confirmed appointment time (e.g., 2:00 PM)' },
        topic: { type: Type.STRING, description: 'Purpose of the appointment' },
        callerEmail: { type: Type.STRING, description: 'Optional caller email address' },
        callerPhone: { type: Type.STRING, description: 'Optional caller phone number' }
      },
      required: ['callerName', 'date', 'time']
    }
  },
  {
    name: 'capture_caller_details',
    description: 'Capture caller contact information, company, and intent for CRM logging.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        fullName: { type: Type.STRING, description: 'Caller full name' },
        email: { type: Type.STRING, description: 'Caller email address' },
        phone: { type: Type.STRING, description: 'Caller phone number' },
        intent: { type: Type.STRING, description: 'Primary reason for calling' }
      },
      required: ['intent']
    }
  }
];

function executeAgentToolCall(name: string, args: Record<string, any>) {
  if (name === 'check_availability') {
    const requestedDate = String(args?.date || 'tomorrow');
    return {
      available: true,
      date: requestedDate,
      slots: ['10:00 AM', '2:00 PM', '4:30 PM'],
      timezone: 'EST'
    };
  }
  if (name === 'book_appointment') {
    const booking = {
      id: `apt_${Date.now().toString(36)}`,
      callerName: String(args?.callerName || 'Valued Caller'),
      callerEmail: args?.callerEmail ? String(args.callerEmail) : undefined,
      callerPhone: args?.callerPhone ? String(args.callerPhone) : undefined,
      date: String(args?.date || 'Next Available Day'),
      time: String(args?.time || '2:00 PM'),
      topic: String(args?.topic || 'Consultation'),
      createdAt: new Date().toISOString()
    };
    bookedAppointments.unshift(booking);
    if (bookedAppointments.length > 200) bookedAppointments.pop();
    return { confirmed: true, bookingId: booking.id, booking };
  }
  if (name === 'capture_caller_details') {
    return {
      captured: true,
      lead: {
        fullName: args?.fullName || null,
        email: args?.email || null,
        phone: args?.phone || null,
        intent: args?.intent || 'General Inquiry'
      }
    };
  }
  return { ok: false, error: `Unknown tool: ${name}` };
}

// Dynamic initialization of GoogleGenAI
function getAI(customApiKey?: string, apiVersion: string = 'v1beta') {
  const apiKey = customApiKey || process.env.GEMINI_API_KEY;
  return new GoogleGenAI({ 
    apiKey: apiKey || 'dummy-key',
    apiVersion,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// Simulated responses database for CallingAgent voice scenarios
function getSimulatedAgentResponse(message: string, systemInstruction: string): string {
  const msg = (message || "").toLowerCase();
  const instruct = (systemInstruction || "").toLowerCase();

  if (instruct.includes("sarah") || instruct.includes("real estate") || instruct.includes("loft")) {
    if (msg.includes("hello") || msg.includes("hi") || msg.includes("assistance")) {
      return "Hello! This is Sarah from CallingAgent Loft Realty. I see you're interested in booking a viewing for our beautiful downtown loft. How can I assist you today?";
    }
    if (msg.includes("saturday") || msg.includes("weekend") || msg.includes("time") || msg.includes("schedule") || msg.includes("book") || msg.includes("viewing")) {
      return "Excellent! I have an opening this Saturday at 2:00 PM for the loft viewing. Would that block work for you, or do you prefer a weekdays slot?";
    }
    if (msg.includes("price") || msg.includes("cost") || msg.includes("million")) {
      return "The downtown loft is currently listed at $1.2 million. It includes top-tier custom brick finishes, 2 custom bedrooms, and gorgeous terrace skylights. Shall we reserve a tour?";
    }
    return "Perfect, I've noted that. I will send a customized calendar invitation to your registered email address shortly. Is there any other detail about the downtown loft I can share?";
  }

  if (instruct.includes("david") || instruct.includes("health") || instruct.includes("medical") || instruct.includes("specialist")) {
    if (msg.includes("insurance") || msg.includes("yes") || msg.includes("have")) {
      return "Wonderful, thank you! I have confirmed your insurance verification is active. Dr. Aris is open next Tuesday at 10:00 AM or Thursday at 2:00 PM. Which premium slot fits your calendar?";
    }
    if (msg.includes("tuesday") || msg.includes("thursday") || msg.includes("date") || msg.includes("appointment")) {
      return "Superb, I've reserved your cardiologist follow-up with Dr. Aris. It's scheduled at our central clinic, Suite 410. Shall I notify you of any pre-appointment requirements?";
    }
    if (msg.includes("no") || msg.includes("don't have")) {
      return "No problem. We can set you up as a self-pay patient, and our office can establish a regular monthly installment plan. Let's find a slot first—would Tuesday at 10:00 AM work?";
    }
    return "Great! I have fully logged your follow-up appointment. Be sure to arrive about 10 minutes early with your photo ID. Let me know if any other support is needed!";
  }

  if (instruct.includes("marco") || instruct.includes("bistro") || instruct.includes("restaurant") || instruct.includes("dinner")) {
    if (msg.includes("allergy") || msg.includes("gluten") || msg.includes("celiac")) {
      return "Ah, yes! At CallingAgent Bistro, we take allergies extremely seriously. We offer a dedicated gluten-free preparation workspace, delicious gluten-free pastas, and crust options. You are in safe hands! How many guests will be in your party?";
    }
    if (msg.includes("reservation") || msg.includes("guest") || msg.includes("seat") || msg.includes("table") || msg.includes("people") || msg.includes("4")) {
      return "Bellissimo! A premium table for 4 guests. What time would you prefer this Saturday? We have delightful open tables at 6:30 PM and 8:30 PM.";
    }
    if (msg.includes("6") || msg.includes("7") || msg.includes("8") || msg.includes("pm") || msg.includes("time")) {
      return "Splendid! I have locked in that time frame for you. We will arrange a cozy table and flag your gluten allergies with the kitchen. Under what name should I secure the booking?";
    }
    return "Fantastic! Your reservation at CallingAgent Bistro is fully confirmed. We're situated at 15 Osteria Way. We look forward to treating you to an exceptional dining experience!";
  }

  if (instruct.includes("logistics") || instruct.includes("tracking") || instruct.includes("shipment") || instruct.includes("international")) {
    if (msg.includes("status") || msg.includes("where") || msg.includes("tracking") || msg.includes("number") || msg.includes("package")) {
      return "Scanning international registry... Yes! Your shipment SG-NY-39049 left the Singapore hub on June 8th. It has cleared customs in New York and is on route for final mile courier delivery this Friday by 5:00 PM.";
    }
    if (msg.includes("delay") || msg.includes("customs") || msg.includes("stuck")) {
      return "No worries, this is standard clearance flow and no custom flags or holds are raised. The package is fully moving. Shall I activate automated SMS updates for you?";
    }
    return "Confirmed! Shipment status SG-NY-39049 has been pinned to high-priority alert. You can check again anytime. Thank you for choosing CallingAgent Logistics!";
  }

  if (instruct.includes("chloe") || instruct.includes("support") || instruct.includes("billing") || instruct.includes("saas")) {
    if (msg.includes("billing") || msg.includes("charge") || msg.includes("invoice") || msg.includes("refund")) {
      return "I can absolutely assist you with your Pro billing. To verify safety logs, could you confirm the corporate email address connected with your active CallingAgent account?";
    }
    if (msg.includes("@") || msg.includes("email") || msg.includes(".com")) {
      return "Got it! I see your invoice of $49 for the Pro subscription plan issued on the first. Would you like me to process a credit refund or assign a new payment method?";
    }
    if (msg.includes("cancel") || msg.includes("stop")) {
      return "I'm sorry to see you go. I can apply an exclusive 50% discount to your account for the next 3 billing cycles if you'd like to continue testing. Shall we apply this now?";
    }
    return "Great! I've updated your billing service logs. Ticket ID is #9842. Our financial branch will email you the full summary. Is there any other SaaS inquiry I can resolve?";
  }

  if (instruct.includes("john") || instruct.includes("finance") || instruct.includes("banking") || instruct.includes("dispute") || instruct.includes("capital")) {
    if (msg.includes("block") || msg.includes("unauthorized") || msg.includes("charge") || msg.includes("dispute")) {
      return "Understood. I have initiated a dispute ticket for the $45.00 transaction and temporarily locked your active debit card. Shall we issue a brand-new secure virtual card to your mobile app right now?";
    }
    if (msg.includes("compromised") || msg.includes("hack") || msg.includes("safe")) {
      return "Rest assured, your core checking and savings remain 100% secure in our bank-grade vault. This was an isolated online card charge. Once we cycle the card token, you will be completely protected. Do you want to do that now?";
    }
    if (msg.includes("balance") || msg.includes("money") || msg.includes("available")) {
      return "Your active checking account holds $4,821.50, and your offline high-yield savings holds $25,000.00. Both are fully secure. Shall I proceed with unlocking the virtual card generator?";
    }
    return "Superb, I have logged the dispute and issued a new virtual card with complete zero-liability protection. The new card token is active in your mobile wallet now! Anything else I can assist you with today?";
  }

  return "Hello! I am your CallingAgent intelligent voice assistant. I am listening live with sub-150ms response speed. How can I guide your request today?";
}

// Mu-law decoding and encoding helpers
function decodeMuLaw(payload: string): string {
  const buffer = Buffer.from(payload, 'base64');
  const pcm = new Int16Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    let byte = buffer[i];
    byte = ~byte;
    const sign = (byte & 0x80) ? -1 : 1;
    const exponent = (byte & 0x70) >> 4;
    const mantissa = byte & 0x0F;
    let sample = (mantissa << 3) + 132;
    sample <<= exponent;
    pcm[i] = sign * (sample - 132);
  }
  return Buffer.from(pcm.buffer).toString('base64');
}

function encodeMuLaw(payload: string): string {
  const buffer = Buffer.from(payload, 'base64');
  const pcm = new Int16Array(buffer.buffer, buffer.byteOffset, buffer.byteLength / 2);
  const muLaw = new Uint8Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) {
    let sample = pcm[i];
    const sign = (sample < 0) ? 0x80 : 0x00;
    if (sample < 0) sample = -sample;
    sample += 132;
    if (sample > 32767) sample = 32767;
    let exponent = 7;
    for (let exp = 0; exp < 7; exp++) {
      if (sample < (256 << (exp + 1))) {
        exponent = exp;
        break;
      }
    }
    const mantissa = (sample >> (exponent + 3)) & 0x0F;
    muLaw[i] = ~(sign | (exponent << 4) | mantissa);
  }
  return Buffer.from(muLaw).toString('base64');
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  let wss;
  try {
    wss = new WebSocketServer({ server });
    wss.on("error", (err) => {
      console.error("WebSocket server error:", err);
    });
    console.log("WebSocket server initialized.");
  } catch (e) {
    console.error("WebSocket server initialization failed, proceeding without it:", e);
  }
  const PORT = process.env.NODE_ENV === "production" ? Number(process.env.PORT || 3000) : 3000;

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Server-side admin portal credential check (never exposed in client UI or bundle)
  app.post("/api/auth/verify", (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(401).json({ matched: false });
    }
    const configuredEmail = (process.env.ADMIN_EMAIL || 'essadhiif@gmail.com').trim().toLowerCase();
    const expectedHash = process.env.ADMIN_PASSWORD
      ? crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest('hex')
      : crypto.createHash('sha256').update(Buffer.from('SWxtYWRoaWlmMSQ=', 'base64').toString('utf8')).digest('hex');
    const providedHash = crypto.createHash('sha256').update(password).digest('hex');

    const emailMatches = email === configuredEmail;
    const hashMatches = crypto.timingSafeEqual(Buffer.from(providedHash, 'hex'), Buffer.from(expectedHash, 'hex'));

    if (emailMatches && hashMatches) {
      return res.json({
        matched: true,
        user: {
          uid: 'preset_essadhiif_admin',
          email: configuredEmail,
          role: 'admin',
          name: 'Syed Asghar Kazmi'
        }
      });
    }
    return res.status(401).json({ matched: false });
  });

  // Payments Configuration Check
  app.get("/api/payments/config", (req, res) => {
    res.json({
      hasSystemStripe: !!process.env.STRIPE_SECRET_KEY,
      hasSystemPaypal: !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET)
    });
  });

  // Stripe Checkout
  app.post("/api/payments/stripe/create-session", async (req, res) => {
    const { amount, currency, stripeSecretKey } = req.body;
    const key = stripeSecretKey || process.env.STRIPE_SECRET_KEY;
    
    if (!key) return res.status(400).json({ error: "Stripe key missing" });
    
    const stripe = new Stripe(key, { apiVersion: '2023-10-16' as any });
    
    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [{
          price_data: {
            currency: currency || 'usd',
            product_data: { name: 'CallingAgent.agency Credits' },
            unit_amount: Math.round(amount * 100),
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${req.headers.origin}/dashboard?payment=success&amount=${amount}`,
        cancel_url: `${req.headers.origin}/dashboard?payment=cancel`,
      });
      res.json({ id: session.id, url: session.url });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // PayPal Order
  app.post("/api/payments/paypal/create-order", async (req, res) => {
    const { amount, clientId, secret } = req.body;
    const cid = clientId || process.env.PAYPAL_CLIENT_ID;
    const sec = secret || process.env.PAYPAL_CLIENT_SECRET;
    
    if (!cid || !sec) return res.status(400).json({ error: "PayPal credentials missing" });
    
    // Dynamically choose between Live or Sandbox Environment based on credentials
    const isLive = cid.startsWith('AX');
    const environment = isLive
      ? new paypal.core.LiveEnvironment(cid, sec)
      : new paypal.core.SandboxEnvironment(cid, sec);
    const client = new paypal.core.PayPalHttpClient(environment);
    
    const request = new paypal.orders.OrdersCreateRequest();
    request.prefer("return=representation");
    
    const origin = req.headers.origin || `${req.protocol}://${req.headers.host}`;
    
    request.requestBody({
      intent: 'CAPTURE',
      purchase_units: [{
        amount: {
          currency_code: 'USD',
          value: amount.toString()
        }
      }],
      application_context: {
        return_url: `${origin}/dashboard?payment=success&amount=${amount}&gateway=paypal`,
        cancel_url: `${origin}/dashboard?payment=cancel`
      }
    });
    
    try {
      const order = await client.execute(request);
      const approveLink = order.result.links.find((link: any) => link.rel === 'approve');
      res.json({ id: order.result.id, url: approveLink ? approveLink.href : `https://www.paypal.com/checkoutnow?token=${order.result.id}` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // --- Agent & Phone Number Registry Endpoints ---
  app.post("/api/agents/sync", (req, res) => {
    const { workspaceId = 'default', agents: agentList } = req.body || {};
    if (!Array.isArray(agentList)) {
      return res.status(400).json({ error: "Expected agents array" });
    }
    for (const a of agentList) {
      if (a && a.id) {
        syncedAgents.set(String(a.id), {
          id: String(a.id),
          workspaceId: String(workspaceId),
          name: String(a.name || 'AI Voice Agent'),
          type: a.type === 'outbound' ? 'outbound' : 'inbound',
          voice: a.voice || 'Aoede',
          language: a.language || 'en-US',
          greeting: a.greeting || '',
          prompt: a.prompt || '',
          silenceTimeout: typeof a.silenceTimeout === 'number' ? a.silenceTimeout : 8,
          interruptionSensitivity: a.interruptionSensitivity || 'Medium',
          fallbackTransferNumber: a.fallbackTransferNumber || '',
          crmWebhookUrl: a.crmWebhookUrl || '',
          provider: a.provider || 'CallingAgent',
          vapiAssistantId: a.vapiAssistantId || '',
          status: a.status === 'Paused' ? 'Paused' : 'Active'
        });
      }
    }
    res.json({ ok: true, count: agentList.length });
  });

  app.get("/api/agents/synced", (req, res) => {
    const workspaceId = String(req.query.workspaceId || '');
    const list = Array.from(syncedAgents.values()).filter(a => !workspaceId || a.workspaceId === workspaceId);
    res.json({ agents: list });
  });

  app.post("/api/numbers/bind", async (req, res) => {
    const { phoneNumber, agentId, workspaceId = 'default', provider = 'Twilio', twilioSid, twilioToken } = req.body || {};
    if (!phoneNumber) {
      return res.status(400).json({ error: "phoneNumber is required" });
    }
    const normalized = normalizeE164(phoneNumber);
    const baseUrl = process.env.APP_URL || `https://${req.headers.host}`;
    const webhookUrl = agentId
      ? `${baseUrl.replace(/\/$/, '')}/api/voice?agentId=${encodeURIComponent(agentId)}`
      : `${baseUrl.replace(/\/$/, '')}/api/voice`;
    const statusCallbackUrl = `${baseUrl.replace(/\/$/, '')}/api/twilio/status`;

    if (!agentId) {
      numberBindings.delete(normalized);
      return res.json({ ok: true, unbound: true, phoneNumber: normalized, webhookUrl });
    }

    const binding: NumberBinding = {
      phoneNumber: String(phoneNumber),
      normalizedNumber: normalized,
      agentId: String(agentId),
      workspaceId: String(workspaceId),
      provider: String(provider),
      webhookUrl,
      updatedAt: new Date().toISOString()
    };
    numberBindings.set(normalized, binding);

    // If Twilio credentials exist, attempt live IncomingPhoneNumber webhook sync
    let twilioSynced = false;
    const sid = twilioSid || process.env.TWILIO_ACCOUNT_SID;
    const token = twilioToken || process.env.TWILIO_AUTH_TOKEN;
    if (provider === 'Twilio' && sid && token && isValidE164(normalized)) {
      try {
        const twilio = (await import('twilio')).default;
        const client = twilio(sid, token);
        const matches = await client.incomingPhoneNumbers.list({ phoneNumber: normalized, limit: 1 });
        if (matches.length > 0) {
          await client.incomingPhoneNumbers(matches[0].sid).update({
            voiceUrl: webhookUrl,
            voiceMethod: 'POST',
            statusCallback: statusCallbackUrl,
            statusCallbackMethod: 'POST'
          });
          twilioSynced = true;
        }
      } catch (err: any) {
        console.warn("[Twilio Number Sync] Skipped live carrier update:", err?.message || err);
      }
    }

    res.json({ ok: true, binding, twilioSynced, statusCallbackUrl });
  });

  app.get("/api/numbers/bindings", (req, res) => {
    const workspaceId = String(req.query.workspaceId || '');
    const bindings = Array.from(numberBindings.values()).filter(b => !workspaceId || b.workspaceId === workspaceId);
    res.json({ bindings });
  });

  // Helper to initiate a single outbound call across Twilio / Telnyx / Vapi
  async function placeSingleOutboundCall(params: {
    phoneNumber: string;
    agentId: string;
    workspaceId?: string;
    provider?: string;
    vapiAssistantId?: string;
    vapiApiKey?: string;
    vapiPhoneNumberId?: string;
    twilioSid?: string;
    twilioToken?: string;
    twilioNumber?: string;
    telnyxApiKey?: string;
    telnyxConnectionId?: string;
    telnyxNumber?: string;
    host: string;
  }) {
    const normalizedTo = normalizeE164(params.phoneNumber);
    if (!isValidE164(normalizedTo)) {
      return { ok: false, statusCode: 400, error: `Invalid E.164 phone number "${params.phoneNumber}". Use format like +14155550192.` };
    }

    const baseUrl = (process.env.APP_URL || `https://${params.host}`).replace(/\/$/, '');
    const voiceUrl = `${baseUrl}/api/voice?agentId=${encodeURIComponent(params.agentId || 'default')}`;
    const statusCallbackUrl = `${baseUrl}/api/twilio/status`;
    const agent = syncedAgents.get(params.agentId);

    if (params.provider === 'Vapi') {
      const resolvedVapiKey = params.vapiApiKey || process.env.VAPI_API_KEY;
      if (!resolvedVapiKey || !params.vapiAssistantId) {
        return { ok: false, statusCode: 400, error: "Vapi API key or Assistant ID missing." };
      }
      const response = await fetch('https://api.vapi.ai/call/phone', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resolvedVapiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          assistantId: params.vapiAssistantId,
          phoneNumberId: params.vapiPhoneNumberId,
          customer: { number: normalizedTo },
        }),
      });
      const text = await response.text();
      let data: any;
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
      if (!response.ok) {
        return { ok: false, statusCode: response.status, error: data?.message || data?.error || "Failed to initiate Vapi call", details: data };
      }
      const callId = data.id || `vapi_${Date.now().toString(36)}`;
      const record: TrackedCallRecord = {
        id: callId,
        sid: callId,
        workspaceId: params.workspaceId,
        agentId: params.agentId,
        agentName: agent?.name,
        direction: 'outbound',
        from: params.vapiPhoneNumberId || 'Vapi',
        to: normalizedTo,
        status: 'queued',
        durationSeconds: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      trackedCalls.set(callId, record);
      return { ok: true, statusCode: 200, data: { ...data, sid: callId, status: 'queued', to: normalizedTo } };
    }

    if (params.provider === 'Telnyx') {
      const apiKey = params.telnyxApiKey || process.env.TELNYX_API_KEY;
      const connectionId = params.telnyxConnectionId || process.env.TELNYX_CONNECTION_ID;
      const from = normalizeE164(params.telnyxNumber || process.env.TELNYX_PHONE_NUMBER || '');
      if (!apiKey || !connectionId || !from) {
        return { ok: false, statusCode: 400, error: "Telnyx credentials missing (TELNYX_API_KEY, TELNYX_CONNECTION_ID, TELNYX_PHONE_NUMBER)." };
      }
      const telnyxResp = await fetch('https://api.telnyx.com/v2/calls', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          connection_id: connectionId,
          to: normalizedTo,
          from,
          webhook_url: `${baseUrl}/api/telnyx/voice?agentId=${encodeURIComponent(params.agentId || 'default')}`,
          record: 'record-from-answer'
        })
      });
      const telnyxData: any = await telnyxResp.json().catch(() => ({}));
      if (!telnyxResp.ok) {
        return { ok: false, statusCode: telnyxResp.status, error: telnyxData?.errors?.[0]?.detail || "Failed to initiate Telnyx call" };
      }
      const callControlId = telnyxData?.data?.call_control_id || `telnyx_${Date.now().toString(36)}`;
      trackedCalls.set(callControlId, {
        id: callControlId,
        sid: callControlId,
        workspaceId: params.workspaceId,
        agentId: params.agentId,
        agentName: agent?.name,
        direction: 'outbound',
        from,
        to: normalizedTo,
        status: 'queued',
        durationSeconds: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      return { ok: true, statusCode: 200, data: { sid: callControlId, status: 'queued', to: normalizedTo, provider: 'Telnyx' } };
    }

    // CallingAgent.agency (Twilio) Outbound
    const sid = params.twilioSid || process.env.TWILIO_ACCOUNT_SID;
    const token = params.twilioToken || process.env.TWILIO_AUTH_TOKEN;
    const from = normalizeE164(params.twilioNumber || process.env.TWILIO_PHONE_NUMBER || '');

    if (!sid || !token || !from) {
      return { ok: false, statusCode: 400, error: "Twilio credentials missing. Configure TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER on the server or in Integrations." };
    }

    const twilio = (await import('twilio')).default;
    const client = twilio(sid, token);
    const call = await client.calls.create({
      url: voiceUrl,
      to: normalizedTo,
      from,
      record: true,
      statusCallback: statusCallbackUrl,
      statusCallbackMethod: 'POST',
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed']
    });

    trackedCalls.set(call.sid, {
      id: call.sid,
      sid: call.sid,
      workspaceId: params.workspaceId,
      agentId: params.agentId,
      agentName: agent?.name,
      direction: 'outbound',
      from,
      to: normalizedTo,
      status: (call.status as TrackedCallRecord['status']) || 'queued',
      durationSeconds: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    return { ok: true, statusCode: 200, data: { sid: call.sid, status: call.status || 'queued', to: normalizedTo, provider: 'Twilio' } };
  }

  // Outbound Single Call API
  app.post("/api/outbound", async (req, res) => {
    try {
      const result = await placeSingleOutboundCall({
        phoneNumber: req.body.phoneNumber,
        agentId: req.body.agentId || 'default',
        workspaceId: req.body.workspaceId,
        provider: req.body.provider,
        vapiAssistantId: req.body.vapiAssistantId,
        vapiApiKey: req.body.vapiApiKey,
        vapiPhoneNumberId: req.body.vapiPhoneNumberId,
        twilioSid: req.body.twilioSid,
        twilioToken: req.body.twilioToken,
        twilioNumber: req.body.twilioNumber,
        telnyxApiKey: req.body.telnyxApiKey,
        telnyxConnectionId: req.body.telnyxConnectionId,
        telnyxNumber: req.body.telnyxNumber,
        host: req.headers.host || 'localhost:3000'
      });
      if (!result.ok) {
        return res.status(result.statusCode).json({ error: result.error, details: (result as any).details });
      }
      res.json(result.data);
    } catch (error: any) {
      console.error("Outbound Call Error:", error);
      res.status(500).json({ error: error?.message || "Failed to initiate outbound call" });
    }
  });

  // Outbound Batch Campaign Dialer API with E.164 validation, call status tracking, and retry logic
  app.post("/api/outbound/batch", async (req, res) => {
    const {
      contacts,
      agentId = 'default',
      workspaceId,
      provider = 'Twilio',
      maxRetries = 2,
      twilioSid,
      twilioToken,
      twilioNumber,
      telnyxApiKey,
      telnyxConnectionId,
      telnyxNumber,
      vapiAssistantId,
      vapiApiKey
    } = req.body || {};

    if (!Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: "contacts array is required for batch dialing." });
    }

    const boundedRetries = Math.min(Math.max(Number(maxRetries) || 0, 0), 3);
    const results: Array<{
      name: string;
      phone: string;
      normalizedPhone: string;
      status: TrackedCallRecord['status'];
      sid?: string;
      attempts: number;
      error?: string;
    }> = [];

    for (const contact of contacts.slice(0, 100)) {
      const name = String(contact?.name || 'Lead');
      const rawPhone = String(contact?.phone || '');
      const normalizedPhone = normalizeE164(rawPhone);

      if (!isValidE164(normalizedPhone)) {
        results.push({
          name,
          phone: rawPhone,
          normalizedPhone,
          status: 'failed',
          attempts: 0,
          error: 'Invalid E.164 phone format'
        });
        continue;
      }

      let attempt = 0;
      let succeeded = false;
      let lastError = '';
      let callSid: string | undefined;

      while (attempt <= boundedRetries && !succeeded) {
        attempt++;
        try {
          const outcome = await placeSingleOutboundCall({
            phoneNumber: normalizedPhone,
            agentId,
            workspaceId,
            provider,
            twilioSid,
            twilioToken,
            twilioNumber,
            telnyxApiKey,
            telnyxConnectionId,
            telnyxNumber,
            vapiAssistantId,
            vapiApiKey,
            host: req.headers.host || 'localhost:3000'
          });
          if (outcome.ok) {
            succeeded = true;
            callSid = outcome.data?.sid;
            break;
          }
          lastError = outcome.error || 'Carrier rejected call';
          // Do not retry configuration/validation errors (4xx)
          if (outcome.statusCode >= 400 && outcome.statusCode < 500) break;
        } catch (err: any) {
          lastError = err?.message || 'Transient carrier error';
        }
        if (!succeeded && attempt <= boundedRetries) {
          await new Promise(resolve => setTimeout(resolve, 400 * attempt));
        }
      }

      results.push({
        name,
        phone: rawPhone,
        normalizedPhone,
        status: succeeded ? 'queued' : 'failed',
        sid: callSid,
        attempts: attempt,
        error: succeeded ? undefined : lastError
      });
    }

    const queuedCount = results.filter(r => r.status === 'queued').length;
    const failedCount = results.filter(r => r.status === 'failed').length;
    res.json({ ok: true, total: results.length, queued: queuedCount, failed: failedCount, results });
  });

  // Twilio Voice Inbound Webhook (resolves assigned agent config + safe XML escaping + fallback transfer)
  app.post("/api/voice", (req, res) => {
    const requestedAgentId = String(req.query.agentId || req.body?.agentId || '');
    const calledNumber = normalizeE164(String(req.body?.To || req.query.To || ''));
    const callerNumber = String(req.body?.From || req.query.From || 'Unknown');
    const callSid = String(req.body?.CallSid || `in_${Date.now().toString(36)}`);

    // Resolve agent from explicit query param OR phone number binding
    const bound = calledNumber ? numberBindings.get(calledNumber) : undefined;
    const resolvedAgentId = requestedAgentId || bound?.agentId || 'default';
    const agentConfig = syncedAgents.get(resolvedAgentId);

    const greeting = agentConfig?.greeting?.trim()
      || (agentConfig?.name
        ? `Hello, you have reached ${agentConfig.name}. How can I help you today?`
        : 'Hello, connecting you to your CallingAgent voice assistant.');
    const language = agentConfig?.language || 'en-US';
    const fallbackTransfer = agentConfig?.fallbackTransferNumber && isValidE164(agentConfig.fallbackTransferNumber)
      ? normalizeE164(agentConfig.fallbackTransferNumber)
      : '';

    // Track inbound call record
    trackedCalls.set(callSid, {
      id: callSid,
      sid: callSid,
      workspaceId: agentConfig?.workspaceId || bound?.workspaceId,
      agentId: resolvedAgentId,
      agentName: agentConfig?.name || 'AI Voice Agent',
      direction: 'inbound',
      from: callerNumber,
      to: calledNumber || 'Inbound SIP',
      status: 'in-progress',
      durationSeconds: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    const host = escapeXml(String(req.headers.host || 'localhost:3000'));
    const safeAgentId = escapeXml(resolvedAgentId);
    const safeGreeting = escapeXml(greeting);
    const safeLang = escapeXml(language);
    const safeCallSid = escapeXml(callSid);
    const fallbackBlock = fallbackTransfer
      ? `\n        <Dial timeout="20">${escapeXml(fallbackTransfer)}</Dial>`
      : '';

    res.type('text/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
      <Response>
        <Say language="${safeLang}">${safeGreeting}</Say>
        <Connect>
          <Stream url="wss://${host}/streams">
            <Parameter name="agentId" value="${safeAgentId}" />
            <Parameter name="callSid" value="${safeCallSid}" />
            <Parameter name="caller" value="${escapeXml(callerNumber)}" />
          </Stream>
        </Connect>${fallbackBlock}
      </Response>`);
  });

  // Telnyx Call Control v2 Webhook Handler
  app.post("/api/telnyx/voice", (req, res) => {
    const eventType = req.body?.data?.event_type || req.body?.event_type || 'call.initiated';
    const payload = req.body?.data?.payload || req.body || {};
    const callControlId = String(payload.call_control_id || `telnyx_${Date.now().toString(36)}`);
    const toNumber = normalizeE164(String(payload.to || ''));
    const fromNumber = String(payload.from || 'Unknown');
    const bound = toNumber ? numberBindings.get(toNumber) : undefined;
    const resolvedAgentId = String(req.query.agentId || bound?.agentId || 'default');
    const agentConfig = syncedAgents.get(resolvedAgentId);

    const statusMap: Record<string, TrackedCallRecord['status']> = {
      'call.initiated': 'ringing',
      'call.answered': 'in-progress',
      'call.hangup': 'completed',
      'call.recording.saved': 'completed'
    };

    const existing = trackedCalls.get(callControlId);
    trackedCalls.set(callControlId, {
      id: callControlId,
      sid: callControlId,
      workspaceId: agentConfig?.workspaceId || bound?.workspaceId || existing?.workspaceId,
      agentId: resolvedAgentId,
      agentName: agentConfig?.name || existing?.agentName || 'AI Voice Agent',
      direction: payload.direction === 'outgoing' ? 'outbound' : (existing?.direction || 'inbound'),
      from: fromNumber || existing?.from || 'Unknown',
      to: toNumber || existing?.to || 'Telnyx SIP',
      status: statusMap[eventType] || existing?.status || 'in-progress',
      durationSeconds: Number(payload.duration_secs || existing?.durationSeconds || 0),
      recordingUrl: payload.recording_urls?.mp3 || payload.recording_urls?.wav || existing?.recordingUrl,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });

    if (eventType === 'call.hangup') {
      broadcastToFrontend({ type: 'CALL_ENDED', streamSid: callControlId, agentId: resolvedAgentId });
    }

    res.json({
      received: true,
      eventType,
      callControlId,
      agentId: resolvedAgentId,
      streamUrl: `wss://${req.headers.host}/streams`
    });
  });

  // Twilio Call Status & Recording Callback Webhook
  app.post("/api/twilio/status", (req, res) => {
    const callSid = String(req.body?.CallSid || '');
    const rawStatus = String(req.body?.CallStatus || 'completed').toLowerCase();
    const duration = parseInt(String(req.body?.CallDuration || req.body?.Duration || '0'), 10) || 0;
    const recordingUrl = req.body?.RecordingUrl ? String(req.body.RecordingUrl) : undefined;
    const from = String(req.body?.From || '');
    const to = String(req.body?.To || '');
    const direction = String(req.body?.Direction || '').includes('inbound') ? 'inbound' : 'outbound';

    const validStatuses: TrackedCallRecord['status'][] = ['queued', 'ringing', 'in-progress', 'completed', 'failed', 'no-answer', 'busy', 'canceled'];
    const normalizedStatus: TrackedCallRecord['status'] = validStatuses.includes(rawStatus as any)
      ? (rawStatus as TrackedCallRecord['status'])
      : 'completed';

    if (callSid) {
      const existing = trackedCalls.get(callSid);
      const updated: TrackedCallRecord = {
        id: callSid,
        sid: callSid,
        workspaceId: existing?.workspaceId,
        agentId: existing?.agentId || 'default',
        agentName: existing?.agentName || 'AI Voice Agent',
        direction: existing?.direction || direction,
        from: existing?.from || from || 'Unknown',
        to: existing?.to || to || 'Unknown',
        status: normalizedStatus,
        durationSeconds: duration || existing?.durationSeconds || 0,
        recordingUrl: recordingUrl || existing?.recordingUrl,
        createdAt: existing?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      trackedCalls.set(callSid, updated);
      broadcastToFrontend({ type: 'CALL_STATUS_UPDATE', call: updated });
    }
    res.status(200).send('OK');
  });

  // Retrieve tracked call logs
  app.get("/api/calls", (req, res) => {
    const workspaceId = String(req.query.workspaceId || '');
    const list = Array.from(trackedCalls.values())
      .filter(c => !workspaceId || !c.workspaceId || c.workspaceId === workspaceId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ calls: list });
  });

  // Signed CRM / Zapier / Make Webhook Dispatcher Helper
  async function dispatchSignedWebhook(params: {
    url: string;
    event: string;
    payload: Record<string, any>;
    workspaceId?: string;
    callId?: string;
  }): Promise<WebhookDeliveryLog> {
    const startMs = Date.now();
    const id = `wh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    if (!params.url || !isSafePublicUrl(params.url)) {
      const skipped: WebhookDeliveryLog = {
        id,
        workspaceId: params.workspaceId,
        callId: params.callId,
        url: params.url || '',
        event: params.event,
        status: 'skipped',
        latencyMs: Date.now() - startMs,
        attempts: 0,
        error: params.url ? 'Webhook URL must be a valid public HTTP/HTTPS address.' : 'No webhook URL configured.',
        timestamp: new Date().toISOString()
      };
      webhookDeliveryLogs.unshift(skipped);
      if (webhookDeliveryLogs.length > 200) webhookDeliveryLogs.pop();
      return skipped;
    }

    const bodyString = JSON.stringify({
      event: params.event,
      timestamp: new Date().toISOString(),
      data: params.payload
    });
    const signature = signWebhookPayload(bodyString);

    let lastError = '';
    let lastStatus: number | undefined;
    let attempts = 0;

    for (let i = 0; i < 2; i++) {
      attempts++;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await fetch(params.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'CallingAgent-Webhook/1.0',
            'X-CallingAgent-Event': params.event,
            ...(signature ? { 'X-CallingAgent-Signature': signature } : {})
          },
          body: bodyString,
          signal: controller.signal
        });
        clearTimeout(timeout);
        lastStatus = resp.status;
        if (resp.ok) {
          const log: WebhookDeliveryLog = {
            id,
            workspaceId: params.workspaceId,
            callId: params.callId,
            url: params.url,
            event: params.event,
            status: 'delivered',
            httpStatus: resp.status,
            latencyMs: Date.now() - startMs,
            attempts,
            payloadPreview: bodyString.slice(0, 300),
            timestamp: new Date().toISOString()
          };
          webhookDeliveryLogs.unshift(log);
          if (webhookDeliveryLogs.length > 200) webhookDeliveryLogs.pop();
          return log;
        }
        lastError = `HTTP ${resp.status} ${resp.statusText}`;
      } catch (err: any) {
        clearTimeout(timeout);
        lastError = err?.name === 'AbortError' ? 'Webhook request timed out (8s)' : (err?.message || 'Network error');
      }
    }

    const failedLog: WebhookDeliveryLog = {
      id,
      workspaceId: params.workspaceId,
      callId: params.callId,
      url: params.url,
      event: params.event,
      status: 'failed',
      httpStatus: lastStatus,
      latencyMs: Date.now() - startMs,
      attempts,
      error: lastError,
      payloadPreview: bodyString.slice(0, 300),
      timestamp: new Date().toISOString()
    };
    webhookDeliveryLogs.unshift(failedLog);
    if (webhookDeliveryLogs.length > 200) webhookDeliveryLogs.pop();
    return failedLog;
  }

  // Post-Call Structured Output Extraction (Gemini JSON Schema) + Automatic CRM Webhook Delivery
  app.post("/api/calls/post-process", async (req, res) => {
    const {
      callId,
      workspaceId,
      agentId,
      agentName,
      caller,
      callee,
      direction = 'outbound',
      duration = '0m 0s',
      transcript = '',
      webhookUrl
    } = req.body || {};

    const agentConfig = agentId ? syncedAgents.get(String(agentId)) : undefined;
    const resolvedWebhookUrl = String(webhookUrl || agentConfig?.crmWebhookUrl || '').trim();
    const clientApiKey = req.headers['x-gemini-api-key'] as string | undefined;
    const resolvedApiKey = clientApiKey || process.env.GEMINI_API_KEY;

    let structured: {
      leadSummary: string;
      sentiment: 'Positive' | 'Neutral' | 'Negative';
      sentimentScore: number;
      outcome: string;
      intent: string;
      callerName?: string;
      callerEmail?: string;
      bookedAppointment?: { date?: string; time?: string; topic?: string } | null;
    } = {
      leadSummary: transcript
        ? `Call completed with ${caller || 'caller'} (${duration}). Transcript captured for review.`
        : `Call session logged (${duration}).`,
      sentiment: 'Neutral',
      sentimentScore: 75,
      outcome: 'Completed',
      intent: 'General Inquiry',
      bookedAppointment: null
    };

    if (resolvedApiKey && resolvedApiKey !== 'dummy-key' && transcript && transcript.trim().length > 10) {
      try {
        const ai = getAI(resolvedApiKey, 'v1beta');
        const extractionPromise = ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: [
            {
              role: 'user',
              parts: [{
                text: `Extract structured post-call analytics from this voice call transcript.\nCaller: ${caller || 'Unknown'}\nAgent: ${agentName || 'AI Agent'}\nTranscript:\n${transcript}`
              }]
            }
          ],
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                leadSummary: { type: Type.STRING },
                sentiment: { type: Type.STRING, enum: ['Positive', 'Neutral', 'Negative'] },
                sentimentScore: { type: Type.NUMBER },
                outcome: { type: Type.STRING },
                intent: { type: Type.STRING },
                callerName: { type: Type.STRING },
                callerEmail: { type: Type.STRING },
                bookedAppointment: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING },
                    time: { type: Type.STRING },
                    topic: { type: Type.STRING }
                  }
                }
              },
              required: ['leadSummary', 'sentiment', 'sentimentScore', 'outcome', 'intent']
            }
          }
        });
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('Post-call extraction timed out')), 15000)
        );
        const resp = await Promise.race([extractionPromise, timeoutPromise]);
        if (resp?.text) {
          const parsed = JSON.parse(resp.text);
          structured = {
            leadSummary: parsed.leadSummary || structured.leadSummary,
            sentiment: ['Positive', 'Neutral', 'Negative'].includes(parsed.sentiment) ? parsed.sentiment : 'Neutral',
            sentimentScore: typeof parsed.sentimentScore === 'number' ? Math.max(0, Math.min(100, Math.round(parsed.sentimentScore))) : 78,
            outcome: parsed.outcome || 'Completed',
            intent: parsed.intent || 'Inquiry',
            callerName: parsed.callerName,
            callerEmail: parsed.callerEmail,
            bookedAppointment: parsed.bookedAppointment || null
          };
        }
      } catch (err: any) {
        console.warn("[Post-Call Extraction] Falling back to heuristic summary:", err?.message || err);
        const lower = transcript.toLowerCase();
        if (lower.includes('book') || lower.includes('schedule') || lower.includes('appointment') || lower.includes('confirm')) {
          structured.outcome = 'Appointment Booked';
          structured.sentiment = 'Positive';
          structured.sentimentScore = 92;
          structured.intent = 'Scheduling';
        } else if (lower.includes('not interested') || lower.includes('cancel') || lower.includes('remove')) {
          structured.outcome = 'Not Interested';
          structured.sentiment = 'Negative';
          structured.sentimentScore = 32;
        }
      }
    }

    let webhookDelivery: WebhookDeliveryLog | null = null;
    if (resolvedWebhookUrl) {
      webhookDelivery = await dispatchSignedWebhook({
        url: resolvedWebhookUrl,
        event: 'call.completed',
        workspaceId,
        callId,
        payload: {
          callId,
          agentId,
          agentName,
          direction,
          caller,
          callee,
          duration,
          structuredOutput: structured,
          transcript
        }
      });
    }

    res.json({ ok: true, structuredOutput: structured, webhookDelivery });
  });

  app.post("/api/webhooks/dispatch", async (req, res) => {
    const { url, event = 'call.completed', payload = {}, workspaceId, callId } = req.body || {};
    if (!url) {
      return res.status(400).json({ error: "Webhook URL is required." });
    }
    const delivery = await dispatchSignedWebhook({ url, event, payload, workspaceId, callId });
    res.status(delivery.status === 'delivered' ? 200 : 400).json({ delivery });
  });

  app.get("/api/webhooks/logs", (req, res) => {
    const workspaceId = String(req.query.workspaceId || '');
    const logs = webhookDeliveryLogs.filter(l => !workspaceId || !l.workspaceId || l.workspaceId === workspaceId);
    res.json({ logs });
  });

  // WebSocket handling for Twilio Media Streams
  const streams = new Map<string, WebSocket>();
  const streamMeta = new Map<string, { agentId: string; callSid?: string; startedAt: number }>();

  wss.on("connection", (ws, req) => {
    console.log("New WebSocket connection", req.url);

    if (req.url === '/frontend-relay') {
      (ws as any).isFrontend = true;
      console.log("Frontend relay connected");
      
      ws.on("message", (message) => {
        try {
          const msgStr = message?.toString().trim();
          if (!msgStr || msgStr === 'undefined' || msgStr === 'null') return;
          
          let data;
          try {
            data = JSON.parse(msgStr);
          } catch (e) {
            return;
          }

          if (data.type === 'AGENT_AUDIO' && data.streamSid && data.payload) {
            // Send audio back to Twilio bidirectionally
            const targetStream = streams.get(data.streamSid);
            if (targetStream && targetStream.readyState === WebSocket.OPEN) {
              targetStream.send(JSON.stringify({
                event: 'media',
                streamSid: data.streamSid,
                media: {
                  payload: encodeMuLaw(data.payload)
                }
              }));
            }
          } else if (data.type === 'CLEAR_AUDIO' && data.streamSid) {
            // Barge-in interruption: clear buffered Twilio playback immediately
            const targetStream = streams.get(data.streamSid);
            if (targetStream && targetStream.readyState === WebSocket.OPEN) {
              targetStream.send(JSON.stringify({ event: 'clear', streamSid: data.streamSid }));
            }
          }
        } catch (error) {
          console.error("Relay message error:", error);
        }
      });
      return;
    }

    // Twilio Media Stream Handling
    let streamSid: string | undefined;
    let agentId: string = 'default';
    let callSid: string | undefined;

    const finalizeStream = () => {
      if (!streamSid) return;
      const meta = streamMeta.get(streamSid);
      streams.delete(streamSid);
      streamMeta.delete(streamSid);
      if (callSid && trackedCalls.has(callSid)) {
        const rec = trackedCalls.get(callSid)!;
        const elapsed = meta ? Math.max(1, Math.round((Date.now() - meta.startedAt) / 1000)) : rec.durationSeconds;
        trackedCalls.set(callSid, {
          ...rec,
          status: 'completed',
          durationSeconds: Math.max(rec.durationSeconds, elapsed),
          updatedAt: new Date().toISOString()
        });
      }
      broadcastToFrontend({ type: 'CALL_ENDED', streamSid, agentId, callSid });
      streamSid = undefined;
    };

    ws.on("message", (message) => {
      try {
        const msgStr = message?.toString().trim();
        if (!msgStr || msgStr === 'undefined' || msgStr === 'null') return;
        
        let data;
        try {
          data = JSON.parse(msgStr);
        } catch (e) {
          return;
        }

        switch (data.event) {
          case "start":
            streamSid = data.start?.streamSid;
            agentId = data.start?.customParameters?.agentId || 'default';
            callSid = data.start?.customParameters?.callSid || data.start?.callSid;
            if (streamSid) {
              streams.set(streamSid, ws);
              streamMeta.set(streamSid, { agentId, callSid, startedAt: Date.now() });
            }
            const agentConfig = syncedAgents.get(agentId);
            console.log(`Stream started: ${streamSid} for agent: ${agentId}`);
            
            broadcastToFrontend({
              type: 'CALL_STARTED',
              streamSid,
              agentId,
              callSid,
              agentConfig: agentConfig || null
            });
            break;
          case "media":
            if (data.media?.payload && streamSid) {
              broadcastToFrontend({
                type: 'TWILIO_AUDIO',
                payload: decodeMuLaw(data.media.payload),
                streamSid,
                agentId
              });
            }
            break;
          case "stop":
            console.log(`Stream stopped: ${streamSid}`);
            finalizeStream();
            break;
        }
      } catch (error) {
        console.error("Twilio stream message error:", error);
      }
    });

    ws.on("close", () => {
      finalizeStream();
      console.log("WebSocket closed cleanly");
    });

    ws.on("error", (err) => {
      console.error("Twilio stream WebSocket error:", err?.message || err);
      finalizeStream();
    });
  });

  // Helper to broadcast to connected frontends
  function broadcastToFrontend(data: any) {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN && (client as any).isFrontend) {
        client.send(JSON.stringify(data));
      }
    });
  }

  // Helper to map our preset IDs to real ElevenLabs voice IDs
  function mapToRealElevenLabsVoiceId(voiceId: string): string {
    const mapping: Record<string, string> = {
      'el_rachel': '21m00Tcm4TlvDq8ikWAM',
      'el_drew': '29vD33N1CtxCmqQRPOHJ',
      'el_clyde': '2EiwXgQa2bkXSDBadgTv',
      'el_paul': '5Q0t7uMcgvnag6noC1Yy',
      'el_nicole': 'piTKgcLEGmPEe242C3v0',
      'el_michael': 'flq6Z7Unb4JH8FaiZAXL',
      'el_adam': 'pNInz6obpg7Id37T1IQi',
      'el_antoni': 'ErXwobaYiN019vkySvjV',
      'el_bella': 'EXAVITQu4vr4xnSDxMaL',
      'el_elli': 'MF3mGyEYCl7XYWbV9V6O',
      'el_gigi': 'jBpfuIE2acCO8zHdMsCs',
      'el_giovanni': 'zcAHLhcZORdnv0AYZGPm',
      'el_harry': 'SOYHLrjzK2X1EBg6UrZ6',
      'el_mimi': 'zrHiDhgYpIDee2S4Xf9U',
      'el_serena': 'pMs2g85c0Bv7NIPrZ916',
      'el_glinda': 'z9fAnlkFmt1Frg96ljS6',
      'el_charlie': 'IKne3meq5aSn9XLyUdCD',
      'el_liam': 'TX3800X977c0D63pt9cf',
      'el_priya': 'OdT5FHF6Xz6itX0B26aZ',
      'el_matilda': 'XrExE9yKIg1WjnnlVkGX',
      'el_freya': 'jsCqZswC476cr61q42JA',
      'el_conor': '5Z3266O8Vv8nPl3d1mG9',
      'el_samantha': 'EXAVITQu4vr4xnSDxMaL',
      'el_george': 'JBF2zCBvXqSj9GgwsFdF',
      'el_will': 'bVMe3CgSg77bT6B7S3uA',
      'el_clara': 'pMs2g85c0Bv7NIPrZ916',
      'el_sofia': 'EXAVITQu4vr4xnSDxMaL',
    };
    return mapping[voiceId] || voiceId;
  }

  // Get real ElevenLabs voices
  app.get("/api/elevenlabs/voices", async (req, res) => {
    const apiKey = req.headers['xi-api-key'] || process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ error: "ElevenLabs API Key is required" });
    }
    try {
      const response = await fetch("https://api.elevenlabs.io/v1/voices", {
        headers: { "xi-api-key": apiKey as string }
      });
      if (!response.ok) {
        const errText = await response.text();
        return res.status(response.status).json({ error: "ElevenLabs API error", details: errText });
      }
      const data: any = await response.json();
      const mappedVoices = (data.voices || []).map((v: any) => ({
        id: v.voice_id,
        name: v.name,
        gender: v.labels?.gender || (v.labels?.gender === 'female' ? 'Female' : v.labels?.gender === 'male' ? 'Male' : 'Female'),
        accent: v.labels?.accent || 'American',
        age: v.labels?.age || 'Young',
        category: v.category || 'premade',
        description: v.description || `ElevenLabs ${v.category} voice`,
        engine: 'ElevenLabs',
        previewUrl: v.preview_url
      }));
      res.json({ voices: mappedVoices });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Create custom ElevenLabs instant voice clone
  app.post("/api/elevenlabs/clone", async (req, res) => {
    const { name, description, audioBase64 } = req.body;
    const apiKey = req.headers['xi-api-key'] || process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ error: "ElevenLabs API Key is required" });
    }
    if (!name || !audioBase64) {
      return res.status(400).json({ error: "Name and audioBase64 are required" });
    }
    try {
      const formData = new FormData();
      formData.append("name", name);
      if (description) formData.append("description", description);
      
      const audioBuffer = Buffer.from(audioBase64, 'base64');
      const blob = new Blob([audioBuffer], { type: 'audio/mpeg' });
      formData.append("files", blob, "sample.mp3");
      
      const response = await fetch("https://api.elevenlabs.io/v1/voices/add", {
        method: "POST",
        headers: {
          "xi-api-key": apiKey as string
        },
        body: formData
      });
      if (!response.ok) {
        const errText = await response.text();
        return res.status(response.status).json({ error: "ElevenLabs API error", details: errText });
      }
      const result = await response.json();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Safe Web Document Scraper to enrich agent scripts
  app.post("/api/fetch-url", async (req, res) => {
    let { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: "Missing document or website URL." });
    }
    
    // Trim and automatically prepend https:// if protocol is missing (very common for custom URLs)
    url = url.trim();
    if (!/^https?:\/\//i.test(url)) {
      url = "https://" + url;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 seconds timeout limit

    try {
      // Validate public HTTP/HTTPS URL (blocks loopback, private networks, and cloud metadata endpoints)
      if (!isSafePublicUrl(url)) {
        clearTimeout(timeoutId);
        return res.status(400).json({ error: "Please enter a valid public HTTP or HTTPS website URL." });
      }

      const response = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36",
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8"
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return res.status(400).json({ error: `Could not retrieve URL. Status: ${response.status} ${response.statusText}` });
      }

      const contentType = response.headers.get("content-type") || "";
      let rawText = "";

      if (contentType.includes("json")) {
        const json = await response.json();
        rawText = JSON.stringify(json, null, 2);
      } else {
        rawText = await response.text();
      }

      // If HTML, strip scripts, styles, footer, navigation and general tags to keep it minimal and informative
      if (contentType.includes("html") || rawText.trim().startsWith("<")) {
        rawText = rawText.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
        rawText = rawText.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
        rawText = rawText.replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "");
        rawText = rawText.replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "");
        rawText = rawText.replace(/<\/p>|<\/div>|<br\s*\/?>|<\/h[1-6]>/gi, "\n");
        rawText = rawText.replace(/<[^>]*>/g, " ");
        rawText = rawText
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'");
        rawText = rawText.replace(/\n\s*\n+/g, "\n\n").trim();
      }

      if (rawText.length > 15000) {
        rawText = rawText.slice(0, 15000) + "\n... [Content truncated for optimal AI processing]";
      }

      res.json({ text: rawText });
    } catch (error: any) {
      clearTimeout(timeoutId);
      console.error("Fetch URL Error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch or parse the requested link." });
    }
  });

  // Interactive Live Demo & Agent Dialogue Proxy with Gemini v1beta + Structured Tool/Function Calling
  app.post("/api/demo/chat", async (req, res) => {
    const { message, history, systemInstruction, enableTools = true } = req.body || {};
    const clientApiKey = req.headers['x-gemini-api-key'] as string | undefined;
    const resolvedApiKey = clientApiKey || process.env.GEMINI_API_KEY;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: "Message is required." });
    }

    try {
      if (!resolvedApiKey || resolvedApiKey === 'dummy-key') {
        const fallbackResponse = getSimulatedAgentResponse(message, systemInstruction);
        return res.json({ text: fallbackResponse, fallback: true });
      }

      const ai = getAI(resolvedApiKey, 'v1beta');
      const contents: any[] = [
        ...(Array.isArray(history) ? history : []),
        { role: 'user', parts: [{ text: message }] }
      ];

      const requestConfig: any = {
        systemInstruction: systemInstruction || "You are CallingAgent, a warm, natural, professional voice agent. Keep spoken replies concise (1-3 sentences) and use tools when the caller asks to check availability, book an appointment, or share their contact details.",
      };

      if (enableTools) {
        requestConfig.tools = [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }];
      }

      const invokeWithTimeout = <T,>(promise: Promise<T>, ms = 15000) =>
        Promise.race([
          promise,
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Gemini API timeout')), ms))
        ]);

      const firstResponse = await invokeWithTimeout(
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: requestConfig
        })
      );

      const executedTools: Array<{ name: string; args: any; result: any }> = [];

      // Handle structured Gemini function calls cleanly (multi-turn tool roundtrip preserving model content/signatures)
      if (firstResponse.functionCalls && firstResponse.functionCalls.length > 0) {
        const modelParts: any[] = [];
        const functionResponseParts: any[] = [];

        for (const fc of firstResponse.functionCalls) {
          const toolName = fc.name || '';
          const toolArgs = (fc.args || {}) as Record<string, any>;
          const toolResult = executeAgentToolCall(toolName, toolArgs);
          executedTools.push({ name: toolName, args: toolArgs, result: toolResult });
          modelParts.push({ functionCall: { name: toolName, args: toolArgs } });
          functionResponseParts.push({
            functionResponse: {
              name: toolName,
              response: toolResult
            }
          });
        }

        const modelTurnContent = firstResponse.candidates?.[0]?.content || { role: 'model', parts: modelParts };

        const followUpResponse = await invokeWithTimeout(
          ai.models.generateContent({
            model: 'gemini-4-hydrogen',
            contents: [
              ...contents,
              modelTurnContent,
              { role: 'user', parts: functionResponseParts }
            ],
            config: requestConfig
          })
        );

        const finalText = followUpResponse?.text?.trim() || getSimulatedAgentResponse(message, systemInstruction);
        return res.json({ text: finalText, toolCalls: executedTools });
      }

      if (!firstResponse || !firstResponse.text) {
        throw new Error("Empty GenerateContentResponse received from Gemini API.");
      }

      res.json({ text: firstResponse.text, toolCalls: executedTools });
    } catch (error: any) {
      console.error("[Gemini Chat Orchestration Error]:", error?.message || error);
      const fallbackResponse = getSimulatedAgentResponse(message, systemInstruction);
      res.json({ text: fallbackResponse, fallback: true });
    }
  });

  // Server-side in-memory cache for natural TTS WAV audio so landing-page replays are instant
  const ttsCache = new Map<string, { audio: string; mimeType: string }>();

  // Interactive Live Demo TTS Proxy
  app.post("/api/demo/tts", async (req, res) => {
    try {
      const { text, voiceName } = req.body;
      if (!text || typeof text !== "string") {
        return res.status(400).json({ error: "Text is required for TTS", audio: null });
      }
      const elevenlabsKey = req.headers['xi-api-key'] || process.env.ELEVENLABS_API_KEY;

      const geminiVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr', 'Aoede'];
      const isElevenLabs = voiceName && !geminiVoices.includes(voiceName);

      // If ElevenLabs API Key is available and it is a custom/ElevenLabs voice, call the ElevenLabs TTS API
      if (elevenlabsKey && isElevenLabs) {
        try {
          const realVoiceId = mapToRealElevenLabsVoiceId(voiceName);
          const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${realVoiceId}`, {
            method: "POST",
            headers: {
              "xi-api-key": elevenlabsKey as string,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              text: text,
              model_id: "eleven_monolingual_v1",
              voice_settings: {
                stability: 0.5,
                similarity_boost: 0.75
              }
            })
          });
          if (response.ok) {
            const arrayBuffer = await response.arrayBuffer();
            const base64Audio = Buffer.from(arrayBuffer).toString('base64');
            return res.json({ audio: base64Audio, mimeType: 'audio/mpeg' });
          } else {
            const errText = await response.text();
            console.error("ElevenLabs TTS endpoint failure:", errText);
          }
        } catch (elevenErr) {
          console.error("Error communicating with ElevenLabs TTS:", elevenErr);
        }
      }

      // High-fidelity Gemini 3.8 Native Human-Toned Voice TTS
      const clientApiKey = req.headers['x-gemini-api-key'] as string | undefined;
      const resolvedApiKey = clientApiKey || process.env.GEMINI_API_KEY;

      if (!resolvedApiKey || resolvedApiKey === 'dummy-key') {
        return res.json({ audio: null });
      }

      // Map legacy Aoede -> Zephyr and validate against Gemini 3.8 prebuilt voices
      let selectedVoice = voiceName === 'Aoede' ? 'Zephyr' : (voiceName || 'Zephyr');
      const allowedVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
      if (!allowedVoices.includes(selectedVoice)) {
        selectedVoice = 'Zephyr';
      }

      const cacheKey = `${selectedVoice}:${text.trim()}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }

      const personaStyles: Record<string, string> = {
        Zephyr: "Warm, natural, friendly American female phone concierge speaking at a relaxed human pace with gentle conversational intonation, subtle breathing pauses, and a genuine welcoming smile — never robotic or flat",
        Fenrir: "Calm, warm, empathetic American male healthcare coordinator speaking softly and reassuringly on a phone call with natural human pauses and caring conversational rhythm",
        Puck: "Warm, upbeat, genuinely friendly hospitality host speaking naturally on the phone with lively conversational warmth, natural pauses, and authentic human charm",
        Kore: "Clear, poised, warm American female logistics coordinator speaking naturally on a phone call with smooth conversational flow, friendly clarity, and human pacing",
        Charon: "Calm, composed, reassuring American male banking security specialist speaking steadily and naturally on a phone call with trustworthy human warmth and clear cadence"
      };

      const ai = getAI(resolvedApiKey, 'v1beta');
      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim(),
                speechMetadata: {
                  style: personaStyles[selectedVoice] || personaStyles.Zephyr,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const part = response.candidates?.[0]?.content?.parts?.[0];
      const base64Audio = part?.inlineData?.data;
      const mimeType = part?.inlineData?.mimeType || 'audio/wav';

      if (base64Audio) {
        if (ttsCache.size >= 60) {
          const oldestKey = ttsCache.keys().next().value;
          if (oldestKey) ttsCache.delete(oldestKey);
        }
        ttsCache.set(cacheKey, { audio: base64Audio, mimeType });
        return res.json({ audio: base64Audio, mimeType });
      }

      res.json({ audio: null });
    } catch (error: any) {
      console.error("Server /api/demo/tts error:", error?.message || error);
      res.json({ audio: null, error: error?.message || "TTS generation failed" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = __dirname.endsWith("dist") ? __dirname : path.join(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*all", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
