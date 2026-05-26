# Implementasi Sistem Referral & Pembaruan Keamanan Auth

## Kesimpulan Konsep & Analisis (Pros & Cons)
**Konsep:**
- **Reward:** *Give 7 days, Get 7 days.* Pengguna baru yang memasukkan kode mendapatkan uji coba Pro 7 hari. Pemilik kode (referer) otomatis mendapatkan tambahan masa aktif Pro 7 hari.
- **Cap Limit:** Maksimal reward untuk referer dibatasi hingga 1 tahun (sekitar 52 sukses referral).
- **Promo Code Global:** Kode statis `cobadirekapin` yang bisa diklaim user baru (hanya dapat reward klaim trial 7 hari, tanpa memberikan reward ke pihak lain).
- **Keamanan Anti-Abuse:** Menghapus pendaftaran email manual, wajib menggunakan Google Sign-In, untuk mencegah pembuatan *dummy accounts* (ternak akun) untuk eksploitasi fitur referral.

**Pros (Kelebihan):**
1. **Pertumbuhan Organik (Viral Engine):** Sistem "sama-sama untung 7 hari" sangat memotivasi pengguna untuk membagikan aplikasi ke teman-temannya.
2. **Biaya Akuisisi Nol:** Anda mendapatkan pengguna baru secara gratis hanya dengan "membayar" menggunakan masa aktif Pro.
3. **Mencegah Eksploitasi (Abuse):** Dengan dihapusnya pendaftaran email manual (hanya Google) dan adanya limit klaim 1 kali per akun, meminimalisir pengguna membuat banyak email bodong untuk memperpanjang akun utama mereka secara curang. Promo juga dibatasi maksimal setahun per referer.
4. **Promo Awal Tepat Sasaran:** Kode `cobadirekapin` sangat berguna untuk promosi massal (ads, sosmed) di mana pengguna tidak memiliki teman yang sudah menggunakan aplikasi.

**Cons (Kekurangan) & Solusi:**
1. **Barrier to Entry Trial:** Jika user baru tidak punya teman atau tidak tahu kode promo massal, mereka sama sekali tidak bisa mencoba fitur Pro (karena tombol trial digembok kode).
   *Solusi:* Kita harus pastikan memajang kode promo `cobadirekapin` di teks promosi, Landing Page, atau langsung mengisinya sebagian di form (pre-filled jika lewat link tertentu).
2. **User Email Lama:** Penghapusan "Sign Up" email dapat membingungkan yang belum pernah login sebelumnya, namun user yang telah daftar tetap bisa beraktivitas menggunakan Google.

Secara teknis, rencana ini **SANGAT SOLID** untuk sebuah aplikasi SaaS tahap awal (Growth Phase) dengan basis langganan pro.

---

## 📅 Rencana Eksekusi Bertahap (Implementation Plan)

### Tahap 1: Pembaruan Keamanan Autentikasi (Anti-Abuse)
- [x] **Modifikasi `Auth.tsx`**: 
  - Hilangkan tombol/mode "Daftar Manual" (Sign Up) menggunakan form Email dan Password.
  - Sisakan form email hanya untuk mode "Login" (Masuk), sehingga user lama yang sudah punya password masih bisa masuk tanpa Google Sign-In.
  - Autentikasi pendaftaran (Sign Up) untuk pengguna baru sepenuhnya diarahkan menggunakan **Google Sign-In**.

### Tahap 2: Pembaruan Skema Database (Firestore & Rules)
- [x] **Penyajian Struktur Kolom di Profil**:
  - `referralCode` (string): Kode rujukan unik milik pengguna (misal: dibuat otomatis dari username + angka).
  - `hasRedeemedTrial` (boolean): Menandakan jika user sudah pernah mengklaim trial promo/referral (maksimal 1 kali).
  - `totalReferrals` (number): Menghitung jumlah rujukan sukses (maksimal 52 untuk batasan cap 1 tahun).
- [x] **Koleksi `referral_history` (Opsional/Audit)**: Menyimpan log siapa mengundang siapa, tanggal, dan statusnya.
- [x] **Pembaruan `firestore.rules`**: Mencegah eksploitasi client-side di mana field ini tidak bisa dimanipulasi manual kecuali lewat alur sistem yang sah.

### Tahap 3: Pembuatan Logika Backend (Referral Service)
- [x] **Auto-generate Kode**: Menambahkan pembuatan `referralCode` unik ke dalam proses onboarding/saat registrasi profil baru.
- [x] **Fungsi `redeemPromoCode(code)`**:
  - Validasi: Apakah `hasRedeemedTrial` masih `false`?
  - Cek jika `code === 'cobadirekapin'`:
    - Aktifkan Pro selama 7 hari untuk user yang memanggil.
    - Set `hasRedeemedTrial = true`.
  - Cek jika `code == referralCode` dari user lain di DB:
    - Aktifkan Pro 7 hari untuk user yg memanggil, set `hasRedeemedTrial = true`.
    - Tambahkan Pro 7 hari ke akun referer (pemilik kode). Logikanya: Jika referer *free*, jadikan *pro* (mulai hari ini + 7 hari). Jika referer sudah *pro* atau sedang masa *trial*, tambahkan `subscriptionExpiry` atau `trialEndDate` sebanyak 7 hari.
    - Tambah `totalReferrals += 1` pada referer. (Validasi klaim ini maksimal 52 kali alias 364 hari).
  - Jika kode tidak valid: Tolak dengan pesan error.

### Tahap 4: Implementasi UI (Tampilan Pengguna)
- [x] **Pemberitahuan Kode Sendiri (`SettingsModal.tsx`)**: 
  - Tampilkan Kode Referral user di halaman profil (dengan tombol *Copy* untuk memudahkan berbagi).
  - Tampilkan hitungan "Total Teman yang Diundang: X (Maks. 52)".
- [x] **Form Input Kode Klaim (`SettingsModal.tsx` & Welcome Screen)**:
  - Modifikasi banner "Mulai Trial 7 Hari". Yang awalnya langsung klik, sekarang akan memunculkan popup "Masukkan Kode Promosi atau Referral".
  - Integrasikan UI popup dengan layanan `redeemPromoCode`.
  - Berikan animasi *success* ketika klaim berhasil.

---

Rencana Siap Dieksekusi 🚀
Silakan setujui rencana ini agar saya dapat langsung memulainya tahap per tahap.
