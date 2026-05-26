
import { GoogleGenAI, Modality, Type, FunctionDeclaration } from '@google/genai';

import * as React from 'react';
const { useEffect, useRef, useState } = React;
import { Account, Budget, RecurringTransaction, Transaction } from '../types';
import { financeService } from '../services/financeService';

interface LiveVoiceSessionProps {
  accounts: Account[];
  categories: string[];
  language: 'id' | 'en';
  sessionTransactions?: Transaction[];
  formatCurrency: (val: number) => string;
  onClose: () => void;
  onExecuteAiIntent: (name: string, args: any) => Promise<string>;
  onLogMessage?: (role: 'user' | 'assistant', text: string) => Promise<void>;
  iconPrefix?: string;
  currentTool?: string | null;
}

const LiveVoiceSession: React.FC<LiveVoiceSessionProps> = ({ 
  accounts: initialAccounts, 
  categories,
  language,
  sessionTransactions = [],
  formatCurrency,
  onClose, 
  onExecuteAiIntent,
  onLogMessage,
  iconPrefix = 'fa-solid',
  currentTool
}) => {
  const [isConnecting, setIsConnecting] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<{msg: string, type: 'success' | 'info'} | null>(null);
  const [aiTranscript, setAiTranscript] = useState<string | null>(null);
  const [userTranscript, setUserTranscript] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [volume, setVolume] = useState(0);
  
  const inAudioContextRef = useRef<AudioContext | null>(null);
  const outAudioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const visualizerRef = useRef<HTMLDivElement>(null);
  const scriptProcessorRef = useRef<any>(null);
  const lastLoggedTranscriptRef = useRef<string | null>(null);
  const currentAiResponseRef = useRef<string>("");
  const sessionActionsRef = useRef<string[]>([]);
  const liveSessionRef = useRef<any>(null);

  const handleCloseSession = async () => {
    if (onLogMessage && sessionActionsRef.current.length > 0) {
      let summaryText = language === 'en' 
        ? "🎙️ **Voice Session Summary:** " 
        : "🎙️ **Ringkasan Sesi Suara:** ";
      
      const actionCount = sessionActionsRef.current.length;
      summaryText += language === 'en' 
        ? `Processed ${actionCount} transaction action${actionCount > 1 ? 's' : ''}.\n\n` 
        : `Telah memproses ${actionCount} tindakan transaksi.\n\n`;
        
      summaryText += sessionActionsRef.current.map(a => `• ${a}`).join('\n');
      await onLogMessage('assistant', summaryText).catch(e => console.error("Error logging summary:", e));
    }
    
    // Stop streams before closing
    if (scriptProcessorRef.current) {
        if (typeof (scriptProcessorRef.current as any).disconnect === 'function') {
            (scriptProcessorRef.current as any).disconnect();
        }
        if ((scriptProcessorRef.current as any).port) {
            (scriptProcessorRef.current as any).port.close();
        }
        scriptProcessorRef.current = null;
    }
    streamRef.current?.getTracks().forEach(t => t.stop());
    if (inAudioContextRef.current?.state !== 'closed') inAudioContextRef.current?.close();
    if (outAudioContextRef.current?.state !== 'closed') outAudioContextRef.current?.close();

    if (liveSessionRef.current) {
        try {
            liveSessionRef.current.close();
        } catch (e) {
            console.error("Failed to close AI session cleanly:", e);
        }
        liveSessionRef.current = null;
    }
    
    onClose();
  };

  const encode = (bytes: Uint8Array) => {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  };

  const decode = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = binaryString.charCodeAt(i);
    return bytes;
  };

  const decodeAudioData = async (data: Uint8Array, ctx: AudioContext, sampleRate: number, numChannels: number) => {
    // Ensure the buffer is aligned for Int16Array (2 bytes per element)
    const bufferToUse = data.buffer.byteLength % 2 === 0 ? data.buffer : data.buffer.slice(0, data.buffer.byteLength - 1);
    const dataInt16 = new Int16Array(bufferToUse);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
    return buffer;
  };

  const createBlob = (data: Float32Array) => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      const s = Math.max(-1, Math.min(1, data[i]));
      int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }
    return encode(new Uint8Array(int16.buffer));
  };

  const tools: FunctionDeclaration[] = [
    {
      name: 'getTransactions',
      description: language === 'en' ? 'Get recent financial transactions. Use this first before trying to edit or delete existing transactions.' : 'Melihat riwayat transaksi keuangan terakhir. Wajib gunakan ini sebelum mengedit atau menghapus transaksi berjalan.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          limit: { type: Type.NUMBER },
          category: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['income', 'expense', 'transfer'] }
        }
      }
    },
    {
      name: 'recordTransaction',
      description: language === 'en' ? 'Record expense, income, or transfer between accounts.' : 'Mencatat pengeluaran, pemasukan, atau transfer antar akun.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          category: { type: Type.STRING },
          description: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['expense', 'income', 'transfer'] },
          accountId: { type: Type.STRING },
          targetAccountId: { type: Type.STRING },
          date: { type: Type.STRING }
        },
        required: ['amount', 'category', 'description', 'type', 'accountId'],
      },
    },
    {
      name: 'manageTransaction',
      description: language === 'en' ? 'Edit or delete an existing transaction. Use this to correct wrong amounts or delete mistaken inputs.' : 'Mengedit atau menghapus transaksi yang sudah ada. Gunakan ini jika ingin mengoreksi nominal atau menghapus salah catat.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING, enum: ['edit', 'delete'] },
          id: { type: Type.STRING },
          amount: { type: Type.NUMBER },
          category: { type: Type.STRING },
          description: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['expense', 'income', 'transfer'] },
          accountId: { type: Type.STRING },
          date: { type: Type.STRING }
        },
        required: ['action', 'id']
      }
    },
    {
      name: 'setRecurring',
      description: language === 'en' ? 'Schedule recurring transactions (Netflix, installments, etc).' : 'Menjadwalkan transaksi rutin (Netflix, cicilan, dsb).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          description: { type: Type.STRING },
          amount: { type: Type.NUMBER },
          frequency: { type: Type.STRING, enum: ['daily', 'weekly', 'monthly', 'yearly'] },
          type: { type: Type.STRING, enum: ['income', 'expense', 'transfer'] },
          category: { type: Type.STRING },
          accountId: { type: Type.STRING },
          targetAccountId: { type: Type.STRING },
          dayOfMonth: { type: Type.NUMBER },
          dayOfWeek: { type: Type.NUMBER }
        },
        required: ['description', 'amount', 'frequency', 'accountId']
      }
    },
    {
      name: 'manageAccount',
      description: language === 'en' ? 'Manage financial accounts (add, edit balance, or delete).' : 'Mengelola akun keuangan (tambah, edit saldo, atau hapus).',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING, enum: ['add', 'edit', 'delete'] },
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['cash', 'bank', 'ewallet', 'savings', 'investment', 'liability'] },
          balance: { type: Type.NUMBER }
        },
        required: ['action']
      }
    },
    {
      name: 'manageCategory',
      description: language === 'en' ? 'Manage transaction categories.' : 'Mengelola kategori transaksi.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING, enum: ['add', 'delete'] },
          name: { type: Type.STRING },
          type: { type: Type.STRING, enum: ['income', 'expense'] }
        },
        required: ['action', 'name']
      }
    },
    {
      name: 'setBudget',
      description: language === 'en' ? 'Set monthly budget for a category.' : 'Mengatur anggaran bulanan untuk kategori.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          limit: { type: Type.NUMBER }
        },
        required: ['category', 'limit']
      }
    },
    {
      name: 'updateProfile',
      description: language === 'en' ? 'Change the user nickname in the system.' : 'Mengubah nama panggilan user di sistem.',
      parameters: {
        type: Type.OBJECT,
        properties: { name: { type: Type.STRING } },
        required: ['name']
      }
    },
    {
      name: 'updateUserMemory',
      description: language === 'en' ? 'Update long-term memory about user personality or habits.' : 'Memperbarui memori jangka panjang tentang kepribadian atau kebiasaan user.',
      parameters: {
        type: Type.OBJECT,
        properties: {
          personality: { type: Type.STRING },
          addHabit: { type: Type.STRING },
          addNote: { type: Type.STRING }
        }
      }
    }
  ];



  useEffect(() => {
    let nextStartTime = 0;
    let isComponentMounted = true;
    
    
    const setupSession = async () => {
      try {
        const inCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
        const outCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        inAudioContextRef.current = inCtx;
        outAudioContextRef.current = outCtx;

        const memory = await financeService.getUserMemory();
        const memoryContext = memory ? `
        --- USER MEMORY ---
        Personality: ${memory.memory_data.personality || 'Unknown'}
        Habits: ${memory.memory_data.habits.join(', ')}
        Notes: ${memory.memory_data.important_notes?.join(', ')}
        ` : '';

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!isComponentMounted) return;
        streamRef.current = stream;

        // Fix connection logic to always use proxy for reliability in Cloud Run
        let finalApiKey: string | undefined = undefined;
        let useProxyUrl: string = window.location.origin;

        try {
             const settings = await financeService.getSettings();
             const userTier = settings?.subscriptionTier === 'pro' ? 'paid' : 'free';
             const { adminApiService } = await import('../services/adminApiService');
             const tierKeys = await adminApiService.getApiKeysForTier(userTier);
             
             finalApiKey = tierKeys.geminiApiKey || undefined;

           if (!finalApiKey) {
             finalApiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY;
           }

           if (!finalApiKey) {
             const hasKeyRes = await fetch('/api/ai/has-server-key');
             const hasKeyData = await hasKeyRes.json();
             if (hasKeyData.hasKey) {
                 finalApiKey = 'backend';
             } else {
                 throw new Error("API Key belum disetting. Hubungi admin.");
             }
           }
        } catch (e: any) {
           setErrorMsg(e.message || "Failed to verify backend keys.");
           setIsConnecting(false);
           return;
        }

        setIsConnecting(true);
        setErrorMsg(null);

        const playAudioChunk = async (base64Audio: string) => {
          if (!isComponentMounted || outCtx.state === 'closed') return;
          try {
            const buffer = await decodeAudioData(decode(base64Audio), outCtx, 24000, 1);
            nextStartTime = Math.max(nextStartTime, outCtx.currentTime);
            const source = outCtx.createBufferSource();
            source.buffer = buffer;
            source.connect(outCtx.destination);
            source.start(nextStartTime);
            nextStartTime += buffer.duration;
            setIsSpeaking(true);
            source.onended = () => {
              if (outCtx.currentTime >= nextStartTime - 0.1) setIsSpeaking(false);
            };
          } catch (audioErr) {
            console.error("Audio playback error:", audioErr);
          }
        };

        // Live API model candidates — try in order, fallback if model not found
        // IMPORTANT: Only "native-audio" models support BidiGenerateContent.
        // Standard models like gemini-2.5-flash do NOT support this endpoint.
        const MODEL_CANDIDATES = [
          'gemini-3.1-flash-live-preview',
          'gemini-2.0-flash',
          'gemini-2.0-flash-exp',
          'gemini-2.5-flash-native-audio'
        ];

        const now = new Date();
        const dateString = now.toLocaleDateString(language === 'en' ? 'en-US' : 'id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        const timeString = now.toLocaleTimeString(language === 'en' ? 'en-US' : 'id-ID');

        const systemInstructionText = language === 'en' 
                ? `YOU ARE "DIREKAPIN OMNI-VOICE", A HIGHLY INTELLIGENT REAL-TIME FINANCIAL ASSISTANT.
          
          CONTEXT:
          - TIME: ${dateString}, ${timeString}
          - Accounts: ${initialAccounts.map(a => `${a.name} (ID: ${a.id}, Bal: ${a.balance})`).join(', ')}
          - Categories: ${categories.join(', ')}
          ${memoryContext}
          
          YOUR GOAL:
          Help users manage their finances via voice with deep reasoning. You act like a personal wealth manager.
          
          OPERATIONAL RULES:
          1. BE CONCISE BUT SMART. Voice responses should be short but insightful.
          2. INTENT: Distinguish between INFORMATION (balance check) and ACTION (recording/editing).
          3. TOOLS: Use 'recordTransaction' for NEW money movements. Use 'getTransactions' to find the transaction ID first if the user wants to EDIT or DELETE a transaction, then use 'manageTransaction'.
          4. MEMORY: If you learn something new about the user, use 'updateUserMemory'.
          5. MISSING DATA: If user says "Record coffee 20k" but doesn't specify account, ask: "From which account?".
          6. CONFIRMATION: Briefly confirm actions.
          7. NO HALLUCINATION: Only use provided Account IDs, and always fetch existing transaction IDs before editing.
          8. Speak naturally in English.`
                : `ANDA ADALAH "DIREKAPIN OMNI-VOICE", ASISTEN KEUANGAN REAL-TIME YANG SANGAT CERDAS.
          
          KONTEKS:
          - WAKTU: ${dateString}, ${timeString}
          - Akun: ${initialAccounts.map(a => `${a.name} (ID: ${a.id}, Saldo: ${a.balance})`).join(', ')}
          - Kategori: ${categories.join(', ')}
          ${memoryContext}
          
          TUGAS ANDA:
          Membantu pengguna mengelola keuangan via suara dengan penalaran mendalam. Anda bertindak seperti manajer keuangan pribadi.
          
          ATURAN OPERASIONAL:
          1. SINGKAT & CERDAS. Respon suara harus pendek tapi berwawasan.
          2. INTENT: Bedakan antara INFORMASI (cek saldo) dan AKSI (mencatat/mengedit).
          3. TOOLS: Gunakan 'recordTransaction' HANYA untuk transaksi BARU. Jika user meminta koreksi, edit, atau hapus transaksi, WAJIB gunakan 'getTransactions' dulu untuk mencari ID transaksinya, baru gunakan 'manageTransaction'.
          4. MEMORI: Jika Anda belajar hal baru tentang user, gunakan 'updateUserMemory'.
          5. DATA KURANG: Jika user bilang "Catat kopi 20rb" tapi tidak sebut akun, tanya: "Dari akun mana?".
          6. KONFIRMASI: Konfirmasi aksi dengan singkat.
          7. NO HALLUCINATION: Hanya gunakan ID Akun yang tersedia, dan selalu fetch ID transaksi sebelum mengedit.
          8. Berbicaralah dengan natural dalam Bahasa Indonesia.`;

        let isSessionReady = false;
        // v1beta is the correct version for standard API key auth.
        // v1alpha is only required for ephemeral token auth.
        const ai = new GoogleGenAI({ 
            apiKey: finalApiKey,
            httpOptions: finalApiKey === 'backend' 
                ? { baseUrl: useProxyUrl, apiVersion: 'v1beta' } 
                : { apiVersion: 'v1beta' }
        });

        // Try each model candidate until one connects successfully
        let session: any = null;
        let lastModelError: any = null;
        for (const candidateModel of MODEL_CANDIDATES) {
            if (!isComponentMounted) return;
            try {
                // console.log(`Trying Live API model: ${candidateModel}...`);
                session = await ai.live.connect({
                    model: candidateModel,
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } }
                },
                systemInstruction: { parts: [{ text: systemInstructionText }] },
                tools: [{ functionDeclarations: tools }],
                inputAudioTranscription: {},
                outputAudioTranscription: {},
            },
            callbacks: {
                onopen: () => {
                    if (!isComponentMounted) return;
                    // console.log("Live session opened successfully.");
                    setIsConnecting(false);
                    isSessionReady = true;
                    if (inCtx.state === 'suspended') inCtx.resume();
                    if (outCtx.state === 'suspended') outCtx.resume();
                    // Initial greeting moved after connect to ensure session object is defined
                },
                onerror: (err: any) => {
                     console.error("Live session error:", err);
                     if (isComponentMounted) {
                        const errStr = String(err?.message || err);
                        if (errStr.includes('model') || errStr.includes('not found')) {
                           setErrorMsg('Model AI tidak tersedia. Coba lagi atau hubungi support.');
                        } else if (errStr.includes('quota') || errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED')) {
                           setErrorMsg('Kuota AI habis sementara. Coba dalam beberapa menit.');
                        } else if (errStr.includes('network') || errStr.includes('WebSocket') || errStr.includes('fetch')) {
                           setErrorMsg('Koneksi terputus. Pastikan internet stabil dan coba lagi.');
                        } else {
                           setErrorMsg('Live Error: ' + errStr);
                        }
                        setIsConnecting(false);
                     }
                },
                onclose: (event: any) => {
                     if (isComponentMounted) {
                        // console.log("Live session closed by server.", event);
                        setErrorMsg(`Sesi berakhir. Reason: ${event?.reason || event?.code || "Unknown"}`);
                        setIsConnecting(false);
                     }
                },
                onmessage: async (message: any) => {
                     if (!isComponentMounted) return;
                     
                     try {
                         const serverContent = message.serverContent;
                         if (serverContent?.interrupted) {
                           nextStartTime = outCtx.currentTime;
                           setIsSpeaking(false);
                         }

                         // Handle tool calls
                         if (message.toolCall) {
                           const calls = message.toolCall.functionCalls || [];
                           const functionResponses = [];
                           for (const fc of calls) {
                             try {
                               setAiTranscript(null);
                               const statusMsg = await onExecuteAiIntent(fc.name, fc.args || {});
                               setLastAction({ 
                                 msg: language === 'en' ? `Executed: ${fc.name.replace(/([A-Z])/g, ' $1').trim()}` : `Dijalankan: ${fc.name.replace(/([A-Z])/g, ' $1').trim()}`, 
                                 type: 'success' 
                               });

                               const readOnlyTools = ['getTransactions', 'getBudgets', 'getRecurringTransactions', 'getFinancialSummary', 'getAppSettings', 'getAuditLogs'];
                               if (!readOnlyTools.includes(fc.name) && !sessionActionsRef.current.includes(statusMsg)) {
                                 sessionActionsRef.current.push(statusMsg);
                               }

                               functionResponses.push({ 
                                 id: fc.id, 
                                 name: fc.name, 
                                 response: { result: "ok", status: statusMsg } 
                               });
                             } catch (err) {
                               functionResponses.push({ 
                                 id: fc.id, 
                                 name: fc.name, 
                                 response: { result: "error", details: String(err) } 
                               });
                             }
                           }

                           if (functionResponses.length > 0) {
                               try {
                                   session.sendToolResponse({ functionResponses });
                               } catch (e) {
                                   console.error("Failed to send tool response", e);
                               }
                           }
                         }

                         // Handle transcriptions (new SDK format)
                         if (serverContent?.inputTranscription?.text) {
                           setUserTranscript(serverContent.inputTranscription.text);
                         }
                         if (serverContent?.outputTranscription?.text) {
                           const t = serverContent.outputTranscription.text;
                           currentAiResponseRef.current += " " + t;
                           setAiTranscript(prev => prev ? prev + " " + t : t);
                         }

                         // Handle audio data from model turn
                         const parts = serverContent?.modelTurn?.parts || [];
                         for (const part of parts) {
                           if (part.inlineData?.data) {
                             playAudioChunk(part.inlineData.data);
                           }
                         }

                         if (serverContent?.turnComplete) {
                           const totalTranscript = currentAiResponseRef.current.trim();
                           if (totalTranscript && lastLoggedTranscriptRef.current !== totalTranscript) {
                             lastLoggedTranscriptRef.current = totalTranscript;
                           }
                         }
                     } catch (err) {
                         console.error("Error processing message", err);
                     }
                }
            }
        });
                
                // console.log(`Successfully connected with model: ${candidateModel}`);
                
                // Send initial greeting as context after the session is successfully created
                try {
                    const textMsg = language === 'en' ? 'Hello, I am ready!' : 'Halo, saya sudah siap!';
                    session.sendClientContent({ turns: [{ role: 'user', parts: [{ text: textMsg }] }], turnComplete: true });
                } catch (e) {
                    console.error("Initial context error:", e);
                }
                
                break; // Connected successfully, exit the loop
            } catch (modelErr: any) {
                lastModelError = modelErr;
                const errMsg = String(modelErr?.message || modelErr);
                console.warn(`Model ${candidateModel} failed: ${errMsg}`);
                // If it's not a model-related error, don't try other models
                if (!errMsg.includes('not found') && !errMsg.includes('model') && !errMsg.includes('404')) {
                    throw modelErr; // Re-throw non-model errors immediately
                }
            }
        }

        if (!session) {
            throw new Error(`Semua model Live API gagal. Error terakhir: ${lastModelError?.message || lastModelError}`);
        }
        
        liveSessionRef.current = session;

        const initAudioCapture = async () => {
            if (!scriptProcessorRef.current) {
                if (inCtx.state === 'suspended') await inCtx.resume();
                
                const sourceRate = inCtx.sampleRate;
                const targetRate = 16000;
                
                // console.log(`Audio detection started. Source rate: ${sourceRate}, Target: ${targetRate}`);

                const workletCode = `
                    class PCMProcessor extends AudioWorkletProcessor {
                        constructor() {
                            super();
                            this.buffer = new Float32Array(8192);
                            this.offset = 0;
                        }
                        process(inputs) {
                            const input = inputs[0];
                            if (input && input[0]) {
                                const channelData = input[0];
                                for (let i = 0; i < channelData.length; i++) {
                                    this.buffer[this.offset++] = channelData[i];
                                    if (this.offset >= 4096) {
                                        this.port.postMessage(this.buffer.slice(0, 4096));
                                        this.offset = 0;
                                    }
                                }
                            }
                            return true;
                        }
                    }
                    registerProcessor('pcm-processor', PCMProcessor);
                `;
                const blob = new Blob([workletCode], { type: 'application/javascript' });
                const workletUrl = URL.createObjectURL(blob);
                
                const downsample = (buffer: Float32Array, fromRate: number, toRate: number) => {
                    if (fromRate === toRate) return buffer;
                    const ratio = fromRate / toRate;
                    const newLength = Math.round(buffer.length / ratio);
                    const result = new Float32Array(newLength);
                    for (let i = 0; i < newLength; i++) {
                        result[i] = buffer[Math.round(i * ratio)];
                    }
                    return result;
                };

                try {
                    await inCtx.audioWorklet.addModule(workletUrl);
                    URL.revokeObjectURL(workletUrl);
                    const source = inCtx.createMediaStreamSource(stream);
                    const workletNode = new AudioWorkletNode(inCtx, 'pcm-processor');
                    scriptProcessorRef.current = workletNode as any;

                    let silenceCounter = 0;
                    const SILENCE_THRESHOLD = 0.02; // Sensitivitas microphone
                    const MAX_SILENCE_CHUNKS = 15; // Send up to ~4 seconds of silence after speech stops

                    workletNode.port.onmessage = (e) => {
                        const rawData: Float32Array = e.data;
                        const inputData = downsample(rawData, inCtx.sampleRate, 16000);
                        
                        let sum = 0;
                        for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
                        const rms = Math.sqrt(sum / inputData.length);
                        setVolume(rms);
                        
                        if (isSessionReady && liveSessionRef.current) {
                            if (rms > SILENCE_THRESHOLD) { 
                                silenceCounter = 0;
                                if (rms > 0.05) { setAiTranscript(null); currentAiResponseRef.current = ""; }
                            } else {
                                silenceCounter++;
                            }

                            // Hanya kirim audio jika user sedang bicara ATAU kita butuh padding silence setelahnya
                            if (silenceCounter < MAX_SILENCE_CHUNKS) {
                                const pcmData = createBlob(inputData);
                                try {
                                    liveSessionRef.current.sendRealtimeInput({ audio: { data: pcmData, mimeType: 'audio/pcm;rate=16000' } });
                                } catch (err) { /* Ignore errors during close */ }
                            }
                        }
                    };
                    source.connect(workletNode);
                } catch (workletErr) {
                    console.warn('AudioWorklet failed, falling back to ScriptProcessor:', workletErr);
                    const source = inCtx.createMediaStreamSource(stream);
                    const processor = inCtx.createScriptProcessor(4096, 1, 1);
                    scriptProcessorRef.current = processor as any;
                    
                    let silenceCounterProcessor = 0;
                    const SILENCE_THRESHOLD = 0.02;
                    const MAX_SILENCE_CHUNKS = 15;

                    processor.onaudioprocess = (e) => {
                        const inputDataRaw = e.inputBuffer.getChannelData(0);
                        const inputData = downsample(inputDataRaw, inCtx.sampleRate, 16000); 

                        let sum = 0;
                        for (let i = 0; i < inputData.length; i++) sum += inputData[i] * inputData[i];
                        const rms = Math.sqrt(sum / inputData.length);
                        setVolume(rms);
                        
                        if (isSessionReady && liveSessionRef.current) {
                           if (rms > SILENCE_THRESHOLD) {
                              silenceCounterProcessor = 0;
                              if (rms > 0.05) {
                                  setAiTranscript(null);
                                  currentAiResponseRef.current = "";
                              }
                           } else {
                              silenceCounterProcessor++;
                           }
                           
                           if (silenceCounterProcessor < MAX_SILENCE_CHUNKS) {
                               const pcmData = createBlob(inputData);
                               try {
                                    liveSessionRef.current.sendRealtimeInput({ audio: { data: pcmData, mimeType: 'audio/pcm;rate=16000' } });
                               } catch (err) { /* Ignore errors during close */ }
                           }
                        }
                    };
                    source.connect(processor);
                    processor.connect(inCtx.destination);
                }
            }
        };

        initAudioCapture();
      } catch (err: any) {
        console.error("Critical session error:", err);
        if (isComponentMounted) {
          setErrorMsg(err.message || "Connection failed.");
          setIsConnecting(false);
        }
      }
    };

    setupSession();

    return () => { 
      isComponentMounted = false; 
      if (liveSessionRef.current) {
          try { liveSessionRef.current.close(); } catch(e) {}
          liveSessionRef.current = null;
      }
      if (scriptProcessorRef.current) {
          if (typeof (scriptProcessorRef.current as any).disconnect === 'function') {
              (scriptProcessorRef.current as any).disconnect();
          }
          if ((scriptProcessorRef.current as any).port) {
              (scriptProcessorRef.current as any).port.close();
          }
          scriptProcessorRef.current = null;
      }
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (inAudioContextRef.current?.state !== 'closed') inAudioContextRef.current?.close();
      if (outAudioContextRef.current?.state !== 'closed') outAudioContextRef.current?.close();
    };
  }, []);

  return (
    <div className="absolute inset-0 bg-theme-bg flex flex-col items-center justify-between z-50 p-4 sm:p-8 overflow-hidden font-sans">
      {/* Background decoration */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] flex flex-wrap" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, black 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>

      <div className="w-full flex justify-between items-center z-10">
        <div className="bg-theme-card border-2 border-theme-border p-3 rounded-2xl shadow-theme flex items-center space-x-3">
           <div className={`w-3 h-3 rounded-full ${isConnecting ? 'bg-amber-400' : 'bg-green-400'} animate-pulse border-2 border-theme-border`}></div>
           <span className="text-xs font-black uppercase tracking-widest text-theme-text mt-0.5">
             {isConnecting ? (language === 'en' ? 'CONNECTING...' : 'MENYAMBUNG...') : 'OMNI-VOICE v2.0'}
           </span>
        </div>
        <button onClick={handleCloseSession} className="w-12 h-12 rounded-2xl bg-theme-card border-2 border-theme-border text-theme-text flex justify-center items-center shadow-theme hover:bg-retro-rose hover:text-white hover:-translate-y-1 hover:shadow-theme-lg transition-all active:translate-y-0 active:shadow-none">
          <i className={`${iconPrefix} fa-xmark text-xl`}></i>
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl relative z-10 px-4">
        {/* Dynamic Voice Visualizer Space */}
        <div className="relative flex items-center justify-center mb-12 mt-4">
          {/* Ambient Glows depending on theme and volume */}
          <div className="absolute inset-0 bg-theme-primary/20 rounded-full transition-all duration-75 pointer-events-none" style={{ transform: `scale(${1 + volume * 5})`, opacity: volume > 0.01 ? 1 : 0.2 }}></div>
          <div className={`absolute w-48 h-48 bg-theme-secondary/20 rounded-full blur-2xl transition-all duration-500 pointer-events-none ${isSpeaking ? 'animate-ping' : 'opacity-0'}`} style={{ animationDuration: '3s' }}></div>
          
          <div 
            className={`relative w-48 h-48 sm:w-56 sm:h-56 bg-theme-bg border-[4px] sm:border-[8px] rounded-full flex flex-col items-center justify-center transition-all duration-100 ease-out z-10 overflow-hidden ${isSpeaking ? 'border-theme-secondary shadow-theme-lg' : isConnecting ? 'border-amber-400 shadow-theme-sm' : 'border-theme-primary shadow-theme-lg'}`}
            style={{ transform: `scale(${1 + volume * 1.2})`, boxShadow: isSpeaking ? '0 0 40px var(--theme-secondary)' : (volume > 0.05 ? '0 0 30px var(--theme-primary)' : '') }}
          >
            {/* Dynamic Spectrum Bars */}
            <div className="absolute inset-0 flex items-center justify-center gap-1 sm:gap-2 opacity-60 z-0">
              {[...Array(9)].map((_, i) => {
                let heightStyle = '8px';
                let isAnimated = false;
                let animDelay = '0s';
                
                if (isSpeaking) {
                    isAnimated = true;
                    animDelay = `${(i % 5) * 0.1}s`;
                    heightStyle = '100%';
                } else if (!isConnecting) {
                    const distance = Math.abs(i - 4); 
                    const multiplier = 1 - (distance * 0.15);
                    const userHeight = Math.max(8, volume * 400 * multiplier);
                    heightStyle = `${userHeight}px`;
                }

                return (
                  <div 
                    key={i} 
                    className={`w-3 sm:w-4 rounded-full transition-all duration-75 ease-out ${isAnimated ? 'animate-waveform' : ''}`}
                    style={{ 
                      height: heightStyle,
                      maxHeight: '130px',
                      animationDelay: animDelay,
                      backgroundColor: isSpeaking ? 'var(--theme-secondary)' : 'var(--theme-primary)'
                    }}
                  />
                );
              })}
            </div>

            <i className={`${iconPrefix} ${isConnecting ? 'fa-spinner fa-spin text-amber-500' : isSpeaking ? 'fa-ear-listen text-theme-secondary' : 'fa-microphone text-theme-primary'} text-5xl sm:text-6xl mb-2 z-10 relative drop-shadow-md`}></i>
            {!isConnecting && (
              <span className="text-[10px] font-black uppercase text-theme-text/80 tracking-widest z-10 relative bg-theme-bg/80 px-3 py-1 rounded-full backdrop-blur-md border-2 border-theme-border/20">
                {isSpeaking ? (language === 'en' ? 'SPEAKING' : 'BERBICARA') : (language === 'en' ? 'LISTENING' : 'MENDENGAR')}
              </span>
            )}
          </div>
        </div>

        {/* Trancsripts & Info Area */}
        <div className="w-full space-y-4">
          <div className="w-full text-center min-h-[4rem] flex items-center justify-center">
            {errorMsg ? (
              <p className="text-sm font-black text-rose-500 uppercase tracking-tighter bg-rose-100 border-2 border-rose-500 p-4 rounded-2xl shadow-theme-sm inline-block">
                <i className={`${iconPrefix} fa-circle-exclamation mr-2`}></i>{errorMsg}
              </p>
            ) : currentTool ? (
              <p className="text-sm font-black text-theme-text uppercase tracking-tighter bg-amber-200 border-2 border-amber-500 p-4 rounded-2xl shadow-theme-sm inline-flex items-center">
                <i className={`${iconPrefix} fa-gears fa-spin mr-3 text-amber-600`}></i>
                {language === 'en' ? `AI is ${currentTool.replace(/([A-Z])/g, ' $1').toLowerCase()}...` : `AI sedang ${currentTool.replace(/([A-Z])/g, ' $1').toLowerCase()}...`}
              </p>
            ) : (
              <div className="flex flex-col items-center w-full space-y-4">
                {isConnecting ? (
                  <p className="text-lg sm:text-2xl font-black text-theme-text tracking-tight animate-in fade-in slide-in-from-bottom-4 transition-all pr-4 pl-4 text-center">
                    {language === 'en' ? "Connecting to Omni-Brain..." : "Menghubungkan ke Omni-Brain..."}
                  </p>
                ) : (
                  <p className="text-sm sm:text-md font-bold text-theme-text/50 uppercase tracking-widest mt-4">
                    {language === 'en' ? "Voice active. Speak naturally." : "Suara aktif. Silakan bicara."}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Action Badge */}
        {lastAction && (
          <div className="mt-8 bg-emerald-400 border-2 border-theme-border px-6 py-3 rounded-2xl text-[12px] font-black uppercase shadow-theme-sm animate-bounce text-white flex items-center space-x-2">
            <i className={`${iconPrefix} fa-circle-check`}></i>
            <span>{lastAction.msg}</span>
          </div>
        )}

        {/* Session Records Mini-Widget */}
        {sessionTransactions.length > 0 && (
          <div className="absolute bottom-8 left-1/2 -translate-x-1/2 w-[90%] max-w-sm bg-theme-card border-2 border-theme-border rounded-[24px] shadow-theme-lg overflow-hidden animate-in slide-in-from-bottom-8">
            <div className="bg-accent border-b-2 border-theme-border p-3 flex items-center justify-between text-accent-text">
              <h4 className="text-[10px] font-black uppercase tracking-widest flex items-center">
                <i className={`${iconPrefix} fa-receipt mr-2`}></i>
                {language === 'en' ? 'Action Log' : 'Log Aksi Sesi Ini'}
              </h4>
              <span className="bg-theme-bg text-theme-text text-[10px] font-black px-2 py-0.5 rounded-full border-2 border-theme-border">{sessionTransactions.length}</span>
            </div>
            <div className="p-2 max-h-32 overflow-y-auto custom-scrollbar bg-theme-bg/50">
              {sessionTransactions.map((st) => (
                <div key={st.id} className="flex items-center justify-between p-2 bg-white/50 backdrop-blur-sm rounded-xl border-2 border-theme-border/20 mb-2 last:mb-0">
                  <div className="flex items-center space-x-3">
                    <div className={`w-8 h-8 rounded-xl border-2 border-theme-border flex items-center justify-center text-[10px] shadow-theme-xs ${st.type === 'income' ? 'bg-emerald-400 text-white' : st.type === 'transfer' ? 'bg-amber-400 text-white' : 'bg-rose-400 text-white'}`}>
                      <i className={`${iconPrefix} ${st.type === 'income' ? 'fa-arrow-up' : st.type === 'transfer' ? 'fa-right-left' : 'fa-arrow-down'}`}></i>
                    </div>
                    <div className="truncate max-w-[120px]">
                      <p className="text-[10px] font-black uppercase truncate text-theme-text">{st.description}</p>
                      <p className="text-[8px] font-bold text-theme-text/60 uppercase mt-0.5">{st.category}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className={`text-[10px] font-black font-mono bg-white px-2 py-1 rounded-lg border-2 border-theme-border/20 ${st.type === 'income' ? 'text-emerald-600' : st.type === 'expense' ? 'text-rose-600' : 'text-amber-600'}`}>
                      {formatCurrency(st.amount)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveVoiceSession;
