import { GoogleGenAI, Modality, Type, FunctionDeclaration } from '@google/genai';
import * as dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }); // or any dummy key

const tools: FunctionDeclaration[] = [
  {
    name: 'getTransactions',
    description: 'Get recent financial transactions.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: { type: Type.NUMBER },
      }
    }
  }
];

const testLive = async () => {
  try {
    const sessionPromise = ai.live.connect({
      model: 'gemini-3.1-flash-live-preview',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        tools: [{ functionDeclarations: tools } as any],
        systemInstruction: "You are a helpful assistant"
      },
      callbacks: {
        onopen: () => {
          console.log("opened successfully");
          process.exit(0);
        },
        onmessage: (msg) => {
           console.log("message", msg);
        },
        onerror: (e) => {
           console.log("Error:", e);
           process.exit(1);
        },
        onclose: (e) => {
           console.log("Closed:", e);
        }
      }
    });
    
    await sessionPromise;
  } catch(e) {
    console.log("Catch error:", e);
  }
};
testLive();
