import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');

import { Telegraf, Context, Markup } from 'telegraf';
import { getApps, initializeApp as initializeClientApp, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore, doc, getDoc, setDoc, updateDoc, collection, addDoc, query, where, orderBy, getDocs, limit as firestoreLimit, increment } from 'firebase/firestore';
import { getAuth as getClientAuth, signInWithEmailAndPassword } from 'firebase/auth';
import fs from 'fs';
import path from 'path';
import https from 'https';
import { GoogleGenAI, Type } from "@google/genai";

import { createAdminDbMock } from './firebaseWrapper.js';

// Initialize Firebase Client
let actualAdminDb: Firestore | null = null;
let adminDb: any = null; // The mocked database
let adminApp: FirebaseApp | null = null;

const ensureAdminInitialized = () => {
  if (adminDb) return true;

  try {
    // Try to load from environment variables first (common on Vercel)
    let projectId = process.env.FIREBASE_PROJECT_ID;
    let dbId = process.env.FIREBASE_DATABASE_ID;
    let clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    let privateKey = process.env.FIREBASE_PRIVATE_KEY;

    // Replace literal "\\n" with actual newlines in private key
    if (privateKey) privateKey = privateKey.replace(/\\n/g, '\n');

    if (!projectId) {
      // Fallback to config file
      const cwd = process.cwd();
      const configPath = path.join(cwd, 'firebase-applet-config.json');
      
      if (fs.existsSync(configPath)) {
        const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        projectId = firebaseConfig.projectId;
        dbId = firebaseConfig.firestoreDatabaseId;
        // console.log(`[Telegram] Loaded config from file: ${projectId}`);
      }
    } else {
      // console.log(`[Telegram] Loaded config from environment: ${projectId}`);
    }
    
    if (!projectId) {
      console.error("[Telegram] CRITICAL: firebase-applet-config.json NOT FOUND and FIREBASE_PROJECT_ID env missing");
      return false;
    }

    const apps = getApps();
    if (apps.length === 0) {
      try {
        const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
        if (fs.existsSync(configPath)) {
          const firebaseConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
          adminApp = initializeClientApp(firebaseConfig);
          // console.log("[Telegram] Firebase Client App initialized successfully");
        } else {
           throw new Error("Missing config");
        }
      } catch (initErr) {
        console.error("[Telegram] initializeApp failed:", initErr);
        return false;
      }
    } else {
      adminApp = apps[0];
      // console.log("[Telegram] Using existing Firebase Client App");
    }
    
    try {
      const effectiveDbId = (dbId && dbId !== '(default)') ? dbId : undefined;
      
      if (effectiveDbId) {
        // console.log(`[Telegram] Connecting to named database: ${effectiveDbId}`);
        actualAdminDb = getFirestore(adminApp, effectiveDbId);
      } else {
        // console.log(`[Telegram] Connecting to (default) database`);
        actualAdminDb = getFirestore(adminApp);
      }
      
      if (actualAdminDb) {
        // console.log(`[Telegram] Firestore Client instance ready (DB: ${effectiveDbId || '(default)'})`);
        adminDb = createAdminDbMock(actualAdminDb);
        return true;
      }
    } catch (dbError) {
      console.error("[Telegram] getFirestore failed:", dbError);
    }

    return false;
  } catch (e) {
    console.error("[Telegram] Unexpected initialization error:", e);
    return false;
  }
};

/**
 * External config injector to share Client instance from server
 */
export const injectClientConfig = (app: any, db: Firestore) => {
  adminApp = app;
  actualAdminDb = db;
  adminDb = createAdminDbMock(actualAdminDb);
  // console.log(`[Telegram] Client config injected.`);
};

// Run initial check
ensureAdminInitialized();

const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
export let botInstance: Telegraf | null = null;

// ... removing global 'ai' and adding getAIClient
async function getAIClient(userId: string) {
  let key = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;
  let source = "ENV";

  // Prevent generic empty placeholders from failing early
  const isInvalidKey = (k: string) => !k || k.trim() === '' || k === 'YOUR_API_KEY_HERE' || k === 'GEMINI_API_KEY';
  if (key && isInvalidKey(key)) key = undefined;

  let freeTierKey = '';
  let paidTierKey = '';
  let userTier = 'free';

  if (!key && adminDb) {
    try {
      // 1. Fetch encrypted keys from app_config
      const configDoc = await adminDb.collection('app_config').doc('api_keys').get();
      if (configDoc.exists) {
        const data = configDoc.data();
        try {
          const { decryptApiKey } = await import('./cryptoUtils.js');
          if (data.free && data.free.geminiApiKey) freeTierKey = await decryptApiKey(data.free.geminiApiKey);
          if (data.paid && data.paid.geminiApiKey) paidTierKey = await decryptApiKey(data.paid.geminiApiKey);
        } catch (e) {
          console.error("[Telegram] Error importing/decrypting keys in getAIClient:", e);
        }
      }
      
      // 2. Fallback to this user's personal key or tier
      const userDoc = await adminDb.collection('profiles').doc(userId).get();
      if (userDoc.exists) {
        const data = userDoc.data() || {};
        userTier = data.subscriptionTier === 'pro' ? 'paid' : 'free';
        const settings = data.settings || {};
        // If user has manually overriding key
        if (settings.backupApiKey && (!settings.backupProvider || settings.backupProvider === 'gemini') && !isInvalidKey(settings.backupApiKey)) {
          key = settings.backupApiKey;
          source = "USER_DB (" + userId + ")";
        }
      }

      if (!key) {
        key = userTier === 'paid' ? paidTierKey : freeTierKey;
        source = `APP_CONFIG_DB (${userTier} tier)`;
      }
    } catch (e) {
      console.error("[Telegram] Error fetching API Key from DB:", e);
    }
  }

  if (!key || isInvalidKey(key)) {
    throw new Error("API Key tidak valid atau belum diatur. Harap ke Pengaturan aplikasi web.");
  }

  const prefix = key.substring(0, 4);
  // console.log(`[Telegram] Using API Key from ${source} (starts with ${prefix}..., len: ${key.length})`);

  return new GoogleGenAI({ apiKey: key });
}
let isStarting = false;

import { FINANCE_TOOLS, buildSystemInstruction } from './ai-config';

const tools = [{ functionDeclarations: FINANCE_TOOLS }];

const executeWithFallbackBackend = async (userId: string, contents: any[], systemInstruction: string, tools?: any[]) => {

  const retryWithBackoff = async <T>(fn: () => Promise<T>, maxRetries = 2, baseDelay = 1000): Promise<T> => {
    let attempt = 0;
    while (attempt < maxRetries) {
      try {
        return await fn();
      } catch (err: any) {
        const errStr = String(err?.message || err).toLowerCase();
        const isTransient = errStr.includes('429') || errStr.includes('quota') || errStr.includes('fetch') || errStr.includes('network') || errStr.includes('timeout');
        if (!isTransient || attempt === maxRetries - 1) throw err;
        const delay = baseDelay * Math.pow(2, attempt);
        console.warn(`[Telegram Fallback] Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms...`);
        await new Promise(res => setTimeout(res, delay));
        attempt++;
      }
    }
    throw new Error("Retry failed");
  };

  let settings: any = {};
  let globalSettings: any = {};

  // First check if adminApiService structure exists in app_config
  let freeTier: any = {};
  let paidTier: any = {};
  
  if (adminDb) {
    try {
      const configDoc = await adminDb.collection('app_config').doc('api_keys').get();
      if (configDoc.exists) {
        const data = configDoc.data();
        // Since we import decryptApiKey, we need to load crypto dynamically or just use it if already imported
        try {
          const { decryptApiKey } = await import('./cryptoUtils.js');
          
          if (data.free) {
            freeTier = {
              geminiApiKey: await decryptApiKey(data.free.geminiApiKey || ''),
              geminiModel: data.free.geminiModel || 'gemini-2.5-flash',
              groqApiKey: await decryptApiKey(data.free.groqApiKey || ''),
              openRouterApiKey: await decryptApiKey(data.free.openRouterApiKey || ''),
              cohereApiKey: await decryptApiKey(data.free.cohereApiKey || ''),
            };
          }
          if (data.paid) {
            paidTier = {
              geminiApiKey: await decryptApiKey(data.paid.geminiApiKey || ''),
              geminiModel: data.paid.geminiModel || 'gemini-2.5-flash',
              groqApiKey: await decryptApiKey(data.paid.groqApiKey || ''),
              openRouterApiKey: await decryptApiKey(data.paid.openRouterApiKey || ''),
              cohereApiKey: await decryptApiKey(data.paid.cohereApiKey || ''),
            };
          }
        } catch (err) {
          console.error('[Telegram] Failed to decrypt admin api keys:', err);
        }
      }

      // Also get the user profile to see their tier
      const userQ = await adminDb.collection('profiles').doc(userId).get();
      if (userQ.exists) {
        settings = userQ.data() || {};
        settings.settings = settings.settings || {};
      }
    } catch(e) {
      console.error('[Telegram] Error loading user tier or keys:', e);
    }
  }

  // Determine user tier
  const userTier = settings.subscriptionTier === 'pro' ? 'paid' : 'free';
  const tierConfig = userTier === 'paid' ? paidTier : freeTier;

  // Environment fallback
  const envGeminiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;

  const geminiKey = tierConfig.geminiApiKey || envGeminiKey || "";
  const geminiModel = tierConfig.geminiModel || "gemini-2.5-flash";
  const groqKey = tierConfig.groqApiKey || "";
  const openRouterKey = tierConfig.openRouterApiKey || "";
  const cohereKey = tierConfig.cohereApiKey || "";
  const hasVision = contents.some(c => c.parts.some((p: any) => p.inlineData));

  // Convert for OpenAI format
  const messages = [
    { role: 'system', content: systemInstruction },
    ...contents.map(c => {
      const parts = c.parts.map((p: any) => {
        if (p.text) return { type: 'text', text: p.text };
        if (p.inlineData) return { type: 'image_url', image_url: { url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}` } };
        return null;
      }).filter(Boolean);
      return { role: c.role === 'model' ? 'assistant' : 'user', content: (parts.length === 1 && parts[0].type === 'text') ? parts[0].text : parts };
    })
  ];

  let openaiTools: any[] = [];
  if (tools && tools.length > 0 && tools[0].functionDeclarations) {
    openaiTools = tools[0].functionDeclarations.map((t: any) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: { type: "object", properties: t.parameters.properties, required: t.parameters.required }
      }
    }));
  }

  const executeOpenAIFetch = async (url: string, key: string, model: string, provider: string) => {
    const reqBody: any = { model, messages, temperature: 0.1 };
    if (openaiTools && openaiTools.length > 0) { reqBody.tools = openaiTools; reqBody.tool_choice = 'auto'; }
    // console.log(`[Telegram Fallback] Mencoba memanggil ${provider}...`);
    const res = await retryWithBackoff(() => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` }, body: JSON.stringify(reqBody) }), 2, 1000);
    if (!res.ok) throw new Error(`${provider} failed with status ${res.status}`);
    const data = await res.json();
    const msg = data.choices[0].message;
    let functionCalls;
    if (msg.tool_calls) {
      functionCalls = msg.tool_calls.map((tc: any) => ({ name: tc.function.name, args: typeof tc.function.arguments === 'string' ? JSON.parse(tc.function.arguments) : tc.function.arguments, id: tc.id }));
    }
    return { text: msg.content || "", functionCalls };
  };

  // 1. Gemini
  if (geminiKey) {
    try {
      // console.log(`[Telegram Fallback] Mencoba Gemini API...`);
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const model = tierConfig.geminiModel || 'gemini-2.5-flash';
      const response = await retryWithBackoff(() => ai.models.generateContent({
        model, contents, config: { systemInstruction, tools: tools as any, temperature: 0.1 }
      }), 2, 1000);
      let functionCalls;
      let responseText = "";
      try { responseText = response.text || ""; } catch(e) {}
      try { functionCalls = response.functionCalls; } catch(e) {}
      if (responseText || (functionCalls && functionCalls.length > 0)) {
        return { result: { text: responseText, functionCalls }, isBackup: false };
      }
    } catch (err: any) {
      console.warn(`[Telegram Fallback] Gemini gagal: ${err.message}. Beralih ke fallback.`);
    }
  }

  // 2. Groq
  if (groqKey) {
    const model = hasVision ? 'llama-3.2-90b-vision-preview' : (tierConfig.groqModel || 'llama3-70b-8192');
    try {
      const result = await executeOpenAIFetch('https://api.groq.com/openai/v1/chat/completions', groqKey, model, 'Groq API');
      return { result, isBackup: true };
    } catch (err: any) { console.warn(`[Telegram Fallback] Groq gagal: ${err.message}`); }
  }

  // 3. OpenRouter
  if (openRouterKey) {
    const model = hasVision ? 'google/gemini-2.5-flash-preview-05-20:free' : (tierConfig.openRouterModel || 'google/gemini-2.5-flash-preview-05-20:free');
    try {
      const result = await executeOpenAIFetch('https://openrouter.ai/api/v1/chat/completions', openRouterKey, model, 'OpenRouter API');
      return { result, isBackup: true };
    } catch (err: any) { console.warn(`[Telegram Fallback] OpenRouter gagal: ${err.message}`); }
  }
  
  // 4. Cohere
  if (cohereKey) {
    try {
      const cohereMessages = contents.map(c => ({ role: c.role === 'model' ? 'CHATBOT' : 'USER', message: c.parts.find((p:any) => p.text)?.text || "[Gambar]" }));
      const res = await fetch('https://api.cohere.ai/v1/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cohereKey}` }, body: JSON.stringify({ model: tierConfig.cohereModel || 'command-r', message: cohereMessages[cohereMessages.length - 1].message, chat_history: cohereMessages.slice(0, -1), preamble: systemInstruction, temperature: 0.1 }) });
      if (!res.ok) throw new Error(`Cohere HTTP ${res.status}`);
      const data = await res.json();
      return { result: { text: data.text || "", functionCalls: undefined }, isBackup: true };
    } catch (err: any) { console.warn(`[Telegram Fallback] Cohere gagal: ${err.message}`); }
  }
  
  // 5. Legacy/Old settings format fallback
  const userLegacySettings = settings?.settings || {};
  if (userLegacySettings.backupApiKey && userLegacySettings.backupApiUrl) {
     try {
       const result = await executeOpenAIFetch(userLegacySettings.backupApiUrl, userLegacySettings.backupApiKey, userLegacySettings.backupModel || 'gemini-2.5-flash', 'Legacy API');
       return { result, isBackup: true };
     } catch (err: any) { console.warn(`[Telegram Fallback] Legacy API gagal: ${err.message}`); }
  }

  throw new Error("Semua API (Gemini, Groq, OpenRouter, Cohere) gagal merespons.");
};

async function handleGetRecurringTransactions(userId: string) {
  try {
    const query = await adminDb.collection('recurring_transactions').where('userId', '==', userId).get();
    if (query.empty) return "Belum ada catatan transaksi rutin / langganan.";
    
    const list = query.docs.map(doc => {
      const data = doc.data();
      const typeIcon = data.type === 'income' ? '🟢' : data.type === 'expense' ? '🔴' : '🔵';
      return `${typeIcon} *${data.amount.toLocaleString('id-ID')}* - ${data.description} (Setiap ${data.frequency.replace('monthly', 'Bulan').replace('weekly', 'Minggu').replace('yearly', 'Tahun')})`;
    }).join('\n');
    return `📅 *Transaksi Rutin Anda:*\n\n${list}`;
  } catch (error) {
    console.error("Recurring trans Error:", error);
    return "Gagal mengambil daftar transaksi rutin.";
  }
}

async function handleGetAppSettings(userId: string) {
  try {
    const userDoc = await adminDb.collection('profiles').doc(userId).get();
    if (!userDoc.exists) return "Profil tidak ditemukan.";
    const settings = userDoc.data()?.settings || {};
    return `⚙️ *Pengaturan Aplikasi*\n\nBahasa: ${settings.language || 'id'}\nTema: ${settings.theme || 'system'}\nMata Uang: ${settings.currency || 'IDR'}\nFormat Angka: ${settings.numberFormat || 'id-ID'}`;
  } catch (error) {
    console.error("Settings Error:", error);
    return "Gagal mengambil pengaturan aplikasi.";
  }
}

async function handleListTransactions(userId: string, limitNum: number = 5) {
  try {
    const query = await adminDb.collection('transactions')
      .where('userId', '==', userId)
      .orderBy('date', 'desc')
      .limit(limitNum)
      .get();
    
    if (query.empty) return "Belum ada transaksi yang tercatat.";

    const list = query.docs.map(doc => {
      const data = doc.data();
      const typeIcon = data.type === 'income' ? '🟢' : data.type === 'expense' ? '🔴' : '🔵';
      const date = new Date(data.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      return `${typeIcon} *${data.amount.toLocaleString('id-ID')}* - ${data.description} (${date})`;
    }).join('\n');

    return `📜 *${limitNum} Transaksi Terakhir:*\n\n${list}`;
  } catch (error) {
    console.error("List Transactions Error:", error);
    return "Gagal mengambil daftar transaksi.";
  }
}

async function handleManageTransaction(userId: string, args: any) {
  try {
    if (args.action === 'delete') {
      const dbRef = adminDb.collection('transactions').doc(args.id);
      const snapshot = await dbRef.get();
      if (!snapshot.exists) return `Transaksi dengan ID ${args.id} tidak ditemukan.`;
      
      const txData = snapshot.data();
      if (txData && txData.userId !== userId) return "Akses ditolak.";
      
      // We also need to update the account balance
      const accountRef = adminDb.collection('accounts').doc(txData.accountId);
      const accountSnap = await accountRef.get();
      if (accountSnap.exists) {
        const accData = accountSnap.data();
        let balanceChange = 0;
        if (txData.type === 'expense') balanceChange = txData.amount; // Revert expense
        else if (txData.type === 'income') balanceChange = -txData.amount; // Revert income
        else if (txData.type === 'transfer') balanceChange = txData.amount; // Revert transfer source
        
        await accountRef.update({ balance: increment(balanceChange) });
        
        if (txData.type === 'transfer' && txData.targetAccountId) {
          const targetRef = adminDb.collection('accounts').doc(txData.targetAccountId);
          await targetRef.update({ balance: increment(-txData.amount) });
        }
      }
      
      await dbRef.delete();
      return `🗑️ Transaksi dengan ID ${args.id} berhasil dihapus.`;
    } else if (args.action === 'edit') {
      const dbRef = adminDb.collection('transactions').doc(args.id);
      const snapshot = await dbRef.get();
      if (!snapshot.exists) return `Transaksi dengan ID ${args.id} tidak ditemukan.`;
      
      const txData = snapshot.data();
      if (txData && txData.userId !== userId) return "Akses ditolak.";
      
      // Update data
      const amount = args.amount !== undefined ? Number(args.amount) : txData.amount;
      const category = args.category || txData.category;
      const description = args.description || txData.description;
      const type = args.type || txData.type;
      
      let newDate = txData.date;
      if (args.date) {
        const d = new Date(args.date);
        if (!isNaN(d.getTime())) {
          newDate = d.toISOString();
        }
      }
      
      // Need to adjust balances if amount or type changed...
      // For simplicity in Telegram bot, we only safely adjust if just the amount changed on the same type
      if (amount !== txData.amount && type === txData.type) {
        const diff = amount - txData.amount;
        const accountRef = adminDb.collection('accounts').doc(txData.accountId);
        let balanceChange = 0;
        if (type === 'expense') balanceChange = -diff;
        else if (type === 'income') balanceChange = diff;
        else if (type === 'transfer') balanceChange = -diff;
        
        await accountRef.update({ balance: increment(balanceChange) });
        
        if (type === 'transfer' && txData.targetAccountId) {
          const targetRef = adminDb.collection('accounts').doc(txData.targetAccountId);
          await targetRef.update({ balance: increment(diff) });
        }
      }
      
      await dbRef.update({
        amount, category, description, type,
        date: newDate,
        updatedAt: new Date().toISOString()
      });
      
      return `✏️ Transaksi diedit. Nominal${amount !== txData.amount ? ` baru: ${amount.toLocaleString('id-ID')}` : ''}${args.date ? `, Tanggal: ${new Date(newDate).toLocaleDateString('id-ID')}` : ''}`;
    }
  } catch (error) {
    console.error("Manage Transaction Error:", error);
    return "Gagal mengelola transaksi.";
  }
}

async function handleGetBudgets(userId: string) {
  try {
    const budgetsQuery = await adminDb.collection('budgets').where('userId', '==', userId).get();
    const budgets = budgetsQuery.docs.map(d => ({ id: d.id, ...d.data() as any }));

    if (budgets.length === 0) return "Anda belum menyetel anggaran apapun.";

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const transQuery = await adminDb.collection('transactions')
      .where('userId', '==', userId)
      .where('date', '>=', startOfMonth.toISOString())
      .get();
    
    const transactions = transQuery.docs.map(d => d.data());
    
    let report = "📈 *Status Anggaran Bulan Ini:*\n\n";
    
    for (const b of budgets) {
      const spent = transactions
        .filter(t => t.type === 'expense' && t.category === b.category)
        .reduce((sum, t) => sum + t.amount, 0);
      
      const percent = b.limit > 0 ? (spent / b.limit) * 100 : 0;
      const remains = b.limit - spent;
      const emoji = percent > 100 ? '⚠️' : percent > 80 ? '🟡' : '✅';
      
      report += `${emoji} *${b.category}*\n   ${spent.toLocaleString('id-ID')} / ${b.limit.toLocaleString('id-ID')} (${percent.toFixed(1)}%)\n   Sisa: ${remains.toLocaleString('id-ID')}\n\n`;
    }

    return report;
  } catch (error) {
    console.error("Budgets Error:", error);
    return "Gagal mengambil data anggaran.";
  }
}

async function handleGetDebts(userId: string) {
  try {
    const debtsQuery = await adminDb.collection('debts').where('userId', '==', userId).get();
    if (debtsQuery.empty) return "Anda tidak memiliki catatan hutang atau piutang.";

    const debts = debtsQuery.docs.map(d => d.data() as any);
    
    const piutang = debts.filter(d => d.type === 'receivable');
    const hutang = debts.filter(d => d.type === 'payable');

    let msg = "💸 *Catatan Hutang & Piutang*\n\n";

    if (piutang.length > 0) {
      msg += "💰 *Piutang (Uang Anda di orang lain):*\n";
      piutang.forEach(d => {
        const remaining = d.amount - (d.totalPaid || 0);
        msg += `• *${d.person}:* ${remaining.toLocaleString('id-ID')} (Total: ${d.amount.toLocaleString('id-ID')})\n`;
      });
      msg += "\n";
    }

    if (hutang.length > 0) {
      msg += "💳 *Hutang (Kewajiban Anda):*\n";
      hutang.forEach(d => {
        const remaining = d.amount - (d.totalPaid || 0);
        msg += `• *${d.person}:* ${remaining.toLocaleString('id-ID')} (Total: ${d.amount.toLocaleString('id-ID')})\n`;
      });
    }

    return msg;
  } catch (error) {
    console.error("Debts Error:", error);
    return "Gagal mengambil data hutang.";
  }
}

async function handleAddTransaction(userId: string, args: any) {
  // Mapping new ai-config tools schema
  const amount = args.amount;
  const type = args.type;
  const category = args.category;
  const description = args.description || category;
  const accountId = args.accountId;
  const targetAccountId = args.targetAccountId;
  
  try {
    const accountsQuery = await adminDb.collection('accounts')
      .where('userId', '==', userId)
      .get();
    
    const accounts = accountsQuery.docs.map(d => ({ id: d.id, ...d.data() as any }));
    
    // Attempt Exact ID Match or Fallback to Name Search
    let account = accounts.find((a: any) => a.id === accountId);
    if (!account && accountId) {
       account = accounts.find((a: any) => a.name.toLowerCase().includes(accountId.toLowerCase()));
    }
    
    if (!account) {
      if (accounts.length > 0) account = accounts[0]; // Fallback to first if ambiguous to avoid error blocking
      else return "Maaf, akun tidak ditemukan. Harap buat akun terlebih dahulu.";
    }

    let targetAccount: any = null;
    if (type === 'transfer' && targetAccountId) {
      targetAccount = accounts.find((a: any) => a.id === targetAccountId);
      if (!targetAccount) targetAccount = accounts.find((a: any) => a.name.toLowerCase().includes(targetAccountId.toLowerCase()));
      if (!targetAccount) {
        return `Maaf, saya tidak menemukan akun tujuan "${targetAccountId}".`;
      }
    }

    let parsedDate = new Date().toISOString();
    if (args.date) {
      const d = new Date(args.date);
      if (!isNaN(d.getTime())) {
        parsedDate = d.toISOString();
      }
    }

    const transactionData = {
      userId,
      amount,
      type,
      category,
      description,
      accountId: account.id,
      date: parsedDate,
      createdAt: new Date().toISOString()
    };
    if (targetAccount) (transactionData as any).targetAccountId = targetAccount.id;

    const batch = adminDb.batch();
    const transRef = adminDb.collection('transactions').doc();
    batch.set(transRef, transactionData);

    const delta = type === 'income' ? amount : -amount;
    batch.update(adminDb.collection('accounts').doc(account.id), {
      balance: increment(delta)
    });

    if (type === 'transfer' && targetAccount) {
      batch.update(adminDb.collection('accounts').doc(targetAccount.id), {
        balance: increment(amount)
      });
    }

    const logRef = adminDb.collection('audit_logs').doc();
    batch.set(logRef, {
      userId,
      action: 'CREATE',
      entityType: 'TRANSACTION',
      entityId: transRef.id,
      description: `[Telegram] Mencatat ${type.toUpperCase()}: "${description}" sebesar ${amount} via ${account.name}`,
      timestamp: new Date().toISOString()
    });

    await batch.commit();
    return `✅ Berhasil mencatat ${type === 'income' ? 'pemasukan' : type === 'expense' ? 'pengeluaran' : 'transfer'} sebesar Rp ${amount.toLocaleString('id-ID')} ke kategori ${category} menggunakan ${account.name}.`;
  } catch (error) {
    console.error("Add Transaction Error:", error);
    return "Maaf, terjadi kesalahan saat mencatat transaksi.";
  }
}

async function handleGetFinancialSummary(userId: string) {
  try {
    const accountsQuery = await adminDb.collection('accounts').where('userId', '==', userId).get();
    const accounts = accountsQuery.docs.map(d => d.data() as any);
    
    const totalBalance = accounts.reduce((sum, acc) => sum + (acc.balance || 0), 0);
    
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);
    
    const transQuery = await adminDb.collection('transactions')
      .where('userId', '==', userId)
      .where('date', '>=', startOfMonth.toISOString())
      .where('type', '==', 'expense')
      .get();
      
    const totalExpense = transQuery.docs.reduce((sum, doc) => sum + (doc.data().amount || 0), 0);

    return `📊 *Ringkasan Keuangan Anda*\n\n💰 *Total Saldo:* Rp ${totalBalance.toLocaleString('id-ID')}\n💸 *Pengeluaran Bulan Ini:* Rp ${totalExpense.toLocaleString('id-ID')}\n\nAkun Anda:\n${accounts.map(a => `• ${a.name}: Rp ${a.balance.toLocaleString('id-ID')}`).join('\n')}`;
  } catch (error) {
    console.error("Summary Error:", error);
    return "Maaf, gagal mengambil ringkasan keuangan.";
  }
}

export const startTelegramBot = async (mode: 'polling' | 'webhook' = 'polling') => {
  if (isStarting) return;
  isStarting = true;
  try {
    // console.log(`[Telegram] startTelegramBot called in ${mode} mode`);

  if (!botToken) {
    console.warn("[Telegram] TELEGRAM_BOT_TOKEN not found, and no hardcoded fallback. Bot will not start");
    return;
  }

  if (botInstance) {
    // console.log("Telegram Bot instance already exists");
    // If modes match, keep it. If not, stop and restart.
    // For simplicity, we just stop and restart if it's already running.
    try {
      await botInstance.stop();
    } catch (e) {
      console.error("Error stopping existing bot instance:", e);
    }
  }

  const httpsAgent = new https.Agent({ family: 4 });
  const bot = new Telegraf(botToken, {
    telegram: {
      agent: httpsAgent,
      apiRoot: process.env.TELEGRAM_API_ROOT || 'https://api.telegram.org'
    },
    handlerTimeout: 90000 // 90s timeout for handler processing (Gemini can be slow)
  });
  botInstance = bot;

  // Logging Middleware
  bot.use(async (ctx, next) => {
    try {
      if (ctx.from) {
        // console.log(`[Telegram] Message from ${ctx.from.username || ctx.from.id}: ${ctx.message && 'text' in ctx.message ? (ctx.message as any).text : '[Event]'}`);
      }
      return await next();
    } catch (err: any) {
      console.error("[Telegram] Unhandled Exception caught by Middleware:", err);
      return ctx.reply("❌ Sedang terjadi masalah internal di server: " + (err.message || String(err)));
    }
  });

  // Handle /start command for linking
  bot.start(async (ctx) => {
    try {
      const chatId = ctx.chat.id.toString();
      const startPayload = ctx.payload; // Token from t.me/bot?start=TOKEN
      
      // console.log(`[Telegram] /start received. ChatId: ${chatId}, Payload: ${startPayload}`);

      // If no token, check if already linked
      if (!startPayload) {
        if (!ensureAdminInitialized() || !adminDb) return ctx.reply("Sistem sedang pemeliharaan.");
        const userQuery = await adminDb.collection('profiles').where('telegramChatId', '==', chatId).limit(1).get();
        
        if (!userQuery.empty) {
          const user = userQuery.docs[0].data();
          if (user.subscriptionTier !== 'pro') {
             return ctx.reply("❌ Masa aktif paket PRO Anda telah habis. Fitur Telegram hanya untuk pengguna PRO tier 🌟. Silakan perpanjang di aplikasi web.");
          }
          return ctx.reply("Selamat datang kembali! 👋\n\nApa yang bisa saya bantu hari ini?", Markup.keyboard([
            ['✍️ Transaksi Manual'],
            ['📊 Ringkasan', '📜 Riwayat'],
            ['📉 Anggaran', '💸 Hutang'],
            ['❓ Bantuan']
          ]).resize());
        }
        return ctx.reply("Selamat datang di Direkapin Bot! 🚀\n\nAkun Anda belum terhubung. Silakan klik tombol di bawah ini untuk Login dan menghubungkan otomatis:", Markup.inlineKeyboard([
          Markup.button.url('🔑 Login & Hubungkan', `${dynamicWebhookUrl ? dynamicWebhookUrl.replace('/api/telegram/webhook', '') : (process.env.PUBLIC_URL || 'https://direkapin.com')}/?telegram_link=${chatId}`)
        ]));
      }

      if (!ensureAdminInitialized() || !adminDb) {
        throw new Error("Admin SDK not ready");
      }

      // console.log(`[Telegram] Attempting to link with token: ${startPayload}`);
      
      // 1. Validate Token
      const tokenDoc = await adminDb.collection('telegram_links').doc(startPayload).get();
      if (!tokenDoc.exists) {
        return ctx.reply("❌ Link tidak valid atau sudah kedaluwarsa. Silakan buat link baru di aplikasi web.");
      }

      const { userId, expiresAt } = tokenDoc.data();
      
      if (new Date(expiresAt) < new Date()) {
        await adminDb.collection('telegram_links').doc(startPayload).delete().catch(() => {});
        return ctx.reply("❌ Link sudah kedaluwarsa. Silakan buat link baru di aplikasi web.");
      }

      // Pro check
      const checkingUser = await adminDb.collection('profiles').doc(userId).get();
      if (checkingUser.exists && checkingUser.data()?.subscriptionTier !== 'pro') {
         await adminDb.collection('telegram_links').doc(startPayload).delete().catch(() => {});
         return ctx.reply("❌ Fitur Telegram Eksklusif hanya untuk pengguna paket PRO 🌟. Silakan upgrade paket Anda di aplikasi web.");
      }

      // 2. Link account
      // console.log(`[Telegram] Linking user ${userId} to chat ${chatId}`);
      try {
        await adminDb.collection('profiles').doc(userId).set({
          telegramChatId: chatId,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (linkErr: any) {
        console.error("[Telegram] Profile link write failed:", linkErr);
        throw linkErr;
      }

      // 3. Cleanup token
      await adminDb.collection('telegram_links').doc(startPayload).delete().catch(() => {});

      return ctx.reply("✅ Akun berhasil terhubung! Sekarang Anda bisa mulai mencatat keuangan langsung dari sini.\n\nCoba ketik: 'Makan siang 50rb pakai Tunai'", Markup.keyboard([
        ['✍️ Transaksi Manual'],
        ['📊 Ringkasan', '📜 Riwayat'],
        ['📉 Anggaran', '💸 Hutang'],
        ['❓ Bantuan']
      ]).resize());

    } catch (err: any) {
      console.error("[Telegram] Fatal Link Error:", err);
      // We must catch all errors so it never silently hangs!
      return ctx.reply(`❌ Oof, ada masalah server saat mengecek akun. Error: ${err.message || String(err)}`);
    }
  });

  const sendHelpMessage = (ctx: any) => {
    return ctx.reply(`📖 *Bantuan Direkapin Bot*\n\nBot ini terhubung langsung dengan akun Direkapin Anda. Anda bisa melakukan:\n\n1. *Mencatat Transaksi*: Langsung ketik saja, misal:\n   _"Beli kopi 25rb pakai Tunai kategori Makan"_ atau _"Gajian 10jt masuk ke BCA"_\n\n2. *Analisa Gambar*: Kirim foto struk/nota belanja, saya akan bantu catat!\n\n3. *Cek Laporan*: Gunakan tombol menu atau tanya langsung, misal:\n   _"Berapa sisa saldo saya?"_ atau _"Tampilkan pengeluaran minggu ini"_`, { parse_mode: 'Markdown' });
  };

  bot.command('help', sendHelpMessage);

  // Basic info commands
  bot.command('status', async (ctx) => {
    const chatId = ctx.chat.id.toString();
    try {
      if (!ensureAdminInitialized() || !adminDb) throw new Error("Admin SDK not ready");
      const userQuery = await adminDb.collection('profiles').where('telegramChatId', '==', chatId).limit(1).get();
      if (userQuery.empty) {
        return ctx.reply(`Status: Belum Terhubung ❌\nChat ID Anda: \`${chatId}\`\n\nSilakan buka menu Pengaturan di aplikasi web untuk menghubungkan akun.`, { parse_mode: 'Markdown' });
      }
      const userData = userQuery.docs[0].data();
      if (userData.subscriptionTier !== 'pro') {
        return ctx.reply(`Status: Terhubung (Akses Ditolak) ❌\nAkun: ${userData.username || userData.displayName || userData.email}\n\nMaaf, fitur Telegram ini eksklusif hanya untuk pengguna paket PRO 🌟. Silakan upgrade paket Anda di aplikasi web untuk dapat melanjutkan.`, { parse_mode: 'Markdown' });
      }
      return ctx.reply(`Status: Terhubung (PRO) ✅\nAkun: ${userData.username || userData.displayName || userData.email}\nChat ID: \`${chatId}\``, { parse_mode: 'Markdown' });
    } catch (err) {
      return ctx.reply("Gagal mengecek status.");
    }
  });

  bot.command('id', (ctx) => {
    return ctx.reply(`Chat ID Anda adalah: \`${ctx.chat.id}\``, { parse_mode: 'Markdown' });
  });

  bot.command('add', async (ctx) => {
    const chatId = ctx.chat.id.toString();
    const text = ctx.message.text.substring(5).trim(); // Remove "/add "
    
    if (!text) {
      return ctx.reply("Format salah. Gunakan:\n`/add [nominal] [kategori] [deskripsi]`\nContoh:\n`/add 50000 Pangan Makan Siang`\nCatatan: Secara default akan dicatat sebagai Pengeluaran menggunakan akun Tunai.", { parse_mode: 'Markdown' });
    }
    
    if (!ensureAdminInitialized() || !adminDb) return ctx.reply("Sistem sedang pemeliharaan.");
    
    try {
      const userQuery = await adminDb.collection('profiles').where('telegramChatId', '==', chatId).limit(1).get();
      if (userQuery.empty) return ctx.reply("Hubungkan akun dulu ya.");
      const userData = userQuery.docs[0].data();
      if (userData.subscriptionTier !== 'pro') return ctx.reply("❌ Fitur ini khusus pengguna PRO 🌟.");
      const userId = userQuery.docs[0].id;
      
      const parts = text.split(' ');
      const amountStr = parts[0].replace(/[^0-9]/g, '');
      const amount = parseInt(amountStr, 10);
      
      if (isNaN(amount) || amount <= 0) {
        return ctx.reply("Nominal tidak valid. Pastikan angka pertama adalah jumlah uang.");
      }
      
      const category = parts.length > 1 ? parts[1] : 'Lainnya';
      const description = parts.length > 2 ? parts.slice(2).join(' ') : category;
      
      const res = await handleAddTransaction(userId, {
        amount,
        type: 'expense',
        category,
        description,
        accountName: 'Tunai'
      } as any);
      
      return ctx.reply(`✅ Manual input berhasil:\n${res}`);
    } catch (err: any) {
      console.error("[Telegram] Manual /add error:", err);
      return ctx.reply("Gagal mencatat transaksi manual.");
    }
  });

  const manualSessions = new Map<string, { step: string, data: any }>();
  
  // Handle all other text messages via Gemini AI
  bot.on('text', async (ctx) => {
    // console.log(`[Telegram] Text from ${ctx.from.id}: "${ctx.message.text}"`);
    const chatId = ctx.chat.id.toString();
    const text = ctx.message.text;

    const mainKeyboard = Markup.keyboard([
      ['✍️ Transaksi Manual'],
      ['📊 Ringkasan', '📜 Riwayat'],
      ['📉 Anggaran', '💸 Hutang'],
      ['❓ Bantuan']
    ]).resize();

    // Check if user is in manual session
      const session = manualSessions.get(chatId);
      if (session) {
        if (text.includes('Batal') || text === '/cancel' || text === '/start') {
          manualSessions.delete(chatId);
          return ctx.reply("Transaksi manual dibatalkan.", mainKeyboard);
        }
        
        const userId = (await adminDb.collection('profiles').where('telegramChatId', '==', chatId).limit(1).get()).docs[0]?.id;
        if (!userId) return ctx.reply("Akun tidak ditemukan. Sesi dibatalkan.", mainKeyboard);

      if (session.step === 'amount') {
        const amount = parseInt(text.replace(/[^0-9]/g, ''), 10);
        if (isNaN(amount) || amount <= 0) return ctx.reply("Nominal tidak valid. Silakan ketik angka saja.\n\nContoh: 50000");
        session.data.amount = amount;
        session.step = 'type';
        return ctx.reply("Sip, nominal disimpan. Sekarang pilih **Tipe Transaksi**:", Markup.keyboard([
          ['💸 Pengeluaran', '💰 Pemasukan'],
          ['🔄 Transfer', '❌ Batal']
        ]).resize());
      } 
      
      else if (session.step === 'type') {
        let type = '';
        if (text.includes('Pengeluaran')) type = 'expense';
        else if (text.includes('Pemasukan')) type = 'income';
        else if (text.includes('Transfer')) type = 'transfer';
        else return ctx.reply("Pilih tipe yang valid dari menu di bawah ini:");
        
        session.data.type = type;
        
        if (type === 'transfer') {
           session.data.category = 'Transfer';
           session.step = 'description';
           return ctx.reply("Ketik **Catatan/Deskripsi** singkat (misal: Transfer uang kas):", Markup.keyboard([
             ['Transfer', 'Lainnya'],
             ['❌ Batal']
           ]).resize());
        } else {
           session.step = 'category';
           
           // Fetch categories dynamically
           try {
             const userProfile = await adminDb.collection('profiles').doc(userId).get();
             const userSettings = userProfile.exists ? (userProfile.data()?.settings || {}) : {};
             const categories = userSettings.categories || [];
             const filteredCategories = categories.filter((c: any) => c.type === type);
             
             // Create keyboard layout
             const buttons = filteredCategories.map((c: any) => c.name);
             buttons.push('Lainnya');
             buttons.push('❌ Batal');
             
             // Chunk into rows of 2
             const keyboard: any[][] = [];
             for(let i=0; i<buttons.length; i+=2) {
               keyboard.push(buttons.slice(i, i+2));
             }
             
             return ctx.reply("Pilih **Kategori**:", Markup.keyboard(keyboard).resize());
           } catch (err) {
             return ctx.reply("Ketik **Kategori** (misal: Makan, Gaji):", Markup.keyboard([['Lainnya'], ['❌ Batal']]).resize());
           }
        }
      }
      
      else if (session.step === 'category') {
        session.data.category = text;
        session.step = 'description';
        return ctx.reply("Ketik **Catatan/Deskripsi** singkat (misal: Makan siang ayam penyet):", Markup.keyboard([
          [text, 'Lainnya'],
          ['❌ Batal']
        ]).resize());
      }

      else if (session.step === 'description') {
        session.data.description = text;
        
        // Fetch accounts
        try {
           const accountsSnap = await adminDb.collection('accounts').where('userId', '==', userId).get();
           const accounts = accountsSnap.docs.map(d => d.data());
           const buttons = accounts.map((a: any) => a.name);
           buttons.push('❌ Batal');
           
           const keyboard: any[][] = [];
           for(let i=0; i<buttons.length; i+=2) {
             keyboard.push(buttons.slice(i, i+2));
           }

           if (session.data.type === 'transfer') {
             session.step = 'account_source';
             return ctx.reply("Pilih **Akun Asal** (sumber uang):", Markup.keyboard(keyboard).resize());
           } else {
             session.step = 'account';
             return ctx.reply("Terakhir, pilih **Dompet/Akun** tempat uang ini diproses:", Markup.keyboard(keyboard).resize());
           }
        } catch (err) {
           if (session.data.type === 'transfer') {
             session.step = 'account_source';
             return ctx.reply("Ketik nama **Akun Asal** (contoh: Tunai, BCA):", Markup.keyboard([['Tunai', 'BCA'], ['❌ Batal']]).resize());
           } else {
             session.step = 'account';
             return ctx.reply("Terakhir, ketik nama **Dompet/Akun** (contoh: Tunai, BCA):", Markup.keyboard([['Tunai', 'BCA'], ['❌ Batal']]).resize());
           }
        }
      }

      else if (session.step === 'account_source') {
        session.data.accountId = text; 
        session.step = 'account_target';
        
        // Fetch accounts again for target
        try {
           const accountsSnap = await adminDb.collection('accounts').where('userId', '==', userId).get();
           const accounts = accountsSnap.docs.map(d => d.data());
           const buttons = accounts.filter((a: any) => a.name !== text).map((a: any) => a.name);
           buttons.push('❌ Batal');
           
           const keyboard: any[][] = [];
           for(let i=0; i<buttons.length; i+=2) {
             keyboard.push(buttons.slice(i, i+2));
           }
           return ctx.reply("Pilih **Akun Tujuan**:", Markup.keyboard(keyboard).resize());
        } catch (err) {
           return ctx.reply("Ketik nama **Akun Tujuan** (contoh: Tunai, BCA):", Markup.keyboard([['Tunai', 'BCA'], ['❌ Batal']]).resize());
        }
      }

      else if (session.step === 'account' || session.step === 'account_target') {
        if (session.step === 'account_target') {
           session.data.targetAccountId = text;
        } else {
           session.data.accountId = text;
        }
        manualSessions.delete(chatId);
        ctx.reply("Memproses transaksi Anda...", Markup.removeKeyboard());
        
        try {
          const res = await handleAddTransaction(userId, session.data);
          return ctx.reply(`Selesai!\n\n${res}`, mainKeyboard);
        } catch (e) {
          return ctx.reply("Gagal memproses transaksi.", mainKeyboard);
        }
      }
      return; // Stop processing, we are in a session
    }

    // Fast track for menu buttons
    if (text === '❓ Bantuan') return sendHelpMessage(ctx);
    if (text === '✍️ Transaksi Manual') {
      manualSessions.set(chatId, { step: 'amount', data: {} });
      return ctx.reply("✍️ **Mode Input Manual**\n\nSilakan ketik **Nominal** (hanya angka, contoh: 50000):", Markup.keyboard([['❌ Batal']]).resize());
    }
    if (text === '📊 Ringkasan') { ctx.message.text = "Berikan ringkasan keuangan saya"; }
    else if (text === '📜 Riwayat') { ctx.message.text = "Tampilkan 5 transaksi terakhir saya"; }
    else if (text === '💸 Hutang') { ctx.message.text = "Tampilkan daftar hutang dan piutang saya"; }
    else if (text === '📉 Anggaran') { ctx.message.text = "Cek status anggaran/budget saya"; }

    // Check if user is linked and PRO
    if (!ensureAdminInitialized() || !adminDb) return ctx.reply("Sistem sedang pemeliharaan.");
    const userQuery = await adminDb.collection('profiles').where('telegramChatId', '==', chatId).limit(1).get();
    
    if (userQuery.empty) {
      return ctx.reply("Silakan hubungkan akun Direkapin Anda terlebih dahulu melalui menu Pengaturan di aplikasi web.");
    }

    const userId = userQuery.docs[0].id;
    const userData = userQuery.docs[0].data();

    if (userData.subscriptionTier !== 'pro') {
      return ctx.reply("❌ Maaf, fitur Chatbot Telegram ini eksklusif hanya untuk pengguna paket PRO 🌟. Silakan upgrade paket Anda di aplikasi web untuk mulai mengobrol dengan asisten keuangan AI.");
    }

    // AI Processing logic...
    ctx.sendChatAction('typing');
    try {
      // console.log(`[Telegram] Preparing AI Client for user: ${userId}`);
      const ai = await getAIClient(userId);
      
      // Fetch Accounts and Categories for Context
      // console.log(`[Telegram] Fetching Accounts and Categories...`);
      const accountsSnap = await adminDb.collection('accounts').where('userId', '==', userId).get();
      const accounts = accountsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      
      // Categories are stored in user's profile settings, not in a separate collection
      const userProfile = await adminDb.collection('profiles').doc(userId).get();
      const userSettings = userProfile.exists ? (userProfile.data()?.settings || {}) : {};
      const categories = userSettings.categories || [];
      // console.log(`[Telegram] Context fetched. Accounts: ${accounts.length}, Categories: ${categories.length}`);
      
      const accountContext = accounts.map((a: any) => `- ${a.name} (ID: ${a.id}, Tipe: ${a.type}, Saldo: ${a.balance})`).join('\n');
      const categoryList = categories.map((c: any) => `- ${c.name} (${c.type})`).join('\n');

      const now = new Date();
      const systemInstruction = buildSystemInstruction({
        userName: userData.username || 'User',
        language: 'id',
        dateString: now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        timeString: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        accountContext,
        categoryList
      });

      // Get chat history up to 10 last messages
      // console.log(`[Telegram] Fetching Chat History...`);
      const historyQuery = await adminDb.collection('chat_history')
        .where('userId', '==', userId)
        .orderBy('timestamp', 'desc')
        .limit(10)
        .get();
      
      const historyMsgs = historyQuery.docs.map(d => d.data()).reverse();
      
      // Sanitize Content History to ensure alternating roles
      let contents: any[] = [];
      for (const msg of historyMsgs) {
        const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
        if (contents.length > 0 && contents[contents.length - 1].role === role) {
          // Merge consecutive messages from same role to prevent Gemini 400 Bad Request
          contents[contents.length - 1].parts[0].text += `\n\n${msg.content}`;
        } else {
          contents.push({ role, parts: [{ text: msg.content }] });
        }
      }
      
      // Append current message
      if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
        contents[contents.length - 1].parts[0].text += `\n\n${ctx.message.text}`;
      } else {
        contents.push({ role: "user", parts: [{ text: ctx.message.text }] });
      }

      // Save the user's message
      await adminDb.collection('chat_history').add({
        userId,
        role: 'user',
        content: ctx.message.text,
        timestamp: new Date().toISOString(),
        isBackup: false
      });

      // console.log(`[Telegram] Payload prepared. Calling AI Backend Fallback...`);
      const { result, isBackup } = await executeWithFallbackBackend(userId, contents, systemInstruction, tools);
      // console.log(`[Telegram] AI Call successful. Checking function calls...`);
      
      let calls: any[] | undefined;
      try { calls = result.functionCalls; } catch (e) { /* ignore getter error */ }
      if (calls && calls.length > 0) {
        // console.log(`[Telegram] Found ${calls.length} function calls. Executing...`);
        const executionResults = [];
        for (const call of calls) {
          if (call.name === 'recordTransaction') {
            const res = await handleAddTransaction(userId, call.args);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getFinancialSummary') {
            const res = await handleGetFinancialSummary(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getTransactions') {
            const limit = (call.args as any)?.limit || 5;
            const res = await handleListTransactions(userId, typeof limit === 'number' ? limit : 5);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'manageTransaction') {
            const res = await handleManageTransaction(userId, call.args);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getBudgets') {
            const res = await handleGetBudgets(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getRecurringTransactions') {
            const res = await handleGetRecurringTransactions(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getAppSettings') {
            const res = await handleGetAppSettings(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else {
             // Fallback for UI-centric tools
             executionResults.push(`[RESULT for ${call.name}]: Tool dipanggil, tapi efek UI tidak berjalan di Telegram.`);
          }
        }
        
        // console.log(`[Telegram] Execution finished. Asking AI to summarize...`);
        const { result: finalResult } = await executeWithFallbackBackend(userId, [
          { role: "user", parts: [{ text: ctx.message.text }] },
          { role: "model", parts: [{ text: "Memproses alat..." }] },
          { role: "user", parts: [{ text: "Berdasarkan hasil eksekusi fungsi berikut, berikan tanggapan untuk saya:\n" + executionResults.join('\n') }] }
        ], systemInstruction, tools);
        
        await adminDb.collection('chat_history').add({
          userId,
          role: 'assistant',
          content: finalResult.text || "Selesai.",
          timestamp: new Date().toISOString(),
          isBackup: isBackup
        });

        // console.log(`[Telegram] Replying to user.`);
        await ctx.replyWithMarkdown(finalResult.text || "Selesai.");
      } else {
        await adminDb.collection('chat_history').add({
          userId,
          role: 'assistant',
          content: result.text || "Pesan diterima.",
          timestamp: new Date().toISOString(),
          isBackup: isBackup
        });

        // console.log(`[Telegram] Replying direct text to user.`);
        await ctx.replyWithMarkdown(result.text || "Pesan diterima.");
      }
    } catch (err: any) {
      console.error("[Telegram] AI Error:", err);
      await ctx.reply("Maaf, otak saya sedang lelah. Error: " + (err.message || String(err)));
    }
  });

  // Handle photo messages for OCR
  bot.on(['photo', 'document'], async (ctx) => {
    const chatId = ctx.chat.id.toString();
    try {
      if (!ensureAdminInitialized() || !adminDb) throw new Error("Admin SDK not ready");
      const userQuery = await adminDb.collection('profiles').where('telegramChatId', '==', chatId).limit(1).get();
      if (userQuery.empty) return ctx.reply("Hubungkan akun dulu ya.");
      const userData = userQuery.docs[0].data();
      if (userData.subscriptionTier !== 'pro') return ctx.reply("❌ Fitur OCR Bon & Struk Telegram khusus pengguna PRO 🌟.");
      
      const userId = userQuery.docs[0].id;

      ctx.sendChatAction('typing');
      await ctx.reply("Sedang menganalisa gambar... Mohon tunggu sebentar.");

      let fileId = '';
      if ('photo' in ctx.message) {
        fileId = ctx.message.photo[ctx.message.photo.length - 1].file_id;
      } else if ('document' in ctx.message) {
        const doc = ctx.message.document;
        if (!doc.mime_type?.startsWith('image/')) {
           return ctx.reply("❌ Maaf, saat ini Direkapin Bot hanya mendukung dokumen berformat gambar (JPG/PNG).");
        }
        fileId = doc.file_id;
      }

      if (!fileId) return;

      const fileLink = await ctx.telegram.getFileLink(fileId);
      
      const buffer = await new Promise<Buffer>((resolve, reject) => {
        https.get(fileLink.toString(), { family: 4 }, (res) => {
          const chunks: any[] = [];
          res.on('data', (chunk) => chunks.push(chunk));
          res.on('end', () => resolve(Buffer.concat(chunks)));
          res.on('error', reject);
        }).on('error', reject);
      });

      // console.log(`[Telegram:Photo] Preparing AI Client for user: ${userId}`);
      const ai = await getAIClient(userId);

      // Fetch Accounts and Categories for Context
      // console.log(`[Telegram:Photo] Fetching Accounts and Categories...`);
      const accountsSnap = await adminDb.collection('accounts').where('userId', '==', userId).get();
      const accounts = accountsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      
      // Categories are stored in user's profile settings, not in a separate collection
      const userProfilePhoto = await adminDb.collection('profiles').doc(userId).get();
      const userSettingsPhoto = userProfilePhoto.exists ? (userProfilePhoto.data()?.settings || {}) : {};
      const categories = userSettingsPhoto.categories || [];
      // console.log(`[Telegram:Photo] Context fetched. Accounts: ${accounts.length}, Categories: ${categories.length}`);
      
      const accountContext = accounts.map((a: any) => `- ${a.name} (ID: ${a.id}, Tipe: ${a.type}, Saldo: ${a.balance})`).join('\n');
      const categoryList = categories.map((c: any) => `- ${c.name} (${c.type})`).join('\n');

      const now = new Date();
      const systemInstruction = buildSystemInstruction({
        userName: userData.username || 'User',
        language: 'id',
        dateString: now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
        timeString: now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        accountContext,
        categoryList
      });

      // Get chat history up to 10 last messages
      // console.log(`[Telegram:Photo] Fetching Chat History...`);
      const historyQuery = await adminDb.collection('chat_history')
        .where('userId', '==', userId)
        .orderBy('timestamp', 'desc')
        .limit(10)
        .get();
      
      const historyMsgs = historyQuery.docs.map(d => d.data()).reverse();
      
      // Sanitize Content History to ensure alternating roles
      let contents: any[] = [];
      for (const msg of historyMsgs) {
        const role = msg.role === 'assistant' || msg.role === 'model' ? 'model' : 'user';
        if (contents.length > 0 && contents[contents.length - 1].role === role) {
          contents[contents.length - 1].parts[0].text += `\n\n${msg.content}`;
        } else {
          contents.push({ role, parts: [{ text: msg.content }] });
        }
      }
      
      // Append current message
      const captionText = ctx.message.caption ? "Tolong analisa struk ini beserta keterangan: " + ctx.message.caption : "Tolong analisa struk ini.";
      if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
        contents[contents.length - 1].parts[0].text += `\n\n${captionText}`;
        contents[contents.length - 1].parts.push({ inlineData: { mimeType: "image/jpeg", data: buffer.toString("base64") } });
      } else {
        contents.push({
          role: "user",
          parts: [
            { text: captionText },
            { inlineData: { mimeType: "image/jpeg", data: buffer.toString("base64") } }
          ]
        });
      }

      // Save user image message text (without binary to avoid db bloat)
      await adminDb.collection('chat_history').add({
        userId,
        role: 'user',
        content: ctx.message.caption ? "[Mengirim Gambar] " + ctx.message.caption : "[Mengirim Gambar]",
        timestamp: new Date().toISOString(),
        isBackup: false
      });

      // console.log(`[Telegram:Photo] Payload prepared. Calling AI Backend Fallback...`);
      const { result, isBackup } = await executeWithFallbackBackend(userId, contents, systemInstruction, tools);
      // console.log(`[Telegram:Photo] AI Call successful. Checking function calls...`);

      let calls: any[] | undefined;
      try { calls = result.functionCalls; } catch (e) { /* ignore getter error */ }
      if (calls && calls.length > 0) {
        // console.log(`[Telegram:Photo] Found ${calls.length} function calls. Executing...`);
        const executionResults = [];
        for (const call of calls) {
          if (call.name === 'recordTransaction') {
            const res = await handleAddTransaction(userId, call.args);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getFinancialSummary') {
            const res = await handleGetFinancialSummary(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getTransactions') {
            const limit = (call.args as any)?.limit || 5;
            const res = await handleListTransactions(userId, typeof limit === 'number' ? limit : 5);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'manageTransaction') {
            const res = await handleManageTransaction(userId, call.args);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getBudgets') {
            const res = await handleGetBudgets(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getRecurringTransactions') {
            const res = await handleGetRecurringTransactions(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else if (call.name === 'getAppSettings') {
            const res = await handleGetAppSettings(userId);
            executionResults.push(`[RESULT for ${call.name}]: ${res}`);
          } else {
             executionResults.push(`[RESULT for ${call.name}]: Tool dipanggil, tapi efek visual UI tidak berlalu di eksternal Telegram.`);
          }
        }
        // console.log(`[Telegram:Photo] Execution finished. Asking AI to summarize...`);
        const { result: finalResult } = await executeWithFallbackBackend(userId, [
          { role: "user", parts: [{ text: "Tolong analisa struk ini." }] },
          { role: "model", parts: [{ text: "Mencatat transaksi..." }] },
          { role: "user", parts: [{ text: "Berdasarkan hasil pencatatan berikut, berikan ringkasannya:\n" + executionResults.join('\n') }] }
        ], systemInstruction, tools);
        
        await adminDb.collection('chat_history').add({
          userId,
          role: 'assistant',
          content: finalResult.text || "Selesai ditambahkan.",
          timestamp: new Date().toISOString(),
          isBackup: isBackup
        });

        // console.log(`[Telegram:Photo] Replying to user.`);
        await ctx.replyWithMarkdown(finalResult.text || "Selesai.");
      } else {
        await adminDb.collection('chat_history').add({
          userId,
          role: 'assistant',
          content: result.text || "Transaksi tidak terbaca.",
          timestamp: new Date().toISOString(),
          isBackup: isBackup
        });

        // console.log(`[Telegram:Photo] Replying direct text to user.`);
        await ctx.replyWithMarkdown(result.text || "Transaksi tidak terbaca.");
      }
    } catch (err: any) {
      console.error("[Telegram] Photo OCR Error:", err);
      await ctx.reply("Gagal memproses gambar. Error: " + (err.message || String(err)));
    }
  });

  // Launch Bot
  if (mode === 'polling') {
    const launchBot = async (retries = 5) => {
      try {
        const botInfo = await bot.telegram.getMe();
        // console.log(`[Telegram] Checking/Cleaning status for @${botInfo.username}...`);
        
        const webhookInfo = await bot.telegram.getWebhookInfo();
        if (webhookInfo.url) {
          // console.log(`[Telegram] Webhook currently active at ${webhookInfo.url}. Deleting it to enable polling...`);
          await bot.telegram.deleteWebhook({ drop_pending_updates: false });
          // console.log(`[Telegram] Old Webhook deleted successfully.`);
        }

        // console.log(`[Telegram] Calling bot.launch()...`);
        bot.launch().then(() => {
          // console.log(`[Telegram] Bot started in POLLING mode as @${botInfo.username}`);
        }).catch((err: any) => {
          console.error(`[Telegram] Launch failed:`, err);
        });
      } catch (err: any) {
        if (err.response && err.response.error_code === 409) {
          if (retries > 0) {
            console.warn(`[Telegram] Conflict 409 detected. Likely another instance is running. Retrying in 10s... (${retries} retries left)`);
            setTimeout(() => launchBot(retries - 1), 10000);
          } else {
            console.error("[Telegram] Conflict 409 persistent. Please ensure no other bot instance is running with this token.");
          }
        } else {
          console.error("[Telegram] Failed to start polling:", err);
        }
      }
    };
    launchBot();
  } else if (mode === 'webhook') {
    // Webhook setup with retry — HF Spaces often has transient failures during cold start
    const setupWebhookWithRetry = async (retries = 5, delayMs = 5000) => {
      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          // console.log(`[Telegram] Webhook setup attempt ${attempt}/${retries}...`);
          
          const botInfo = await bot.telegram.getMe();
          // console.log(`[Telegram] Bot identity confirmed: @${botInfo.username}`);
          
          let publicUrl = process.env.PUBLIC_URL || (dynamicWebhookUrl ? dynamicWebhookUrl.replace('/api/telegram/webhook', '') : null);
          if (!publicUrl) {
            console.warn("[Telegram] PUBLIC_URL not set. Skipping automatic webhook retry on startup.");
            return;
          }
          const webhookUrl = `${publicUrl}/api/telegram/webhook`;
          // console.log(`[Telegram] Setting webhook to: ${webhookUrl}`);
          
          await bot.telegram.setWebhook(webhookUrl, { drop_pending_updates: false });
          dynamicWebhookUrl = webhookUrl;
          // console.log(`[Telegram] ✅ Webhook set successfully for @${botInfo.username} on attempt ${attempt}`);
          return; // Success!
        } catch (err: any) {
          console.warn(`[Telegram] Webhook setup attempt ${attempt} failed: ${err.message}`);
          if (attempt < retries) {
            const wait = delayMs * attempt;
            // console.log(`[Telegram] Retrying in ${wait/1000}s...`);
            await new Promise(r => setTimeout(r, wait));
          } else {
            console.error(`[Telegram] All ${retries} webhook setup attempts failed. Scheduling retry in 120s...`);
            setTimeout(() => setupWebhookWithRetry(3, 10000), 120000);
          }
        }
      }
    };
    
    // Don't await — let the server start while webhook setup retries in background
    setupWebhookWithRetry();
  }

  // Graceful shutdown
  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
  } catch (err) {
    console.error("[Telegram] Fatal error in startTelegramBot:", err);
  } finally {
    isStarting = false;
  }
};

/**
 * Handle incoming webhook updates from Express/Vercel
 */
export const handleTelegramWebhook = async (update: any): Promise<void> => {
  if (!botInstance) {
    console.error("[Telegram] Webhook received but bot instance not initialized");
    return;
  }
  try {
    await botInstance.handleUpdate(update);
  } catch (err) {
    console.error("[Telegram] Webhook processing error:", err);
  }
};

let dynamicWebhookUrl = "";
let isSettingWebhook = false;
export const setupDynamicWebhook = async (publicUrl: string) => {
  if (!botInstance || isSettingWebhook) return;
  const webhookUrl = `${publicUrl}/api/telegram/webhook`;
  if (dynamicWebhookUrl === webhookUrl) return; // already set
  
  isSettingWebhook = true;
  try {
    const currentWebhook = await botInstance.telegram.getWebhookInfo();
    if (currentWebhook && currentWebhook.url === webhookUrl) {
      dynamicWebhookUrl = webhookUrl;
      isSettingWebhook = false;
      // console.log(`[Telegram] Webhook already correctly set to: ${webhookUrl}`);
      return;
    }

    // console.log(`[Telegram] Setting webhook to: ${webhookUrl}`);
    await botInstance.telegram.setWebhook(webhookUrl, { drop_pending_updates: false });
    
    dynamicWebhookUrl = webhookUrl;
    // console.log(`[Telegram] ✅ Webhook dynamically set to: ${webhookUrl}`);
  } catch (err: any) {
    console.error("[Telegram] Error setting dynamic webhook:", err.message || err);
  } finally {
    isSettingWebhook = false;
  }
};
