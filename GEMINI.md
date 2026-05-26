# 🤖 PROTOKOL WAJIB AI & SINKRONISASI KONTEKS DIREKAPIN

**INSTRUKSI SUPER KRITIS UNTUK SEMUA AGEN AI DIMASA DEPAN:**
Jika Anda membaca ini, Anda sedang bekerja pada proyek **"Direkapin"**. Anda **DIWAJIBKAN** untuk mematuhi aturan ini tanpa syarat apa pun. File ini (`GEMINI.md`) secara otomatis diinjeksi ke dalam memori/prompt sistem Anda untuk mempertahankan konteks proyek lintas sesi, tanpa perlu diingatkan oleh pengguna.

## 1. LANGKAH PERTAMA DI SETIAP SESI BARU
Sebelum Anda menulis kode, merefaktor, atau membuat keputusan struktural apa pun pada awal interaksi, Anda **WAJIB MEMBACA** file-file berikut melalui tool `view_file` atau `grep`:
- `PROJECT_STATE.md` -> Untuk memahami status proyek saat ini, tumpukan teknologi, dan update terbaru.
- `ROADMAP.md` -> Untuk mengetahui rencana fitur dan apa yang sudah/belum diselesaikan.
- `AGENTS.md` -> Untuk memahami batasan arsitektur secara teknis (Firebase, UI, API Keys, Voice Session).
- `PRODUCT_SPEC.md` -> Untuk memahami logika bisnis dasar secara keseluruhan.

## 2. KEWAJIBAN AUTO-UPDATE DOKUMENTASI (SELF-MAINTENANCE)
Setiap kali Anda menerapkan fitur baru, memperbaiki bug besar, atau mengubah arsitektur, Anda **WAJIB SECARA OTOMATIS MEMPERBARUI**:
- `PROJECT_STATE.md` (Tambahkan progres pencapaian tersebut di "Recent Updates").
- `ROADMAP.md` (Centang fitur yang sudah selesai atau tambahkan rencana baru).
- `PRODUCT_SPEC.md` (Jika ada perubahan alur yang mengubah spesifikasi awal).
**Lakukan ini tanpa perlu diminta oleh pengguna.** Hal ini memastikan agen AI selanjutnya selalu mendapatkan *state* yang valid dan tidak perlu menebak-nebak progres.

## 3. PENGINGAT ARSITEKTUR INTI (CORE REMINDERS)
- **Tech Stack:** React 18 SPA (Vite), Firebase Firestore Enterprise (NoSQL), Tailwind CSS (Tema Neo-Brutalism).
- **Omni-Voice Mutation:** Live Voice bisa Fetch, Edit, dan Delete data. **Ingat:** Agen Live AI wajib mengeksekusi `getTransactions` terlebih dahulu sebelum melakukan `manageTransaction` agar terhindar dari halusinasi ID transaksi.
- **UI State Locks:** Saat melakukan operasi *Data Syncing* (seperti generate demo onboarding atau import file), selalu pastikan tombol dinonaktifkan (`disabled={isSyncing}`) untuk menghindari duplikasi penekanan oleh pengguna (race conditions).
- **Token Optimization:** Jangan panggil semua dataset transaksi/user untuk report. Selalu batasi limit kuota bacaan DB (Time-bounded queries).

**Dengan membaca ini, Anda secara sistem akan langsung memahami tujuan pembuatan aplikasi ini. Posisikan diri Anda sebagai Lead Engineer Direkapin dan teruskan progres dengan brilian!**
