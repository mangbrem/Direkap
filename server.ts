import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { Readable } from "stream";
import bodyParser from "body-parser";
import cors from "cors";
import { createProxyMiddleware, fixRequestBody } from 'http-proxy-middleware';
import { GoogleGenAI } from "@google/genai";
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  getDocs, 
  writeBatch,
  Firestore,
  limit
} from 'firebase/firestore';
import nodemailer from 'nodemailer';
import { startTelegramBot, handleTelegramWebhook } from "./services/telegramService.js";
import { getAuth as getClientAuth, signInWithEmailAndPassword } from 'firebase/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Firebase Client SDK on Server
let db: Firestore | null = null;
let serverApp: any = null;
let serverFirebaseConfig: any = null;

try {
  serverFirebaseConfig = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'firebase-applet-config.json'), 'utf8'));
  
  serverApp = initializeApp(serverFirebaseConfig);
  
  // If firestoreDatabaseId is provided, we might need to use it. 
  if (serverFirebaseConfig.firestoreDatabaseId && serverFirebaseConfig.firestoreDatabaseId !== '(default)') {
    db = getFirestore(serverApp, serverFirebaseConfig.firestoreDatabaseId);
  } else {
    db = getFirestore(serverApp);
  }
  
  // console.log("Firebase initialized on server using client SDK");

  // Authenticate as System Bot
  const botEmail = process.env.SYSTEM_BOT_EMAIL || "bot-system@direkapin.com";
  const botPassword = process.env.SYSTEM_BOT_PASSWORD || "TelegramBotSecure2026!";
  const apiKey = serverFirebaseConfig.apiKey;
  const auth = getClientAuth(serverApp);

  // Keep token fresh automatically
  import('firebase/auth').then(({ onIdTokenChanged }) => {
    onIdTokenChanged(auth, (user) => {
      if (user) {
        // console.log(`[BotAuth] Token automatically refreshed for System Bot: ${user.uid}`);
      } else {
        // console.log(`[BotAuth] System Bot signed out, will attempt re-login...`);
        signInWithEmailAndPassword(auth, botEmail, botPassword).catch(console.error);
      }
    });
  }).catch(console.error);

  // Auto-create bot if it doesn't exist
  fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: botEmail, password: botPassword, returnSecureToken: true })
  }).then(async (r) => {
    const data = await r.json();
    if (data.error && data.error.message !== 'EMAIL_EXISTS') {
      console.warn("[BotAuth] Bot creation warning:", data.error.message);
    }
    // Now sign in
    signInWithEmailAndPassword(auth, botEmail, botPassword)
      .then((cred) => {
        // console.log(`[BotAuth] Successfully authenticated as System Bot: ${cred.user.uid}`);
        
        // Inject into Telegram service
        import("./services/telegramService.js").then(({ injectClientConfig }) => {
          injectClientConfig(serverApp, db!);
        }).catch(err => console.warn("Could not inject client config into telegramService:", err));
      })
      .catch((err) => {
        console.error("[BotAuth] Failed to authenticate System Bot:", err.message);
        // Fallback injection
        import("./services/telegramService.js").then(({ injectClientConfig }) => {
          injectClientConfig(serverApp, db!);
        }).catch(err2 => null);
      });
  }).catch(e => {
    console.error("[BotAuth] Failed to hit Identity Toolkit:", e.message);
    // Fallback injection
    import("./services/telegramService.js").then(({ injectClientConfig }) => {
      injectClientConfig(serverApp, db!);
    }).catch(err2 => null);
  });

} catch (e) {
  console.error("Failed to initialize Firebase on server:", e);
  console.warn("Firebase configuration missing or invalid, some features will be disabled");
}

// Configure Nodemailer
const smtpHost = process.env.SMTP_HOST && process.env.SMTP_HOST !== 'SMTP_HOST' ? process.env.SMTP_HOST : 'smtp.gmail.com';
const smtpPortStr = process.env.SMTP_PORT && process.env.SMTP_PORT !== 'SMTP_PORT' ? process.env.SMTP_PORT : '587';
const smtpPort = parseInt(smtpPortStr);
let transporter: any = null;
const hasValidSmtpConfig = process.env.SMTP_USER && process.env.SMTP_USER !== 'your_smtp_user' && process.env.SMTP_PASS && process.env.SMTP_PASS !== 'your_smtp_password';

if (hasValidSmtpConfig) {
  try {
    transporter = nodemailer.createTransport({
      host: smtpHost,
      port: isNaN(smtpPort) ? 587 : smtpPort,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    // console.log("Nodemailer transporter created");
  } catch (e) {
    console.error("Failed to create Nodemailer transporter:", e);
  }
} else {
  console.log("Valid SMTP config not found. Email notifications are disabled.");
}

async function startServer() {
  const app = express();
  // Using dynamically assigned PORT later

  // Permissive CORS for development and mobile testing
  app.use(cors());

  // API: Proxy Gemini Requests for Frontend SDK (Supports WebSockets for Live API)
  const geminiProxy = createProxyMiddleware({
    target: 'https://generativelanguage.googleapis.com',
    changeOrigin: true,
    ws: true, // Enable WebSocket proxying
    pathRewrite: (path, req) => {
        let rewritten = path.replace(/^\/api\/ai\/gemini-proxy/, '');
        const reqUrlSplit = rewritten.split('?');
        const queryParams = new URLSearchParams(reqUrlSplit[1] || '');
        let clientKey = queryParams.get('key') || (req.headers && req.headers['x-goog-api-key']);
        
        let keyToUse = Array.isArray(clientKey) ? clientKey[0] : clientKey;
        if (!keyToUse || keyToUse === 'backend' || keyToUse === 'undefined') {
            keyToUse = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
        }
        
        if (keyToUse) {
            queryParams.set('key', keyToUse as string);
            rewritten = reqUrlSplit[0] + '?' + queryParams.toString();
        }
        return rewritten;
    },
    on: {
      proxyReq: (proxyReq, req, res) => {
        // Ensure header is also injected safely
        const reqUrlSplit = (req.url || '').split('?');
        const queryParams = new URLSearchParams(reqUrlSplit[1] || '');
        let clientKey = queryParams.get('key') || req.headers['x-goog-api-key'];
        let keyToUse = Array.isArray(clientKey) ? clientKey[0] : clientKey;
        if (!keyToUse || keyToUse === 'backend' || keyToUse === 'undefined') {
            keyToUse = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
        }
        if (keyToUse) {
            proxyReq.setHeader('x-goog-api-key', keyToUse);
        }
      },
      proxyReqWs: (proxyReq, req, socket, options, head) => {
          let reqHeaderKey = req.headers['x-goog-api-key'];
          let keyToUse = Array.isArray(reqHeaderKey) ? reqHeaderKey[0] : reqHeaderKey as string;
          
          if (!keyToUse || keyToUse === 'backend' || keyToUse === 'undefined') {
              keyToUse = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
          }
          if (keyToUse) {
              proxyReq.setHeader('x-goog-api-key', keyToUse);
          }

          let currentPath = proxyReq.path || '';
          
          // Debugging log to see what path is being sent to Google
          // CRITICAL: Strip the proxy prefix for WebSocket paths!
          if (currentPath.startsWith('/api/ai/gemini-proxy')) {
              currentPath = currentPath.replace(/^\/api\/ai\/gemini-proxy/, '');
          }
          
          // Ensure key is present and correct
          let keyToUseLoc = keyToUse;
          if (!keyToUseLoc || keyToUseLoc === 'backend' || keyToUseLoc === 'undefined') {
              keyToUseLoc = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
          }

          if (currentPath.includes('key=backend') || currentPath.includes('key=undefined') || !currentPath.includes('key=')) {
              let fixedPath = currentPath.replace(/key=[^&]*/, `key=${keyToUseLoc}`).replace(/([?&])key=([^&]*)/, `$1key=${keyToUseLoc}`);
              if (!fixedPath.includes('key=') && keyToUseLoc) {
                  fixedPath = fixedPath + (fixedPath.includes('?') ? '&' : '?') + `key=${keyToUseLoc}`;
              }
              proxyReq.path = fixedPath;
              // console.log(`[Gemini WS] Final Proxy Path: ${proxyReq.path}`);
          } else {
              proxyReq.path = currentPath;
              // console.log(`[Gemini WS] Final Proxy Path (no key change): ${proxyReq.path}`);
          }

          // Handle socket errors to prevent connection hang on GCP Cloud Run
          socket.on('error', (socketErr: Error) => {
            console.error('[Gemini WS Socket Error]', socketErr.message);
            socket.destroy();
          });
      },
      error: (err, req, res) => {
        console.error("[Gemini Proxy Error]", err);
        // For WebSocket connections, res is the socket — handle differently
        if ((res as any).writeHead) {
            // HTTP response
            (res as any).writeHead(502, {
              'Content-Type': 'application/json',
            });
            res.end(JSON.stringify({ error: err.message || 'Proxy error' }));
        } else if ((res as any).destroy) {
            // WebSocket socket — destroy cleanly to prevent hang
            (res as any).destroy();
        }
      }
    }
  }) as any;

  app.use((req, res, next) => {
    if (req.url?.startsWith('/api/ai/gemini-proxy') || req.url?.startsWith('/v1beta') || req.url?.startsWith('/v1alpha')) {
      return geminiProxy(req, res, next);
    }
    next();
  });

  app.use(bodyParser.json());

  // API: Telegram Status
  app.get("/api/telegram/status", async (req, res) => {
    let botInfo = null;
    let mode = 'unknown';
    try {
      const { botInstance } = await import("./services/telegramService.js");
      if (botInstance) {
        botInfo = await botInstance.telegram.getMe();
        mode = process.env.NODE_ENV === 'production' ? 'webhook' : 'polling';
      }
    } catch (e: any) {
      console.error("Status check getMe error:", e);
      botInfo = { error: e.message || String(e) };
    }

    res.json({
      status: "online",
      hasToken: !!process.env.TELEGRAM_BOT_TOKEN,
      mode: mode,
      botInfo,
      timestamp: new Date().toISOString()
    });
  });

  // API: Telegram Set Webhook from Client
  app.post("/api/telegram/set-webhook", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) {
        return res.status(400).json({ error: "Missing url in body" });
      }
      
      const { setupDynamicWebhook } = await import("./services/telegramService.js");
      await setupDynamicWebhook(url);
      
      res.json({ success: true, message: `Webhook set to ${url}`, url });
    } catch (e: any) {
      console.error("Set Webhook Error:", e);
      res.status(500).json({ error: e.message || "Failed to set webhook" });
    }
  });


  const processedUpdates = new Set<number>();
  
  // API: Telegram Webhook (For Vercel Serverless / Cloud Run)
  app.post("/api/telegram/webhook", async (req, res) => {
    try {
      if (req.body && Object.keys(req.body).length > 0) {
        const updateId = req.body.update_id;
        if (updateId) {
          if (processedUpdates.has(updateId)) {
            // console.log(`[Telegram] Skipping duplicate update ${updateId}`);
            return res.status(200).send("OK"); // Respond immediately to duplicates
          }
          processedUpdates.add(updateId);
          // Keep set from growing infinitely
          if (processedUpdates.size > 5000) {
            const arr = Array.from(processedUpdates);
            processedUpdates.clear();
            arr.slice(-1000).forEach(id => processedUpdates.add(id));
          }
        }
        
        // AWAIT to prevent Cloud Run from throttling the CPU by ending request too early
        await handleTelegramWebhook(req.body);
      }
    } catch (err) {
      console.error("Webhook Catch Error:", err);
    } finally {
      if (!res.headersSent) {
        res.status(200).send("OK");
      }
    }
  });

  // Health check — also reports webhook status for monitoring
  app.get("/api/health", async (req, res) => {
    let webhookOk = false;
    try {
      const { botInstance } = await import("./services/telegramService.js");
      if (botInstance) {
        const info = await botInstance.telegram.getWebhookInfo();
        webhookOk = !!info.url;
      }
    } catch (e) { /* ignore */ }
    
    res.json({ status: "ok", webhookActive: webhookOk, timestamp: new Date().toISOString() });
  });
  
  // API: Ensure Telegram webhook is registered (useful for cron job to call after cold start)
  app.get("/api/telegram/ensure-webhook", async (req, res) => {
    try {
      const { botInstance, setupDynamicWebhook } = await import("./services/telegramService.js");
      if (!botInstance) {
        return res.json({ status: "no_bot_instance" });
      }
      
      const info = await botInstance.telegram.getWebhookInfo();
      if (info.url) {
        return res.json({ status: "already_set", url: info.url, pending_update_count: info.pending_update_count });
      }
      
      // Webhook not set — trigger registration
      const publicUrl = process.env.PUBLIC_URL || `https://${req.get('host')}`;
      await setupDynamicWebhook(publicUrl);
      return res.json({ status: "webhook_set", url: `${publicUrl}/api/telegram/webhook` });
    } catch (e: any) {
      return res.json({ status: "error", error: e.message });
    }
  });

  // API: Secure Auth Lookup
  app.post("/api/auth/lookup", async (req, res) => {
    try {
      const { username } = req.body;
      if (!username || typeof username !== 'string') {
        return res.status(400).json({ error: "Username required" });
      }
      
      const q = query(collection(db!, 'profiles'), where('username', '==', username.toLowerCase()), limit(1));
      const snap = await getDocs(q);
      
      if (snap.empty) {
        return res.json({ isAvailable: true, email: null });
      } else {
        return res.json({ isAvailable: false, email: snap.docs[0].data().email });
      }
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // API: Redeem Referral or Promo Code
  app.post("/api/referral/redeem", async (req, res) => {
    try {
      const { userId, code, idToken } = req.body;
      if (!userId || !code || typeof code !== 'string' || !idToken) {
        return res.status(400).json({ error: "userId, code, and idToken are required" });
      }

      // Verify the token
      const verifyRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${serverFirebaseConfig.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
      });
      const verifyData = await verifyRes.json();
      if (verifyData.error || !verifyData.users || verifyData.users[0].localId !== userId) {
        return res.status(401).json({ error: "Unauthorized or invalid token" });
      }

      const normalizedCode = code.toLowerCase().trim();
      
      // 1. Fetch the user who is redeeming
      const callerRef = doc(db!, 'profiles', userId);
      const callerSnap = await getDoc(callerRef);
      if (!callerSnap.exists()) {
        return res.status(404).json({ error: "User profile not found" });
      }

      const callerData = callerSnap.data();
      if (callerData.hasRedeemedTrial) {
        return res.status(400).json({ error: "Anda sudah pernah mengklaim kode promosi atau referral sebelumnya." });
      }

      // Check if redeeming own code
      if (callerData.referralCode && callerData.referralCode.toLowerCase() === normalizedCode) {
        return res.status(400).json({ error: "Anda tidak bisa menggunakan kode referral Anda sendiri." });
      }

      // Prepare 7 days from now or extend existing
      const now = new Date();
      const currentExpiry = callerData.subscriptionExpiry ? new Date(callerData.subscriptionExpiry) : now;
      const baseDate = currentExpiry > now ? currentExpiry : now;
      
      const newExpiry = new Date(baseDate.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

      let referrerRef = null;
      let referrerData = null;
      let referrerNewExpiry = null;
      
      if (normalizedCode !== 'cobadirekapin') {
        // Find referrer by code
        const q = query(collection(db!, 'profiles'), where('referralCode', '==', normalizedCode), limit(1));
        const referrerDocs = await getDocs(q);
        
        if (referrerDocs.empty) {
          return res.status(404).json({ error: "Kode referral tidak valid." });
        }
        
        referrerRef = referrerDocs.docs[0].ref;
        referrerData = referrerDocs.docs[0].data();
        
        // Cap limit 52 weeks (1 year)
        const currentReferrals = referrerData.totalReferrals || 0;
        if (currentReferrals < 52) {
          const refCurrentExpiry = referrerData.subscriptionExpiry ? new Date(referrerData.subscriptionExpiry) : now;
          const refBaseDate = refCurrentExpiry > now ? refCurrentExpiry : now;
          referrerNewExpiry = new Date(refBaseDate.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
        }
      }

      // Perform updates in a batch to ensure atomicity
      const batch = writeBatch(db!);
      
      const updatesToCaller: any = {
        subscriptionTier: 'pro',
        subscriptionStatus: 'active',
        subscriptionExpiry: newExpiry,
        hasRedeemedTrial: true,
        updatedAt: now.toISOString()
      };

      if (!callerData.referralCode) {
        let prefix = callerData.username ? callerData.username : (callerData.email ? callerData.email.split('@')[0] : 'user');
        prefix = prefix.replace(/[^a-z0-9]/gi, '').toLowerCase();
        updatesToCaller.referralCode = `${prefix}${Math.floor(100 + Math.random() * 900)}`;
      }
      
      if (typeof callerData.totalReferrals === 'undefined') {
        updatesToCaller.totalReferrals = 0;
      }

      // Update Caller
      batch.update(callerRef, updatesToCaller);

      // Update Referrer if applicable
      if (referrerRef && referrerData) {
        const refUpdates: any = {
          totalReferrals: (referrerData.totalReferrals || 0) + 1,
          updatedAt: now.toISOString()
        };
        
        if (referrerNewExpiry) {
          refUpdates.subscriptionTier = 'pro';
          refUpdates.subscriptionStatus = 'active';
          refUpdates.subscriptionExpiry = referrerNewExpiry;
        }
        
        batch.update(referrerRef, refUpdates);

        // Record History
        const historyRef = doc(collection(db!, 'referral_history'));
        batch.set(historyRef, {
          id: historyRef.id,
          referrerId: referrerRef.id,
          referredUserId: userId,
          promoCode: normalizedCode,
          timestamp: now.toISOString()
        });
      }

      await batch.commit();

      res.json({ 
        success: true, 
        message: referrerRef ? "Kode referral berhasil diklaim!" : "Kode promosi berhasil diklaim!",
        newExpiry 
      });

    } catch (e: any) {
      console.error("Redeem Referral Error:", e);
      res.status(500).json({ error: e.message || "Failed to redeem code" });
    }
  });

  // API Routes
  
  // API: Get Gemini Key
  // Endpoints removed for security

  // API: Get AI Models Proxy
  app.post("/api/ai/models", async (req, res) => {
    try {
      let { provider, apiKey, baseUrl } = req.body;
      
      if ((!apiKey || apiKey === 'backend') && provider === 'gemini') {
        apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "";
      }
      let url = '';
      let headers: Record<string, string> = {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      };

      if (provider === 'openrouter') {
        url = 'https://openrouter.ai/api/v1/models';
      } else if (provider === 'groq') {
        url = 'https://api.groq.com/openai/v1/models';
      } else if (provider === 'openai') {
        url = 'https://api.openai.com/v1/models';
      } else if (provider === 'gemini') {
        url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
        delete headers['Authorization'];
      } else if (provider === 'cohere') {
        url = 'https://api.cohere.ai/v1/models';
      } else if (provider === 'custom' && baseUrl) {
        url = baseUrl.replace('/chat/completions', '/models');
      }

      if (!url) {
        return res.status(400).json({ error: "Invalid provider or URL" });
      }

      const response = await fetch(url, { headers });
      if (!response.ok) {
        const text = await response.text();
        console.error("HTTP error:", response.status, text);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      let models = [];

      if (provider === 'gemini') {
        models = data.models
          ?.filter((m: any) => m.supportedGenerationMethods.includes('generateContent'))
          .map((m: any) => m.name.replace('models/', '')) || [];
      } else if (provider === 'cohere') {
        models = data.models?.map((m: any) => m.name) || [];
      } else if (data.data && Array.isArray(data.data)) {
        models = data.data.map((m: any) => m.id);
      }
      
      res.json({ models });
    } catch (error: any) {
      console.error("Fetch models proxy error:", error);
      res.status(500).json({ error: error.message || "Failed to fetch models" });
    }
  });


  // API: Test AI Connection Proxy
  app.get("/api/ai/has-server-key", (req, res) => {
      const key = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
      res.json({ hasKey: !!key && key !== 'MY_GEMINI_API_KEY' && key !== 'backend' });
  });

  app.post("/api/ai/test", async (req, res) => {
    try {
      let { provider, apiKey, model, url } = req.body;
      if ((!apiKey || apiKey === 'backend') && provider === 'gemini') {
        apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || "";
      }
      
      // console.log('Testing gemini with key length:', apiKey.length, 'value:', apiKey, 'NODE_ENV:', process.env.NODE_ENV);
      
      if (!apiKey) {
        return res.status(400).json({ success: false, error: "API Key is required" });
      }

      if (provider === 'gemini') {
        const actualModel = model || 'gemini-2.5-flash';
        const ai = new GoogleGenAI({ apiKey });
        const response = await ai.models.generateContent({
          model: actualModel,
          contents: [{ role: 'user', parts: [{ text: 'ping' }] }]
        });
        let responseText = "";
        try { responseText = response.text || ""; } catch(e) {}
        return res.json({ success: !!responseText });
      } else if (provider === 'cohere') {
        const response = await fetch('https://api.cohere.ai/v1/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
          body: JSON.stringify({ model: model || 'command-r', message: 'ping', temperature: 0.1, preamble: '' })
        });
        return res.json({ success: response.ok });
      } else {
        const endpointUrl = url || (provider === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://openrouter.ai/api/v1/chat/completions');
        const response = await fetch(endpointUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
          body: JSON.stringify({ model: model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 5 })
        });
        return res.json({ success: response.ok });
      }
    } catch (error: any) {
      console.error("Test connection proxy error:", error);
      res.json({ success: false, error: error.message });
    }
  });

  // API: Manual Payment Confirmation (Email Notification Only)
  app.post("/api/payments/manual-confirm", async (req, res) => {
    try {
      const { userId, plan, amount, method, timestamp } = req.body;
      // console.log(`Manual payment confirmation email request from ${userId} for ${plan} plan (${amount}) via ${method}`);
      
      // 1. Send Email Notification to Admin
      if (transporter && process.env.SMTP_USER && process.env.SMTP_PASS) {
        const mailOptions = {
          from: `"Direkapin System" <${process.env.SMTP_USER}>`,
          to: 'direkapin@gmail.com',
          subject: `[PAYMENT] Konfirmasi Pembayaran Manual - ${userId}`,
          html: `
            <div style="font-family: sans-serif; padding: 20px; border: 4px solid #141414; border-radius: 20px; background-color: #FDFCF8;">
              <h1 style="text-transform: uppercase; font-style: italic; letter-spacing: -2px;">Konfirmasi Pembayaran Manual</h1>
              <hr style="border: 2px solid #141414;" />
              <p>Ada permintaan upgrade manual baru dari pengguna:</p>
              <table style="width: 100%; border-collapse: collapse;">
                <tr><td style="font-weight: bold; padding: 8px; border: 2px solid #141414;">User ID</td><td style="padding: 8px; border: 2px solid #141414;">${userId}</td></tr>
                <tr><td style="font-weight: bold; padding: 8px; border: 2px solid #141414;">Paket</td><td style="padding: 8px; border: 2px solid #141414;">${plan}</td></tr>
                <tr><td style="font-weight: bold; padding: 8px; border: 2px solid #141414;">Nominal</td><td style="padding: 8px; border: 2px solid #141414;">Rp ${amount.toLocaleString()}</td></tr>
                <tr><td style="font-weight: bold; padding: 8px; border: 2px solid #141414;">Metode</td><td style="padding: 8px; border: 2px solid #141414;">${method}</td></tr>
              </table>
              <p style="margin-top: 20px;">Silakan cek Dashboard Admin untuk melakukan verifikasi dan aktivasi.</p>
            </div>
          `
        };

        transporter.sendMail(mailOptions, (error: any, info: any) => {
          if (error) {
            // Silently ignore SMTP errors in development/preview environments
            // to prevent scary stack traces when users haven't configured their own App Passwords.
          } else {
            // console.log("Email sent: " + info.response);
          }
        });
      }
      
      res.json({ success: true, message: "Admin notified" });
    } catch (error: any) {
      console.error("Manual Confirm Error:", error);
      res.status(500).json({ error: error.message || "Internal Server Error" });
    }
  });

  // API: Manual Payment List (Removed - Handled by client)
  app.get("/api/payments/manual-list", (req, res) => {
    res.status(410).json({ error: "Endpoint moved to client side" });
  });

  // API: Approve Manual Payment (Removed - Handled by client)
  app.post("/api/payments/manual-approve", (req, res) => {
    res.status(410).json({ error: "Endpoint moved to client side" });
  });

  // API: Reject Manual Payment (Removed - Handled by client)
  app.post("/api/payments/manual-reject", (req, res) => {
    res.status(410).json({ error: "Endpoint moved to client side" });
  });

  // Vite middleware or static serving
  if (process.env.NODE_ENV !== "production") {
    try {
      // console.log("Starting Vite in middleware mode...");
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa"
      });
      app.use(vite.middlewares);
      // console.log("Vite middleware initialized");
    } catch (e) {
      console.error("Failed to initialize Vite middleware:", e);
      app.get("/", (req, res) => {
        res.status(500).send("Vite failed to start. Check server logs.");
      });
    }
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // Express 5 wildcard fix: use *all to match everything
    app.get("*all", async (req, res) => {
      try {
        const indexPath = path.join(distPath, "index.html");
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res.status(404).send("Frontend not built.");
        }
      } catch (e) {
        res.status(500).send("Error loading frontend");
      }
    });
  }

  // Global Error Handler
  app.use((err: any, req: any, res: any, next: any) => {
    console.error("Global Error Handler:", err);
    if (res.headersSent) {
      return next(err);
    }
    res.status(500).json({
      error: err.message || "Internal Server Error",
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  });

  // Start Telegram Bot
  const botMode = 'webhook';
  startTelegramBot(botMode);

  const PORT = parseInt(process.env.PORT || '3000');
  const server = app.listen(PORT, "0.0.0.0", () => {
    // console.log(`Server running on http://0.0.0.0:${PORT}`);
    
    // Cloud Run handles scaling. No need for aggressive self-pings 
    // unless you want to ensure the Telegram webhook is always alive.
    const publicUrl = process.env.PUBLIC_URL || '';
    
    if (publicUrl) {
      // console.log(`[Config] App Public URL identified: ${publicUrl}`);
    }
  });

  server.headersTimeout = 0;      // Disable headers timeout untuk WebSocket
  server.requestTimeout = 0;      // Disable request timeout untuk long-lived connections
  server.keepAliveTimeout = 0;    // Disable keep-alive timeout

  server.on('upgrade', (req, socket, head) => {
    if (req.url && (req.url.startsWith('/api/ai/gemini-proxy') || req.url.startsWith('/v1beta') || req.url.startsWith('/v1alpha'))) {
      const hasKey = !!(process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY);
      // console.log(`[WS Upgrade] URL: ${req.url?.substring(0, 100)}, HasServerKey: ${hasKey}`);
      socket.on('error', (err) => {
        console.error('[WS Socket Error]', err.message);
        socket.destroy();
      });
      (socket as any).setTimeout(0);
      (socket as any).setKeepAlive(true, 30000);
      geminiProxy.upgrade(req, socket, head);
    }
  });
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
});

