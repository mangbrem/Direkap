import React from 'react';

const PrivacyPolicy: React.FC = () => {
  return (
    <div className="bg-theme-bg min-h-screen p-8 font-sans">
      <div className="max-w-3xl mx-auto bg-theme-card border-2 border-theme-border p-8 rounded-[40px] shadow-theme">
        <h1 className="text-3xl font-black uppercase mb-6 border-b-2 border-theme-border pb-4 text-theme-text">Kebijakan Privasi</h1>
        <div className="space-y-6 text-sm font-medium text-theme-text/60 leading-relaxed">
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">1. Pendahuluan</h4>
            <p>Kebijakan Privasi ini menjelaskan bagaimana <strong>direkapin</strong> ("Kami") mengumpulkan, menggunakan, dan melindungi informasi Anda saat menggunakan aplikasi kami. Kami berkomitmen untuk melindungi data pribadi Anda sesuai dengan standar keamanan industri.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">2. Data yang Kami Kumpulkan</h4>
            <p>Kami mengumpulkan informasi yang Anda berikan secara langsung, termasuk namun tidak terbatas pada:</p>
            <ul className="list-disc ml-4 space-y-1">
              <li>Informasi Profil: Nama dan alamat email (melalui Google OAuth atau pendaftaran manual).</li>
              <li>Data Keuangan: Catatan transaksi, saldo akun, anggaran, dan kategori keuangan.</li>
              <li>Data Multimodal: Gambar struk belanja atau dokumen PDF yang Anda unggah untuk dianalisis oleh AI.</li>
            </ul>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">3. Penggunaan Data & Google API</h4>
            <p>Data Anda digunakan secara eksklusif untuk menyediakan layanan manajemen keuangan. Penggunaan informasi yang diterima dari Google API akan mematuhi <em>Google API Service User Data Policy</em>, termasuk persyaratan Penggunaan Terbatas (Limited Use).</p>
            <p>Kami menggunakan model bahasa besar (LLM) seperti Google Gemini untuk memproses data teks dan gambar guna memberikan klasifikasi transaksi otomatis.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">4. Keamanan & Penyimpanan</h4>
            <p>Semua data disimpan menggunakan infrastruktur cloud terenkripsi (Firebase/Firestore). Kami menerapkan protokol keamanan ketat untuk mencegah akses tidak sah, perubahan, atau pengungkapan data Anda.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">5. Hak Pengguna & Penghapusan Data</h4>
            <p>Anda berhak mengakses, memperbaiki, atau menghapus data Anda kapan saja. Fitur "Reset Data" di aplikasi memungkinkan Anda menghapus seluruh riwayat transaksi secara permanen dari server kami.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">6. Kontak Kami</h4>
            <p>Jika Anda memiliki pertanyaan tentang Kebijakan Privasi ini, silakan hubungi kami melalui:</p>
            <ul className="list-none space-y-1">
              <li><strong>Email:</strong> direkapin@gmail.com</li>
              <li><strong>Website:</strong> direkapin.com</li>
              <li><strong>Phone:</strong> 08 111 111 931 (chat only)</li>
              <li>Atau melalui fitur bantuan di dalam aplikasi Direkapin.</li>
            </ul>
          </section>
        </div>
        <button onClick={() => window.location.href = '/'} className="mt-8 px-6 py-3 bg-accent text-white border-2 border-theme-border rounded-xl font-black uppercase text-xs shadow-theme-sm">Kembali ke App</button>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
