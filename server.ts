import express from "express";
import dotenv from "dotenv";
dotenv.config();
import { WebSocketServer, WebSocket } from "ws";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import Stripe from 'stripe';
import paypal from '@paypal/checkout-server-sdk';
import { GoogleGenAI, Modality } from "@google/genai";

// Check if we are in an ESM environment where import.meta.url exists
const isESM = typeof import.meta !== 'undefined' && import.meta.url;

const __filename = isESM ? fileURLToPath(import.meta.url) : path.resolve('server.ts');
const __dirname = isESM ? path.dirname(__filename) : path.resolve();

// Dynamic initialization of GoogleGenAI
function getAI(customApiKey?: string, apiVersion?: string) {
  const apiKey = customApiKey || process.env.GEMINI_API_KEY;
  return new GoogleGenAI({ 
    apiKey: apiKey || 'dummy-key',
    ...(apiVersion ? { apiVersion } : {}),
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

  // Outbound Call API
  app.post("/api/outbound", async (req, res) => {
    const { phoneNumber, agentId, provider, vapiAssistantId, vapiApiKey } = req.body;
    
    if (provider === 'Vapi') {
      try {
        const response = await fetch('https://api.vapi.ai/call/phone', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${vapiApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            assistantId: vapiAssistantId,
            phoneNumberId: req.body.vapiPhoneNumberId, // Optional
            customer: {
              number: phoneNumber,
            },
          }),
        });

        let data: any;
        try {
          data = await response.json();
        } catch (e) {
          console.error("Vapi Response Parse Error:", e);
          const text = await response.text();
          console.error("Vapi raw response:", text);
          return res.status(500).json({ error: "Invalid response from Vapi", details: text });
        }
        return res.json(data);
      } catch (error) {
        console.error("Vapi Outbound Error:", error);
        return res.status(500).json({ error: "Failed to initiate Vapi call" });
      }
    }

    // CallingAgent.agency (Twilio) Outbound
    const twilio = (await import('twilio')).default;
    const sid = req.body.twilioSid || process.env.TWILIO_ACCOUNT_SID;
    const token = req.body.twilioToken || process.env.TWILIO_AUTH_TOKEN;
    const from = req.body.twilioNumber || process.env.TWILIO_PHONE_NUMBER;

    if (!sid || !token || !from) {
      return res.status(400).json({ error: "Twilio credentials missing. Please configure them in Integrations." });
    }

    const client = twilio(sid, token);

    try {
      const call = await client.calls.create({
        url: `https://${req.headers.host}/api/voice?agentId=${agentId}`,
        to: phoneNumber,
        from: from,
      });
      res.json({ sid: call.sid });
    } catch (error) {
      console.error("Twilio Outbound Error:", error);
      res.status(500).json({ error: "Failed to initiate Twilio call" });
    }
  });

  // Twilio Voice Webhook
  app.post("/api/voice", (req, res) => {
    const agentId = req.query.agentId || '1';
    res.type('text/xml');
    res.send(`
      <Response>
        <Say>Connecting you to your CallingAgent.agency agent.</Say>
        <Connect>
          <Stream url="wss://${req.headers.host}/streams">
            <Parameter name="agentId" value="${agentId}" />
          </Stream>
        </Connect>
      </Response>
    `);
  });

  // WebSocket handling for Twilio Media Streams
  const streams = new Map<string, WebSocket>();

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

          if (data.type === 'AGENT_AUDIO') {
            // Send audio back to Twilio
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
          }
        } catch (error) {
          console.error("Relay message error:", error);
        }
      });
      return;
    }

    // Twilio Stream Handling
    let streamSid: string;
    let agentId: string;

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
            streamSid = data.start.streamSid;
            agentId = data.start.customParameters?.agentId;
            streams.set(streamSid, ws);
            console.log(`Stream started: ${streamSid} for agent: ${agentId}`);
            
            broadcastToFrontend({
              type: 'CALL_STARTED',
              streamSid,
              agentId
            });
            break;
          case "media":
            broadcastToFrontend({
              type: 'TWILIO_AUDIO',
              payload: decodeMuLaw(data.media.payload),
              streamSid,
              agentId
            });
            break;
          case "stop":
            console.log(`Stream stopped: ${streamSid}`);
            streams.delete(streamSid);
            broadcastToFrontend({ type: 'CALL_ENDED', streamSid, agentId });
            break;
        }
      } catch (error) {
        console.error("Twilio stream message error:", error);
      }
    });

    ws.on("close", () => {
      if (streamSid) streams.delete(streamSid);
      console.log("WebSocket closed");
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
      // Validate absolute URL format
      const parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        return res.status(400).json({ error: "Only secure HTTP/HTTPS links are supported." });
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
        // Strip scripts
        rawText = rawText.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
        // Strip styles
        rawText = rawText.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "");
        // Strip head/nav/footer if present to focus on body context
        rawText = rawText.replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, "");
        rawText = rawText.replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, "");
        
        // Convert some blocks to line breaks
        rawText = rawText.replace(/<\/p>|<\/div>|<br\s*\/?>|<\/h[1-6]>/gi, "\n");
        // Strip all remaining tags
        rawText = rawText.replace(/<[^>]*>/g, " ");
        // Decode common HTML entities
        rawText = rawText
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'");
        
        // Remove excessive empty lines
        rawText = rawText.replace(/\n\s*\n+/g, "\n\n").trim();
      }

      // Limit length to keep prompt sizes healthy
      if (rawText.length > 15000) {
        rawText = rawText.slice(0, 15000) + "\n... [Content truncated for optimal AI processing]";
      }

      res.json({ text: rawText });
    } catch (error: any) {
      console.error("Fetch URL Error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch or parse the requested link." });
    }
  });

  // Interactive Live Demo Chat Proxy
  app.post("/api/demo/chat", async (req, res) => {
    const { message, history, systemInstruction } = req.body;
    const clientApiKey = req.headers['x-gemini-api-key'] as string | undefined;
    const resolvedApiKey = clientApiKey || process.env.GEMINI_API_KEY;

    console.log("[Gemini Service Orchestration] Received chat proxy request.");
    console.log(`- Message Payload: "${message ? message.slice(0, 100) : ''}..."`);
    console.log(`- History Entries: ${history ? history.length : 0}`);
    console.log(`- System Instructions: "${systemInstruction ? systemInstruction.slice(0, 100) : ''}..."`);
    console.log(`- Active Key Configuration: ${resolvedApiKey ? (resolvedApiKey.startsWith('AIzaSy') ? 'VALID_GOOGLE_KEY' : 'DUMMY_OR_CUSTOM_KEY') : 'MISSING'}`);

    try {
      if (!resolvedApiKey || resolvedApiKey === 'dummy-key') {
        console.warn("[Gemini Fallback Agent] No active API key found or dummy configured. Deploying smart simulated response.");
        const fallbackResponse = getSimulatedAgentResponse(message, systemInstruction);
        return res.json({ text: fallbackResponse });
      }

      console.log("[Gemini SDK Invoke] Calling generateContent utilizing gemini-4-hydrogen model.");
      const ai = getAI(resolvedApiKey);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: [
          ...(history || []),
          { role: 'user', parts: [{ text: message }] }
        ],
        config: {
          systemInstruction: systemInstruction || "You are CallingAgent, a professional customer support agent.",
        }
      });
      
      if (!response || !response.text) {
        throw new Error("Empty GenerateContentResponse received from the Gemini REST API.");
      }

      console.log("[Gemini Service Success] Token processing finished. Returning text.");
      res.json({ text: response.text });
    } catch (error: any) {
      console.error("[CRITICAL] Server /api/demo/chat API failure details:");
      console.error("- Error Name:", error.name);
      console.error("- Error Message:", error.message);
      console.error("- Error Stack Trace:", error.stack);
      console.error("- API Endpoint Triggered: /api/demo/chat");
      
      console.warn("[Gemini SDK Recovery] Redirecting flow to simulated response database...");
      const fallbackResponse = getSimulatedAgentResponse(message, systemInstruction);
      res.json({ text: fallbackResponse });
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
