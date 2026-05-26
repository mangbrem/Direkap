# Direkapin - Pre-Launch Audit & Debugging Implementation Plan

## Fase 1: Keamanan & Stabilitas Kritis (Critical Security & Stability) - [SELESAI]
1. **Pembersihan Webhook & Firebase Security Rules:**
   - Memastikan tidak ada akses database yang terekspos. Semua interaksi database wajib menggunakan validasi `.where('userId', '==', auth.uid)`.
   - Mengaudit `server.ts` pada bagian Webhook Telegram, pastikan payload injection terlindungi oleh filter *userId*.
2. **Memory Leaks & Connections Cleanup:**
   - Melakukan audit pada hook `useEffect` di `App.tsx`, `LiveVoiceSession.tsx`, dan `ChatInterface.tsx`.
   - Menjamin bahwa koneksi WebSocket (untuk Omnivoice) dan *Listeners* (Firebase `onSnapshot`) ditutup secara sempurna (Zero zombie processes).
   - Memastikan `AudioContext` tidak menggantung dan memenuhi memori user selama Live Voice session.

## Fase 2: Integritas Data & Transaksi (High) - [SELESAI]
1. **Proteksi Limit Kuota Firestore (O(N) Avoidance):**
   - Memeriksa pemanggilan koleksi `transactions`. Mengamankan agar system selalu memanggil data berbasis batas waktu (*time-bounded queries*, missal: bulan ini) bukan keseluruhan data sejak pembuatan akun.
   - Menjamin query agregasi UI hanya menggunakan `accounts` sebagai *Single Source of Truth* untuk balance.
2. **Sinkronisasi UI State (Race Condition Prevention):**
   - Memeriksa penggunaan `isSyncing` pada komponen-komponen kritis seperti `ChatInterface` (saat Generate AI), `SettingsModal` (saat import), dan `LiveVoiceSession` (saat *manageTransaction*). Tombol harus disable selama proses backend berlangsung.
3. **Penyempurnaan Omni-voice Action Log:**
   - Memastikan cache LLM di `geminiService.ts` tervalidasi ulang jika *hash balance* berubah, mengurangi panggilan ganda (LLM calls).

## Fase 3: Optimasi Performa UI & Render (Medium) - [SELESAI]
1. **Optimalisasi React Hooks & Re-renders:**
   - Menganalisa `App.tsx` agar perpindahan state tidak memicu render beruntun pada komponen anak seperti `FinancialDashboard` atau `ChatInterface`.
2. **Refactoring Beban Render Frontend:**
   - Menyederhanakan animasi *Neo-Brutalist* jika berdampak berat pada render *Tree* DOM.

## Fase 4: Pembersihan Beban Codebase (Cleanup & Housekeeping) - [SELESAI]
1. Menghapus belasan file script test dan integrasi lama yang tidak lagi dipakai di fase *production*, antara lain:
   - File konfigurasi lama (seperti `localDB.ts`, `firebaseWrapper.ts`).
   - Seluruh file yang diawali dengan `test-*.mjs`, `test-*.cjs`, dan `test-*.ts`.
   - Script-script perbaikan manual yang sudah kedaluwarsa (`updateDb.cjs`, `fix-ui.cjs`, `updateLedger.cjs`).
   - Placeholder data usang (`test-data.ts`, `test-accounts.ts`).
2. Menghapus pemanggilan console (seperti `console.log`) yang masih bertebaran untuk menutupi jejak proses debug dari console production.

---
**Status Audit Plan: SELESAI SELURUHNYA (COMPLETED)**

