# Direkapin - AI Assistant Context & Guidelines

## 1. Architecture Overview
- **Frontend**: React 18, Vite, Tailwind CSS, Recharts. Single Page Application (SPA).
- **Backend/API**: Express (embedded in `server.ts` alongside Vite middleware) to handle Telegram webhooks and AI proxying.
- **Database**: Firebase Firestore (NoSQL, Enterprise Edition).
- **Authentication**: Firebase Auth (Google Provider).
- **Deployment**: Google Cloud Run (Containerized, auto-scaling, built-in load balancer). Always binds to port 3000.

## 2. Scaling & Load Balancing (Handled by GCP Infrastructure)
- **Load Balancing**: Cloud Run natively handles HTTP load balancing. No Nginx/HAProxy manual config needed.
- **Horizontal Scaling**: The `server.ts` is completely stateless. Sessions state is managed purely through Firebase Auth and Firestore. Cloud Run will auto-scale container instances from 0 to N based on traffic.
- **Database Scaling**: Firestore is purely NoSQL. For massive read/write scalability, we rely on flat collection structures: `transactions`, `accounts`, `profiles`, `recurring_transactions`.

## 3. Query Optimization & Caching Strategy
- **Client Caching**: `firebaseService.ts` relies on Firestore's native local offline cache. 
- **AI Caching**: `geminiService.ts` implements a `SimpleCache` (TTL & Max Size) to cache AI-generated insights (Enriched Reports, Welcome Greetings) using exact state fingerprints (Hash of Balances & Health Scores) to reduce redundant LLM calls.
- **Data Fetching Rule**: DO NOT retrieve entire collections for aggregations. Rely on `accounts` documents to store the running `balance`. Use time-bounded queries for `transactions` (e.g., current month/budget cycle) rather than fetching all-time histories to preserve read quotas.
- **Denormalization Rule**: Aggregate fields (e.g., total expenses per category per month) should be calculated locally via cached state OR persisted into aggregation documents if data grows >10,000 records.

## 4. Security Philosophy (Zero-Trust)
- **Firestore Rules**: Strict Attribute-Based Access Control (ABAC). Every query must have `.where('userId', '==', auth.uid)`.
- **Bot Endpoint Security**: Telegram Webhook validation uses structural checks and robust error handling. No database logic blindly accepts raw payload without validating `userId`.
- **Secrets Management**: ALL API Keys (Gemini, Telegram) are handled SERVER-SIDE via `process.env`. Never expose keys to Vite/React context unless strictly necessary and prefixed with `VITE_`.

## 5. Omni-Voice & Chatbot Constraints
- **Transaction Modification**: The `LiveVoiceSession` component provides tools for `recordTransaction` (for NEW transactions), `getTransactions` (to fetch history), and `manageTransaction` (for EDIT/DELETE). 
- **Tool Order in Voice**: For modification, the AI MUST use `getTransactions` to fetch the true ID of the target transaction before calling `manageTransaction`. Hallucinated transaction IDs must be explicitly avoided.
- **State Updates**: Whenever the Live AI performs an action altering data (record, update, delete), the client MUST manually update the local React state (e.g. `setSessionTransactions`) and call `refreshAppData` to sync Dashboard data.

## 6. Development Guidelines (Token Optimization)
- When debugging, use specific `grep` commands instead of reading entire files.
- Before suggesting a feature, consider its impact on Firestore Read/Write costs.
- Do not refactor core UI components unless requested. Focus on specific function performance.
- When generating dummy data, always bind strictly to a limited timeframe to prevent UI freezing and quota explosion limit.
- **UI State Safety**: Use `isSyncing` or similar boolean states on critical buttons (e.g. Onboarding or saving settings) to prevent duplicate submissions from the user while the backend is processing.
