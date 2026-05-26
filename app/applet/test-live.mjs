import { GoogleGenAI, Modality } from '@google/genai';

async function main() {
  const ai = new GoogleGenAI({ apiKey: process.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY });
  try {
    const session = await ai.live.connect({
      model: 'gemini-3.1-flash-live-preview',
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        systemInstruction: "test"
      }
    });
    console.log("Connected successfully!");
  } catch (e) {
    console.error("Error connecting:", e);
  }
}
main();
