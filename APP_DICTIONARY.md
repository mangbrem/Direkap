# Kamus Besar Aplikasi Direkapin (APP_DICTIONARY.md)

Dokumen ini adalah panduan lengkap dan kamus untuk memahami seluruh struktur, file, serta istilah teknis yang ada di dalam aplikasi **Direkapin**. Dokumen ini dirancang dengan bahasa yang mudah dipahami oleh orang awam maupun sebagai referensi pembelajaran untuk AI (Kecerdasan Buatan).

---

## 🏗️ Penjelasan Struktur Folder

Aplikasi ini memiliki beberapa lokasi penyimpanan (folder) utama:

1. **`/` (Root / Folder Utama)**: Berisi file-file konfigurasi dasar, skrip awal, dan halaman utama aplikasi.
2. **`/components/`**: Berisi "bagian-bagian visual" (komponen) UI aplikasi seperti tombol, halaman dashboard, popup pengaturan, dll.
3. **`/services/`**: Berisi file-file "mesin" atau logika di balik layar, tempat aplikasi berinteraksi dengan database, AI, atau layanan luar lainnya.
4. **`/public/`**: Berisi file statis seperti gambar icon, HTML statis privasi, dan file pendukung aplikasi yang langsung bisa diakses publik.

---

## 📂 Penjelasan Setiap File di Aplikasi

### 1. File di Folder Utama (Root)

*   **`App.tsx`**: Inti dari tampilan layar aplikasi. File ini yang pertama kali menyatukan seluruh komponen visual (Dashboard, Pengaturan, Chat, dll) sebelum ditampilkan ke pengguna.
*   **`constants.tsx`**: Daftar data tetap yang tidak berubah-ubah (konstanta), seperti daftar ikon yang dipakai di aplikasi, atau pengaturan dasar mata uang.
*   **`firebase-applet-config.json`** & **`firebase-blueprint.json`**: File resep/konfigurasi yang memberitahu sistem ke mana harus terhubung dengan database Firebase (milik Google).
*   **`firestore.rules`**: Buku aturan keamanan untuk database. Menentukan siapa saja yang boleh membaca atau mengubah data (misal: "cuma user A yang bisa liat datanya sendiri").
*   **`index.css`**: File desain warna dan gaya (CSS). Di sini kita juga memasukkan Tailwind (alat bantu desain).
*   **`index.html`**: Kerangka utama website. Sebuah halaman kosong tempat React akan "menggambar" aplikasinya.
*   **`index.tsx`**: Penjaga pintu masuk React. Dia yang bertugas mengambil kerangka di `index.html` lalu memasukkan `App.tsx` ke dalamnya.
*   **`metadata.json`**: Berisi identitas singkat aplikasi ini ketika berada di dalam sistem AI Studio.
*   **`package.json`** & **`package-lock.json`**: Mirip seperti struk belanja. Mencatat semua perpustakaan (library dari pihak ketiga) apa saja yang digunakan oleh aplikasi ini (misalkan: react, firebase, tailwind).
*   **`server.ts`**: "Mesin Belakang" (Backend) khusus, yang digunakan untuk menangani beberapa lalu-lalang data yang butuh keamanan ekstra dan integrasi bot (Telegram).
*   **`test-accounts.ts`** & **`test-data.ts`**: Berisi data bohongan (dummy) yang dipakai pembuat aplikasi untuk sekadar mencoba dan menguji apakah aplikasi berjalan lancar sebelum dirilis.
*   **`themes.ts`**: Kumpulan warna-warni untuk mempercantik aplikasi (Tema Gelap, Terang, dll).
*   **`translations.ts`**: Kamus bahasa aplikasi. Tempat di mana teks diubah dari bahasa Inggris ke Indonesia.
*   **`types.ts`**: Cetakan data. File ini memberi tahu program seperti apa bentuk data-nya (contoh: "Transaksi itu harus punya angka uang dan tanggal!").
*   **`.env`** & **`.env.example`**: Brankas rahasia. Tempat menyimpan kunci-kunci sandi penting seperti akses API.
*   **`tailwind.config.js`**, **`postcss.config.js`**, **`vite.config.ts`**, **`tsconfig.json`**: Dokumen aturan untuk mesin-mesin pembangunan (Build Tools) seperti Vite, Tailwind, dan TypeScript, agar bisa menerjemahkan kode menjadi website.
*   **`PRODUCT_SPEC.md`**, **`ROADMAP.md`**, **`PROJECT_STATE.md`**, **`MOBILE_DEPLOYMENT.md`**: Dokumen catatan rencana dari si penyusun program mengenai arah pembuatan, fitur yang sudah direalisasi, dan catatan pembuatan versi handphone.
*   **`Dockerfile`**: Resep untuk mesin peluncuran ke cloud/internet umum.
*   **`capacitor.config.ts`**: File konfigurasi untuk Capacitor, apabila aplikasi website ini mau digulung dan dipaketkan menjadi file installer handphone (APK untuk Android / IPA untuk iOS).

### 2. File di Folder `components/` (Komponen Visual)

Komponen adalah lego-lego kecil yang saling disambungkan menjadi halaman utama.

*   **`AdminDashboard.tsx`**: Halaman kendali rahasia untuk Admin agar bisa melihat seluruh isi data dan mengelola pengguna.
*   **`AppPortfolio.tsx`**: Halaman pemaparan riwayat atau penjelasan bagi pembuat tentang kemampuannya (seperti brosur online).
*   **`Auth.tsx`**: Pintu masuk aplikasi. Form untuk pengguna masuk (Login) atau mendaftar (Register).
*   **`ChatInterface.tsx`**: Tampilan tempat pengguna mengetik dan mengobrol secara "ajaib" dengan AI pencatat keuangan.
*   **`ErrorBoundary.tsx`**: "Pelampung Penyelamat". Jika website tiba-tiba rusak/error di tengah-tengah pemakaian, tampilan ini mencegah website langsung blank putih.
*   **`FinancialDashboard.tsx`**: Halaman paling penting! Tempat memunculkan grafik-grafik, angka saldo uang, dan daftar pengeluaran milik si pengguna.
*   **`LandingPage.tsx`**: Halaman depan website layaknya spanduk toko. Muncul untuk pengguna yang belum login, berisi promosi betapa mudahnya pakai aplikasi ini.
*   **`LiveVoiceSession.tsx`**: Komponen pendengar suara. Jika diklik, aplikasi akan langsung mencoba mengerti apa yang pengguna sebutkan melalui microphone.
*   **`ManualPaymentModal.tsx`**: Layar popup (jendela kecil yang melayang) untuk mencatat pengeluaran tanpa pakai AI/chat secara manual (ketik satu per satu seperti Excel).
*   **`MonthlyReportModal.tsx`**: Layar popup berisi rapot (laporan) transaksi perbulan untuk melihat sisa tabungan dan pengeluaran.
*   **`OnboardingWizard.tsx`**: Asisten pemula. Muncul waktu pengguna baru mendaftar, membantu mengatur dompet awal dsb.
*   **`PricingModal.tsx`**: Layar popup untuk pengguna melihat daftar harga (gratis vs berbayar/Pro).
*   **`PrivacyPolicy.tsx`** & **`TermsOfService.tsx`**: Teks halaman statis "Kebijakan Privasi" dan "Syarat Ketentuan" jika pengguna ingin membaca perlindungan datanya.
*   **`SettingsModal.tsx`**: Kamar mesin personalisasi. Layar popup berisi pengaturan nama, kata sandi, hingga mengubah sistem mata uang. Termasuk memperbaiki integritas database lokal jika hilang.
*   **`TutorialModal.tsx`**: Jendela kecil berisi petunjuk bergambar tentang fitur-fitur aplikasi.

### 3. File di Folder `services/` (Kumpulan Mesin Layanan)

Folder ini tidak pernah kelihatan di layar, namun mereka bertugas melayani segala permintaan dari tombol/layar (seperti koki di dapur restoran).

*   **`accountingService.ts`**: Akuntan virtual. Bertugas merekap hitung-hitungan pajak (COA - Chart of Accounts), total aset, laporan mutasi buku besar.
*   **`ai-config.ts`**: Resep kepribadian AI. File yang menyuruh AI menjadi "Asisten keuangan ramah yang paham segala nama makanan dan diskon" dan mendeklarasikan alat (tools) agar AI bisa menyentuh database.
*   **`authService.ts`**: Penjaga keamanan login. Memastikan email/password cocok dengan Firebase sebelum layar dibuka.
*   **`chatService.ts`**: Penghubung aliran percakapan dari antarmuka (layar) sampai ke data histori pesannya.
*   **`financeService.ts`**: Kalkulator paling sibuk se-aplikasi. Menghitung mutasi transfer antar rekening, penambahan/pengurangan database Firestore.
*   **`firebase.ts`** & **`firebaseWrapper.ts`**: Kabel penghubung database. Mereka menghubungkan website React dengan database awan Google (Firebase).
*   **`geminiService.ts`**: Kabel penghubung otak robot. Bagian yang mengirimkan ketikan user langsung ke otak pemikir Google Gemini AI, menentukan kapabilitas LLM mana (Utama/Backup), lalu menerimanya lagi ke aplikasi.
*   **`googleSheetsService.ts`**: Kurir pengantar data. Layanan yang membaca tabel transaksi untuk disalin ke Google Sheets (Excel online milik user).
*   **`migrationService.ts`**: Mesin pemindah data. Dipakai jika aplikasi berevolusi versi, mesin ini otomatis merapikan formula/data yang lama agar cocok dengan sistem baru.
*   **`telegramService.ts`**: Pelayan Bot Telegram. Mesin yang berkoordinasi khusus menangani chat dari telegram untuk server Node JS di belakang layer. Tanpa user harus buka web, dia merangkap pesan masuk menjadi catatan transaksi.

### 4. File di Folder `public/` (File Penyajian Umum)

*   **`favicon.ico`, `android-chrome-*.png`, `apple-touch-icon.png`**: Logo mini yang suka muncul di tab browser atau saat aplikasi disimpan ke home screen HP/tablet.
*   **`manifest.json` & `site.webmanifest`**: Catatan identitas khusus untuk browser HP, mengabarkan bahwa website ini sudah dirancang menjadi PWA (bisa diinstal layaknya aplikasi native walau cuma nyala dari penjelajah web).
*   **`sw.js`**: "Pekerja bayangan" (Service Worker). File yang mengatur muatan file. Terus jalan di latar belakang (background) walaupun internet sesaat terputus untuk menyimpan memori cache (Offline mode).
*   **`privacy.html` & `tos.html`**: Halaman web tradisional, berisi tulisan biasa untuk persyaratan hukum dan privasi (disimpan sebagai halaman cadangan jika komponen React sulit dibuka oleh pihak hukum).

---

## 🧠 Kamus Istilah Teknis (Glossary)

Bagi kamu yang awam atau model AI yang butuh peta konsep sistem ini, berikut adalah istilah yang sering disebutkan dalam kode aplikasi:

### 1. Area Program dan Kerangka (Framework Frontend)
*   **React**: Pustaka pintar dari Facebook untuk menyusun balok-balok visual (antarmuka/UI). Di React, kode satu "tombol" cukup ditulis sekali untuk dipakai ratusan kali, dan sangat responsif.
*   **TypeScript (TS/TSX)**: Bahasa JavaScript yang sudah disekolahkan dengan kedisiplinan. Di sini, kita melarang variabel semaunya berubah sifat. Uang (amount) harus berupa angka, jika diisi kata "Sepuluh", maka sistem TypeScript langsung menolak sebelum program bahkan dijalankan. File-nya berakiran `.tsx` jika berisi HTML visual.
*   **Vite**: "Mesin Giling" penyusun aplikasi. Vite (bahasa Perancis yang berarti "cepat") meramu raturan kode TypeScript dan CSS menjadi satu bahasa web HTML kecil utuh (bundle). Cepat di tahap pengembangan, cepat juga di sisi layar pengguna.
*   **Tailwind CSS**: Alat desain dengan alias pendek (Utility-first CSS). Daripada menulis ribuan baris di file terpisah untuk "membuat kotak warna merah dengan ujung yang membulat", cukup tulis `<div className="bg-red-500 rounded-lg">` di samping elemen. Desain selesai seketika.
*   **Component**: "Suku cadang app". Komponen adalah blok kode berdikari. Bayangkan spion mobil. Kamu bisa tempel di mobil mana saja tanpa merusak mobilnya; komponen `<MonthlyReportModal>` bisa dipanggil di mana saja jika ada yang memencet tombol laporan.
*   **Props (Properties)**: Surat pengantar yang dibawa dari komponen boss ke komponen anak buah. Jika layar `App.tsx` menyuruh `ChatInterface.tsx` muncul dengan warna biru, ia akan mengirim *Props* "Warna = biru".
*   **State (`useState`)**: Daya ingat sesaat yang ada di sebuah komponen. Misalnya ia mengingat: "Apakah panel menu sedang terbuka?" atau "Berapa isi tabungan yang terlihat di layar ini?". Jika State ini berubah isinya, maka layar pun seketika otomatis me-*refresh* bagiannya tersebut (Re-render).
*   **Hook (`useEffect`, `useCallback`)**: Reaksi bawah sadar sebuah komponen program. Contohnya `useEffect`: "Setiap kali melihat halaman ini mau dibuka, tolong kirim pesan minta data transaksi ke database ya."

### 2. Area Pusat Komando (Backend dan Layanan Awan)
*   **Firebase / Google Cloud**: Layanan peladen (server awan) siap pakai milik Google, ibarat menyewa mall. Kita tak usah cor balok kayunya, Firebase sudah memberi infrastruktur keamanan sandi (Authentication), penyimpanan (Hosting), dan gudang rekaman data (Database).
*   **Firestore Database**: Bentuk gudang data dari Firebase. Dia *NoSQL database*, layaknya tumpukan dokumen map karton. Tak butuh struktur tabel rapi ala Excel. Kita simpan datanya di laci kumpulan map (Collection) seperti "Transactions", lalu dimasukkan lembaran dokumennya satu persatu berlabel nama (Document).
*   **API (Application Programming Interface)**: Pelayan restoran. API menjembatani dapur sistem rahasia (sertifikat, bank, AI) dengan antarmuka klien yang ada di depan (website kita). 
*   **Google Gemini SDK**: Sekotak alat siap-pakai buatan teknisi Google agar kita mudah memerintah program raksasa otaknya Gemini tanpa pusing merakit bahasanya. Cukup kirim pesan melalui perintah `generateContent()`.
*   **Gemini 1.5 Flash / Gemini 3.0 Flash Preview**: Model AI andalan yang paling laris, cepat, dan ekonomis. Ia berpikir efisien untuk membedah chat dan instruksi menjadi jawaban instan tanpa menunda-nunda di *Low Thinking Level*. Ada fungsi fallback ke *Backup AI* jika robot utama limit.

### 3. Dunia Keuangan dalam Logika Program
*   **Transaction (Objek Model)**: Catatan inti buku kas. Di dalam program, setiap kegiatan keluar/masuknya duit dibungkus dalam wadah dengan sifat wajib yang ketat: `id` (nomer resi), `amount` (nominalnya), `type` (Pemasukan, Pengeluaran, Transfer), `category` (sepatu, gajian, makan), lalu `accountId` (nyedot dari atau ngisi ke akun tabungan mana).
*   **Account (Rekening)**: Dompet penyimpan uang virtual. Jenisnya bervariasi: `cash` (untuk dompet lipat riil), `bank` (untuk mbanking), `ewallet` (seperti Gopay), `savings` (celengan diam), atau `liability` (hutang pinjaman).
*   **COA (Chart of Accounts)**: Kode sandi akuntan standar global. Supaya sistem tak pusing yang mana itu 'bensin mobil' dan 'bayar pajak motor', semuanya dimasukkan ke kode. 5000 = Harta, 6000 = Pengeluaran Tetap; dan diklaim dengan kode kecil unik (misal: Bensin kodenya 6130).
*   **Ledger (Buku Besar) & Mutasi**: Ketika ada uang bergerak, aplikasi akan menghitung *ledger* secara transparan, yaitu "tabel sejarah lengkap debit VS kredit".
*   **Reconcile (Rekonsiliasi)**: Istilah sinkronisasi untuk membenahi kalau saldo akhir (balance) dari catatan akun berbeda dengan sisa uang jika dihitung manual per transaksinya. Dalam aplikasi ada tombol ajaib untuk membereskan kekusutan data ini.

### 4. Ekstra Fungsional
*   **Webhook Bot Telegram**: Karena Bot Telegram tidak punya keajaiban untuk selalu melongok aplikasi kita apakah ada chat baru; kita pasang *Webhook* (kabel lonceng berdering otomatis), jika ada user Telegram ketik pesan, Telegram akan ngebunyikan lonceng (menembak API request) ke Server kita agar program segera memprosesnya.
*   **PWA (Progressive Web App)**: Teknologi ilusi canggih yang membuat website ini ketika dibuka di Firefox/Chrome HP memiliki nyawa seperti aplikasi Android biasa yang bisa diinstal, muncul ikon logonya, dan lebih irit kuota untuk loading berkali-kali.

---
*Dokumen "Kamus Besar" ini di-*generate* secara utuh sebagai sarana instruksional dalam mempermudah tim penilik manual atau AI Agent penerus di masa depan (baik asisten AI Studio, Gemini, dsb) untuk memahami setiap aspek dan anatomi dari sistem aplikasi The Direkapin App.*
