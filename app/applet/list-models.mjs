import { GoogleGenAI } from '@google/genai';
import { config } from 'dotenv';
config();

const ai = new GoogleGenAI({ apiKey: process.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY });

async function listModels() {
  const models = await ai.models.list();
  for await (const model of models) {
    if (model.name.includes("3") || model.name.includes("flash") || model.name.includes("live") || model.supportedActions?.includes("bidiGenerateContent")) {
      console.log(model.name, model.supportedActions);
    }
  }
}

listModels().catch(console.error);
