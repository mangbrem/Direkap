# PROJECT STATE: Direkapin
This file contains the complete state of the Direkapin project. To resume work, copy the contents of each file section into the corresponding file in a new AI Studio project.

## Project Info
- **Name:** Direkapin
- **Description:** AI-powered personal finance assistant with neo-brutalism design, featuring Omni-Voice commands, receipt OCR, automated budgeting, and AI-driven reporting.
- **Tech Stack:** Kotlin, Jetpack Compose, Firebase SDK for Android (Firestore, Auth), Google Gemini AI (Pro & Flash). Originally React 18 / Vite.
- **Recent Updates (May 2026):**
  - **Pure Native Android Refactor (May 26)**: User mandated a complete refactor to pure native Kotlin. Created standard Android Gradle structure (`build.gradle.kts`, `app/build.gradle.kts`). Initiated Jetpack Compose migration. Removed web-view/capacitor dependency. Successfully mapped Neo-Brutalist design language into Compose `ui/theme/`. Initialized `MainActivity.kt`, `DirekapinNavHost.kt`, `MainScreen.kt` (Scaffold with Bottom Navigation), `DashboardScreen.kt`, `ChatScreen.kt`, and `SettingsScreen.kt` with working Compose previews/layouts interacting directly with Firestore & Gemini SDK natively.
  - **Manual Payment Verification Sync (May 14)**: Fixed a rare lifecycle race condition in `ManualPaymentModal.tsx` where background Firestore snapshot updates reverted the generated QR unique amount to a stale value right before form submission. Upgraded payment status workflow to include `PaymentVerificationNotice.tsx`, which serves real-time global notifications displaying pending checks, as well as exact duration and date confirmations upon Admin approval or rejection.
  - **Dynamic QRIS & Subscription Expiry UI (May 14)**: Implemented a robust 3-digit randomized code system for manual payments (`ManualPaymentModal.tsx`) tracking specific amounts for faster verification. Refactored `getDynamicQRIS` to strictly follow user-provided logic (exact string markers, payload positions, and CRC16 CCITT calculations). Added a global `SubscriptionExpiryNotice` component with localization (ID/EN) and direct renewal CTA that triggers within 3 days of expiry.
  - **AI-to-Settings Logic Sync (May 13)**: Fixed a critical UX bug where AI actions (creating accounts, budgets, or recurring transactions) would not automatically update the Settings screen because `SettingsModal` was kept mounted but hidden with stale internal state. Implemented a robust "Merging Sync" logic in `SettingsModal` that correctly absorbs new items from props into internal state while respecting intentional deletions during the current modal session. Added `recurringTransactions` as a prop to ensure full bi-directional data flow.
  - **Security Rule Fix & Referral Auto Gen (May 13)**: Fixed critical "Missing or insufficient permissions" error when saving settings by simplifying Firestore profile rules to use `diff().affectedKeys()`. Fixed bug where lead admin (brem.hidayat@gmail.com) was blocked from profile creation. Improved `App.tsx` robustness to auto-generate referral codes for existing users who missed them, ensuring `N/A` no longer appears.
  - **Referral System & Core Auth Upgrade (May 12)**: Implemented "Give 7 Days, Get 7 Days" referral system using code `cobadirekapin`. Prevented creation of fake accounts by deprecating manual email/password sign-ups in favor of pure Google Sign-In. Handled logic securely server-side with Token Identity Verification over RPC, while enforcing Firebase rules to prevent `subscriptionTier` field privilege escalation by the client SDK.
  - **Live Voice Connection Stability & Cloud Run Patches (May 5)**: Fixed 6 major bugs in `LiveVoiceSession.tsx` and `server.ts` causing WebSocket drops and connection failures on Cloud Run. Injected `inputAudioTranscription`/`outputAudioTranscription` to `generationConfig` for `gemini-2.5-flash-native-audio-preview`. Fixed WebSocket path URL patching in `http-proxy-middleware` so the Gemini API Key is correctly injected. Disabled strict timeouts in `server.ts` to keep the connection alive. Migrated the deprecated `ScriptProcessorNode` to `AudioWorkletNode` for more reliable production audio streaming. Added granular Gemini error handling on the client to catch Quota limitations and Invalid Keys gracefully.
  - **Pre-Launch Audit & Debugging Phase 1 (May)**: Secured Firebase Firestore rules, ensured correct `userId` application on Telegram Webhook functions, resolved memory leaks on `SpeechRecognition` hooks, optimized React hooks refetchings that caused quota exhaustion (fixed `messages.length` trigger leak), properly managed component states during asynchronous Live API calls (fixing the stuck UI issue on tool execution), and deleted useless template/test scripts (`test-*.mjs`, etc.) to clean up the workspace.
  - **Gemini 2.5 Model Migration (May 2)**: All Gemini 2.0 models (`gemini-2.0-flash`, `gemini-2.0-flash-exp`) were discontinued by Google. Migrated entire AI stack to current models: `gemini-2.5-flash` for Chat/Reports, `gemini-2.5-flash-native-audio-preview-12-2025` for Live Voice. Fixed `live.connect` config structure for `@google/genai@^1.48`: moved `responseModalities` to config top-level and `systemInstruction` now accepts plain string. Fixed API key resolution: frontend now fetches the key from `/api/ai/key` endpoint (with session caching) instead of trying to access `process.env` in browser context. This ensures Gemini is the true primary (not skipping to OpenRouter fallback). Updated all OpenRouter fallback models to current free alternatives.
  - **Telegram Bot Reliability (May 2)**: Discovered a critical infrastructure limitation: **Hugging Face Spaces Free Tier explicitly blocks outbound network connections to `api.telegram.org`** to prevent spam bots. This causes immediate `ECONNRESET` / "Client network socket disconnected" errors whenever the bot tries to call `getMe` or send messages. **The Telegram bot CANNOT run on HF Spaces Free Tier.** It must be moved to a platform that allows outbound Telegram API traffic (like Render, Railway, or VPS) or upgraded to a paid HF Space. Added `TELEGRAM_API_ROOT` support for Cloudflare Worker proxies as a free bypass.
  - **Firebase Wrapper & Live Voice Fixes (May 2)**: Fixed `adminDb.collection(...).add is not a function` error in Telegram Bot by properly mapping `.add()` to `addDoc()` in the Client SDK mock wrapper. Fixed a critical bug in `LiveVoiceSession` where the AI could not save transactions or show tool UI because `onExecuteAiIntent` and `currentTool` props were missing when rendered in `App.tsx`.
  - **Bi-Directional Sync & Google Auth Scopes**: Fixed Google Auth scopes for drive/spreadsheets integration requesting proper permissions during OAuth instead of causing `auth/popup-blocked` on automated silent refreshes. Hardened the Google Sheet Bi-directional logic to ensure actual file recovery (if database is cleared) without incorrectly reviving transactions the user specifically deleted locally.
  - **Live Voice / Telegram Sync and Drive Bypass Fixes (May)**: Resolved a critical authentication error (`Google Drive Error 403`) when syncing transactions by entirely bypassing the disabled `drive.googleapis.com` API and switching the strategy to use only `sheets.googleapis.com` for searching and spreadsheet creation. 
  - **Telegram Bot AI Functions (May)**: Migrated `manageTransaction` tool execution to the Telegram Bot's handle queue. Users can now successfully edit, correct, or delete transactions via text and voice directly through the Telegram integration.
  - **Voice Action Logging (May)**: Refactored `LiveVoiceSession` to prevent cluttering the main Chat Interface with constant system-level polling texts. Voice sessions now locally accumulate context and only dispatch a single, formatted `Voice Session Actions` summary containing the list of successfully executed tools to the chat log upon clicking the Close ('X') button.
  - **Context-Aware Voice Fix (May 2)**: Added temporal awareness (`dateString` & `timeString`) and `date` parameter to `LiveVoiceSession` configurations. The AI can now successfully record backdated transactions during live voice sessions (e.g., "Catat 20rb kemarin").
  - **Omni-Voice Agent**: Can now fetch (`getTransactions`), edit, and delete (`manageTransaction`) transactions naturally without hallucinating IDs.
  - **AI Model Alignment (Mei)**: Seluruh sistem diselaraskan kembali ke model Gemini 2.0 (m.v `gemini-2.0-flash` dan `gemini-2.0-flash-exp` untuk Voice) guna memastikan kompatibilitas dengan SDK AI Studio terbaru dan meminimalisir error "insufficient scopes" atau "operation not supported". Placeholder key check juga telah dihapus untuk mendukung injeksi key otomatis dari platform AI Studio.
  - **Waterfall AI Fallback Strategy**: The system natively handles multiple fallback APIs sequentially (Gemini -> Groq -> OpenRouter -> Cohere) gracefully managing rate limits without external libraries.
  - Added real-time Model Fetching dropdowns and Test Connection buttons for each Waterfall AI provider in the Settings Modal. Bypassed CORS errors using dedicated proxy routes in `server.ts`.
  - Hid API and Model inputs for Gemini, using system defaults directly for simplification.
  - Fixed proxy routing and error suppression, properly exposing API Key authorization errors instead of swallowing them as "no model found".
  - Decoupled Frontend and Backend from Vercel & Hugging Face. Mapped directly to Google Cloud Platform on Cloud Run. Server logic and Frontend are natively integrated in an express-vite proxy mechanism now.
  - Implemented Groq Sub-Fallback Strategy: If the preferred Groq model fails (e.g. rate limit), the system automatically iterates through a list of alternative free Groq models before cascading to OpenRouter.
  - Implemented Vision-Aware Fallback Routing: When a user uploads an image/receipt, the system dynamically switches the fallback models for Groq and OpenRouter to specifically target vision-capable models (e.g. `llama-3.2-90b-vision-preview` or `google/gemini-2.0-flash-free`), converting Gemini's multimodal payloads to standard OpenAI multimodal requests.
  - Fixed an AI Chat bug where evaluating response getters from `@google/genai` (response.text) or invalid enum references (ThinkingLevel) could crash the process, causing the Chat Interface to not respond.
  - **Live Voice GCP Migration Fix (May 3)**: Fixed Live Voice (`LiveVoiceSession.tsx`) yang tidak bisa berkomunikasi dengan AI setelah migrasi ke GCP Cloud Run. **Root Cause #1**: Model `gemini-2.0-flash-exp` sudah discontinued, diganti ke `gemini-2.5-flash-native-audio-preview-12-2025` (Native Audio model terbaru dengan free tier). **Root Cause #2**: AI transcript dari Native Audio model dikirim via `serverContent.outputTranscription` (bukan `modelTurn.parts[].text`), sehingga handling transcript diperbarui untuk mendukung kedua path. **Fix Server**: WebSocket error handler di `server.ts` gemini proxy diperbaiki dengan `socket.destroy()` agar koneksi tidak hang di GCP Cloud Run; `x-goog-api-key` header kini di-inject saat WebSocket handshake (bukan hanya via query param). **Config**: Tambahkan `outputAudioTranscription: {}` di session config. Error messages di-user-friendly-kan dengan deteksi pola (model not found, quota, network).

---

## File: /package.json
```json
{
  "name": "direkapin",
  "private": true,
  "version": "1.5.1",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "lint": "eslint . --ext ts,tsx --report-unused-disable-directives --max-warnings 0",
    "preview": "vite preview"
  },
  "dependencies": {
    "@google/genai": "^1.40.0",
    "@supabase/supabase-js": "^2.39.3",
    "framer-motion": "^11.0.3",
    "lucide-react": "^0.321.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-markdown": "^9.0.1",
    "recharts": "^2.12.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.55",
    "@types/react-dom": "^18.2.19",
    "@vitejs/plugin-react": "^4.2.1",
    "autoprefixer": "^10.4.17",
    "postcss": "^8.4.35",
    "tailwindcss": "^3.4.1",
    "typescript": "^5.2.2",
    "vite": "^5.1.0"
  }
}
```

## File: /metadata.json
```json
{
  "name": "direkapin",
  "description": "Asisten keuangan pribadi berbasis AI dengan desain neo-brutalism. Fitur utama: pencatatan suara (Omni-Voice), analisis struk belanja (OCR), manajemen anggaran, dan laporan otomatis. Mendukung Bahasa Indonesia & Inggris.",
  "requestFramePermissions": [
    "camera",
    "microphone"
  ]
}
```

## File: /tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "experimentalDecorators": true,
    "useDefineForClassFields": false,
    "module": "ESNext",
    "lib": [
      "ES2022",
      "DOM",
      "DOM.Iterable"
    ],
    "skipLibCheck": true,
    "types": [
      "node"
    ],
    "moduleResolution": "bundler",
    "isolatedModules": true,
    "moduleDetection": "force",
    "allowJs": true,
    "jsx": "react-jsx",
    "paths": {
      "@/*": [
        "./*"
      ]
    },
    "allowImportingTsExtensions": true,
    "noEmit": true
  }
}
```

## File: /vite.config.ts
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
  define: {
    'process.env': process.env
  }
});
```

## File: /.env.example
```env
# Gemini API Key
GEMINI_API_KEY=your_gemini_api_key_here

# Supabase Configuration
SUPABASE_URL=your_supabase_url_here
SUPABASE_ANON_KEY=your_supabase_anon_key_here
```

## File: /index.html
```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <title>direkapin - Biar AI yang Beresin</title>
    <meta name="google-site-verification" content="uQujFo7To677KNKyJ94B-t1ar3bvLmBhKot8c6OHNcs" />
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300..700&family=Roboto+Mono:wght@400;700&display=swap" rel="stylesheet">
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
      tailwind.config = {
        darkMode: 'class',
        theme: {
          extend: {
            fontFamily: {
              sans: ['"Space Grotesk"', 'sans-serif'],
              mono: ['"Roboto Mono"', 'monospace'],
            },
            colors: {
              retro: {
                cream: '#fdf6e3',
                yellow: '#fbbf24',
                orange: '#f59e0b',
                rose: '#fb7185',
                indigo: '#6366f1',
                black: '#1a1a1a'
              }
            }
          }
        }
      }
    </script>
    <script src="https://accounts.google.com/gsi/client" async defer></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
    <link rel="manifest" href="/manifest.json">
    <meta name="theme-color" content="#fbbf24">
    <script>
      if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
          navigator.serviceWorker.register('/sw.js')
            .then(reg => console.log('SW registered'))
            .catch(err => console.log('SW failed', err));
        });
      }
    </script>
    <style>
        body {
            background-color: #fdf6e3; /* Retro Cream */
            color: #1a1a1a;
            font-family: 'Space Grotesk', sans-serif;
            -webkit-tap-highlight-color: transparent;
        }
        .dark body {
            background-color: #0f172a;
            color: #f1f5f9;
        }
        
        /* Neo-Brutalism Styles */
        .retro-card {
            background: white;
            border: 2px solid #1a1a1a;
            box-shadow: 4px 4px 0px 0px #1a1a1a;
            transition: all 0.1s ease;
        }
        .dark .retro-card {
            background: #1e293b;
            border-color: #000;
            box-shadow: 4px 4px 0px 0px #000;
        }
        
        .retro-btn {
            border: 2px solid #1a1a1a;
            box-shadow: 2px 2px 0px 0px #1a1a1a;
            transition: all 0.1s ease;
        }
        .retro-btn:active {
            transform: translate(1px, 1px);
            box-shadow: 1px 1px 0px 0px #1a1a1a;
        }

        .custom-scrollbar::-webkit-scrollbar {
            width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
            background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #1a1a1a;
            border-radius: 10px;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
            background: #475569;
        }

        /* Mono typography for specific data */
        .data-mono {
            font-family: 'Roboto Mono', monospace;
        }
    </style>
<script type="importmap">
{
  "imports": {
    "recharts": "https://esm.sh/recharts@^3.7.0",
    "react/": "https://esm.sh/react@^19.2.4/",
    "react": "https://esm.sh/react@^19.2.4",
    "react-dom/": "https://esm.sh/react-dom@^19.2.4/",
    "@google/genai": "https://esm.sh/@google/genai@^1.40.0"
  }
}
</script>
</head>
<body>
    <div id="root"></div>
<script type="module" src="/index.tsx"></script>
</body>
</html>
```

## File: /index.tsx
```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

## File: /types.ts
```ts
import { AppLanguage } from './translations';

export type AppLanguage = 'id' | 'en';

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  type: 'income' | 'expense' | 'transfer';
  category: string;
  accountId: string;
  targetAccountId?: string;
  date: string;
  userId?: string;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'savings' | 'investment' | 'liability';
  balance: number;
  userId?: string;
}

export interface Budget {
  category: string;
  limit: number;
}

export interface Category {
  name: string;
  type: 'expense' | 'income';
}

export interface RecurringTransaction {
  id: string;
  description: string;
  amount: number;
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  category: string;
  accountId: string;
  targetAccountId?: string;
  type: 'income' | 'expense' | 'transfer';
  startDate: string;
  nextExecution: string;
  isActive: boolean;
  lastExecutedPeriod?: string;
  dayOfMonth?: number;
  dayOfWeek?: number;
}

export interface AppSettings {
  userName: string;
  username?: string;
  userEmail?: string;
  phoneNumber?: string;
  profileImage?: string;
  themeMode: 'light' | 'dark' | 'system';
  language: AppLanguage;
  currency: CurrencyConfig;
  budgetResetDay: number;
  budgets: Budget[];
  categories: Category[];
  backupProvider?: string;
  backupApiUrl?: string;
  backupApiKey?: string;
  backupModel?: string;
  useBackupAsPrimary?: boolean;
  hideHelpButton?: boolean;
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  locale: string;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachment?: string;
  mimeType?: string;
  isBackup?: boolean;
}

export interface WidgetConfig {
  id: string;
  label: string;
  isVisible: boolean;
}

export interface AuditLog {
  id: string;
  userId: string;
  action: string;
  description: string;
  timestamp: string;
}

export interface MonthlyReport {
  id: string;
  userId: string;
  month: string;
  summary: {
    totalIncome: number;
    totalExpenses: number;
    categoryBreakdown: Record<string, number>;
  };
  budgetUsage: {
    category: string;
    limit: number;
    spent: number;
  }[];
  healthScore: number;
  insights: string;
  tips: string[];
  topExpense?: Transaction;
  topIncome?: Transaction;
  timestamp: string;
}
```

## File: /constants.tsx
```tsx
import { Category } from './types';

export const DEFAULT_CATEGORIES: Category[] = [
  { name: 'Makan & Minum', type: 'expense' },
  { name: 'Transportasi', type: 'expense' },
  { name: 'Belanja', type: 'expense' },
  { name: 'Hiburan', type: 'expense' },
  { name: 'Tagihan', type: 'expense' },
  { name: 'Kesehatan', type: 'expense' },
  { name: 'Pendidikan', type: 'expense' },
  { name: 'Lainnya', type: 'expense' },
  { name: 'Gaji', type: 'income' },
  { name: 'Bonus', type: 'income' },
  { name: 'Investasi', type: 'income' },
  { name: 'Pemberian', type: 'income' }
];

export const APP_VERSION = '1.5.1';
```

## File: /translations.ts
```ts
export const translations = {
  id: {
    language: 'id',
    common: {
      save: 'Simpan',
      cancel: 'Batal',
      delete: 'Hapus',
      edit: 'Edit',
      add: 'Tambah',
      loading: 'Memuat...',
      error: 'Terjadi kesalahan',
      success: 'Berhasil',
      settings: 'Pengaturan',
      profile: 'Profil',
      accounts: 'Rekening',
      budget: 'Anggaran',
      recurring: 'Rutin',
      categories: 'Kategori',
      system: 'Sistem',
      help: 'Bantuan',
      logout: 'Keluar',
      sure: 'Yakin?',
      done: 'Selesai',
      income: 'Pemasukan',
      expense: 'Pengeluaran',
      cash: 'Tunai',
      savings: 'Tabungan',
      investment: 'Investasi',
      liability: 'Hutang',
      daily: 'Harian',
      weekly: 'Mingguan',
      monthly: 'Bulanan',
      yearly: 'Tahunan'
    },
    auth: {
      title: 'Selamat Datang',
      subtitle: 'Asisten Keuangan AI Pribadi Anda',
      method_email: 'Email / User',
      method_phone: 'Nomor HP',
      email_label: 'Email atau Username',
      email_placeholder: 'nama@email.com atau @username',
      password_label: 'Kata Sandi',
      btn_login: 'Masuk Sekarang',
      btn_signup: 'Daftar Akun',
      btn_wait: 'Mohon Tunggu...',
      switch_signup: 'Belum punya akun? Daftar',
      switch_login: 'Sudah punya akun? Masuk',
      google_login: 'Lanjutkan dengan Google',
      phone_label: 'Nomor WhatsApp',
      otp_label: 'Kode OTP',
      btn_send_otp: 'Kirim Kode OTP',
      btn_verify_otp: 'Verifikasi & Masuk',
      btn_sending: 'Mengirim...',
      phone_wrong: 'Ganti Nomor?',
      setup_username_title: 'Satu Langkah Lagi!',
      setup_username_desc: 'Pilih username unik untuk identitas kamu.',
      username_label: 'Username',
      username_placeholder: 'pilih_username',
      username_available: 'Username tersedia!',
      btn_saving: 'Menyimpan...',
      btn_save_continue: 'Simpan & Lanjutkan',
      agree_prefix: 'Dengan masuk, kamu setuju dengan',
      agree_tos: 'Syarat Layanan',
      agree_and: 'dan',
      agree_privacy: 'Kebijakan Privasi',
      privacy_title: 'Kebijakan Privasi',
      tos_title: 'Syarat & Ketentuan',
      new_tab: 'Buka di Tab Baru',
      db_checking: 'Mengecek Koneksi...',
      db_online: 'Sistem Online',
      db_offline: 'Sistem Offline',
      error_agreed: 'Kamu harus menyetujui syarat & ketentuan.',
      error_google: 'Gagal masuk dengan Google.',
      error_phone: 'Gagal masuk dengan nomor HP.',
      error_login: 'Gagal masuk. Cek kembali data kamu.',
      error_username_short: 'Minimal 3 karakter',
      error_username_taken: 'Username sudah digunakan'
    },
    landing: {
      nav_ai: 'AI Magic',
      nav_comparison: 'Perbandingan',
      nav_features: 'Fitur',
      nav_start: 'Mulai Sekarang',
      hero_badge: 'Asisten Keuangan Masa Depan',
      hero_title_1: 'Biar AI yang',
      hero_title_2: 'Beresin.',
      hero_desc: 'Catat keuangan semudah ngobrol. Pakai suara, foto struk, atau chat biasa. AI kami yang akan merapikan semuanya untukmu.',
      hero_cta: 'Coba Gratis Sekarang',
      hero_trust: 'Dipercaya oleh 10,000+ Pengguna',
      comp_title: 'Kenapa Pindah ke direkapin?',
      comp_old_title: 'Cara Lama',
      comp_old_1: 'Input manual satu-satu',
      comp_old_2: 'Lupa catat karena ribet',
      comp_old_3: 'Bingung baca grafik rumit',
      comp_old_4: 'Gak tau uang lari ke mana',
      comp_new_title: 'Cara direkapin',
      comp_new_1: 'Cukup ngomong atau foto',
      comp_new_2: 'AI catat otomatis & cepat',
      comp_new_3: 'Insight bahasa manusia',
      comp_new_4: 'Kesehatan finansial terjaga',
      magic_badge: 'Teknologi Omni-Voice',
      magic_title_1: 'Ngomong Aja,',
      magic_title_2: 'Gak Perlu',
      magic_title_3: 'Ngetik.',
      magic_desc: 'Gunakan perintah suara alami. "Tadi makan siang 50rb pakai BCA". AI langsung paham akun, kategori, dan nominalnya.',
      magic_voice_title: 'Voice Recording',
      magic_voice_desc: 'Rekam perintah suara kapan saja.',
      magic_ocr_title: 'Smart OCR',
      magic_ocr_desc: 'Foto struk, AI ekstrak datanya.',
      feat_title_1: 'Dashboard',
      feat_title_2: 'Neo-Brutalism.',
      feat_desc: 'Desain berani yang fungsional. Semua informasi penting terlihat jelas tanpa distraksi.',
      feat_pie_title: 'Anatomi Pengeluaran',
      feat_pie_desc: 'Lihat ke mana uangmu pergi.',
      feat_asset_title: 'Manajemen Aset',
      feat_asset_desc: 'Pantau semua rekening di satu tempat.',
      health_report_title: 'Laporan Kesehatan',
      health_report_desc: 'Dapatkan skor kesehatan finansial tiap bulan.',
      health_budget_title: 'Smart Budgeting',
      health_budget_desc: 'AI ingatkan jika belanja sudah berlebihan.',
      health_audit_title: 'Audit Log',
      health_audit_desc: 'Semua perubahan tercatat dengan transparan.',
      cta_title_1: 'Siap Ambil Kendali',
      cta_title_2: 'Atas',
      cta_title_3: 'Keuanganmu?',
      cta_desc: 'Bergabunglah dengan ribuan orang yang sudah merasakan kemudahan mengelola uang dengan bantuan AI.',
      cta_btn: 'Mulai Rekap Sekarang',
      footer_desc: 'Asisten keuangan pribadi berbasis AI yang membantu Anda mengelola uang dengan lebih cerdas dan mudah.',
      footer_legal: 'Legalitas',
      footer_privacy: 'Kebijakan Privasi',
      footer_tos: 'Syarat & Ketentuan',
      footer_contact: 'Hubungi Kami',
      footer_status: 'Semua Sistem Operasional'
    },
    dashboard: {
      title: 'Dashboard Keuangan',
      net_worth: 'Total Kekayaan Bersih',
      savings_rate: 'Rasio Menabung',
      liabilities: 'Total Hutang',
      networth_trend: 'Tren Kekayaan (6 Bulan)',
      asset_allocation: 'Alokasi Aset',
      history: 'Riwayat Transaksi',
      audit_log: 'Log Audit Sistem',
      no_data: 'Belum ada data',
      no_accounts: 'Tidak ada akun ditemukan',
      refresh: 'Segarkan Data',
      filter: 'Saring Data',
      customize: 'Atur Tata Letak',
      generate_report: 'Buat Laporan Bulanan'
    },
    chat: {
      input_placeholder: 'Ketik transaksi atau tanya sesuatu...',
      voice_mode: 'Mode Omni-Voice',
      manual_entry: 'Input Manual',
      attachment_ready: 'Siap dianalisis AI'
    },
    settings: {
      profile_image: 'Foto Profil / Ikon',
      display_name: 'Nama Tampilan',
      username: 'Username Unik',
      email: 'Alamat Email',
      phone: 'Nomor WhatsApp',
      session_security: 'Keamanan Sesi',
      account_name_placeholder: 'Nama Akun (misal: BCA, Dompet)',
      balance_placeholder: 'Saldo Saat Ini',
      currency: 'Mata Uang',
      localization: 'Lokalisasi & Regional',
      language: 'Bahasa Aplikasi',
      backup_brain: 'Otak Cadangan (Backup AI)',
      recurring_name_placeholder: 'Nama Tagihan (misal: Netflix)',
      category_name_placeholder: 'Nama Kategori Baru',
      btn_save_schedule: 'Jadwalkan Rutinitas',
      btn_update_schedule: 'Update Rutinitas'
    },
    report: {
      title: 'Laporan Kesehatan Finansial',
      period: 'Periode',
      net_savings: 'Tabungan Bersih',
      savings_rate: 'Rasio Menabung',
      health_score: 'Skor Kesehatan',
      health_good: 'Sangat Sehat',
      health_warn: 'Perlu Perhatian',
      health_critical: 'Kritis',
      ai_analysis: 'Analisis AI Brain',
      top_expense: 'Pengeluaran Terbesar',
      top_income: 'Pemasukan Terbesar',
      expense_anatomy: 'Anatomi Pengeluaran',
      budget_analysis: 'Analisis Anggaran',
      expert_recommendations: 'Rekomendasi Ahli',
      no_data: 'Tidak ada data pengeluaran',
      no_budget: 'Tidak ada anggaran disetel'
    },
    tutorial: {
      title: 'Panduan Cepat direkapin',
      subtitle: 'Kuasai asisten keuanganmu dalam 1 menit',
      step1_title: 'Atur Rekening',
      step1_content: 'Masuk ke Pengaturan > Rekening. Tambahkan semua bank, e-wallet, atau uang tunai yang kamu punya.',
      step2_title: 'Catat Lewat Chat',
      step2_content: 'Ketik saja seperti chat biasa: "Makan siang 50rb pakai BCA". AI akan otomatis mencatatnya.',
      step3_title: 'Mode Omni-Voice',
      step3_content: 'Malas ngetik? Klik tombol kuning di chat. Cukup ngomong, AI akan langsung paham.',
      step4_title: 'Set Anggaran',
      step4_content: 'Atur limit bulanan di Pengaturan > Anggaran agar AI bisa mengingatkanmu jika boros.',
      step5_title: 'Laporan Bulanan',
      step5_content: 'Klik ikon dokumen di Dashboard untuk melihat skor kesehatan finansialmu.',
      step6_title: 'Keamanan Data',
      step6_content: 'Semua data tersimpan aman di cloud. Kamu bisa ekspor atau reset kapan saja.',
      pro_tip_title: 'PRO-TIP: ANALISIS STRUK',
      pro_tip_content: 'Klik ikon klip kertas di chat, lalu foto struk belanjamu. AI akan membaca item dan harganya otomatis!',
      btn_done: 'Saya Mengerti, Mulai!'
    }
  },
  en: {
    language: 'en',
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      add: 'Add',
      loading: 'Loading...',
      error: 'An error occurred',
      success: 'Success',
      settings: 'Settings',
      profile: 'Profile',
      accounts: 'Accounts',
      budget: 'Budget',
      recurring: 'Recurring',
      categories: 'Categories',
      system: 'System',
      help: 'Help',
      logout: 'Logout',
      sure: 'Sure?',
      done: 'Done',
      income: 'Income',
      expense: 'Expense',
      cash: 'Cash',
      savings: 'Savings',
      investment: 'Investment',
      liability: 'Liability',
      daily: 'Daily',
      weekly: 'Weekly',
      monthly: 'Monthly',
      yearly: 'Yearly'
    },
    auth: {
      title: 'Welcome Back',
      subtitle: 'Your Personal AI Finance Assistant',
      method_email: 'Email / User',
      method_phone: 'Phone Number',
      email_label: 'Email or Username',
      email_placeholder: 'name@email.com or @username',
      password_label: 'Password',
      btn_login: 'Login Now',
      btn_signup: 'Create Account',
      btn_wait: 'Please Wait...',
      switch_signup: "Don't have an account? Sign Up",
      switch_login: 'Already have an account? Login',
      google_login: 'Continue with Google',
      phone_label: 'WhatsApp Number',
      otp_label: 'OTP Code',
      btn_send_otp: 'Send OTP Code',
      btn_verify_otp: 'Verify & Login',
      btn_sending: 'Sending...',
      phone_wrong: 'Change Number?',
      setup_username_title: 'One More Step!',
      setup_username_desc: 'Choose a unique username for your identity.',
      username_label: 'Username',
      username_placeholder: 'choose_username',
      username_available: 'Username available!',
      btn_saving: 'Saving...',
      btn_save_continue: 'Save & Continue',
      agree_prefix: 'By logging in, you agree to our',
      agree_tos: 'Terms of Service',
      agree_and: 'and',
      agree_privacy: 'Privacy Policy',
      privacy_title: 'Privacy Policy',
      tos_title: 'Terms & Conditions',
      new_tab: 'Open in New Tab',
      db_checking: 'Checking Connection...',
      db_online: 'System Online',
      db_offline: 'System Offline',
      error_agreed: 'You must agree to the terms & conditions.',
      error_google: 'Failed to login with Google.',
      error_phone: 'Failed to login with phone number.',
      error_login: 'Login failed. Please check your data.',
      error_username_short: 'Minimum 3 characters',
      error_username_taken: 'Username already taken'
    },
    landing: {
      nav_ai: 'AI Magic',
      nav_comparison: 'Comparison',
      nav_features: 'Features',
      nav_start: 'Start Now',
      hero_badge: 'Future of Finance Assistant',
      hero_title_1: 'Let AI',
      hero_title_2: 'Handle It.',
      hero_desc: 'Manage finances as easy as chatting. Use voice, receipt photos, or regular chat. Our AI will organize everything for you.',
      hero_cta: 'Try for Free Now',
      hero_trust: 'Trusted by 10,000+ Users',
      comp_title: 'Why Switch to direkapin?',
      comp_old_title: 'Old Way',
      comp_old_1: 'Manual input one by one',
      comp_old_2: 'Forget to record because it is complicated',
      comp_old_3: 'Confused by complex charts',
      comp_old_4: "Don't know where the money goes",
      comp_new_title: 'direkapin Way',
      comp_new_1: 'Just talk or take a photo',
      comp_new_2: 'AI records automatically & fast',
      comp_new_3: 'Human language insights',
      comp_new_4: 'Financial health maintained',
      magic_badge: 'Omni-Voice Technology',
      magic_title_1: 'Just Talk,',
      magic_title_2: 'No Need to',
      magic_title_3: 'Type.',
      magic_desc: 'Use natural voice commands. "Lunch 50k using BCA". AI immediately understands the account, category, and amount.',
      magic_voice_title: 'Voice Recording',
      magic_voice_desc: 'Record voice commands anytime.',
      magic_ocr_title: 'Smart OCR',
      magic_ocr_desc: 'Photo receipts, AI extracts the data.',
      feat_title_1: 'Dashboard',
      feat_title_2: 'Neo-Brutalism.',
      feat_desc: 'Bold functional design. All important information is clearly visible without distraction.',
      feat_pie_title: 'Expense Anatomy',
      feat_pie_desc: 'See where your money goes.',
      feat_asset_title: 'Asset Management',
      feat_asset_desc: 'Monitor all accounts in one place.',
      health_report_title: 'Health Report',
      health_report_desc: 'Get a financial health score every month.',
      health_budget_title: 'Smart Budgeting',
      health_budget_desc: 'AI warns if spending is excessive.',
      health_audit_title: 'Audit Log',
      health_audit_desc: 'All changes are recorded transparently.',
      cta_title_1: 'Ready to Take',
      cta_title_2: 'Control of',
      cta_title_3: 'Your Finances?',
      cta_desc: 'Join thousands of people who have experienced the ease of managing money with the help of AI.',
      cta_btn: 'Start Recording Now',
      footer_desc: 'AI-powered personal finance assistant that helps you manage money smarter and easier.',
      footer_legal: 'Legal',
      footer_privacy: 'Privacy Policy',
      footer_tos: 'Terms & Conditions',
      footer_contact: 'Contact Us',
      footer_status: 'All Systems Operational'
    },
    dashboard: {
      title: 'Financial Dashboard',
      net_worth: 'Total Net Worth',
      savings_rate: 'Savings Rate',
      liabilities: 'Total Liabilities',
      networth_trend: 'Net Worth Trend (6 Months)',
      asset_allocation: 'Asset Allocation',
      history: 'Transaction History',
      audit_log: 'System Audit Log',
      no_data: 'No data yet',
      no_accounts: 'No accounts found',
      refresh: 'Refresh Data',
      filter: 'Filter Data',
      customize: 'Customize Layout',
      generate_report: 'Generate Monthly Report'
    },
    chat: {
      input_placeholder: 'Type transaction or ask something...',
      voice_mode: 'Omni-Voice Mode',
      manual_entry: 'Manual Entry',
      attachment_ready: 'Ready for AI analysis'
    },
    settings: {
      profile_image: 'Profile Picture / Icon',
      display_name: 'Display Name',
      username: 'Unique Username',
      email: 'Email Address',
      phone: 'WhatsApp Number',
      session_security: 'Session Security',
      account_name_placeholder: 'Account Name (e.g., BCA, Wallet)',
      balance_placeholder: 'Current Balance',
      currency: 'Currency',
      localization: 'Localization & Regional',
      language: 'App Language',
      backup_brain: 'Backup Brain (Backup AI)',
      recurring_name_placeholder: 'Bill Name (e.g., Netflix)',
      category_name_placeholder: 'New Category Name',
      btn_save_schedule: 'Schedule Routine',
      btn_update_schedule: 'Update Routine'
    },
    report: {
      title: 'Financial Health Report',
      period: 'Period',
      net_savings: 'Net Savings',
      savings_rate: 'Savings Rate',
      health_score: 'Health Score',
      health_good: 'Very Healthy',
      health_warn: 'Needs Attention',
      health_critical: 'Critical',
      ai_analysis: 'AI Brain Analysis',
      top_expense: 'Top Expense',
      top_income: 'Top Income',
      expense_anatomy: 'Expense Anatomy',
      budget_analysis: 'Budget Analysis',
      expert_recommendations: 'Expert Recommendations',
      no_data: 'No expense data',
      no_budget: 'No budget set'
    },
    tutorial: {
      title: 'direkapin Quick Guide',
      subtitle: 'Master your finance assistant in 1 minute',
      step1_title: 'Set Up Accounts',
      step1_content: 'Go to Settings > Accounts. Add all banks, e-wallets, or cash you have.',
      step2_title: 'Record via Chat',
      step2_content: 'Just type like a regular chat: "Lunch 50k using BCA". AI will automatically record it.',
      step3_title: 'Omni-Voice Mode',
      step3_content: 'Too lazy to type? Click the yellow button in chat. Just talk, AI will understand immediately.',
      step4_title: 'Set Budget',
      step4_content: 'Set monthly limits in Settings > Budget so AI can remind you if you overspend.',
      step5_title: 'Monthly Report',
      step5_content: 'Click the document icon on the Dashboard to see your financial health score.',
      step6_title: 'Data Security',
      step6_content: 'All data is securely stored in the cloud. You can export or reset anytime.',
      pro_tip_title: 'PRO-TIP: RECEIPT ANALYSIS',
      pro_tip_content: 'Click the paperclip icon in chat, then take a photo of your shopping receipt. AI will read the items and prices automatically!',
      btn_done: "I Understand, Let's Start!"
    }
  }
};
```

## File: /services/supabase.ts
```ts
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || '';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const authService = {
  async testConnection() {
    try {
      const { data, error } = await supabase.from('profiles').select('count', { count: 'exact', head: true });
      if (error) throw error;
      return { success: true, message: 'Connected to Supabase' };
    } catch (err: any) {
      return { success: false, message: err.message };
    }
  },

  async getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  },

  async getProfile(userId: string) {
    return await supabase.from('profiles').select('*').eq('id', userId).single();
  },

  async updateUsername(userId: string, email: string, username: string) {
    return await supabase.from('profiles').upsert({ id: userId, email, username });
  },

  async checkUsernameAvailability(username: string) {
    const { data, error } = await supabase.from('profiles').select('username').eq('username', username);
    return { isAvailable: !error && data.length === 0 };
  },

  async getEmailByUsername(username: string) {
    const { data, error } = await supabase.from('profiles').select('email').eq('username', username).single();
    return { email: data?.email, error };
  },

  async signInWithPhone(phone: string) {
    return await supabase.auth.signInWithOtp({ phone });
  },

  async verifyOtp(phone: string, token: string) {
    return await supabase.auth.verifyOtp({ phone, token, type: 'sms' });
  },

  async signOut() {
    return await supabase.auth.signOut();
  }
};
```

## File: /services/financeService.ts
```ts
import { supabase } from './supabase';
import { Transaction, Account, RecurringTransaction, Budget, MonthlyReport, AuditLog } from '../types';

export const financeService = {
  // Transactions
  async getTransactions(userId: string) {
    return await supabase.from('transactions').select('*').eq('userId', userId).order('date', { ascending: false });
  },

  async addTransaction(transaction: Omit<Transaction, 'id'>) {
    const { data, error } = await supabase.from('transactions').insert(transaction).select().single();
    if (!error) await this.logAudit(transaction.userId!, 'CREATE_TRANSACTION', `Added ${transaction.type}: ${transaction.description}`);
    return { data, error };
  },

  async updateTransaction(id: string, transaction: Partial<Transaction>, userId: string) {
    const { data, error } = await supabase.from('transactions').update(transaction).eq('id', id).select().single();
    if (!error) await this.logAudit(userId, 'UPDATE_TRANSACTION', `Updated transaction: ${id}`);
    return { data, error };
  },

  async deleteTransaction(id: string, userId: string) {
    const { error } = await supabase.from('transactions').delete().eq('id', id);
    if (!error) await this.logAudit(userId, 'DELETE_TRANSACTION', `Deleted transaction: ${id}`);
    return { error };
  },

  // Accounts
  async getAccounts(userId: string) {
    return await supabase.from('accounts').select('*').eq('userId', userId);
  },

  async addAccount(account: Omit<Account, 'id'>) {
    const { data, error } = await supabase.from('accounts').insert(account).select().single();
    if (!error) await this.logAudit(account.userId!, 'CREATE_ACCOUNT', `Added account: ${account.name}`);
    return { data, error };
  },

  async updateAccount(id: string, account: Partial<Account>, userId: string) {
    const { data, error } = await supabase.from('accounts').update(account).eq('id', id).select().single();
    if (!error) await this.logAudit(userId, 'UPDATE_ACCOUNT', `Updated account: ${id}`);
    return { data, error };
  },

  async deleteAccount(id: string, userId: string) {
    const { error } = await supabase.from('accounts').delete().eq('id', id);
    if (!error) await this.logAudit(userId, 'DELETE_ACCOUNT', `Deleted account: ${id}`);
    return { error };
  },

  // Recurring
  async getRecurringTransactions(userId: string) {
    return await supabase.from('recurring_transactions').select('*').eq('userId', userId);
  },

  async addRecurringTransaction(recurring: Omit<RecurringTransaction, 'id'>) {
    const { data, error } = await supabase.from('recurring_transactions').insert(recurring).select().single();
    if (!error) await this.logAudit(recurring.userId!, 'CREATE_RECURRING', `Added recurring: ${recurring.description}`);
    return { data, error };
  },

  async updateRecurringTransaction(id: string, recurring: Partial<RecurringTransaction>, userId: string) {
    const { data, error } = await supabase.from('recurring_transactions').update(recurring).eq('id', id).select().single();
    if (!error) await this.logAudit(userId, 'UPDATE_RECURRING', `Updated recurring: ${id}`);
    return { data, error };
  },

  // Audit Logs
  async getAuditLogs(userId: string) {
    return await supabase.from('audit_logs').select('*').eq('userId', userId).order('timestamp', { ascending: false }).limit(50);
  },

  async logAudit(userId: string, action: string, description: string) {
    return await supabase.from('audit_logs').insert({ userId, action, description });
  },

  // Monthly Reports
  async getMonthlyReports(userId: string) {
    return await supabase.from('monthly_reports').select('*').eq('userId', userId).order('month', { ascending: false });
  },

  async saveMonthlyReport(report: Omit<MonthlyReport, 'id'>) {
    return await supabase.from('monthly_reports').insert(report).select().single();
  }
};
```

## File: /services/geminiService.ts
```ts
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, AppSettings } from '../types';

const genAI = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export const geminiService = {
  async analyzeTransaction(input: string, context: { accounts: any[], categories: any[], settings: AppSettings }) {
    const model = genAI.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Analyze this financial transaction input: "${input}". 
      Context: 
      - Accounts: ${JSON.stringify(context.accounts.map(a => ({ id: a.id, name: a.name })))}
      - Categories: ${JSON.stringify(context.categories.map(c => c.name))}
      - Current Date: ${new Date().toISOString()}
      - Language: ${context.settings.language === 'id' ? 'Indonesian' : 'English'}
      
      Extract: description, amount, type (income/expense/transfer), category, accountId, targetAccountId (if transfer).
      If account or category is not found, pick the most relevant one from the list.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            amount: { type: Type.NUMBER },
            type: { type: Type.STRING, enum: ['income', 'expense', 'transfer'] },
            category: { type: Type.STRING },
            accountId: { type: Type.STRING },
            targetAccountId: { type: Type.STRING },
            date: { type: Type.STRING }
          },
          required: ['description', 'amount', 'type', 'category', 'accountId']
        }
      }
    });

    const response = await model;
    return JSON.parse(response.text || '{}');
  },

  async analyzeReceipt(base64Image: string, mimeType: string, context: { accounts: any[], categories: any[], settings: AppSettings }) {
    const model = genAI.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          inlineData: {
            data: base64Image,
            mimeType: mimeType
          }
        },
        {
          text: `Analyze this receipt image. Extract all items as a single transaction if possible, or the most significant one.
          Context:
          - Accounts: ${JSON.stringify(context.accounts.map(a => ({ id: a.id, name: a.name })))}
          - Categories: ${JSON.stringify(context.categories.map(c => c.name))}
          - Language: ${context.settings.language === 'id' ? 'Indonesian' : 'English'}`
        }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            amount: { type: Type.NUMBER },
            type: { type: Type.STRING, enum: ['income', 'expense', 'transfer'] },
            category: { type: Type.STRING },
            accountId: { type: Type.STRING },
            date: { type: Type.STRING }
          },
          required: ['description', 'amount', 'type', 'category', 'accountId']
        }
      }
    });

    const response = await model;
    return JSON.parse(response.text || '{}');
  },

  async getFinancialAdvice(data: { transactions: Transaction[], budgets: any[], settings: AppSettings }) {
    const model = genAI.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `You are a professional financial advisor. Analyze this data and provide 3-5 concise, actionable tips.
      Data: ${JSON.stringify(data)}
      Language: ${data.settings.language === 'id' ? 'Indonesian' : 'English'}
      Format: Markdown list.`,
    });

    const response = await model;
    return response.text;
  }
};
```

## File: /services/googleSheetsService.ts
```ts
// This is a placeholder for Google Sheets integration
// In a real app, this would use the Google Sheets API via a backend or OAuth

export const googleSheetsService = {
  async exportToSheets(data: any, accessToken: string) {
    console.log('Exporting to Google Sheets...', data);
    // Implementation would go here
    return { success: true };
  }
};
```

## File: /App.tsx
```tsx
import { AppMode, Transaction, ChatMessage, AppSettings, Account, RecurringTransaction, Budget, Category, MonthlyReport, AppLanguage, CurrencyConfig } from './types';
import { financeService } from './services/financeService';
import { geminiService } from './services/geminiService';
import { supabase, isSupabaseConfigured, authService } from './services/supabase';
import { translations } from './translations';
import ChatInterface from './components/ChatInterface';
import FinancialDashboard from './components/FinancialDashboard';
import LiveVoiceSession from './components/LiveVoiceSession';
import SettingsModal from './components/SettingsModal';
import TutorialModal from './components/TutorialModal';
import MonthlyReportModal from './components/MonthlyReportModal';
import Auth from './components/Auth';
import LandingPage from './components/LandingPage';
import React, { useState, useEffect, useCallback, useMemo } from 'react';

const App: React.FC = () => {
  const [session, setSession] = useState<any>(null);
  const [mode, setMode] = useState<AppMode>(AppMode.Chat);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recurringTransactions, setRecurringTransactions] = useState<RecurringTransaction[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'profile' | 'accounts' | 'budget' | 'recurring' | 'categories' | 'system' | 'help'>('profile');
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [successBubble, setSuccessBubble] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<MonthlyReport | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  
  const t = useMemo(() => {
    const lang = settings?.language || 'id';
    return translations[lang];
  }, [settings?.language]);

  const formatCurrency = useCallback((val: number) => {
    if (!settings) return val.toString();
    return new Intl.NumberFormat(settings.currency.locale, {
      style: 'currency',
      currency: settings.currency.code,
      maximumFractionDigits: settings.currency.code === 'IDR' ? 0 : 2
    }).format(val);
  }, [settings]);

  const [helpButtonPos, setHelpButtonPos] = useState({ x: 24, y: 24 }); // left, bottom
  const [isDraggingHelp, setIsDraggingHelp] = useState(false);
  const [isOverTrash, setIsOverTrash] = useState(false);
  const dragStartRef = React.useRef({ x: 0, y: 0, btnX: 0, btnY: 0, moved: false });

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (!session) {
        setTransactions([]); setAccounts([]); setSettings(null); setMessages([]);
        setMode(AppMode.Chat); setIsSettingsOpen(false); setSuccessBubble(null);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const refreshAppData = useCallback(async () => {
    if (!session || !isSupabaseConfigured) return;
    setIsSyncing(true);
    try {
      const [transData, acctData, recData, settingsData] = await Promise.all([
        financeService.getTransactions(),
        financeService.getAccounts(),
        financeService.getRecurringTransactions(),
        financeService.getSettings()
      ]);
      setTransactions(transData);
      setAccounts(acctData);
      setRecurringTransactions(recData);
      setSettings(settingsData);
      return { transactions: transData, accounts: acctData, settings: settingsData };
    } catch (e: any) {
      setDbError(e.message || "Gagal sinkronisasi data.");
    } finally { setIsSyncing(false); }
  }, [session]);

  const triggerSuccess = (msg: string) => {
    setSuccessBubble(msg);
    setTimeout(() => setSuccessBubble(null), 3000);
  };

  const handleResetData = async () => {
    setIsTyping(true);
    try {
      await financeService.resetAllData();
      await refreshAppData();
      setMessages([{ 
        id: 'reset-done', 
        role: 'assistant', 
        content: t.language === 'en' ? "💥 **SYSTEM HAS BEEN RESET.** All transaction data, accounts, and settings have been permanently deleted." : "💥 **SISTEM TELAH DIRESET.** Seluruh data transaksi, akun, dan pengaturan telah dihapus secara permanen.", 
        timestamp: new Date() 
      }]);
      triggerSuccess(t.language === 'en' ? "Database Cleared! 🧹" : "Database Dibersihkan! 🧹");
    } catch (err: any) {
      setMessages(prev => [...prev, { id: 'err', role: 'assistant', content: (t.language === 'en' ? "❌ Reset failed: " : "❌ Gagal reset: ") + err.message, timestamp: new Date() }]);
    } finally { setIsTyping(false); }
  };

  const executeAiIntent = async (name: string, args: any) => {
    if (!settings) return "Sistem belum siap.";

    try {
      if (name === 'recordTransaction') {
        const data = { ...args, amount: Number(args.amount) };
        let targetAccount = accounts.find(a => a.id === data.accountId);
        if (!targetAccount) {
           targetAccount = accounts.find(a => a.name.toLowerCase().includes(String(data.accountId).toLowerCase())) 
                          || accounts.find(a => a.type === 'cash' || a.type === 'bank') 
                          || accounts[0];
           data.accountId = targetAccount.id;
        }
        await financeService.saveTransaction(data);
        await refreshAppData();
        triggerSuccess(t.common.success);
        return t.language === 'en' 
          ? `✅ **${data.description || data.category}** worth **${formatCurrency(data.amount)}** recorded in **${targetAccount?.name}**.`
          : `✅ **${data.description || data.category}** senilai **${formatCurrency(data.amount)}** dicatat di **${targetAccount?.name}**.`;
      }
      
      if (name === 'setRecurring') {
        const newItem: RecurringTransaction = {
          id: 'rec_' + Date.now(),
          description: args.description,
          amount: Number(args.amount),
          frequency: args.frequency || 'monthly',
          category: args.category || 'Lainnya',
          accountId: args.accountId,
          type: args.type || 'expense',
          startDate: new Date().toISOString(),
          nextExecution: new Date().toISOString(),
          isActive: true,
          dayOfMonth: args.dayOfMonth ? Number(args.dayOfMonth) : undefined,
          dayOfWeek: args.dayOfWeek ? Number(args.dayOfWeek) : undefined
        };
        if (!accounts.some(a => a.id === newItem.accountId)) {
           const defAcc = accounts.find(a => a.name.toLowerCase().includes(String(args.accountId).toLowerCase())) || accounts[0];
           newItem.accountId = defAcc.id;
        }
        await financeService.saveRecurringTransaction(newItem);
        await refreshAppData();
        triggerSuccess(t.common.success);
        return t.language === 'en'
          ? `⏰ Routine **${newItem.description}** of **${formatCurrency(newItem.amount)}** scheduled.`
          : `⏰ Rutinitas **${newItem.description}** sebesar **${formatCurrency(newItem.amount)}** dijadwalkan.`;
      }

      if (name === 'manageCategory') {
        let newCategories = [...settings.categories];
        if (args.action === 'add') {
          if (!newCategories.some(c => c.name.toLowerCase() === args.name.toLowerCase())) {
            newCategories.push({ name: args.name, type: args.type || 'expense' });
          }
        } else if (args.action === 'delete') {
          newCategories = newCategories.filter(c => c.name.toLowerCase() !== args.name.toLowerCase());
        }
        const newSettings = { ...settings, categories: newCategories };
        await financeService.saveSettings(newSettings);
        setSettings(newSettings);
        triggerSuccess(t.language === 'en' ? "Category Updated! 🏷️" : "Kategori Diupdate! 🏷️");
        return t.language === 'en'
          ? `🏷️ Category **${args.name}** has been **${args.action === 'add' ? 'added' : 'deleted'}**.`
          : `🏷️ Kategori **${args.name}** telah **${args.action === 'add' ? 'ditambahkan' : 'dihapus'}**.`;
      }

      if (name === 'setBudget') {
        let newBudgets = [...settings.budgets];
        newBudgets = newBudgets.filter(b => b.category.toLowerCase() !== args.category.toLowerCase());
        newBudgets.push({ category: args.category, limit: Number(args.limit) });
        const newSettings = { ...settings, budgets: newBudgets };
        await financeService.saveSettings(newSettings);
        setSettings(newSettings);
        triggerSuccess(t.language === 'en' ? "Budget Set! 🎯" : "Budget Diatur! 🎯");
        return t.language === 'en'
          ? `🎯 Budget for category **${args.category}** set to **${formatCurrency(args.limit)}**.`
          : `🎯 Budget untuk kategori **${args.category}** diatur ke **${formatCurrency(args.limit)}**.`;
      }

      if (name === 'manageAccount') {
        let newAccounts = [...accounts];
        if (args.action === 'add') {
          const newAcc: Account = { 
            id: 'acc_' + Date.now(), 
            name: args.name, 
            type: args.type || 'bank', 
            balance: Number(args.balance || 0) 
          };
          newAccounts.push(newAcc);
        } else if (args.action === 'edit') {
          newAccounts = newAccounts.map(a => a.id === args.id ? { ...a, balance: Number(args.balance ?? a.balance), name: args.name ?? a.name } : a);
        } else if (args.action === 'delete') {
          newAccounts = newAccounts.filter(a => a.id !== args.id);
        }
        await financeService.updateAccountBalances(newAccounts);
        await refreshAppData();
        triggerSuccess(t.language === 'en' ? "Account Updated! 💳" : "Akun Diupdate! 💳");
        return t.language === 'en'
          ? `💳 Account **${args.name || 'related'}** successfully **${args.action === 'add' ? 'created' : args.action === 'edit' ? 'changed' : 'deleted'}**.`
          : `💳 Akun **${args.name || 'terkait'}** berhasil **${args.action === 'add' ? 'dibuat' : args.action === 'edit' ? 'diubah' : 'dihapus'}**.`;
      }

      if (name === 'updateProfile') {
        const s = { ...settings, userName: args.name };
        await financeService.saveSettings(s);
        setSettings(s);
        return t.language === 'en' ? `Your name has been changed to **${args.name}**.` : `Nama kamu diganti jadi **${args.name}**.`;
      }

      return "Aksi diproses.";
    } catch (err: any) {
      return `❌ Gagal: ${err.message}`;
    }
  };

  const generateDynamicReport = () => {
    if (!settings) return;
    const cycle = financeService.getBudgetCycleRange(settings.budgetResetDay);
    const cycleTransactions = transactions.filter(t => {
      const d = new Date(t.date).getTime();
      return d >= cycle.start.getTime() && d <= cycle.end.getTime();
    });
    const summary = financeService.getSummary(cycleTransactions, accounts);
    const savingsRate = summary.totalIncome > 0 ? ((summary.totalIncome - summary.totalExpenses) / summary.totalIncome) * 100 : 0;
    let score = 50;
    if (savingsRate > 20) score += 20;
    if (savingsRate > 40) score += 15;
    if (summary.totalExpenses < summary.totalIncome) score += 15;
    else score -= 30;
    const expenses = cycleTransactions.filter(t => t.type === 'expense').sort((a,b) => b.amount - a.amount);
    const incomes = cycleTransactions.filter(t => t.type === 'income').sort((a,b) => b.amount - a.amount);

    setActiveReport({
      month: `${cycle.start.toISOString().split('T')[0]}|${cycle.end.toISOString().split('T')[0]}`,
      summary,
      budgetUsage: settings?.budgets.map(b => {
        const spent = cycleTransactions.filter(t => t.category === b.category && t.type === 'expense').reduce((s, t) => s + t.amount, 0);
        return { category: b.category, limit: b.limit, spent };
      }) || [],
      healthScore: Math.min(Math.max(score, 0), 100),
      insights: score > 70 
        ? (t.language === 'en' ? `Your finances are very healthy!` : `Keuanganmu sangat sehat!`)
        : (t.language === 'en' ? `There is pressure on spending.` : `Ada tekanan pada pengeluaran.`),
      tips: t.language === 'en' ? ['Evaluate variable spending', 'Use autodebit'] : ['Evaluasi pengeluaran variabel', 'Gunakan autodebit'],
      generatedAt: new Date().toISOString(),
      topExpense: expenses[0] ? { description: expenses[0].description, amount: expenses[0].amount, category: expenses[0].category } : undefined,
      topIncome: incomes[0] ? { description: incomes[0].description, amount: incomes[0].amount, category: incomes[0].category } : undefined
    });
  };

  const handleSendMessage = async (text: string, attachment?: string, mimeType?: string) => {
    if (!text.trim() && !attachment) return;
    if (!settings) return;
    if (text.trim().toUpperCase() === 'SAYA SETUJU HAPUS DATA') {
      await handleResetData();
      return;
    }
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: text, attachment, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);
    try {
      const res = await geminiService.chatWithAgent(text, accounts, settings.categories, messages, settings.language, attachment, mimeType);
      let assistantResponse = res.text;
      if (res.functionCalls && res.functionCalls.length > 0) {
        const executionResults = [];
        for (const fc of res.functionCalls) {
          const status = await executeAiIntent(fc.name, fc.args);
          executionResults.push(status);
        }
        assistantResponse = assistantResponse ? `${assistantResponse}\n\n${executionResults.join('\n')}` : executionResults.join('\n');
      }
      const assistantMsg: ChatMessage = { 
        id: Date.now().toString(), 
        role: 'assistant', 
        content: assistantResponse || (t.language === 'en' ? "Okay, recorded!" : "Oke, sudah dicatat!"), 
        timestamp: new Date(),
        isBackup: res.isBackup 
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', content: t.language === 'en' ? "⚠️ Sorry, there is an AI connection issue." : "⚠️ Maaf, ada kendala koneksi AI.", timestamp: new Date() }]);
    } finally { setIsTyping(false); }
  };

  useEffect(() => {
    if (!session) return;
    refreshAppData().then(data => {
      if (data?.settings && messages.length === 0) {
        geminiService.generateWelcomeInsight(data.settings.userName, data.transactions, data.accounts, data.settings.language).then(welcome => {
          setMessages([{ id: 'welcome', role: 'assistant', content: welcome, timestamp: new Date() }]);
        });
      }
    });
  }, [session]);

  if (!isSupabaseConfigured || dbError) return <div className="flex items-center justify-center min-h-screen bg-retro-cream p-10 text-center"><div className="bg-white border-4 border-retro-black p-8 rounded-[40px] shadow-[12px_12px_0_0_#000] space-y-4"><h1 className="text-xl font-black uppercase">Database Error</h1><button onClick={() => window.location.reload()} className="px-6 py-3 bg-retro-indigo text-white border-2 border-retro-black rounded-xl font-black uppercase text-[10px]">Coba Lagi</button></div></div>;
  
  // Public Routes (Privacy & ToS)
  if (window.location.pathname === '/privacy' || window.location.pathname === '/privacy.html') {
    return (
      <div className="bg-retro-cream min-h-screen p-8 font-sans">
        <div className="max-w-3xl mx-auto bg-white border-4 border-retro-black p-8 rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
          <h1 className="text-3xl font-black uppercase mb-6 border-b-4 border-retro-black pb-4">Kebijakan Privasi</h1>
          <div className="space-y-6 text-sm font-medium text-slate-600 leading-relaxed">
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">1. Pendahuluan</h4>
              <p>Kebijakan Privasi ini menjelaskan bagaimana <strong>direkapin</strong> ("Kami") mengumpulkan, menggunakan, dan melindungi informasi Anda saat menggunakan aplikasi kami. Kami berkomitmen untuk melindungi data pribadi Anda sesuai dengan standar keamanan industri.</p>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">2. Data yang Kami Kumpulkan</h4>
              <p>Kami mengumpulkan informasi yang Anda berikan secara langsung, termasuk namun tidak terbatas pada:</p>
              <ul className="list-disc ml-4 space-y-1">
                <li>Informasi Profil: Nama dan alamat email (melalui Google OAuth atau pendaftaran manual).</li>
                <li>Data Keuangan: Catatan transaksi, saldo akun, anggaran, dan kategori keuangan.</li>
                <li>Data Multimodal: Gambar struk belanja atau dokumen PDF yang Anda unggah untuk dianalisis oleh AI.</li>
              </ul>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">3. Penggunaan Data & Google API</h4>
              <p>Data Anda digunakan secara eksklusif untuk menyediakan layanan manajemen keuangan. Penggunaan informasi yang diterima dari Google API akan mematuhi <em>Google API Service User Data Policy</em>, termasuk persyaratan Penggunaan Terbatas (Limited Use).</p>
              <p>Kami menggunakan model bahasa besar (LLM) seperti Google Gemini untuk memproses data teks dan gambar guna memberikan klasifikasi transaksi otomatis.</p>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">4. Keamanan & Penyimpanan</h4>
              <p>Semua data disimpan menggunakan infrastruktur cloud terenkripsi (Supabase/PostgreSQL). Kami menerapkan protokol keamanan ketat untuk mencegah akses tidak sah, perubahan, atau pengungkapan data Anda.</p>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">5. Hak Pengguna & Penghapusan Data</h4>
              <p>Anda berhak mengakses, memperbaiki, atau menghapus data Anda kapan saja. Fitur "Reset Data" di aplikasi memungkinkan Anda menghapus seluruh riwayat transaksi secara permanen dari server kami.</p>
            </section>
          </div>
          <button onClick={() => window.location.href = '/'} className="mt-8 px-6 py-3 bg-retro-indigo text-white border-2 border-retro-black rounded-xl font-black uppercase text-xs shadow-[4px_4px_0_0_#000]">Kembali ke App</button>
        </div>
      </div>
    );
  }

  if (window.location.pathname === '/tos' || window.location.pathname === '/tos.html') {
    return (
      <div className="bg-retro-cream min-h-screen p-8 font-sans">
        <div className="max-w-3xl mx-auto bg-white border-4 border-retro-black p-8 rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)]">
          <h1 className="text-3xl font-black uppercase mb-6 border-b-4 border-retro-black pb-4">Syarat & Ketentuan</h1>
          <div className="space-y-6 text-sm font-medium text-slate-600 leading-relaxed">
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">1. Perjanjian Pengguna</h4>
              <p>Dengan mengakses atau menggunakan <strong>direkapin</strong>, Anda menyatakan bahwa Anda telah membaca, memahami, dan setuju untuk terikat oleh Syarat dan Ketentuan ini.</p>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">2. Deskripsi Layanan</h4>
              <p>direkapin adalah platform asisten keuangan berbasis Kecerdasan Buatan (AI). Layanan ini mencakup pencatatan transaksi, analisis dokumen keuangan, dan penyediaan wawasan (insights) keuangan pribadi.</p>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">3. Batasan Tanggung Jawab</h4>
              <p>Layanan ini disediakan "sebagaimana adanya". Kami tidak memberikan jaminan atas akurasi mutlak dari analisis AI. Keputusan finansial yang diambil berdasarkan informasi dari aplikasi ini adalah tanggung jawab penuh pengguna. Kami tidak bertanggung jawab atas kerugian finansial yang mungkin timbul.</p>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">4. Kekayaan Intelektual</h4>
              <p>Seluruh konten, logo, desain, dan algoritma AI dalam aplikasi ini adalah milik intelektual direkapin dan dilindungi oleh undang-undang hak cipta yang berlaku.</p>
            </section>
            <section className="space-y-2">
              <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">5. Pemutusan Layanan</h4>
              <p>Kami berhak untuk menangguhkan atau menghentikan akses Anda ke layanan jika ditemukan pelanggaran terhadap syarat dan ketentuan ini atau penyalahgunaan sistem.</p>
            </section>
          </div>
          <button onClick={() => window.location.href = '/'} className="mt-8 px-6 py-3 bg-retro-indigo text-white border-2 border-retro-black rounded-xl font-black uppercase text-xs shadow-[4px_4px_0_0_#000]">Kembali ke App</button>
        </div>
      </div>
    );
  }

  // Auth & Landing Page Logic
  if (!session) {
    if (showAuth) {
      return <Auth />;
    }
    return <LandingPage onLoginClick={() => setShowAuth(true)} />;
  }


  if (!settings) return <div className="flex items-center justify-center h-screen bg-retro-cream"><i className="fa-solid fa-spinner fa-spin text-4xl text-retro-indigo"></i></div>;

  return (
    <div className="flex h-screen bg-retro-cream dark:bg-slate-950 overflow-hidden font-sans transition-colors duration-300">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-72 bg-retro-yellow border-r-4 border-retro-black z-20">
        <div className="p-8 border-b-4 border-retro-black flex flex-col items-center text-center space-y-4">
          <div className="w-20 h-20 bg-white border-4 border-retro-black shadow-[6px_6px_0_0_#000] rounded-2xl flex items-center justify-center overflow-hidden">
            {isSyncing ? (
              <i className="fa-solid fa-spinner fa-spin text-3xl"></i>
            ) : settings?.profileImage ? (
              settings.profileImage.startsWith('fa-') ? (
                <i className={`fa-solid ${settings.profileImage} text-3xl text-retro-indigo`}></i>
              ) : (
                <img src={settings.profileImage} alt="Profile" className="w-full h-full object-cover" />
              )
            ) : (
              <i className="fa-solid fa-brain text-3xl"></i>
            )}
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tighter leading-none uppercase">direkapin</h1>
            <p className="text-[10px] font-black uppercase text-slate-600 mt-2 tracking-widest">AI Financial Agent</p>
          </div>
        </div>

        <nav className="flex-1 p-6 space-y-4 overflow-y-auto custom-scrollbar">
          <button 
            onClick={() => setMode(AppMode.Chat)} 
            className={`w-full p-4 border-4 border-retro-black rounded-2xl flex items-center space-x-4 transition-all ${mode === AppMode.Chat ? 'bg-retro-indigo text-white shadow-[6px_6px_0_0_#000]' : 'bg-white hover:bg-slate-50 shadow-[4px_4px_0_0_#000] active:translate-x-1 active:translate-y-1 active:shadow-none'}`}
          >
            <i className="fa-solid fa-message text-xl"></i>
            <span className="font-black uppercase text-sm tracking-tight">{t.common.chat}</span>
          </button>

          <button 
            onClick={() => setMode(AppMode.Dashboard)} 
            className={`w-full p-4 border-4 border-retro-black rounded-2xl flex items-center space-x-4 transition-all ${mode === AppMode.Dashboard ? 'bg-retro-indigo text-white shadow-[6px_6px_0_0_#000]' : 'bg-white hover:bg-slate-50 shadow-[4px_4px_0_0_#000] active:translate-x-1 active:translate-y-1 active:shadow-none'}`}
          >
            <i className="fa-solid fa-chart-line text-xl"></i>
            <span className="font-black uppercase text-sm tracking-tight">{t.common.dashboard}</span>
          </button>

          <div className="pt-8 pb-4">
            <p className="text-[10px] font-black uppercase text-slate-500 tracking-[3px] ml-2 mb-4">{t.common.settings}</p>
            <div className="space-y-3">
              <button onClick={() => { setSettingsTab('profile'); setIsSettingsOpen(true); }} className="w-full p-3 bg-white border-2 border-retro-black rounded-xl flex items-center space-x-3 text-[10px] font-black uppercase hover:bg-slate-50 transition-all">
                <i className="fa-solid fa-user w-5"></i>
                <span>{t.common.profile}</span>
              </button>
              <button onClick={() => { setSettingsTab('accounts'); setIsSettingsOpen(true); }} className="w-full p-3 bg-white border-2 border-retro-black rounded-xl flex items-center space-x-3 text-[10px] font-black uppercase hover:bg-slate-50 transition-all">
                <i className="fa-solid fa-credit-card w-5"></i>
                <span>{t.common.accounts}</span>
              </button>
              <button onClick={() => { setSettingsTab('budget'); setIsSettingsOpen(true); }} className="w-full p-3 bg-white border-2 border-retro-black rounded-xl flex items-center space-x-3 text-[10px] font-black uppercase hover:bg-slate-50 transition-all">
                <i className="fa-solid fa-bullseye w-5"></i>
                <span>{t.common.budget}</span>
              </button>
            </div>
          </div>
        </nav>

        <div className="p-6 border-t-4 border-retro-black space-y-3">
          <button onClick={() => setIsSettingsOpen(true)} className="w-full p-4 bg-white border-4 border-retro-black rounded-2xl flex items-center justify-center space-x-3 shadow-[4px_4px_0_0_#000] hover:bg-slate-50 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
            <i className="fa-solid fa-gear"></i>
            <span className="text-xs font-black uppercase">{t.common.settings}</span>
          </button>
          <button onClick={async () => { await authService.signOut(); window.location.reload(); }} className="w-full p-4 bg-retro-rose text-white border-4 border-retro-black rounded-2xl flex items-center justify-center space-x-3 shadow-[4px_4px_0_0_#000] hover:bg-rose-600 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
            <i className="fa-solid fa-right-from-bracket"></i>
            <span className="text-xs font-black uppercase">{t.common.logout}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative overflow-hidden lg:border-l-0 border-retro-black">
        {successBubble && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[100] animate-in slide-in-from-top duration-300">
            <div className="bg-emerald-500 border-4 border-retro-black px-6 py-3 rounded-2xl shadow-[6px_6px_0_0_#000] text-white text-xs font-black uppercase tracking-widest flex items-center">
              <i className="fa-solid fa-check-circle mr-3"></i>{successBubble}
            </div>
          </div>
        )}

        {/* Mobile Header (Hidden on Desktop) */}
        <header className="lg:hidden bg-retro-yellow border-b-2 border-retro-black p-4 flex items-center justify-between z-10">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-white border-4 border-retro-black shadow-[3px_3px_0_0_#000] rounded-xl flex items-center justify-center overflow-hidden">
              {isSyncing ? (
                <i className="fa-solid fa-spinner fa-spin text-xl"></i>
              ) : settings?.profileImage ? (
                settings.profileImage.startsWith('fa-') ? (
                  <i className={`fa-solid ${settings.profileImage} text-xl text-retro-indigo`}></i>
                ) : (
                  <img src={settings.profileImage} alt="Profile" className="w-full h-full object-cover" />
                )
              ) : (
                <i className="fa-solid fa-brain text-xl"></i>
              )}
            </div>
            <div><h1 className="text-xl font-extrabold tracking-tight leading-none">direkapin</h1><p className="text-[9px] font-black uppercase text-slate-500 mt-1">AI Financial Agent</p></div>
          </div>
          <div className="flex items-center space-x-2">
             <div className="relative group">
               <button onClick={() => setMode(AppMode.Chat)} className={`w-10 h-10 border-2 border-retro-black rounded-xl flex items-center justify-center ${mode === AppMode.Chat ? 'bg-retro-indigo text-white' : 'bg-white'} active:scale-90 transition-all`} title={t.common.chat}>
                 <i className="fa-solid fa-message text-xs"></i>
               </button>
             </div>
             <div className="relative group">
               <button onClick={() => setMode(AppMode.Dashboard)} className={`w-10 h-10 border-2 border-retro-black rounded-xl flex items-center justify-center ${mode === AppMode.Dashboard ? 'bg-retro-indigo text-white' : 'bg-white'} active:scale-90 transition-all`} title={t.common.dashboard}>
                 <i className="fa-solid fa-chart-line text-xs"></i>
               </button>
             </div>
             <div className="relative group">
               <button onClick={() => setIsSettingsOpen(true)} className="w-10 h-10 border-2 border-retro-black rounded-xl bg-white flex items-center justify-center active:scale-90 transition-all" title={t.common.settings}>
                 <i className="fa-solid fa-gear text-xs"></i>
               </button>
             </div>
          </div>
        </header>

        <main className="flex-1 overflow-hidden relative">
          <div className={`${mode === AppMode.Chat ? '' : 'hidden'} h-full`}>
             <ChatInterface 
               messages={messages} 
               isTyping={isTyping} 
               accounts={accounts} 
               categories={settings.categories} 
               profileImage={settings.profileImage}
               t={t}
               formatCurrency={formatCurrency}
               onSendMessage={handleSendMessage} 
               onEnterLiveMode={() => setMode(AppMode.LiveVoice)} 
               onManualTransaction={async t_data => { await financeService.saveTransaction(t_data); await refreshAppData(); triggerSuccess(t.common.success); }} 
             />
          </div>
          <div className={`${mode === AppMode.Dashboard ? '' : 'hidden'} h-full`}>
             <FinancialDashboard 
               transactions={transactions} 
               accounts={accounts} 
               budgets={settings.budgets} 
               recurringTransactions={recurringTransactions} 
               categories={settings.categories} 
               widgets={settings.dashboardWidgets} 
               budgetResetDay={settings.budgetResetDay} 
               t={t}
               formatCurrency={formatCurrency}
               onSync={refreshAppData} 
               onUpdateTransaction={financeService.updateTransaction} 
               onDeleteTransaction={financeService.deleteTransaction} 
               onUpdateWidgets={async w => { const s = {...settings, dashboardWidgets: w}; setSettings(s); await financeService.saveSettings(s); }} 
               isSyncing={isSyncing} 
               onGenerateReport={generateDynamicReport} 
             />
          </div>
          {mode === AppMode.LiveVoice && (
            <LiveVoiceSession 
              accounts={accounts} categories={settings.categories.map(c => c.name)} language={settings.language} onClose={() => setMode(AppMode.Chat)}
              onTransactionDetected={async data => executeAiIntent('recordTransaction', data)}
              onUpdateBalanceRequested={async (id, bal) => executeAiIntent('updateBalance', { accountId: id, balance: bal })}
              onBudgetDetected={async (cat, lim) => executeAiIntent('setBudget', { category: cat, limit: lim })}
              onRecurringDetected={async data => executeAiIntent('setRecurring', data)}
              onUpdateProfileRequested={async name => { await executeAiIntent('updateProfile', { name }); return true; }}
              onManageAccountRequested={async (act, data) => executeAiIntent('manageAccount', { action: act, ...data })}
              onManageCategoryRequested={async (act, data) => executeAiIntent('manageCategory', { action: act, ...data })}
            />
          )}
        </main>
      </div>
      {isSettingsOpen && <SettingsModal settings={settings} accounts={accounts} initialTab={settingsTab} onSave={async s => { setSettings(s); await financeService.saveSettings(s); setIsSettingsOpen(false); refreshAppData(); }} onUpdateAccounts={async accs => { await financeService.updateAccountBalances(accs); refreshAppData(); }} onInitiateReset={() => { setMode(AppMode.Chat); setIsSettingsOpen(false); setMessages(prev => [...prev, { id: 'warn', role: 'assistant', content: t.language === 'en' ? "⚠️ Type: **I AGREE TO DELETE DATA**" : "⚠️ Ketik: **SAYA SETUJU HAPUS DATA**", timestamp: new Date() }]); }} onOpenTutorial={() => setIsTutorialOpen(true)} onClose={() => setIsSettingsOpen(false)} onLogout={async () => { await authService.signOut(); window.location.reload(); }} />}
      {isTutorialOpen && <TutorialModal t={t} onClose={() => setIsTutorialOpen(false)} />}
      {activeReport && <MonthlyReportModal report={activeReport} t={t} formatCurrency={formatCurrency} onClose={() => setActiveReport(null)} />}
      
      {/* Floating Help Button */}
      {!isSettingsOpen && mode !== AppMode.LiveVoice && !settings?.hideHelpButton && (
        <>
          {isDraggingHelp && (
            <div 
              className={`fixed bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-retro-rose/20 to-transparent flex flex-col items-center justify-center transition-all z-[90] ${isOverTrash ? 'bg-retro-rose/40' : ''}`}
            >
              <div className={`w-24 h-24 rounded-full border-4 border-dashed flex flex-col items-center justify-center transition-all ${isOverTrash ? 'bg-retro-rose border-retro-black scale-125 text-white shadow-xl' : 'bg-white/20 border-white/40 text-white/40'}`}>
                <i className={`fa-solid ${isOverTrash ? 'fa-trash-arrow-up' : 'fa-trash'} text-3xl mb-1`}></i>
                <span className="text-[10px] font-black uppercase tracking-widest">{t.language === 'en' ? 'Discard' : 'Buang'}</span>
              </div>
            </div>
          )}
          <button 
            onPointerDown={(e) => {
              setIsDraggingHelp(true);
              dragStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                btnX: helpButtonPos.x,
                btnY: helpButtonPos.y,
                moved: false
              };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!isDraggingHelp) return;
              const dx = e.clientX - dragStartRef.current.x;
              const dy = e.clientY - dragStartRef.current.y;
              if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                dragStartRef.current.moved = true;
              }
              setHelpButtonPos({
                x: Math.max(10, Math.min(window.innerWidth - 60, dragStartRef.current.btnX + dx)),
                y: Math.max(10, Math.min(window.innerHeight - 60, dragStartRef.current.btnY - dy))
              });

              // Check if over trash area (bottom center)
              const isNearBottom = e.clientY > window.innerHeight - 150;
              const isNearCenter = Math.abs(e.clientX - window.innerWidth / 2) < 120;
              setIsOverTrash(isNearBottom && isNearCenter);
            }}
            onPointerUp={async (e) => {
              setIsDraggingHelp(false);
              (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
              
              if (isOverTrash && settings) {
                if (window.confirm(t.language === 'en' ? "Hide help button? You can reopen it via Settings > Help." : "Sembunyikan tombol panduan? Kamu bisa membukanya kembali lewat menu Pengaturan > Bantuan.")) {
                  const newSettings = { ...settings, hideHelpButton: true };
                  setSettings(newSettings);
                  await financeService.saveSettings(newSettings);
                  triggerSuccess(t.language === 'en' ? "Help button hidden! 🙈" : "Tombol panduan disembunyikan! 🙈");
                }
                setIsOverTrash(false);
                return;
              }

              if (!dragStartRef.current.moved) {
                setSettingsTab('help');
                setIsSettingsOpen(true);
              }
            }}
            style={{
              left: `${helpButtonPos.x}px`,
              bottom: `${helpButtonPos.y}px`,
              touchAction: 'none'
            }}
            className={`fixed w-12 h-12 bg-white dark:bg-slate-800 border-4 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0_0_#000] transition-all z-40 group ${isDraggingHelp ? 'cursor-grabbing scale-110 opacity-80' : 'cursor-move hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none'}`}
            title={t.language === 'en' ? "Help & Guide (Hold to move, drag down to discard)" : "Bantuan & Panduan (Tahan untuk geser, seret ke bawah untuk buang)"}
          >
            <i className="fa-solid fa-question text-retro-indigo group-hover:scale-110 transition-transform pointer-events-none"></i>
            <div className="absolute left-16 bg-retro-black text-white text-[8px] font-black uppercase px-3 py-1.5 rounded-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap border-2 border-retro-black shadow-[2px_2px_0_0_rgba(99,102,241,1)]">
              {t.language === 'en' ? 'Need Help?' : 'Butuh Bantuan?'}
            </div>
          </button>
        </>
      )}
    </div>
  );
};
export default App;
```

## File: /components/Auth.tsx
```tsx
import React, { useState, useEffect } from 'react';
import { supabase, authService } from '../services/supabase';
import { translations } from '../translations';
import { AppLanguage } from '../types';

const Auth: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [method, setMethod] = useState<'email' | 'phone'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [showOtp, setShowOtp] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [setupUsername, setSetupUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [isUsernameAvailable, setIsUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showTos, setShowTos] = useState(false);
  const [error, setError] = useState<{message: string, code?: string} | null>(null);
  const [dbStatus, setDbStatus] = useState<{loading: boolean, success: boolean, message: string}>({
    loading: true, success: false, message: ''
  });

  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('direkapin_landing_lang');
    return (saved as AppLanguage) || 'id';
  });

  const t = translations[lang];

  useEffect(() => {
    localStorage.setItem('direkapin_landing_lang', lang);
  }, [lang]);

  const toggleLang = () => {
    setLang(prev => prev === 'id' ? 'en' : 'id');
  };

  useEffect(() => {
    checkConnection();
  }, []);

  const checkConnection = async () => {
    setDbStatus(prev => ({ ...prev, loading: true }));
    const result = await authService.testConnection();
    setDbStatus({ loading: false, success: result.success, message: result.message });
  };

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (newUsername.length >= 3) {
        setCheckingUsername(true);
        const { isAvailable } = await authService.checkUsernameAvailability(newUsername);
        setIsUsernameAvailable(isAvailable);
        setCheckingUsername(false);
      } else {
        setIsUsernameAvailable(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [newUsername]);

  const handleGoogleLogin = async () => {
    if (!agreed) {
      setError({ message: t.auth.error_agreed });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          scopes: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
          queryParams: { access_type: 'offline', prompt: 'consent' },
        }
      });
      if (error) throw error;
    } catch (err: any) {
      setError({ message: err.message || t.auth.error_google, code: err.status === 403 ? '403' : undefined });
      setLoading(false);
    }
  };

  const handlePhoneLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      setError({ message: t.auth.error_agreed });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (!showOtp) {
        const { error } = await authService.signInWithPhone(phone);
        if (error) throw error;
        setShowOtp(true);
      } else {
        const { error } = await authService.verifyOtp(phone, otp);
        if (error) throw error;
      }
    } catch (err: any) {
      setError({ message: err.message || t.auth.error_phone });
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreed) {
      setError({ message: t.auth.error_agreed });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      let loginEmail = email;

      if (mode === 'login' && !email.includes('@')) {
        const { email: foundEmail, error: lookupError } = await authService.getEmailByUsername(email);
        if (lookupError || !foundEmail) {
          throw new Error(lang === 'en' ? "Username not found." : "Username tidak ditemukan.");
        }
        loginEmail = foundEmail;
      }

      if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({ email: loginEmail, password });
        if (error) throw error;

        if (data.user) {
          const { data: profile } = await authService.getProfile(data.user.id);
          if (!profile || !profile.username) {
            setSetupUsername(true);
          }
        }
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        
        if (data.user) {
          setSetupUsername(true);
        } else {
          alert(lang === 'en' ? "Check your email for verification!" : "Cek email kamu untuk verifikasi!");
        }
      }
    } catch (err: any) {
      setError({ message: err.message || t.auth.error_login });
    } finally {
      setLoading(false);
    }
  };

  const handleSetUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const user = await authService.getCurrentUser();
      if (!user) throw new Error(lang === 'en' ? "Session expired." : "Sesi berakhir.");
      
      const { error } = await authService.updateUsername(user.id, user.email!, newUsername);
      if (error) throw error;
      
      window.location.reload();
    } catch (err: any) {
      setError({ message: err.message || lang === 'en' ? "Failed to save username." : "Gagal menyimpan username." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-retro-cream p-6">
      <div className="w-full max-w-md bg-white border-4 border-retro-black p-8 rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] space-y-6 animate-in zoom-in-95">
        <div className="text-center space-y-2 relative">
           <button 
             onClick={toggleLang}
             className="absolute top-0 right-0 w-8 h-8 border-2 border-retro-black rounded-lg flex items-center justify-center bg-slate-50 hover:bg-white transition-all text-[8px] font-black uppercase"
           >
             {lang}
           </button>
           <div className="w-16 h-16 bg-retro-yellow border-4 border-retro-black rounded-2xl mx-auto flex items-center justify-center shadow-[4px_4px_0px_0px_#1a1a1a]">
              <i className="fa-solid fa-brain text-3xl text-retro-black"></i>
           </div>
           <h1 className="text-2xl font-black uppercase tracking-tight text-retro-black">{t.auth.title}</h1>
           <p className="text-[9px] font-black uppercase text-slate-400 tracking-widest">{t.auth.subtitle}</p>
        </div>

        <div className={`p-2 rounded-xl border-2 border-retro-black flex items-center justify-between transition-colors ${dbStatus.loading ? 'bg-slate-100' : dbStatus.success ? 'bg-emerald-50 border-emerald-500/30' : 'bg-rose-50 border-rose-500/30'}`}>
           <div className="flex items-center">
             <div className={`w-1.5 h-1.5 rounded-full mr-2 ${dbStatus.loading ? 'bg-slate-400 animate-pulse' : dbStatus.success ? 'bg-emerald-500' : 'bg-rose-500'}`}></div>
             <span className="text-[8px] font-black uppercase tracking-tight text-slate-600">
               {dbStatus.loading ? t.auth.db_checking : dbStatus.success ? t.auth.db_online : t.auth.db_offline}
             </span>
           </div>
           {!dbStatus.loading && <button onClick={checkConnection} className="text-[8px] font-black uppercase underline text-retro-indigo">Refresh</button>}
        </div>

        {error && (
          <div className="bg-rose-100 border-2 border-retro-rose p-3 rounded-xl space-y-2">
            <div className="text-[9px] font-black text-rose-700 uppercase flex items-center">
              <i className="fa-solid fa-circle-exclamation mr-2 text-base"></i>
              {error.message}
            </div>
          </div>
        )}

        <div className="flex p-1 bg-slate-100 border-2 border-retro-black rounded-2xl">
          <button onClick={() => setMethod('email')} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${method === 'email' ? 'bg-white shadow-[2px_2px_0_0_#000] border border-retro-black' : 'text-slate-400'}`}>{t.auth.method_email}</button>
          <button onClick={() => setMethod('phone')} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-xl transition-all ${method === 'phone' ? 'bg-white shadow-[2px_2px_0_0_#000] border border-retro-black' : 'text-slate-400'}`}>{t.auth.method_phone}</button>
        </div>

        {method === 'email' ? (
          setupUsername ? (
            <form onSubmit={handleSetUsername} className="space-y-4 animate-in slide-in-from-right-4">
              <div className="text-center space-y-2 mb-4">
                <h2 className="text-lg font-black uppercase">{t.auth.setup_username_title}</h2>
                <p className="text-[10px] font-bold text-slate-500">{t.auth.setup_username_desc}</p>
              </div>
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-slate-400 ml-1">{t.auth.username_label}</label>
                <div className="relative">
                  <input 
                    type="text" 
                    required 
                    value={newUsername} 
                    onChange={e => setNewUsername(e.target.value.replace(/[^a-z0-9_]/g, '').toLowerCase())} 
                    placeholder={t.auth.username_placeholder} 
                    className={`w-full bg-slate-50 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none pr-10 ${isUsernameAvailable === true ? 'border-emerald-500' : isUsernameAvailable === false ? 'border-rose-500' : ''}`} 
                  />
                  <div className="absolute right-3 top-3">
                    {checkingUsername ? (
                      <i className="fa-solid fa-spinner fa-spin text-slate-400"></i>
                    ) : isUsernameAvailable === true ? (
                      <i className="fa-solid fa-circle-check text-emerald-500"></i>
                    ) : isUsernameAvailable === false ? (
                      <i className="fa-solid fa-circle-xmark text-rose-500"></i>
                    ) : null}
                  </div>
                </div>
                {newUsername.length > 0 && newUsername.length < 3 && (
                  <p className="text-[8px] font-bold text-slate-400 ml-1 uppercase">{t.auth.error_username_short}</p>
                )}
                {isUsernameAvailable === false && (
                  <p className="text-[8px] font-bold text-rose-500 ml-1 uppercase">{t.auth.error_username_taken}</p>
                )}
                {isUsernameAvailable === true && (
                  <p className="text-[8px] font-bold text-emerald-500 ml-1 uppercase">{t.auth.username_available}</p>
                )}
              </div>
              <button type="submit" disabled={loading || isUsernameAvailable !== true} className="w-full py-4 bg-retro-yellow text-retro-black border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] disabled:opacity-50 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0 active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                {loading ? t.auth.btn_saving : t.auth.btn_save_continue}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAuth} className="space-y-4">
               <div className="space-y-1">
                 <label className="text-[9px] font-black uppercase text-slate-400 ml-1">{t.auth.email_label}</label>
                 <input 
                  type="text" 
                  required 
                  value={email} 
                  onChange={e => setEmail(e.target.value)} 
                  placeholder={t.auth.email_placeholder} 
                  className="w-full bg-slate-50 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" 
                 />
               </div>
               <div className="space-y-1">
                 <label className="text-[9px] font-black uppercase text-slate-400 ml-1">{t.auth.password_label}</label>
                 <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className="w-full bg-slate-50 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" />
               </div>
               <button type="submit" disabled={loading} className="w-full py-4 bg-retro-indigo text-white border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                  {loading ? t.auth.btn_wait : mode === 'login' ? t.auth.btn_login : t.auth.btn_signup}
               </button>
            </form>
          )
        ) : (
          <form onSubmit={handlePhoneLogin} className="space-y-4">
            {!showOtp ? (
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-slate-400 ml-1">{t.auth.phone_label}</label>
                <input type="tel" required value={phone} onChange={e => setPhone(e.target.value)} placeholder="+62812..." className="w-full bg-slate-50 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" />
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[9px] font-black uppercase text-slate-400 ml-1">{t.auth.otp_label}</label>
                <input type="text" required value={otp} onChange={e => setOtp(e.target.value)} placeholder="123456" className="w-full bg-slate-50 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none text-center tracking-[1em]" />
              </div>
            )}
            <button type="submit" disabled={loading} className="w-full py-4 bg-emerald-500 text-white border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                {loading ? t.auth.btn_sending : showOtp ? t.auth.btn_verify_otp : t.auth.btn_send_otp}
            </button>
            {showOtp && <button type="button" onClick={() => setShowOtp(false)} className="w-full text-[9px] font-black uppercase text-slate-400">{t.auth.phone_wrong}</button>}
          </form>
        )}

        <div className="flex items-center space-x-4">
           <div className="flex-1 h-0.5 bg-slate-100"></div>
           <span className="text-[9px] font-black text-slate-300 uppercase">{t.auth.or}</span>
           <div className="flex-1 h-0.5 bg-slate-100"></div>
        </div>

        <button onClick={handleGoogleLogin} className="w-full py-4 bg-white border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all flex items-center justify-center space-x-3">
           <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
           <span>{t.auth.google_login}</span>
        </button>

        <div className="flex items-start space-x-3 p-2">
          <input 
            type="checkbox" 
            id="agree" 
            checked={agreed} 
            onChange={(e) => setAgreed(e.target.checked)}
            className="mt-1 w-4 h-4 border-2 border-retro-black rounded text-retro-indigo focus:ring-0 cursor-pointer"
          />
          <label htmlFor="agree" className="text-[9px] font-bold text-slate-500 leading-tight">
            {t.auth.agree_prefix} <button onClick={() => setShowTos(true)} className="text-retro-indigo underline font-black">{t.auth.agree_tos}</button> {t.auth.agree_and} <button onClick={() => setShowPrivacy(true)} className="text-retro-indigo underline font-black">{t.auth.agree_privacy}</button> direkapin.
          </label>
        </div>

        <div className="pt-2 text-center">
           <button onClick={() => setMode(mode === 'login' ? 'signup' : 'login')} className="text-[9px] font-black uppercase text-slate-400 hover:text-retro-indigo transition-colors">
             {method === 'email' ? (mode === 'login' ? t.auth.switch_signup : t.auth.switch_login) : ""}
           </button>
        </div>
      </div>

      {/* Privacy Policy Modal */}
      {showPrivacy && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white border-4 border-retro-black w-full max-w-lg max-h-[80vh] overflow-hidden rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] flex flex-col">
            <div className="p-6 border-b-4 border-retro-black bg-retro-yellow flex justify-between items-center">
              <div className="flex flex-col">
                <h3 className="text-lg font-black uppercase">{t.auth.privacy_title}</h3>
                <a href="/privacy.html" target="_blank" className="text-[8px] font-black text-retro-indigo underline uppercase">{t.auth.new_tab} <i className="fa-solid fa-up-right-from-square ml-1"></i></a>
              </div>
              <button onClick={() => setShowPrivacy(false)} className="w-10 h-10 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_#000]"><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="p-8 overflow-y-auto space-y-6 text-xs font-medium text-slate-600 leading-relaxed">
              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">1. Pendahuluan</h4>
                <p>Kebijakan Privasi ini menjelaskan bagaimana <strong>direkapin</strong> ("Kami") mengumpulkan, menggunakan, dan melindungi informasi Anda saat menggunakan aplikasi kami. Kami berkomitmen untuk melindungi data pribadi Anda sesuai dengan standar keamanan industri.</p>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">2. Data yang Kami Kumpulkan</h4>
                <p>Kami mengumpulkan informasi yang Anda berikan secara langsung, termasuk namun tidak terbatas pada:</p>
                <ul className="list-disc ml-4 space-y-1">
                  <li>Informasi Profil: Nama dan alamat email (melalui Google OAuth atau pendaftaran manual).</li>
                  <li>Data Keuangan: Catatan transaksi, saldo akun, anggaran, dan kategori keuangan.</li>
                  <li>Data Multimodal: Gambar struk belanja atau dokumen PDF yang Anda unggah untuk dianalisis oleh AI.</li>
                </ul>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">3. Penggunaan Data & Google API</h4>
                <p>Data Anda digunakan secara eksklusif untuk menyediakan layanan manajemen keuangan. Penggunaan informasi yang diterima dari Google API akan mematuhi <em>Google API Service User Data Policy</em>, termasuk persyaratan Penggunaan Terbatas (Limited Use).</p>
                <p>Kami menggunakan model bahasa besar (LLM) seperti Google Gemini untuk memproses data teks dan gambar guna memberikan klasifikasi transaksi otomatis.</p>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">4. Keamanan & Penyimpanan</h4>
                <p>Semua data disimpan menggunakan infrastruktur cloud terenkripsi (Supabase/PostgreSQL). Kami menerapkan protokol keamanan ketat untuk mencegah akses tidak sah, perubahan, atau pengungkapan data Anda.</p>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">5. Hak Pengguna & Penghapusan Data</h4>
                <p>Anda berhak mengakses, memperbaiki, atau menghapus data Anda kapan saja. Fitur "Reset Data" di aplikasi memungkinkan Anda menghapus seluruh riwayat transaksi secara permanen dari server kami.</p>
              </section>
            </div>
          </div>
        </div>
      )}

      {/* ToS Modal */}
      {showTos && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <div className="bg-white border-4 border-retro-black w-full max-w-lg max-h-[80vh] overflow-hidden rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] flex flex-col">
            <div className="p-6 border-b-4 border-retro-black bg-retro-yellow flex justify-between items-center">
              <div className="flex flex-col">
                <h3 className="text-lg font-black uppercase">{t.auth.tos_title}</h3>
                <a href="/tos.html" target="_blank" className="text-[8px] font-black text-retro-indigo underline uppercase">{t.auth.new_tab} <i className="fa-solid fa-up-right-from-square ml-1"></i></a>
              </div>
              <button onClick={() => setShowTos(false)} className="w-10 h-10 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_#000]"><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="p-8 overflow-y-auto space-y-6 text-xs font-medium text-slate-600 leading-relaxed">
              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">1. Perjanjian Pengguna</h4>
                <p>Dengan mengakses atau menggunakan <strong>direkapin</strong>, Anda menyatakan bahwa Anda telah membaca, memahami, dan setuju untuk terikat oleh Syarat dan Ketentuan ini.</p>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">2. Deskripsi Layanan</h4>
                <p>direkapin adalah platform asisten keuangan berbasis Kecerdasan Buatan (AI). Layanan ini mencakup pencatatan transaksi, analisis dokumen keuangan, dan penyediaan wawasan (insights) keuangan pribadi.</p>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">3. Batasan Tanggung Jawab</h4>
                <p>Layanan ini disediakan "sebagaimana adanya". Kami tidak memberikan jaminan atas akurasi mutlak dari analisis AI. Keputusan finansial yang diambil berdasarkan informasi dari aplikasi ini adalah tanggung jawab penuh pengguna. Kami tidak bertanggung jawab atas kerugian finansial yang mungkin timbul.</p>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">4. Kekayaan Intelektual</h4>
                <p>Seluruh konten, logo, desain, dan algoritma AI dalam aplikasi ini adalah milik intelektual direkapin dan dilindungi oleh undang-undang hak cipta yang berlaku.</p>
              </section>

              <section className="space-y-2">
                <h4 className="font-black text-retro-black uppercase border-b-2 border-retro-black pb-1">5. Pemutusan Layanan</h4>
                <p>Kami berhak untuk menangguhkan atau menghentikan akses Anda ke layanan jika ditemukan pelanggaran terhadap syarat dan ketentuan ini atau penyalahgunaan sistem.</p>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Auth;
```

## File: /components/ChatInterface.tsx
```tsx
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { translations } from '../translations';
import { AppLanguage, ChatMessage, Transaction, Account, Category } from '../types';
import { financeService } from '../services/financeService';

interface ChatInterfaceProps {
  language: AppLanguage;
  messages: ChatMessage[];
  onSendMessage: (text: string, files?: File[]) => void;
  onVoiceClick: () => void;
  isProcessing: boolean;
  accounts: Account[];
  categories: Category[];
  onTransactionAdded: (t: Transaction) => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({
  language,
  messages,
  onSendMessage,
  onVoiceClick,
  isProcessing,
  accounts,
  categories,
  onTransactionAdded
}) => {
  const t = translations[language];
  const [inputText, setInputText] = useState('');
  const [showManualForm, setShowManualForm] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manual Form State
  const [manualAmount, setManualAmount] = useState('');
  const [manualDesc, setManualDesc] = useState('');
  const [manualType, setManualType] = useState<'expense' | 'income'>('expense');
  const [manualAccount, setManualAccount] = useState('');
  const [manualCategory, setManualCategory] = useState('');

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = () => {
    if (inputText.trim() || files.length > 0) {
      onSendMessage(inputText, files);
      setInputText('');
      setFiles([]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAmount || !manualDesc || !manualAccount || !manualCategory) return;

    const transaction: Omit<Transaction, 'id' | 'created_at'> = {
      user_id: '', // Will be set by service
      amount: parseFloat(manualAmount),
      description: manualDesc,
      type: manualType,
      account_id: manualAccount,
      category_id: manualCategory,
      date: new Date().toISOString(),
      is_ai_generated: false
    };

    const result = await financeService.addTransaction(transaction);
    if (result) {
      onTransactionAdded(result);
      setShowManualForm(false);
      setManualAmount('');
      setManualDesc('');
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-4 border-retro-black rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden relative">
      {/* Header */}
      <div className="p-6 border-b-4 border-retro-black bg-retro-yellow flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0px_0px_#000]">
            <i className="fa-solid fa-robot text-retro-indigo"></i>
          </div>
          <div>
            <h2 className="text-sm font-black uppercase tracking-tight">{t.chat.ai_name}</h2>
            <div className="flex items-center">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full mr-1.5 animate-pulse"></div>
              <span className="text-[8px] font-black uppercase text-slate-500">{t.chat.online_status}</span>
            </div>
          </div>
        </div>
        <button 
          onClick={() => setShowManualForm(true)}
          className="px-4 py-2 bg-white border-2 border-retro-black rounded-xl text-[10px] font-black uppercase shadow-[3px_3px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all"
        >
          {t.chat.manual_entry}
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center space-y-4 opacity-40">
            <i className="fa-solid fa-comments text-5xl text-slate-300"></i>
            <p className="text-xs font-black uppercase max-w-[200px]">{t.chat.empty_state}</p>
          </div>
        )}
        
        <AnimatePresence>
          {messages.map((msg, idx) => (
            <motion.div 
              key={idx}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[85%] p-4 border-2 border-retro-black rounded-2xl shadow-[4px_4px_0px_0px_#000] ${
                msg.role === 'user' ? 'bg-retro-indigo text-white' : 'bg-slate-50 dark:bg-slate-800'
              }`}>
                <p className="text-xs font-bold leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                <span className={`text-[8px] font-black uppercase mt-2 block opacity-50 ${msg.role === 'user' ? 'text-white' : 'text-slate-400'}`}>
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {isProcessing && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <div className="bg-slate-100 dark:bg-slate-800 p-4 border-2 border-retro-black rounded-2xl shadow-[4px_4px_0px_0px_#000] flex items-center space-x-2">
              <div className="w-1.5 h-1.5 bg-retro-indigo rounded-full animate-bounce"></div>
              <div className="w-1.5 h-1.5 bg-retro-indigo rounded-full animate-bounce [animation-delay:0.2s]"></div>
              <div className="w-1.5 h-1.5 bg-retro-indigo rounded-full animate-bounce [animation-delay:0.4s]"></div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-6 border-t-4 border-retro-black bg-slate-50 dark:bg-slate-900">
        {files.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2">
            {files.map((file, i) => (
              <div key={i} className="px-3 py-1.5 bg-retro-yellow border-2 border-retro-black rounded-lg text-[9px] font-black uppercase flex items-center shadow-[2px_2px_0px_0px_#000]">
                <i className="fa-solid fa-file-image mr-2"></i>
                {file.name}
                <button onClick={() => setFiles(prev => prev.filter((_, idx) => idx !== i))} className="ml-2 hover:text-retro-rose">
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>
            ))}
          </div>
        )}
        
        <div className="flex items-center space-x-3">
          <div className="flex-1 relative">
            <input 
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              placeholder={t.chat.input_placeholder}
              className="w-full bg-white dark:bg-slate-800 border-4 border-retro-black rounded-2xl p-4 pr-12 text-xs font-bold focus:outline-none shadow-[4px_4px_0px_0px_#000]"
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-retro-indigo transition-colors"
            >
              <i className="fa-solid fa-paperclip text-lg"></i>
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileChange} 
              multiple 
              accept="image/*,application/pdf" 
              className="hidden" 
            />
          </div>
          
          <button 
            onClick={onVoiceClick}
            className="w-14 h-14 bg-retro-yellow border-4 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all"
          >
            <i className="fa-solid fa-microphone text-xl"></i>
          </button>
          
          <button 
            onClick={handleSend}
            disabled={!inputText.trim() && files.length === 0}
            className="w-14 h-14 bg-retro-indigo text-white border-4 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all disabled:opacity-50 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
          >
            <i className="fa-solid fa-paper-plane text-xl"></i>
          </button>
        </div>
      </div>

      {/* Manual Entry Modal */}
      <AnimatePresence>
        {showManualForm && (
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-slate-800 border-4 border-retro-black w-full max-w-sm rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden"
            >
              <div className="p-6 border-b-4 border-retro-black bg-retro-yellow flex justify-between items-center">
                <h3 className="text-sm font-black uppercase">{t.chat.manual_entry}</h3>
                <button onClick={() => setShowManualForm(false)} className="text-lg"><i className="fa-solid fa-xmark"></i></button>
              </div>
              <form onSubmit={handleManualSubmit} className="p-6 space-y-4">
                <div className="flex p-1 bg-slate-100 dark:bg-slate-900 border-2 border-retro-black rounded-xl">
                  <button type="button" onClick={() => setManualType('expense')} className={`flex-1 py-2 text-[9px] font-black uppercase rounded-lg transition-all ${manualType === 'expense' ? 'bg-retro-rose text-white shadow-[2px_2px_0_0_#000]' : 'text-slate-400'}`}>{t.dashboard.expense}</button>
                  <button type="button" onClick={() => setManualType('income')} className={`flex-1 py-2 text-[9px] font-black uppercase rounded-lg transition-all ${manualType === 'income' ? 'bg-emerald-500 text-white shadow-[2px_2px_0_0_#000]' : 'text-slate-400'}`}>{t.dashboard.income}</button>
                </div>
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase text-slate-400 ml-1">{t.dashboard.amount}</label>
                  <input type="number" required value={manualAmount} onChange={e => setManualAmount(e.target.value)} placeholder="0" className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase text-slate-400 ml-1">{t.dashboard.description}</label>
                  <input type="text" required value={manualDesc} onChange={e => setManualDesc(e.target.value)} placeholder="..." className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[8px] font-black uppercase text-slate-400 ml-1">{t.settings.accounts}</label>
                    <select value={manualAccount} onChange={e => setManualAccount(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-retro-black rounded-xl p-3 text-[10px] font-bold focus:outline-none">
                      <option value="">-</option>
                      {accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[8px] font-black uppercase text-slate-400 ml-1">{t.settings.categories}</label>
                    <select value={manualCategory} onChange={e => setManualCategory(e.target.value)} className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-retro-black rounded-xl p-3 text-[10px] font-bold focus:outline-none">
                      <option value="">-</option>
                      {categories.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                    </select>
                  </div>
                </div>
                <button type="submit" className="w-full py-4 bg-retro-yellow text-retro-black border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                  {t.chat.btn_save}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ChatInterface;
```

## File: /components/FinancialDashboard.tsx
```tsx
import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, BarChart, Bar, Legend
} from 'recharts';
import { translations } from '../translations';
import { AppLanguage, Transaction, Account, Category, Budget, RecurringTransaction } from '../types';
import { formatCurrency, getCategoryColor } from '../services/financeService';

interface FinancialDashboardProps {
  language: AppLanguage;
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  budgets: Budget[];
  recurring: RecurringTransaction[];
  onEditTransaction: (t: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

const FinancialDashboard: React.FC<FinancialDashboardProps> = ({
  language,
  transactions,
  accounts,
  categories,
  budgets,
  recurring,
  onEditTransaction,
  onDeleteTransaction
}) => {
  const t = translations[language];
  const [activeTab, setActiveTab] = useState<'overview' | 'transactions' | 'accounts' | 'budgets'>('overview');
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'all'>('30d');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Stats Calculations
  const stats = useMemo(() => {
    const now = new Date();
    const filtered = transactions.filter(tx => {
      const txDate = new Date(tx.date);
      if (timeRange === '7d') return (now.getTime() - txDate.getTime()) < 7 * 24 * 60 * 60 * 1000;
      if (timeRange === '30d') return (now.getTime() - txDate.getTime()) < 30 * 24 * 60 * 60 * 1000;
      return true;
    });

    const income = filtered.filter(tx => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
    const expense = filtered.filter(tx => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
    const balance = income - expense;

    return { income, expense, balance, count: filtered.length };
  }, [transactions, timeRange]);

  // Chart Data
  const chartData = useMemo(() => {
    const daily: Record<string, { date: string, income: number, expense: number }> = {};
    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split('T')[0];
    }).reverse();

    last30Days.forEach(date => {
      daily[date] = { date: date.split('-').slice(1).join('/'), income: 0, expense: 0 };
    });

    transactions.forEach(tx => {
      const date = tx.date.split('T')[0];
      if (daily[date]) {
        if (tx.type === 'income') daily[date].income += tx.amount;
        else daily[date].expense += tx.amount;
      }
    });

    return Object.values(daily);
  }, [transactions]);

  // Category Data
  const categoryData = useMemo(() => {
    const catMap: Record<string, number> = {};
    transactions.filter(tx => tx.type === 'expense').forEach(tx => {
      const cat = categories.find(c => c.id === tx.category_id)?.name || 'Other';
      catMap[cat] = (catMap[cat] || 0) + tx.amount;
    });
    return Object.entries(catMap).map(([name, value]) => ({ name, value }));
  }, [transactions, categories]);

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-4 border-retro-black rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b-4 border-retro-black bg-retro-indigo text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight">{t.dashboard.title}</h2>
          <p className="text-[10px] font-black uppercase opacity-60 tracking-widest">{t.dashboard.subtitle}</p>
        </div>
        <div className="flex bg-white/10 p-1 rounded-xl border-2 border-white/20">
          {(['overview', 'transactions', 'accounts', 'budgets'] as const).map(tab => (
            <button 
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${activeTab === tab ? 'bg-white text-retro-indigo shadow-[2px_2px_0_0_#000]' : 'hover:bg-white/5'}`}
            >
              {t.dashboard[tab]}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-8">
        {activeTab === 'overview' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-emerald-50 dark:bg-emerald-900/20 border-4 border-retro-black p-6 rounded-3xl shadow-[6px_6px_0_0_#000]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase text-emerald-600">{t.dashboard.income}</span>
                  <div className="w-8 h-8 bg-white border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0_0_#000]">
                    <i className="fa-solid fa-arrow-trend-up text-emerald-500"></i>
                  </div>
                </div>
                <div className="text-2xl font-black">{formatCurrency(stats.income, language)}</div>
              </div>
              <div className="bg-rose-50 dark:bg-rose-900/20 border-4 border-retro-black p-6 rounded-3xl shadow-[6px_6px_0_0_#000]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase text-rose-600">{t.dashboard.expense}</span>
                  <div className="w-8 h-8 bg-white border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0_0_#000]">
                    <i className="fa-solid fa-arrow-trend-down text-rose-500"></i>
                  </div>
                </div>
                <div className="text-2xl font-black">{formatCurrency(stats.expense, language)}</div>
              </div>
              <div className="bg-retro-yellow border-4 border-retro-black p-6 rounded-3xl shadow-[6px_6px_0_0_#000]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase text-retro-black">{t.dashboard.balance}</span>
                  <div className="w-8 h-8 bg-white border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0_0_#000]">
                    <i className="fa-solid fa-scale-balanced text-retro-indigo"></i>
                  </div>
                </div>
                <div className="text-2xl font-black">{formatCurrency(stats.balance, language)}</div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white dark:bg-slate-800 border-4 border-retro-black p-6 rounded-[32px] shadow-[8px_8px_0_0_#000]">
                <h3 className="text-sm font-black uppercase mb-6 flex items-center">
                  <i className="fa-solid fa-chart-line mr-2 text-retro-indigo"></i>
                  {t.dashboard.cash_flow}
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                        </linearGradient>
                        <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 9, fontWeight: 900 }} />
                      <YAxis hide />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#fff', border: '2px solid #000', borderRadius: '12px', fontWeight: 900, fontSize: '10px' }}
                      />
                      <Area type="monotone" dataKey="income" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorIncome)" />
                      <Area type="monotone" dataKey="expense" stroke="#f43f5e" strokeWidth={3} fillOpacity={1} fill="url(#colorExpense)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 border-4 border-retro-black p-6 rounded-[32px] shadow-[8px_8px_0_0_#000]">
                <h3 className="text-sm font-black uppercase mb-6 flex items-center">
                  <i className="fa-solid fa-chart-pie mr-2 text-retro-indigo"></i>
                  {t.dashboard.spending_by_category}
                </h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {categoryData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={getCategoryColor(entry.name)} stroke="#000" strokeWidth={2} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#fff', border: '2px solid #000', borderRadius: '12px', fontWeight: 900, fontSize: '10px' }}
                      />
                      <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '9px', fontWeight: 900, textTransform: 'uppercase' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Recent Transactions */}
            <div className="bg-white dark:bg-slate-800 border-4 border-retro-black rounded-[32px] shadow-[8px_8px_0_0_#000] overflow-hidden">
              <div className="p-6 border-b-4 border-retro-black bg-slate-50 dark:bg-slate-900 flex justify-between items-center">
                <h3 className="text-sm font-black uppercase flex items-center">
                  <i className="fa-solid fa-list mr-2 text-retro-indigo"></i>
                  {t.dashboard.recent_transactions}
                </h3>
                <button onClick={() => setActiveTab('transactions')} className="text-[10px] font-black uppercase underline text-retro-indigo">View All</button>
              </div>
              <div className="divide-y-2 divide-slate-100 dark:divide-slate-700">
                {transactions.slice(0, 5).map(tx => (
                  <div key={tx.id} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors group">
                    <div className="flex items-center space-x-4">
                      <div className={`w-10 h-10 rounded-xl border-2 border-retro-black flex items-center justify-center shadow-[2px_2px_0_0_#000] ${tx.type === 'income' ? 'bg-emerald-100' : 'bg-rose-100'}`}>
                        <i className={`fa-solid ${tx.type === 'income' ? 'fa-plus' : 'fa-minus'} text-xs`}></i>
                      </div>
                      <div>
                        <p className="text-xs font-black uppercase">{tx.description}</p>
                        <p className="text-[8px] font-black uppercase text-slate-400">
                          {categories.find(c => c.id === tx.category_id)?.name} • {new Date(tx.date).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className={`text-xs font-black ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, language)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'transactions' && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="flex items-center justify-between bg-retro-yellow border-4 border-retro-black p-4 rounded-2xl shadow-[4px_4px_0_0_#000]">
              <h3 className="text-sm font-black uppercase">{t.dashboard.transactions}</h3>
              <div className="flex space-x-2">
                <button className="w-8 h-8 bg-white border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0_0_#000]"><i className="fa-solid fa-filter text-xs"></i></button>
                <button className="w-8 h-8 bg-white border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0_0_#000]"><i className="fa-solid fa-download text-xs"></i></button>
              </div>
            </div>
            
            <div className="bg-white dark:bg-slate-800 border-4 border-retro-black rounded-[32px] shadow-[8px_8px_0_0_#000] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-900 border-b-4 border-retro-black">
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t.dashboard.date}</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t.dashboard.description}</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{t.settings.categories}</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">{t.dashboard.amount}</th>
                      <th className="p-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-100 dark:divide-slate-700">
                    {transactions.map(tx => (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors group">
                        <td className="p-4 text-[10px] font-bold text-slate-500">{new Date(tx.date).toLocaleDateString()}</td>
                        <td className="p-4">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-black uppercase">{tx.description}</span>
                            {tx.is_ai_generated && <i className="fa-solid fa-wand-magic-sparkles text-[10px] text-retro-indigo" title="AI Generated"></i>}
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="px-2 py-1 bg-slate-100 dark:bg-slate-700 border-2 border-retro-black rounded-lg text-[8px] font-black uppercase">
                            {categories.find(c => c.id === tx.category_id)?.name}
                          </span>
                        </td>
                        <td className={`p-4 text-xs font-black text-right ${tx.type === 'income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount, language)}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center space-x-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => onEditTransaction(tx)} className="w-8 h-8 bg-white border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0_0_#000] hover:bg-retro-yellow"><i className="fa-solid fa-pen text-[10px]"></i></button>
                            <button onClick={() => onDeleteTransaction(tx.id)} className="w-8 h-8 bg-white border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0_0_#000] hover:bg-retro-rose hover:text-white"><i className="fa-solid fa-trash text-[10px]"></i></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'accounts' && (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {accounts.map(acc => {
              const accBalance = transactions
                .filter(tx => tx.account_id === acc.id)
                .reduce((sum, tx) => tx.type === 'income' ? sum + tx.amount : sum - tx.amount, acc.initial_balance);
              
              return (
                <div key={acc.id} className="bg-white dark:bg-slate-800 border-4 border-retro-black p-6 rounded-[32px] shadow-[8px_8px_0_0_#000] relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-retro-yellow/10 rounded-full -mr-12 -mt-12 group-hover:scale-110 transition-transform"></div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-12 h-12 bg-retro-yellow border-2 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0_0_#000]">
                      <i className={`fa-solid ${acc.type === 'bank' ? 'fa-building-columns' : acc.type === 'e-wallet' ? 'fa-wallet' : 'fa-money-bill-wave'} text-xl`}></i>
                    </div>
                    <span className="text-[10px] font-black uppercase px-3 py-1 bg-slate-100 dark:bg-slate-700 border-2 border-retro-black rounded-full">{acc.type}</span>
                  </div>
                  <h4 className="text-sm font-black uppercase mb-1">{acc.name}</h4>
                  <div className="text-xl font-black text-retro-indigo">{formatCurrency(accBalance, language)}</div>
                </div>
              );
            })}
          </motion.div>
        )}

        {activeTab === 'budgets' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {budgets.map(budget => {
              const spent = transactions
                .filter(tx => tx.category_id === budget.category_id && tx.type === 'expense')
                .reduce((sum, tx) => sum + tx.amount, 0);
              const percent = Math.min(100, (spent / budget.amount) * 100);
              const category = categories.find(c => c.id === budget.category_id);
              
              return (
                <div key={budget.id} className="bg-white dark:bg-slate-800 border-4 border-retro-black p-6 rounded-[32px] shadow-[8px_8px_0_0_#000]">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0_0_#000]" style={{ backgroundColor: getCategoryColor(category?.name || '') }}>
                        <i className="fa-solid fa-bullseye text-white"></i>
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase">{category?.name}</h4>
                        <p className="text-[9px] font-black uppercase text-slate-400">{t.dashboard.monthly_budget}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-black">{formatCurrency(spent, language)} / {formatCurrency(budget.amount, language)}</div>
                      <div className="text-[9px] font-black uppercase text-slate-400">{Math.round(percent)}% Used</div>
                    </div>
                  </div>
                  <div className="h-4 bg-slate-100 dark:bg-slate-700 border-2 border-retro-black rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${percent}%` }}
                      className={`h-full border-r-2 border-retro-black transition-colors ${percent > 90 ? 'bg-retro-rose' : percent > 70 ? 'bg-retro-yellow' : 'bg-emerald-500'}`}
                    ></motion.div>
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default FinancialDashboard;
```

## File: /components/LandingPage.tsx
```tsx
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { translations } from '../translations';
import { AppLanguage } from '../types';

interface LandingPageProps {
  onLoginClick: () => void;
}

const LandingPage: React.FC<LandingPageProps> = ({ onLoginClick }) => {
  const [lang, setLang] = useState<AppLanguage>(() => {
    const saved = localStorage.getItem('direkapin_landing_lang');
    return (saved as AppLanguage) || 'id';
  });

  const t = translations[lang];

  useEffect(() => {
    localStorage.setItem('direkapin_landing_lang', lang);
  }, [lang]);

  const toggleLang = () => {
    setLang(prev => prev === 'id' ? 'en' : 'id');
  };

  return (
    <div className="min-h-screen bg-retro-cream font-sans overflow-x-hidden">
      {/* Navigation */}
      <nav className="p-6 flex justify-between items-center max-w-7xl mx-auto">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-retro-yellow border-4 border-retro-black rounded-xl flex items-center justify-center shadow-[4px_4px_0px_0px_#000]">
            <i className="fa-solid fa-brain text-xl"></i>
          </div>
          <span className="text-xl font-black uppercase tracking-tighter">direkapin</span>
        </div>
        <div className="flex items-center space-x-6">
          <button 
            onClick={toggleLang}
            className="text-[10px] font-black uppercase border-2 border-retro-black px-3 py-1 rounded-lg bg-white shadow-[2px_2px_0_0_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all"
          >
            {lang === 'id' ? 'English' : 'Bahasa'}
          </button>
          <button 
            onClick={onLoginClick}
            className="px-6 py-2 bg-retro-indigo text-white border-4 border-retro-black rounded-xl font-black uppercase text-xs shadow-[4px_4px_0px_0px_#000] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all"
          >
            {t.landing.hero_cta}
          </button>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="px-6 py-20 max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 items-center">
        <motion.div 
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-8"
        >
          <div className="inline-block px-4 py-2 bg-retro-yellow border-2 border-retro-black rounded-full text-[10px] font-black uppercase shadow-[3px_3px_0_0_#000]">
            ✨ {t.landing.hero_badge}
          </div>
          <h1 className="text-6xl md:text-8xl font-black uppercase leading-[0.85] tracking-tighter">
            {t.landing.hero_title_1}<br/>
            <span className="text-retro-indigo">{t.landing.hero_title_2}</span>
          </h1>
          <p className="text-lg font-bold text-slate-600 max-w-lg leading-relaxed">
            {t.landing.hero_desc}
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            <button 
              onClick={onLoginClick}
              className="px-10 py-5 bg-retro-indigo text-white border-4 border-retro-black rounded-2xl font-black uppercase text-sm shadow-[8px_8px_0px_0px_#000] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all flex items-center justify-center space-x-3"
            >
              <span>{t.landing.hero_cta}</span>
              <i className="fa-solid fa-arrow-right"></i>
            </button>
            <div className="flex items-center space-x-4 px-6">
              <div className="flex -space-x-3">
                {[1,2,3].map(i => (
                  <div key={i} className="w-10 h-10 rounded-full border-2 border-retro-black bg-white overflow-hidden shadow-[2px_2px_0_0_#000]">
                    <img src={`https://picsum.photos/seed/${i+10}/100/100`} alt="User" referrerPolicy="no-referrer" />
                  </div>
                ))}
              </div>
              <div className="text-[10px] font-black uppercase text-slate-400">
                1,000+ {t.landing.users_joined}
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative"
        >
          <div className="relative z-10 bg-white border-4 border-retro-black p-4 rounded-[40px] shadow-[20px_20px_0px_0px_rgba(99,102,241,1)]">
            <img 
              src="https://picsum.photos/seed/finance/800/600" 
              alt="Dashboard Preview" 
              className="rounded-[32px] border-4 border-retro-black"
              referrerPolicy="no-referrer"
            />
            {/* Floating UI Elements */}
            <div className="absolute -top-6 -right-6 bg-retro-yellow border-4 border-retro-black p-4 rounded-2xl shadow-[6px_6px_0_0_#000] animate-bounce">
              <i className="fa-solid fa-receipt text-2xl"></i>
            </div>
            <div className="absolute -bottom-6 -left-6 bg-white border-4 border-retro-black p-4 rounded-2xl shadow-[6px_6px_0_0_#000]">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center text-white">
                  <i className="fa-solid fa-check text-xs"></i>
                </div>
                <div className="text-[10px] font-black uppercase">Transaction Saved!</div>
              </div>
            </div>
          </div>
          {/* Decorative Elements */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-retro-indigo/5 rounded-full blur-3xl -z-10"></div>
        </motion.div>
      </section>

      {/* Features Grid */}
      <section className="px-6 py-24 bg-white border-y-4 border-retro-black">
        <div className="max-w-7xl mx-auto">
          <div className="text-center space-y-4 mb-20">
            <h2 className="text-4xl md:text-5xl font-black uppercase tracking-tighter">{t.landing.features_title}</h2>
            <p className="text-slate-500 font-bold uppercase text-xs tracking-widest">{t.landing.features_subtitle}</p>
          </div>

          <div className="grid md:grid-cols-3 gap-12">
            <div className="space-y-6 group">
              <div className="w-16 h-16 bg-retro-yellow border-4 border-retro-black rounded-2xl flex items-center justify-center shadow-[6px_6px_0_0_#000] group-hover:translate-x-1 group-hover:translate-y-1 group-hover:shadow-none transition-all">
                <i className="fa-solid fa-microphone-lines text-2xl"></i>
              </div>
              <h3 className="text-xl font-black uppercase">{t.landing.feat_voice_title}</h3>
              <p className="text-sm font-bold text-slate-600 leading-relaxed">{t.landing.feat_voice_desc}</p>
            </div>
            <div className="space-y-6 group">
              <div className="w-16 h-16 bg-retro-indigo border-4 border-retro-black rounded-2xl flex items-center justify-center shadow-[6px_6px_0_0_#000] text-white group-hover:translate-x-1 group-hover:translate-y-1 group-hover:shadow-none transition-all">
                <i className="fa-solid fa-camera text-2xl"></i>
              </div>
              <h3 className="text-xl font-black uppercase">{t.landing.feat_ocr_title}</h3>
              <p className="text-sm font-bold text-slate-600 leading-relaxed">{t.landing.feat_ocr_desc}</p>
            </div>
            <div className="space-y-6 group">
              <div className="w-16 h-16 bg-emerald-500 border-4 border-retro-black rounded-2xl flex items-center justify-center shadow-[6px_6px_0_0_#000] text-white group-hover:translate-x-1 group-hover:translate-y-1 group-hover:shadow-none transition-all">
                <i className="fa-solid fa-chart-simple text-2xl"></i>
              </div>
              <h3 className="text-xl font-black uppercase">{t.landing.feat_report_title}</h3>
              <p className="text-sm font-bold text-slate-600 leading-relaxed">{t.landing.feat_report_desc}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Section */}
      <section className="px-6 py-24 max-w-5xl mx-auto">
        <div className="bg-retro-black text-white p-12 rounded-[40px] shadow-[20px_20px_0px_0px_#facc15] relative overflow-hidden">
          <div className="relative z-10 grid md:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <h2 className="text-4xl font-black uppercase leading-none">{t.landing.compare_title}</h2>
              <ul className="space-y-4">
                {[t.landing.compare_1, t.landing.compare_2, t.landing.compare_3].map((item, i) => (
                  <li key={i} className="flex items-center space-x-4">
                    <div className="w-6 h-6 bg-retro-yellow border-2 border-white rounded-full flex items-center justify-center text-retro-black">
                      <i className="fa-solid fa-check text-[10px]"></i>
                    </div>
                    <span className="text-sm font-bold uppercase">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-white/10 backdrop-blur-md border-2 border-white/20 p-8 rounded-3xl space-y-6">
              <div className="flex items-center justify-between border-b-2 border-white/10 pb-4">
                <span className="text-[10px] font-black uppercase opacity-60">Manual Apps</span>
                <span className="text-rose-400 font-black uppercase text-[10px]">Slow & Boring</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase">direkapin AI</span>
                <span className="text-emerald-400 font-black uppercase text-[10px]">Instant & Fun</span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  whileInView={{ width: '100%' }}
                  className="h-full bg-retro-yellow"
                ></motion.div>
              </div>
            </div>
          </div>
          {/* Decorative circles */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-retro-indigo/20 rounded-full -mr-32 -mt-32 blur-3xl"></div>
        </div>
      </section>

      {/* AI Capabilities Showcase */}
      <section className="px-6 py-24 bg-retro-yellow border-y-4 border-retro-black">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <div className="order-2 lg:order-1 space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white border-4 border-retro-black p-6 rounded-3xl shadow-[6px_6px_0_0_#000]">
                <div className="w-10 h-10 bg-retro-indigo rounded-xl flex items-center justify-center text-white mb-4 border-2 border-retro-black shadow-[2px_2px_0_0_#000]">
                  <i className="fa-solid fa-brain"></i>
                </div>
                <h4 className="text-xs font-black uppercase mb-2">{t.landing.ai_smart_title}</h4>
                <p className="text-[10px] font-bold text-slate-500 uppercase leading-tight">{t.landing.ai_smart_desc}</p>
              </div>
              <div className="bg-white border-4 border-retro-black p-6 rounded-3xl shadow-[6px_6px_0_0_#000] translate-y-8">
                <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-white mb-4 border-2 border-retro-black shadow-[2px_2px_0_0_#000]">
                  <i className="fa-solid fa-shield-halved"></i>
                </div>
                <h4 className="text-xs font-black uppercase mb-2">{t.landing.ai_secure_title}</h4>
                <p className="text-[10px] font-bold text-slate-500 uppercase leading-tight">{t.landing.ai_secure_desc}</p>
              </div>
              <div className="bg-white border-4 border-retro-black p-6 rounded-3xl shadow-[6px_6px_0_0_#000]">
                <div className="w-10 h-10 bg-retro-rose rounded-xl flex items-center justify-center text-white mb-4 border-2 border-retro-black shadow-[2px_2px_0_0_#000]">
                  <i className="fa-solid fa-bolt"></i>
                </div>
                <h4 className="text-xs font-black uppercase mb-2">{t.landing.ai_fast_title}</h4>
                <p className="text-[10px] font-bold text-slate-500 uppercase leading-tight">{t.landing.ai_fast_desc}</p>
              </div>
              <div className="bg-white border-4 border-retro-black p-6 rounded-3xl shadow-[6px_6px_0_0_#000] translate-y-8">
                <div className="w-10 h-10 bg-retro-black rounded-xl flex items-center justify-center text-white mb-4 border-2 border-retro-black shadow-[2px_2px_0_0_#000]">
                  <i className="fa-solid fa-globe"></i>
                </div>
                <h4 className="text-xs font-black uppercase mb-2">{t.landing.ai_multi_title}</h4>
                <p className="text-[10px] font-bold text-slate-500 uppercase leading-tight">{t.landing.ai_multi_desc}</p>
              </div>
            </div>
          </div>
          <div className="order-1 lg:order-2 space-y-8">
            <h2 className="text-5xl font-black uppercase leading-[0.9] tracking-tighter">
              {t.landing.ai_section_title}
            </h2>
            <p className="text-lg font-bold text-retro-black/70 leading-relaxed">
              {t.landing.ai_section_desc}
            </p>
            <div className="p-6 bg-white border-4 border-retro-black rounded-3xl shadow-[8px_8px_0_0_#000] flex items-center space-x-6">
              <div className="flex-1">
                <div className="text-[10px] font-black uppercase text-slate-400 mb-1">AI Accuracy</div>
                <div className="h-3 bg-slate-100 border-2 border-retro-black rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    whileInView={{ width: '98%' }}
                    className="h-full bg-emerald-500"
                  ></motion.div>
                </div>
              </div>
              <div className="text-2xl font-black">98%</div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 py-32 text-center max-w-4xl mx-auto space-y-12">
        <h2 className="text-6xl md:text-7xl font-black uppercase leading-none tracking-tighter">
          {t.landing.cta_title_1}<br/>
          <span className="text-retro-indigo underline decoration-8 underline-offset-8">{t.landing.cta_title_2}</span>
        </h2>
        <p className="text-xl font-bold text-slate-600">
          {t.landing.cta_desc}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
          <button 
            onClick={onLoginClick}
            className="px-12 py-6 bg-retro-indigo text-white border-4 border-retro-black rounded-[24px] font-black uppercase text-lg shadow-[10px_10px_0px_0px_#000] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all"
          >
            {t.landing.hero_cta}
          </button>
          <div className="text-left">
            <div className="flex items-center space-x-1 text-retro-yellow">
              {[1,2,3,4,5].map(i => <i key={i} className="fa-solid fa-star"></i>)}
            </div>
            <div className="text-[10px] font-black uppercase text-slate-400 mt-1">
              "The best finance app I've ever used"
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="p-12 border-t-4 border-retro-black bg-white">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-retro-yellow border-2 border-retro-black rounded-lg flex items-center justify-center shadow-[2px_2px_0px_0px_#000]">
              <i className="fa-solid fa-brain text-sm"></i>
            </div>
            <span className="text-sm font-black uppercase tracking-tighter">direkapin</span>
          </div>
          <div className="flex space-x-8 text-[10px] font-black uppercase text-slate-400">
            <a href="/privacy.html" className="hover:text-retro-indigo transition-colors">Privacy Policy</a>
            <a href="/tos.html" className="hover:text-retro-indigo transition-colors">Terms of Service</a>
            <a href="#" className="hover:text-retro-indigo transition-colors">Contact Us</a>
          </div>
          <div className="flex space-x-4">
            <a href="#" className="w-10 h-10 border-2 border-retro-black rounded-xl flex items-center justify-center hover:bg-retro-yellow transition-all shadow-[3px_3px_0_0_#000]"><i className="fa-brands fa-twitter"></i></a>
            <a href="#" className="w-10 h-10 border-2 border-retro-black rounded-xl flex items-center justify-center hover:bg-retro-yellow transition-all shadow-[3px_3px_0_0_#000]"><i className="fa-brands fa-instagram"></i></a>
            <a href="#" className="w-10 h-10 border-2 border-retro-black rounded-xl flex items-center justify-center hover:bg-retro-yellow transition-all shadow-[3px_3px_0_0_#000]"><i className="fa-brands fa-github"></i></a>
          </div>
        </div>
        <div className="text-center mt-12 text-[9px] font-black uppercase text-slate-300 tracking-widest">
          © 2024 direkapin. Build with AI for the future of finance.
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
```

## File: /components/LiveVoiceSession.tsx
```tsx
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI, Modality } from "@google/genai";
import { translations } from '../translations';
import { AppLanguage } from '../types';

interface LiveVoiceSessionProps {
  language: AppLanguage;
  onClose: () => void;
  onTransactionDetected: (data: any) => void;
}

const LiveVoiceSession: React.FC<LiveVoiceSessionProps> = ({
  language,
  onClose,
  onTransactionDetected
}) => {
  const t = translations[language];
  const [isConnecting, setIsConnecting] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [aiResponse, setAiResponse] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  useEffect(() => {
    startSession();
    return () => cleanup();
  }, []);

  const startSession = async () => {
    try {
      setIsConnecting(true);
      // In a real implementation, we would use the Live API here.
      // For this demo/prototype, we'll simulate the connection.
      await new Promise(resolve => setTimeout(resolve, 1500));
      setIsConnecting(false);
      setIsListening(true);
      
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      processorRef.current = audioContextRef.current.createScriptProcessor(4096, 1, 1);
      
      source.connect(processorRef.current);
      processorRef.current.connect(audioContextRef.current.destination);
      
      processorRef.current.onaudioprocess = (e) => {
        // This is where we would send audio data to the API
        // For now, we just keep the session "alive"
      };

    } catch (err: any) {
      setError(err.message || "Failed to start voice session");
      setIsConnecting(false);
    }
  };

  const cleanup = () => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    processorRef.current?.disconnect();
    audioContextRef.current?.close();
  };

  return (
    <div className="fixed inset-0 bg-retro-black/90 backdrop-blur-xl z-[100] flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white border-4 border-retro-black rounded-[40px] shadow-[20px_20px_0px_0px_rgba(99,102,241,1)] overflow-hidden flex flex-col h-[80vh]">
        {/* Header */}
        <div className="p-6 border-b-4 border-retro-black bg-retro-yellow flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0_0_#000]">
              <i className="fa-solid fa-tower-broadcast text-retro-indigo animate-pulse"></i>
            </div>
            <div>
              <h3 className="text-sm font-black uppercase">{t.voice.title}</h3>
              <p className="text-[8px] font-black uppercase text-slate-500">{isConnecting ? 'Connecting...' : 'Live Session Active'}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-10 h-10 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0_0_#000] hover:bg-retro-rose hover:text-white transition-all">
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>

        {/* Visualizer Area */}
        <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-12 relative overflow-hidden">
          {/* Animated Background Waves */}
          <div className="absolute inset-0 flex items-center justify-center -z-10 opacity-10">
            {[1, 2, 3].map(i => (
              <motion.div 
                key={i}
                animate={{ 
                  scale: [1, 1.5, 1],
                  opacity: [0.5, 0.2, 0.5]
                }}
                transition={{ 
                  duration: 3,
                  repeat: Infinity,
                  delay: i * 0.5
                }}
                className="absolute w-64 h-64 border-4 border-retro-indigo rounded-full"
              />
            ))}
          </div>

          {/* Core Visualizer */}
          <div className="relative">
            <motion.div 
              animate={isListening ? {
                scale: [1, 1.1, 1],
                rotate: [0, 5, -5, 0]
              } : {}}
              transition={{ duration: 2, repeat: Infinity }}
              className="w-32 h-32 bg-retro-indigo border-4 border-retro-black rounded-[32px] flex items-center justify-center shadow-[8px_8px_0_0_#000] z-10 relative"
            >
              <i className="fa-solid fa-microphone-lines text-white text-4xl"></i>
            </motion.div>
            
            {/* Pulsing Rings */}
            <AnimatePresence>
              {isListening && (
                <>
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1.5, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                    className="absolute inset-0 border-4 border-retro-indigo rounded-[32px] -z-10"
                  />
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 2, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.5, repeat: Infinity, delay: 0.75 }}
                    className="absolute inset-0 border-4 border-retro-indigo rounded-[32px] -z-10"
                  />
                </>
              )}
            </AnimatePresence>
          </div>

          {/* Transcript Display */}
          <div className="w-full space-y-4 text-center">
            <div className="min-h-[60px] p-4 bg-slate-50 border-2 border-retro-black rounded-2xl shadow-[4px_4px_0_0_#000]">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">You said:</p>
              <p className="text-sm font-black italic">"{transcript || 'Listening for your voice...'}"</p>
            </div>
            
            <AnimatePresence>
              {aiResponse && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-4 bg-retro-yellow border-2 border-retro-black rounded-2xl shadow-[4px_4px_0_0_#000]"
                >
                  <p className="text-xs font-bold text-retro-black/40 uppercase tracking-widest mb-1">AI Response:</p>
                  <p className="text-sm font-black">{aiResponse}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="p-8 border-t-4 border-retro-black bg-slate-50 flex flex-col items-center space-y-6">
          <div className="flex items-center space-x-8">
            <button className="w-12 h-12 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[3px_3px_0_0_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all">
              <i className="fa-solid fa-volume-high"></i>
            </button>
            <button 
              onClick={() => setIsListening(!isListening)}
              className={`w-20 h-20 rounded-full border-4 border-retro-black flex items-center justify-center shadow-[6px_6px_0_0_#000] transition-all ${
                isListening ? 'bg-retro-rose text-white' : 'bg-emerald-500 text-white'
              }`}
            >
              <i className={`fa-solid ${isListening ? 'fa-stop' : 'fa-play'} text-2xl`}></i>
            </button>
            <button className="w-12 h-12 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[3px_3px_0_0_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all">
              <i className="fa-solid fa-keyboard"></i>
            </button>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
            <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
              {isListening ? 'Voice Activity Detected' : 'Microphone Muted'}
            </span>
          </div>
        </div>

        {error && (
          <div className="absolute bottom-4 left-4 right-4 bg-retro-rose text-white p-4 border-2 border-retro-black rounded-xl shadow-[4px_4px_0_0_#000] text-xs font-black uppercase flex items-center justify-between">
            <span>{error}</span>
            <button onClick={() => setError(null)}><i className="fa-solid fa-xmark"></i></button>
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveVoiceSession;
```

## File: /components/MonthlyReportModal.tsx
```tsx
import React from 'react';
import { motion } from 'framer-motion';
import { translations } from '../translations';
import { AppLanguage, Transaction, Category, Budget } from '../types';
import { formatCurrency, getCategoryColor } from '../services/financeService';

interface MonthlyReportModalProps {
  language: AppLanguage;
  onClose: () => void;
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
}

const MonthlyReportModal: React.FC<MonthlyReportModalProps> = ({
  language,
  onClose,
  transactions,
  categories,
  budgets
}) => {
  const t = translations[language];
  const now = new Date();
  const monthName = now.toLocaleString(language === 'id' ? 'id-ID' : 'en-US', { month: 'long', year: 'numeric' });

  const monthlyTransactions = transactions.filter(tx => {
    const d = new Date(tx.date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });

  const income = monthlyTransactions.filter(tx => tx.type === 'income').reduce((sum, tx) => sum + tx.amount, 0);
  const expense = monthlyTransactions.filter(tx => tx.type === 'expense').reduce((sum, tx) => sum + tx.amount, 0);
  const savings = income - expense;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;

  const topCategories = categories.map(cat => {
    const amount = monthlyTransactions
      .filter(tx => tx.category_id === cat.id && tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amount, 0);
    return { name: cat.name, amount };
  }).sort((a, b) => b.amount - a.amount).slice(0, 5);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 print:p-0">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white border-4 border-retro-black w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-[40px] shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] flex flex-col print:shadow-none print:border-0 print:max-h-none"
      >
        {/* Header */}
        <div className="p-8 border-b-4 border-retro-black bg-retro-yellow flex justify-between items-center print:bg-white print:border-b-2">
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight">{t.report.title}</h2>
            <p className="text-xs font-black uppercase text-slate-500">{monthName}</p>
          </div>
          <div className="flex space-x-3 print:hidden">
            <button onClick={handlePrint} className="w-12 h-12 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[4px_4px_0_0_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all">
              <i className="fa-solid fa-print"></i>
            </button>
            <button onClick={onClose} className="w-12 h-12 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[4px_4px_0_0_#000] hover:bg-retro-rose hover:text-white transition-all">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        {/* Report Content */}
        <div className="flex-1 overflow-y-auto p-8 space-y-10 print:overflow-visible">
          {/* Summary Cards */}
          <div className="grid grid-cols-3 gap-6">
            <div className="p-4 border-2 border-retro-black rounded-2xl bg-emerald-50">
              <p className="text-[8px] font-black uppercase text-emerald-600 mb-1">{t.dashboard.income}</p>
              <p className="text-sm font-black">{formatCurrency(income, language)}</p>
            </div>
            <div className="p-4 border-2 border-retro-black rounded-2xl bg-rose-50">
              <p className="text-[8px] font-black uppercase text-rose-600 mb-1">{t.dashboard.expense}</p>
              <p className="text-sm font-black">{formatCurrency(expense, language)}</p>
            </div>
            <div className="p-4 border-2 border-retro-black rounded-2xl bg-retro-indigo/10">
              <p className="text-[8px] font-black uppercase text-retro-indigo mb-1">Savings</p>
              <p className="text-sm font-black">{formatCurrency(savings, language)}</p>
            </div>
          </div>

          {/* AI Insight Section */}
          <div className="bg-retro-indigo text-white p-6 rounded-3xl border-4 border-retro-black shadow-[8px_8px_0_0_#000] relative overflow-hidden">
            <div className="relative z-10 space-y-3">
              <div className="flex items-center space-x-2">
                <i className="fa-solid fa-wand-magic-sparkles"></i>
                <h3 className="text-xs font-black uppercase tracking-widest">{t.report.ai_insight}</h3>
              </div>
              <p className="text-sm font-bold leading-relaxed italic">
                {savingsRate > 20 
                  ? (language === 'id' ? "Luar biasa! Tingkat tabungan Anda di atas rata-rata. Pertimbangkan untuk berinvestasi." : "Amazing! Your savings rate is above average. Consider investing.")
                  : (language === 'id' ? "Pengeluaran Anda cukup tinggi bulan ini. Coba periksa kategori pengeluaran terbesar Anda." : "Your spending is quite high this month. Try checking your largest spending categories.")
                }
              </p>
            </div>
            <i className="fa-solid fa-brain absolute -right-4 -bottom-4 text-8xl opacity-10 rotate-12"></i>
          </div>

          {/* Top Spending */}
          <div className="space-y-4">
            <h3 className="text-xs font-black uppercase border-b-2 border-retro-black pb-2">{t.report.top_spending}</h3>
            <div className="space-y-3">
              {topCategories.map((cat, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: getCategoryColor(cat.name) }}></div>
                    <span className="text-[10px] font-black uppercase">{cat.name}</span>
                  </div>
                  <div className="flex items-center space-x-4 flex-1 mx-8">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden border border-retro-black">
                      <div className="h-full bg-retro-indigo" style={{ width: `${(cat.amount / expense) * 100}%` }}></div>
                    </div>
                    <span className="text-[10px] font-black">{formatCurrency(cat.amount, language)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Budget Status */}
          <div className="space-y-4">
            <h3 className="text-xs font-black uppercase border-b-2 border-retro-black pb-2">{t.report.budget_status}</h3>
            <div className="grid grid-cols-2 gap-4">
              {budgets.slice(0, 4).map(budget => {
                const spent = monthlyTransactions
                  .filter(tx => tx.category_id === budget.category_id && tx.type === 'expense')
                  .reduce((sum, tx) => sum + tx.amount, 0);
                const isOver = spent > budget.amount;
                const category = categories.find(c => c.id === budget.category_id);

                return (
                  <div key={budget.id} className={`p-4 border-2 border-retro-black rounded-2xl ${isOver ? 'bg-rose-50' : 'bg-slate-50'}`}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-[9px] font-black uppercase">{category?.name}</span>
                      <i className={`fa-solid ${isOver ? 'fa-circle-exclamation text-rose-500' : 'fa-circle-check text-emerald-500'} text-[10px]`}></i>
                    </div>
                    <div className="text-xs font-black">{Math.round((spent / budget.amount) * 100)}% Used</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recommendations */}
          <div className="space-y-4">
            <h3 className="text-xs font-black uppercase border-b-2 border-retro-black pb-2">{t.report.recommendations}</h3>
            <div className="space-y-3">
              {[1, 2].map(i => (
                <div key={i} className="flex items-start space-x-3 p-3 bg-retro-yellow/10 border-2 border-retro-black rounded-xl">
                  <div className="w-6 h-6 bg-retro-yellow border-2 border-retro-black rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-[10px] font-black">{i}</span>
                  </div>
                  <p className="text-[10px] font-bold leading-tight">
                    {i === 1 
                      ? (language === 'id' ? "Kurangi pengeluaran di kategori Hiburan untuk meningkatkan tabungan." : "Reduce spending in Entertainment category to increase savings.")
                      : (language === 'id' ? "Gunakan fitur 'Auto-Budget' untuk bulan depan agar lebih terkontrol." : "Use 'Auto-Budget' feature for next month to stay more controlled.")
                    }
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t-4 border-retro-black bg-slate-50 text-center print:hidden">
          <button onClick={onClose} className="px-8 py-3 bg-retro-black text-white border-2 border-retro-black rounded-xl font-black uppercase text-xs shadow-[4px_4px_0_0_#000] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
            {t.report.btn_close}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default MonthlyReportModal;
```

## File: /components/SettingsModal.tsx
```tsx
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { translations } from '../translations';
import { AppLanguage, UserSettings, Account, Budget, RecurringTransaction, Category } from '../types';
import { financeService } from '../services/financeService';
import { authService } from '../services/supabase';
import { googleSheetsService } from '../services/googleSheetsService';

interface SettingsModalProps {
  language: AppLanguage;
  onClose: () => void;
  settings: UserSettings;
  onSettingsUpdate: (settings: UserSettings) => void;
  accounts: Account[];
  budgets: Budget[];
  recurring: RecurringTransaction[];
  categories: Category[];
  onDataRefresh: () => void;
  initialTab?: string;
}

const SettingsModal: React.FC<SettingsModalProps> = ({
  language,
  onClose,
  settings,
  onSettingsUpdate,
  accounts,
  budgets,
  recurring,
  categories,
  onDataRefresh,
  initialTab = 'profile'
}) => {
  const t = translations[language];
  const [activeTab, setActiveTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [isTestingBackup, setIsTestingBackup] = useState(false);
  const [backupStatus, setBackupStatus] = useState<{success?: boolean, message?: string}>({});

  // Profile State
  const [username, setUsername] = useState(settings.username || '');
  const [isUsernameAvailable, setIsUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);

  // Form States
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [newAccount, setNewAccount] = useState({ name: '', type: 'bank' as Account['type'], balance: '' });

  const [showAddBudget, setShowAddBudget] = useState(false);
  const [newBudget, setNewBudget] = useState({ category_id: '', amount: '', period: 'monthly' as Budget['period'] });

  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: '', type: 'expense' as Category['type'], color: '#6366f1' });

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (username !== settings.username && username.length >= 3) {
        setCheckingUsername(true);
        const { isAvailable } = await authService.checkUsernameAvailability(username);
        setIsUsernameAvailable(isAvailable);
        setCheckingUsername(false);
      } else {
        setIsUsernameAvailable(null);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [username, settings.username]);

  const handleSaveProfile = async () => {
    setLoading(true);
    try {
      const user = await authService.getCurrentUser();
      if (!user) throw new Error("No user");
      
      if (username !== settings.username && isUsernameAvailable) {
        await authService.updateUsername(user.id, user.email!, username);
      }
      
      const updatedSettings = { ...settings, username };
      await financeService.saveSettings(updatedSettings);
      onSettingsUpdate(updatedSettings);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await financeService.addAccount({
      name: newAccount.name,
      type: newAccount.type,
      initial_balance: parseFloat(newAccount.balance) || 0,
      user_id: ''
    });
    if (result) {
      onDataRefresh();
      setShowAddAccount(false);
      setNewAccount({ name: '', type: 'bank', balance: '' });
    }
    setLoading(false);
  };

  const handleAddBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await financeService.addBudget({
      category_id: newBudget.category_id,
      amount: parseFloat(newBudget.amount) || 0,
      period: newBudget.period,
      user_id: ''
    });
    if (result) {
      onDataRefresh();
      setShowAddBudget(false);
    }
    setLoading(false);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await financeService.addCategory({
      name: newCategory.name,
      type: newCategory.type,
      color: newCategory.color,
      user_id: ''
    });
    if (result) {
      onDataRefresh();
      setShowAddCategory(false);
    }
    setLoading(false);
  };

  const handleTestBackup = async () => {
    setIsTestingBackup(true);
    setBackupStatus({});
    try {
      const result = await googleSheetsService.testConnection();
      setBackupStatus({ success: result.success, message: result.message });
    } catch (err: any) {
      setBackupStatus({ success: false, message: err.message });
    } finally {
      setIsTestingBackup(false);
    }
  };

  const handleResetData = async () => {
    if (window.confirm(language === 'id' ? "Hapus semua data transaksi? Tindakan ini tidak bisa dibatalkan." : "Delete all transaction data? This action cannot be undone.")) {
      setLoading(true);
      await financeService.resetAllData();
      onDataRefresh();
      setLoading(false);
      alert(language === 'id' ? "Data berhasil direset." : "Data reset successfully.");
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white dark:bg-slate-900 border-4 border-retro-black w-full max-w-4xl h-[85vh] overflow-hidden rounded-[40px] shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] flex"
      >
        {/* Sidebar */}
        <div className="w-64 border-r-4 border-retro-black bg-slate-50 dark:bg-slate-800 flex flex-col">
          <div className="p-8 border-b-4 border-retro-black bg-retro-yellow">
            <h2 className="text-sm font-black uppercase tracking-tight">{t.settings.title}</h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {[
              { id: 'profile', icon: 'fa-user', label: t.settings.profile },
              { id: 'accounts', icon: 'fa-wallet', label: t.settings.accounts },
              { id: 'budgets', icon: 'fa-bullseye', label: t.settings.budgets },
              { id: 'recurring', icon: 'fa-repeat', label: t.settings.recurring },
              { id: 'categories', icon: 'fa-tags', label: t.settings.categories },
              { id: 'system', icon: 'fa-gears', label: t.settings.system },
              { id: 'backup', icon: 'fa-cloud-arrow-up', label: t.settings.backup },
              { id: 'help', icon: 'fa-circle-question', label: t.settings.help }
            ].map(item => (
              <button 
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center space-x-3 p-3 rounded-xl border-2 transition-all font-black uppercase text-[10px] ${
                  activeTab === item.id 
                    ? 'bg-retro-indigo text-white border-retro-black shadow-[3px_3px_0_0_#000]' 
                    : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <i className={`fa-solid ${item.icon} w-4`}></i>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <div className="p-6 border-t-4 border-retro-black">
            <button onClick={() => authService.signOut()} className="w-full py-3 bg-retro-rose text-white border-2 border-retro-black rounded-xl font-black uppercase text-[10px] shadow-[4px_4px_0_0_#000] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
              {t.settings.logout}
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-slate-900">
          <div className="p-6 border-b-4 border-retro-black flex justify-between items-center">
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-400">{activeTab}</h3>
            <button onClick={onClose} className="w-10 h-10 bg-white dark:bg-slate-800 border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0_0_#000] hover:bg-retro-rose hover:text-white transition-all">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-8">
            <AnimatePresence mode="wait">
              {activeTab === 'profile' && (
                <motion.div key="profile" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="max-w-md space-y-8">
                  <div className="flex items-center space-x-6">
                    <div className="relative group">
                      <div className="w-24 h-24 bg-retro-yellow border-4 border-retro-black rounded-[32px] flex items-center justify-center shadow-[6px_6px_0_0_#000] overflow-hidden">
                        {settings.profileImage ? (
                          settings.profileImage.startsWith('fa-') ? (
                            <i className={`fa-solid ${settings.profileImage} text-4xl`}></i>
                          ) : (
                            <img src={settings.profileImage} alt="Profile" className="w-full h-full object-cover" />
                          )
                        ) : (
                          <i className="fa-solid fa-user text-4xl"></i>
                        )}
                      </div>
                      <button className="absolute -bottom-2 -right-2 w-10 h-10 bg-white border-2 border-retro-black rounded-xl flex items-center justify-center shadow-[2px_2px_0_0_#000] hover:bg-retro-yellow transition-all">
                        <i className="fa-solid fa-camera text-xs"></i>
                      </button>
                    </div>
                    <div>
                      <h4 className="text-lg font-black uppercase">{settings.username || 'User'}</h4>
                      <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Premium Member</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-1">
                      <label className="text-[9px] font-black uppercase text-slate-400 ml-1">Username</label>
                      <div className="relative">
                        <input 
                          type="text" 
                          value={username} 
                          onChange={e => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                          className={`w-full bg-slate-50 dark:bg-slate-800 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none pr-10 ${isUsernameAvailable === true ? 'border-emerald-500' : isUsernameAvailable === false ? 'border-rose-500' : ''}`} 
                        />
                        <div className="absolute right-3 top-3">
                          {checkingUsername ? <i className="fa-solid fa-spinner fa-spin text-slate-400"></i> : isUsernameAvailable === true ? <i className="fa-solid fa-check text-emerald-500"></i> : isUsernameAvailable === false ? <i className="fa-solid fa-xmark text-rose-500"></i> : null}
                        </div>
                      </div>
                    </div>
                    <button onClick={handleSaveProfile} disabled={loading || (username !== settings.username && isUsernameAvailable === false)} className="w-full py-4 bg-retro-yellow text-retro-black border-2 border-retro-black rounded-2xl font-black text-xs uppercase tracking-widest shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                      {loading ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </motion.div>
              )}

              {activeTab === 'accounts' && (
                <motion.div key="accounts" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h4 className="text-sm font-black uppercase">{t.settings.accounts}</h4>
                    <button onClick={() => setShowAddAccount(true)} className="px-4 py-2 bg-retro-indigo text-white border-2 border-retro-black rounded-xl text-[10px] font-black uppercase shadow-[3px_3px_0_0_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-none transition-all">
                      Add Account
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {accounts.map(acc => (
                      <div key={acc.id} className="p-4 bg-white dark:bg-slate-800 border-2 border-retro-black rounded-2xl shadow-[4px_4px_0_0_#000] flex items-center justify-between group">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 bg-slate-100 dark:bg-slate-700 border-2 border-retro-black rounded-xl flex items-center justify-center">
                            <i className={`fa-solid ${acc.type === 'bank' ? 'fa-building-columns' : 'fa-wallet'}`}></i>
                          </div>
                          <div>
                            <p className="text-xs font-black uppercase">{acc.name}</p>
                            <p className="text-[8px] font-black uppercase text-slate-400">{acc.type}</p>
                          </div>
                        </div>
                        <button className="opacity-0 group-hover:opacity-100 transition-opacity text-retro-rose"><i className="fa-solid fa-trash"></i></button>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {activeTab === 'backup' && (
                <motion.div key="backup" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="max-w-md space-y-8">
                  <div className="bg-retro-yellow/10 border-4 border-retro-black p-6 rounded-[32px] space-y-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 bg-white border-2 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0_0_#000]">
                        <img src="https://www.gstatic.com/images/branding/product/1x/sheets_64dp.png" className="w-6 h-6" alt="Sheets" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black uppercase">Google Sheets Sync</h4>
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Auto-backup your transactions</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between p-3 bg-white border-2 border-retro-black rounded-xl">
                        <span className="text-[10px] font-black uppercase">Status</span>
                        <span className="text-[10px] font-black uppercase text-emerald-500">Connected</span>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-white border-2 border-retro-black rounded-xl">
                        <span className="text-[10px] font-black uppercase">Last Sync</span>
                        <span className="text-[10px] font-black uppercase text-slate-400">2 hours ago</span>
                      </div>
                    </div>
                    <button 
                      onClick={handleTestBackup}
                      disabled={isTestingBackup}
                      className="w-full py-3 bg-white border-2 border-retro-black rounded-xl font-black uppercase text-[10px] shadow-[4px_4px_0_0_#000] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all flex items-center justify-center space-x-2"
                    >
                      {isTestingBackup ? <i className="fa-solid fa-spinner fa-spin"></i> : <i className="fa-solid fa-vial"></i>}
                      <span>Test Connection</span>
                    </button>
                    {backupStatus.message && (
                      <p className={`text-[8px] font-black uppercase text-center ${backupStatus.success ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {backupStatus.message}
                      </p>
                    )}
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-xs font-black uppercase border-b-2 border-retro-black pb-2">Danger Zone</h4>
                    <button onClick={handleResetData} className="w-full py-4 border-2 border-retro-rose text-retro-rose rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-retro-rose hover:text-white transition-all">
                      Reset All Data
                    </button>
                  </div>
                </motion.div>
              )}

              {activeTab === 'help' && (
                <motion.div key="help" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="p-6 bg-white dark:bg-slate-800 border-4 border-retro-black rounded-[32px] shadow-[8px_8px_0_0_#000] space-y-4">
                      <div className="w-12 h-12 bg-retro-yellow border-2 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0_0_#000]">
                        <i className="fa-solid fa-book text-xl"></i>
                      </div>
                      <h4 className="text-sm font-black uppercase">User Guide</h4>
                      <p className="text-[10px] font-bold text-slate-500 uppercase leading-relaxed">Learn how to use direkapin effectively with our comprehensive guide.</p>
                      <button className="text-[10px] font-black uppercase underline text-retro-indigo">Read Guide</button>
                    </div>
                    <div className="p-6 bg-white dark:bg-slate-800 border-4 border-retro-black rounded-[32px] shadow-[8px_8px_0_0_#000] space-y-4">
                      <div className="w-12 h-12 bg-retro-indigo border-2 border-retro-black rounded-2xl flex items-center justify-center shadow-[4px_4px_0_0_#000] text-white">
                        <i className="fa-solid fa-headset text-xl"></i>
                      </div>
                      <h4 className="text-sm font-black uppercase">Support</h4>
                      <p className="text-[10px] font-bold text-slate-500 uppercase leading-relaxed">Need help? Our team is here to assist you with any issues.</p>
                      <button className="text-[10px] font-black uppercase underline text-retro-indigo">Contact Support</button>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-800 border-2 border-retro-black p-6 rounded-3xl">
                    <h4 className="text-xs font-black uppercase mb-4">Frequently Asked Questions</h4>
                    <div className="space-y-4">
                      {[
                        { q: "Is my data secure?", a: "Yes, we use industry-standard encryption and Supabase for secure data storage." },
                        { q: "How does AI work?", a: "We use Google Gemini to analyze your transactions and provide financial insights." }
                      ].map((faq, i) => (
                        <div key={i} className="space-y-1">
                          <p className="text-[10px] font-black uppercase text-retro-indigo">{faq.q}</p>
                          <p className="text-[10px] font-bold text-slate-500">{faq.a}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>

      {/* Add Account Modal */}
      <AnimatePresence>
        {showAddAccount && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white dark:bg-slate-800 border-4 border-retro-black w-full max-w-sm rounded-[40px] shadow-[12px_12px_0px_0px_rgba(0,0,0,1)] overflow-hidden">
              <div className="p-6 border-b-4 border-retro-black bg-retro-yellow flex justify-between items-center">
                <h3 className="text-sm font-black uppercase">Add Account</h3>
                <button onClick={() => setShowAddAccount(false)}><i className="fa-solid fa-xmark"></i></button>
              </div>
              <form onSubmit={handleAddAccount} className="p-6 space-y-4">
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase text-slate-400 ml-1">Account Name</label>
                  <input type="text" required value={newAccount.name} onChange={e => setNewAccount({...newAccount, name: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" />
                </div>
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase text-slate-400 ml-1">Type</label>
                  <select value={newAccount.type} onChange={e => setNewAccount({...newAccount, type: e.target.value as any})} className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none">
                    <option value="bank">Bank</option>
                    <option value="e-wallet">E-Wallet</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[8px] font-black uppercase text-slate-400 ml-1">Initial Balance</label>
                  <input type="number" required value={newAccount.balance} onChange={e => setNewAccount({...newAccount, balance: e.target.value})} className="w-full bg-slate-50 dark:bg-slate-900 border-2 border-retro-black rounded-xl p-3 text-xs font-bold focus:outline-none" />
                </div>
                <button type="submit" className="w-full py-4 bg-retro-yellow border-2 border-retro-black rounded-2xl font-black text-xs uppercase shadow-[5px_5px_0px_0px_rgba(0,0,0,1)] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all">
                  Save Account
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SettingsModal;
```

## File: /components/TutorialModal.tsx
```tsx
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { translations } from '../translations';
import { AppLanguage } from '../types';

interface TutorialModalProps {
  language: AppLanguage;
  onClose: () => void;
}

const TutorialModal: React.FC<TutorialModalProps> = ({ language, onClose }) => {
  const t = translations[language];
  const [step, setStep] = useState(0);

  const steps = [
    {
      title: language === 'id' ? "Selamat Datang!" : "Welcome!",
      description: language === 'id' ? "direkapin adalah asisten keuangan pribadi bertenaga AI yang membantu Anda mengelola uang dengan gaya neo-brutalisme." : "direkapin is an AI-powered personal finance assistant that helps you manage your money with neo-brutalism style.",
      icon: "fa-hand-peace",
      color: "bg-retro-yellow"
    },
    {
      title: language === 'id' ? "Input Suara & Foto" : "Voice & Photo Input",
      description: language === 'id' ? "Cukup ucapkan pengeluaran Anda atau foto struk belanja. AI kami akan otomatis mencatatnya untuk Anda." : "Just say your expenses or take a photo of your receipt. Our AI will automatically record it for you.",
      icon: "fa-microphone-lines",
      color: "bg-retro-indigo"
    },
    {
      title: language === 'id' ? "Analisis Cerdas" : "Smart Analysis",
      description: language === 'id' ? "Dapatkan wawasan mendalam tentang kebiasaan belanja Anda dan tips menabung yang dipersonalisasi." : "Get deep insights into your spending habits and personalized saving tips.",
      icon: "fa-brain",
      color: "bg-emerald-400"
    },
    {
      title: language === 'id' ? "Sync Google Sheets" : "Google Sheets Sync",
      description: language === 'id' ? "Semua data Anda dapat disinkronkan otomatis ke Google Sheets untuk cadangan dan analisis lebih lanjut." : "All your data can be automatically synced to Google Sheets for backup and further analysis.",
      icon: "fa-file-excel",
      color: "bg-retro-rose"
    }
  ];

  const nextStep = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-retro-black/80 backdrop-blur-md z-[110] flex items-center justify-center p-6">
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="bg-white border-4 border-retro-black w-full max-w-md rounded-[40px] shadow-[20px_20px_0px_0px_rgba(0,0,0,1)] overflow-hidden"
      >
        <div className={`p-12 ${steps[step].color} border-b-4 border-retro-black flex flex-col items-center justify-center space-y-6 transition-colors duration-500`}>
          <motion.div 
            key={step}
            initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            className="w-24 h-24 bg-white border-4 border-retro-black rounded-[32px] flex items-center justify-center shadow-[8px_8px_0_0_#000]"
          >
            <i className={`fa-solid ${steps[step].icon} text-4xl`}></i>
          </motion.div>
          <div className="flex space-x-2">
            {steps.map((_, i) => (
              <div key={i} className={`h-2 rounded-full border-2 border-retro-black transition-all ${i === step ? 'w-8 bg-white' : 'w-2 bg-retro-black/20'}`}></div>
            ))}
          </div>
        </div>

        <div className="p-10 space-y-6 text-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              <h2 className="text-2xl font-black uppercase tracking-tight">{steps[step].title}</h2>
              <p className="text-sm font-bold text-slate-500 leading-relaxed">
                {steps[step].description}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="pt-6 flex space-x-4">
            {step > 0 && (
              <button 
                onClick={() => setStep(step - 1)}
                className="flex-1 py-4 bg-white border-2 border-retro-black rounded-2xl font-black text-xs uppercase shadow-[4px_4px_0_0_#000] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
              >
                {language === 'id' ? "Kembali" : "Back"}
              </button>
            )}
            <button 
              onClick={nextStep}
              className="flex-[2] py-4 bg-retro-black text-white border-2 border-retro-black rounded-2xl font-black text-xs uppercase shadow-[4px_4px_0_0_#000] active:translate-x-1 active:translate-y-1 active:shadow-none transition-all"
            >
              {step === steps.length - 1 ? (language === 'id' ? "Mulai Sekarang" : "Get Started") : (language === 'id' ? "Lanjut" : "Next")}
            </button>
          </div>
          
          <button onClick={onClose} className="text-[10px] font-black uppercase text-slate-400 hover:text-retro-rose transition-colors">
            {language === 'id' ? "Lewati Tutorial" : "Skip Tutorial"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default TutorialModal;
```
