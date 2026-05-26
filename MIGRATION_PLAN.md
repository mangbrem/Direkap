# 🚀 Direkapin: Google Cloud Ecosystem Migration Plan

Dokumen ini menjelaskan rencana migrasi infrastruktur dari Vercel (Frontend) & Hugging Face (Backend) menuju **Google Cloud Platform (GCP)** secara penuh menggunakan **Google Cloud Run**.

## 🎯 Target Arsitektur
- **Runtime**: Google Cloud Run (Full-stack Express + Vite)
- **CI/CD**: AI Studio -> GitHub -> Google Cloud Build -> Cloud Run
- **Secrets**: Google Secret Manager
- **Database**: Firebase Firestore (Enterprise/Blaze Plan)
- **Auth**: Firebase Auth
- **Domain**: Google Cloud Run Custom Domains (SSL Managed by Google)

---

## 🛠️ Langkah-Langkah Migrasi (A - Z)

### Fase A: Persiapan Project (Wajib)
1. [x] **Upgrade Firebase ke Blaze Plan**: Masuk ke [Firebase Console](https://console.firebase.google.com/), klik "Usage and Billing" di pojok kiri bawah, lalu upgrade ke **Blaze Plan**.
2. [x] **Setup GCP Billing**: Pastikan billing account sudah terhubung di [Google Cloud Console](https://console.cloud.google.com/).

### Fase B: Aktivasi API & Infrastruktur
1. [x] **Aktivasi Cloud Run API**: Jalankan aktivasi di [GCP Cloud Run](https://console.cloud.google.com/run).
2. [x] **Aktivasi Cloud Build**: Jalankan aktivasi di [Cloud Build](https://console.cloud.google.com/cloud-build).
3. [x] **Aktivasi Secret Manager**: Jalankan aktivasi di [Secret Manager](https://console.cloud.google.com/security/secret-manager).

### Fase C: Konfigurasi CI/CD & Deployment
1. [x] **Deploy Pertama**: Gunakan tombol "Create Service" di Cloud Run.
2. [x] **Set Continuous Deployment**: Pilih "Set up with Cloud Build".
3. [x] **Connect Repository**: Pilih GitHub dan arahkan ke repo `mangbrem/direkapin`.
4. [x] **Build Configuration**: Pilih **Dockerfile** (Sudah dioptimalkan untuk Cloud Run).
5. [x] **Port Config**: Port sudah diset ke `3000` di server & Dockerfile.

### Fase D: Migrasi Variabel Lingkungan (Security)
Pindahkan variabel berikut dari `.env` ke **Secret Manager** GCP:
- [x] Variabel Sistem & Aplikasi: `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, dll.
- [x] Firebase Admin Secrets: `FIREBASE_PROJECT_ID`, `FIREBASE_PRIVATE_KEY`
- [x] Email SMTP: `SMTP_USER` & `SMTP_PASS`

### Fase E: Finalisasi & Domain
1. [x] **Pemetaan Domain**: Di halaman Cloud Run, pilih tab "Manage Custom Domains" (sekaligus nambahin Auth Domain di Firebase tadi).
2. [x] **Update Telegram Webhook**: Ganti URL Webhook di bot Telegram ke URL baru dari Cloud Run.

---

## 📱 Alur Kerja Pengembangan (Pasca Migrasi)
1. Developer mengedit kode di **AI Studio** (via HP).
2. Developer menekan tombol **"Sync to GitHub"** di menu Settings AI Studio.
3. **GitHub** menerima push.
4. **Google Cloud Build** secara otomatis memicu build container baru.
5. **Google Cloud Run** mengupdate aplikasi secara otomatis (Zero Downtime).

---

## ⚠️ Checklist Keamanan Terakhir
- [x] Pastikan tidak ada `.env` yang ter-push ke GitHub.
- [x] Pastikan Firestore Rules sudah dalam mode `Blaze Plan` (Enterprise).
- [x] Matikan service lama di Vercel & HF Spaces setelah migrasi selesai untuk menghindari biaya ganda.

---
*Dibuat secara otomatis oleh Omni-Brain AI untuk mendukung pengembangan Direkapin yang lebih scalable.*
