
import { GoogleGenAI, Type, FunctionDeclaration } from "@google/genai";
import { Account, Budget, Transaction, RecurringTransaction, ChatMessage, Category, MonthlyReport, AppLanguage } from "../types";
import { financeService } from "./financeService";
import { adminApiService } from "./adminApiService";
import { FINANCE_TOOLS, buildSystemInstruction } from "./ai-config";

const DEFAULT_MODEL = 'gemini-2.5-flash';
const FAST_MODEL = 'gemini-2.5-flash';

// Circuit breaker state to avoid waiting for timeouts on APIs that just hit rate limits.
const apiHealthState = {
  gemini: { exhaustedUntil: 0 },
  groq: { exhaustedUntil: 0 },
  openRouter: { exhaustedUntil: 0 },
  cohere: { exhaustedUntil: 0 },
  legacyBackup: { exhaustedUntil: 0 }
};
const EXHAUSTION_TIMEOUT = 60000; // 1 minute cooldown

async function retryWithBackoff<T>(fn: () => Promise<T>, maxRetries = 2, baseDelay = 1000): Promise<T> {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      return await fn();
    } catch (err: any) {
      const errStr = String(err?.message || err).toLowerCase();
      // Only retry on rate limits or transient network errors
      const isTransient = errStr.includes('429') || errStr.includes('quota') || errStr.includes('fetch') || errStr.includes('network') || errStr.includes('timeout');
      
      if (!isTransient || attempt === maxRetries - 1) {
        throw err;
      }
      
      const delay = baseDelay * Math.pow(2, attempt);
      console.warn(`[API] Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms...`);
      await new Promise(res => setTimeout(res, delay));
      attempt++;
    }
  }
  throw new Error("Retry failed");
}

class SimpleCache {
  private readonly maxSize = 30;
  private readonly ttl = 1000 * 60 * 60 * 12; // 12 hours TTL to save cost

  private getCacheKey(key: string) { return `direkapin_ai_cache_${key}`; }

  get(key: string) {
    const raw = localStorage.getItem(this.getCacheKey(key));
    if (!raw) return null;
    try {
      const item = JSON.parse(raw);
      if (Date.now() - item.timestamp > this.ttl) {
        localStorage.removeItem(this.getCacheKey(key));
        return null;
      }
      return item.value;
    } catch {
      return null;
    }
  }

  set(key: string, value: any) {
    try {
      // Enforce max size by checking all cache keys
      const keys = Object.keys(localStorage).filter(k => k.startsWith('direkapin_ai_cache_'));
      if (keys.length >= this.maxSize) {
        // Remove oldest
        let oldestKey = keys[0];
        let oldestTime = Infinity;
        keys.forEach(k => {
          try {
            const item = JSON.parse(localStorage.getItem(k) || '{}');
            if (item.timestamp && item.timestamp < oldestTime) {
              oldestTime = item.timestamp;
              oldestKey = k;
            }
          } catch {}
        });
        localStorage.removeItem(oldestKey);
      }
      localStorage.setItem(this.getCacheKey(key), JSON.stringify({ value, timestamp: Date.now() }));
    } catch { /* ignore if localStorage fails or is full */ }
  }
}

const aiCache = new SimpleCache();

export const geminiService = {
  async callBackupAPI(settings: any, contents: any[], systemInstruction: string, tools?: FunctionDeclaration[]) {
    const openaiTools = tools?.map(t => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: {
          type: "object",
          properties: t.parameters.properties,
          required: t.parameters.required
        }
      }
    }));

    const messages = [
      { role: 'system', content: systemInstruction },
      ...contents.map(c => ({
        role: c.role === 'model' ? 'assistant' : 'user',
        content: c.parts[0].text
      }))
    ];

    try {
      const res = await fetch(settings.backupApiUrl || 'https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${settings.backupApiKey}`,
          'X-Title': 'direkapin-omni-brain'
        },
        body: JSON.stringify({
          model: settings.backupModel,
          messages,
          tools: openaiTools,
          tool_choice: 'auto',
          temperature: 0.1
        })
      });

      if (!res.ok) throw new Error(`Backup API Error: ${res.status}`);

      const data = await res.json();
      const message = data.choices[0].message;
      
      let functionCalls = undefined;
      if (message.tool_calls) {
        functionCalls = message.tool_calls.map((tc: any) => ({
          name: tc.function.name,
          args: JSON.parse(tc.function.arguments),
          id: tc.id
        }));
      }

      return { text: message.content || "", functionCalls };
    } catch (err) {
      console.error("Backup API critical failure:", err);
      throw err;
    }
  },

  // Cache for the server-provided API key (fetched once per session)
  _cachedServerGeminiKey: null as string | null,

  async executeWithFallback(params: { contents: any[], systemInstruction: string, tools?: FunctionDeclaration[], modelOverride?: string }): Promise<{ result: any, isBackup: boolean }> {
    const settings = await financeService.getSettings();
    
    // Determine user tier and get admin-managed API keys for that tier
    const userTier = settings.subscriptionTier === 'pro' ? 'paid' : 'free';
    const tierKeys = await adminApiService.getApiKeysForTier(userTier);
    
    // Gemini key: from admin config, then env var fallback, then proxy fallback
    let geminiKey = tierKeys.geminiApiKey || "backend";
    
    // console.log(`[Waterfall API] User tier: ${userTier}, Gemini key: ${geminiKey ? 'HAS_KEY' : 'EMPTY'}`);
    const groqKey = tierKeys.groqApiKey || "";
    const openRouterKey = tierKeys.openRouterApiKey || "";
    const cohereKey = tierKeys.cohereApiKey || "";
    
    // Check if the request contains any images
    const hasVision = params.contents.some(c => c.parts.some((p: any) => p.inlineData));

    // Prepare OpenAI compatible tools format
    const openaiTools = params.tools?.map(t => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: {
          type: "object",
          properties: t.parameters.properties,
          required: t.parameters.required
        }
      }
    }));

    // Convert Gemini parts to OpenAI multimodal format
    const messages = [
      { role: 'system', content: params.systemInstruction },
      ...params.contents.map(c => {
        const parts = c.parts.map((p: any) => {
          if (p.text) return { type: 'text', text: p.text };
          if (p.inlineData) {
            return {
              type: 'image_url',
              image_url: {
                url: `data:${p.inlineData.mimeType};base64,${p.inlineData.data}`
              }
            };
          }
          return null;
        }).filter(Boolean);

        return {
          role: c.role === 'model' ? 'assistant' : 'user',
          content: (parts.length === 1 && parts[0].type === 'text') ? parts[0].text : parts
        };
      })
    ];

    let lastError: any = null;

    // Helper for OpenAI Compatible Fetch
    const executeOpenAIFetch = async (url: string, apiKey: string, model: string, providerName: string) => {
      const requestBody: any = {
        model,
        messages,
        temperature: 0.1
      };
      
      if (openaiTools && openaiTools.length > 0) {
        requestBody.tools = openaiTools;
        requestBody.tool_choice = 'auto';
      }

      // console.log(`[Waterfall API] Mencoba memanggil ${providerName}...`);
      const res = await retryWithBackoff(() => fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'X-Title': 'direkapin-omni-brain' // OpenRouter specific, ignored by others
        },
        body: JSON.stringify(requestBody)
      }), 2, 1000);

      if (!res.ok) {
        throw new Error(`(HTTP ${res.status}) ${providerName} gagal.`);
      }

      const data = await res.json();
      const message = data.choices[0].message;
      
      let functionCalls = undefined;
      if (message.tool_calls) {
        functionCalls = message.tool_calls.map((tc: any) => ({
          name: tc.function.name,
          args: typeof tc.function.arguments === 'string' ? JSON.parse(tc.function.arguments) : tc.function.arguments,
          id: tc.id
        }));
      }

      // console.log(`[Waterfall API] Sukses menggunakan ${providerName}!`);
      return { text: message.content || "", functionCalls };
    };

    // 1. GEMINI (PRIORITAS UTAMA)
    if (geminiKey && apiHealthState.gemini.exhaustedUntil < Date.now()) {
      try {
        // console.log(`[Waterfall API] Mencoba memanggil Gemini API...`);
        
        let baseUrlUrl: string | undefined = undefined;
        let proxyHasKey = false;
        
        if (geminiKey === "backend") {
          baseUrlUrl = window.location.origin;
          try {
             const hasKeyRes = await fetch('/api/ai/has-server-key');
             const hasKeyData = await hasKeyRes.json();
             proxyHasKey = !!hasKeyData.hasKey;
             if (!proxyHasKey) {
               throw new Error("API Key belum disetting. Silakan masuk ke Pengaturan untuk memasukkan API Key.");
             }
          } catch (e: any) {
             if (e.message.includes("belum disetting")) throw e;
             console.warn("Could not check local proxy:", e);
             throw new Error("Koneksi ke backend gagal. Silakan masukkan API Key secara manual di Pengaturan.");
          }
        }

        const ai = new GoogleGenAI({ 
          apiKey: geminiKey,
          httpOptions: { baseUrl: baseUrlUrl }
        });
        
        let selectedModel = tierKeys.geminiModel || params.modelOverride || DEFAULT_MODEL;
        const response = await retryWithBackoff(() => ai.models.generateContent({
          model: selectedModel,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            tools: params.tools ? [{ functionDeclarations: params.tools }] : undefined,
            temperature: 0.1
          }
        }), 2, 1000);
        
        let responseText = "";
        let functionCalls: any[] | undefined = undefined;
        try { responseText = response.text || ""; } catch (e) { /* model might only return function call */ }
        try { functionCalls = response.functionCalls; } catch (e) { /* handle potential getter errors */ }
        
        if (responseText || (functionCalls && functionCalls.length > 0)) {
           // console.log(`[Waterfall API] Sukses menggunakan Gemini API!`);
           return { result: { text: responseText, functionCalls: functionCalls }, isBackup: false };
        } else {
           throw new Error("(Empty Response) Gemini gagal merespons dengan benar.");
        }
      } catch (err: any) {
        lastError = err.message || 'Error on Gemini';
        console.warn(`[Waterfall API] Gemini API gagal: ${lastError}. Beralih ke fallback.`);
        if (lastError.includes('429') || lastError.toLowerCase().includes('quota') || lastError.toLowerCase().includes('limit')) {
           apiHealthState.gemini.exhaustedUntil = Date.now() + EXHAUSTION_TIMEOUT;
        }
      }
    } else if (geminiKey) {
       console.warn(`[Waterfall API] Skip Gemini API (Circuit Breaker: Limit/Quota exceeded recently).`);
    } else {
      console.warn(`[Waterfall API] Gemini API Key tidak ditemukan. Beralih ke fallback.`);
    }

    // 2. GROQ (FALLBACK 1)
    if (groqKey) {
      const preferredGroqModel = tierKeys.groqModel || 'llama3-70b-8192';
      
      let groqFallbackModels: string[] = [];
      if (hasVision) {
        // Models with vision capabilities
        groqFallbackModels = [
          'llama-3.2-90b-vision-preview',
          'llama-3.2-11b-vision-preview'
        ];
        // console.log(`[Waterfall API] Model Vision terdeteksi, menggunakan fallback model vision Groq.`);
      } else {
        // Text-only capable models
        groqFallbackModels = [
          'llama-3.3-70b-versatile',
          'llama-3.1-8b-instant',
          'mixtral-8x7b-32768',
          'gemma2-9b-it',
          'llama3-70b-8192',
          'llama3-8b-8192'
        ];
      }
      
      const groqModelsToTry = hasVision 
        ? groqFallbackModels // If it's a vision task, ignore the preferred text model
        : [preferredGroqModel, ...groqFallbackModels.filter(m => m !== preferredGroqModel)];

      for (const groqModel of groqModelsToTry) {
        if (apiHealthState.groq.exhaustedUntil >= Date.now()) {
          console.warn(`[Waterfall API] Skip Groq API (Circuit Breaker: Limit/Quota exceeded recently).`);
          break;
        }
        try {
          // console.log(`[Waterfall API] Mencoba memanggil Groq API dengan model: ${groqModel}...`);
          const result = await executeOpenAIFetch(
            'https://api.groq.com/openai/v1/chat/completions',
            groqKey,
            groqModel,
            'Groq API'
          );
          return { result, isBackup: true };
        } catch (err: any) {
          lastError = err.message || 'Error on Groq';
          console.warn(`[Waterfall API] Groq API (${groqModel}) gagal: ${lastError}. Mencoba model Groq lainnya jika ada...`);
          if (lastError.includes('429') || lastError.toLowerCase().includes('quota') || lastError.toLowerCase().includes('limit')) {
            apiHealthState.groq.exhaustedUntil = Date.now() + EXHAUSTION_TIMEOUT;
            break;
          }
        }
      }
      console.warn(`[Waterfall API] Semua model Groq gagal. Beralih ke fallback selanjutnya (OpenRouter).`);
    }

    // 3. OPENROUTER (FALLBACK 2)
    if (openRouterKey) {
      const preferredOrModel = tierKeys.openRouterModel || 'google/gemini-2.5-flash';
      
      let orFallbackModels: string[] = [];
      if (hasVision) {
        orFallbackModels = [
          'google/gemini-2.5-flash',
          'qwen/qwen-vl-plus:free',
          'meta-llama/llama-3.2-90b-vision-instruct:free'
        ];
        // console.log(`[Waterfall API] Model Vision terdeteksi, menggunakan fallback model vision OpenRouter.`);
      } else {
        orFallbackModels = [
          'google/gemini-2.5-flash',
          'meta-llama/llama-3.3-70b-instruct:free',
          'mistralai/mistral-nemo:free',
          'deepseek/deepseek-chat:free'
        ];
      }
      
      const orModelsToTry = hasVision
        ? (orFallbackModels.includes(preferredOrModel) ? [preferredOrModel, ...orFallbackModels.filter(m => m !== preferredOrModel)] : orFallbackModels)
        : [preferredOrModel, ...orFallbackModels.filter(m => m !== preferredOrModel)];
        
      for (const orModel of orModelsToTry) {
        if (apiHealthState.openRouter.exhaustedUntil >= Date.now()) {
          console.warn(`[Waterfall API] Skip OpenRouter API (Circuit Breaker: Limit/Quota exceeded recently).`);
          break;
        }
        try {
          // console.log(`[Waterfall API] Mencoba memanggil OpenRouter API dengan model: ${orModel}...`);
          const result = await executeOpenAIFetch(
            'https://openrouter.ai/api/v1/chat/completions',
            openRouterKey,
            orModel,
            'OpenRouter API'
          );
          return { result, isBackup: true };
        } catch (err: any) {
          lastError = err.message || 'Error on OpenRouter';
          console.warn(`[Waterfall API] OpenRouter API (${orModel}) gagal: ${lastError}. Mencoba model OpenRouter lainnya jika ada...`);
          if (lastError.includes('429') || lastError.toLowerCase().includes('quota') || lastError.toLowerCase().includes('limit')) {
            apiHealthState.openRouter.exhaustedUntil = Date.now() + EXHAUSTION_TIMEOUT;
            break;
          }
        }
      }
      console.warn(`[Waterfall API] Semua model OpenRouter gagal. Beralih ke fallback selanjutnya (Cohere).`);
    }

    // 4. COHERE (FALLBACK TERAKHIR)
    if (cohereKey && apiHealthState.cohere.exhaustedUntil < Date.now()) {
      // Cohere supports an OpenAI compatible endpoint experimentally, but let's safely default to Command R format
      // Note: Because user requires uniform fetch structure, we will use Cohere's /v1/chat endpoint structure.
      try {
        if (hasVision) {
           // console.log(`[Waterfall API] Peringatan: Cohere API tidak mendukung Vision, mencoba mengirimkan teks saja.`);
        }
        // console.log(`[Waterfall API] Mencoba memanggil Cohere API...`);
        
        const cohereMessages = params.contents.map(c => ({
          role: c.role === 'model' ? 'CHATBOT' : 'USER',
          message: c.parts.find((p: any) => p.text)?.text || "[Memiliki Lampiran Gambar - Teks tidak tersedia]"
        }));

        const res = await fetch('https://api.cohere.ai/v1/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${cohereKey}`
          },
          body: JSON.stringify({
            model: tierKeys.cohereModel || 'command-r',
            message: cohereMessages[cohereMessages.length - 1].message,
            chat_history: cohereMessages.slice(0, -1),
            preamble: params.systemInstruction,
            temperature: 0.1
          })
        });

        if (!res.ok) {
           throw new Error(`(HTTP ${res.status}) Cohere gagal.`);
        }

        const data = await res.json();
        
        // console.log(`[Waterfall API] Sukses menggunakan Cohere API!`);
        // Note: Cohere tools parsing is complex in their native API, so we might lose function calls on Cohere
        // But we will return the text to ensure the UI gets an answer.
        return { result: { text: data.text || "", functionCalls: undefined }, isBackup: true };
      } catch (err: any) {
        lastError = err.message || 'Error on Cohere';
        console.warn(`[Waterfall API] Cohere API gagal: ${lastError}.`);
        if (lastError.includes('429') || lastError.toLowerCase().includes('quota') || lastError.toLowerCase().includes('limit')) {
           apiHealthState.cohere.exhaustedUntil = Date.now() + EXHAUSTION_TIMEOUT;
        }
      }
    } else if (cohereKey) {
       console.warn(`[Waterfall API] Skip Cohere API (Circuit Breaker: Limit/Quota exceeded recently).`);
    }

    throw new Error(`Semua API (Gemini, Groq, OpenRouter, Cohere) gagal merespons. Error terakhir: ${lastError}`);
  },

  async chatWithAgent(
    text: string, 
    accounts: Account[], 
    categories: Category[], 
    history: ChatMessage[] = [], 
    language: 'id' | 'en' = 'id', 
    attachment?: string, 
    mimeType?: string,
    subscriptionTier: 'free' | 'pro' = 'free',
    usageCounts?: { ai: number, ocr: number }
  ): Promise<{ text: string, functionCalls?: any[], isBackup: boolean }> {
    const accountContext = accounts.map(a => `- ${a.name} (ID: ${a.id}, Tipe: ${a.type}, Saldo: ${a.balance})`).join('\n');
    const categoryList = categories.map(c => `- ${c.name} (${c.type})`).join('\n');
    
    const quotaContext = subscriptionTier === 'free' && usageCounts ? `
    --- USER SUBSCRIPTION & QUOTA ---
    Tier: FREE
    Remaining AI Chat: ${Math.max(0, 10 - usageCounts.ai)}/10 today.
    Remaining OCR/Document Upload: ${Math.max(0, 2 - usageCounts.ocr)}/2 today.
    
    IMPORTANT: Since the user is on the FREE tier, you MUST:
    1. Occasionally mention their remaining quota in a friendly way.
    2. Persuasively invite them to upgrade to PRO.
    3. Explain PRO benefits: Unlimited AI, Unlimited OCR, Pro Accounting Reports, Google Sheets Integration, Custom Themes, and more.
    4. Be helpful but remind them that PRO users get even deeper insights.
    ` : `
    --- USER SUBSCRIPTION ---
    Tier: PRO (Unlimited Access)
    User has full access to all features. Be extra helpful and professional.
    `;
    // Fetch Memory
    const memory = await financeService.getUserMemory();
    const memoryContext = memory ? `
    --- USER LONG-TERM MEMORY ---
    Personality: ${memory.memory_data.personality || 'Unknown'}
    Habits: ${memory.memory_data.habits.join(', ') || 'None recorded'}
    Notes: ${memory.memory_data.important_notes?.join(', ') || 'None'}
    ` : '';

    const now = new Date();
    const dateString = now.toLocaleDateString(language === 'id' ? 'id-ID' : 'en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const timeString = now.toLocaleTimeString(language === 'id' ? 'id-ID' : 'en-US', { hour: '2-digit', minute: '2-digit' });

    const systemInstruction = buildSystemInstruction({
      userName: "User",
      language,
      dateString,
      timeString,
      quotaContext,
      memoryContext,
      accountContext,
      categoryList
    });

    const contents = history.slice(-10).map(m => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] }));
    
    const userParts: any[] = [{ text: text || "Analisis lampiran ini." }];
    if (attachment && mimeType) {
      userParts.push({
        inlineData: {
          data: attachment,
          mimeType: mimeType
        }
      });
    }
    
    contents.push({ role: 'user', parts: userParts });

    const { result, isBackup } = await this.executeWithFallback({
      contents,
      systemInstruction,
      tools: FINANCE_TOOLS
    });

    return { ...result, isBackup };
  },

  async generateEnrichedReport(report: MonthlyReport, language: AppLanguage = 'id'): Promise<Partial<MonthlyReport>> {
    const prompt = language === 'en'
      ? `As a Senior Financial Advisor, analyze this report and provide a JSON response with:
         1. "insights": A deep, witty analysis of spending patterns and financial health (2-3 sentences).
         2. "tips": 3 specific, actionable financial tips.
         3. "recurringPatterns": List of recurring spending patterns identified.
         4. "investmentAdvice": 2 personalized investment suggestions based on the user's current balance and health score.
         
         REPORT DATA:
         ${JSON.stringify({
           summary: {
             totalIncome: report.summary.totalIncome,
             totalExpenses: report.summary.totalExpenses,
             balance: report.summary.balance,
             categoryBreakdown: report.summary.categoryBreakdown
           },
           healthScore: report.healthScore,
           topExpense: report.topExpense,
           dailyAverageExpense: report.dailyAverageExpense,
           weeklyAverageExpense: report.weeklyAverageExpense
         })}
         
         RESPONSE FORMAT (JSON ONLY):
         {
           "insights": "string",
           "tips": ["string", "string", "string"],
           "recurringPatterns": ["string"],
           "investmentAdvice": ["string"]
         }`
      : `Sebagai Penasihat Keuangan Senior, analisis laporan ini dan berikan respons JSON berisi:
         1. "insights": Analisis mendalam dan cerdas tentang pola pengeluaran dan kesehatan finansial (2-3 kalimat).
         2. "tips": 3 tips keuangan spesifik yang bisa langsung dilakukan.
         3. "recurringPatterns": Daftar pola pengeluaran berulang yang teridentifikasi.
         4. "investmentAdvice": 2 saran investasi personal berdasarkan saldo saat ini dan skor kesehatan.
         
         DATA LAPORAN:
         ${JSON.stringify({
           summary: {
             totalIncome: report.summary.totalIncome,
             totalExpenses: report.summary.totalExpenses,
             balance: report.summary.balance,
             categoryBreakdown: report.summary.categoryBreakdown
           },
           healthScore: report.healthScore,
           topExpense: report.topExpense,
           dailyAverageExpense: report.dailyAverageExpense,
           weeklyAverageExpense: report.weeklyAverageExpense
         })}
         
         FORMAT RESPONS (JSON SAJA):
         {
           "insights": "string",
           "tips": ["string", "string", "string"],
           "recurringPatterns": ["string"],
           "investmentAdvice": ["string"]
         }`;

    const cacheKey = `enrichedReport_${language}_${report.summary.balance}_${report.healthScore}_${report.summary.totalIncome}_${report.summary.totalExpenses}`;
    const cached = aiCache.get(cacheKey);
    if (cached) {
      // console.log("Returning cached enriched report");
      return cached;
    }

    try {
      const { result } = await this.executeWithFallback({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        systemInstruction: language === 'en' ? "You are a Senior Financial Advisor. Reply in JSON only." : "Anda adalah Penasihat Keuangan Senior. Balas dalam JSON saja."
      });

      const text = result.text || "{}";
      let data: any = {};
      try {
        const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/);
        const jsonStr = jsonMatch ? jsonMatch[1] : text.replace(/```json/g, '').replace(/```/g, '').trim();
        data = JSON.parse(jsonStr);
      } catch (e) {
        data = JSON.parse(text);
      }
      
      aiCache.set(cacheKey, data);
      return data;
    } catch (err) {
      console.error("Enrichment failed:", err);
      return {};
    }
  },

  async fetchAvailableModels(provider: string, apiKey: string, baseUrl?: string): Promise<string[]> {
    try {
      const response = await fetch('/api/ai/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey, baseUrl })
      });
      if (!response.ok) {
        const textData = await response.text();
        let errData;
        try {
          errData = JSON.parse(textData);
        } catch (e) {
          throw new Error(`Server returned non-JSON response (Status: ${response.status}). Is the Backend URL correct and running?`);
        }
        throw new Error(errData.error || `HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.models || [];
    } catch (err: any) {
      console.error(`Error fetching models for ${provider}:`, err);
      throw err; // throw so frontend can show specific error
    }
  },

  async testConnection(provider: string, apiKey: string, model: string, url?: string): Promise<boolean> {
    try {
      let finalKey = apiKey;
      if (provider === 'gemini' && !finalKey) {
        finalKey = import.meta.env.VITE_GEMINI_API_KEY || "";
      }
      const response = await fetch('/api/ai/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, apiKey: finalKey, model, url })
      });
      const textData = await response.text();
      let data;
      try {
        data = JSON.parse(textData);
      } catch (e) {
        throw new Error(`Server returned non-JSON response (Status: ${response.status}). Is the Backend URL correct and running?`);
      }
      
      if (!response.ok || !data.success) {
        throw new Error(data.error || `Failed or invalid keys`);
      }
      return true;
    } catch (err: any) {
      console.error(`Error testing connection for ${provider}:`, err);
      throw err;
    }
  },

  async generateWelcomeInsight(userName: string, transactions: Transaction[], accounts: Account[], language: 'id' | 'en' = 'id'): Promise<string> {
    const assets = accounts.filter(a => a.type !== 'liability').reduce((s, a) => s + Number(a.balance), 0);
    const cacheKey = `welcome_${userName}_${language}_${assets}`;
    const cached = aiCache.get(cacheKey);
    if (cached) return cached;

    const systemInstruction = language === 'en' 
      ? `Greet ${userName}. You are Omni-Brain, a smart and friendly financial companion. Net worth: ${assets}. Give a warm, natural greeting and one quick, helpful insight. Keep it short and conversational. Speak in English.`
      : `Sapa ${userName}. Kamu adalah Omni-Brain, teman finansial yang pinter dan asik. Kekayaan bersih: ${assets}. Beri sapaan yang hangat, natural, dan satu insight singkat yang bermanfaat. Jangan kaku, gunakan bahasa yang enak didengar. Berbicaralah dalam Bahasa Indonesia.`;
    try {
      const { result } = await this.executeWithFallback({
        contents: [{ role: 'user', parts: [{ text: language === 'en' ? "Request greeting." : "Minta sapaan." }] }],
        systemInstruction,
        modelOverride: FAST_MODEL
      });
      aiCache.set(cacheKey, result.text);
      return result.text;
    } catch (err) { 
      return language === 'en' 
        ? `Hello ${userName}! Ready to manage your finances today?`
        : `Halo ${userName}! Siap mengelola keuanganmu hari ini?`; 
    }
  },

  async generateUserPersonality(transactions: Transaction[], accounts: Account[], messages: ChatMessage[], currentPersonality: string, language: 'id' | 'en' = 'id'): Promise<string> {
    const recentTransactions = transactions.slice(0, 20).map(t => `- ${t.date}: ${t.description} (${t.amount}) [${t.category}]`).join('\n');
    const accountContext = accounts.map(a => `- ${a.name}: ${a.balance}`).join('\n');
    const recentMessages = messages.slice(-10).filter(m => m.role === 'user').map(m => `- ${m.content}`).join('\n');
    
    // Cache the personality based on the content of the data. 
    // If they haven't made a new transaction or chatted, it shouldn't generate.
    let hashStr = 0;
    const combinedStr = recentTransactions + accountContext + recentMessages;
    for (let i = 0; i < combinedStr.length; i++) hashStr = Math.imul(31, hashStr) + combinedStr.charCodeAt(i) | 0;
    const cacheKey = `personality_${hashStr}_${language}`;
    
    const cached = aiCache.get(cacheKey);
    if (cached) return cached;

    const systemInstruction = `
    You are a financial psychologist. Based on the user's recent transactions, account balances, and their way of speaking (messages), generate a unique, witty, and dynamic "Financial Identity" for the user.
    The identity should be a short phrase (max 15 words) that reflects their current spending habits, financial state, or personality.
    Be creative, funny, and use modern, natural language. Avoid boring or generic phrases.
    Example: "The Coffee-Fueled Budget Ninja", "Sultan Saldo yang Lagi Diet Belanja", "Master of Micro-Savings", "Emergency Fund Architect".
    Current Personality: ${currentPersonality}
    
    Recent Transactions:
    ${recentTransactions}
    
    Account Balances:
    ${accountContext}

    Recent User Messages (to understand their vibe):
    ${recentMessages}
    
    Output ONLY the phrase, no explanation. Speak in the user's preferred language: ${language === 'id' ? 'Indonesian' : 'English'}.
    `;

    try {
      const { result } = await this.executeWithFallback({
        contents: [{ role: 'user', parts: [{ text: language === 'en' ? "Generate my financial identity." : "Buat identitas finansial saya." }] }],
        systemInstruction,
        modelOverride: FAST_MODEL
      });
      const res = result.text.trim().replace(/^"|"$/g, '');
      aiCache.set(cacheKey, res);
      return res;
    } catch (err) {
      console.error("Failed to generate personality:", err);
      return currentPersonality;
    }
  }
};
