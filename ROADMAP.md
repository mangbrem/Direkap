# 🚀 Direkapin Development Roadmap

Dokumen ini adalah panduan strategis untuk pengembangan aplikasi **Direkapin**. Roadmap ini berfungsi sebagai memori jangka panjang proyek untuk memastikan kesinambungan fitur dan visi aplikasi.

---

## 🟢 Phase 1: Foundation & Core (Completed)
- [x] Neo-Brutalism UI/UX Design
- [x] Multi-language Support (ID/EN)
- [x] Omni-Voice Command Integration
- [x] Voice-driven Transaction Management (Create, Edit, Delete via Voice)
- [x] Smart OCR for Receipts
- [x] Professional Accounting Engine (Balance Sheet, Income Statement, Cash Flow)
- [x] Excel Export & Google Sheets Synchronization
- [x] Long-term AI Memory (User Personality & Habits)
- [x] Subscription System (Free/Pro Tiers)
- [x] Onboarding & Demo Data Generation Framework
- [x] Zero-Cost API Infrastructure (Waterfall AI Fallback: Gemini -> Groq -> OpenRouter -> Cohere)
- [x] Zero-Trust Local Database Architecture (Split-Firebase offline user data & cloud-sync integrations)

---

## 🟡 Phase 2: Intelligence & Forecasting (Next Priority)
### 1. AI Financial Forecasting
- [ ] **Balance Prediction:** Memprediksi saldo akhir bulan berdasarkan tren.
- [ ] **"What-If" Simulator:** Simulasi dampak pembelian besar terhadap cash flow masa depan.
- [ ] **Smart Alerts:** Notifikasi proaktif jika ada anomali pengeluaran sebelum anggaran habis.

### 2. Advanced Asset Tracking
- [ ] **Real-time Investment API:** Integrasi harga Emas, Saham (IDX), dan Crypto.
- [ ] **Net Worth Deep Dive:** Visualisasi pertumbuhan kekayaan bersih dari waktu ke waktu.
- [ ] **Asset Allocation Advisor:** Rekomendasi rebalancing portofolio berbasis profil risiko.

---

## 🟠 Phase 3: Collaboration & Social
### 3. Shared Spaces (Multi-User)
- [ ] **Family/Couple Wallets:** Satu dompet dikelola bersama dengan sinkronisasi real-time.
- [ ] **Shared Budgeting:** Kolaborasi dalam menetapkan dan mencapai target anggaran.
- [ ] **Contributor Audit Log:** Melacak siapa yang mencatat transaksi di ruang bersama.

### 4. Gamification & Behavioral Finance
- [ ] **Financial Milestones:** Badge dan achievement untuk pencapaian finansial.
- [ ] **Saving Challenges:** Modul tantangan menabung interaktif (e.g., 52-week challenge).
- [ ] **Identity Evolution:** Kepribadian AI yang berevolusi seiring membaiknya kesehatan finansial user.

---

## 🔴 Phase 4: Advanced Modules & Ecosystem
### 5. Tax & Legal Assistant (ID Market Focus)
- [ ] **Estimasi Pajak (PPh 21/Final):** Perhitungan otomatis berdasarkan pemasukan.
- [ ] **SPT-Ready Reports:** Ekspor data yang diformat khusus untuk pelaporan pajak.

### 6. Debt Management System
- [ ] **Debt Snowball/Avalanche Planner:** Strategi pelunasan hutang otomatis.
- [ ] **Interest Visualizer:** Melihat dampak bunga terhadap total hutang.

### 7. UI/UX Personalization
- [ ] **Theme Warehouse:** Tema tambahan (Cyberpunk, Retro, Minimalist).
- [ ] **Customizable Dashboard Widgets:** Drag-and-drop layout untuk user.

---

## 🛠 Technical Debt & Security
- [x] Pre-Launch Security & Stability Audit: Secured firestore rules, optimized React Hook memory leaks, and purged test files.
- [x] Pure Native Android Migration: Completely pivoted the application architecture to a pure native Kotlin Jetpack Compose Android app (`app/src/main/java`). Removed Capacitor wrapper dependency. Added full Neo-Brutalist navigation (MainScreen, ChatScreen, DashboardScreen).
- [ ] Biometric Lock: Implement FaceID/Fingerprint natively using Android `BiometricPrompt`.
- [ ] End-to-End Encryption: Enkripsi tambahan untuk catatan transaksi sensitif.
- [x] **Offline Mode Enhancement:** Sinkronisasi data yang lebih tangguh saat koneksi tidak stabil (Completed in V1.5).

---

*Terakhir diperbarui: 14 Mei 2026*
*Status: Menunggu instruksi untuk memulai Phase 2.*
