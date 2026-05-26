import WebSocket from 'ws';
import { config } from 'dotenv';
config();

const API_KEY = process.env.VITE_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
const MODEL = "models/gemini-2.0-flash-exp"; 
const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${API_KEY}`);

ws.on('open', () => {
    console.log("Connected!");
    ws.send(JSON.stringify({
        setup: {
            model: MODEL,
        }
    }));
});

ws.on('message', (data) => {
    console.log("Message received:", data.toString());
    ws.close();
});

ws.on('error', (err) => {
    console.log("Error:", err);
});
ws.on('close', () => console.log('Closed'));
