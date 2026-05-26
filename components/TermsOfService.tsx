import React from 'react';

const TermsOfService: React.FC = () => {
  return (
    <div className="bg-theme-bg min-h-screen p-8 font-sans">
      <div className="max-w-3xl mx-auto bg-theme-card border-2 border-theme-border p-8 rounded-[40px] shadow-theme">
        <h1 className="text-3xl font-black uppercase mb-6 border-b-2 border-theme-border pb-4 text-theme-text">Syarat & Ketentuan</h1>
        <div className="space-y-6 text-sm font-medium text-theme-text/60 leading-relaxed">
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">1. Perjanjian Pengguna</h4>
            <p>Dengan mengakses atau menggunakan <strong>direkapin</strong>, Anda menyatakan bahwa Anda telah membaca, memahami, dan setuju untuk terikat oleh Syarat dan Ketentuan ini.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">2. Deskripsi Layanan</h4>
            <p>direkapin adalah platform asisten keuangan berbasis Kecerdasan Buatan (AI). Layanan ini mencakup pencatatan transaksi, analisis dokumen keuangan, dan penyediaan wawasan (insights) keuangan pribadi.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">3. Batasan Tanggung Jawab</h4>
            <p>Layanan ini disediakan "sebagaimana adanya". Kami tidak memberikan jaminan atas akurasi mutlak dari analisis AI. Keputusan finansial yang diambil berdasarkan informasi dari aplikasi ini adalah tanggung jawab penuh pengguna. Kami tidak bertanggung jawab atas kerugian finansial yang mungkin timbul.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">4. Kekayaan Intelektual</h4>
            <p>Seluruh konten, logo, desain, dan algoritma AI dalam aplikasi ini adalah milik intelektual direkapin dan dilindungi oleh undang-undang hak cipta yang berlaku.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">5. Kebijakan Pembayaran & Pengembalian Dana</h4>
            <p>Layanan Pro direkapin menggunakan sistem berlangganan. Pembayaran dilakukan melalui gerbang pembayaran (payment gateway) resmi yang bekerja sama dengan kami. Seluruh transaksi bersifat final dan tidak dapat dibatalkan atau dikembalikan (non-refundable) setelah akses fitur Pro diberikan, kecuali ditentukan lain oleh kebijakan hukum yang berlaku.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">6. Pemutusan Layanan</h4>
            <p>Kami berhak untuk menangguhkan atau menghentikan akses Anda ke layanan jika ditemukan pelanggaran terhadap syarat dan ketentuan ini atau penyalahgunaan sistem.</p>
          </section>
          <section className="space-y-2">
            <h4 className="font-black text-theme-text uppercase border-b-2 border-theme-border pb-1">7. Kontak Kami</h4>
            <p>Jika Anda memiliki pertanyaan tentang Syarat & Ketentuan ini, silakan hubungi kami melalui:</p>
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

export default TermsOfService;
